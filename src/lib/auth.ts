// ============================================================================
// Login real (cliente) — via Supabase Auth. A senha é verificada pelo próprio
// Supabase (nunca no navegador); a sessão do app (perfil + colaborador) vem da
// tabela "perfis" logo após o login. Continua sendo login por NOME (não
// e-mail) — ver Login.tsx — através de um e-mail sintético interno.
//
// Compatibilidade: mantém a MESMA superfície de antes (loginServidor, ErroAuth,
// tokenAtual, definirSenhaUsuario, removerSenhaUsuario, listarContasServidor,
// trocarMinhaSenha, logadoNoServidor, MODO_JWT) para não quebrar Login.tsx,
// PainelControle.tsx, MeuPerfil.tsx nem o módulo de sync.
// ============================================================================
import type { Session } from "@supabase/supabase-js";
import { supabase, SUPABASE_CONFIGURADO, FN_ADMIN_USERS, FN_ACESSO_ENTRAR, ANON_PUBLICA } from "@/lib/supabase";
import { entrar, sair, obterSessao, type Sessao } from "@/lib/session";
import { criarVigiaAcesso } from "@/lib/vigiaAcesso";
import { criarVigiaCadastros } from "@/lib/vigiaCadastros";
import { suspenderAcessoRH, confirmarAcessoRH } from "@/lib/session";
import type { Perfil } from "@/data/types";

export const MODO_JWT: boolean = SUPABASE_CONFIGURADO;

const temWindow = typeof window !== "undefined";
const DOMINIO_SINTETICO = "rh.impresilk.local";

export const normalizarUsuario = (s: string) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const emailSintetico = (usuario: string) => `${normalizarUsuario(usuario).replace(/\s+/g, ".")}@${DOMINIO_SINTETICO}`;

export class ErroAuth extends Error {
  constructor(public tipo: "indisponivel" | "credencial" | "rede", msg: string) { super(msg); }
}

// Sessão do Supabase cacheada em memória: getSession() é assíncrono, mas várias
// partes do app (status de sync, cabeçalho das chamadas) precisam de uma leitura
// SÍNCRONA do token atual. Mantida em dia pelo listener + getSession inicial.
let sessaoAtual: Session | null = null;
if (temWindow && supabase) {
  const cadastros = criarVigiaCadastros({
    podeAtualizar: () => obterSessao()?.perfil === "ADMIN_RH" && navigator.onLine,
    atualizar: async () => { await (await import("./sync")).pull(true); },
    observar: (sinal, conectado) => {
      const canal = supabase!.channel(`rh-cadastros:${crypto.randomUUID()}`).on("postgres_changes", {
        event: "*", schema: "public", table: "rh_cadastros_sinais",
      }, sinal).subscribe(status => conectado(status === "SUBSCRIBED"));
      return () => { void supabase!.removeChannel(canal); };
    },
  });
  const vigia = criarVigiaAcesso<Sessao>({
    consultar: perfilDoUsuario,
    suspender: suspenderAcessoRH,
    aplicar: confirmarAcessoRH,
    revogar: () => sair(),
    podeConferir: () => !!obterSessao() && navigator.onLine && document.visibilityState !== "hidden",
    observar: (id, sinal, conectado) => {
      // O canal carrega só um sinal do próprio usuário; nunca dados de RH.
      const canal = supabase!.channel(`rh-acesso:${id}`).on("postgres_changes", {
        event: "*", schema: "public", table: "rh_acesso_sinais", filter: `user_id=eq.${id}`,
      }, sinal).subscribe(status => conectado(status === "SUBSCRIBED"));
      return () => { void supabase!.removeChannel(canal); };
    },
  });
  suspenderAcessoRH();
  window.addEventListener("impresilk:sessao-encerrada", () => {
    const tinhaSessao = !!sessaoAtual;
    sessaoAtual = null;
    cadastros.usuario(null);
    vigia.parar();
    if (tinhaSessao) void supabase!.auth.signOut({ scope: "local" });
  });
  let eventoAuth = 0;
  supabase.auth.onAuthStateChange((ev, s) => {
    eventoAuth++;
    sessaoAtual = s;
    vigia.suspender();
    // Não executar consultas dentro do lock do callback do Supabase Auth.
    const versao = eventoAuth;
    queueMicrotask(() => {
      if (versao !== eventoAuth) return;
      cadastros.usuario(s?.user.id ?? null);
      if (!s) { vigia.usuario(null); if (ev === "SIGNED_OUT") sair(); return; }
      vigia.usuario(s.user.id);
    });
  });
  const inicio = eventoAuth;
  void supabase.auth.getSession().then(({ data }) => {
    if (inicio !== eventoAuth) return;
    sessaoAtual = data.session ?? null;
    cadastros.usuario(data.session?.user.id ?? null);
    if (!data.session || !obterSessao()) { sair(); return; }
    vigia.usuario(data.session.user.id);
  }).catch(() => vigia.suspender());
  // Login termina depois do callback Auth: reconfere quando a sessão local nasce.
  window.addEventListener("impresilk:autenticado", () => { if (sessaoAtual) void vigia.conferir(); });
  window.addEventListener("offline", () => { vigia.desconectar(); cadastros.desconectar(); });
  window.addEventListener("online", () => { vigia.reconectar(); cadastros.reconectar(); });
  window.addEventListener("focus", () => { void vigia.conferirEmSegundoPlano(); });
  window.addEventListener("storage", e => {
    if (e.key === "impresilk.rh.v1:sessao" || (e.key === null && e.storageArea === localStorage)) void vigia.conferir();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") vigia.suspender(); else void vigia.conferir();
  });
  // Recuperação auxiliar; a revogação normal chega pelo canal, sem esperar o timer.
  setInterval(() => { if (obterSessao() && navigator.onLine && document.visibilityState !== "hidden") void vigia.conferirEmSegundoPlano(); }, 60_000);
}

// Token guardado, se ainda válido (o supabase-js já cuida do refresh sozinho).
export function tokenAtual(): string | null {
  // Ao voltar à aba, o foco pode disparar antes da renovação do Supabase.
  if (sessaoAtual?.expires_at != null && sessaoAtual.expires_at * 1000 <= Date.now()) return null;
  return sessaoAtual?.access_token && obterSessao() ? sessaoAtual.access_token : null;
}

async function perfilDoUsuario(userId: string): Promise<Sessao | null> {
  if (!supabase) return null;
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), 10_000);
  let resultado;
  try {
    resultado = await supabase.from("perfis").select("perfil, colaborador_id, ativo").eq("user_id", userId).abortSignal(controle.signal).maybeSingle();
  } finally {
    clearTimeout(timer);
  }
  const { data, error } = resultado;
  if (error) throw new ErroAuth("indisponivel", "Não foi possível conferir seu acesso. Tente novamente.");
  if (!data || data.ativo === false || !["ADMIN_RH", "GESTOR", "COLABORADOR"].includes(data.perfil) || !data.colaborador_id) return null;
  return { perfil: data.perfil as Perfil, colaboradorId: data.colaborador_id };
}

// Faz login no Supabase Auth. Sucesso → guarda a sessão, define a sessão do
// app e avisa o módulo de sync.
//
// Até 11/08/2026 QUALQUER falha virava ErroAuth("indisponivel") de propósito,
// para o Login.tsx cair no login local: nem todo mundo tinha conta no servidor,
// e travar essa gente seria pior. O preço era que senha errada TAMBÉM caía no
// local — e lá a senha geral do app (escrita no bundle público) abria a porta.
//
// Agora as SEIS pessoas do quadro têm conta de servidor, então senha errada é
// senha errada: lança "credencial" e o login para ali. "indisponivel" fica só
// para o que realmente é indisponibilidade — sem conta no servidor, sem perfil
// vinculado, ou Supabase fora do ar.
export async function loginServidor(nome: string, senha: string, lembrar = false): Promise<Sessao> {
  if (!supabase) throw new ErroAuth("indisponivel", "Login por servidor não configurado.");

  /* PRIMEIRO A ENTRADA ÚNICA, COM O USUÁRIO CURTO.
     O RH é o único dos sete cuja chave de login é o NOME COMPLETO — herança
     dele, de antes de tudo. Nos outros seis a pessoa digita "leonardo". Aqui a
     entrada única é tentada com o que foi digitado: se for o usuário curto, ela
     resolve a identidade certa e devolve a sessão pronta.
     Falhando, segue o caminho de sempre (nome completo → e-mail sintético), que
     continua atendendo quem não está na tabela nova. */
  if (FN_ACESSO_ENTRAR && ANON_PUBLICA) {
    try {
      const r = await fetch(FN_ACESSO_ENTRAR, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON_PUBLICA,
                   Authorization: `Bearer ${ANON_PUBLICA}` },
        body: JSON.stringify({ action: "entrar", usuario: nome, senha }),
      });
      if (r.ok) {
        const corpo = await r.json();
        const ses = corpo?.sessao;
        if (ses?.access_token && ses?.refresh_token) {
          const { data } = await supabase.auth.setSession({
            access_token: ses.access_token, refresh_token: ses.refresh_token,
          });
          if (data?.session?.user) {
            sessaoAtual = data.session;
            const perfilUnico = await perfilDoUsuario(data.session.user.id);
            if (perfilUnico) {
              entrar(perfilUnico.perfil, perfilUnico.colaboradorId, lembrar);
              if (temWindow) window.dispatchEvent(new CustomEvent("impresilk:autenticado"));
              return perfilUnico;
            }
            // Entrou na casa, mas não tem lugar AQUI: não é falha de senha.
            await supabase.auth.signOut();
            sessaoAtual = null;
            throw new ErroAuth("indisponivel", "Seu acesso não inclui o RH. Fale com a direção.");
          }
        }
      }
    } catch (e) {
      if (e instanceof ErroAuth) throw e;
      /* rede/CORS: cai no caminho de sempre */
    }
  }

  let auth: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>;
  try {
    auth = await supabase.auth.signInWithPassword({ email: emailSintetico(nome), password: senha });
  } catch {
    throw new ErroAuth("rede", "Sem conexão para entrar. Tente novamente com internet.");
  }
  if (auth.error) {
    // O GoTrue devolve a MESMA mensagem para senha errada e para conta
    // inexistente ("Invalid login credentials"). Como todo mundo do quadro tem
    // conta, o caso comum é senha errada -- e dizer isso e PARAR e mais seguro
    // do que mandar a pessoa para a porta local.
    const cru = String(auth.error.message || "");
    const ehCredencial = /invalid login credentials|invalid_grant/i.test(cru);
    throw new ErroAuth(
      ehCredencial ? "credencial" : "indisponivel",
      ehCredencial ? "Senha incorreta." : (cru || "Login indisponível no momento."));
  }
  sessaoAtual = auth.data.session;
  const sess = await perfilDoUsuario(auth.data.user!.id);
  if (!sess) {
    await supabase.auth.signOut();
    sessaoAtual = null;
    throw new ErroAuth("indisponivel", "Conta sem perfil vinculado. Fale com o RH.");
  }
  entrar(sess.perfil, sess.colaboradorId, lembrar);
  if (temWindow) window.dispatchEvent(new CustomEvent("impresilk:autenticado"));
  return sess;
}

export function logoutAuth(): void {
  sair();
  void supabase?.auth.signOut();
}

/** Está logado pelo servidor (tem crachá válido)? Só aí dá para trocar a senha lá. */
export function logadoNoServidor(): boolean { return MODO_JWT && !!tokenAtual(); }

// ------- provisionamento (somente RH; via Edge Function admin-users) -------
async function chamarAdmin(action: string, payload: Record<string, unknown> = {}): Promise<any> {
  const t = tokenAtual();
  if (!t) throw new Error("Confira a sessão do RH antes de administrar os acessos.");
  const res = await fetch(FN_ADMIN_USERS, {
    method: "POST",
    headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) },
    body: JSON.stringify({ action, ...payload }),
  });
  const data = await res.json().catch(() => ({} as any));
  if (!res.ok) throw new Error(data?.erro || `Erro ${res.status}`);
  return data;
}
export interface ContaServidor { usuario: string; colaboradorId: string; nome?: string; perfil: string; atualizadoEm: string }
export const definirSenhaUsuario = (p: { usuario: string; colaboradorId: string; perfil: string; nome?: string; senha: string }) =>
  chamarAdmin("provisionar", p);
/** Revoga a conta no servidor. Pelo colaborador quando possível — é o que o servidor guarda. */
export const removerSenhaUsuario = (alvo: string | { colaboradorId: string }): Promise<{ ok: boolean; removido?: boolean }> =>
  chamarAdmin("removerAcesso", typeof alvo === "string" ? { usuario: alvo } : { colaboradorId: alvo.colaboradorId }) as Promise<{ ok: boolean; removido?: boolean }>;
/** Ativa/desativa ou troca o perfil da conta NO SERVIDOR (login e sync conferem `perfis`). */
export const atualizarPerfilServidor = (p: { colaboradorId: string; perfil?: string; ativo?: boolean }): Promise<{ ok: boolean; atualizado?: boolean }> =>
  chamarAdmin("atualizarPerfil", p) as Promise<{ ok: boolean; atualizado?: boolean }>;

// Lê direto da tabela "perfis" (RLS: ADMIN_RH vê todas as linhas) — não precisa
// de Edge Function.
export async function listarContasServidor(): Promise<ContaServidor[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("perfis").select("usuario, colaborador_id, nome, perfil, atualizado_em");
  if (error) throw new Error(error.message);
  return (data ?? []).map((d) => ({
    usuario: d.usuario, colaboradorId: d.colaborador_id, nome: d.nome ?? undefined, perfil: d.perfil, atualizadoEm: d.atualizado_em,
  }));
}

// ------- cada pessoa troca a PRÓPRIA senha (sem passar pelo RH) -------
// Confere a senha atual re-autenticando (o Supabase não exige a senha antiga
// para updateUser, mas conferir evita que uma sessão esquecida aberta troque a
// senha sem provar identidade) e então atualiza.
export async function trocarMinhaSenha(senhaAtual: string, novaSenha: string, _usuario?: string): Promise<{ ok: true }> {
  if (!supabase) throw new Error("Login por servidor não configurado.");
  const email = sessaoAtual?.user?.email;
  if (!email) throw new Error("Você precisa estar logado para trocar a senha.");
  const check = await supabase.auth.signInWithPassword({ email, password: senhaAtual });
  if (check.error) throw new Error("Senha atual incorreta.");
  sessaoAtual = check.data.session;
  const upd = await supabase.auth.updateUser({ password: novaSenha });
  if (upd.error) throw new Error(upd.error.message || "Não foi possível trocar a senha.");
  return { ok: true };
}
