// ============================================================================
// Sincronização offline-first (cliente). Escreve local na hora; enfileira a
// ação; tenta sincronizar com a nuvem (Supabase Edge Function) quando online.
// Reconcilia por timestamp (atualizadoEm). Backend trocável (contrato estável).
//
// Exige login real (Supabase Auth) — não há mais token compartilhado embutido
// no build. Sem sessão válida, a sincronização fica desligada e o app funciona
// 100% local (como antes).
// ============================================================================
import { NOMES_COLECOES } from "@/data";
import { obter, atualizarEm, definirColecao, obterDinamico, definirColecaoDinamica, receberColecaoDaNuvem, aplicarSemSync, registrarMutacao, registrarPosImport, obterConfig, chavesSujasDaConfig, confirmarChavesEnviadas, aplicarConfigDaNuvem, type RegistroGenerico } from "@/lib/store";
import type { Config } from "@/data/types";
import { MODO_JWT, tokenAtual } from "@/lib/auth";
import { FN_SYNC } from "@/lib/supabase";
import { obterSessao } from "@/lib/session";
import { chaveLocal, contextoDoUsuario, lerLocal, removerLocal } from "./armazenamentoUsuario";
import { gravarArmazem, confirmarArmazem, edicaoLocalEmCurso, executarEdicaoLocal, aguardarEdicaoLocal } from "./armazemLocal";
import { prepararCopiaAnterior } from "./copiaAnterior";
import { getBlob } from "./blobstore";
import { chaveAnexoLocal } from "./versaoAnexo";

// Coleções que o app pode baixar ANTES de alguém entrar. Como o Supabase exige
// sessão para responder, na prática este pull restrito não roda deslogado
// (syncHabilitado() é falso sem sessão) — fica aqui só como intenção/contrato.
const COLECOES_PRE_LOGIN = ["usuarios"];

const temWindow = typeof window !== "undefined";
const NS = "impresilk.sync";
const K_FILA = `${NS}.fila`;
const K_CFG = `${NS}.cfg`;
const MAX_TENTATIVAS = 25; // descarta a ação após N falhas permanentes

// Cabeçalho de autorização: o crachá (JWT) da sessão do Supabase Auth.
function cabecalhoAuth(): Record<string, string> {
  const t = tokenAtual();
  if (!t) throw new ErroHttp(401, "Sessão indisponível.");
  return { authorization: `Bearer ${t}` };
}

type Tipo = "upsert" | "delete";
interface Acao { mutationId?: string; baseVersao?: number; registro?: Reg; tipo: Tipo; colecao: string; id: string; falhas?: number; conflito?: boolean; servidor?: Envelope | null }
interface Envelope { colecao: string; registro: Reg }
type Reg = { id: string; atualizadoEm?: string } & Record<string, unknown>;
export type StatusSync = "off" | "ok" | "pending" | "offline" | "syncing" | "conflito" | "erro";

// ---------------------------- configuração ----------------------------------
// O usuário só pode (opcionalmente) DESLIGAR a sincronização neste computador.
interface CfgSync { desligado: boolean }
function lerCfg(): CfgSync {
  const base: CfgSync = { desligado: false };
  if (!temWindow) return base;
  try { return { ...base, ...JSON.parse(lerLocal(K_CFG) || "{}") }; } catch { return base; }
}
// Escrita resiliente: se a cota do navegador estourar, NÃO deixa a exceção subir
// (antes ela estourava dentro do salvar() do formulário, o toast de sucesso não
// aparecia e o usuário clicava de novo, duplicando o lançamento). Avisa a UI pelo
// mesmo evento que o store usa.
function guardar(chave: string, valor: string): boolean {
  if (!temWindow) return true;
  try { return gravarArmazem(chaveLocal(chave), valor); } catch {
    try { window.dispatchEvent(new CustomEvent("impresilk:armazenamento-cheio", { detail: { key: chave } })); } catch { /* ignora */ }
    return false;
  }
}
function gravarCfg(patch: Partial<CfgSync>) { guardar(K_CFG, JSON.stringify({ ...lerCfg(), ...patch })); }
// A nuvem está configurada? Basta o Supabase estar presente no build (login real).
export function syncConfigurado(): boolean { return MODO_JWT; }
export function configSync(): CfgSync & { configurado: boolean; modoJwt: boolean } {
  return { ...lerCfg(), configurado: syncConfigurado(), modoJwt: MODO_JWT };
}
// Habilitado para sincronizar agora? Só com login real (crachá válido).
export function syncHabilitado(): boolean {
  if (lerCfg().desligado) return false;
  return MODO_JWT ? !!tokenAtual() : false;
}
export function ligarSync(): void { gravarCfg({ desligado: false }); recalcStatus(); if (syncHabilitado()) { void trySync(); void pull(); } }
export function desligarSync(): void { gravarCfg({ desligado: true }); recalcStatus(); }

// ------------------------------- status -------------------------------------
let status: StatusSync = syncHabilitado() ? "pending" : "off";
type Canal = "leitura" | "envio" | "configuracoes" | "leituraConfig";
const erros = new Map<string, Partial<Record<Canal, StatusSync>>>();
const detalhesErros = new Map<string, Partial<Record<Canal, string>>>();
function marcarErro(tipo: Canal, erro?: unknown, etapa?: string) {
  const contexto = contextoDoUsuario();
  const atual = erros.get(contexto) ?? {};
  atual[tipo] = erro == null ? undefined : eRede(erro) ? "offline" : "erro";
  erros.set(contexto, atual);
  const detalhes = detalhesErros.get(contexto) ?? {};
  // HTTP pode trazer conteúdo do servidor; exibe só o código, nunca o corpo.
  const motivo = erro instanceof ErroHttp && erro.status === 401 ? "Confira a sessão do RH antes de tentar novamente."
    : erro instanceof ErroHttp ? `A nuvem recusou a operação (HTTP ${erro.status}). Tente sincronizar novamente.`
    : eRede(erro) ? "A conexão com a nuvem foi interrompida. Tente novamente quando ela voltar."
    : erro instanceof Error ? erro.message : "Não foi possível concluir esta operação.";
  detalhes[tipo] = erro == null ? undefined : `${etapa ?? (tipo === "leitura" ? "Leitura da nuvem" : "Envio para a nuvem")}: ${motivo}`;
  detalhesErros.set(contexto, detalhes);
  ouvintes.forEach(cb => cb());
}
export function detalheErroSync(): string | null {
  const detalhes = detalhesErros.get(contextoDoUsuario());
  return detalhes?.leitura ?? detalhes?.envio ?? detalhes?.configuracoes ?? detalhes?.leituraConfig ?? null;
}
const ouvintes = new Set<() => void>();
export function statusSync(): StatusSync { return status; }
export function assinarSync(cb: () => void): () => void { ouvintes.add(cb); return () => ouvintes.delete(cb); }
function setStatus(s: StatusSync) { if (s !== status) { status = s; ouvintes.forEach((cb) => cb()); } }
function recalcStatus() {
  if (!syncHabilitado()) return setStatus("off");
  const fila = lerFila();
  if (fila.some((a) => a.conflito)) return setStatus("conflito");
  // Alteração que não subiu depois de todas as tentativas: precisa aparecer.
  if (falhasSync().length) return setStatus("erro");
  if (temWindow && !navigator.onLine) return setStatus("offline");
  const falha = erros.get(contextoDoUsuario());
  if (falha?.leitura || falha?.envio) return setStatus(falha.leitura ?? falha.envio!);
  if (falha?.configuracoes && chavesSujasDaConfig().length) return setStatus(falha.configuracoes);
  if (falha?.leituraConfig) return setStatus(falha.leituraConfig);
  setStatus(fila.length || lerMassa().length || chavesSujasDaConfig().length ? "pending" : "ok");
}

// -------------------------------- fila --------------------------------------
function lerFila(): Acao[] { if (!temWindow) return []; try { return JSON.parse(lerLocal(K_FILA) || "[]"); } catch { return []; } }
function gravarFila(f: Acao[]) { if (!guardar(K_FILA, JSON.stringify(f))) throw new Error("Não foi possível guardar a fila de alterações. Libere espaço neste aparelho."); }
const novaMutacao = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, "0")).join("");
const mesma = (a: Acao, b: { colecao: string; id: string }) => a.colecao === b.colecao && a.id === b.id;
export function pendentesSync(): number { return lerFila().filter((a) => !a.conflito).length + lerMassa().length + Number(chavesSujasDaConfig().length > 0); }
export function conflitosSync(): Acao[] { return lerFila().filter((a) => a.conflito); }

// ---- fila de envios em massa que falharam ----
// enviarColecao era "best-effort": se a internet caísse na hora de uma importação,
// a coleção ficava só local e NINGUÉM ficava sabendo (foi assim que o plano de
// contas ficou meses sem subir). Agora a coleção que falhou entra nesta fila e é
// retentada a cada ciclo até subir — e o status mostra a pendência.
const K_MASSA = `${NS}.massa`;
const K_RESTAURACOES = `${NS}.restauracoes`;
function restauracoesPendentes(): string[] { try { return JSON.parse(lerLocal(K_RESTAURACOES) || "[]"); } catch { return []; } }
function lerMassa(): string[] { if (!temWindow) return []; try { return JSON.parse(lerLocal(K_MASSA) || "[]"); } catch { return []; } }
function gravarMassa(nomes: string[]) { if (!guardar(K_MASSA, JSON.stringify([...new Set(nomes)]))) throw new Error("Não foi possível guardar a importação pendente."); }

// ---- caixa de falhas (o que não subiu depois de MAX_TENTATIVAS) ----
// Antes essas ações eram descartadas em silêncio. Agora ficam aqui, visíveis na
// tela de sincronização, com o erro — e podem ser recolocadas na fila.
export interface FalhaSync { mutationId?: string; baseVersao?: number; registro?: Reg; tipo: Tipo; colecao: string; id: string; erro: string; em: string }
const K_FALHAS = `${NS}.falhas`;
export function falhasSync(): FalhaSync[] {
  if (!temWindow) return [];
  try { return JSON.parse(lerLocal(K_FALHAS) || "[]"); } catch { return []; }
}
function registrarFalha(f: FalhaSync) {
  const atuais = falhasSync().filter((x) => !(x.colecao === f.colecao && x.id === f.id && x.tipo === f.tipo));
  if (!guardar(K_FALHAS, JSON.stringify([f, ...atuais]))) throw new Error("Não foi possível preservar a alteração que falhou.");
  ouvintes.forEach((cb) => cb());
}
function removerFalhasSubstituidas(registro: { colecao: string; id: string }): boolean {
  const anteriores = falhasSync();
  const restantes = anteriores.filter(f => !mesma(f, registro));
  return restantes.length === anteriores.length || guardar(K_FALHAS, JSON.stringify(restantes));
}
/** Recoloca as ações que falharam de volta na fila (botão "tentar de novo"). */
export function retentarFalhas(): number {
  const fs = falhasSync();
  if (!fs.length) return 0;
  const fila = lerFila();
  for (const f of fs) {
    // Uma edição/exclusão posterior já na fila substitui a tentativa antiga.
    if (fila.some(a => mesma(a, f))) continue;
    fila.push({ mutationId: f.mutationId ?? novaMutacao(), baseVersao: f.baseVersao, registro: f.registro, tipo: f.tipo, colecao: f.colecao, id: f.id });
  }
  gravarFila(fila);
  guardar(K_FALHAS, "[]");
  recalcStatus();
  void trySync();
  return fs.length;
}
export function limparFalhas(): void { guardar(K_FALHAS, "[]"); ouvintes.forEach((cb) => cb()); }
function marcarMassaPendente(nome: string) { gravarMassa([...lerMassa(), nome]); }

// Deduplicação: upsert do mesmo id substitui o anterior; delete descarta upserts
// pendentes do mesmo id e não duplica deletes.
function enfileirar(colecao: string, tipo: Tipo, id: string, baseVersao?: number) {
  let fila = lerFila();
  if (tipo === "delete") {
    fila = fila.filter((a) => !(mesma(a, { colecao, id }) && a.tipo === "upsert"));
    if (!fila.some((a) => mesma(a, { colecao, id }) && a.tipo === "delete")) fila.push({ mutationId: novaMutacao(), baseVersao, tipo: "delete", colecao, id });
  } else {
    fila = fila.filter((a) => !(mesma(a, { colecao, id }) && a.tipo === "upsert" && !a.conflito));
    fila.push({ mutationId: novaMutacao(), baseVersao, tipo: "upsert", colecao, id });
  }
  gravarFila(fila);
  // Só retira a falha antiga depois que a operação que a substitui foi salva.
  removerFalhasSubstituidas({ colecao, id });
  recalcStatus();
  void trySync();
}

// ------------------------------- HTTP ---------------------------------------
class ErroHttp extends Error { constructor(public status: number, msg: string) { super(msg); } }
class SessaoAlterada extends Error {}
async function chamar(action: string, payload: Record<string, unknown> = {}): Promise<any> {
  const contexto = contextoDoUsuario();
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), 30_000);
  try {
    const res = await fetch(FN_SYNC, {
      method: "POST", signal: controle.signal,
      headers: { "content-type": "application/json", ...cabecalhoAuth() },
      body: JSON.stringify({ action, ...payload }),
    });
    const data = await res.json().catch(erro => {
      if (res.ok) throw erro;
      return null;
    });
    if (contexto !== contextoDoUsuario()) throw new SessaoAlterada("A sessão mudou.");
    if (!res.ok || data?.ok === false || data?.erro || data?.error) throw new ErroHttp(res.ok ? 422 : res.status, data?.erro || data?.error || "O servidor recusou a operação.");
    return data;
  } catch (erro) {
    if (controle.signal.aborted && (action === "list" || action === "rev"))
      throw new DOMException("Tempo esgotado na consulta da nuvem.", "TimeoutError");
    throw erro;
  } finally { clearTimeout(timer); }
}
const eRede = (e: unknown) => e instanceof TypeError || (e instanceof Error && e.name === "AbortError");

// --------------------------- envio (push) -----------------------------------
let _syncing = false;
export async function trySync(): Promise<void> {
  if (edicaoLocalEmCurso()) return;
  if (!syncHabilitado() || _syncing) return;
  if (temWindow && !navigator.onLine) { setStatus("offline"); return; }
  _syncing = true;
  const contextoEnvio = contextoDoUsuario();
  const confirmarRetorno = (aplicar: () => void) => executarEdicaoLocal(() => {
    if (contextoEnvio !== contextoDoUsuario()) throw new SessaoAlterada("A sessão mudou.");
    aplicar();
  }, false);
  marcarErro("envio");
  setStatus("syncing");
  let rebaixar = false;
  try {
    for (const acao of lerFila().filter((a) => !a.conflito)) {
      let registroEnviado: Reg | undefined;
      try {
        if (acao.tipo === "upsert") {
          const registro = acao.registro ?? (obterDinamico(acao.colecao) as unknown as Reg[]).find((r) => r.id === acao.id);
          if (!registro) { await confirmarRetorno(() => gravarFila(lerFila().filter((a) => !mesma(a, acao)))); continue; } // sumiu local
          registroEnviado = registro;
          const resp = await chamar("upsert", { colecao: acao.colecao, registro, baseVersao: acao.baseVersao, mutationId: acao.mutationId });
          if (resp?.conflito) {
            await confirmarRetorno(() => gravarFila(lerFila().map((a) => (mesma(a, acao) && a.mutationId === acao.mutationId ? { ...a, conflito: true, servidor: resp.servidor } : a))));
            continue;
          }
          await confirmarRetorno(() => {
          if (!removerFalhasSubstituidas(acao)) throw new Error("Não foi possível atualizar a caixa de falhas.");
          // A confirmação pertence ao envio A. Uma edição B, mesmo no mesmo
          // milissegundo, tem outra identificação e continua aguardando envio.
          if (Number.isSafeInteger(resp.versao)) {
            /* O ID da pessoa nasce no servidor (D-004): a resposta traz o que
               ficou gravado, e a cópia do aparelho o recebe já, sem esperar o
               pull. Edição seguinte manda o registro com ele, e o servidor o
               preserva de qualquer jeito (campo ausente não apaga). */
            const idGravadoAgora = typeof resp.idPessoa === "string" && /^\d{6}$/.test(resp.idPessoa) ? resp.idPessoa : null;
            /* O servidor gravou outra coisa do que foi enviado (contrato de
               freelancer ajustado pela régua do CPF, F07) e devolveu o que
               ficou no banco: a cópia do aparelho passa a ser essa. Se já há
               outra edição do mesmo registro na fila, ela fica por cima e o
               servidor confere de novo quando ela subir. */
            const doServidor = resp.registro && typeof resp.registro === "object" && !Array.isArray(resp.registro) && resp.registro.id === acao.id
              && !lerFila().some(a => mesma(a, acao) && a.mutationId !== acao.mutationId) ? resp.registro as Reg : null;
            aplicarSemSync(() => definirColecaoDinamica(acao.colecao, obterDinamico(acao.colecao).map(r => r.id === acao.id ? { ...(doServidor ?? r), _rhRev: resp.versao, ...(idGravadoAgora ? { idPessoa: idGravadoAgora } : {}) } : r)));
          }
          gravarFila(lerFila().filter(a => !(mesma(a, acao) && a.mutationId === acao.mutationId)).map(a => mesma(a, acao) && Number.isSafeInteger(resp.versao) ? { ...a, baseVersao: resp.versao } : a));
          });
          // O servidor gravou, mas descartou parte do que foi enviado (ex.: vínculos
          // de O.S. da apuração de performance, que agora moram no PCP). Avisa e
          // rebaixa a coleção para a cópia local ficar igual ao banco.
          if (typeof resp.aviso === "string") { avisar(resp.aviso); rebaixar = true; }

        } else {
          const resp = await chamar("delete", { colecao: acao.colecao, id: acao.id, baseVersao: acao.baseVersao, mutationId: acao.mutationId });
          if (resp?.conflito) {
            await confirmarRetorno(() => gravarFila(lerFila().map(a => mesma(a, acao) && a.mutationId === acao.mutationId ? { ...a, conflito: true, servidor: resp.servidor } : a)));
            continue;
          }
          await confirmarRetorno(() => {
            if (!removerFalhasSubstituidas(acao)) throw new Error("Não foi possível atualizar a caixa de falhas.");
            gravarFila(lerFila().filter((a) => !(mesma(a, acao) && a.mutationId === acao.mutationId))); // delete é idempotente → remove
          });
        }
      } catch (e) {
        if (e instanceof SessaoAlterada) return;
        marcarErro("envio", e);
        if (eRede(e)) { setStatus("offline"); return; } // para o ciclo; retenta no próximo gatilho
        // Uma sessão expirada não invalida as edições. Pare o lote e não
        // consuma tentativas de cada registro com a mesma credencial recusada.
        if (e instanceof ErroHttp && e.status === 401) return;
        // Falha persistente (403 de escopo, 500 do servidor): conta a
        // tentativa. Ao bater o limite, NÃO descarta em silêncio (era assim antes,
        // e a alteração do usuário sumia sem ninguém saber): move para a caixa de
        // falhas, que fica visível e pode ser retentada à mão.
        const msg = e instanceof ErroHttp ? `HTTP ${e.status} — ${(e.message || "").slice(0, 120)}` : "Falha desconhecida";
        const fila = lerFila().map((a) => (mesma(a, acao) && a.mutationId === acao.mutationId ? { ...a, falhas: (a.falhas ?? 0) + 1 } : a));
        const estourou = fila.find((a) => mesma(a, acao) && a.mutationId === acao.mutationId && (a.falhas ?? 0) >= MAX_TENTATIVAS);
        if (estourou) {
          registrarFalha({ mutationId: estourou.mutationId, baseVersao: estourou.baseVersao, registro: registroEnviado, tipo: estourou.tipo, colecao: estourou.colecao, id: estourou.id, erro: msg, em: new Date().toISOString() });
          gravarFila(fila.filter((a) => !(mesma(a, acao) && a.mutationId === acao.mutationId)));
        } else {
          gravarFila(fila);
        }
      }
    }
  } finally {
    _syncing = false;
    recalcStatus();
    if (rebaixar) void pull();
  }
}

/* O ID DA PESSOA PELO ADMIN (D-004): prévia, preenchimento das fichas antigas
   e troca com motivo. Vai direto ao servidor, FORA da fila: é uma decisão do
   admin na hora, e a recusa (4xx) volta para a tela com o motivo. Depois de
   gravar, a cópia do aparelho é rebaixada. */
export interface ItemIdPessoa {
  colecao: "colaboradores" | "freelancers";
  id: string;
  nome: string;
  desligado: boolean;
  /** O ID que o botão grava; "" quando o caso pede decisão. */
  idPessoa: string;
  herdado: boolean;
  motivo: string | null;
  outro: string | null;
  /** O motivo da régua que bloqueia ("id-de-outra-pessoa" ou
   *  "mesmo-cpf-com-ids-diferentes"): o preencher grava a marca. */
  bloqueio?: string | null;
  /** Já tem a marca de bloqueio gravada. */
  marcado?: boolean;
}
export async function previaIdPessoa(): Promise<{ itens: ItemIdPessoa[]; total: number; comId: number }> {
  if (!syncHabilitado()) throw new Error("Entre e ative a sincronização para continuar.");
  return await chamar("idPessoa", { op: "previa" });
}
export async function preencherIdPessoa(itens: Pick<ItemIdPessoa, "colecao" | "id" | "idPessoa">[]): Promise<{ gravados: number; marcados?: number; pulados: { nome: string; motivo: string }[]; aviso?: string }> {
  if (!syncHabilitado()) throw new Error("Entre e ative a sincronização para continuar.");
  try {
    return await chamar("idPessoa", { op: "preencher", itens: itens.map(({ colecao, id, idPessoa }) => ({ colecao, id, idPessoa })) });
  } finally { void pull(); }
}
export async function trocarIdPessoa(colecao: "colaboradores" | "freelancers", id: string, idPessoa: string, motivo: string): Promise<{ idPessoa: string; aviso?: string }> {
  if (!syncHabilitado()) throw new Error("Entre e ative a sincronização para continuar.");
  try {
    return await chamar("idPessoa", { op: "trocar", colecao, id, idPessoa, motivo });
  } finally { void pull(); }
}

/** Quem estava no cadastro apagado desta ficha (a linha de arquivo): nome,
 *  CPF mascarado e o ID, para o admin comparar antes de devolver (só admin). */
export interface ArquivoDaLinha { id: string; nome: string; cpf: string; idPessoa: string; devolvido: boolean; saiuEm: string }
export async function arquivosDaLinha(colecao: "colaboradores" | "freelancers", id: string): Promise<{ itens: ArquivoDaLinha[] }> {
  if (!syncHabilitado()) throw new Error("Entre e ative a sincronização para continuar.");
  return await chamar("idPessoa", { op: "arquivosDaLinha", colecao, id });
}

/** Devolve à MESMA pessoa que voltou nesta linha o ID do cadastro apagado da
 *  linha (o admin confirma que é a mesma pessoa). O servidor confere e carimba. */
export async function devolverIdPessoa(colecao: "colaboradores" | "freelancers", id: string, idPessoa: string, motivo: string): Promise<{ idPessoa: string; aviso?: string }> {
  if (!syncHabilitado()) throw new Error("Entre e ative a sincronização para continuar.");
  try {
    return await chamar("idPessoa", { op: "devolverId", colecao, id, idPessoa, motivo, mesmaPessoa: true });
  } finally { void pull(); }
}

/** Registra um ID que a pessoa já teve (troca feita antes de o RH guardar os
 *  IDs anteriores). O servidor confere a mesma régua e carimba. */
export async function registrarIdAnterior(colecao: "colaboradores" | "freelancers", id: string, idPessoa: string, motivo: string): Promise<{ idPessoaAnteriores: string[]; aviso?: string }> {
  if (!syncHabilitado()) throw new Error("Entre e ative a sincronização para continuar.");
  try {
    return await chamar("idPessoa", { op: "registrarAnterior", colecao, id, idPessoa, motivo });
  } finally { void pull(); }
}

/** Aviso do servidor sobre o que foi descartado de um envio aceito. */
function avisar(mensagem: string) {
  if (!temWindow) return;
  try { window.dispatchEvent(new CustomEvent("impresilk:aviso-sync", { detail: { mensagem } })); } catch { /* ignora */ }
}

// --------------------------- baixar (pull) ----------------------------------
// Época dos dados: incrementada por apagarColecoes(). Um pull que começou ANTES de
// uma limpeza não pode reaplicar o que acabou de ser apagado — ele confere a época
// antes de gravar e desiste se mudou (senão a "folha apagada" voltaria na hora).
let epocaDados = 0;

// Versão dos dados vista no último pull completo. O servidor incrementa a cada
// escrita; se não mudou, o pull pula o download completo (1 chamada leve em vez
// de baixar TODOS os registros a cada ciclo — economia grande de créditos).
//
// GUARDADO NO NAVEGADOR: antes isto era só uma variável em memória, então TODA
// vez que a página abria (ou era recarregada) o app baixava os ~3.300 registros
// de novo, mesmo sem nada ter mudado. Agora ele lembra entre as sessões.
const K_REV = `${NS}.rev`;
interface RevGravada { rev: number | null; porColecao: Record<string, number> }
function lerRev(): RevGravada {
  if (!temWindow) return { rev: null, porColecao: {} };
  try {
    const r = JSON.parse(lerLocal(K_REV) || "{}");
    return { rev: typeof r.rev === "number" ? r.rev : null, porColecao: r.porColecao ?? {} };
  } catch { return { rev: null, porColecao: {} }; }
}
function gravarRev(r: RevGravada) { guardar(K_REV, JSON.stringify(r)); }
/** Esquece o que já foi baixado — o próximo pull traz tudo de novo. */
function zerarRev() { if (temWindow) { try { removerLocal(K_REV); } catch { /* ignora */ } } }
/**
 * Depois de "Restaurar padrão": a base local foi trocada pelos defaults, mas a
 * revisão memorizada dizia que estava em dia — o pull não repunha nada e a tela
 * ficava vazia. Zera a revisão e baixa a base da nuvem de novo.
 */
export function rebaixarTudo(): void { epocaDados++; zerarRev(); if (temWindow) void pull(); }

// O envio da fila e a leitura de cadastros também mudam statusSync.
// Só a leitura geral confirmada pode declarar que a folha está vazia.
export type LeituraFinanceira = {
  estado: "inicial" | "lendo" | "pronta" | "erro";
  motivo?: string;
  semCopia?: boolean;
};
const inicial: LeituraFinanceira = { estado: "inicial" };
let financeiro: { contexto: string; leitura: LeituraFinanceira } | null = null;
export function leituraFinanceira(): LeituraFinanceira {
  return financeiro?.contexto === contextoDoUsuario() ? financeiro.leitura : inicial;
}
function informarFinanceiro(leitura: LeituraFinanceira) {
  financeiro = { contexto: contextoDoUsuario(), leitura };
  ouvintes.forEach(cb => cb());
}
function falhaFinanceira(erro: unknown, local = false): string {
  if (erro && typeof erro === "object" && "name" in erro && (erro.name === "AbortError" || erro.name === "TimeoutError"))
    return "O tempo de espera da nuvem se esgotou. Confira a conexão e tente novamente.";
  if (erro instanceof ErroHttp) return [401, 403].includes(erro.status)
    ? "A nuvem não autorizou a leitura. Confira sua sessão e seu perfil."
    : `A nuvem recusou a consulta (HTTP ${erro.status}).`;
  if (local) return "O navegador não confirmou a gravação local. Confira o aviso de salvamento e o espaço disponível.";
  if (eRede(erro)) return "A conexão com a nuvem foi interrompida. Confira sua internet.";
  return "A resposta da nuvem veio incompleta. Os dados anteriores foram preservados.";
}
export function tentarSincronizarFinanceiro(): void {
  if (!obterSessao()) return;
  if (!syncHabilitado()) {
    informarFinanceiro({ estado: "erro", motivo: lerCfg().desligado
      ? "A sincronização está desativada neste aparelho. Ative-a em Nuvem."
      : !MODO_JWT ? "A conexão com a nuvem não está configurada." : "A sessão da nuvem ainda não foi confirmada. Confira o acesso ao RH." });
    return;
  }
  // Um novo pull lê a nuvem sem descartar alterações, conflitos ou cópias locais.
  void pull();
}

const leituras = {
  geral: { puxando: false, repetir: false },
  cadastros: { puxando: false, repetir: false },
};
/** Sinal de cadastros tem leitura própria para não esperar páginas de histórico. */
export async function pull(somenteCadastros = false): Promise<void> {
  const leitura = somenteCadastros ? leituras.cadastros : leituras.geral;
  const contextoPedido = contextoDoUsuario();
  if (edicaoLocalEmCurso()) await aguardarEdicaoLocal();
  if (contextoPedido !== contextoDoUsuario()) return;
  if (!syncHabilitado()) return;
  if (leitura.puxando) { leitura.repetir = true; return; }
  const geral = !somenteCadastros && !!obterSessao();
  const anterior = leituraFinanceira();
  const semPagamentos = geral && !obter("pagamentos").length;
  const semPlano = geral && !obter("planoContas").length;
  const semCopia = geral && (anterior.semCopia || (semPagamentos && semPlano));
  if (temWindow && !navigator.onLine) {
    if (geral) informarFinanceiro({ estado: "erro", semCopia, motivo: "Sem conexão com a internet. Reconecte este aparelho." });
    setStatus("offline");
    return;
  }
  if (geral && anterior.estado !== "pronta") informarFinanceiro({ estado: "lendo", semCopia });
  setStatus("syncing");
  let epocaInicio = epocaDados;
  const contextoInicio = contextoDoUsuario();
  leitura.puxando = true;
  // SEM NINGUÉM LOGADO o app não baixa a base: antes bastava abrir o endereço
  // para o navegador puxar folha, CPFs e prontuários inteiros para o disco, sem
  // digitar nada. Agora, deslogado, ele traz só `usuarios` — o mínimo para
  // conferir a senha num computador novo (e lá só existe o hash, não a senha).
  const restrito = !obterSessao();
  // Um marcador de revisão sozinho não prova que um navegador novo
  // recebeu as duas coleções. Na primeira leitura vazia, exija a lista.
  const conhecida: RevGravada = geral && (anterior.estado === "erro" || ((semPagamentos || semPlano) && anterior.estado !== "pronta"))
    ? { rev: null, porColecao: {} } : lerRev();
  const informar = (motivo?: string) => {
    if (!motivo && anterior.estado === "pronta") return;
    if (geral && contextoInicio === contextoDoUsuario() && epocaInicio === epocaDados) {
      informarFinanceiro(motivo ? { estado: "erro", motivo, semCopia } : { estado: "pronta" });
    }
  };
  try {
    // Libera o espaço legado somente depois de guardar e conferir a cópia.
    // Sem isso, manter o retrato antigo e o novo podia estourar a cota do navegador.
    await prepararCopiaAnterior();
    // A cópia pode terminar depois de uma troca de usuário. Não consulte
    // a revisão da nova sessão em nome da anterior.
    if (epocaInicio !== epocaDados || contextoInicio !== contextoDoUsuario()) return;
    let revAtual: number | null = null;
    let revPorColecao: Record<string, number> | null = null;
    // Quais coleções pedir. `null` = todas (primeiro pull, ou servidor antigo
    // que ainda não manda o mapa por coleção).
    let pedir: string[] | null = restrito ? [...COLECOES_PRE_LOGIN] : somenteCadastros ? ["colaboradores"] : null;
    if (!restrito && !somenteCadastros) {
      try {
        const r = (await chamar("rev")) as { rev?: number | null; porColecao?: Record<string, number> | null };
        revAtual = r?.rev ?? null;
        revPorColecao = r?.porColecao ?? null;
      } catch (e) {
        if (e instanceof SessaoAlterada || (e instanceof ErroHttp && [401, 403].includes(e.status))) throw e;
        revAtual = null;
      }
      if (revAtual !== null && conhecida.rev !== null && revAtual === conhecida.rev) { informar(); marcarErro("leitura"); recalcStatus(); return; }
      // Baixa SÓ as coleções cujo contador mudou. Antes qualquer alteração —
      // até um log de acesso — obrigava a rebaixar a base inteira.
      if (revPorColecao && conhecida.rev !== null) {
        pedir = NOMES_COLECOES.filter((n) => (revPorColecao![n] ?? 0) > (conhecida.porColecao[n] ?? 0));
        if (pedir.length === 0) {
          // Nada de dados mudou (só o contador geral): apenas anota e sai.
          gravarRev({ rev: revAtual, porColecao: { ...conhecida.porColecao, ...revPorColecao } });
          informar();
          marcarErro("leitura");
          recalcStatus();
          return;
        }
      }
    }
    const remoto = new Map<string, Envelope>();
    // Paginação por CHAVE (keyset): manda a última chave vista em `after`. Fallback
    // para offset se o servidor for antigo (só devolve nextOffset). Guard de páginas
    // evita laço infinito caso um servidor bugado nunca sinalize o fim.
    let after: string | null = null;
    let offset = 0;
    let usaKeyset = true;
    const paginasVistas = new Set<string>();
    for (;;) {
      const cursor = usaKeyset ? String(after) : String(offset);
      if (paginasVistas.has(cursor)) throw new Error("A paginação repetiu uma página. Os dados anteriores foram preservados.");
      paginasVistas.add(cursor);
      const resp = await chamar("list", { ...(usaKeyset ? { after } : { offset }), ...(pedir ? { colecoes: pedir } : {}) });
      if (!Array.isArray(resp.registros)) throw new Error("Resposta incompleta. Os dados anteriores foram preservados.");
      for (const env of resp.registros as Envelope[]) {
        if (!env?.registro?.id && (env?.colecao === "pagamentos" || env?.colecao === "planoContas"))
          throw new Error("A nuvem devolveu um registro financeiro sem identificação.");
        if (env?.registro?.id) remoto.set(`${env.colecao}::${env.registro.id}`, env);
      }
      if ("nextAfter" in resp) {
        if (resp.nextAfter == null) break; // keyset terminou
        after = String(resp.nextAfter);
      } else if (resp.nextOffset != null) {
        usaKeyset = false; offset = Number(resp.nextOffset); // servidor antigo → offset
      } else {
        break; // sem próxima página
      }
    }
    // Houve uma limpeza (apagarColecoes) enquanto líamos a nuvem → este retrato está
    // velho; descarta para não ressuscitar o que foi apagado.
    if (epocaInicio !== epocaDados) { recalcStatus(); return; }
    const porColecao = new Map<string, Reg[]>();
    for (const { colecao, registro } of remoto.values()) { const arr = porColecao.get(colecao) ?? []; arr.push(registro); porColecao.set(colecao, arr); }

    const aplicadas = new Set<string>();
    let falhaAplicacao: unknown;
    let etapaFalha: string | undefined;
    // O diário é compartilhado com os outros sistemas da origem. Confirma cada
    // coleção antes da próxima para não acumular todos os retratos no localStorage.
    await confirmarArmazem();
    for (const nome of pedir ?? NOMES_COLECOES) {
      if (epocaInicio !== epocaDados || contextoInicio !== contextoDoUsuario()) return;
      if (lerMassa().includes(nome)) continue;
      try {
        const anteriores = obterDinamico(nome);
        const proxima = aplicarSemSync(() => {
          // Pode haver uma edição enquanto o disco confirma a coleção anterior.
          const fila = [...lerFila(), ...falhasSync()];
          const remotos = porColecao.get(nome) ?? [];
          const atuais = new Map((anteriores as Reg[]).map(r => [r.id, r]));
          const porId = new Map(remotos.filter(r => !r._apagado).map(r => [r.id, r]));
          const apagados = new Map(remotos.filter(r => r._apagado).map(r => [r.id, r]));
          // O retrato completo substitui o cache, incluindo campos removidos por
          // permissão. Apenas alterações explicitamente pendentes ficam por cima.
          for (const acao of fila.filter(a => a.colecao === nome)) {
            const apagado = apagados.get(acao.id);
            if (apagado && acao.tipo === "upsert") {
              // A ficha sai da tela. A edição não enviada fica preservada no
              // conflito, sem manter um cadastro já excluído aberto para editar.
              const conflito: Acao = { ...acao, conflito: true, servidor: { colecao: nome, registro: apagado }, registro: acao.registro ?? atuais.get(acao.id) };
              gravarFila([...lerFila().filter(a => !mesma(a, acao)), conflito]);
              removerFalhasSubstituidas(acao);
              continue;
            }
            if (acao.tipo === "delete") porId.delete(acao.id);
            else if (atuais.has(acao.id)) porId.set(acao.id, atuais.get(acao.id)!);
          }
          return [...porId.values()] as RegistroGenerico[];
        });
        if (JSON.stringify(proxima) !== JSON.stringify(anteriores)) {
          if (!await receberColecaoDaNuvem(nome, proxima, anteriores, () => epocaInicio === epocaDados)) {
            leitura.repetir = true;
            continue;
          }
          if (somenteCadastros) {
            // Uma página geral anterior ao sinal não pode ressuscitar a ficha.
            epocaInicio = ++epocaDados;
            if (leituras.geral.puxando) leituras.geral.repetir = true;
          }
        }
        if (!await confirmarArmazem()) throw new Error("Não foi possível confirmar a cópia local. A leitura será tentada novamente.");
        aplicadas.add(nome);
      } catch (e) {
        // Uma coleção sem espaço não impede a retirada de fichas nas outras.
        // O marco da coleção que falhou fica antigo para uma nova tentativa.
        falhaAplicacao = e;
        etapaFalha = `Gravação local de ${nome}`;
      }
    }
    if (epocaInicio !== epocaDados || contextoInicio !== contextoDoUsuario()) return;
    // Só memoriza a revisão quando o retrato foi COMPLETO — senão um pull restrito
    // (deslogado) faria o app achar que já tem tudo e nunca baixar o resto.
    if (!restrito && !somenteCadastros) {
      const marcos = { ...conhecida.porColecao };
      // Marca como em dia apenas as coleções que ESTE pull trouxe.
      for (const n of aplicadas) if (revPorColecao?.[n] != null) marcos[n] = revPorColecao[n];
      const completo = (pedir ?? NOMES_COLECOES).every(n => aplicadas.has(n));
      gravarRev({ rev: completo ? revAtual : null, porColecao: marcos });
      if (!await confirmarArmazem()) {
        informar(falhaFinanceira(null, true));
        throw new Error("Não foi possível confirmar a atualização neste aparelho.");
      }
      const falta = ["pagamentos", "planoContas"].some(n => (!pedir || pedir.includes(n)) && !aplicadas.has(n));
      informar(falta || falhaAplicacao ? falhaFinanceira(falhaAplicacao, true) : undefined);
    }
    marcarErro("leitura", falhaAplicacao, etapaFalha);
    recalcStatus();
  } catch (e) {
    // pull roda em segundo plano (ao abrir, online, a cada minuto): nunca propaga
    // a exceção — apenas reflete no status. Erro de rede → offline; HTTP → erro.
    if (!(e instanceof SessaoAlterada)) {
      if (leituraFinanceira().estado !== "erro") informar(falhaFinanceira(e));
      marcarErro("leitura", e); recalcStatus();
    }
  } finally {
    leitura.puxando = false;
    recalcStatus();
    // Outra operação pode invalidar o retrato durante a leitura. Não
    // deixar uma sessão ativa presa na tela de carregamento.
    if (geral && epocaInicio !== epocaDados && contextoInicio === contextoDoUsuario() &&
        leituraFinanceira().estado === "lendo") leitura.repetir = true;
    if (leitura.repetir) { leitura.repetir = false; void pull(somenteCadastros); }
  }
}

// ---- prévia do "tornar este computador oficial" ----
// Sobrescrever a nuvem com o conteúdo daqui é a ação mais destrutiva do app: se
// este computador estiver com a base pela metade, o que falta some da nuvem para
// todo mundo. Antes só havia um aviso de texto. Aqui a gente compara de verdade.
let revisaoConferida: number | null = null;
export interface LinhaOficial { colecao: string; aqui: number; naNuvem: number; some: number }
export async function previaEnviarTudo(): Promise<{ linhas: LinhaOficial[]; someTotal: number }> {
  if (!syncHabilitado()) throw new Error("Configure a sincronização primeiro.");
  const antes = await chamar("rev");
  const resp = (await chamar("resumo")) as { contagem?: Record<string, number>; ids?: Record<string, string[]> };
  const depois = await chamar("rev");
  if (antes.rev !== depois.rev) throw new Error("A base mudou durante a conferência. Compare novamente.");
  revisaoConferida = depois.rev ?? 0;
  const contagem = resp?.contagem ?? {};
  const linhas: LinhaOficial[] = [];
  for (const nome of NOMES_COLECOES) {
    const aqui = (obter(nome) as unknown as Reg[]).filter((r) => r?.id).length;
    const naNuvem = contagem[nome] ?? 0;
    if (aqui || naNuvem) linhas.push({ colecao: nome, aqui, naNuvem, some: (resp.ids?.[nome] ?? []).filter(id => !(obter(nome) as unknown as Reg[]).some(r => r.id === id)).length });
  }
  return { linhas: linhas.sort((a, b) => b.some - a.some), someTotal: linhas.reduce((s, l) => s + l.some, 0) };
}

/**
 * Faxina das lápides antigas na nuvem (marcadores de exclusão que nunca saíam).
 * `simular` só conta, sem apagar nada.
 */
export async function limparLapides(dias = 180, simular = false): Promise<number> {
  if (!syncHabilitado()) throw new Error("Configure a sincronização primeiro.");
  const r = (await chamar("limparLapides", { dias, simular })) as { encontradas?: number; removidas?: number };
  return r?.removidas ?? r?.encontradas ?? 0;
}

// ----------------- envio em massa (computador "oficial") --------------------
// AUTORITATIVO: a nuvem passa a refletir EXATAMENTE este computador. Para cada
// coleção, limpa a nuvem e regrava — assim registros antigos (ids que não existem
// mais aqui) NÃO sobrevivem. É o que impede dados velhos de voltarem ao sincronizar.
// Use só no computador oficial, com os dados mais completos.
export async function enviarTudo(): Promise<void> {
  if (!syncHabilitado() || revisaoConferida === null) throw new Error("Compare com a nuvem antes de restaurar.");
  const dados = Object.fromEntries(NOMES_COLECOES.map(nome => [nome, obter(nome)]));
  const filaInicial = new Set(lerFila().map(a => a.mutationId));
  epocaDados++; setStatus("syncing");
  try {
    const r = await chamar("aplicarRetrato", { dados, rev: revisaoConferida, substituir: true, config: obterConfig() });
    if (typeof r?.aviso === "string") avisar(r.aviso);
    revisaoConferida = null;
    gravarFila(lerFila().filter(a => !filaInicial.has(a.mutationId)));
    gravarMassa([]); guardar(K_MASSA_REV, "{}");
    zerarRev(); await pull();
  } finally { recalcStatus(); }
}

// Importação atômica, com revisão preservada entre tentativas e cópia no servidor.
const K_MASSA_REV = "impresilk.sync.massa-revisao";
let enviandoMassa = false;
function basesMassa(): Record<string, number> { try { return JSON.parse(lerLocal(K_MASSA_REV) || "{}"); } catch { return {}; } }
export async function enviarColecao(nome: string): Promise<boolean> {
  marcarMassaPendente(nome);
  if (!syncHabilitado() || !navigator.onLine || enviandoMassa) { recalcStatus(); return false; }
  enviandoMassa = true;
  setStatus("syncing");
  try {
    const bases = basesMassa();
    const substituir = restauracoesPendentes().includes(nome);
    // A revisão congelada entre tentativas protege a RESTAURAÇÃO (substituir):
    // ela apaga o que não vier, então tem de partir da base que o RH conferiu.
    // Para importação comum (só grava o que vier) o congelamento era um
    // defeito: o servidor confere a revisão GLOBAL, e ela anda a cada linha de
    // histórico — 1,3 s depois do congelamento já estava vencida. Resultado
    // real (07/09/2026): o plano de contas de jul/ago puxado do Mubisys ficou
    // meses "pendente" e nunca chegou à nuvem. Importação comum parte sempre
    // da revisão fresca, e em conflito tenta mais uma vez com outra fresca.
    let rev: number | null = substituir ? (bases[nome] ?? lerRev().rev) : await revisaoFresca();
    if (rev == null) throw new Error("Atualize e confira a base antes de importar.");
    if (!guardar(K_MASSA_REV, JSON.stringify({ ...bases, [nome]: rev }))) throw new Error("Não foi possível preservar a importação pendente.");
    const dados = { [nome]: obterDinamico(nome) };
    const antes = JSON.stringify(dados[nome]);
    const filaInicial = new Set(lerFila().filter(a => a.colecao === nome).map(a => a.mutationId));
    let r: { rev?: number; aviso?: string };
    try {
      r = await chamar("aplicarRetrato", { dados, rev, substituir });
    } catch (e) {
      if (substituir || !ehConflitoDeRevisao(e)) throw e;
      rev = await revisaoFresca();
      if (rev == null) throw e;
      r = await chamar("aplicarRetrato", { dados, rev, substituir });
    }
    if (typeof r.aviso === "string") avisar(r.aviso);
    const seguintes = basesMassa(); delete seguintes[nome];
    for (const n of lerMassa()) if (n !== nome && (seguintes[n] ?? rev) === rev) seguintes[n] = r.rev ?? rev;
    guardar(K_MASSA_REV, JSON.stringify(seguintes));
    gravarFila(lerFila().filter(a => !filaInicial.has(a.mutationId)));
    if (JSON.stringify(obterDinamico(nome)) === antes) {
      gravarMassa(lerMassa().filter(n => n !== nome));
      guardar(K_RESTAURACOES, JSON.stringify(restauracoesPendentes().filter(n => n !== nome)));
    }
    zerarRev();
    return true;
  } catch (e) {
    // Conflito de revisão numa importação comum não pode ficar congelado: a
    // próxima volta do ciclo pede outra revisão fresca.
    if (ehConflitoDeRevisao(e) && !restauracoesPendentes().includes(nome)) {
      const seguintes = basesMassa(); delete seguintes[nome]; guardar(K_MASSA_REV, JSON.stringify(seguintes));
    }
    if (!(e instanceof SessaoAlterada)) marcarErro("envio", e);
    return false;
  } finally { enviandoMassa = false; recalcStatus(); }
}

/** A revisão global do servidor, agora — não a última que este aparelho viu. */
async function revisaoFresca(): Promise<number | null> {
  try {
    const r = (await chamar("rev")) as { rev?: number | null };
    return r?.rev ?? lerRev().rev;
  } catch {
    return lerRev().rev;
  }
}

/** O servidor recusou porque a revisão andou (rh_aplicar_retrato devolve `conflito`). */
const ehConflitoDeRevisao = (e: unknown): boolean =>
  e instanceof ErroHttp && /os dados mudaram em outro aparelho/i.test(e.message);

// Enfileira EXCLUSÕES (lápides) de registros específicos. Serve para as
// importações que SUBSTITUEM dados (folha, comissões, plano de contas): os
// registros antigos que saíram no `definir` precisam de lápide, senão continuam
// na nuvem com ids diferentes e VOLTAM no próximo pull — foi exatamente o que
// duplicou a folha de maio/junho. Sem sync ligado, não faz nada (fica só local).
export function apagarRegistrosNuvem(colecao: string, ids: string[]): void {
  if (!syncHabilitado()) return;
  for (const id of ids) if (id) enfileirar(colecao, "delete", id);
}

// Arquivos grandes (currículos, anexos) NÃO cabem no localStorage e não entram no
// registro (inflaria a sincronização). Vão para o store de blobs da nuvem (mesmo
// canal das fotos), com chave própria — assim ficam disponíveis em TODOS os
// computadores. Localmente são cacheados no IndexedDB. Best-effort: precisa de rede.
type ResultadoEnvio = "enviado" | "pendente" | "conflito" | "recusado";
const arquivosEmEnvio = new Map<string, { dataUrl: string; somenteSeAusente: boolean; envio: Promise<ResultadoEnvio> }>();
export async function enviarArquivoComResultado(id: string, dataUrl: string, somenteSeAusente = false): Promise<ResultadoEnvio> {
  if (!syncConfigurado()) return "pendente";
  if (temWindow && !navigator.onLine) return "pendente";
  const contexto = contextoDoUsuario();
  const chave = contexto + ":" + id;
  while (arquivosEmEnvio.has(chave)) {
    const anterior = arquivosEmEnvio.get(chave)!;
    const resultado = await anterior.envio;
    if (contexto !== contextoDoUsuario()) return "pendente";
    if (anterior.dataUrl === dataUrl && (resultado === "enviado" || anterior.somenteSeAusente === somenteSeAusente)) return resultado;
    if (arquivosEmEnvio.get(chave) === anterior) arquivosEmEnvio.delete(chave);
  }
  const envio = (async (): Promise<ResultadoEnvio> => {
    try {
      const r = await chamar(somenteSeAusente ? "putPhotoSeAusente" : "putPhoto", { id, dataUrl });
      if (!somenteSeAusente) return r?.ok ? "enviado" : "pendente";
      if (r?.criado === true) return "enviado";
      if (r?.criado !== false) return "pendente";
      const existente = await chamar("getPhoto", { id });
      if (!existente?.dataUrl) return "pendente";
      return existente.dataUrl === dataUrl ? "enviado" : "conflito";
    }
    catch (erro) {
      if (erro instanceof ErroHttp && [400, 403, 413, 415, 422].includes(erro.status)) return "recusado";
      return "pendente";
    }
  })();
  const atual = { dataUrl, somenteSeAusente, envio };
  arquivosEmEnvio.set(chave, atual);
  try { return await envio; }
  finally { if (arquivosEmEnvio.get(chave) === atual) arquivosEmEnvio.delete(chave); }
}
export async function enviarArquivoNuvem(id: string, dataUrl: string, somenteSeAusente = false): Promise<boolean> {
  return await enviarArquivoComResultado(id, dataUrl, somenteSeAusente) === "enviado";
}
export async function buscarArquivoNuvem(id: string): Promise<string | null> {
  if (!syncConfigurado()) return null;
  try { const r = await chamar("getPhoto", { id }); return (r?.dataUrl as string | null) ?? null; }
  catch { return null; }
}

let reenviandoAnexos = false;
/** Retenta documentos que este aparelho guardou antes de uma interrupção. */
export async function reenviarAnexosPendentes(): Promise<void> {
  if (reenviandoAnexos || !syncHabilitado() || !navigator.onLine) return;
  const sessao = obterSessao();
  if (sessao?.perfil !== "ADMIN_RH" || sessao.conferindoAcesso) return;
  const contexto = contextoDoUsuario();
  reenviandoAnexos = true;
  try {
    for (const colecao of ["documentos", "repositorio"] as const) {
      for (const registro of obterDinamico(colecao)) {
        if (contexto !== contextoDoUsuario() || !syncHabilitado() || !navigator.onLine) return;
        if (!registro.arquivoEmBlob || registro.arquivoNaNuvem === true) continue;
        if ([...lerFila(), ...falhasSync()].some(a => mesma(a, { colecao, id: registro.id }))) continue;
        const chave = `doc:${registro.id}`;
        const chaveLocalAnexo = chaveAnexoLocal(registro.id, registro.arquivoVersao);
        const dataUrl = await getBlob(chaveLocalAnexo);
        if (!dataUrl || contexto !== contextoDoUsuario()) continue;
        const resultado = await enviarArquivoComResultado(chave, dataUrl, true);
        if (resultado === "pendente" || (colecao !== "repositorio" && resultado !== "enviado")) continue;
        if (contexto !== contextoDoUsuario() || dataUrl !== await getBlob(chaveLocalAnexo)) continue;
        await executarEdicaoLocal(() => {
          if (contexto !== contextoDoUsuario() || obterSessao()?.conferindoAcesso) return;
          const atual = obterDinamico(colecao).find(item => item.id === registro.id);
          if (!atual?.arquivoEmBlob || atual.arquivoVersao !== registro.arquivoVersao || atual.arquivoNaNuvem === true) return;
          if (resultado === "enviado") atualizarEm(colecao, registro.id, { arquivoNaNuvem: true });
          else if (colecao === "repositorio" && atual.arquivoPendencia !== resultado) {
            atualizarEm("repositorio", registro.id, { arquivoPendencia: resultado });
          }
        });
      }
    }
  } finally { reenviandoAnexos = false; }
}

// Apaga TODOS os registros de uma ou mais coleções — LOCAL e na NUVEM. É o
// "recomeçar do zero" de um conjunto de lançamentos (ex.: folha + plano de contas)
// sem tocar no resto (cadastro etc.). Também limpa a fila pendente dessas coleções
// para não re-subir nada. Sem isso, dados antigos na nuvem voltavam ao importar.
export async function apagarColecoes(nomes: string[]): Promise<{ nome: string; apagadosNuvem: number; erroNuvem: boolean }[]> {
  if (!syncHabilitado() || !navigator.onLine) throw new Error("Conecte o RH à nuvem antes de limpar os lançamentos.");
  const escolhidas = [...new Set(nomes)];
  if (!escolhidas.length || escolhidas.some(nome => !(NOMES_COLECOES as readonly string[]).includes(nome))) throw new Error("Selecione coleções válidas para arquivar.");
  epocaDados++;
  setStatus("syncing");
  try {
    let contagem: Record<string, number>;
    try {
      const revisao = await chamar("rev");
      const resumo = await chamar("resumo");
      if (!resumo.contagem || typeof resumo.contagem !== "object" || escolhidas.some(nome => !Number.isSafeInteger(resumo.contagem[nome] ?? 0) || (resumo.contagem[nome] ?? 0) < 0)) throw new Error("Não foi possível conferir os lançamentos.");
      contagem = resumo.contagem;
      // Uma única transação: folha e plano não podem ficar pela metade.
      await chamar("aplicarRetrato", { dados: Object.fromEntries(escolhidas.map(nome => [nome, []])), rev: revisao.rev ?? 0, substituir: true });
    } catch (e) {
      if (e instanceof SessaoAlterada) throw e;
      marcarErro("envio", e);
      return escolhidas.map(nome => ({ nome, apagadosNuvem: 0, erroNuvem: true }));
    }
    zerarRev();
    try {
      for (const nome of escolhidas) aplicarSemSync(() => definirColecaoDinamica(nome, [] as RegistroGenerico[]));
      gravarFila(lerFila().filter(a => !escolhidas.includes(a.colecao)));
      gravarMassa(lerMassa().filter(nome => !escolhidas.includes(nome)));
    } catch {
      throw new Error("A nuvem confirmou o arquivamento, mas este aparelho não terminou de atualizar. Não importe ainda; libere espaço e sincronize novamente.");
    }
    marcarErro("envio");
    return escolhidas.map(nome => ({ nome, apagadosNuvem: contagem[nome] ?? 0, erroNuvem: false }));
  } finally { recalcStatus(); }
}

// --------------------------- conflitos --------------------------------------
export function aceitarServidor(colecao: string, id: string) {
  const acao = lerFila().find((a) => mesma(a, { colecao, id }) && a.conflito);
  const env = acao?.servidor;
  if (env?.registro) {
    aplicarSemSync(() => {
      const arr = obterDinamico(colecao) as unknown as Reg[];
      if (env.registro._apagado) {
        definirColecaoDinamica(colecao, arr.filter((r) => r.id !== id) as RegistroGenerico[]); // servidor apagou → some local
        return;
      }
      const existe = arr.some((r) => r.id === id);
      definirColecaoDinamica(colecao, (existe ? arr.map((r) => (r.id === id ? env.registro : r)) : [env.registro, ...arr]) as RegistroGenerico[]);
    });
  }
  gravarFila(lerFila().filter((a) => !mesma(a, { colecao, id })));
  recalcStatus();
}
export function sobrescreverServidor(colecao: string, id: string) {
  const fila = lerFila();
  const conflito = fila.find(a => mesma(a, { colecao, id }) && a.conflito);
  if (!conflito) return;
  const ultima = fila.filter(a => mesma(a, { colecao, id })).slice(-1)[0]!;
  if (conflito.servidor?.registro._apagado && ultima.tipo !== "delete") throw new Error("Este registro foi arquivado na nuvem. Confira uma restauração antes de recuperá-lo.");
  const baseVersao = conflito.servidor?.registro._rhRev ?? 0;
  if (!Number.isSafeInteger(baseVersao) || Number(baseVersao) < 0) throw new Error("Atualize o conflito antes de escolher a versão local.");
  // Resolver o conflito é uma nova decisão sobre a versão que acabou de chegar.
  // Mantém inclusive uma exclusão pendente; nunca transforma delete em upsert.
  gravarFila([...fila.filter(a => !mesma(a, { colecao, id })), {
    tipo: ultima.tipo, colecao, id, mutationId: novaMutacao(), baseVersao: Number(baseVersao),
  }]);
  recalcStatus();
  void trySync();
}

// --------------------------- ativação / setup -------------------------------
// Testa a conexão com a Edge Function (ping) usando a sessão atual.
export async function testarConexao(): Promise<boolean> {
  if (!syncConfigurado()) return false;
  try {
    const res = await chamar("ping");
    return !!res?.ok;
  } catch { return false; }
}
export async function sincronizarAgora(): Promise<void> {
  if (!syncHabilitado()) throw new Error("Entre e ative a sincronização para continuar.");
  const contexto = contextoDoUsuario();
  await trySync();
  if (contexto !== contextoDoUsuario()) throw new SessaoAlterada("A sessão mudou.");
  if (navigator.onLine && chavesSujasDaConfig().length) await subirConfigSuja();
  if (contexto !== contextoDoUsuario()) throw new SessaoAlterada("A sessão mudou.");
  await pull();
  if (contexto !== contextoDoUsuario()) throw new SessaoAlterada("A sessão mudou.");
  if (navigator.onLine && !erros.get(contexto)?.leitura) await puxarConfig();
  if (contexto !== contextoDoUsuario() || statusSync() !== "ok") throw new Error("A sincronização ainda não foi concluída. Confira as pendências e tente novamente.");
}

// --------------------- config global (nome/cores da empresa) -----------------
// Antes a config só subia no "Enviar tudo" e NUNCA descia — cada computador
// ficava com a sua. Agora: sobe quando o RH salva (com debounce, para não
// disparar a cada arrasto do seletor de cor) e desce uma vez ao abrir o app.
let cfgTimer: ReturnType<typeof setTimeout> | null = null;
/**
 * Sobe para a nuvem SÓ as chaves da config que mudaram neste aparelho.
 *
 * Antes subia obterConfig() inteira, e o servidor gravava por cima: um
 * aparelho com a config de duas horas atrás apagava os 40 vínculos do ERP
 * que outro acabara de fazer (auditoria de 07/09/2026). Agora: as chaves
 * sujas ficam guardadas até a nuvem confirmar; falha (offline, aba fechada)
 * não engole nada — o ciclo de 20 s tenta de novo.
 */
export function enviarConfigNuvem(): void {
  recalcStatus();
  if (!syncHabilitado()) return;
  if (cfgTimer) clearTimeout(cfgTimer);
  const contexto = contextoDoUsuario();
  cfgTimer = setTimeout(() => { cfgTimer = null; if (contexto !== contextoDoUsuario()) return; void subirConfigSuja(); }, 1500);
}
let subindoCfg = false;
async function subirConfigSuja(): Promise<void> {
  if (subindoCfg || !syncHabilitado()) return;
  const chaves = chavesSujasDaConfig();
  if (chaves.length === 0) return;
  const tudo = obterConfig() as unknown as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const k of chaves) patch[k] = tudo[k] ?? null;
  const contexto = contextoDoUsuario();
  subindoCfg = true;
  try {
    const resposta = await chamar("setCfg", { patch });
    if (contexto !== contextoDoUsuario()) return;
    if (resposta?.ok !== true) throw new Error("A nuvem não confirmou o envio.");
    confirmarChavesEnviadas(patch as Partial<Config>);
    marcarErro("configuracoes");
  } catch (erro) {
    if (contexto === contextoDoUsuario() && !(erro instanceof SessaoAlterada)) {
      marcarErro("configuracoes", erro instanceof ErroHttp || eRede(erro) ? erro :
        new Error("A nuvem não confirmou o envio. A alteração continua pendente."), "Envio de configurações");
    }
  } finally {
    subindoCfg = false;
    recalcStatus();
  }
}
async function puxarConfig(): Promise<void> {
  if (!syncHabilitado()) return;
  const contexto = contextoDoUsuario();
  try {
    const r = (await chamar("getCfg")) as { config?: { config?: Record<string, unknown> } | Record<string, unknown> | null };
    if (contexto !== contextoDoUsuario()) return;
    const c = r?.config && typeof r.config === "object" && "config" in r.config ? r.config.config : r?.config;
    if (c !== null && (!c || typeof c !== "object" || Array.isArray(c))) throw new Error();
    // Entra por cima da local, menos nas chaves que mudaram aqui e ainda não subiram.
    if (c) aplicarConfigDaNuvem(c as Partial<Config>);
    marcarErro("leituraConfig");
  } catch (erro) {
    if (contexto === contextoDoUsuario() && !(erro instanceof SessaoAlterada)) {
      marcarErro("leituraConfig", erro instanceof ErroHttp || eRede(erro) ? erro :
        new Error("A configuração local foi mantida. Tente novamente."), "Leitura de configurações");
    }
  } finally {
    recalcStatus();
  }
}

// --------------------------- diagnóstico ------------------------------------
// Só leitura. A primeira página não representa o total da base.
export interface PassoDiag { etapa: string; ok: boolean; detalhe: string }
export async function diagnosticar(): Promise<PassoDiag[]> {
  const conectado = MODO_JWT && !!tokenAtual();
  const out: PassoDiag[] = [{ etapa: "Acesso", ok: conectado, detalhe: conectado
    ? "Sessão presente neste aparelho." : MODO_JWT ? "Entre no RH para consultar." : "Nuvem não configurada." }];
  if (!conectado) return out;
  let etapa = "Conexão";
  const contexto = contextoDoUsuario();
  try {
    if ((await chamar("ping"))?.ok !== true) throw new Error();
    out.push({ etapa, ok: true, detalhe: "Servidor respondeu." });
    etapa = "Leitura";
    if (contexto !== contextoDoUsuario()) throw new SessaoAlterada();
    const r = await chamar("list", { colecoes: ["colaboradores"] });
    if (!Array.isArray(r?.registros) || r.registros.some((item: Envelope) =>
      item?.colecao !== "colaboradores" || !item.registro?.id)) throw new Error();
    const n = r.registros.length;
    const outras = r.nextAfter != null || r.nextOffset != null;
    out.push({ etapa, ok: true, detalhe: `${n} registro${n === 1 ? "" : "s"} na primeira página de colaboradores.${outras ? " Há outras páginas." : ""}` });
  } catch (e) {
    out.push({ etapa, ok: false, detalhe: e instanceof SessaoAlterada ? "A sessão mudou. Repita o diagnóstico."
      : e instanceof ErroHttp ? falhaFinanceira(e) : eRede(e) || (e instanceof Error && e.name === "TimeoutError")
        ? "Sem resposta. Confira a conexão e tente novamente." : "Resposta incompleta. Tente novamente." });
  }
  return out;
}

// Tempo real, na prática:
//  • ENVIO é imediato — cada alteração do usuário chama enfileirar()→trySync() na
//    hora (hook abaixo), então o que você edita sobe assim que é salvo.
//  • RECEBIMENTO é "na hora de olhar" — puxa ao abrir, ao voltar a ficar online,
//    e principalmente ao FOCAR a janela / a aba ficar visível. Assim, quando você
//    olha a tela, ela já está atualizada, sem ficar consultando o servidor à toa.
//  • Um poll leve roda só ENQUANTO a aba está visível (economiza chamadas à
//    Edge Function; nada de requisições com a aba em segundo plano).
registrarMutacao((colecao, tipo, id, versao) => { if (obterSessao()) enfileirar(colecao, tipo, id, versao); });
// Restaurar um backup (importarDados) grava direto no store, sem passar pelo gancho
// de mutação — então empurramos cada coleção importada para a nuvem aqui.
registrarPosImport((colecoes) => {
  if (!obterSessao()) return;
  if (!guardar(K_RESTAURACOES, JSON.stringify([...new Set([...restauracoesPendentes(), ...colecoes])]))) throw new Error("Não foi possível guardar a restauração pendente.");
  const bases = basesMassa(), rev = lerRev().rev;
  if (rev != null) for (const nome of colecoes) if (bases[nome] == null) bases[nome] = rev;
  if (!guardar(K_MASSA_REV, JSON.stringify(bases))) throw new Error("Não foi possível guardar a conferência da restauração.");
  for (const nome of colecoes) marcarMassaPendente(nome);
  void (async () => { for (const nome of colecoes) await enviarColecao(nome); })();
});
if (temWindow) {
  const ativo = () => syncHabilitado() && navigator.onLine;
  const ciclo = (lerDados = true) => {
    if (!ativo()) return;
    void (async () => { for (const nome of lerMassa()) await enviarColecao(nome); })();
    void trySync().then(() => reenviarAnexosPendentes());
    if (lerDados) void pull();
    // A config também anda no ciclo: o que ficou sujo sobe (offline, aba
    // fechada cedo) e o que outro aparelho mudou desce — antes só descia ao
    // abrir, e um aparelho aberto o dia inteiro nunca via o tipo novo.
    const contexto = contextoDoUsuario();
    const epoca = epocaDados;
    void subirConfigSuja().then(() => {
      if (ativo() && contexto === contextoDoUsuario() && epoca === epocaDados) return puxarConfig();
    });
  };
  ciclo(); // ao abrir
  window.addEventListener("online", () => { recalcStatus(); ciclo(); });
  window.addEventListener("impresilk:edicao-confirmada", () => { recalcStatus(); ciclo(); });
  window.addEventListener("offline", () => recalcStatus());
  // Logou → baixa a base completa. Zera a revisão memorizada, senão o pull
  // restrito de antes do login faria o app achar que já está em dia.
  window.addEventListener("impresilk:autenticado", () => { epocaDados++; financeiro = null; zerarRev(); recalcStatus(); ciclo(); if (!financeiro) ouvintes.forEach(cb => cb()); });
  window.addEventListener("impresilk:sessao-encerrada", () => { epocaDados++; financeiro = null; if (cfgTimer) clearTimeout(cfgTimer); recalcStatus(); ouvintes.forEach(cb => cb()); });
  // Ao voltar à aba, o navegador pode emitir os dois sinais em qualquer ordem.
  // Só juntar leituras desse par. Envios, login, reconexão e edições têm
  // gatilhos próprios e não esperam. Uma nova sessão nunca reutiliza o sinal.
  let retorno: { em: number; epoca: number; contexto: string; foco: boolean } | undefined;
  function aoVoltar(foco: boolean) {
    if (document.visibilityState !== "visible" || !ativo()) { retorno = undefined; return; }
    const em = performance.now(), contexto = contextoDoUsuario();
    const par = retorno && retorno.foco !== foco && retorno.epoca === epocaDados &&
      retorno.contexto === contexto && em - retorno.em < 200;
    retorno = par ? undefined : { em, epoca: epocaDados, contexto, foco };
    if (!foco) ciclo(!par);
    else if (!par) void pull();
  }
  window.addEventListener("focus", () => aoVoltar(true));
  document.addEventListener("visibilitychange", () => aoVoltar(false));
  // Poll leve só com a aba visível (≈ a cada 20s) — sensação de tempo real sem gastar créditos à toa.
  setInterval(() => { if (ativo() && document.visibilityState === "visible") ciclo(); }, 20_000);
}
