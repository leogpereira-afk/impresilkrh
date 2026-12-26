// Cenários, empresas e pagamentos fictícios.
import { describe, it, expect } from "vitest";
import { empresaDoTitulo, filtrarEmpresa } from "../../supabase/functions/_shared/empresaMubi";
import { coletarCaixa, grupoCaixa, novaPagina } from "../../supabase/functions/_shared/caixaEmpresa";
import { caixaDaEmpresa } from "./caixaEmpresa";
import { apurarAdicionais, type CaixaMes } from "./adicionaisAno";
import type { Pagamento } from "@/data/types";

const empresa = "Modelo Comunicação Visual";
const titulo = { id: "33", empresa: "Modelo C. V. Ltda.", status: "PAGO", plano_contas: "2.1.4 - Salário",
  data_vencimento: "2026-01-26", data_pagamento: "2026-02-02", valor_pagamento: "123,45" };
const mes = "2026-02", rodada = "2026-02-18";
const linha = { id:"33",codigo:"2.1.4",verba:"salario" as const,centavos:12345,dia:"2026-02-02",dre:true,vencimento:"2026-01-26" };
const extra = {...linha,id:"49",verba:"bonus" as const,centavos:3000,codigo:"2.1.14.6"};
const fora = {...linha,id:"50",verba:"externo" as const,centavos:4500,codigo:"2.8.9.1"};
const empresas = { propria:3,outra:1,numero:0,ausente:0,conflito:0 };
const dados = { em: rodada, ate: rodada, empresas, outras:[linha,fora],linhas:[extra] };
const caixa: CaixaMes = { mes, rodada, estado:"concluida",caixa:false,dados };
const controle = { ate:"2026-02-10", salario:12345, adiantamento:0, adicionais:3000, pessoal:15345 };
const p = {id:"mubi-33",idMubi:"33",tipo:"Salário",valor:123.45,pagoEm:linha.dia,statusErp:"PAGO",
  dataPagamento:linha.vencimento,competencia:"2026-01",colaboradorId:"inventada"} as Pagamento;
const ler = (c:CaixaMes,lista:Pagamento[]=[p]) => caixaDaEmpresa(2026,rodada,rodada,[c],lista);
describe("Identificação da empresa pagadora",()=>{
  it("reconhece a razão completa e o ID configurado sem confiar em prefixo ou fornecedor",()=>{
    expect(empresaDoTitulo(titulo,empresa)).toBe("propria");
    expect(empresaDoTitulo({empresa:{razao_social:empresa}},empresa)).toBe("propria");
    expect(empresaDoTitulo({empresa_id:1},empresa,"1")).toBe("propria");
    expect(empresaDoTitulo({empresa_id:1},empresa)).toBe("numero");
    expect(empresaDoTitulo({empresa:empresa+" Norte"},empresa)).toBe("outra");
    expect(empresaDoTitulo({origem:empresa,descricao:empresa},empresa)).toBe("ausente");
    expect(empresaDoTitulo({...titulo,empresa_id:2},empresa,"1")).toBe("conflito");
    expect(empresaDoTitulo({...titulo,nome_empresa:"Outra"},empresa)).toBe("conflito");
    expect(filtrarEmpresa([titulo,{empresa:"Outra"}],empresa)).toEqual([titulo]);
    expect(()=>filtrarEmpresa([titulo,{id:5}],empresa)).toThrow(/preservados/);
  });
  it("não envia movimentos sem escopo comprovado ao caixa",()=>{
    const pg=novaPagina();
    for (const e of ["Outra",null,2]) coletarCaixa(pg,{...titulo,empresa:e},"2026-02-01",rodada,empresa);
    expect(pg.movimentos).toHaveLength(0);
    expect(pg.empresas).toMatchObject({outra:1,ausente:1,numero:1});
  });
  it("separa parcelas por data e ignora cópia idêntica da mesma parcela",()=>{
    const pg=novaPagina();
    const parcela={id:1,valor:"12,30",data_pagamento:"2026-02-02"};
    coletarCaixa(pg,{...titulo,pagamentos:[parcela,parcela,{...parcela,id:2},{...parcela,id:3,data_pagamento:"2026-01-09"},
      {...parcela,id:4,data_pagamento:"2026-02-03"}]},"2026-02-01",rodada,empresa);
    expect(pg.movimentos.map(l=>l.centavos)).toEqual([2460,1230]);
    expect(()=>coletarCaixa(pg,{...titulo,pagamentos:[parcela,{...parcela,valor:9}]},"2026-02-01",rodada,empresa)).toThrow();
    expect(()=>coletarCaixa(pg,{...titulo,status:"EM ABERTO"},"2026-02-01",rodada,empresa)).toThrow();
  });
  it.each([["2.1.4-Salário","salario"],["2.1.5-Adiantamento","adiantamento"],["2.1.2.2-EPI","seguranca"],
    ["2.1.2.1-Medicina ocupacional","seguranca"],["2.1.7-13º salário","decimo"],["2.1.6-Férias","ferias"],
    ["2.1.12.3-Rescisão","fgts"],["2.1.9-Rescisão","rescisao"],["2.1.14.6-Bônus","bonus"],
    ["2.1.15-Alimentação","pessoal"],["2.1.13-INSS","inss"],["2.14.2-Salário",null],["2.11.2-Serviço",null],
    ["2.8.9.1-Freelancer","externo"],["2.2.1.2.1-Limpeza escritório","externo"],["2.7.5-Comissão","externo"],
    ["2.7.5-Compra de peça",null]])("classifica %s no grupo correto",(plano,grupo)=>expect(grupoCaixa(plano!)).toBe(grupo));
});
describe("Caixa independente da folha",()=>{
  it("inclui as baixas sem ficha da empresa uma vez e isola o serviço externo",()=>{
    const a=ler(caixa);
    expect(a).toMatchObject({total:15345,salAd:12345,rh:12345,adicionais:3000,lidos:1});
    expect(a.meses[1]).toMatchObject({cruzado:12345,externos:4500});
    expect(ler(caixa,[]).total).toBe(a.total);
    expect(ler(caixa,[p,p]).rh).toBe(12345);
    expect(ler(caixa,[p,p]).meses[1].cruzado).toBe(0);
    expect(ler(caixa,[{...p,manual:true}]).meses[1].cruzado).toBe(0);
    expect(ler(caixa,[{...p,pagoEm:undefined}]).rh).toBe(0);
    expect(ler({...caixa,dados:{...dados,conflitos:["33"]}}).meses[1].cruzado).toBe(0);
  });
  it("mostra as baixas mais recentes e compara a divergência apenas até o corte do relatório",()=>{
    const novo={...linha,id:"55",dia:"2026-02-17"};
    const teste={...caixa,controle,dados:{...dados,outras:[linha,novo]}};
    expect(ler(teste).total).toBe(27690);
    const divergente={...teste,controle:{...controle,pessoal:17400}};
    const res=ler(divergente,[p,{...p,id:"mubi-55",idMubi:"55",pagoEm:novo.dia}]);
    expect(res).toMatchObject({total:27690,rh:24690});
    expect(res.meses[1]).toMatchObject({usarApi:true,divergente:true,anterior:false,
      controle:{pessoal:17400},noCorte:{pessoal:15345},base:{ate:rodada},cruzado:24690});
    for (const variante of [{estado:"falha"},{estado:"processando"},{rodada:"2026-02-17"},
      {dados:{...teste.dados,ate:"2026-02-17"}}]) {
      expect(ler({...divergente,...variante}).meses[1]).toMatchObject({usarApi:false,anterior:true,base:{pessoal:17400}});
    }
    const mesmoCorte={...divergente,controle:{...divergente.controle,ate:rodada}};
    expect(ler(mesmoCorte).meses[1]).toMatchObject({usarApi:false,divergente:true,base:{pessoal:17400},api:{pessoal:27690}});
  });
  it("preserva cada baixa por dia e distingue a falta de ficha de um título divergente ou externo",()=>{
    const parcial={...linha,dia:"2026-02-15",centavos:555};
    const mesLido=ler({...caixa,dados:{...dados,outras:[linha,parcial,fora]}}).meses[1];
    expect(mesLido).toMatchObject({cruzado:12345,semFicha:1,valorSemFicha:3000,
      conferir:1,valorConferir:555,externos:4500,base:{pessoal:15900}});
    expect(mesLido.baixas.map(l=>l.situacao)).toEqual(["Sem ficha","Conferida","A conferir","Fora de pessoal"]);
    expect(ler({...caixa,dados:{...dados,conflitos:["33"]}}).meses[1]).toMatchObject({conferir:1,cruzado:0});
    expect(ler({...caixa,dados:{...dados,empresas:{...empresas,conflito:1}}}).meses[1].baixas).toEqual([]);
  });
  it("não mascara empresa ausente, cópia conflitante, mês futuro ou consulta incompleta com zero",()=>{
    const indefinido={...caixa,dados:{...dados,empresas:{...empresas,ausente:1}}};
    expect(ler(indefinido).total).toBeNull();
    expect(ler({...indefinido,controle}).total).toBe(15345);
    expect(apurarAdicionais(2026,rodada,[indefinido],[],false).lidos).toBe(0);
    expect(ler({...caixa,dados:{...dados,outras:[linha,linha]}}).total).toBeNull();
    expect(ler({...caixa,mes:"2026-03"}).total).toBeNull();
    expect(ler({...caixa,dados:null}).total).toBeNull();
    expect(ler({...caixa,dados:{...dados,linhas:[],outras:[]}}).total).toBeNull();
    expect(ler({...caixa,estado:"falha"}).meses[1].anterior).toBe(true);
  });
});
