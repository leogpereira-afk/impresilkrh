import { afterEach, beforeEach, expect, it, vi } from "vitest";
const espera = vi.hoisted(() => ({ terminar: () => {}, promessa: null as Promise<void> | null }));
vi.mock("./auth", () => ({ MODO_JWT: true, tokenAtual: () => "token-ficticio" }));
vi.mock("./supabase", () => ({ FN_SYNC: "http://rh-teste.local/sync" }));
vi.mock("./copiaAnterior", () => ({ prepararCopiaAnterior: () => espera.promessa, lerCopiaAnterior: async () => ({}) }));
beforeEach(() => {
  vi.resetModules(); localStorage.clear(); vi.stubGlobal("indexedDB", undefined);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  vi.spyOn(window, "addEventListener").mockImplementation(() => {});
  vi.spyOn(document, "addEventListener").mockImplementation(() => {});
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("uma troca de conta durante a leitura libera o indicador de sincronização", async () => {
  const sessao = await import("./session"); sessao.entrar("ADMIN_RH", "primeira-ficticia");
  espera.promessa = new Promise(resolve => { espera.terminar = resolve; });
  const sync = await import("./sync");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  const requisicao = vi.fn().mockRejectedValue(new Error("Sem rede no teste"));
  vi.stubGlobal("fetch", requisicao);
  const leitura = sync.pull();
  expect(sync.statusSync()).toBe("syncing");
  sessao.entrar("ADMIN_RH", "segunda-ficticia");
  espera.terminar();
  await leitura;
  expect(requisicao).not.toHaveBeenCalled();
  expect(sync.statusSync()).not.toBe("syncing");
});
