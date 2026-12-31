import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { webcrypto } from "node:crypto";
import type { Colaborador, Pagamento } from "@/data/types";
import type { LinhaMubi } from "./mubiPagamentos";

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("BroadcastChannel", undefined);
  vi.stubGlobal("crypto", webcrypto);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
});
afterEach(() => {
  vi.clearAllTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function exemplo() {
  const banco = await import("./armazemLocal");
  await banco.prontoArmazem();
  const { MASTER_COLAB_ID } = await import("./rbac");
  const session = await import("./session");
  session.entrar("ADMIN_RH", MASTER_COLAB_ID);
  const store = await import("./store");
  const { compararFinanceiro } = await import("./controleFinanceiro");
  const { aplicarRevisao } = await import("./revisarDivergencias");
  const { contextoDoUsuario } = await import("./armazenamentoUsuario");
  const pessoas = [
    { id: "a", nome: "Exemplo Um", cpf: "123" + "456" + "78901" },
    { id: "b", nome: "Exemplo Dois", cpf: "456" + "123" + "78901", ehDirecao: true },
  ] as Colaborador[];
  const p: Pagamento = {
    id: "x",
    colaboradorId: "a",
    competencia: "2026-03",
    dataPagamento: "2026-03-24",
    pagoEm: "2026-03-24",
    tipo: "Outros",
    valor: 37,
    idMubi: "25",
    statusErp: "PAGO",
    descricao: "Hora extra · 2.8-Honorários Adicionais",
  };
  const lista = [
    p,
    { ...p, id: "y", colaboradorId: "b", idMubi: "26", tipo: "Arrendamento" },
    { ...p, id: "z", valor: 18, idMubi: "29" },
  ];
  const l: LinhaMubi = {
    idMubi: "25",
    nome: pessoas[0].nome,
    ehColaborador: true,
    cpfCnpj: null,
    planoContas: "2.8-Adicionais e serviços",
    tipo: "Outros",
    descricao: "Hora extra",
    valor: 37,
    dataVencimento: p.dataPagamento,
    dataPagamento: p.pagoEm!,
    status: "Pago",
    formaPagamento: "",
    centroCusto: "",
  };
  const consulta = {
    contexto: contextoDoUsuario(),
    em: Date.now(),
    meses: [p.competencia],
    linhas: [
      l,
      {
        ...l,
        idMubi: "26",
        nome: "Fornecedor Fictício",
        ehColaborador: false,
        cpfCnpj: "12" + "345678" + "000190",
        planoContas: "2.8-Equipamentos de proteção individual",
      },
    ],
  };
  store.definirColecao("colaboradores", pessoas);
  store.definirColecao("pagamentos", lista);
  await banco.confirmarArmazem();
  const propostas = compararFinanceiro(lista, pessoas, {}, consulta).flatMap((a) =>
    a.proposta ? [a.proposta] : [],
  );
  expect(propostas).toHaveLength(2);
  return { aplicarRevisao, consulta, propostas, store, session, lista };
}
it("grava só a seleção, arquiva a compra e permite restaurar ambas as linhas", async () => {
  const { aplicarRevisao, consulta, propostas, store, lista } = await exemplo();
  await expect(aplicarRevisao(consulta, propostas)).resolves.toBe(2);
  expect(store.obter("pagamentos")).toEqual([
    { ...lista[0], tipo: "Horas Extras", tipoTravado: true, atualizadoEm: expect.any(String) },
    lista[2],
  ]);
  const [h] = store.obter("recuperacoesFolha");
  expect(h.autorRevisao).toBeTruthy();
  const { planoDeDesfazer } = await import("./previaFolha");
  const r = planoDeDesfazer(h, store.obter("pagamentos"));
  expect(r.recriar).toEqual([lista[1]]);
  expect(r.restaurar).toEqual([lista[0]]);
  await expect(aplicarRevisao(consulta, propostas)).rejects.toThrow();
});
it("não aplica a revisão em ficha alterada, sessão sem permissão ou prévia vencida", async () => {
  const { aplicarRevisao, consulta, propostas, store, session, lista } = await exemplo();
  await expect(aplicarRevisao({ ...consulta, em: 0 }, propostas)).rejects.toThrow();
  await expect(aplicarRevisao(consulta, [{ ...propostas[0], destino: "Salário" }])).rejects.toThrow();
  const alterada = lista.map((p) => (p.id === "x" ? { ...p, valor: 39 } : p));
  store.definirColecao("pagamentos", alterada);
  await expect(aplicarRevisao(consulta, propostas)).rejects.toThrow();
  expect(store.obter("pagamentos")).toEqual(alterada);
  store.definirColecao("pagamentos", lista);
  session.entrar("ADMIN_RH", "outro");
  await expect(aplicarRevisao(consulta, propostas)).rejects.toThrow();
  expect(store.obter("pagamentos")).toEqual([]);
  session.entrar("ADMIN_RH", (await import("./rbac")).MASTER_COLAB_ID);
  expect(store.obter("pagamentos")).toEqual(lista);
  expect(store.obter("recuperacoesFolha")).toHaveLength(0);
});
