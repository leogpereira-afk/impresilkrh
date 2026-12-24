import type { Colaborador, Pagamento } from "@/data/types";
import { contratoDaFicha } from "./contratoFolha";
import { TIPOS_BASE_ENCARGOS } from "./encargos";
import { pagoNaFolha } from "./folhaDiariaCobertura";
import type { CaixaMes } from "./adicionaisAno";
import { detalharParaConsulta } from "./adicionaisAno";
import { idMubiDe } from "./custos";
import { dataValida, grupoDoItem, mesValido, type Base } from "./painelIndividual";
import { porPessoaNoMes } from "./provisaoEquipe";
import { quadroDoMes } from "./quadroNoMes";
import { ehSocio } from "./societario";

export type FiltrosGestao = {
  area: string;
  setor: string;
  cargo: string;
  contrato: string;
  pessoa: string;
  tipo: string;
  situacao: string;
};

export const semFiltros: FiltrosGestao = {
  area: "", setor: "", cargo: "", contrato: "", pessoa: "", tipo: "", situacao: "",
};

export type FonteGestao = {
  colaboradores: Colaborador[];
  /** As mesmas baixas deduplicadas e os mesmos vínculos de reserva da visão geral. */
  pagamentos: (Pagamento & { reservaClt: boolean })[];
  /** Exclusivo para calcular o quadro histórico usado pelo rateio do RH. */
  todos: Pagamento[];
  nomeArea: (id: string) => string;
  nomeCargo: (c: Colaborador) => string;
  nomeStatus: (id: string) => string;
  rateio?: (comp: string, n: number) => number | null;
  contasGerais?: (comp: string) => ContaGeral[];
  baseData?: Base;
  dadosCaixa?: CaixaMes[];
  parcial: (comp: string) => boolean;
};

export type ContaGeral = { codigo: string; nome: string; valor: number };
type Rubrica = "decimo" | "salarios" | "adiantamentos" | "adicionais" | "beneficios" | "encargos" | "outros";
type Medida = Rubrica | "realizado" | "pago" | "estimado" | "provisoes" | "rateio";
export type ResumoGestao = Record<Medida, number | null> & {
  quadro: number;
  pagos: number;
  faltas: number;
  fora: number;
  pendentesClt: number;
};

export type LinhaGestao = ResumoGestao & {
  pessoa: Colaborador;
  area: string;
  setor: string;
  cargo: string;
  contrato: string;
  lancamentos: Pagamento[];
};
export type GrupoGestao = ResumoGestao & { nome: string; linhas: LinhaGestao[] };
export type MesGestao = GrupoGestao & {
  comp: string;
  parcial: boolean;
  setores: GrupoGestao[];
  areas: GrupoGestao[];
  divisor: number;
  gerais: ContaGeral[];
  pendentesRateio: number;
  coletivo: number | null;
};

function valoresVazios(): ResumoGestao {
  return {
    decimo: null, realizado: null, pago: null, estimado: null, provisoes: null, rateio: null,
    salarios: null, adiantamentos: null, adicionais: null, beneficios: null, encargos: null, outros: null,
    quadro: 0, pagos: 0, faltas: 0, fora: 0, pendentesClt: 0,
  };
}

export function ehDecimo(tipo: string) {
  const nome = tipo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return /^(?:13[º°oª]?|decimo terceiro)(?:$|[ .\-/])/.test(nome) && !/provis|reserva|fgts|inss/.test(nome);
}

function rubrica(tipo: string): Rubrica {
  if (ehDecimo(tipo)) return "decimo";
  if (/^honorários?\b/i.test(tipo)) return "adicionais";
  switch (grupoDoItem(tipo)) {
    case "salario": return tipo === TIPOS_BASE_ENCARGOS[1] ? "adiantamentos" : "salarios";
    case "adicionais": return "adicionais";
    case "beneficios": return "beneficios";
    case "impostos": return "encargos";
    default: return "outros";
  }
}

const medidas: Medida[] = [
  "pago", "decimo", "realizado", "estimado", "provisoes", "rateio", "salarios", "adiantamentos",
  "adicionais", "beneficios", "encargos", "outros",
];

// Uma rubrica só tem zero se existir lançamento. Provisões mantêm a precisão original.
export const semBase = (g: ResumoGestao) => g.pendentesClt > 0 && g.provisoes === 0;

export function grupo(nome: string, linhas: LinhaGestao[]): GrupoGestao {
  const total = valoresVazios();
  for (const linha of linhas) {
    for (const chave of medidas) {
      const valor = linha[chave];
      if (valor != null) total[chave] = (total[chave] ?? 0) + valor;
    }
    total.quadro += linha.quadro;
    total.pagos += linha.pagos;
    total.faltas += linha.faltas;
    total.fora += linha.fora;
    total.pendentesClt += linha.pendentesClt;
  }
  for (const k of ["realizado", "rateio", "pago", "decimo", "adicionais", "encargos"] as const)
    if (total[k] != null) total[k] = Math.round(total[k] * 100) / 100;
  return { nome, linhas, ...total };
}

function agrupar(linhas: LinhaGestao[], chave: "area" | "setor") {
  const porNome = new Map<string, LinhaGestao[]>();
  for (const linha of linhas) {
    const nome = linha[chave];
    if (!porNome.has(nome)) porNome.set(nome, []);
    porNome.get(nome)!.push(linha);
  }
  return [...porNome].map(([nome, lista]) => grupo(nome, lista)).sort((a, b) =>
    (b.pago ?? -Infinity) - (a.pago ?? -Infinity) || a.nome.localeCompare(b.nome, "pt-BR"));
}

function rotulo(nome: string | undefined, ausente: string) {
  const texto = nome?.trim();
  return !texto || /^[-–—]$/.test(texto) ? ausente : texto;
}

/** A consulta de caixa pode discriminar uma baixa do RH, nunca criar outra. */
export function fonteDoPeriodo(origem: FonteGestao, baseData: Base, hoje: string, ano: number,
  dados: CaixaMes[], historico: Pagamento[]): FonteGestao {
  const detalhes = new Map(detalharParaConsulta(ano, hoje, dados, historico).map(p => [p.id, p]));
  const pagamentos = origem.pagamentos.filter(p => p.pagoEm ?
    dataValida(p.pagoEm) && p.pagoEm <= hoje : baseData === "competencia").map(p => {
    const d = detalhes.get(p.id);
    return d && d.colaboradorId === p.colaboradorId && d.tipo !== p.tipo && idMubiDe(d) === idMubiDe(p)
      ? { ...p, tipo: d.tipo } : p;
  });
  return { ...origem, baseData, dadosCaixa: dados, pagamentos,
    parcial: mes => origem.parcial(mes) || (!!origem.contasGerais && !dados.some(d=>d.mes===mes && d.estado==="concluida" && d.dados)) || (baseData === "baixa" &&
      (mes >= hoje.slice(0,7) || origem.pagamentos.some(p => p.competencia === mes && pagoNaFolha(p) && !p.pagoEm))),
  };
}

// O plano classifica, mas pode conter contas ainda abertas. Para o realizado,
// exigir baixas da empresa no mês civil que fechem o valor da própria conta.
// Um título pessoal, repetido ou em conflito nunca vira despesa geral.
function geraisPagas(fonte: FonteGestao, comp: string, contas: ContaGeral[]) {
  const consulta = fonte.dadosCaixa?.find(m => m.mes === comp);
  const d = consulta?.dados;
  const e = d?.empresas;
  if (consulta?.estado !== "concluida" || !d || !e?.propria || e.ausente || e.numero || e.conflito ||
    !Array.isArray(d.outras) || !dataValida(d.ate) || !d.ate.startsWith(comp + "-")) return [];
  const individuais = new Set(fonte.todos.map(idMubiDe).filter(Boolean));
  const vistos = new Set<string>(), repetidos = new Set<string>();
  for (const l of [...d.linhas, ...d.outras]) {
    if (vistos.has(l.id)) repetidos.add(l.id);
    vistos.add(l.id);
  }
  return contas.filter(c => {
    const baixas = d.outras!.filter(l => l.codigo === c.codigo);
    return baixas.length > 0 && baixas.every(l => l.verba === "pessoal" && l.id && !individuais.has(l.id)
      && !d.conflitos?.includes(l.id) && !repetidos.has(l.id) && Number.isSafeInteger(l.centavos)
      && dataValida(l.dia) && l.dia.startsWith(comp + "-") && l.dia <= d.ate)
      && baixas.reduce((v,l) => v + l.centavos, 0) === Math.round(c.valor * 100);
  });
}

/** A divisão acontece uma vez, antes de qualquer filtro. Ordem estável para os centavos restantes. */
function dividir(total: number | null, quadro: Set<string>) {
  const cotas = new Map<string, number>();
  if (total == null || !quadro.size) return cotas;
  const centavos = Math.round(total * 100), cota = Math.trunc(centavos / quadro.size);
  const resto = centavos % quadro.size;
  [...quadro].sort().forEach((id, i) => cotas.set(id,
    (cota + (i < Math.abs(resto) ? Math.sign(resto) : 0)) / 100));
  return cotas;
}

export function mesGestao(fonte: FonteGestao, comp: string, filtros: FiltrosGestao = semFiltros): MesGestao {
  if (!mesValido(comp)) {
    return { ...grupo("Equipe", []), comp, parcial: true, divisor: 0, gerais: [], pendentesRateio: 0, coletivo: null, setores: [], areas: [] };
  }
  const quadro = new Set(quadroDoMes(fonte.colaboradores.filter(c => !ehSocio(c)), comp, fonte.todos).map(c => c.id));
  const divisor = quadro.size;
  const contas = !filtros.tipo && divisor ? fonte.contasGerais?.(comp) ?? [] : [];
  const gerais = contas.length ? geraisPagas(fonte, comp, contas) : [];
  const pendentesRateio = contas.length - gerais.length;
  const valor = fonte.contasGerais
    ? (gerais.length ? gerais.reduce((s,c) => s + Math.round(c.valor * 100),0) / 100 : null)
    : (!filtros.tipo && divisor ? fonte.rateio?.(comp, divisor) : null);
  const coletivo = valor != null && Number.isFinite(valor) ? valor : null;
  const cotas = dividir(coletivo, quadro);

  const porBaixa = fonte.baseData === "baixa";
  const baixas = fonte.pagamentos.filter(p => (porBaixa ? p.pagoEm?.slice(0, 7) : p.competencia) === comp &&
    pagoNaFolha(p) && Number.isFinite(p.valor) && (!filtros.tipo || p.tipo === filtros.tipo));
  const porFicha = new Map<string, Pagamento[]>();
  for (const p of baixas) {
    if (!porFicha.has(p.colaboradorId)) porFicha.set(p.colaboradorId, []);
    porFicha.get(p.colaboradorId)!.push(p);
  }
  const custos = new Map(porPessoaNoMes(porBaixa ? baixas.map(p => ({ ...p, competencia: comp })) : baixas, comp).map(p => [p.colaboradorId, p]));
  const linhas: LinhaGestao[] = [];
  for (const pessoa of fonte.colaboradores) {
    if (ehSocio(pessoa) || (filtros.pessoa && filtros.pessoa !== pessoa.id)) continue;
    const noQuadro = quadro.has(pessoa.id);
    const custo = custos.get(pessoa.id);
    if (!custo && (!noQuadro || filtros.tipo)) continue;

    const area = rotulo(pessoa.areaId ? fonte.nomeArea(pessoa.areaId) : "", "Sem área");
    const setor = rotulo(pessoa.setor, "Sem setor");
    const cargo = rotulo(fonte.nomeCargo(pessoa), "Sem cargo");
    const contrato = contratoDaFicha(pessoa, fonte.nomeStatus(pessoa.statusId ?? ""));
    if ((filtros.area && filtros.area !== area) || (filtros.setor && filtros.setor !== setor) ||
      (filtros.cargo && filtros.cargo !== cargo) || (filtros.contrato && filtros.contrato !== contrato)) continue;

    const lancamentos = porFicha.get(pessoa.id) ?? [];
    const valores = valoresVazios();
    for (const p of lancamentos) {
      const chave = rubrica(p.tipo);
      valores[chave] = (valores[chave] ?? 0) + p.valor;
      // Encargo recolhido pela empresa não comprova pagamento à pessoa.
      if (chave !== "encargos") valores.pagos = 1;
    }
    valores.quadro = Number(noQuadro);
    valores.faltas = Number(noQuadro && !valores.pagos);
    valores.fora = Number(!noQuadro);
    valores.pendentesClt = Number(contrato === "A confirmar");
    if ((filtros.situacao === "quadro" && !valores.quadro) ||
      (filtros.situacao === "pagos" && !valores.pagos) ||
      (filtros.situacao === "faltas" && !valores.faltas) ||
      (filtros.situacao === "fora" && !valores.fora)) continue;

    if (custo && valores.pagos) valores.pago = custo.pago;
    // Há FGTS lançado mesmo em meses sem salário. O motor já o inclui
    // nas provisões. A coluna de encargos serve para conferência à parte.
    if (custo && !filtros.tipo && (valores.pagos || lancamentos.some(p => p.tipo === "FGTS"))) {
      valores.estimado = custo.estimado;
      valores.provisoes = custo.provisoes;
    }
    valores.rateio = cotas.get(pessoa.id) ?? null;
    if (!filtros.tipo && (lancamentos.length || valores.rateio != null)) {
      const individual = lancamentos.reduce((s,p) => s + Math.round(p.valor * 100), 0);
      valores.realizado = (individual + Math.round((valores.rateio ?? 0) * 100)) / 100;
    }
    linhas.push({ ...valores, pessoa, area, setor, cargo, contrato, lancamentos });
  }

  return {
    ...grupo("Equipe", linhas), comp, parcial: fonte.parcial(comp) || pendentesRateio > 0, divisor,
    gerais, pendentesRateio, coletivo,
    setores: agrupar(linhas, "setor"), areas: agrupar(linhas, "area"),
  };
}
