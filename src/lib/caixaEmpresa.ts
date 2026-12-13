import type { Pagamento } from "@/data/types";
import { adicionais, type CaixaMes } from "./adicionaisAno";
import type { MovimentoPessoal } from "../../supabase/functions/_shared/caixaEmpresa";
import { ehManual, idMubiDe } from "./custos";
import { pagoNaFolha } from "./folhaDiariaCobertura";
import { semCopiasDeBaixas } from "./painelIndividual";

export type ControleCaixa = {
  ate: string; pessoal: number; salario: number; adiantamento: number; adicionais: number;
};
const dia = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d))
  && new Date(d).toISOString().slice(0, 10) === d;
const somar = (linhas: MovimentoPessoal[], filtro: (l: MovimentoPessoal) => boolean) =>
  linhas.reduce((n, l) => n + (filtro(l) ? l.centavos : 0), 0);
const adicional = (l: MovimentoPessoal) => Object.prototype.hasOwnProperty.call(adicionais, l.verba);
const interno = (l: MovimentoPessoal) => l.verba !== "externo";
function resumo(linhas: MovimentoPessoal[], ate: string): ControleCaixa {
  return { ate, pessoal: somar(linhas, interno), salario: somar(linhas, l => l.verba === "salario"),
    adiantamento: somar(linhas, l => l.verba === "adiantamento"), adicionais: somar(linhas, adicional) };
}
function controleValido(c: ControleCaixa, mes: string, hoje: string) {
  return dia(c.ate) && c.ate.startsWith(mes + "-") && c.ate <= hoje &&
    [c.pessoal, c.salario, c.adiantamento, c.adicionais].every(Number.isSafeInteger);
}
function confere(c: ControleCaixa, linhas: MovimentoPessoal[]) {
  const base = resumo(linhas.filter(l => l.dia <= c.ate), c.ate);
  return c.pessoal === base.pessoal && c.salario === base.salario && c.adiantamento === base.adiantamento &&
    c.adicionais === base.adicionais;
}

export function semEmpresa(d: CaixaMes["dados"] | undefined) {
  const e = d?.empresas;
  return e ? e.ausente + e.numero + e.conflito : 0;
}

// O controle do plano e a consulta de títulos medem o mesmo caixa. Selecionar
// uma única fonte por mês. Nunca acrescentar à soma a folha por competência.
export function caixaDaEmpresa(ano: number, hoje: string, esperada: string, dados: CaixaMes[], pagamentos: Pagamento[]) {
  const porTitulo = new Map<string, Pagamento[]>();
  for (const p of pagamentos) {
    const id = idMubiDe(p);
    if (id) porTitulo.set(id, [...(porTitulo.get(id) ?? []), p]);
  }
  const datados = semCopiasDeBaixas(pagamentos, hoje).filter(p =>
    !!p.colaboradorId && !!p.pagoEm && !!p.statusErp && pagoNaFolha(p) && dia(p.pagoEm) && p.pagoEm <= hoje);
  const meses = Array.from({ length: 12 }, (_, i) => ano + "-" + String(i + 1).padStart(2, "0"))
    .filter(mes => mes <= hoje.slice(0, 7)).map(mes => {
      const fonte = dados.find(d => d.mes === mes);
      const d = fonte?.dados;
      const c = fonte?.controle && controleValido(fonte.controle, mes, hoje) ? fonte.controle : null;
      const candidatas: MovimentoPessoal[] = d?.empresas && Array.isArray(d.outras) ? [...d.linhas, ...d.outras] : [];
      const chaves = new Set<string>();
      const validas = candidatas.every(l => {
        const chave = l.id + ":" + l.dia;
        if (!l?.id || !dia(l.dia) || !l.dia.startsWith(mes + "-") || l.dia > d!.ate ||
          !Number.isSafeInteger(l.centavos) || chaves.has(chave)) return false;
        chaves.add(chave);
        return true;
      });
      const api = d?.empresas && Array.isArray(d.outras) && validas && !semEmpresa(d) &&
        d.empresas.propria > 0 && candidatas.some(interno) && controleValido(resumo(candidatas,d.ate), mes, hoje)
        ? resumo(candidatas, d.ate) : null;
      const divergente = !!(c && api && api.ate >= c.ate && !confere(c, candidatas));
      const usarApi = !!api && (!c || (api.ate >= c.ate && !divergente));
      const base = usarApi ? api : c;
      const linhas = usarApi ? candidatas : [];
      const ate = base?.ate;
      const fimMes = new Date(Date.UTC(ano, Number(mes.slice(-2)), 0)).toISOString().slice(0, 10);
      const anterior = !!base && (!usarApi || fonte?.estado !== "concluida" || fonte.rodada !== esperada ||
        ate! < (fimMes < esperada ? fimMes : esperada));
      const salAd = base ? base.salario + base.adiantamento : null;
      const rh = datados.filter(p => p.pagoEm!.startsWith(mes + "-") && ate && p.pagoEm! <= ate &&
        ["Salário","Adiantamento"].includes(p.tipo)).reduce((n,p) => n + Math.round(p.valor * 100),0);
      // Cruzamento conservador. Uma baixa sem título idêntico continua no
      // total da empresa. Não cria direito a um lançamento na ficha.
      const cruzado = somar(linhas, l => {
        const ficha = porTitulo.get(l.id);
        if (!interno(l) || ficha?.length !== 1 || d?.conflitos?.includes(l.id)) return false;
        const p = ficha[0];
        return !!p.colaboradorId && !ehManual(p) && !!p.statusErp && pagoNaFolha(p) &&
          p.pagoEm === l.dia && Math.round(p.valor * 100) === l.centavos;
      });
      return { mes, base, api, usarApi, divergente, anterior, salAd, rh, linhas, cruzado,
        copias: d?.copias ?? 0, semEmpresa: semEmpresa(d), externos: somar(linhas, l => !interno(l)) };
    });
  const lidos = meses.filter(m => m.base);
  const soma = (f: (m: typeof meses[number]) => number) =>
    lidos.length ? lidos.reduce((n, m) => n + f(m), 0) : null;
  return { meses, lidos: lidos.length, total: soma(m => m.base!.pessoal),
    salAd: soma(m => m.salAd!), adicionais: soma(m => m.base!.adicionais), rh: soma(m => m.rh),
    pendentes: meses.filter(m => m.anterior || !m.base).length };
}
