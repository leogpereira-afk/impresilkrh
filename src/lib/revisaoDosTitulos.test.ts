import { expect, it } from "vitest";
import type { Colaborador, Pagamento } from "@/data/types";
import type { AnoCaixa } from "./totalEmpresa";
import type { LinhaMubi } from "./mubiPagamentos";
import { lerDecisoes, revisarTitulos } from "./revisaoDosTitulos";
import { patchDeAplicacao, retratoAntesDeAplicar } from "./previaFolha";

// Dados fictícios. Sem vínculo por nome ou escrita de teste em produção.
const ficha = { id: "a", nome: "Pessoa de Teste", idPessoa: "1".padStart(6, "0"), empresa: "Impresilk", dataAdmissao: "2024-01-01" } as Colaborador;
const dia = "2026-03-09", venc = "2026-02-28", mes = "2026-02";
const linha = { idMubi: "23", nome: "", valor: 13.42, dataVencimento: venc, dataPagamento: dia, status: "PAGO",
  descricao: "Adiantamento", planoContas: "2.1.5-Adiantamentos", tipo: "Adiantamento", cpfCnpj: null, ehColaborador: false } as LinhaMubi;
const p = { id: "pg_up_x", colaboradorId: "a", competencia: mes, dataPagamento: venc, valor: 13.42, tipo: linha.tipo } as Pagamento;
const entrada = (acao: string, l = linha, comp = mes, data = venc) =>
  [l.idMubi, ficha.idPessoa, "13,42", dia, l.planoContas.split("-")[0], "ref-teste", acao, comp, data, ficha.nome].join(" ");
function caixa(l = linha) {
  return { meses: [{ mes: dia.slice(0,7), apiAtual: true, baixas: [{ dia, centavos: 1342, id: l.idMubi, verba: "pessoal",
    codigo: l.planoContas.split("-")[0], vencimento: l.dataVencimento }] }] } as unknown as AnoCaixa;
}
function simular(acao: string, reg: Pagamento[], l = linha, competencia = mes, pessoa = ficha) {
  const itens = lerDecisoes(entrada(acao, l, competencia, reg[0]?.dataPagamento ?? l.dataVencimento), caixa(l));
  return revisarTitulos(itens, [l], [pessoa], reg, {});
}
it("adota sem duplicar ou perder a linha anterior e rejeita a repetição", () => {
  const d = simular("adotar", [p]);
  expect(d.novos).toEqual([]);
  const depois = { ...p, ...patchDeAplicacao(d.alterados[0].novo, p) };
  expect(depois).toMatchObject({ ...p, idMubi: "23", pagoEm: dia, statusErp: "PAGO" });
  expect(retratoAntesDeAplicar(d, new Set(), dia, "teste", [p]).tocados).toHaveLength(1);
  expect(() => simular("adotar", [depois])).toThrow();
  expect(() => simular("adotar", [p, {...p,id:"b"}])).toThrow();
  expect(() => simular("adotar", [{...p,valor:13.43}])).toThrow();
});
it("substitui apenas o identificador informado, sem criar outra linha ou apagar a antiga", () => {
  const antes = { ...p, id:"mubi-7", idMubi:"7", tipo:"Salário", statusErp:"PAGO", pagoEm:venc };
  const l = {...linha, tipo:"Salário", planoContas:"2.1.4-Salários", nome:ficha.nome, ehColaborador:true };
  const d = simular("trocar-7@"+venc,[antes],l);
  expect(d.novos).toHaveLength(0);
  expect(d.alterados[0].novo).toMatchObject({...antes,idMubi:"23",pagoEm:dia});
  expect(() => simular("trocar-7@sem",[antes],l)).toThrow();
  expect(() => simular("trocar-7@"+venc,[antes,{...p,id:"mubi-23"}],l)).toThrow();
});
it("preserva o vencimento do RH quando a decisão é registrar só a baixa", () => {
  const l = {...linha, tipo:"Bônus", planoContas:"2.1.14.6-Bônus", dataVencimento:dia,nome:ficha.nome,ehColaborador:true};
  const antes = {...p,id:"mubi-23",idMubi:"23",tipo:l.tipo,statusErp:"PENDENTE"};
  const d = simular("baixa",[antes],l);
  expect(d.alterados[0].novo).toEqual({...antes,pagoEm:dia,statusErp:"PAGO"});
  expect(() => simular("baixa",[d.alterados[0].novo],l)).toThrow();
});
it("aceita o mês de admissão explicitamente indicado para o salário, sem retroagir admissão", () => {
  const l = { ...linha,tipo:"Salário",planoContas:"2.1.4-Salários",dataVencimento:dia };
  const f = {...ficha,dataAdmissao:"2026-03-01"};
  expect(simular("salario",[],l,"2026-03",f).novos[0].competencia).toBe("2026-03");
  expect(() => simular("salario",[],l,mes,f)).toThrow();
});
it.each([
  ["produtividade","2.1.14.7-Incentivo por viagem","Incentivo de Viagens","Incentivo de Produtividade"],
  ["alimentacao","2.1.15.2-Refeições externas","Confraternização","Alimentação"],
  ["bonus","2.1.14.6-Bônus","Bônus","Bônus"]
])("confere a conta e trava reclassificações de %s", (acao,planoContas,tipo,destino) => {
  const l = { ...linha,planoContas,tipo };
  const d = simular(acao,[],l);
  expect(d.novos[0]).toMatchObject({idMubi:"23",colaboradorId:"a",tipo:destino,competencia:mes,pagoEm:dia});
  if (tipo!==destino) expect(d.novos[0].tipoTravado).toBe(true);
  expect(() => simular(acao,d.novos,l)).toThrow();
  expect(() => simular(acao,[],linha)).toThrow();
  expect(() => simular(acao,[{...p,valor:13.43}],l)).toThrow();
});
it("bloqueia caixa desatualizado, duplicidade, divergência e vínculos conflitantes", () => {
  const s=entrada("adotar"), c=caixa();
  expect(() => lerDecisoes(s+"\n"+s,c)).toThrow();
  expect(() => lerDecisoes(s.replace("13,42","13,41"),c)).toThrow();
  const itens=lerDecisoes(s,c);
  c.meses[0].apiAtual=false;
  expect(() => lerDecisoes(s,c)).toThrow();
  for(const linhas of [[], [linha,linha], [{...linha,status:"ABERTO"}], [{...linha,descricao:"DARF"}], [{...linha,nome:"Outro nome"}]]) {
    expect(() => revisarTitulos(itens,linhas,[ficha],[p],{})).toThrow();
  }
  expect(() => revisarTitulos(itens,[linha],[ficha],[p],{titulosForaRh:["23"]})).toThrow();
  expect(() => revisarTitulos(itens,[linha],[ficha],[p],{vinculosMubiTitulo:{"23":"b"}})).toThrow();
});
it("rejeita outro título que usa a mesma saída e troca de título ainda ativo", () => {
  const c=caixa(), s=entrada("adotar");
  c.meses[0].baixas.push({...c.meses[0].baixas[0],id:"44"});
  expect(()=>lerDecisoes(s+"\n"+s.replace(/^23 /,"44 "),c)).toThrow();
  const l={...linha,tipo:"Salário",planoContas:"2.1.4-Salários"};
  expect(()=>lerDecisoes(entrada("trocar-44@sem",l),{...c,meses:[{...c.meses[0],baixas:c.meses[0].baixas.map(x=>({...x,codigo:"2.1.4"}))}]})).toThrow();
});
it("protege pagamentos manuais, edições travadas e pessoas fora da empresa", () => {
  for(const anterior of [{...p,manual:true},{...p,tipoTravado:true},{...p,pagoEm:dia}])
    expect(()=>simular("adotar",[anterior])).toThrow();
  expect(()=>simular("adotar",[p],linha,mes,{...ficha,empresa:undefined})).toThrow();
});
