import { indiceFreelancers } from "./vinculosFreelancer";
import type { Pagamento } from "@/data/types";
import { adicionais, type CaixaMes } from "./adicionaisAno";
import type { MovimentoPessoal } from "../../supabase/functions/_shared/caixaEmpresa";
import { ehManual, idMubiDe } from "./custos";
import { pagoNaFolha } from "./folhaDiariaCobertura";
import { semCopiasDeBaixas } from "./painelIndividual";

export type ControleCaixa = {
  categorias?: Record<string, number> | null;
  contas?: Record<string, number> | null;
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
  if (c.contas && (!Object.entries(c.contas).every(([k,v]) => /^2\.1\.[1-9]\d{0,2}$/.test(k) && Number.isSafeInteger(v) && v>=0) ||
    c.contas["2.1.4"]!==c.salario || c.contas["2.1.5"]!==c.adiantamento || c.contas["2.1.14"]!==c.adicionais ||
    Object.values(c.contas).reduce((a,b)=>a+b,0)!==c.pessoal)) return false;
  return dia(c.ate) && c.ate.startsWith(mes + "-") && c.ate <= hoje &&
    [c.pessoal, c.salario, c.adiantamento, c.adicionais].every(Number.isSafeInteger);
}
function confere(c: ControleCaixa, base: ControleCaixa) {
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
  const prestador = indiceFreelancers(dados);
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
      const fimMes = new Date(Date.UTC(ano, Number(mes.slice(-2)), 0)).toISOString().slice(0, 10);
      const apiAtual = !!api && fonte?.estado === "concluida" && fonte.rodada === esperada &&
        api.ate >= (fimMes < esperada ? fimMes : esperada);
      const noCorte = c && api && api.ate >= c.ate
        ? resumo(candidatas.filter(l => l.dia <= c.ate), c.ate) : null;
      // Relatório confirmado: agrupar só no nível imediatamente abaixo de 2.1.
      // Um título agrupador não substitui os itens de cartão do plano.
      const oficial = !!c?.contas;
      const porConta: Record<string,number> = {};
      if (c && noCorte) for (const l of candidatas) {
        if (interno(l) && l.dia<=c.ate) {
          const k = l.codigo.split(".").slice(0,3).join(".");
          porConta[k] = (porConta[k] ?? 0) + l.centavos;
        }
      }
      const comparacao = c?.contas ? [...new Set([...Object.keys(c.contas),...Object.keys(porConta)])]
        .sort((a,b)=>a.localeCompare(b,"pt-BR",{numeric:true})).map(codigo=>({
          codigo, plano:c.contas![codigo]??0, titulos:noCorte ? porConta[codigo]??0 : null,
        })).filter(l=>l.plano || l.titulos) : [];
      const divergente = !!(c && noCorte && (!confere(c, noCorte) || comparacao.some(l=>l.plano!==l.titulos)));
      const usarApi = !oficial && !!api && (!c || (api.ate >= c.ate && !divergente) || (apiAtual && api.ate > c.ate));
      // No mês aberto só entram as baixas posteriores ao relatório, uma vez.
      // Nunca recuar o corte, substituir o plano pela API parcial ou mascarar retificações.
      const posterior = c?.contas && apiAtual && api && api.ate>c.ate
        ? resumo(candidatas.filter(l=>l.dia>c.ate),api.ate) : null;
      const base = c && posterior ? { ate:posterior.ate, pessoal:c.pessoal+posterior.pessoal,
        salario:c.salario+posterior.salario, adiantamento:c.adiantamento+posterior.adiantamento,
        adicionais:c.adicionais+posterior.adicionais } : usarApi ? api : c;
      const linhas = api ? candidatas : [];
      const ate = base?.ate;
      const anterior = !!base && (oficial ? (!apiAtual || !!posterior || !noCorte) : (!usarApi || !apiAtual));
      const salAd = base ? base.salario + base.adiantamento : null;
      const rh = datados.filter(p => p.pagoEm!.startsWith(mes + "-") && ate && p.pagoEm! <= ate &&
        ["Salário","Adiantamento"].includes(p.tipo)).reduce((n,p) => n + Math.round(p.valor * 100),0);
      // Cruzamento conservador. Uma baixa sem título idêntico continua no
      // total da empresa. Não cria direito a um lançamento na ficha.
      const baixas = linhas.map(l => {
        const ficha = porTitulo.get(l.id);
        if (!interno(l)) return { ...l, situacao: "Fora de pessoal" };
        const vinculo = prestador(fonte, l, !!ficha?.length);
        if (vinculo !== undefined) return { ...l, situacao: vinculo ? "Conferida" : "A conferir" };
        if (!ficha?.some(p => p.colaboradorId)) return { ...l, situacao: "Sem ficha" };
        const p = ficha[0];
        const exata = ficha.length === 1 && !d?.conflitos?.includes(l.id) && !ehManual(p) && !!p.statusErp && pagoNaFolha(p) &&
          p.pagoEm === l.dia && Math.round(p.valor * 100) === l.centavos;
        return { ...l, situacao: exata ? "Conferida" : "A conferir" };
      });
      const cruzado = baixas.reduce((n, l) => n + (l.situacao === "Conferida" ? l.centavos : 0), 0);
      const semFicha = baixas.filter(l => l.situacao === "Sem ficha");
      const conferir = baixas.filter(l => l.situacao === "A conferir");
      return { mes, base, oficial, comparacao, posterior, controle: c, api, apiAtual, noCorte, usarApi, divergente, anterior, salAd, rh, linhas, cruzado,
        baixas, semFicha: semFicha.length, valorSemFicha: somar(semFicha, interno),
        conferir: conferir.length, valorConferir: somar(conferir, interno),
        copias: d?.copias ?? 0, semEmpresa: semEmpresa(d), externos: somar(linhas, l => !interno(l)) };
    });
  const lidos = meses.filter(m => m.base);
  const soma = (f: (m: typeof meses[number]) => number) =>
    lidos.length ? lidos.reduce((n, m) => n + f(m), 0) : null;
  return { meses, lidos: lidos.length, total: soma(m => m.base!.pessoal),
    salAd: soma(m => m.salAd!), adicionais: soma(m => m.base!.adicionais), rh: soma(m => m.rh),
    pendentes: meses.filter(m => m.anterior || m.divergente || !m.base).length };
}
