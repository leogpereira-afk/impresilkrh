import { describe, expect, it, vi } from "vitest";
import type { Colaborador, Pagamento } from "@/data/types";
import { fonteDoPeriodo, mesGestao, semFiltros, type FonteGestao } from "./gestaoCustos";
import { semCopiasDeBaixas } from "./painelIndividual";
import { mesDaEquipe } from "./provisaoEquipe";
import { quantosNoQuadro } from "./quadroNoMes";

// Fichas, vínculos, lançamentos e valores fictícios.
const comp = "2025-11";
const ficha = (id: string, dados: Partial<Colaborador> = {}): Colaborador => ({
  id, nome: "Ficha de teste " + id, areaId: "a", statusId: "ativo", ...dados,
});
const linha = (colaboradorId: string, tipo: string, valor: number, opcoes: Partial<Pagamento> = {}) => ({
  id: colaboradorId + "-" + tipo, colaboradorId, competencia: comp, tipo, valor, dataPagamento: "2025-11-18",
  reservaClt: colaboradorId === "x", ...opcoes,
});

function exemplo(): FonteGestao {
  const colaboradores = [
    ficha("x", { setor: "Corte", tipoContrato: "CLT", cargoLivre: "Operação", dataAdmissao: "2025-11-21" }),
    ficha("y", { setor: " Corte ", tipoContrato: "MEI", dataDesligamento: "2025-11-02" }),
    ficha("z", { areaId: "b", setor: " ", subarea: "Outra", cargoLivre: "Operação" }),
    ficha("antes", { areaId: "legado", setor: "Externo", dataDesligamento: "2025-10-31" }),
    ficha("depois", { dataAdmissao: "2025-12-01" }),
    ficha("direcao", { ehDirecao: true }),
  ];
  const pagamentos = [
    linha("x", "Salário", 100), linha("x", "Adiantamento", 25), linha("x", "Horas Extras", 7),
    linha("x", "Comissão", 6), linha("x", "Vale Transporte", 2), linha("x", "FGTS", 4), linha("x", "INSS", 5),
    linha("y", "Salário", 200), linha("y", "Outros", -12), linha("y", "Bônus", 0),
    linha("z", "Salário", 80, { statusErp: "ABERTO" }), linha("z", "Diária", 20, { statusErp: "CANCELADO" }),
    linha("antes", "Rescisão", 16), linha("antes", "Salário", 9, { competencia: "2025-10" }),
  ];
  return {
    colaboradores, pagamentos, todos: [...pagamentos, linha("direcao", "Retirada", 100)],
    nomeArea: id => id === "a" ? "Produção" : id === "b" ? "Comercial" : "—",
    nomeCargo: c => c.cargoLivre || "—", nomeStatus: id => id,
    rateio: () => 100, parcial: () => true,
  };
}

describe("Gestão por competência da folha", () => {
  it("reconcilia a folha, as duas divisões e a composição sem somar o rateio ou os encargos novamente", () => {
    const fonte = exemplo();
    const mes = mesGestao(fonte, comp);
    const geral = mesDaEquipe(fonte.pagamentos, comp);
    expect(mes).toMatchObject({
      comp, parcial: true, quadro: 3, pagos: 3, faltas: 1, fora: 1, pendentesClt: 2, divisor: 3,
      salarios: 300, adiantamentos: 25, adicionais: 13, beneficios: 2, outros: 4, encargos: 9,
      pago: geral.pago, provisoes: geral.provisoes,
    });
    expect(mes.estimado).toBeCloseTo(geral.estimado, 8);
    for (const grupos of [mes.areas, mes.setores]) {
      for (const chave of ["pago", "estimado", "provisoes", "rateio", "quadro", "faltas", "fora"] as const) {
        expect(grupos.reduce((s, g) => s + (g[chave] ?? 0), 0)).toBeCloseTo(mes[chave]!, 8);
      }
    }
    expect(mes.areas.find(a => a.nome === "Sem área")).toMatchObject({ pago: 16, quadro: 0, rateio: null });
    expect(mes.setores.find(s => s.nome === "Sem setor")).toMatchObject({ pago: null, quadro: 1, faltas: 1 });
  });

  it("calcula a parcela pelo quadro da competência antes de filtrar área, cargo, vínculo, setor e pessoa", () => {
    const fonte = exemplo();
    fonte.rateio = vi.fn(() => 100);
    const recorte = mesGestao(fonte, comp, { ...semFiltros, area: "Produção", setor: "Corte",
      contrato: "CLT", pessoa: "x", cargo: "Operação", situacao: "pagos" });
    expect(fonte.rateio).toHaveBeenCalledWith(comp, quantosNoQuadro(fonte.colaboradores, comp, fonte.todos));
    expect(recorte).toMatchObject({ divisor: 3, quadro: 1, pagos: 1, pago: 140, rateio: 33.34 });
    expect(recorte.linhas[0].pessoa.id).toBe("x");
    expect(recorte.linhas[0].lancamentos).toHaveLength(7);
    expect(mesGestao(fonte, comp, { ...semFiltros, setor: "Corte" }).rateio).toBeCloseTo(66.67);
    expect(mesGestao(fonte, comp, { ...semFiltros, situacao: "quadro" }).pago).toBe(328);
    expect(mesGestao(fonte, comp, { ...semFiltros, situacao: "fora" })).toMatchObject({
      quadro: 0, fora: 1, pagos: 1, pago: 16, rateio: null,
    });
  });

  it("preserva a diferença entre ausência, zero registrado, negativo e rateio indisponível", () => {
    const fonte = exemplo();
    fonte.rateio = () => null;
    const sem = mesGestao(fonte, comp, { ...semFiltros, situacao: "faltas" });
    expect(sem).toMatchObject({
      pago: null, estimado: null, provisoes: null, rateio: null, faltas: 1, pagos: 0,
      linhas: [{ setor: "Sem setor", area: "Comercial", contrato: "A confirmar", lancamentos: [] }],
    });
    fonte.rateio = () => 0;
    expect(mesGestao(fonte, comp).rateio).toBe(0);
    expect(mesGestao(fonte, comp, { ...semFiltros, pessoa: "y" })).toMatchObject({
      pago: 188, adicionais: 0, outros: -12, beneficios: null, provisoes: 0, estimado: 188,
    });
    expect(mesGestao(fonte, comp, { ...semFiltros, pessoa: "ausente" })).toMatchObject({
      linhas: [], pago: null, estimado: null, rateio: null,
    });
  });

  it("recorta a verba sem transferir custos coletivos ou estimativas para o recorte", () => {
    const fonte = exemplo();
    fonte.rateio = vi.fn(() => 100);
    const recorte = mesGestao(fonte, comp, { ...semFiltros, tipo: "Comissão" });
    expect(fonte.rateio).not.toHaveBeenCalled();
    expect(recorte).toMatchObject({ pagos: 1, adicionais: 6, pago: 6, salarios: null, rateio: null,
      estimado: null, provisoes: null, linhas: [{ lancamentos: [{ tipo: "Comissão" }] }] });
    expect(mesGestao(fonte, comp, { ...semFiltros, tipo: "FGTS" })).toMatchObject({
      encargos: 4, pagos: 0, pago: null, estimado: null, provisoes: null,
    });
  });

  it("separa FGTS lançado e INSS da cobertura de quem recebeu no mês", () => {
    const fonte = exemplo();
    fonte.pagamentos = [linha("x", "FGTS", 15), linha("y", "INSS", 5)];
    const mes = mesGestao(fonte, comp);
    expect(mes).toMatchObject({
      pago: null, encargos: 20, pagos: 0, faltas: 3, estimado: 15, provisoes: 15,
    });
  });

  it("não leva direção, vínculos inexistentes ou um pagamento de outro mês para o histórico do setor", () => {
    const fonte = exemplo();
    fonte.pagamentos.push(linha("direcao", "Retirada", 99), linha("sem-ficha", "Salário", 200));
    expect(mesGestao(fonte, comp).linhas.map(l => l.pessoa.id)).toEqual(["x", "y", "z", "antes"]);
    expect(mesGestao(fonte, "2025-10")).toMatchObject({ pago: 9, quadro: 3, fora: 0 });
    expect(mesGestao(fonte, "2025-12")).toMatchObject({ pago: null, quadro: 3, fora: 0 });
    expect(mesGestao(fonte, "")).toMatchObject({ pago: null, quadro: 0, setores: [], parcial: true });
  });

  it("respeita o vínculo confirmado e não preenche folha com o salário contratual da ficha", () => {
    const fonte = exemplo();
    fonte.colaboradores = [ficha("a", { salario: 500, tipoContrato: "CLT", statusId: "pj" })];
    fonte.pagamentos = [linha("a", "Salário", 90)];
    fonte.todos = fonte.pagamentos;
    fonte.parcial = () => false;
    expect(mesGestao(fonte, comp)).toMatchObject({
      parcial: false, pendentesClt: 1, pago: 90, provisoes: 0, estimado: 90,
      linhas: [{ contrato: "A confirmar", pessoa: { salario: 500 } }],
    });
    expect(mesGestao(fonte, comp, { ...semFiltros, contrato: "CLT" }).linhas).toHaveLength(0);
    expect(mesGestao(fonte, "2025-12")).toMatchObject({ salarios: null, pago: null, faltas: 1 });
  });

  it("mantém o comprovante histórico de um inativo sem data e evita divisão sem quadro", () => {
    const fonte = exemplo();
    fonte.colaboradores = [ficha("z", { statusId: "inativo" })];
    fonte.todos = [linha("z", "Salário", 5)];
    fonte.pagamentos = [];
    fonte.rateio = vi.fn(() => 30);
    expect(mesGestao(fonte, comp)).toMatchObject({ quadro: 1, pago: null, rateio: 30, faltas: 1 });
    expect(mesGestao(fonte, "2025-10")).toMatchObject({ divisor: 0, quadro: 0, pago: null, rateio: null });
    expect(fonte.rateio).toHaveBeenCalledTimes(1);
  });

  it("recebe a deduplicação da folha e não expõe a coleção bruta usada no divisor", () => {
    const fonte = exemplo();
    const paga = linha("x", "Salário", 40, { competencia: "2026-02", statusErp: "PAGO",
      id: "mubi-teste", idMubi: "teste", pagoEm: "2026-02-24", dataPagamento: "2026-02-24" });
    const semData = { ...paga, id: "sem-data", idMubi: "outro", pagoEm: "" };
    fonte.todos = [paga, { ...paga, id: "copia" }, semData];
    fonte.pagamentos = semCopiasDeBaixas(fonte.todos, "2026-03-01").map(p => ({ ...p, reservaClt: true }));
    const mes = mesGestao(fonte, "2026-02");
    expect(mes.pago).toBe(40);
    expect(mes.linhas.flatMap(l => l.lancamentos).map(p => p.id)).toEqual(["mubi-teste"]);
  });
});

describe("realizado por pessoa", () => {
  it("soma encargos uma vez, reparte até o último centavo e mantém os acertos fora do quadro", () => {
    const fonte = exemplo();
    const m = mesGestao(fonte, comp);
    expect(m).toMatchObject({pago:344, encargos:9, coletivo:100, rateio:100, realizado:453});
    expect(m.linhas.map(l=>l.realizado)).toEqual([182.34,221.33,33.33,16]);
    expect(mesGestao(fonte,comp,{...semFiltros,situacao:"quadro"}).realizado).toBe(437);
    expect(mesGestao(fonte,comp,{...semFiltros,tipo:"Comissão"}).realizado).toBeNull();
    fonte.colaboradores.reverse();
    expect(mesGestao(fonte,comp,{...semFiltros,pessoa:"x"}).rateio).toBe(33.34);
    fonte.rateio=()=>-1;
    expect(mesGestao(fonte,comp).rateio).toBe(-1);
  });

  it("mantém os pagamentos do dia 1 ao dia 15, destaca o 13º e não soma provisão nem baixas futuras", () => {
    const fonte=exemplo();
    const dia={competencia:"2025-10",pagoEm:"2025-11-03",dataPagamento:"2025-11-02"};
    const ps=[
      linha("x","Honorários adicionais",7,dia),linha("x","13º Salário",20,dia),
      linha("x","13º Salário",10,{id:"outra",pagoEm:"2025-11-18"}),
      linha("x","Outros",11,dia),linha("x","Salário",100,{pagoEm:"2025-11-19"}),
      linha("x","Comissão",19,{pagoEm:"2025-12-01"}),linha("x","Bônus",1),
      linha("x","Diária",5,{...dia,statusErp:"ABERTO"}),
    ];
    fonte.pagamentos=ps;
    const apurar=(modo:"baixa"|"competencia")=>mesGestao(fonteDoPeriodo(fonte,modo,"2025-11-22",2025,[],ps),comp);
    const mes=apurar("baixa");
    expect(mes).toMatchObject({pago:148,decimo:30,adicionais:7,outros:11,realizado:248});
    expect(mes.linhas[0].lancamentos[0].competencia).toBe("2025-10");
    expect(mes.setores.find(s=>s.nome==="Corte")?.decimo).toBe(30);
    expect(apurar("competencia").decimo).toBe(10);
    expect(ps[0].competencia).toBe("2025-10");
  });

  it("confirma o rateio no caixa por conta, sem títulos pessoais, conflitos ou pendências do plano",()=>{
    const fonte=exemplo();
    fonte.contasGerais=()=>["1","2","3","4","5"].map(codigo=>({codigo,nome:"Despesa "+codigo,valor:7}));
    fonte.todos=[linha("x","Outros",7,{idMubi:"pessoal"})];
    const baixas=["certo","pessoal","conflito","repetido","repetido"].map((id,i)=>({
      id,codigo:String(Math.min(i+1,4)),verba:"pessoal" as const,centavos:700,dia:comp+"-02",dre:true,vencimento:null,
    }));
    const dia=comp+"-20";
    const dados={ate:dia,em:dia,empresas:{propria:5,outra:0,ausente:0,numero:0,conflito:0},linhas:[],outras:baixas,conflitos:["conflito"]};
    fonte.dadosCaixa=[{mes:comp,estado:"concluida",caixa:true,rodada:dia,dados}];
    expect(mesGestao(fonte,comp)).toMatchObject({rateio:7,realizado:360,pendentesRateio:4,parcial:true});
    dados.empresas.conflito=1;
    expect(mesGestao(fonte,comp)).toMatchObject({rateio:null,pendentesRateio:5});
  });
});
