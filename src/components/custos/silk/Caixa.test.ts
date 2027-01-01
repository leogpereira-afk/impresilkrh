import { expect, it, vi } from "vitest";
import { caixaDaEmpresa } from "@/lib/caixaEmpresa";
import type { CaixaMes } from "@/lib/adicionaisAno";
import type { Pagamento } from "@/data/types";
import { abrirAno, comVerbasDasFichas } from "../adicionaisCaixa";
import { contasCaixa } from "./Caixa";
import type { Tabela } from "./Pecas";

const mes = "2027-02", corte = "2027-02-20", hoje = "2027-02-28";
const linha = { codigo: "2.1.14.4", id: "a", dia: corte, vencimento: corte, dre: true, verba: "extra" as const, centavos: 1055 };
const ficha: Pagamento = { id: "b", idMubi: "b", colaboradorId: "ficticio", dataPagamento: corte, pagoEm: corte,
  competencia: mes, statusErp: "PAGO", tipo: "Diária", valor: 5.01 };
function leitura(valor = 1556, atual = true, fichas = [ficha], fim = corte) {
  const dados: CaixaMes = {
    mes, rodada: atual ? hoje : corte, estado: "concluida", caixa: true,
    controle: { ate: fim, pessoal: valor + 1200, salario: 1200, adiantamento: 0, adicionais: valor,
      contas: { "2.1.14": valor, "2.1.4": 1200, "2.1.5": 0 } },
    dados: { em: hoje, ate: hoje, empresas: { propria: 4, outra: 0, ausente: 0, numero: 0, conflito: 0 },
      linhas: [linha,
        { ...linha, id: "b", codigo: "2.1.14.1", verba: "outra", centavos: 501 },
        { ...linha, id: "c", codigo: "2.1.14.6", dia: hoje, verba: "bonus", centavos: 200 },
      ],
      outras: [{ ...linha, codigo: "2.1.4", id: "d", verba: "salario", centavos: 1200 }],
    },
  };
  const m = caixaDaEmpresa(2027, hoje, hoje, [dados], fichas).meses.filter(m => m.mes === mes);
  return comVerbasDasFichas(m, fichas);
}
it("exibe a composição no relatório sem contar pai e filhos na mesma coluna", () => {
  const abrir = vi.fn<(t: Tabela) => void>();
  const t = contasCaixa(leitura(), "", abrir);
  expect(t.linhas.reduce((s, l) => s + Math.round(Number(l[4]) * 100), 0)).toBe(2956);
  expect(t.linhas.reduce((s, l) => s + Math.round(Number(l[5]) * 100), 0)).toBe(1756);
  expect(t.linhas.flat()).toContain("2.1.14.1 · Diária (RH)");
  const i = t.linhas.findIndex(l => l[1] === "2.1.14.4 · Horas extras");
  expect(t.linhas[i].slice(4)).toEqual([null, 10.55]);
  t.selecionar!(i);
  expect(abrir.mock.calls[0][0].linhas.map(l => l[0])).toEqual(["a"]);
});
it("mantém o corte do plano se a API estiver antiga e explicita a diferença em centavos", () => {
  const t = contasCaixa(leitura(1557, false), "Adicionais");
  expect(t.linhas[0][4]).toBe(15.57);
  expect(t.linhas[0][2]).toContain("0,01");
  expect(t.linhas.flat().join(" ")).not.toMatch(/Bônus|Salários/);
});
it("não infere o tipo pelo código de uma subconta sem vínculo seguro", () => {
  for (const ps of [[], [ficha, ficha], [{ ...ficha, valor: 5 }], [{ ...ficha, dataPagamento: hoje }]]) {
    const t = contasCaixa(leitura(1556, true, ps));
    expect(t.linhas.flat()).toContain("2.1.14.1 · Subconta a classificar");
    expect(t.linhas.flat()).not.toContain("2.1.14.1 · Diária (RH)");
  }
});
it("conserva o valor sem detalhamento se só o plano está disponível", () => {
  const t = contasCaixa(leitura().map(m => ({ ...m, baixas: [], posterior: null })), "Adicionais");
  expect(t.linhas).toHaveLength(1);
  expect(t.linhas[0][2]).toContain("Sem baixas");
  expect(t.linhas[0].slice(4)).toEqual([15.56, null]);
});

it("substitui o cartão genérico por verbas e fecha o mesmo total com o saldo assinado",()=>{
 for (const delta of [-101,0,1,999]){
 const [m]=leitura(1556+delta);
 const ano=abrirAno([m]);
 expect(ano.total).toBe(1756+delta);
 expect(ano.diferenca).toBe(delta);
 expect(ano.pendente).toBe(0);
 expect(ano.grupos.map(g=>g.nome)).toEqual(["Horas extras","Diárias","Bônus",...(delta?["Diferença do plano"]:[])]);
 expect(ano.grupos.flatMap(g=>g.baixas)).toHaveLength(3);
 expect(ano.lidos).toBe(1);
 }
});
it("identifica baixa por ficha e conserva os conflitos separados sem mudar a origem",()=>{
 for(const [tipo,nome] of [["Salário","Salário na ficha · conferir"],["Honorários adicionais","Honorários sem detalhamento"],["Horas Extras","Horas extras"],["Limpeza/Faxina","Limpeza"]]){
 const meses=leitura(1556,true,[{...ficha,tipo}]);
 const antes=JSON.stringify(meses);
 const resultado=abrirAno(meses);
 expect(resultado.grupos.map(g=>g.nome)).toContain(nome);
 expect(resultado.pendente).toBe(["Salário","Honorários adicionais"].includes(tipo)?501:0);
 expect(resultado.total).toBe(1756);
 expect(JSON.stringify(meses)).toBe(antes);
 }
});
it("não usa o código para inventar verba sem título único, baixa e datas coincidentes",()=>{
 for(const fichas of [[],[ficha,ficha],[{...ficha,valor:6}],[{...ficha,pagoEm:hoje}],[{...ficha,dataPagamento:hoje}]]){
 const ano=abrirAno(leitura(1556,true,fichas));
 expect(ano.pendente).toBe(501);
 expect(ano.grupos.map(g=>g.nome)).not.toContain("Diárias");
 }
});
it("preserva meses sem composição, corta baixas posteriores de uma leitura antiga e separa o plano sem títulos",()=>{
 const [m]=leitura(1556,false);
 const vazio={...m,base:null,controle:null,oficial:false,api:null};
 const ano=abrirAno([m,vazio]);
 expect(ano.lidos).toBe(1);
 expect(ano.total).toBe(1556);
 expect(ano.grupos.flatMap(g=>g.baixas)).toHaveLength(2);
 expect(abrirAno([{...m,baixas:[]}]).diferenca).toBe(1556);
});
it("mantém saldos opostos de meses diferentes na memória anual",()=>{
 const [a]=leitura(1555,false);
 const [b]=leitura(1557,false);
 const ano=abrirAno([a,{...b,mes:"2027-03"}]);
 expect(ano.lidos).toBe(2);
 expect(ano.linhas.filter(l=>l.chave==="saldo").map(g=>g.centavos)).toEqual([1,-1]);
 expect(ano.total).toBe(3112);
 expect(ano.diferenca).toBe(0);
});

it("mostra a pista do plano de vencimentos sem dar baixa nem converter em verba confirmada",()=>{
 const [origem]=leitura(1556,true,[]);
 const [m]=leitura(1756,true,[],hoje);
 const plano={id:"exemplo",codigo:"2.1.14.1",nome:"Diárias de trabalho",competencia:mes,valor:5.01,folha:true,origem:"erp" as const};
 const ler=(ps:typeof plano[])=>abrirAno(comVerbasDasFichas([m],[],ps));
 const ano=ler([plano]);
 expect(ano.pendente).toBe(501);
 expect(ano.grupos.find(g=>g.revisar&&g.chave!=="saldo")?.nome).toBe("Sem ficha · Diárias no plano");
 expect(ano.grupos.flatMap(g=>g.baixas).find(l=>l.id==="b")?.situacao).toBe("Sem ficha");
 for(const ps of [[plano,plano],[{...plano,competencia:"2026-02"}],[{...plano,valor:5}],[{...plano,folha:false}],[{...plano,nome:"Conta renomeada"}]]){
 expect(ler(ps).grupos.map(g=>g.nome)).toContain("Sem ficha do RH");
 }
 expect(abrirAno(comVerbasDasFichas([origem],[],[plano])).grupos.map(g=>g.nome)).toContain("Sem ficha do RH");
});

const sete = {"2.1.14.1":501,"2.1.14.2":0,"2.1.14.3":0,"2.1.14.4":1055,"2.1.14.5":0,"2.1.14.6":0,"2.1.14.7":0};
it("preserva sete rubricas oficiais, o vínculo em revisão e as baixas após o corte uma única vez",()=>{
  const [m]=leitura(1556,true,[]);
  const ref={...m, controle:{...m.controle!,categorias:sete}};
  const ano=abrirAno([ref]);
  expect(ano.total).toBe(1756);
  expect(ano.grupos.filter(g=>g.chave.startsWith("2.1.14."))).toHaveLength(7);
  expect(ano.grupos.find(g=>g.chave==="2.1.14.1")).toMatchObject({centavos:501,revisar:true});
  expect(ano.grupos.find(g=>g.chave==="posterior")?.centavos).toBe(200);
  expect(ano.grupos.flatMap(g=>g.baixas)).toHaveLength(3);
  const t=contasCaixa([ref],"Adicionais");
  expect(t.linhas[0][2]).toContain("Em revisão");
  expect(t.linhas.map(l=>l[4]).filter(n=>n!==null)).toEqual([17.56]);
  expect(t.linhas.slice(1).reduce((s,l)=>s+Math.round(Number(l[5])*100),0)).toBe(1756);
});
it("inclui itens agrupados no plano sem inventar baixa e isola diferenças de sinais opostos",()=>{
 const [m]=leitura(1556,false);
 const c={...m,controle:{...m.controle!,categorias:{...sete,"2.1.14.2":14,"2.1.14.4":1041}}};
 const ano=abrirAno([c]);
 expect(ano.total).toBe(1556);
 expect(ano.grupos.find(g=>g.chave==="2.1.14.2")).toMatchObject({centavos:14,baixas:[],diferenca:14});
 expect(ano.grupos.find(g=>g.chave==="2.1.14.4")?.diferenca).toBe(-14);
 expect(abrirAno([{...c,controle:{...c.controle,categorias:{...sete,"2.1.14.4":1}}}]).comPlano).toBe(false);
});
