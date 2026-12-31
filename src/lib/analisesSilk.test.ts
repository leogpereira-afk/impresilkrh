import { describe, expect, it } from "vitest";
import type { Colaborador, Pagamento } from "@/data/types";
import type { FonteGestao } from "./gestaoCustos";
import type { CaixaMes } from "./adicionaisAno";
import { semCopiasDeBaixas } from "./painelIndividual";
import {
  anosCaixa,
  brlCent,
  cent,
  decompor,
  fonteAnalitica,
  mediaMovel,
  periodoBI,
  porDimensao,
  porVerba,
  proporcao,
  resumoBI,
  serieMeses,
  somar,
  validarDia,
  variacao,
} from "./analisesSilk";

// Cenários exclusivamente fictícios, sem identificadores ou valores de produção.
const mes = "2028-02";
const hoje = "2028-04-09";
const data = "2028-02-18";
const pessoa = (id: string, opcoes: Partial<Colaborador> = {}): Colaborador => ({
  id,
  nome: "Pessoa fictícia " + id,
  statusId: "ativo",
  areaId: "a",
  ...opcoes,
});
const pagamento = (colaboradorId: string, tipo: string, valor: number, opcoes: Partial<Pagamento> = {}) => ({
  id: colaboradorId + "-" + tipo,
  colaboradorId,
  tipo,
  valor,
  competencia: mes,
  dataPagamento: data,
  pagoEm: data,
  reservaClt: colaboradorId === "a",
  ...opcoes,
});
function exemplo(): FonteGestao {
  const colaboradores = [
    pessoa("a", {
      tipoContrato: "CLT",
      empresa: " Empresa A ",
      setor: "Corte",
      cargoLivre: "Operação",
      nivelId: "n1",
      gestorId: "b",
      dataAdmissao: "2028-02-01",
    }),
    pessoa("b", { tipoContrato: "PJ/MEI", setor: " Corte ", dataDesligamento: "2028-02-29" }),
    pessoa("c", { areaId: "v", empresa: "Empresa B" }),
    pessoa("antes", {
      areaId: "v",
      tipoContrato: "Freelancer",
      statusId: "inativo",
      dataDesligamento: "2028-01-31",
    }),
    pessoa("depois", { dataAdmissao: "2028-05-01" }),
    pessoa("socio", { ehDirecao: true }),
  ];
  const pagamentos = [
    pagamento("a", "Salário", 100, { id: "mubi-x", idMubi: "x", statusErp: "PAGO" }),
    pagamento("a", "Adiantamento", 20),
    pagamento("a", "Horas Extras", 2.01, { manual: true }),
    pagamento("a", "FGTS", 3),
    pagamento("a", "Salário", 130, { id: "marco", competencia: "2028-03", pagoEm: "2028-03-18" }),
    pagamento("b", "Salário", 40.09),
    pagamento("b", "Horas Extras", 1.02),
    pagamento("c", "Salário", 20, { statusErp: "ABERTO" }),
    pagamento("c", "Comissão", 12, { statusErp: "CANCELADO" }),
    pagamento("antes", "Rescisão", 4),
  ];
  return {
    colaboradores,
    pagamentos,
    todos: [...pagamentos, pagamento("socio", "Retirada", 200)],
    nomeArea: (id) => (id === "a" ? "Produção" : "Comercial"),
    nomeCargo: (c) => c.cargoLivre || "",
    nomeStatus: (id) => id,
    parcial: () => false,
    rateio: () => 10,
  };
}
const montar = (origem = exemplo(), base: "competencia" | "baixa" = "competencia", dados: CaixaMes[] = []) =>
  fonteAnalitica(origem, base, hoje, dados, origem.todos, (id) => (id === "n1" ? "Inicial" : ""), {
    Produção: "Operação",
  });

function caixa(): CaixaMes {
  const baixa = (
    id: string,
    codigo: string,
    centavos: number,
    dia: string,
    verba: "salario" | "pessoal" | "externo",
  ) => ({ id, codigo, centavos, dia, verba, dre: true, vencimento: null });
  return {
    mes,
    estado: "concluida",
    rodada: hoje,
    caixa: true,
    controle: {
      ate: "2028-02-20",
      pessoal: 14505,
      salario: 10000,
      adiantamento: 2000,
      adicionais: 500,
      contas: { "2.1.4": 10000, "2.1.5": 2000, "2.1.14": 500, "2.1.9": 2005 },
    },
    dados: {
      ate: "2028-02-29",
      em: hoje,
      empresas: { propria: 4, outra: 0, numero: 0, ausente: 0, conflito: 0 },
      linhas: [],
      outras: [
        baixa("x", "2.1.4.2", 10000, data, "salario"),
        baixa("y", "2.1.9.8", 2000, "2028-02-20", "pessoal"),
        baixa("z", "2.1.9.1", 507, "2028-02-21", "pessoal"),
        baixa("f", "2.7.5", 400, "2028-02-21", "externo"),
      ],
    },
  };
}
const fevereiro = (entrada: CaixaMes) =>
  anosCaixa(2028, hoje, hoje, [entrada], exemplo().todos).find((x) => x.mes === mes)!;

describe("Aritmética e intervalos do painel", () => {
  it("converte entre reais e centavos e conserva zero", () => {
    expect(cent(4.07)).toBe(407);
    expect(brlCent(407)).toBe(4.07);
    expect(brlCent(0)).toBe(0);
    expect(brlCent(undefined)).toBeNull();
  });
  it("soma cada lançamento em centavos, inclusive estornos", () => {
    expect(somar([0.1, 0.2, -0.01, null])).toBe(0.29);
    expect(somar([1, -1])).toBe(0);
  });
  it("não confunde ausência ou valores inválidos com zero", () => {
    expect(somar([undefined, null, NaN, Infinity])).toBeNull();
    expect(somar([])).toBeNull();
  });
  it("exige denominador positivo e aceita um numerador nulo em valor", () => {
    expect(proporcao(0, 50)).toBe(0);
    expect(proporcao(null, 50)).toBeNull();
    expect(proporcao(40, 0)).toBeNull();
    expect(proporcao(40, -5)).toBeNull();
  });
  it("não compara recortes incompletos ou sem referência", () => {
    expect(variacao(40, 15, true)).toBeNull();
    expect(variacao(40, null, false)).toBeNull();
    expect(variacao(2.01, 0, false)).toEqual({ valor: 2.01, pct: null });
  });
  it("mede a redução com sinal e sem ruído de ponto flutuante no valor", () => {
    expect(variacao(10.05, 15.13, false)?.valor).toBe(-5.08);
    expect(variacao(15, 30, false)?.pct).toBe(-50);
  });
  it("interrompe a média móvel nas lacunas e retoma quando há base", () => {
    expect(mediaMovel([10, 20, null, 4, 0], 2)).toEqual([null, 15, null, null, 2]);
  });
  it("percorre meses entre exercícios, incluindo as duas pontas", () => {
    expect(serieMeses("2027-12", "2028-02")).toEqual(["2027-12", "2028-01", "2028-02"]);
  });
  it.each([
    ["2028-13", mes],
    ["2028-03", mes],
    ["1899-12", mes],
    [mes, "2200-01"],
  ])("recusa a janela %s até %s", (inicio, fim) => expect(serieMeses(inicio, fim)).toEqual([]));
  it("respeita o primeiro mês existente nos atalhos", () => {
    expect(periodoBI("6", mes, "2027-12")).toEqual({ inicio: "2027-12", fim: mes });
    expect(periodoBI("ano", mes, "2027-12").inicio).toBe("2028-01");
    expect(periodoBI("tudo", mes, "2027-06").inicio).toBe("2027-06");
    expect(periodoBI("3", mes, "2027-06").inicio).toBe("2027-12");
  });
  it("valida ano bissexto e recusa baixas futuras", () => {
    expect(validarDia("2028-02-29", hoje)).toBe(true);
    expect(validarDia("2027-02-29", hoje)).toBe(false);
    expect(validarDia("2028-04-10", hoje)).toBe(false);
  });
});

describe("Caixa por conta e conciliação", () => {
  it("soma ao plano só a baixa posterior, sem repetir o último dia nem incluir externos", () => {
    const m = fevereiro(caixa());
    expect(m.posterior?.pessoal).toBe(507);
    const d = decompor(m);
    expect(d).toMatchObject({ caixa: 150.12, salariosCaixa: 120, adicionaisCaixa: 5, outras: 25.12 });
    expect(somar(d.contas.map((c) => c.valor))).toBe(d.caixa);
    expect(d.contas.find((c) => c.codigo === "2.1.9")?.valor).toBe(25.12);
  });
  it("calcula a diferença no mesmo corte sem incluir a parte posterior", () => {
    expect(decompor(fevereiro(caixa())).diferenca).toBe(25.05);
  });
  it("uma rodada antiga não acrescenta as baixas posteriores ao plano confirmado", () => {
    const d = decompor(fevereiro({ ...caixa(), rodada: "2028-03-01" }));
    expect(d.caixa).toBe(145.05);
    expect(d.outras).toBe(20.05);
  });
  it("na ausência do plano usa apenas as baixas validadas agrupadas pela conta superior", () => {
    const d = decompor(fevereiro({ ...caixa(), controle: null }));
    expect(d).toMatchObject({
      caixa: 125.07,
      salariosCaixa: 100,
      adicionaisCaixa: 0,
      outras: 25.07,
      diferenca: null,
    });
    expect(d.contas).toEqual([
      { codigo: "2.1.4", valor: 100 },
      { codigo: "2.1.9", valor: 25.07 },
    ]);
  });
  it("mostra o restante sem inventar classificação quando o relatório não abre contas", () => {
    const c = caixa();
    c.controle!.contas = null;
    c.dados = null;
    const d = decompor(fevereiro(c));
    expect(d.contas).toContainEqual({ codigo: "Sem abertura por conta", valor: 20.05 });
    expect(somar(d.contas.map((l) => l.valor))).toBe(145.05);
  });
  it("não inventa caixa quando faltam ambas as fontes", () => {
    expect(decompor(fevereiro({ ...caixa(), dados: null, controle: null }))).toMatchObject({
      caixa: null,
      salariosCaixa: null,
      adicionaisCaixa: null,
      outras: null,
      diferenca: null,
      contas: [],
    });
  });
  it("bloqueia a base de títulos repetidos no mesmo dia, preservando o plano", () => {
    const c = caixa();
    c.dados!.outras!.push({ ...c.dados!.outras![0] });
    expect(decompor(fevereiro(c))).toMatchObject({ caixa: 145.05, diferenca: null });
    expect(decompor(fevereiro({ ...c, controle: null })).caixa).toBeNull();
  });
  it("não considera baixa sem empresa identificada uma despesa da empresa", () => {
    const c = caixa();
    c.dados!.empresas!.ausente = 1;
    expect(decompor(fevereiro({ ...c, controle: null })).caixa).toBeNull();
  });
});

describe("Fichas e filtros da visão analítica", () => {
  it("separa folha, FGTS lançado, rateio e reservas estimadas", () => {
    expect(montar()(mes)).toMatchObject({
      quadro: 3,
      pagos: 3,
      fora: 1,
      faltas: 1,
      salarios: 140.09,
      adiantamentos: 20,
      pago: 167.12,
      extras: 3.03,
      encargos: 3,
      rateio: 10,
      realizado: 180.12,
      reservas: 32.93,
    });
  });
  it("conta admissões e saídas só no mês correspondente", () => {
    const ler = montar();
    expect(ler(mes)).toMatchObject({ admitidos: 1, saidas: 1 });
    expect(ler("2028-03")).toMatchObject({ admitidos: 0, saidas: 0 });
  });
  it("reserva apenas para contrato CLT confirmado, restrita ao salário e adiantamento", () => {
    expect(montar()(mes, { contrato: "CLT" }).linhas[0]).toMatchObject({
      id: "a",
      reservas: 32.93,
      detalheReserva: { bruto: 120, fgts: 9.6, fgtsLancado: 0 },
    });
  });
  it.each(["PJ/MEI", "Freelancer", "A confirmar"])("não cria reserva para %s", (contrato) => {
    const m = montar()(mes, { contrato });
    expect(m.linhas).toHaveLength(1);
    expect(m.reservas).toBeNull();
  });
  it("trata contrato contraditório como pendente", () => {
    const origem = exemplo();
    origem.colaboradores[0].statusId = "pj";
    const m = montar(origem)(mes, { pessoa: "a" });
    expect(m.linhas[0].contrato).toBe("A confirmar");
    expect(m.reservas).toBeNull();
  });
  it("preserva a cota do quadro inteiro quando se seleciona uma única pessoa", () => {
    const filtros = {
      pessoa: "a",
      contrato: "CLT",
      nivel: "Inicial",
      empresa: "Empresa A",
      bloco: "Operação",
      area: "Produção",
      cargo: "Operação",
      setor: "Corte",
      situacao: "Com pagamento",
    };
    const m = montar()(mes, filtros);
    expect(m).toMatchObject({ quadro: 1, rateio: 3.34, pago: 122.01 });
    expect(montar()(mes, { ...filtros, empresa: "Empresa B" }).linhas).toEqual([]);
  });
  it("recorta por gestor e mantém o vínculo pelo identificador da pessoa", () => {
    const ler = montar();
    const gestor = ler(mes, { pessoa: "a" }).linhas[0].gestor;
    expect(gestor).toContain("Pessoa fictícia b");
    expect(ler(mes, { gestor }).linhas.map((l) => l.id)).toEqual(["a"]);
  });
  it("mantém o acerto de inativo sem inflar o quadro do mês", () => {
    const ler = montar();
    expect(ler(mes, { situacao: "Desligados" })).toMatchObject({ quadro: 1, pagos: 2, pago: 45.11 });
    expect(ler(mes, { situacao: "Fora do quadro" })).toMatchObject({ quadro: 0, pago: 4, rateio: null });
  });
  it("só inclui inativo sem data no mês com evidência histórica", () => {
    const origem = exemplo();
    origem.colaboradores = [pessoa("b", { statusId: "inativo" })];
    const ler = montar(origem);
    expect(ler(mes).quadro).toBe(1);
    expect(ler("2028-03").quadro).toBe(0);
  });
  it("título aberto ou cancelado não cria pagamento", () => {
    expect(montar()(mes, { situacao: "Sem pagamento" })).toMatchObject({
      linhas: [{ id: "c", itens: [] }],
      semValor: true,
      pagos: 0,
      pago: null,
    });
  });
  it("recorta por verba sem transportar o rateio ou as reservas da ficha", () => {
    const m = montar()(mes, { verba: "Horas Extras" });
    expect(m).toMatchObject({
      pagos: 2,
      pago: 3.03,
      extras: 3.03,
      rateio: null,
      realizado: null,
      reservas: null,
    });
  });
  it("filtra por dia de pagamento real e sinaliza a seleção parcial", () => {
    const ler = montar();
    expect(ler(mes, { dia: data, origem: "Manual" })).toMatchObject({ parcial: true, pago: 2.01 });
    expect(ler(mes, { dia: "2028-02-17" })).toMatchObject({ semValor: true, pago: null });
  });
  it("não mistura títulos do ERP com planilhas ou registros manuais", () => {
    const ler = montar();
    expect(ler(mes, { origem: "Mubisys" }).pago).toBe(100);
    expect(ler(mes, { origem: "Manual" }).pago).toBe(2.01);
    expect(ler(mes, { origem: "Planilha ou legado" }).pago).toBe(65.11);
  });
  it("vincula a conta apenas ao título de mesmo valor e data", () => {
    const c = caixa();
    expect(montar(exemplo(), "baixa", [c])(mes, { conta: "2.1.4.2" }).pago).toBe(100);
    c.dados!.outras![0].centavos += 1;
    expect(montar(exemplo(), "baixa", [c])(mes, { conta: "2.1.4.2" }).pago).toBeNull();
  });
  it("a mesma baixa aparece em meses distintos conforme o critério sem mudar a competência", () => {
    const origem = exemplo();
    origem.pagamentos = [pagamento("a", "Salário", 1, { pagoEm: "2028-03-03" })];
    const folha = montar(origem),
      caixa = montar(origem, "baixa");
    expect(folha(mes).pago).toBe(1);
    expect(caixa(mes).pago).toBeNull();
    expect(caixa("2028-03").pago).toBe(1);
    expect(origem.pagamentos[0].competencia).toBe(mes);
  });
  it("ignora baixa futura e sinaliza o mês corrente como parcial", () => {
    const origem = exemplo();
    origem.pagamentos = [pagamento("a", "Salário", 1, { competencia: "2028-04", pagoEm: "2028-04-10" })];
    expect(montar(origem)("2028-04")).toMatchObject({ parcial: true, semValor: true, pago: null });
  });
  it("a coleção bruta com cópia não dobra a única baixa válida selecionada na origem", () => {
    const origem = exemplo();
    const original = origem.pagamentos[0];
    origem.todos = [{ ...original, id: "copia" }, original];
    origem.pagamentos = semCopiasDeBaixas(origem.todos, hoje).map((p) => ({ ...p, reservaClt: true }));
    const m = montar(origem)(mes);
    expect(m.pago).toBe(100);
    expect(m.linhas.flatMap((l) => l.itens.map((i) => i.p.id))).toEqual(["mubi-x"]);
  });
});

describe("Agrupamento e histórico", () => {
  it("resumo sem meses mantém média ausente e sinaliza cobertura parcial", () => {
    expect(resumoBI([])).toMatchObject({ quadro: 0, pagos: 0, pago: null, media: null, parcial: true });
  });
  it("não duplica pessoas pagas entre meses e mantém o quadro do último mês", () => {
    const ler = montar();
    const m = resumoBI([ler(mes), ler("2028-03")]);
    expect(m).toMatchObject({ quadro: 2, pagos: 3, pago: 297.12, extras: 3.03 });
    expect(m.media).toBeCloseTo(99.04);
  });
  it("um mês sem valor torna o período parcial mesmo com pagamentos nos demais meses", () => {
    const ler = montar();
    expect(resumoBI([ler(mes), ler("2028-03", { pessoa: "b" })])).toMatchObject({ parcial: true, pago: 167.12 });
  });
  it("agrega por setor sem perder os não classificados", () => {
    const lista = porDimensao(montar()(mes).linhas, "setor");
    expect(lista.map((x) => x.id)).toEqual(["Corte", "Sem setor"]);
    expect(lista.map((x) => x.pessoas)).toEqual([2, 2]);
    expect(somar(lista.map((x) => x.pago))).toBe(167.12);
  });
  it("mantém um bloco explícito para áreas sem mapeamento", () => {
    const lista = porDimensao(montar()(mes).linhas, "bloco");
    expect(lista.map((x) => x.id)).toEqual(["Operação", "A classificar"]);
    expect(lista[1].pago).toBe(4);
  });
  it("conta uma pessoa por dimensão mesmo quando há dois meses", () => {
    const ler = montar();
    const m = resumoBI([ler(mes), ler("2028-03")]);
    const a = porDimensao(m.linhas, "id").find((g) => g.id === "a");
    expect(a).toMatchObject({ pessoas: 1, pago: 252.01 });
  });
  it("soma as rubricas em centavos e mede meses e pessoas não repetidos", () => {
    const ler = montar();
    const verbas = porVerba(resumoBI([ler(mes), ler("2028-03")]).linhas);
    expect(verbas[0]).toEqual({ nome: "Salário", valor: 270.09, meses: 2, pessoas: 2 });
    expect(verbas.find((v) => v.nome === "Horas Extras")).toMatchObject({ valor: 3.03, meses: 1, pessoas: 2 });
  });
});
