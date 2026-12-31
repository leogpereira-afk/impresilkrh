import { describe, expect, it } from "vitest";
import type { Colaborador, Pagamento } from "@/data/types";
import { compararFinanceiro, anterior, resumoAlertas, natureza } from "./controleFinanceiro";
import { paraRegistros, type LinhaMubi } from "./mubiPagamentos";
import { resumoDaPrevia, chaveDoAlarme } from "./previaFolha";

// Exemplos inteiramente fictícios.
const c = { id: "a", nome: "Exemplo Um", cpf: "123" + "456" + "78901", dataAdmissao: "2026-03-03" } as Colaborador;
const b = { id: "b", nome: "Exemplo Dois", cpf: "456" + "123" + "78901" } as Colaborador;
const p: Pagamento = {
  id: "x",
  colaboradorId: c.id,
  competencia: "2026-03",
  dataPagamento: "2026-03-24",
  pagoEm: "2026-03-24",
  tipo: "Outros",
  valor: 37,
  idMubi: "25",
  statusErp: "PAGO",
  descricao: "Hora extra · 2.8-Honorários Adicionais",
};
const l: LinhaMubi = {
  idMubi: "25",
  nome: c.nome,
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
function analisar(
  antes: Partial<Pagamento> = {},
  erp: Partial<LinhaMubi> = {},
  pessoa: Partial<Colaborador> = {},
) {
  return compararFinanceiro(
    [{ ...p, ...antes }],
    [{ ...c, ...pessoa }, b],
    {},
    { meses: [p.competencia], linhas: [{ ...l, ...erp }] },
  )[0];
}
describe("Conferência sem inferir favorecido pelo valor", () => {
  it("impede CPF divergente, código conflitante e documento repetido", () => {
    for (const [linha, pessoas] of [
      [{ ...l, cpfCnpj: "999" + "123" + "12345" }, [c, b]],
      [{ ...l, cpfCnpj: c.cpf!, descricao: "ID " + b.cpf!.slice(0, 6) }, [c, b]],
      [{ ...l, cpfCnpj: c.cpf! }, [c, { ...b, cpf: c.cpf }]],
    ] as const) {
      const r = paraRegistros([linha], [...pessoas], {});
      expect(r.impedidos).toHaveLength(1);
      expect(r.registros).toHaveLength(0);
      expect(r.cpfsAprendidos).toHaveLength(0);
    }
  });
  it("não transfere por nome quando o título foi atribuído a outra ficha", () => {
    expect(paraRegistros([l], [c, b], {}, { "25": "b" }).registros).toHaveLength(0);
    expect(analisar({}, { nome: b.nome }).proposta).toBeUndefined();
  });
  it("compara o dia exato da baixa e do vencimento mesmo no mês da admissão", () => {
    expect(anterior({ ...p, pagoEm: "2026-03-02" }, c)).toBe(true);
    expect(anterior({ ...p, dataPagamento: c.dataAdmissao! }, c)).toBe(false);
  });
  it("duas diárias com títulos distintos exigem conferência e continuam possíveis", () => {
    const outro = { ...p, id: "y", idMubi: "27", descricao: "outro serviço" };
    const r = resumoDaPrevia({
      diff: { novos: [outro], iguais: [], alterados: [], ausentes: [] },
      gravados: [p],
      janela: new Set([p.competencia]),
      ausentesMarcados: new Set(),
      colaboradorPor: () => c,
      tiposEncargo: [],
    });
    expect(r.podeAplicar).toBe(true);
    const aviso = r.precisaConfirmar.find((a) => a.id === "semelhante")!;
    expect(aviso.quantos).toBe(1);
    expect(chaveDoAlarme(aviso)).not.toEqual(chaveDoAlarme({ ...aviso, ids: ["novo"] }));
  });
  it("bloqueia o mesmo título em outra ficha e não bloqueia a própria edição", () => {
    const novo = { ...p, id: "y", colaboradorId: b.id };
    const r = resumoDaPrevia({
      diff: { novos: [novo], iguais: [], alterados: [], ausentes: [] },
      gravados: [p],
      janela: new Set([p.competencia]),
      ausentesMarcados: new Set(),
      colaboradorPor: () => b,
      tiposEncargo: [],
    });
    expect(r.podeAplicar).toBe(false);
    expect(
      resumoAlertas(
        { novos: [], iguais: [], alterados: [{ antigo: p, novo: { ...p, valor: 42 } }], ausentes: [] },
        [p],
        () => c,
      ).repetidos,
    ).toHaveLength(0);
  });
  it("não adota uma entre duas linhas manuais idênticas", () => {
    const antigo = { ...p, idMubi: null };
    expect(
      resumoAlertas(
        { novos: [], iguais: [], alterados: [{ antigo, novo: p }], ausentes: [] },
        [antigo, { ...antigo, id: "y" }],
        () => c,
      ).ambiguas,
    ).toHaveLength(1);
  });
  it("identifica as verbas pela descrição e pelo nome da conta, nunca pelo código", () => {
    expect(analisar().proposta?.destino).toBe("Horas Extras");
    expect(
      analisar({ descricao: "Evento · Honorários adicionais" }, { descricao: "Evento" }).proposta?.destino,
    ).toBe("Honorários adicionais");
    expect(
      analisar(
        { tipo: "Salário", descricao: "Adiantamento mensal" },
        { planoContas: "2.8-Adiantamentos salariais", descricao: "Adiantamento mensal" },
      ).proposta?.destino,
    ).toBe("Adiantamento");
    expect(analisar({ tipoTravado: true })?.proposta).toBeUndefined();
    expect(analisar({}, { valor: 36 }).proposta).toBeUndefined();
    expect(analisar({}, { dataPagamento: "2026-03-22" }).proposta).toBeUndefined();
  });
  it("isola compras de EPI de fornecedor e mantém encargos separados", () => {
    const f = {
      ...l,
      nome: "Oficina Fictícia",
      ehColaborador: false,
      cpfCnpj: "12" + "345678" + "000190",
      planoContas: "2.8-Equipamentos de proteção individual (EPI)",
    };
    expect(analisar({ tipo: "Arrendamento" }, f, { ehDirecao: true }).proposta?.arquivar).toBe(true);
    expect(
      analisar({ tipo: "Arrendamento" }, { ...f, cpfCnpj: null }, { ehDirecao: true })?.proposta,
    ).toBeUndefined();
    expect(paraRegistros([f], [c], {}, { "25": "a" }).registros).toHaveLength(0);
    expect(natureza({ ...p, tipo: "FGTS" }, c)).toBe("Encargos");
    expect(natureza(p, { ...c, ehDirecao: true })).toBe("Societário");
  });
});
