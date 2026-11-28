import { afterEach, beforeEach, expect, it, vi } from "vitest";

beforeEach(() => { vi.resetModules(); localStorage.clear(); });
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

it("um aviso interno do armazém não desfaz a suspensão de acesso", async () => {
  const sessao = await import("./session");
  sessao.entrar("ADMIN_RH", "conta-ficticia");
  sessao.suspenderAcessoRH();
  window.dispatchEvent(new StorageEvent("storage"));
  expect(sessao.obterSessao()?.conferindoAcesso).toBe(true);
});

it("uma mudança da sessão em outra aba continua sendo conferida", async () => {
  const sessao = await import("./session");
  sessao.entrar("ADMIN_RH", "conta-ficticia");
  localStorage.removeItem("impresilk.rh.v1:sessao");
  window.dispatchEvent(new StorageEvent("storage", { key: "impresilk.rh.v1:sessao" }));
  expect(sessao.obterSessao()).toBeNull();
});
