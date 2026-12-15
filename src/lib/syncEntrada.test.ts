// Dados, conta e servidor fictícios. Exercita os gatilhos da sincronização real.
import { afterEach, expect, it, vi } from "vitest";
vi.mock("./auth", () => ({ MODO_JWT: true, tokenAtual: () => "sessao-ficticia" }));
vi.mock("./supabase", () => ({ FN_SYNC: "https://exemplo.test/sync" }));

afterEach(() => {
  vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks();
  vi.unstubAllGlobals(); localStorage.clear();
});

it("confere configuração uma vez e reúne foco e visibilidade, preservando envio e atualização periódica", async () => {
  vi.useFakeTimers(); vi.resetModules(); localStorage.clear();
  const janela = new EventTarget(), pagina = new EventTarget();
  vi.spyOn(window, "addEventListener").mockImplementation(janela.addEventListener.bind(janela));
  vi.spyOn(document, "addEventListener").mockImplementation(pagina.addEventListener.bind(pagina));
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  const visibilidade = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  const acoes: string[] = [];
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    const {action} = JSON.parse(String(init.body)); acoes.push(action);
    return new Response(JSON.stringify({ok:true, config:{}, registros:[], rev:1}));
  });
  const qtd = (acao: string) => acoes.filter(a => a === acao).length;
  (await import("./session")).entrar("ADMIN_RH", "ficticio");
  await import("./sync");
  await vi.advanceTimersByTimeAsync(500);
  expect(qtd("getCfg")).toBe(1);
  acoes.length = 0;
  janela.dispatchEvent(new Event("impresilk:autenticado"));
  await vi.advanceTimersByTimeAsync(500);
  expect(qtd("getCfg")).toBe(1);
  expect(qtd("rev")).toBe(1);

  for (const focoPrimeiro of [false, true]) {
    acoes.length = 0;
    if (focoPrimeiro) janela.dispatchEvent(new Event("focus"));
    pagina.dispatchEvent(new Event("visibilitychange"));
    if (!focoPrimeiro) janela.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(500);
    expect(qtd("getCfg")).toBe(1);
    expect(qtd("rev")).toBe(1);
  }
  acoes.length = 0;
  visibilidade.mockReturnValue("hidden");
  await vi.advanceTimersByTimeAsync(20_000);
  expect(acoes).toEqual([]);
  visibilidade.mockReturnValue("visible");
  await vi.advanceTimersByTimeAsync(20_000);
  expect(qtd("rev")).toBe(1);
  expect(qtd("getCfg")).toBe(1);
  acoes.length = 0;
  (await import("./store")).salvarConfig({empresaCidade:"Cidade Fictícia"});
  janela.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(500);
  expect(qtd("setCfg")).toBe(1);
  expect(acoes.indexOf("getCfg")).toBeGreaterThan(acoes.indexOf("setCfg"));
});
