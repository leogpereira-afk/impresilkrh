import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { IDBFactory } from "fake-indexeddb";

beforeEach(() => {
  vi.resetModules(); localStorage.clear();
  vi.stubGlobal("indexedDB", new IDBFactory());
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("uma abertura bloqueada termina com falha e a próxima tentativa pode guardar o arquivo", async () => {
  const idb = indexedDB;
  const normal = idb.open.bind(idb);
  const abertura = vi.spyOn(idb, "open").mockImplementationOnce(() => new EventTarget() as IDBOpenDBRequest);
  vi.useFakeTimers();
  const blobs = await import("./blobstore");
  const primeira = blobs.putBlob("doc:ficticio", "data:application/pdf;base64,ZmFrZQ==");
  await vi.advanceTimersByTimeAsync(15_000);
  expect(await primeira).toBe(false);
  vi.useRealTimers();
  abertura.mockImplementation(normal);
  expect(await blobs.putBlob("doc:ficticio", "data:application/pdf;base64,ZmFrZQ==")).toBe(true);
  expect(await blobs.getBlob("doc:ficticio")).toContain("ZmFrZQ==");
});
