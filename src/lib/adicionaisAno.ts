import type { Pagamento } from "@/data/types";
import { competenciaPagto, idMubiDe } from "./custos";
import { pagoNaFolha } from "./folhaDiariaCobertura";
import { planoDaDescricao } from "./tipoDoPlano";
import {
  adicionais,
  grupoAdicional,
  type MovimentoAdicional,
  tipoPorVerba,
  type Verba,
} from "../../supabase/functions/_shared/adicionais";
export { adicionais, type Verba };

export type CaixaMes = {
  mes: string;
  estado: string;
  rodada: string;
  caixa: boolean;
  dados: { conflitos?: string[]; ate: string; em: string; linhas: MovimentoAdicional[] } | null;
};
type Linha = MovimentoAdicional & { motivo: string; competencia: string | null; desligado?: boolean };

export const motivosPendentes = {
  semTitulo: "Sem título no RH",
  verba: "Verba diferente",
  vinculo: "Conferir vínculo/desligados",
  semBaixa: "Sem baixa no RH",
  outros: "Outros motivos",
} as const;
export type MotivoPendente = keyof typeof motivosPendentes;

// Um grupo por título para não somar duas vezes. Conservar a divergência
// específica na linha. Uma baixa histórica correta de desligado segue conferida.
export function grupoPendencia(l: Linha): MotivoPendente | null {
  if (!l.motivo) return null;
  if (l.desligado || l.motivo === "Conferir vínculo") return "vinculo";
  switch (l.motivo) {
    case "Sem título na equipe": return "semTitulo";
    case "Verba diferente": return "verba";
    case "Sem baixa no RH": return "semBaixa";
    default: return "outros";
  }
}

export function filtrarAdicionais(
  todas: Linha[], filtro: { mes?: string; verba?: Verba | ""; motivo?: MotivoPendente | ""; pendentes?: boolean },
) {
  const recorte = todas.filter(l => (!filtro.mes || l.dia.startsWith(filtro.mes)) &&
    (!filtro.verba || l.verba === filtro.verba));
  const porMotivo = (Object.keys(motivosPendentes) as MotivoPendente[]).map(chave => ({
    chave, rotulo: motivosPendentes[chave],
    ...somarAdicionais(recorte.filter(l => grupoPendencia(l) === chave)),
  }));
  const linhas = recorte.filter(l => filtro.motivo ? grupoPendencia(l) === filtro.motivo : !filtro.pendentes || !!l.motivo)
    .sort((a, b) => b.dia.localeCompare(a.dia) || a.id.localeCompare(b.id));
  return { linhas, porMotivo, total: somarAdicionais(linhas) };
}


export function somarAdicionais(linhas: Linha[]) {
  const mubi = linhas.reduce((s, x) => s + x.centavos, 0);
  const conferido = linhas.reduce((s, x) => s + (x.motivo ? 0 : x.centavos), 0);
  return {
    mubi,
    conferido,
    revisar: mubi - conferido,
    quantidade: new Set(linhas.map((l) => l.id)).size,
    pendentes: new Set(linhas.filter((l) => l.motivo).map((l) => l.id)).size,
  };
}

function motivo(linha: MovimentoAdicional, fichas: Pagamento[], dividido: boolean) {
  if (linha.verba === "outra") return "Verificar subconta";
  if (dividido) return "Mais de uma baixa";
  if (fichas.length > 1) return "Título repetido no RH";
  const p = fichas[0];
  if (!p?.colaboradorId) return "Sem título na equipe";
  if (!p.statusErp || !pagoNaFolha(p) || !p.pagoEm) return "Sem baixa no RH";
  if (p.pagoEm !== linha.dia) return "Data de baixa diferente";
  if (
    !linha.vencimento || p.dataPagamento !== linha.vencimento ||
    p.competencia !== competenciaPagto(linha.vencimento)
  ) {
    return "Conferir vencimento";
  }
  if (Math.round(p.valor * 100) !== linha.centavos) return "Valor diferente";
  const conta = planoDaDescricao(p.descricao);
  if (p.tipo !== tipoPorVerba[linha.verba] || (conta && grupoAdicional(conta) !== linha.verba)) {
    return "Verba diferente";
  }
  return "";
}

export function apurarAdicionais(
  ano: number,
  hoje: string,
  dados: CaixaMes[],
  pagamentos: Pagamento[],
  soDre: boolean,
  desligados: ReadonlySet<string> = new Set(),
) {
  const porTitulo = new Map<string, Pagamento[]>(), vistos = new Map<string, number>();
  for (const p of pagamentos) {
    const id = idMubiDe(p);
    if (id) porTitulo.set(id, [...(porTitulo.get(id) ?? []), p]);
  }
  for (const mes of dados) for (const l of mes.dados?.linhas ?? []) vistos.set(l.id, (vistos.get(l.id) ?? 0) + 1);
  const meses = Array.from({ length: 12 }, (_, i) => {
    const mes = ano + "-" + String(i + 1).padStart(2, "0");
    const fonte = dados.find((x) => x.mes === mes), caixa = fonte?.dados;
    const futuro = mes > hoje.slice(0, 7);
    const lido = !futuro && !!caixa;
    const linhas: Linha[] = (!lido ? [] : caixa.linhas).filter((l) => !soDre || l.dre).map((l) => ({
      ...l,
      desligado: porTitulo.get(l.id)?.some(p => desligados.has(p.colaboradorId)),
      motivo: caixa?.conflitos?.includes(l.id)
        ? "Conferir vínculo"
        : motivo(l, porTitulo.get(l.id) ?? [], (vistos.get(l.id) ?? 0) > 1),
      competencia: l.vencimento ? competenciaPagto(l.vencimento) : null,
    }));
    const atualizando = !!fonte && !["concluida", "falha"].includes(fonte.estado);
    const falhou = fonte?.estado === "falha";
    const parcial = mes === hoje.slice(0, 7);
    const rotulo = futuro
      ? "Mês futuro"
      : falhou
      ? (lido ? "Falha, última leitura" : "Falha na consulta")
      : atualizando
      ? (lido ? "Atualizando, leitura anterior" : "Atualizando")
      : !caixa
      ? "Sem leitura"
      : parcial
      ? "Até " + caixa.ate.slice(8) + "/" + caixa.ate.slice(5, 7)
      : "Consultado";
    return { mes, linhas, futuro, lido, rotulo, em: caixa?.em, falhou, atualizando, ...somarAdicionais(linhas) };
  });
  const linhas = meses.flatMap((m) => m.linhas);
  const porVerba = (Object.keys(adicionais) as Verba[]).map((verba) => ({
    verba,
    ...somarAdicionais(linhas.filter((l) => l.verba === verba)),
  }));
  return {
    meses,
    linhas,
    porVerba,
    lidos: meses.filter((m) => m.lido).length,
    previstos: meses.filter((m) => !m.futuro).length,
    ...somarAdicionais(linhas),
  };
}
