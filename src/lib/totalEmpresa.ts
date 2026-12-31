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
