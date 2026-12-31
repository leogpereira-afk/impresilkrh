import { expect, it } from "vitest";
import type { Colaborador, Pagamento } from "@/data/types";
import { caixaDaEmpresa } from "./caixaEmpresa";
import { selecionarBaixas, previaVinculos, titulosDaPrevia } from "./vinculosCaixa";
import { acumuladoEmpresa, resumoEmpresa } from "./totalEmpresa";

const dia="2026-02-02", rodada="2026-02-18", vencimento="2026-01-26";
const linha={id:"33",codigo:"2.1.4",verba:"salario" as const,centavos:12345,dia,dre:true,vencimento};
const empresas={propria:1,outra:0,numero:0,ausente:0,conflito:0};
const dados={em:rodada,ate:rodada,empresas,outras:[linha],linhas:[]};
const controle={ate:rodada,salario:12345,adiantamento:0,adicionais:0,pessoal:12545,contas:{"2.1.4":12345,"2.1.5":0,"2.1.14":0,"2.1.2":200}};
const ler=(pag:Pagamento[]=[],esp=rodada)=>caixaDaEmpresa(2026,rodada,esp,[
  {mes:"2026-02",rodada,estado:"concluida",caixa:false,dados,controle}],pag);
const pessoa={id:"a",idPessoa:String(1).padStart(6,"0"),nome:"Pessoa teste"} as Colaborador;
const texto="33 "+pessoa.idPessoa+" 123,45 "+dia;
const p={id:"mubi-33",idMubi:"33",tipo:"Salário",valor:123.45,dataPagamento:vencimento,
  colaboradorId:pessoa.id,competencia:"2026-01"} as Pagamento;
const pago={...p,pagoEm:dia,statusErp:"PAGO"};
it("reconhece a mesma ficha e mantém o caixa mensal e anual sem somar o vínculo",()=>{
  const lista=selecionarBaixas(texto,ler([p]),[pessoa],[p],[]);
  const diff=previaVinculos(lista,[]);
  expect(diff.novos).toHaveLength(0);
  expect(diff.alterados).toEqual([{antigo:p,novo:pago}]);
  expect(p.pagoEm).toBeUndefined();
  for(const ano of [ler(),ler([pago])]){
    expect(acumuladoEmpresa(ano.meses)).toEqual({lidos:1,soma:12545});
    expect(resumoEmpresa(ano.meses[1]).diferenca).toBe(200);
  }
});
it("depende do mesmo título pago na prévia do ERP para incluir um vínculo novo",()=>{
  const lista=selecionarBaixas(texto,ler(),[pessoa],[],[]);
  expect(previaVinculos(lista,[pago]).novos).toEqual([pago]);
  for(const arr of [[],[pago,pago],[p],[{...pago,valor:125}],[{...pago,colaboradorId:"b"}]])
    expect(()=>previaVinculos(lista,arr)).toThrow();
});
it("recusa repetições, conflitos, outros titulares, bloqueios, caixa vencido e pagamentos já vinculados",()=>{
  for(const ps of [[pago],[p,p],[{...p,manual:true}],[{...p,colaboradorId:"b"}],[{...p,idMubi:"44",id:"outro"}]])
    expect(()=>selecionarBaixas(texto,ler(ps),[pessoa],ps,[])).toThrow();
  for(const s of [texto+"\n"+texto,texto.replace("45","43"),texto.slice(0,-1)+"5",""])
    expect(()=>selecionarBaixas(s,ler(),[pessoa],[],[])).toThrow();
  expect(()=>selecionarBaixas(texto,ler(),[pessoa],[],["33"])).toThrow();
  expect(()=>selecionarBaixas(texto,ler([],"2026-02-19"),[pessoa],[],[])).toThrow();
});
it("permite completar datas de diárias distintas somente no lote que reúne todos os plantões já lançados",()=>{
  const a={...p,tipo:"Diária",descricao:"Plantão 02/abril"};
  const b={...a,idMubi:"34",id:"mubi-34",descricao:"Plantão 09/abril"};
  const x={...linha,codigo:"2.1.14.1"};
  const ano=caixaDaEmpresa(2026,rodada,rodada,[{mes:"2026-02",rodada,estado:"concluida",caixa:false,
    dados:{...dados,outras:[x,{...x,id:"34"}]}}],[a,b]);
  const ambos=texto+"\n"+texto.replace(/^33/,"34");
  expect(()=>selecionarBaixas(texto,ano,[pessoa],[a,b],[])).toThrow(/duplicidade/);
  expect(()=>selecionarBaixas(ambos,ano,[pessoa],[a,{...b,descricao:a.descricao}],[])).toThrow();
  const diff=previaVinculos(selecionarBaixas(ambos,ano,[pessoa],[a,b],[]),[]);
  expect(diff.alterados.map(v=>v.novo.pagoEm)).toEqual([dia,dia]);
  expect(diff.novos).toEqual([]);
});
it("recusa guia e exige série coerente para vale sem nome de origem",()=>{
  const base=selecionarBaixas(texto,ler(),[pessoa],[],[])[0];
  const res=[{...base,codigo:"2.1.9"}];
  const acerto={...pago,tipo:"Rescisão",descricao:"Rescisão de colaborador"};
  expect(previaVinculos(res,[acerto]).novos).toHaveLength(1);
  expect(()=>previaVinculos(res,[{...acerto,descricao:"Rescisão de colaborador · FGTS"}])).toThrow();
  const vt=[{...base,codigo:"2.1.8"}],ant={...pago,tipo:"Vale Transporte",descricao:"Vale transporte Teste",idMubi:"13"};
  const l={...ant,ehColaborador:true,idMubi:"33"} as unknown as import("./mubiPagamentos").LinhaMubi;
  const outra={...ant,idMubi:"14"};
  expect(()=>titulosDaPrevia(vt,[l],[ant],{})).toThrow();
  expect(()=>titulosDaPrevia(vt,[l],[ant,{...outra,colaboradorId:"b"}],{})).toThrow();
  expect(titulosDaPrevia(vt,[l],[ant,outra],{})).toEqual({"33":"a"});
  const complemento={...l,descricao:l.descricao+" - menos 5 dias — "+l.descricao};
  expect(titulosDaPrevia(vt,[complemento],[ant,outra],{})).toEqual({"33":"a"});
});
