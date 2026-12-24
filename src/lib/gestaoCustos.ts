import type { Colaborador, Pagamento } from "@/data/types";
import { contratoDaFicha } from "./contratoFolha";
import { TIPOS_BASE_ENCARGOS } from "./encargos";
import { pagoNaFolha } from "./folhaDiariaCobertura";
import { grupoDoItem, mesValido } from "./painelIndividual";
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
  rateio: (comp: string, n: number) => number | null;
  parcial: (comp: string) => boolean;
};

type Rubrica = "salarios" | "adiantamentos" | "adicionais" | "beneficios" | "encargos" | "outros";
type Medida = Rubrica | "pago" | "estimado" | "provisoes" | "rateio";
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
};

function valoresVazios(): ResumoGestao {
  return {
    pago: null, estimado: null, provisoes: null, rateio: null,
    salarios: null, adiantamentos: null, adicionais: null, beneficios: null, encargos: null, outros: null,
    quadro: 0, pagos: 0, faltas: 0, fora: 0, pendentesClt: 0,
  };
}

function rubrica(tipo: string): Rubrica {
  switch (grupoDoItem(tipo)) {
    case "salario": return tipo === TIPOS_BASE_ENCARGOS[1] ? "adiantamentos" : "salarios";
    case "adicionais": return "adicionais";
    case "beneficios": return "beneficios";
    case "impostos": return "encargos";
    default: return "outros";
  }
}

const medidas: Medida[] = [
  "pago", "estimado", "provisoes", "rateio", "salarios", "adiantamentos",
  "adicionais", "beneficios", "encargos", "outros",
];

// Uma rubrica só tem zero se existir lançamento. Conservar frações do rateio
// e das provisões até a exibição, como no cálculo já usado na folha.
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

/** Competência da folha. Área, setor, cargo e vínculo descrevem a ficha disponível. */
export function mesGestao(fonte: FonteGestao, comp: string, filtros: FiltrosGestao = semFiltros): MesGestao {
  if (!mesValido(comp)) {
    return { ...grupo("Equipe", []), comp, parcial: true, divisor: 0, setores: [], areas: [] };
  }
  const quadro = new Set(quadroDoMes(fonte.colaboradores, comp, fonte.todos).map(c => c.id));
  const divisor = quadro.size;
  const coletivo = !filtros.tipo && divisor ? fonte.rateio(comp, divisor) : null;
  const parcela = coletivo != null && Number.isFinite(coletivo) ? coletivo / divisor : null;

  const baixas = fonte.pagamentos.filter(p => p.competencia === comp && pagoNaFolha(p) &&
    Number.isFinite(p.valor) && (!filtros.tipo || p.tipo === filtros.tipo));
  const porFicha = new Map<string, Pagamento[]>();
  for (const p of baixas) {
    if (!porFicha.has(p.colaboradorId)) porFicha.set(p.colaboradorId, []);
    porFicha.get(p.colaboradorId)!.push(p);
  }
  const custos = new Map(porPessoaNoMes(baixas, comp).map(p => [p.colaboradorId, p]));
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
    if (noQuadro) valores.rateio = parcela;
    linhas.push({ ...valores, pessoa, area, setor, cargo, contrato, lancamentos });
  }

  return {
    ...grupo("Equipe", linhas), comp, parcial: fonte.parcial(comp), divisor,
    setores: agrupar(linhas, "setor"), areas: agrupar(linhas, "area"),
  };
}
