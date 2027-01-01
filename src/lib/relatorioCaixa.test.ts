// Relatório, empresa e movimentos fictícios.
import { describe, expect, it } from "vitest";
import { prepararRelatorio } from "./relatorioCaixa";
import { caixaDaEmpresa } from "./caixaEmpresa";
import type { CaixaMes } from "./adicionaisAno";

const meses = "JAN FEV MAR ABR MAI JUN JUL AGO SET OUT NOV DEZ".split(" ");
const hoje = "2026-12-21";
const linha = (nome: string, n: number) => "• "+nome+"\n"+Array(12).fill(n+",00").join("\n")+"\n"+n*12+",00\n";
const texto = "PLANO DE CONTAS\n"+meses.map(m=>m+"\n2026").join("\n")+"\nTOTAL\nACUMULADO\n"+
  linha("2 . 1 - Despesas com pessoal",19)+linha("2 . 1 . 4 - Salários",11)+linha("2.1.5 - Adiantamentos",3)+
  linha("2.1.14 - Adicionais",4)+linha("2.1.14.1 - Diárias",4)+linha("2.1.15 - Lanches",1)+linha("2.14 - Outras",8);
const atuais: CaixaMes[]=meses.map((_,i)=>({
  mes:"2026-"+String(i+1).padStart(2,"0"),estado:"concluida",rodada:hoje,caixa:false,
  dados:{empresas:{propria:1,outra:0,numero:0,ausente:0,conflito:0},ate:hoje,em:hoje,outras:[],linhas:[]},
}));
const ler=(t:string)=>prepararRelatorio(t,hoje,hoje,2026,atuais);
describe("Comparativo anual da empresa",()=>{
  it("valida os dois eixos em centavos e ignora filhos e grupos externos",()=>{
    const r=ler(texto);
    expect(r.linhas).toHaveLength(12);
    expect(r.linhas[1]).toMatchObject({ate:"2026-02-28",pessoal:1900});
    expect(r.linhas[11]).toMatchObject({ate:hoje,contas:{"2.1.15":100}});
    expect(r.total).toBe(22800);
    expect(ler(texto.replace(/\n/g,"\t"))).toEqual(r);
  });
  it("recusa ano, data, soma, classificação e duplicata incorretos",()=>{
    for (const t of [texto.replace("FEV","MAR"),texto.replace("2026","2025"),texto.replace("19,00","19,01"),
      texto.replace(/11,00/g,"12,00").replace("132,00","144,00"),texto.replace("Salários","Materiais"),
      texto+linha("2.1.14 - Adicionais",4),texto.replace("11,00","-11,00")]) expect(()=>ler(t)).toThrow();
    expect(()=>prepararRelatorio(texto,"2026-12-22",hoje,2026,atuais)).toThrow();
    expect(()=>prepararRelatorio(texto,hoje,hoje,2026,atuais.slice(0,11))).toThrow();
  });
  it("preserva o plano e acrescenta só as novas baixas, sem duplicar o mês ou atribuir ficha",()=>{
    const dia="2026-12-22";
    const fonte=atuais[11];
    const base={...fonte,controle:{ate:hoje,pessoal:1900,salario:1100,adiantamento:300,adicionais:400,contas:ler(texto).linhas[11].contas}};
    const sal={id:"a",verba:"salario" as const,dia:hoje,codigo:"2.1.4",dre:true,vencimento:null,centavos:1100};
    const novo={...sal,id:"b",centavos:200,dia};
    const lido={...base,rodada:dia,dados:{...fonte.dados!,ate:dia,outras:[sal,novo]}};
    const conciliar=(x:CaixaMes)=>caixaDaEmpresa(2026,dia,dia,[x],[]).meses[11];
    expect(conciliar(lido)).toMatchObject({base:{pessoal:2100,salario:1300},api:{pessoal:1300},posterior:{pessoal:200},rh:0});
    expect(conciliar({...lido,estado:"falha"}).base?.pessoal).toBe(1900);
    expect(conciliar({...lido,dados:{...lido.dados,outras:[sal,novo,novo]}}).base?.pessoal).toBe(1900);
    expect(conciliar({...lido,dados:{...lido.dados,outras:[sal],ate:hoje}}).comparacao.find(l=>l.codigo==="2.1.15"))
      .toEqual({codigo:"2.1.15",plano:100,titulos:0});
  });
});

describe("Abertura dos adicionais por pagamento, dados fictícios",()=>{
 const filhos = ["Diárias de trabalho","Empreitas da equipe interna","Limpeza pela equipe",
  "Horas extras","Comissão interna","Bônus","Incentivo por viagem a serviço"];
 const comSete = texto.replace(linha("2.1.14.1 - Diárias",4),"")+
   filhos.map((nome,i)=>linha("2.1.14."+(i+1)+" - "+nome, i<4?1:0)).join("");
 it("guarda as sete categorias inclusive zeros sem duplicar o grupo 2.1",()=>{
   const r=ler(comSete);
   expect(r.total).toBe(ler(texto).total);
   for(const m of r.linhas) {
     expect(Object.keys(m.categorias!)).toHaveLength(7);
     expect(m.categorias?.["2.1.14.7"]).toBe(0);
     expect(m.contas["2.1.14.1"]).toBeUndefined();
     expect(Object.values(m.categorias!).reduce((s,n)=>s+n,0)).toBe(m.contas["2.1.14"]);
   }
 });
 it("impede duplicidade, mudança de significado e discrepância entre pai e filhas",()=>{
   for(const s of [comSete+linha("2.1.14.3 - Limpeza pela equipe",0),
     comSete.replace("Horas extras","Rescisões"),comSete.replace("2.1.14.2","2.1.14.9"),
     comSete.replace(linha("2.1.14.6 - Bônus",0),linha("2.1.14.6 - Bônus",1))])
     expect(()=>ler(s)).toThrow();
 });
 it("preserva meses antigos sem categorias e impede o apagamento em nova leitura",()=>{
   expect(ler(texto).linhas[0].categorias).toBeUndefined();
   const controle={...ler(comSete).linhas[0],salario:1100,adiantamento:300,adicionais:400};
   const jaGravado=[{...atuais[0],controle},...atuais.slice(1)];
   expect(()=>prepararRelatorio(texto,hoje,hoje,2026,jaGravado)).toThrow(/preservar/);
   expect(prepararRelatorio(comSete,hoje,hoje,2026,jaGravado).linhas[0].anterior).toEqual(controle);
 });
});
