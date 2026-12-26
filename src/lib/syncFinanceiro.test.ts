// Servidor, contas e coleções inteiramente fictícios.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { webcrypto } from "node:crypto";

vi.mock("./auth", () => ({ MODO_JWT: true, tokenAtual: () => "simulado" }));
vi.mock("./supabase", () => ({ FN_SYNC: "https://teste.invalid/sync" }));

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("BroadcastChannel", undefined);
  vi.stubGlobal("crypto", webcrypto);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  vi.spyOn(window, "addEventListener").mockImplementation(() => {});
  vi.spyOn(document, "addEventListener").mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

async function iniciar() {
  const a = await import("./armazemLocal");
  await a.prontoArmazem();
  const sessao = await import("./session");
  sessao.entrar("ADMIN_RH", "conta-de-teste");
  const sync = await import("./sync");
  const store = await import("./store");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  return { a, sessao, sync, store };
}
const resp = (dados: unknown, status = 200) => new Response(JSON.stringify(dados), { status });
const rev = () => resp({ rev: 2, porColecao: { pagamentos: 2, planoContas: 2 } });
const pagina = (colecao: string, nextAfter: string | null = null) =>
  resp({ registros: [{ colecao, registro: { id: "teste", competencia: "2026-01" } }], nextAfter });

it("em aparelho limpo aguarda a última página e ambas as coleções depois do login", async () => {
  const { sync, store, sessao } = await iniciar();
  let concluir!: (resposta: Response) => void;
  const espera = new Promise<Response>(resolve => { concluir = resolve; });
  const f = vi.fn().mockResolvedValueOnce(rev()).mockResolvedValueOnce(pagina("pagamentos", "mais")).mockReturnValueOnce(espera);
  vi.stubGlobal("fetch", f);
  const leitura = sync.pull();
  expect(sync.leituraFinanceira()).toMatchObject({ estado: "lendo", semCopia: true });
  await vi.waitFor(() => expect(f).toHaveBeenCalledTimes(3));
  expect(store.obter("pagamentos")).toHaveLength(0);
  expect(sync.leituraFinanceira().estado).toBe("lendo");
  concluir(pagina("planoContas"));
  await leitura;
  expect(store.obter("pagamentos")).toHaveLength(1);
  expect(store.obter("planoContas")).toHaveLength(1);
  expect(sync.leituraFinanceira().estado).toBe("pronta");
  sessao.entrar("ADMIN_RH", "outra-conta");
  expect(sync.leituraFinanceira().estado).toBe("inicial");
});

it("separa falha pós-login de base vazia, inclusive após uma consulta só de cadastros", async () => {
  const { sync, store } = await iniciar();
  const f = vi.fn().mockResolvedValueOnce(rev()).mockResolvedValueOnce(resp({}, 503))
    .mockResolvedValueOnce(resp({ registros: [] })).mockResolvedValueOnce(rev())
    .mockResolvedValueOnce(resp({ registros: [], nextAfter: null }));
  vi.stubGlobal("fetch", f);
  await sync.pull();
  expect(sync.leituraFinanceira()).toMatchObject({ estado: "erro", motivo: expect.stringContaining("503") });
  await sync.pull(true);
  expect(sync.leituraFinanceira().estado).toBe("erro");
  sync.tentarSincronizarFinanceiro();
  expect(sync.leituraFinanceira().estado).toBe("lendo");
  await vi.waitFor(() => expect(sync.leituraFinanceira().estado).toBe("pronta"));
  expect(store.obter("pagamentos")).toHaveLength(0);
  expect(store.obter("planoContas")).toHaveLength(0);
});

it("mostra falha por tempo esgotado e conserva a cópia do aparelho", async () => {
  const { sync, store, a } = await iniciar();
  store.definirColecaoDinamica("pagamentos", [{ id: "local" }]);
  await a.confirmarArmazem();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const pendente = vi.fn((_url, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal!.addEventListener("abort", () => reject(init.signal!.reason));
  }));
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(rev()).mockImplementationOnce(pendente));
  const leitura = sync.pull();
  await vi.waitFor(() => expect(pendente).toHaveBeenCalledOnce());
  await vi.advanceTimersByTimeAsync(30_001);
  await leitura;
  expect(sync.leituraFinanceira()).toMatchObject({ estado: "erro", motivo: expect.stringContaining("tempo"), semCopia: false });
  expect(store.obter("pagamentos")).toHaveLength(1);
});

it("falha de rede e registro incompleto não viram competência vazia", async () => {
  const { sync, store } = await iniciar();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  await sync.pull();
  expect(sync.leituraFinanceira()).toMatchObject({ estado: "erro", motivo: expect.stringContaining("Sem conexão") });
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(rev()).mockResolvedValueOnce(
    resp({ registros: [{ colecao: "pagamentos", registro: {} }], nextAfter: null }),
  ));
  await sync.pull();
  expect(store.obter("pagamentos")).toHaveLength(0);
  expect(sync.leituraFinanceira()).toMatchObject({ estado: "erro", motivo: expect.stringContaining("incompleta") });
});

it("revisão local sem coleções não autoriza mostrar zero ou ignorar a lista", async () => {
  const { sync, store, a } = await iniciar();
  const { chaveLocal } = await import("./armazenamentoUsuario");
  a.gravarArmazem(chaveLocal("impresilk.sync.rev"), JSON.stringify({ rev: 2, porColecao: { pagamentos: 2 } }));
  await a.confirmarArmazem();
  const f = vi.fn().mockResolvedValueOnce(rev()).mockResolvedValueOnce(pagina("pagamentos"));
  vi.stubGlobal("fetch", f);
  await sync.pull();
  expect(f).toHaveBeenCalledTimes(2);
  expect(store.obter("pagamentos")).toHaveLength(1);
  expect(sync.leituraFinanceira().estado).toBe("pronta");
});

it("diagnóstico só consulta e valida a leitura sem afirmar um total inexistente", async () => {
  const { sync } = await iniciar();
  const chamadas: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
    const { action } = JSON.parse(init.body); chamadas.push(action);
    if (action === "list") return pagina("colaboradores", "mais");
    return resp({ ok: true });
  }));
  const resultado = await sync.diagnosticar();
  expect(chamadas).toEqual(["ping", "list"]);
  expect(resultado.every(p => p.ok)).toBe(true);
  expect(resultado[resultado.length - 1]?.detalhe).toContain("1 registro");
  expect(resultado[resultado.length - 1]?.detalhe).toContain("página");
});

it("diagnóstico reconhece resposta de leitura incompleta", async () => {
  const { sync } = await iniciar();
  vi.stubGlobal("fetch", vi.fn(async () => resp({ ok: true })));
  const resultado = await sync.diagnosticar();
  expect(resultado[resultado.length - 1]?.ok).toBe(false);
});

it("uma recusa de sessão na consulta de revisão interrompe a leitura antes da lista", async () => {
  const { sync } = await iniciar();
  const f = vi.fn(async () => resp({ erro: "recusada" }, 401));
  vi.stubGlobal("fetch", f);
  await sync.pull();
  expect(f).toHaveBeenCalledTimes(1);
  expect(sync.statusSync()).toBe("erro");
  expect(sync.leituraFinanceira().motivo).toContain("sessão");
});

it("preserva a fila sem esgotar tentativas enquanto a sessão está recusada", async () => {
  const { sync, store } = await iniciar();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  store.criarEm("tarefas", { id: "teste-um", titulo: "Exemplo 1" });
  store.criarEm("tarefas", { id: "teste-dois", titulo: "Exemplo 2" });
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  const f = vi.fn(async () => resp({ erro: "sessão" }, 401));
  vi.stubGlobal("fetch", f);
  for (let i=0;i<26;i++) await sync.trySync();
  expect(f).toHaveBeenCalledTimes(26);
  expect(sync.pendentesSync()).toBe(2);
  expect(sync.falhasSync()).toHaveLength(0);
  vi.stubGlobal("fetch", vi.fn(async () => resp({ ok:true, versao:1 })));
  await sync.trySync();
  expect(sync.pendentesSync()).toBe(0);
});
