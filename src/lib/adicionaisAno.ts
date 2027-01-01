import { indiceFreelancers, verbaFreelancer, type VinculoFreelancer } from "./vinculosFreelancer";
import type { Pagamento } from "@/data/types";
import { competenciaPagto, ehManual, idMubiDe } from "./custos";
import { pagoNaFolha } from "./folhaDiariaCobertura";
import { adicionalDoPlano, planoDaDescricao } from "./tipoDoPlano";
import {
  adicionais,
  type MovimentoAdicional,
  tipoPorVerba,
  type Verba,
} from "../../supabase/functions/_shared/adicionais";
export { adicionais, type Verba };

import type { MovimentoPessoal, CaixaPagina } from "../../supabase/functions/_shared/caixaEmpresa";
import type { ControleCaixa } from "./caixaEmpresa";

export type CaixaMes = {
  controle?: ControleCaixa | null;
  mes: string;
  estado: string;
  rodada: string;
  caixa: boolean;
  dados: { freelancers?: Record<string, VinculoFreelancer>; empresas?: CaixaPagina["empresas"]; outras?: MovimentoPessoal[]; copias?: number; conflitos?: string[]; ate: string; em: string; linhas: MovimentoAdicional[] } | null;
};
type Linha = MovimentoAdicional & { prestador?: VinculoFreelancer; motivo: string; competencia: string | null; desligado?: boolean; detalhado?: boolean };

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
  todas: Linha[], filtro: { titulo?: string; mes?: string; verba?: Verba | ""; motivo?: MotivoPendente | ""; pendentes?: boolean },
) {
  const recorte = todas.filter(l => (!filtro.titulo || l.id === filtro.titulo) && (!filtro.mes || l.dia.startsWith(filtro.mes)) &&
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
    detalhados: linhas.filter(l => l.detalhado).length,
    valorDetalhado: linhas.reduce((n, l) => n + (l.detalhado ? l.centavos : 0), 0),
    quantidade: new Set(linhas.map((l) => l.id)).size,
    pendentes: new Set(linhas.filter((l) => l.motivo).map((l) => l.id)).size,
  };
}

function motivo(linha: MovimentoAdicional, fichas: Pagamento[], dividido: boolean) {
  if (dividido) return "Mais de uma baixa";
  if (fichas.length > 1) return "Título repetido no RH";
  const p = fichas[0];
  if (!p?.colaboradorId) return linha.verba === "outra" ? "Verificar subconta" : "Sem título na equipe";
  if (!p.statusErp || !pagoNaFolha(p) || !p.pagoEm) return "Sem baixa no RH";
  if (p.pagoEm !== linha.dia) return "Data de baixa diferente";
  if (
    !linha.vencimento || p.dataPagamento !== linha.vencimento ||
    p.competencia !== competenciaPagto(linha.vencimento)
  ) {
    return "Conferir vencimento";
  }
  if (Math.round(p.valor * 100) !== linha.centavos) return "Valor diferente";
  if (linha.verba === "outra") return "Verificar subconta";
  const conta = planoDaDescricao(p.descricao);
  if (p.tipo !== tipoPorVerba[linha.verba] || (conta && adicionalDoPlano(conta) !== linha.verba)) {
    return "Verba diferente";
  }
  return "";
}

// O ERP pode detalhar uma conta genérica já paga no RH. Só passamos por aqui
// depois das validações de unicidade, conflito, baixa, datas, competência e
// centavos. É uma correspondência de títulos, nunca uma prova de identidade.
function podeDetalhar(l: MovimentoAdicional, p: Pagamento | undefined) {
  return !!p && !!p.idMubi && String(p.idMubi) === l.id &&
    (!p.id.startsWith("mubi-") || p.id === "mubi-" + l.id) && !ehManual(p) && !p.tipoTravado &&
    p.statusErp === "PAGO" && p.tipo === tipoPorVerba.direto &&
    p.competencia >= "2026-01" && adicionalDoPlano(planoDaDescricao(p.descricao)) === "direto" &&
    l.verba !== "direto" && l.verba !== "outra" && Object.prototype.hasOwnProperty.call(tipoPorVerba, l.verba) &&
    /^2\.1\.(11|14)(?:\.\d+)*$/.test(l.codigo) && l.centavos > 0;
}

export function apurarAdicionais(
  ano: number,
  hoje: string,
  dados: CaixaMes[],
  pagamentos: Pagamento[],
  soDre: boolean,
  desligados: ReadonlySet<string> = new Set(),
) {
  const prestador = indiceFreelancers(dados);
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
    const e = caixa?.empresas;
    const empresaIncompleta = !!e && (e.ausente + e.numero + e.conflito > 0 || (!e.propria && !!e.outra));
    const lido = !futuro && !!caixa && !empresaIncompleta;
    const linhas: Linha[] = (!lido ? [] : caixa.linhas).filter(l => !soDre || l.dre).map(original => {
      const fichas = porTitulo.get(original.id) ?? [];
      const vinculo = prestador(fonte, original, fichas.length > 0);
      if (vinculo !== undefined) {
        return { ...original, verba: vinculo ? verbaFreelancer(original.codigo)! : original.verba,
          prestador: vinculo ?? undefined, motivo: vinculo ? "" : "Conferir vínculo",
          competencia: original.vencimento ? competenciaPagto(original.vencimento) : null };
      }
      // Uma subconta renomeada da consulta só ganha o tipo da baixa já
      // conferida pelo título, valor, competência, datas e nome do plano.
      const conhecida = original.verba === "outra" && fichas.length === 1 &&
        /^2\.1\.(11|14)\.\d+/.test(original.codigo) && adicionalDoPlano(planoDaDescricao(fichas[0].descricao));
      const candidata = conhecida && conhecida !== "outra" && conhecida !== "direto"
        ? { ...original, verba: conhecida } : null;
      const l = candidata && !caixa?.conflitos?.includes(original.id) &&
        !motivo(candidata, fichas, (vistos.get(original.id) ?? 0) > 1) ? candidata : original;
      const pendencia = caixa?.conflitos?.includes(l.id)
        ? "Conferir vínculo"
        : motivo(l, fichas, (vistos.get(l.id) ?? 0) > 1);
      const detalhado = pendencia === "Verba diferente" && fonte?.estado === "concluida" &&
        !!caixa && l.dia.startsWith(mes + "-") && l.dia <= caixa.ate && l.dia <= hoje && podeDetalhar(l, fichas[0]);
      return {
        ...l, detalhado,
        desligado: fichas.some(p => desligados.has(p.colaboradorId)),
        motivo: detalhado ? "" : pendencia,
        competencia: l.vencimento ? competenciaPagto(l.vencimento) : null,
      };
    });
    const atualizando = !!fonte && !["concluida", "falha"].includes(fonte.estado);
    const falhou = fonte?.estado === "falha";
    const parcial = mes === hoje.slice(0, 7);
    const rotulo = futuro
      ? "Mês futuro"
      : falhou
      ? (lido ? "Falha, última leitura" : "Falha na consulta")
      : atualizando
      ? (lido ? "Atualizando, leitura anterior" : "Atualizando")
      : empresaIncompleta
      ? "Empresa não confirmada"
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

// Cópias exclusivas do painel de leitura. A chave é o título, nunca o nome.
// A apuração recebe a lista inteira para rejeitar colisões entre fichas.
export function detalharParaConsulta(ano: number, hoje: string, dados: CaixaMes[] | null, pagamentos: Pagamento[]) {
  if (!dados?.length) return pagamentos;
  const tipos = new Map(apurarAdicionais(ano, hoje, dados, pagamentos, false).linhas
    .filter(l => l.detalhado).map(l => [l.id, tipoPorVerba[l.verba]]));
  if (!tipos.size) return pagamentos;
  return pagamentos.map(p => {
    const tipo = tipos.get(idMubiDe(p) ?? "");
    return tipo ? { ...p, tipo, detalhadoPeloMubi: true } : p;
  });
}
