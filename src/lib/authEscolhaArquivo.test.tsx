// Sessão, ficha e servidor exclusivamente fictícios.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const rede = vi.hoisted(() => ({
  sinal: () => {},
  suspenderResposta: false,
  responder: (_: unknown) => {},
}));
vi.mock("@/lib/supabase", () => ({
  SUPABASE_CONFIGURADO: true, FN_SYNC: "http://teste.local/sync",
  FN_ADMIN_USERS: "", FN_ACESSO_ENTRAR: "", ANON_PUBLICA: "",
  supabase: {
    auth: {
      onAuthStateChange: () => ({}),
      getSession: async () => ({ data: { session: { user: { id: "usuario-ficticio" }, access_token: "ficticio" } } }),
      signOut: async () => ({}),
    },
    from: () => {
      const consulta = {
        select: () => consulta, eq: () => consulta, abortSignal: () => consulta,
        maybeSingle: () => rede.suspenderResposta
          ? new Promise(resolve => { rede.responder = resolve; })
          : Promise.resolve({ data: { perfil: "ADMIN_RH", colaborador_id: "conta-ficticia", ativo: true }, error: null }),
      };
      return consulta;
    },
    channel: (nome: string) => {
      const canal = {
        on: (_evento: string, _filtro: unknown, sinal: () => void) => { if (nome.startsWith("rh-acesso:")) rede.sinal = sinal; return canal; },
        subscribe: (cb: (status: string) => void) => { queueMicrotask(() => cb("SUBSCRIBED")); return canal; },
      };
      return canal;
    },
    removeChannel: async () => {},
  },
}));
vi.mock("./sync", () => ({ pull: async () => {} }));
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
beforeEach(() => { vi.resetModules(); localStorage.clear(); rede.suspenderResposta = false; });
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

it("ao voltar do seletor mantém o campo ativo e suspende a ficha se chegar uma revogação", async () => {
  const sessao = await import("./session");
  sessao.entrar("ADMIN_RH", "conta-ficticia");
  await import("./auth");
  for (let i = 0; i < 15; i++) await Promise.resolve();
  expect(sessao.obterSessao()?.conferindoAcesso).toBeFalsy();
  const div = document.createElement("div"); document.body.appendChild(div);
  const root = createRoot(div); const mudou = vi.fn();
  function Ficha() {
    const atual = sessao.useSessao();
    return atual?.conferindoAcesso ? <p>Conferindo acesso</p> : <input type="file" onChange={mudou} />;
  }
  await act(async () => root.render(<Ficha />));
  const campo = div.querySelector("input")!;
  rede.suspenderResposta = true;
  await act(async () => window.dispatchEvent(new Event("focus")));
  const respostaAntiga = rede.responder;
  expect(div.querySelector("input")).toBe(campo);
  await act(async () => campo.dispatchEvent(new Event("change", { bubbles: true })));
  expect(mudou).toHaveBeenCalledOnce();
  await act(async () => rede.sinal());
  expect(div.textContent).toContain("Conferindo acesso");
  await act(async () => {
    rede.responder({ data: null, error: null });
    respostaAntiga({ data: { perfil: "ADMIN_RH", colaborador_id: "conta-ficticia", ativo: true }, error: null });
  });
  await act(async () => root.unmount()); div.remove();
});
