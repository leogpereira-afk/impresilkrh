import { afterEach, expect, it, vi } from "vitest";
import { abrirBanco, concluirTransacao } from "./indexedDBSeguro";

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it("fecha uma abertura que só respondeu depois do prazo", async () => {
  vi.useFakeTimers();
  const requisicao = new EventTarget() as IDBOpenDBRequest;
  const fechar = vi.fn();
  vi.stubGlobal("indexedDB", { open: () => requisicao });
  const abertura = abrirBanco("banco-ficticio", 1, () => {}).catch((erro: Error) => erro);
  await vi.advanceTimersByTimeAsync(9_000);
  expect(await abertura).toBeInstanceOf(Error);
  Object.defineProperty(requisicao, "result", { value: { close: fechar } });
  requisicao.onsuccess?.call(requisicao, new Event("success"));
  expect(fechar).toHaveBeenCalledOnce();
});

it("uma transação sem resposta é abortada antes de retornar falha", async () => {
  vi.useFakeTimers();
  const tx = { abort: vi.fn(), error: null } as unknown as IDBTransaction;
  const resultado = concluirTransacao(tx).catch((erro: Error) => erro);
  await vi.advanceTimersByTimeAsync(9_000);
  expect(await resultado).toBeInstanceOf(Error);
  expect(tx.abort).toHaveBeenCalledOnce();
});
