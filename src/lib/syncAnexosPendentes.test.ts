// Navegadores, contas e documentos deste teste são fictícios.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { IDBFactory } from "fake-indexeddb";
vi.mock("./auth", () => ({ MODO_JWT: true, tokenAtual: () => "token-ficticio" }));
vi.mock("./supabase", () => ({ FN_SYNC: "http://rh-teste.local/sync" }));

beforeEach(() => {
  vi.resetModules(); localStorage.clear();
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("BroadcastChannel", undefined);
  vi.spyOn(window, "addEventListener").mockImplementation(() => {});
  vi.spyOn(document, "addEventListener").mockImplementation(() => {});
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("envia após reconexão só o anexo que existe neste aparelho e confirma após resposta", async () => {
  const armazem = await import("./armazemLocal"); await armazem.prontoArmazem();
  (await import("./session")).entrar("ADMIN_RH", "conta-ficticia");
  const dados = await import("./store");
  dados.definirColecaoDinamica("documentos", [
    { id: "local-ficticio", nome: "Documento", arquivoEmBlob: true, arquivoNaNuvem: false },
    { id: "outro-ficticio", nome: "Outro", arquivoEmBlob: true, arquivoNaNuvem: false },
  ]);
  await armazem.confirmarArmazem();
  const blobs = await import("./blobstore");
  const arquivo = "data:application/pdf;base64,ZmFrZQ==";
  expect(await blobs.putBlob("doc:local-ficticio", arquivo)).toBe(true);
  const pedidos: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url, op) => {
    const corpo = JSON.parse(String(op?.body));
    if (corpo.action === "putPhotoSeAusente") pedidos.push(corpo.id);
    return new Response(JSON.stringify({ ok: true, criado: true, versao: 1 }));
  }));
  const sync = await import("./sync");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  await sync.reenviarAnexosPendentes();
  expect(pedidos).toEqual(["doc:local-ficticio"]);
  expect(dados.obterDinamico("documentos")).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: "local-ficticio", arquivoNaNuvem: true }),
    expect.objectContaining({ id: "outro-ficticio", arquivoNaNuvem: false }),
  ]));
});

it("mantém pendente uma nova versão do arquivo alterada durante o envio", async () => {
  const armazem = await import("./armazemLocal"); await armazem.prontoArmazem();
  (await import("./session")).entrar("ADMIN_RH", "conta-ficticia");
  const dados = await import("./store");
  dados.definirColecaoDinamica("documentos", [{ id: "doc-ficticio", nome: "Documento", arquivoEmBlob: true, arquivoNaNuvem: false }]);
  await armazem.confirmarArmazem();
  const blobs = await import("./blobstore");
  const antigo = "data:application/pdf;base64,YQ==", novo = "data:application/pdf;base64,Yg==";
  await blobs.putBlob("doc:doc-ficticio", antigo);
  let responder!: (resposta: Response) => void;
  let iniciou!: () => void;
  const comecou = new Promise<void>(resolve => { iniciou = resolve; });
  vi.stubGlobal("fetch", vi.fn((_url, op) => {
    const corpo = JSON.parse(String(op?.body));
    if (corpo.action === "putPhotoSeAusente") {
      iniciou();
      return new Promise<Response>(resolve => { responder = resolve; });
    }
    return Promise.resolve(new Response(JSON.stringify({ ok: true, versao: 1 })));
  }));
  const sync = await import("./sync");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  const envio = sync.reenviarAnexosPendentes();
  await comecou;
  await blobs.putBlob("doc:doc-ficticio", novo);
  responder(new Response(JSON.stringify({ ok: true, criado: true })));
  await envio;
  expect(dados.obterDinamico("documentos")[0].arquivoNaNuvem).toBe(false);
  expect(await blobs.getBlob("doc:doc-ficticio")).toBe(novo);
});

it("preserva pendente o arquivo local quando a nuvem possui outra versão", async () => {
  const armazem = await import("./armazemLocal"); await armazem.prontoArmazem();
  (await import("./session")).entrar("ADMIN_RH", "conta-ficticia");
  const dados = await import("./store");
  dados.definirColecaoDinamica("repositorio", [{ id: "doc-ficticio", arquivoVersao: "versao-ficticia", nome: "Documento", arquivoEmBlob: true, arquivoNaNuvem: false }]);
  await armazem.confirmarArmazem();
  const blobs = await import("./blobstore");
  const local = "data:application/pdf;base64,YQ==", nuvem = "data:application/pdf;base64,Yg==";
  await blobs.putBlob("doc:doc-ficticio", nuvem); // cache da versão anterior
  await blobs.putBlob("doc:doc-ficticio:versao-ficticia", local);
  const acoes: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url, op) => {
    const corpo = JSON.parse(String(op?.body)); acoes.push(corpo.action);
    if (corpo.action === "putPhotoSeAusente") return new Response(JSON.stringify({ ok: true, criado: false }));
    if (corpo.action === "getPhoto") return new Response(JSON.stringify({ dataUrl: nuvem }));
    return new Response(JSON.stringify({ ok: true, versao: 1 }));
  }));
  const sync = await import("./sync");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  await sync.reenviarAnexosPendentes();
  expect(acoes.filter(acao => acao === "putPhotoSeAusente" || acao === "getPhoto")).toEqual(["putPhotoSeAusente", "getPhoto"]);
  expect(acoes).not.toContain("putPhoto");
  expect(dados.obterDinamico("repositorio")[0]).toMatchObject({ arquivoNaNuvem: false, arquivoPendencia: "conflito" });
  expect(await blobs.getBlob("doc:doc-ficticio:versao-ficticia")).toBe(local);
});

it("confirma o envio que chegou à nuvem antes de uma resposta perdida", async () => {
  const armazem = await import("./armazemLocal"); await armazem.prontoArmazem();
  (await import("./session")).entrar("ADMIN_RH", "conta-ficticia");
  const dados = await import("./store");
  dados.definirColecaoDinamica("documentos", [{ id: "doc-ficticio", nome: "Documento", arquivoEmBlob: true, arquivoNaNuvem: false }]);
  await armazem.confirmarArmazem();
  const blobs = await import("./blobstore");
  const arquivo = "data:application/pdf;base64,YQ==";
  await blobs.putBlob("doc:doc-ficticio", arquivo);
  vi.stubGlobal("fetch", vi.fn(async (_url, op) => {
    const corpo = JSON.parse(String(op?.body));
    if (corpo.action === "putPhotoSeAusente") return new Response(JSON.stringify({ ok: true, criado: false }));
    if (corpo.action === "getPhoto") return new Response(JSON.stringify({ dataUrl: arquivo }));
    return new Response(JSON.stringify({ ok: true, versao: 1 }));
  }));
  const sync = await import("./sync");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  await sync.reenviarAnexosPendentes();
  expect(dados.obterDinamico("documentos")[0].arquivoNaNuvem).toBe(true);
});

it("distingue arquivo recusado de uma interrupção de rede sem marcar o envio como concluído", async () => {
  const { enviarArquivoComResultado } = await import("./sync");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  const arquivo = "data:application/pdf;base64,YQ==";
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ erro: "Arquivo recusado" }), { status: 400 })));
  expect(await enviarArquivoComResultado("doc:ficticio", arquivo)).toBe("recusado");
  vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Sem rede"); }));
  expect(await enviarArquivoComResultado("doc:ficticio", arquivo)).toBe("pendente");
});
