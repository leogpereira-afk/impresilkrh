// Dados inteiramente fictícios. Os totais do painel estão em centavos.
import { describe, expect, it } from "vitest";
import type { Pagamento } from "@/data/types";
import {
  agrupar,
  grupoDoItem,
  indicadores,
  intervaloDoMes,
  janela,
  lerPessoa,
  listarMeses,
  moverMes,
  resumo,
  serie,
  semCopiasDeBaixas,
  soma,
} from "./painelIndividual";
const hoje = "2026-12-12";
const item = (id: string, tipo = "Salário", valor = 10, campos: Partial<Pagamento> = {}): Pagamento => ({
  id,
  tipo,
  valor,
  idMubi: id,
  colaboradorId: "ficha",
  competencia: "2026-01",
  dataPagamento: "2026-02-03",
  pagoEm: "2026-02-04",
  statusErp: "PAGO",
  ...campos,
});
const mes = "2026-02";
const fonte = (lista: Pagamento[]) => lerPessoa(lista, "ficha", "baixa", hoje);
const pagos = Array.from({ length: 12 }, (_, i) => {
  const competencia = moverMes("2026-01", i);
  const pagoEm = competencia + "-02";
  return item(competencia, "Salário", i + 1, { competencia, pagoEm, dataPagamento: pagoEm });
});
describe("Painel individual de pagamentos", () => {
  it("mantém uma baixa válida por título e conta só as cópias do período, em qualquer ordem", () => {
    const original = item("mubi-42", "Salário", 61.23, { idMubi: null });
    const ps = [
      item("aberto", "Salário", 20, { idMubi: "42", statusErp: "ABERTO" }),
      item("copia", "Salário", 61.23, { idMubi: "42" }),
      original,
      item("outro", "Salário", 61.23),
      item("ignorar", "Salário", 0, { statusErp: "ESTORNADO", idMubi: "42" }),
    ];
    for (const linhas of [ps, [...ps].reverse()]) {
      const d = indicadores(fonte(linhas), janela(mes, 1), "baixa", hoje, "CLT");
      expect(d.duplicatas).toBe(2);
      expect(d.itens.map(i => i.p.id).sort()).toEqual(["mubi-42", "outro"]);
      expect(d.totais.recebido).toBe(12246);
      expect(d.provisoes.bruto).toBeCloseTo(122.46);
      expect(d.parcial).toBe(false);
      expect(indicadores(fonte(linhas), janela("2026-01", 1), "baixa", hoje).duplicatas).toBe(0);
      expect(semCopiasDeBaixas(linhas, hoje).map(l => l.id).sort()).toEqual(["mubi-42", "outro"]);
    }
    expect(ps).toHaveLength(5);
  });

  it("exclui baixas futuras, datas impossíveis e valores inválidos dos totais da equipe", () => {
    const p = item("ficticio");
    expect(semCopiasDeBaixas([{ ...p, pagoEm: "2027-01-01" }, { ...p, pagoEm: "2026-02-31" },
      { ...p, valor: NaN }], hoje)).toEqual([]);
    expect(semCopiasDeBaixas([{ ...p, pagoEm: "2027-01-01" }, p], hoje)).toEqual([p]);
  });

  it("não descarta o título só porque a cópia inválida veio antes", () => {
    const p = item("unico");
    const linhas = [{ ...p, id: "vazio", valor: NaN }, p, { ...p, pagoEm: null, statusErp: "ABERTO" }];
    expect(fonte(linhas).itens.map(l => l.p.id)).toEqual(["unico"]);
    expect(fonte([p, p, p]).itens).toHaveLength(1);
    expect(fonte([p, p, p]).copias).toHaveLength(2);
    expect(semCopiasDeBaixas([p, { ...p, colaboradorId: "outra" }], hoje)).toEqual([]);
  });

  it.each(["Freelancer", "PJ/MEI", "Estágio", "Autônomo", "Pró-labore", "A confirmar", undefined] as const)(
    "preserva o recebido e o FGTS registrado, sem reservas para %s", contrato => {
      const linhas = fonte([item("s"), item("a", "Adiantamento", 5), item("f", "FGTS", 2)]);
      const d = indicadores(linhas, janela(mes, 1), "baixa", hoje, contrato);
      expect(d.provisoes.total).toBe(0);
      expect(d.totais.recebido).toBe(1500);
      expect(d.custoComReservas).toBe(1700);
      const clt = indicadores(linhas, janela(mes, 1), "baixa", hoje, "CLT");
      expect(clt.provisoes.bruto).toBe(15);
      expect(clt.custoComReservas).toBe(2112);
    },
  );

  it("separa salário, adicionais, benefícios, demais verbas, encargos e despesas sem incluir provisões no custo", () => {
    const ps = [
      item("a", "Salário", 10.01),
      item("b", "Adiantamento", 2.02),
      item("c", "Bônus", 1.03),
      item("d", "Horas Extras", 3.04),
      item("e", "Vale Transporte", 0.55),
      item("f", "FGTS", 0.78),
      item("g", "INSS", 1),
      item("h", "Uniforme", 0.91),
      item("i", "Férias", 4),
      item("j", "Bônus", 0.02),
    ];
    const d = indicadores(fonte(ps), janela(mes, 1), "baixa", hoje, "CLT");
    expect(d.totais).toEqual({
      salario: 1203,
      adicionais: 409,
      beneficios: 55,
      outros: 400,
      impostos: 178,
      despesas: 91,
      recebido: 2067,
      custo: 2336,
    });
    expect(d.provisoes.bruto).toBeCloseTo(12.03);
    expect(agrupar(d.itens).find((l) => l.tipo === "Bônus")).toMatchObject({ valor: 105 });
    expect(soma(d.itens)).toBe(2336);
  });
  it("conserva a classificação vinculada à ficha", () => {
    for (
      const t of [
        "Comissão",
        "Horas Extras",
        "Bônus",
        "Diária",
        "Freelancer (Empreita)",
        "Limpeza/Faxina",
        "Incentivo de Viagens",
        "Honorários adicionais",
        "Incentivo de Produtividade",
      ]
    ) expect(grupoDoItem(t)).toBe("adicionais");
    expect(grupoDoItem("Outros")).toBe("outros");
    expect(grupoDoItem("13º Salário")).toBe("outros");
    expect(grupoDoItem("Plano de Saúde")).toBe("beneficios");
  });
  it("usa a data real da baixa, guarda o manual sem baixa na competência e distingue o vencimento", () => {
    const ps = [
      item("a"),
      item("manual", "Salário", 5, { manual: true, idMubi: null, pagoEm: null, statusErp: undefined }),
    ];
    const porBaixa = fonte(ps), porCompetencia = lerPessoa(ps, "ficha", "competencia", hoje);
    expect(porBaixa.itens.map((l) => l.dia)).toEqual(["2026-02-04"]);
    expect(porBaixa.excluidos).toEqual([{ mes: "2026-01", razao: "Sem data de baixa" }]);
    expect(porCompetencia.itens.map((l) => l.mes)).toEqual(["2026-01", "2026-01"]);
    expect(
      serie(porCompetencia.itens, ["2026-01"], "competencia", hoje).find((d) => d.k === "2026-02-03")?.valores
        .recebido,
    ).toBe(1500);
    expect(ps[1].pagoEm).toBeNull();
  });
  it("retém título repetido mesmo em outra ficha, ignora estorno e não soma pendências nem pagamentos futuros", () => {
    const ps = [
      item("a"),
      item("b", "Salário", 10, { idMubi: "a", colaboradorId: "outra" }),
      item("c", "Salário", 8, { statusErp: "ABERTO" }),
      item("d", "FGTS", 1, { pagoEm: "2026-12-13" }),
      item("e", "Salário", 3, { pagoEm: "2026-02-30" }),
      item("f", "Retirada"),
      item("g", "Salário", 2, { statusErp: "ESTORNADO" }),
      item("h", "Salário", 0.01, { statusErp: "PARCIAL" }),
      item("i", "Salário", 1, { statusErp: "" }),
      item("j", "Salário", 9, { colaboradorId: "outra" }),
    ];
    const dados = fonte(ps);
    expect(dados.itens).toEqual([]);
    expect(dados.excluidos).toHaveLength(7);
    expect(dados.excluidos[0].razao).toBe("Título repetido");
    expect(fonte([item("a"), item("b", "Salário", 8, { idMubi: "a", statusErp: "CANCELADO" })]).itens)
      .toHaveLength(1);
  });
  it("exibe semestres civis, ano inteiro, virada de ano e dias corretos em fevereiro", () => {
    expect(janela("2026-07", 6)).toEqual({ inicio: "2026-07", fim: "2026-12" });
    expect(listarMeses(janela(mes, 6))).toHaveLength(6);
    expect(listarMeses(janela(mes, 12))).toHaveLength(12);
    expect(listarMeses({ inicio: "2025-12", fim: "2026-02" })).toEqual(["2025-12", "2026-01", "2026-02"]);
    expect(listarMeses({ inicio: "2025-12", fim: "2024-01" })).toEqual([]);
    expect(serie([], ["2024-02"], "baixa", hoje)).toHaveLength(29);
    expect(intervaloDoMes("2025-12", "competencia")).toEqual({ inicio: "2025-12-16", fim: "2026-01-15" });
    expect(serie([], ["2026-12"], "baixa", hoje).slice(-1)[0]?.futuro).toBe(true);
  });
  it("soma exatamente os itens das barras, inclusive ajuste negativo e data fora da janela de vencimento", () => {
    const lista = [...pagos, item("ajuste", "Horas Extras", -0.10, { dataPagamento: "2025-11-30" })];
    const d = lerPessoa(lista, "ficha", "competencia", hoje);
    for (const tamanho of [1, 3, 6, 12]) {
      const dados = indicadores(d, janela("2026-01", tamanho), "competencia", hoje);
      const barras = serie(dados.itens, dados.meses, "competencia", hoje);
      expect(resumo(barras.flatMap((b) => b.linhas))).toEqual(dados.totais);
      if (tamanho === 1) expect(barras.slice(-1)[0]).toMatchObject({ k: "sem-data", valores: { adicionais: -10 } });
    }
  });
  it("não cria zero para meses ausentes ou para a ficha sem ganhos e bloqueia comparação parcial", () => {
    const d = indicadores(fonte([pagos[0], pagos[2]]), janela("2026-02", 3), "baixa", hoje);
    expect(d).toMatchObject({ media: 200, anterior: null, media6: null, parcial: true, anual: 400 });
    expect(d.comDados).toEqual(["2026-01", "2026-03"]);
    expect(d.ranking.map((i) => i.m)).toEqual(["2026-03", "2026-01"]);
    expect(indicadores(fonte([]), janela(mes, 6), "baixa", hoje)).toMatchObject({
      media: null,
      anual: null,
      anterior: null,
      ranking: [],
    });
  });
  it("só compara intervalos encerrados, sem pendência e com histórico correspondente", () => {
    const d = indicadores(fonte(pagos), janela("2026-06", 3), "baixa", hoje, "CLT");
    expect(d).toMatchObject({
      media: 500,
      anterior: { recebido: 600 },
      media6: 350,
      parcial: false,
      custoComparavel: false,
    });
    expect(d.semEncargos).toHaveLength(3);
    const completos = [
      ...pagos,
      ...pagos.map((p) => item("enc" + p.id, "FGTS", 0.08, { pagoEm: p.pagoEm, competencia: p.competencia })),
    ];
    expect(indicadores(fonte(completos), janela("2026-06", 3), "baixa", hoje).custoComparavel).toBe(true);
    expect(
      indicadores(
        fonte([...pagos, item("incerto", "Bônus", 1, { statusErp: "ABERTO" })]),
        janela("2026-06", 3),
        "baixa",
        hoje,
      ).anterior,
    ).toBeNull();
    expect(indicadores(fonte(pagos), janela("2026-12", 6), "baixa", hoje)).toMatchObject({
      anterior: null,
      media6: 850,
      parcial: true,
    });
  });
  it("respeita a janela de 16 a 15 para os seis últimos meses encerrados por competência", () => {
    const f = lerPessoa(pagos, "ficha", "competencia", hoje);
    expect(indicadores(f, janela("2026-12", 12), "competencia", hoje)).toMatchObject({
      media6: 750,
      anual: 7800,
    });
    expect(indicadores(f, janela("2026-12", 12), "competencia", "2026-12-16").media6).toBe(850);
  });
});
