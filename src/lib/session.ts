import { useCallback, useSyncExternalStore } from "react";
import type { Perfil } from "@/data/types";

/* A SENHA GERAL MORREU (11/08/2026).
   Ela estava escrita aqui, num bundle público, e abria a conta de qualquer
   pessoa do quadro que ainda não tivesse senha própria. Só continuava viva
   porque removê-la trancaria quem não tinha outra forma de entrar.
   Agora as seis pessoas do RH têm conta no Supabase Auth e entram pela porta
   de verdade — então ela não tem mais para que existir. */
export const SENHA_DEMO = "";
const SESSAO_KEY = "impresilk.rh.v1:sessao";
const TOKEN_KEY = "impresilk.auth.token"; // espelha K_TOKEN de lib/auth.ts

// A sessão ficava gravada PARA SEMPRE: um computador do escritório continuava
// logado como RH meses depois, e quem sentasse ali via a folha inteira. Agora ela
// vale por um tempo de inatividade — cada uso renova; parado além disso, volta
// para a tela de login. Não apaga NENHUM dado, só exige entrar de novo.
const VALIDADE_MS = 12 * 60 * 60 * 1000; // 12 horas paradas

/* "Manter conectado neste aparelho": estende a janela de inatividade para 30
   dias, para quem usa o próprio computador não ter de digitar a senha a cada
   segunda-feira. Continua sendo INATIVIDADE — 30 dias sem abrir e cai também.

   O que isto NÃO faz, de propósito: guardar a senha. Salvar senha no navegador
   de um sistema que mostra folha de pagamento é criar um problema maior do que
   o que resolve — qualquer um que sente na máquina entra, e não há como
   revogar. O que fica gravado é a mesma sessão de sempre, só que com prazo
   maior; "Sair" apaga na hora, como antes.

   Por isso a opção nasce DESLIGADA: numa gráfica há máquina compartilhada, e o
   padrão tem de ser o mais seguro. Quem marca está dizendo "este aparelho é
   meu". */
const VALIDADE_LEMBRAR_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias parados

export interface Sessao {
  perfil: Perfil;
  colaboradorId: string;
  conferindoAcesso?: boolean;
}
interface SessaoGravada extends Sessao {
  visto?: number;    // instante do último uso (ms)
  lembrar?: boolean; // marcou "manter conectado neste aparelho"
}

const temWindow = typeof window !== "undefined";
let cache: Sessao | null | undefined = undefined;
const listeners = new Set<() => void>();

function ler(): Sessao | null {
  if (cache !== undefined) return cache;
  let val: Sessao | null = null;
  if (temWindow) {
    try {
      const raw = window.localStorage.getItem(SESSAO_KEY);
      if (raw) {
        const g = JSON.parse(raw) as SessaoGravada;
        // Sessão antiga (sem carimbo) ganha um carimbo agora em vez de derrubar
        // quem já estava logado no momento da atualização.
        const visto = typeof g?.visto === "number" ? g.visto : Date.now();
        const limite = g?.lembrar ? VALIDADE_LEMBRAR_MS : VALIDADE_MS;
        if (["ADMIN_RH", "GESTOR", "COLABORADOR"].includes(g?.perfil) && typeof g?.colaboradorId === "string" && g.colaboradorId && Number.isFinite(visto) && Date.now() - visto < limite) {
          val = { perfil: g.perfil, colaboradorId: g.colaboradorId };
          // Ler/conferir não é atividade. Só inicializa o carimbo legado.
          if (g.visto == null) gravar(val, visto, !!g.lembrar);
        } else if (g?.perfil) {
          window.localStorage.removeItem(SESSAO_KEY); // expirou
        }
      }
    } catch { val = null; }
  }
  cache = val;
  return val;
}

function gravar(s: Sessao, visto: number, lembrar = false) {
  if (!temWindow) return;
  try { window.localStorage.setItem(SESSAO_KEY, JSON.stringify({ perfil: s.perfil, colaboradorId: s.colaboradorId, visto, lembrar } satisfies SessaoGravada)); } catch { /* cota: segue em memória */ }
}

function emit() {
  listeners.forEach((cb) => cb());
}

export function entrar(perfil: Perfil, colaboradorId: string, lembrar = false): void {
  cache = { perfil, colaboradorId };
  gravar(cache, Date.now(), lembrar);
  emit();
  // Avisa o sync: agora pode baixar a base completa (deslogado ele só traz o
  // cadastro de acesso). O login por servidor dispara o mesmo evento.
  if (temWindow) { try { window.dispatchEvent(new CustomEvent("impresilk:autenticado")); } catch { /* ignora */ } }
}

/** Oculta conteúdo do RH enquanto a autorização remota não foi confirmada. */
export function suspenderAcessoRH(): void {
  const s = ler();
  if (s && !s.conferindoAcesso) { cache = { ...s, conferindoAcesso: true }; emit(); }
}
export function confirmarAcessoRH(s: Sessao): void {
  const atual = ler();
  if (!atual) return; // uma consulta tardia não pode ressuscitar logout
  if (atual.perfil !== s.perfil || atual.colaboradorId !== s.colaboradorId) {
    entrar(s.perfil, s.colaboradorId, lembrarGravado());
  } else { cache = { perfil: s.perfil, colaboradorId: s.colaboradorId }; emit(); }
}

/** Marca atividade: adia a expiração. Chamado a cada navegação/interação. */
export function renovarSessao(): void {
  const antes = cache;
  cache = undefined;
  const s = ler(); // revalida antes de renovar: um clique tardio não reabre.
  // PRESERVA o "manter conectado". Sem repassar `lembrar`, o default `false`
  // apagava a marcação no primeiro clique depois do login — 30 dias viravam 12h,
  // à revelia de quem marcou a caixa.
  if (s) {
    if (antes?.conferindoAcesso) cache = { ...s, conferindoAcesso: true };
    gravar(s, Date.now(), lembrarGravado());
  }
  else if (antes) { emit(); avisarSaida(); }
}

/** Marcou "manter conectado neste aparelho"? Lê o flag persistido. */
export function lembrarGravado(): boolean {
  if (!temWindow) return false;
  try {
    const raw = window.localStorage.getItem(SESSAO_KEY);
    return raw ? !!(JSON.parse(raw) as SessaoGravada)?.lembrar : false;
  } catch { return false; }
}

export function sair(): void {
  cache = null;
  if (temWindow) {
    try { window.localStorage.removeItem(SESSAO_KEY); } catch { /* segue deslogado em memória */ }
    // O crachá do servidor (JWT) também precisa sumir — senão o computador
    // continuava falando com a nuvem como o usuário anterior depois do "Sair".
    try { window.localStorage.removeItem(TOKEN_KEY); } catch { /* ignora */ }
  }
  emit();
  avisarSaida();
}

function avisarSaida() {
  if (temWindow) window.dispatchEvent(new CustomEvent("impresilk:sessao-encerrada"));
}

export function obterSessao(): Sessao | null {
  return ler();
}

export function useSessao(): Sessao | null {
  const subscribe = useCallback((cb: () => void) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }, []);
  return useSyncExternalStore(subscribe, ler, ler);
}

// Vigia da expiração: revalida ao voltar para a aba e a cada 5 min. Quem estourou
// o tempo cai no login sem precisar recarregar a página na mão.
if (temWindow) {
  const conferir = () => {
    const antes = cache;
    cache = undefined;
    const atual = ler();
    if (atual && antes?.conferindoAcesso) cache = { ...atual, conferindoAcesso: true };
    if (antes && !atual) { emit(); avisarSaida(); } // estava logado e expirou
  };
  window.addEventListener("storage", (e) => {
    if (e.key === SESSAO_KEY || (e.key === null && e.storageArea === localStorage)) { cache = undefined; emit(); if (!ler()) avisarSaida(); }
  });
  window.addEventListener("focus", conferir);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") conferir(); });
  setInterval(conferir, 5 * 60 * 1000);
  // Qualquer uso real do sistema adia a expiração (sem gravar a cada tecla).
  let ultima = 0;
  const marcar = () => { const t = Date.now(); if (t - ultima > 60_000) { ultima = t; renovarSessao(); } };
  window.addEventListener("click", marcar, true);
  window.addEventListener("keydown", marcar, true);
}
