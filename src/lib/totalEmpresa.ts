import type { caixaDaEmpresa } from "./caixaEmpresa";

export type AnoCaixa = ReturnType<typeof caixaDaEmpresa>;
export type MesCaixa = AnoCaixa["meses"][number];

// Cada coluna usa o mesmo período. Nunca completar o plano com fichas ou com
// baixas que já estavam dentro do corte. Valores em centavos até a exibição.
export function resumoEmpresa(m: MesCaixa) {
  const total = m.oficial ? m.base : m.api ?? m.base;
  const diferenca = m.controle && m.noCorte ? m.controle.pessoal - m.noCorte.pessoal : null;
  const semFicha = m.baixas.filter(l => l.situacao === "Sem ficha" || l.situacao === "A conferir");
  const contas = [...m.comparacao].sort((a,b) =>
    Math.abs(b.plano - (b.titulos ?? b.plano)) - Math.abs(a.plano - (a.titulos ?? a.plano)));
  return { total, diferenca, semFicha, contas };
}

export function acumuladoEmpresa(meses: MesCaixa[]) {
  const totais = meses.map(m => resumoEmpresa(m).total);
  const valores = totais.filter(t => t !== null && t !== undefined);
  return { lidos: valores.length, soma: valores.length ? valores.reduce((s,t)=>s+t.pessoal,0) : null };
}

export const tiposGasto = [
  { nome: "Salários e adiantamentos", cor: "#225eac", contas: [4,5] },
  { nome: "Adicionais", cor: "#7045ad", contas: [14] },
  { nome: "Comissão comercial", cor: "#a33a70", contas: [23] },
  { nome: "Encargos", cor: "#ad5319", contas: [3,12,13] },
  { nome: "Férias, 13º e rescisões", cor: "#197467", contas: [6,7,9] },
  { nome: "Benefícios e uniformes", cor: "#147289", contas: [1,8,11,15,17,20,24,25] },
  { nome: "Saúde e segurança", cor: "#9c3438", contas: [2] },
  { nome: "Demais despesas", cor: "#536176", contas: [] },
];

export const contaPrincipal = (codigo: string) => codigo.split(".").slice(0,3).join(".");
export function naturezaConta(codigo: string) {
  const n=Number(codigo.split(".")[2]);
  if ([3,12,13].includes(n)) return "Encargos";
  if ([2,11,15,16,18,19,22].includes(n)) return "Possíveis coletivas";
  if ([4,5,6,7,8,9,10,14,21,23,24,25].includes(n)) return "Possíveis individuais";
  return "Outras contas";
}

// Usar o mesmo recorte do indicador. Na composição mista, só entram
// as baixas após o último dia do plano. A lista de títulos é uma evidência
// separada, pois notas mistas, juros e faturas podem ter outro tratamento.
export function composicaoEmpresa(m: MesCaixa) {
  const { total }=resumoEmpresa(m);
  if (!total) return [];
  const plano=m.oficial && m.controle?.contas;
  const valores: Record<string,number> = plano ? {...plano} : {};
  if (!plano && !m.api) return [];
  for(const l of m.baixas){
    if(l.verba==="externo" || (plano && (!m.posterior || l.dia<=m.controle!.ate))) continue;
    const codigo=contaPrincipal(l.codigo);
    valores[codigo]=(valores[codigo]??0)+l.centavos;
  }
  if (Object.values(valores).reduce((s,v)=>s+v,0)!==total.pessoal) return [];
  return tiposGasto.map((tipo,i)=>{
    const contas=Object.entries(valores).filter(([codigo,valor])=>{
      const n=Number(codigo.split(".")[2]);
      return valor!==0 && (tipo.contas.includes(n) || (!tipo.contas.length && !tiposGasto.some(t=>t.contas.includes(n))));
    }).sort(([a],[b])=>a.localeCompare(b,"pt-BR",{numeric:true}));
    return {...tipo,i,contas,valor:contas.reduce((s,[,v])=>s+v,0)};
  }).filter(t=>t.contas.length);
}
