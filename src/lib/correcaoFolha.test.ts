import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { webcrypto } from "node:crypto";
import type { Pagamento } from "@/data/types";

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("BroadcastChannel", undefined);
  vi.stubGlobal("crypto", webcrypto);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
});
afterEach(() => { vi.clearAllTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

async function preparar() {
  const banco = await import("./armazemLocal");
  await banco.prontoArmazem();
  (await import("./session")).entrar("ADMIN_RH", "ficticio");
  const store = await import("./store");
  const sync = await import("./sync");
  const { corrigirFolha } = await import("./correcaoFolha");
  const { auditar, definirEscritorDeHistorico } = await import("./auditoria");
  store.definirAuditor(auditar);
  const historico = vi.fn();
  definirEscritorDeHistorico(historico);
  const linhas: Pagamento[] = Array.from({ length: 1800 }, (_, i) => ({
    id: "linha-" + i, colaboradorId: "pessoa-" + i, competencia: "2026-02", tipo: "Outros",
    valor: i + 1, dataPagamento: "2026-02-28", idMubi: "erp-" + i, _rhRev: 4, statusErp: "PAGO", pagoEm: "2026-02-28",
  }));
  store.definirColecao("pagamentos", linhas);
  expect(await banco.confirmarArmazem()).toBe(true);
  const ids = linhas.slice(0, 240).map(p => p.id);
  const itens = [
    { pagamentoIds: ids, conserto: { campo: "tipo" as const, para: "Comissão", travar: true } },
    { pagamentoIds: [ids[0]], conserto: { campo: "competencia" as const, para: "2026-03" } },
  ];
  return { banco, store, sync, linhas, itens, corrigirFolha, historico };
}

it("salva o lote, a fila por revisão e um histórico sem depender de espaço no diário", async () => {
  const { store, sync, linhas, itens, corrigirFolha, historico } = await preparar();
  const aviso = vi.fn();
  window.addEventListener("impresilk:armazenamento-cheio", aviso);
  const setItem = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function(this: Storage, key, valor) {
    if (key.includes("recuperacao:")) throw new DOMException("Sem espaço", "QuotaExceededError");
    setItem.call(this, key, valor);
  });
  expect(() => store.atualizarEm("pagamentos", linhas[0].id, { tipo: "Comissão" })).toThrow();
  expect(aviso).toHaveBeenCalledTimes(1);
  const put = vi.spyOn(IDBObjectStore.prototype, "put");
  await expect(corrigirFolha(linhas, itens)).resolves.toBe(240);
  expect(put.mock.calls.filter(([, k]) => String(k).includes(":col:pagamentos"))).toHaveLength(1);
  expect(aviso).toHaveBeenCalledTimes(1);
  window.removeEventListener("impresilk:armazenamento-cheio", aviso);
  const final = store.obter("pagamentos");
  expect(final[0]).toMatchObject({ ...linhas[0], tipo: "Comissão", tipoTravado: true, competencia: "2026-03" });
  expect(final[239]).toMatchObject({ ...linhas[239], tipo: "Comissão", tipoTravado: true });
  expect(final.slice(240)).toEqual(linhas.slice(240));
  expect(sync.pendentesSync()).toBe(240);
  const fila = JSON.parse((await import("./armazenamentoUsuario")).lerLocal("impresilk.sync.fila")!);
  expect(fila[0]).toMatchObject({ baseVersao: 4, id: linhas[0].id });
  expect(historico).toHaveBeenCalledTimes(1);
  await expect(corrigirFolha(linhas, itens)).rejects.toThrow(/Lote cancelado/);
  expect(sync.pendentesSync()).toBe(240);
});

it("uma transação abortada preserva todas as linhas e a fila anterior", async () => {
  const { banco, store, sync, linhas, itens, corrigirFolha } = await preparar();
  store.atualizarEm("pagamentos", linhas[500].id, { tipo: "Salário" });
  expect(await banco.confirmarArmazem()).toBe(true);
  const antes = store.obter("pagamentos");
  const original = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function(this: IDBObjectStore, ...args) {
    const req = original.apply(this, args);
    if (String(args[1]).includes("impresilk.sync.fila")) this.transaction.abort();
    return req;
  });
  await expect(corrigirFolha(antes, itens)).rejects.toThrow();
  expect(store.obter("pagamentos")).toEqual(antes);
  expect(sync.pendentesSync()).toBe(1);
});

it("não altera o lote se alguma linha estiver travada, tiver mudado ou a sessão perder permissão", async () => {
  const { store, sync, linhas, itens, corrigirFolha } = await preparar();
  const alteradas = linhas.map((p, i) => i === 30 ? { ...p, tipoTravado: true } : p);
  store.definirColecao("pagamentos", alteradas);
  await expect(corrigirFolha(linhas, itens)).rejects.toThrow(/Lote cancelado/);
  await expect(corrigirFolha(alteradas, itens)).rejects.toThrow(/Lote cancelado/);
  expect(store.obter("pagamentos")).toEqual(alteradas);
  (await import("./session")).sair();
  await expect(corrigirFolha(linhas, itens)).rejects.toThrow(/Lote cancelado/);
  expect(sync.pendentesSync()).toBe(0);
});
