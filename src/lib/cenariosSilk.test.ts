import { describe, expect, it } from "vitest";
import { inicialSilk, lerFiscalSilk, simularSilk, serieVofSilk, razaoSilk, type MesSilk } from "./cenariosSilk";

// Casos fictícios. Os nomes de origem e colunas reproduzem o formato público do exportador.
const hoje = "2028-01-31";
const arquivo = [
  "\uFEFFOrigem;Competência;Empresa;Anexo;Receita (R$);Efetiva (%);DAS (R$)",
  "Mubisys • estimativa;2027-12;Impresilk;I;1.000,12;5,000000;50,00",
  "A classificar;2027-12;Impresilk;Pendente;20,50;;",
  "Mubisys • estimativa;2027-12;Impresilk;Total;1.020,62;;",
].join("\r\n");
const ler = (...arquivos: string[]) => lerFiscalSilk(arquivos, {}, hoje, true);
const valor: MesSilk = {
  mes: "2027-12",
  pago: 2900,
  salarios: 2500,
  extras: 100,
  adicionais: 200,
  beneficios: 200,
  reservas: 500,
  caixa: 3100,
  quadro: 2,
  parcial: false,
};
const base = [valor];
const sim = (mudancas: Partial<typeof inicialSilk>) =>
  simularSilk(base, hoje, 30, { ...inicialSilk, ...mudancas }, []);
describe("Importação de referência, sem gravação", () => {
  it("lê BOM e decimal pt-BR com milhar", () => expect(ler(arquivo)).toEqual({ "2027-12": 1020.62 }));
  it("não soma linhas classificadas ao total", () =>
    expect(ler(arquivo.split("\r").join(""))["2027-12"]).toBe(1020.62));
  it("mantém uma única referência mensal se repetida", () => expect(ler(arquivo, arquivo)).toEqual(ler(arquivo)));
  it("mantém arquivos de meses distintos", () =>
    expect(Object.keys(ler(arquivo, arquivo.split("2027-12").join("2027-11")))).toHaveLength(2));
  it("não altera referência anterior em conflito", () => {
    const salvas = { "2027-12": 500 };
    expect(() => lerFiscalSilk([arquivo], salvas, hoje, true)).toThrow(/divergentes/);
    expect(salvas).toEqual({ "2027-12": 500 });
  });
  it("exige permissão da direção", () => expect(() => lerFiscalSilk([arquivo], {}, hoje, false)).toThrow());
  it("não aceita CSV sem a linha Total", () =>
    expect(() => ler(arquivo.split("\r\n").slice(0, -1).join("\n"))).toThrow());
  it("rejeita Total duplicado", () =>
    expect(() => ler(arquivo + "\n" + arquivo.split("\n").slice(-1)[0])).toThrow());
  it.each([
    ["Mubisys • estimativa", "Simulação"],
    ["Mubisys • estimativa", "Demonstração"],
    ["Impresilk", "Universo Comunicação"],
    ["Impresilk", "Consolidado"],
    ["2027-12", "2029-04"],
    ["2027-12", "2027-15"],
    ["1.000,12", "1.000,11"],
    ["1.020,62", "=10*10"],
    ["1.020,62", "1,020.62"],
    ["Competência", "Valor"],
    ["I;1.000", "Total;1.000"],
  ])("rejeita %s substituído por %s", (de, para) => expect(() => ler(arquivo.split(de).join(para))).toThrow());
});
describe("Indicadores V.O.F.", () => {
  const receitas = { "2027-12": 10000 };
  it("não mistura desembolso geral e folha", () => {
    const [v] = serieVofSilk(base, receitas, true);
    expect(v.folhaPct).toBeCloseTo(29);
    expect(v.caixaPct).toBeCloseTo(31);
    expect(v.adicionaisPct).toBe(2);
    expect(v.porPessoa).toBe(5000);
    expect(v.media).toBe(1450);
  });
  it("não expõe receitas ou caixa se filtrado ou sem acesso", () => {
    const [v] = serieVofSilk(base, receitas, false);
    expect([v.receita, v.caixa, v.caixaPct, v.folhaPct, v.adicionaisPct, v.porPessoa]).toEqual(
      Array(6).fill(null),
    );
  });
  it("preserva sinalização de parcial", () =>
    expect(serieVofSilk([{ ...valor, parcial: true }], receitas, true)[0].parcial).toBe(true));
  it("distingue receita ausente de zero", () => {
    expect(serieVofSilk(base, {}, true)[0].receita).toBeNull();
    expect(serieVofSilk(base, { "2027-12": 0 }, true)[0].receita).toBe(0);
  });
  it("recusa denominador zero e numerador desconhecido", () => {
    expect(razaoSilk(100, 0)).toBeNull();
    expect(razaoSilk(null, 100)).toBeNull();
    expect(razaoSilk(0, 100)).toBe(0);
  });
  it("não divide por quadro vazio", () =>
    expect(serieVofSilk([{ ...valor, quadro: 0 }], receitas, true)[0].media).toBeNull());
});
describe("Cenários em memória", () => {
  it("respeita fevereiro bissexto e março proporcional", () => {
    const p = sim({});
    expect(p.inicio).toBe("2028-02-01");
    expect(p.fim).toBe("2028-03-01");
    expect(p.serie.map((m) => m.dias)).toEqual([29, 1]);
    expect(p.antes).toBe(2993.55);
  });
  it.each([30, 60, 90] as const)("mantém o horizonte de %i dias na virada do ano", (h) => {
    expect(simularSilk(base, "2028-12-26", h, inicialSilk, []).serie.reduce((n, p) => n + p.dias, 0)).toBe(h);
  });
  it("encerra o ano no último dia de dezembro", () =>
    expect(simularSilk(base, "2028-06-10", "dezembro", inicialSilk, []).fim).toBe("2028-12-31"));
  it("em 31/12 não inventa um mês a mais", () =>
    expect(simularSilk(base, "2028-12-31", "dezembro", inicialSilk, []).depois).toBeNull());
  it("não acrescenta benefícios, adicionais ou reservas pela segunda vez", () =>
    expect(sim({}).mensal).toBe(valor.pago));
  it("admite pessoas sem reajustar o salário novo", () =>
    expect(sim({ pessoas: 2, salarioNovo: 1000, reajuste: 5 }).mensal).toBe(5025));
  it("não estima salário faltante", () => expect(sim({ pessoas: 1 }).depois).toBeNull());
  it("aplica só as diferenças de benefícios e extras", () =>
    expect(sim({ extras: -50, beneficio: 125 }).delta).toBe(75));
  it("trata gasto pontual uma vez", () => {
    const p = sim({ avulsa: 900, beneficio: 100 });
    expect(p.serie.map((x) => x.avulsa)).toEqual([900, 0]);
    expect(p.anual).toBe(2100);
  });
  it("não conta duas vezes o mesmo custo coletivo na variação", () => {
    const p = simularSilk(base, hoje, 30, inicialSilk, [{ nome: "Evento", data: "2028-02-10", valor: 150 }]);
    expect(p.diferenca).toBe(0);
    expect(p.depois).toBe(3143.55);
  });
  it("mantém agenda sem valor, descarta fora do prazo e sinaliza data inválida", () => {
    const p = simularSilk(base, hoje, 30, inicialSilk, [
      { nome: "Férias", data: "2028-02-01" },
      { nome: "Evento", data: "2028-02-31", valor: 300 },
      { nome: "Contrato", data: "2028-03-02" },
    ]);
    expect([p.faltantes, p.invalidos, p.agenda.length]).toEqual([1, 1, 1]);
    expect(p.depois).toBe(sim({}).depois);
  });
  it("exclui meses parciais e o mês em andamento", () => {
    const p = simularSilk(
      [
        { ...valor, mes: "2027-11", pago: 1000 },
        valor,
        { ...valor, mes: "2028-01", pago: 100 },
        { ...valor, mes: "2027-10", parcial: true },
      ],
      hoje,
      30,
      inicialSilk,
      [],
    );
    expect(p.pago).toBe(1950);
  });
  it("não infere base com histórico só parcial", () =>
    expect(simularSilk([{ ...valor, parcial: true }], hoje, 30, inicialSilk, []).depois).toBeNull());
  it("não inventa valor de horas extras", () =>
    expect(simularSilk([{ ...valor, extras: null }], hoje, 30, { ...inicialSilk, extras: 2 }, []).erro).toMatch(
      /horas extras/,
    ));
  it("aplica redução da receita na mesma janela", () =>
    expect(sim({ receita: 5800, variacao: -50 }).peso).toBe(100));
  it.each([
    { reajuste: -1 },
    { beneficio: -201 },
    { pessoas: 1.2 },
    { variacao: -101 },
    { extras: NaN },
    { avulsa: -1 },
  ])("recusa entradas fora da faixa", (s) => expect(sim(s).erro).not.toBe(""));
});
