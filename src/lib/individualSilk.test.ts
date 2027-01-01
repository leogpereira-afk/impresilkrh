import { describe, expect, it } from "vitest";
import type { Colaborador, Pagamento } from "@/data/types";
import type { CaixaMes } from "./adicionaisAno";
import { fonteAnalitica } from "./analisesSilk";
import type { FonteGestao } from "./gestaoCustos";
import { semCopiasDeBaixas, type Base } from "./painelIndividual";
import {
  classificarVerba,
  consolidar,
  diferencas,
  explicarVariacao,
  extratoPessoa,
  mesesPessoa,
  mesesReferencia,
  pertence,
  pontoIndividual,
  referenciaGrupo,
  serieDaPessoa,
} from "./individualSilk";

// Todos os vínculos, lançamentos e valores são fictícios. Nenhuma chamada ao servidor.
const mes = "2028-02",
  dia = "2028-02-19",
  hoje = "2028-06-01";
const ficha = (id = "a", dados: Partial<Colaborador> = {}): Colaborador => ({
  id,
  nome: "Ficha fictícia " + id,
  areaId: "a",
  statusId: "ativo",
  tipoContrato: "CLT",
  cargoLivre: "Operação",
  setor: "Recorte",
  empresa: "Oficina fictícia",
  ...dados,
});
const pg = (tipo: string, valor: number, dados: Partial<Pagamento> = {}): Pagamento => ({
  id: [dados.colaboradorId ?? "a", tipo, dados.competencia ?? mes].join("/"),
  colaboradorId: "a",
  tipo,
  valor,
  dataPagamento: dia,
  pagoEm: dia,
  competencia: mes,
  ...dados,
});
const titulo = (dados: Partial<Pagamento> = {}) =>
  pg("Salário", 100, {
    id: "mubi-x",
    idMubi: "x",
    statusErp: "PAGO",
    ...dados,
  });
function fonte(todos: Pagamento[], colaboradores = [ficha()], rateio: number | null = null): FonteGestao {
  return {
    todos,
    colaboradores,
    rateio: () => rateio,
    pagamentos: semCopiasDeBaixas(todos, hoje).map((p) => ({
      ...p,
      reservaClt: colaboradores.some((c) => c.id === p.colaboradorId && c.tipoContrato === "CLT"),
    })),
    parcial: () => false,
    nomeArea: () => "Oficina",
    nomeStatus: (s) => s,
    nomeCargo: (c) => c.cargoLivre ?? "",
  };
}
function consultar(f: FonteGestao, base: Base = "baixa", dados: CaixaMes[] = []) {
  return fonteAnalitica(f, base, hoje, dados, f.todos, () => "", {});
}
function ponto(pagamentos: Pagamento[], fichaTeste = ficha(), rateio: number | null = null) {
  return serieDaPessoa([consultar(fonte(pagamentos, [fichaTeste], rateio))(mes)], fichaTeste.id)[0];
}

describe("Seleção de meses e deslocamento para comparação", () => {
  it("preserva o mês escolhido", () => expect(mesesPessoa("mes", mes)).toEqual([mes]));
  it("distingue três meses móveis de um trimestre fechado", () => {
    expect(mesesPessoa("tres", mes)).toEqual(["2027-12", "2028-01", mes]);
    expect(mesesPessoa("trimestre", mes)).toEqual(["2028-01", mes, "2028-03"]);
  });
  it("o segundo semestre começa em julho", () => {
    expect(mesesPessoa("semestre", "2028-08")).toEqual([
      "2028-07",
      "2028-08",
      "2028-09",
      "2028-10",
      "2028-11",
      "2028-12",
    ]);
  });
  it("o ano inteiro inclui dezembro mesmo com referência em fevereiro", () => {
    const s = mesesPessoa("ano", mes);
    expect([s.length, s[0], s[11]]).toEqual([12, "2028-01", "2028-12"]);
  });
  it("a janela móvel de doze meses termina na referência", () => {
    const s = mesesPessoa("doze", mes);
    expect([s.length, s[0], s[11]]).toEqual([12, "2027-03", mes]);
  });
  it("lista ordenada não duplica nem interpola lacunas", () => {
    expect(mesesPessoa("lista", mes, mes, [mes, "2028-13", "2026-09", mes, "2027-12"])).toEqual([
      "2026-09",
      "2027-12",
      mes,
    ]);
  });
  it("lista vazia não abre o histórico inteiro", () => expect(mesesPessoa("lista", mes)).toEqual([]));
  it("intervalo inclui os dois extremos na virada de ano", () => {
    expect(mesesPessoa("intervalo", mes, "2027-12")).toEqual(["2027-12", "2028-01", mes]);
  });
  it("rejeita intervalo invertido", () => expect(mesesPessoa("intervalo", mes, "2028-03")).toEqual([]));
  it("rejeita mês inexistente", () => expect(mesesPessoa("trimestre", "2028-00")).toEqual([]));
  it("referência vazia permanece vazia", () => expect(mesesReferencia([], "anterior")).toEqual([]));
  it("período anterior preserva a largura e os intervalos da seleção", () => {
    expect(mesesReferencia(["2027-12", mes], "anterior")).toEqual(["2027-09", "2027-11"]);
  });
  it("compara o mês corrente com o mesmo mês de um ano antes", () => {
    expect(mesesReferencia(["2027-12", mes], "ano")).toEqual(["2026-12", "2027-02"]);
  });
  it("a outra pessoa usa os mesmos meses", () => {
    expect(mesesReferencia(["2027-12", mes], "pessoa")).toEqual(["2027-12", mes]);
  });
});

describe("Naturezas, códigos históricos e informações realmente disponíveis", () => {
  it.each([
    ["Salário", "base"],
    ["Adiantamento", "base"],
    ["Alimentação", "base"],
    ["INSS", "base"],
    ["Adicional noturno", "variavel"],
    ["Diária", "variavel"],
    ["Incentivo de Produtividade", "variavel"],
    ["Férias", "sazonal"],
    ["1/3 de férias", "sazonal"],
    ["13º Salário", "sazonal"],
    ["Décimo terceiro", "sazonal"],
    ["Rescisão", "eventual"],
    ["Premiação", "eventual"],
    ["Gratificação", "eventual"],
    ["Indenização", "eventual"],
    ["Outros", "indefinida"],
  ])("classifica %s em %s", (tipo, natureza) => {
    expect(classificarVerba({ tipo }).natureza).toBe(natureza);
  });
  it("o tipo genérico conserva o valor e fica identificável", () => {
    expect(classificarVerba({ tipo: "Honorários adicionais" })).toMatchObject({
      natureza: "indefinida",
      adicional: true,
      verba: "Adicional sem classificação",
    });
  });
  it("o número da conta isolado não transforma outros em adicional", () => {
    expect(classificarVerba({ tipo: "Outros", descricao: "2.1.14.4" }).adicional).toBe(false);
  });
  it("sinaliza uma conta de adicionais ainda sem subcategoria", () => {
    expect(classificarVerba({ tipo: "Outros", descricao: "Nota · 2.1.14-Adicionais" }).verba).toBe(
      "Adicional sem classificação",
    );
  });
  it("respeita um tipo manualmente travado", () => {
    expect(
      classificarVerba({ tipo: "Outros", tipoTravado: true, descricao: "Nota · 2.1.14-Adicionais" }).adicional,
    ).toBe(false);
  });
  it("separa FGTS rescisório do FGTS ordinário sem torná-lo ganho", () => {
    expect(classificarVerba({ tipo: "FGTS", descricao: "Teste · 2.1.12-FGTS Rescisório" })).toMatchObject({
      encargo: true,
      natureza: "eventual",
      adicional: false,
    });
    expect(classificarVerba({ tipo: "FGTS", descricao: "Rescisão · 2.1.12-FGTS" }).natureza).toBe("eventual");
    expect(classificarVerba({ tipo: "FGTS" }).natureza).toBe("base");
  });
  it("não transforma uma provisão em 13º recebido", () => {
    expect(classificarVerba({ tipo: "13º provisão" }).decimo).toBe(false);
  });
  it("reconhece a taxa e a duração explicitadas", () => {
    expect(classificarVerba({ tipo: "Horas Extras", descricao: "2,5 horas a 50%" })).toMatchObject({
      quantidade: 2.5,
      verba: "Horas extras 50%",
      extra: true,
    });
  });
  it("distingue horas extras de 100% das de 50%", () => {
    expect(classificarVerba({ tipo: "Hora extra 100%", descricao: "3h" })).toMatchObject({
      quantidade: 3,
      verba: "Horas extras 100%",
    });
  });
  it("não reparte uma baixa com duas taxas e duas durações", () => {
    expect(classificarVerba({ tipo: "Horas Extras", descricao: "2h a 50% e 4h a 100%" })).toMatchObject({
      quantidade: null,
      verba: "Horas extras",
    });
  });
  it("não infere duração nem taxa de horas extras pelo valor", () => {
    expect(classificarVerba({ tipo: "Horas Extras", descricao: "R$ 50,00" })).toMatchObject({
      quantidade: null,
      verba: "Horas extras",
    });
  });
  it("distingue comissões pelo nome da conta, nunca pelo código", () => {
    expect(classificarVerba({ tipo: "Comissão", descricao: "2.1.11.2-Comissão de produção" }).verba).toBe(
      "Comissão de produção",
    );
    expect(classificarVerba({ tipo: "Comissão", descricao: "2.1.11.2-Comissão comercial" }).verba).toBe(
      "Comissão comercial",
    );
  });
  it("o subtipo de comissão não substitui a decisão travada do RH", () => {
    expect(
      classificarVerba({ tipo: "Comissão", descricao: "2.1.11.2-Comissão comercial", tipoTravado: true }).verba,
    ).toBe("Comissão");
  });
});

describe("Do pagamento deduplicado ao custo efetivo da pessoa", () => {
  it("usa uma ocorrência boa do título, preservando a origem", () => {
    const todos = [titulo({ id: "legado" }), titulo(), titulo({ id: "aberto", statusErp: "ABERTO" })];
    const p = ponto(todos);
    expect(p.pago).toBe(100);
    expect(p.itens.map((i) => i.p.id)).toEqual(["mubi-x"]);
    expect(todos).toHaveLength(3);
  });
  it("duas fichas em conflito no mesmo título não geram dois créditos", () => {
    const dados = consultar(
      fonte([titulo(), titulo({ id: "legado", colaboradorId: "b" })], [ficha(), ficha("b")]),
    )(mes);
    expect(dados.linhas.map((l) => l.pago)).toEqual([null, null]);
  });
  it("dois títulos distintos pagos no mesmo dia e valor continuam distintos", () => {
    expect(ponto([titulo(), titulo({ id: "mubi-y", idMubi: "y" })]).pago).toBe(200);
  });
  it.each(["ABERTO", "CANCELADO", ""])("não soma o título do ERP em estado '%s'", (statusErp) => {
    expect(ponto([titulo({ statusErp })]).pago).toBeNull();
  });
  it("rejeita baixas futuras ou inválidas e valores não finitos", () => {
    const itens = [
      titulo({ pagoEm: "2028-07-02" }),
      pg("Diária", 5, { pagoEm: "2028-02-30" }),
      pg("Salário", NaN),
    ];
    expect(ponto(itens).itens).toEqual([]);
  });
  it("preserva um pagamento de valor zero", () => {
    expect(ponto([pg("Comissão", 0)])).toMatchObject({
      pago: 0,
      adicionais: 0,
      comissoes: 0,
      realizado: 0,
      salarios: null,
    });
  });
  it("uma pessoa sem linha não simula um mês com custo zero", () => {
    expect(pontoIndividual(mes, undefined)).toMatchObject({
      pago: null,
      realizado: null,
      recorrente: null,
      parcial: true,
      itens: [],
    });
  });
  it("conserva os estornos e o saldo em centavos", () => {
    expect(ponto([pg("Salário", 0.1), pg("Adiantamento", 0.2), pg("Outros", -0.01)])).toMatchObject({
      pago: 0.29,
      realizado: 0.29,
      recorrente: 0.3,
    });
  });
  it("salário e adiantamento CLT formam a base uma única vez", () => {
    const p = ponto(
      [pg("Salário", 80), pg("Adiantamento", 20), pg("FGTS", 7), pg("INSS", 4), pg("Bônus", 10)],
      ficha(),
      3,
    );
    expect(p).toMatchObject({
      pago: 110,
      encargos: 11,
      realizado: 124,
      reservas: 27.44,
      estimado: 151.44,
      recorrente: 114,
      detalhe: { bruto: 100, fgtsLancado: 0 },
    });
  });
  it.each(["Freelancer", "PJ/MEI", "Estágio", "Autônomo", "A confirmar"])(
    "não gera reserva CLT para %s",
    (tipoContrato) => {
      const p = ponto([pg("Salário", 100)], ficha("a", { tipoContrato }));
      expect(p).toMatchObject({ reservas: null, estimado: 100, realizado: 100 });
    },
  );
  it("vínculos conflitantes bloqueiam a estimativa CLT", () => {
    expect(ponto([pg("Adiantamento", 10)], ficha("a", { statusId: "freelancer" })).reservas).toBeNull();
  });
  it("um CLT com bonificação e sem salário não tem base para reserva", () => {
    expect(ponto([pg("Bônus", 15)])).toMatchObject({ pago: 15, reservas: null, estimado: 15 });
  });
  it("encargo sozinho não gera pagamento nem confirma cobertura", () => {
    expect(ponto([pg("INSS", 1)])).toMatchObject({ pago: null, encargos: 1, realizado: 1, parcial: true });
  });
  it("somente a cota sem baixa pessoal preserva a falta de cobertura", () => {
    expect(ponto([], ficha(), 0.05)).toMatchObject({
      pago: null,
      rateio: 0.05,
      realizado: 0.05,
      parcial: true,
    });
  });
  it("pagamento de desligado pesa no realizado sem consumir rateio posterior", () => {
    const p = ponto(
      [pg("Rescisão", 40)],
      ficha("a", { dataDesligamento: "2028-01-31", statusId: "inativo" }),
      6,
    );
    expect(p).toMatchObject({
      fora: true,
      quadro: false,
      rateio: null,
      pago: 40,
      realizado: 40,
      recorrente: null,
    });
  });
  it("admissão posterior não entra no divisor histórico nem na média", () => {
    const m = consultar(fonte([titulo()], [ficha(), ficha("b", { dataAdmissao: "2028-03-01" })], 4))(mes);
    expect(serieDaPessoa([m], "a")[0].rateio).toBe(4);
    expect(serieDaPessoa([m], "b")[0].quadro).toBe(false);
  });
  it("o dia da baixa não sobrescreve a competência do vencimento", () => {
    const todos = [
      pg("Salário", 100, { competencia: "2028-01", dataPagamento: "2028-02-15", pagoEm: "2028-02-16" }),
      pg("Adiantamento", 25, { dataPagamento: "2028-02-16", pagoEm: "2028-03-01" }),
    ];
    const f = fonte(todos);
    expect(serieDaPessoa([consultar(f, "baixa")(mes)], "a")[0].pago).toBe(100);
    expect(serieDaPessoa([consultar(f, "competencia")(mes)], "a")[0].pago).toBe(25);
    expect(todos[0].competencia).toBe("2028-01");
  });
  it("lançamento manual sem data de baixa permanece apenas na competência", () => {
    const f = fonte([pg("Salário", 20, { manual: true, pagoEm: null })]);
    expect(consultar(f, "baixa")(mes).pago).toBeNull();
    expect(consultar(f, "competencia")(mes).pago).toBe(20);
  });
  it("preserva cada centavo do rateio antes de filtrar pessoa ou setor", () => {
    const f = fonte([titulo()], [ficha("c"), ficha(), ficha("b", { setor: "Outro" })], 10);
    const ler = consultar(f);
    expect(serieDaPessoa([ler(mes, { pessoa: "a" })], "a")[0].rateio).toBe(3.34);
    expect(serieDaPessoa([ler(mes, { setor: "Outro" })], "b")[0].rateio).toBe(3.33);
    expect(ler(mes).rateio).toBe(10);
  });
  it("recorte por verba não recebe o rateio inteiro nem estimativas", () => {
    const m = consultar(fonte([titulo(), pg("Diária", 5)], [ficha()], 10))(mes, { verba: "Diária" });
    expect(serieDaPessoa([m], "a")[0]).toMatchObject({
      pago: 5,
      realizado: null,
      rateio: null,
      estimado: null,
      reservas: null,
    });
  });
  it("13º, férias, rescisão e bônus não inflam o custo recorrente", () => {
    const f = fonte(
      [
        pg("Salário", 100),
        pg("13º Salário", 20),
        pg("Férias", 5),
        pg("Rescisão", 10),
        pg("Bônus", 9),
        pg("Comissão", 7),
        pg("Horas Extras", 6),
        pg("Vale Transporte", 4),
        pg("Honorários adicionais", 3),
      ],
      [ficha()],
      2,
    );
    const m = consultar(f)(mes);
    const p = serieDaPessoa([m], "a")[0];
    expect(p).toMatchObject({
      pago: 164,
      realizado: 166,
      recorrente: 106,
      adicionais: 25,
      extrasHora: 6,
      decimo: 20,
      ferias: 5,
    });
    expect(serieDaPessoa([m], "a", true)[0]).toMatchObject({ recorrente: 119, pago: 164, realizado: 166 });
    expect(p.itens.filter((i) => pertence(i, "recorrente", false)).map((i) => i.verba)).toEqual([
      "Salário",
      "Vale Transporte",
    ]);
  });
  it("o rateio não é uma segunda linha do extrato pessoal", () => {
    const p = ponto([titulo()], ficha(), 3.5);
    expect(p.itens.some((i) => pertence(i, "rateio", false))).toBe(false);
    expect(p.itens).toHaveLength(1);
    expect(p.realizado).toBe(103.5);
  });
  it("o gráfico de ganhos exclui encargos e agrupa a verba sem apagar parcelas", () => {
    const p = ponto([pg("Diária", 2.1), pg("Diária", 2.2, { id: "segunda" }), pg("FGTS", 3)]);
    expect(p.verbas).toEqual({ Diárias: 4.3 });
    expect(p.extras).toEqual({ Diárias: 4.3 });
    expect(p.itens).toHaveLength(3);
  });
});

describe("Comparações e reconciliação dos fatores de variação", () => {
  const vazio = pontoIndividual(mes, undefined);
  const a = ponto([pg("Salário", 30), pg("Bônus", 5)], ficha(), 1);
  const b = ponto([pg("Salário", 25), pg("INSS", 8)], ficha(), 3);
  it("média mensal exclui lacunas mas inclui um mês pago com valor zero", () => {
    expect(consolidar([vazio, a, ponto([pg("Salário", 0)])])).toMatchObject({ pago: 35, media: 17.5 });
  });
  it("ausência de pagamentos não vira média nula em dinheiro", () => {
    expect(consolidar([vazio])).toMatchObject({ pago: null, media: null, realizado: null });
  });
  it("arredonda a média ao centavo depois de dividir", () => {
    expect(consolidar([ponto([pg("Salário", 10.01)]), ponto([pg("Salário", 10)])]).media).toBe(10.01);
  });
  it("cálculo de variação usa como denominador o valor de referência", () => {
    expect(diferencas(a, b, false).find((d) => d.k === "pago")).toMatchObject({
      atual: 35,
      ref: 25,
      delta: 10,
      pct: 40,
    });
  });
  it("base parcial mantém os valores e suprime diferenças e percentuais", () => {
    expect(diferencas(a, b, true).find((d) => d.k === "pago")).toMatchObject({
      atual: 35,
      ref: 25,
      delta: null,
      pct: null,
    });
  });
  it("não apresenta percentual com referência zero ou negativa", () => {
    for (const valor of [0, -4]) {
      const ref = ponto([pg("Salário", valor)]);
      expect(diferencas(a, ref, false).find((d) => d.k === "pago")).toMatchObject({
        delta: 35 - valor,
        pct: null,
      });
    }
  });
  it("não confunde ausência com uma queda de 100%", () => {
    expect(diferencas(vazio, b, false).every((d) => d.delta == null && d.pct == null)).toBe(true);
  });
  it("explica o realizado por verba, encargo e rateio, ordenando por impacto", () => {
    const causas = explicarVariacao([a], [b]);
    expect(causas[0]).toEqual({ nome: "INSS", delta: -8 });
    expect(causas).toContainEqual({ nome: "Rateio", delta: -2 });
    expect(causas.reduce((s, c) => s + c.delta, 0)).toBe(a.realizado! - b.realizado!);
  });
  it("não atribui causa a períodos com tamanhos diferentes", () => {
    expect(explicarVariacao([a, b], [b])).toEqual([]);
  });
  it("não atribui causas a meses incompletos", () => {
    expect(explicarVariacao([a], [vazio])).toEqual([]);
  });
  it("valores iguais não geram alertas", () => {
    const mesmaSerie = [a];
    expect(explicarVariacao(mesmaSerie, mesmaSerie)).toEqual([]);
  });
  const f = fonte(
    [
      pg("Salário", 10),
      pg("Salário", 30, { colaboradorId: "b" }),
      pg("Salário", 80, { colaboradorId: "c" }),
      pg("Salário", 15, { competencia: "2028-03", pagoEm: "2028-03-23" }),
    ],
    [
      ficha(),
      ficha("b", { cargoLivre: "Cadastro" }),
      ficha("c", { setor: "Embalagem", empresa: "Outra oficina" }),
      ficha("d"),
    ],
  );
  const ler = consultar(f);
  it.each([
    ["setor", 2, 20],
    ["empresa", 2, 20],
    ["cargo", 2, 45],
  ] as const)("média de %s usa a ficha de referência e só quem recebeu", (ref, n, valor) => {
    const g = referenciaGrupo([ler(mes)], ref, "a");
    expect(g.contagens).toEqual([n]);
    expect(g.total.pago).toBe(valor);
  });
  it("ao mudar o quadro, soma médias mensais em vez de diluir todo o período", () => {
    const g = referenciaGrupo([ler(mes), ler("2028-03")], "setor", "a");
    expect(g.contagens).toEqual([2, 1]);
    expect(g.total).toMatchObject({ pago: 35, media: 17.5 });
  });
  it("não compara pessoas de setores desconhecidos entre si", () => {
    const m = consultar(fonte([titulo()], [ficha("a", { setor: "" })]))(mes);
    const g = referenciaGrupo([m], "setor", "a");
    expect(g).toMatchObject({ contagens: [0], parcial: true, total: { pago: null } });
  });
  it("um alvo sem pagamento não autoriza comparação fechada", () => {
    expect(referenciaGrupo([ler(mes)], "cargo", "d").parcial).toBe(true);
  });
});

describe("Extrato, pesquisa e origem da conciliação", () => {
  const manual = pg("Bônus", 20, { manual: true, descricao: "Revisão de março", pagoEm: "2028-02-25" });
  const historico = pg("Diária", 5, { pagoEm: "2028-02-16", competencia: "2028-01" });
  const itens = ponto([titulo(), manual, historico]).itens;
  it("ordem padrão inicia pela data de pagamento mais nova e preserva o original", () => {
    const inicial = itens.map((i) => i.valor);
    expect(extratoPessoa(itens, {}).map((i) => i.valor)).toEqual([20, 100, 5]);
    expect(itens.map((i) => i.valor)).toEqual(inicial);
  });
  it.each([
    ["antigos", [5, 100, 20]],
    ["maior", [100, 20, 5]],
    ["menor", [5, 20, 100]],
    ["verba", [20, 5, 100]],
  ] as const)("ordenação por %s", (ordem, valores) => {
    expect(extratoPessoa(itens, { ordem }).map((i) => i.valor)).toEqual(valores);
  });
  it("pesquisa normaliza espaços, acentos e maiúsculas", () => {
    expect(extratoPessoa(itens, { termo: " REVisao  de MARCO " }).map((i) => i.p.id)).toEqual([manual.id]);
  });
  it("combina mês, origem e rubrica sem descartar filtros", () => {
    expect(extratoPessoa(itens, { mes, origem: "Manual", verba: "Bonificações" })).toHaveLength(1);
    expect(extratoPessoa(itens, { mes, origem: "Mubisys", verba: "Bonificações" })).toHaveLength(0);
  });
  it("pesquisa a competência original de uma baixa de outro mês", () => {
    expect(extratoPessoa(itens, { termo: "2028-01" }).map((i) => i.p.id)).toEqual([historico.id]);
    expect(extratoPessoa(itens, { mes: "2028-01" })).toHaveLength(0);
  });
  it("trata legado sem título e ERP sem cruzamento separadamente", () => {
    expect(itens.find((i) => i.p.id === historico.id)).toMatchObject({
      conciliacao: "Sem título do ERP",
      origem: "Planilha ou legado",
    });
    expect(itens.find((i) => i.titulo === "x")).toMatchObject({
      conciliacao: "Sem confirmação no caixa",
      origem: "Mubisys",
    });
  });
  it("uma descrição contábil isolada não comprova conciliação", () => {
    expect(ponto([titulo({ descricao: "Teste · 2.1.4-Salários" })]).itens[0]).toMatchObject({
      conta: "2.1.4-Salários",
      conciliacao: "Sem confirmação no caixa",
    });
  });
  function caixa(centavos: number): CaixaMes {
    return {
      mes,
      estado: "concluida",
      rodada: hoje,
      caixa: true,
      dados: {
        ate: "2028-02-29",
        em: hoje,
        empresas: { propria: 1, outra: 0, numero: 0, ausente: 0, conflito: 0 },
        linhas: [],
        outras: [{ id: "x", codigo: "2.1.4", dia, centavos, verba: "salario", dre: true, vencimento: dia }],
      },
    };
  }
  it("cruza a baixa do ERP com o caixa sem somá-la de novo", () => {
    const m = consultar(fonte([titulo()]), "baixa", [caixa(10000)])(mes);
    const p = serieDaPessoa([m], "a")[0];
    expect(p).toMatchObject({
      realizado: 100,
      itens: [{ titulo: "x", conta: "2.1.4", conciliacao: "Conferido no caixa" }],
    });
    expect(extratoPessoa(p.itens, { termo: "2.1.4" })).toHaveLength(1);
  });
  it("divergência de um centavo conserva a ficha sem marcar conciliação", () => {
    const m = consultar(fonte([titulo()]), "baixa", [caixa(9999)])(mes);
    expect(serieDaPessoa([m], "a")[0]).toMatchObject({
      pago: 100,
      itens: [{ conciliacao: "Sem confirmação no caixa" }],
    });
  });
});
