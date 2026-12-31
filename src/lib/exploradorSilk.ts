/** Projeção de leitura. Os vínculos e o rateio são definidos pelo motor de gestão. */
export type LinhaBI = {
  mes: string;
  id: string;
  nome: string;
  setor: string;
  area: string;
  cargo: string;
  nivel: string;
  gestor: string;
  empresa: string;
  contrato: string;
  bloco: string;
  parcial?: boolean;
  pago: number | null;
  salarios: number | null;
  adiantamentos: number | null;
  adicionais: number | null;
  beneficios: number | null;
  encargos: number | null;
  reservas: number | null;
  realizado: number | null;
  quadro: number;
  itens: { tipo: string; conta: string; valor: number }[];
};

export const medidasBI = {
  pago: "Pago à equipe",
  salarios: "Salários",
  adiantamentos: "Adiantamentos",
  adicionais: "Adicionais",
  beneficios: "Benefícios",
  encargos: "Encargos registrados",
  reservas: "Reservas estimadas",
  realizado: "Custo registrado",
  total: "Registrado + reservas",
  quadro: "Pessoas no quadro",
  media: "Custo médio mensal por pessoa",
  faturamento: "Faturamento",
  peso: "Participação no custo (%)",
  percentual: "Custo sobre faturamento (%)",
  variacao: "Variação mensal do custo (%)",
  itens: "Valor dos lançamentos",
};
export const gruposBI = {
  mes: "Mês",
  trimestre: "Trimestre",
  semestre: "Semestre",
  ano: "Ano",
  pessoa: "Pessoa",
  setor: "Setor",
  area: "Área",
  bloco: "Bloco",
  cargo: "Cargo",
  nivel: "Nível",
  gestor: "Gestor",
  empresa: "Empresa da ficha",
  contrato: "Contrato",
  conta: "Conta",
  verba: "Verba",
};
export const graficosBI = {
  linha: "Linhas",
  barras: "Barras horizontais",
  colunas: "Colunas",
  pilha: "Colunas empilhadas",
  rosca: "Rosca",
  area: "Área",
  cascata: "Cascata",
  calor: "Mapa de calor",
  tabela: "Tabela dinâmica",
  cards: "Indicadores",
  duplo: "Combinado",
};
export type MedidaBI = keyof typeof medidasBI;
export type GrupoBI = keyof typeof gruposBI;
export type GraficoBI = keyof typeof graficosBI;
export type VistaBI = { medida: MedidaBI; grupo: GrupoBI; grafico: GraficoBI };
export type PontoBI = { chave: string; nome: string; valor: number | null; linhas: LinhaBI[]; parcial: boolean };
export const temporal = (g: GrupoBI) => ["mes", "trimestre", "semestre", "ano"].includes(g);
export const porItem = (g: GrupoBI) => g === "conta" || g === "verba";
export const percentualBI = (m: MedidaBI) => ["peso", "percentual", "variacao"].includes(m);
export const aditiva = (m: MedidaBI) => !percentualBI(m) && m !== "media" && m !== "quadro";
export function compativel(g: GrupoBI, m: MedidaBI) {
  if (porItem(g)) return m === "itens";
  if (m === "faturamento" || m === "percentual") return temporal(g);
  return m !== "variacao" || g === "mes";
}
export function aceitaGrafico({ grupo, medida, grafico }: VistaBI) {
  if (grafico === "pilha") return aditiva(medida) && medida !== "faturamento";
  if (grafico === "duplo") return !porItem(grupo) && medida !== "quadro";
  if (grafico === "rosca" || grafico === "cascata") return aditiva(medida) || medida === "peso";
  return true;
}
function periodo(mes: string, g: GrupoBI) {
  const ano = mes.slice(0, 4),
    numero = Number(mes.slice(-2));
  if (g === "ano") return ano;
  if (g === "mes") return mes;
  return (
    ano + " · " + Math.ceil(numero / (g === "trimestre" ? 3 : 6)) + "º " + (g === "trimestre" ? "trim." : "sem.")
  );
}
function antes(mes: string) {
  const ano = Number(mes.slice(0, 4)),
    m = Number(mes.slice(-2)) - 1;
  return m ? ano + "-" + String(m).padStart(2, "0") : ano - 1 + "-12";
}
const valido = (v: number | null | undefined): v is number => v != null && Number.isFinite(v);
export function somarBI(v: (number | null | undefined)[]) {
  let c: number | null = null;
  for (const n of v) if (valido(n)) c = (c ?? 0) + Math.round(n * 100);
  return c == null ? null : c / 100;
}
function medir(m: MedidaBI, linhas: LinhaBI[], universo: LinhaBI[], receitas: Record<string, number>) {
  if (!linhas.length) return null;
  const meses = [...new Set(linhas.map((l) => l.mes))];
  const custo = (lista: LinhaBI[]) => somarBI(lista.map((l) => l.realizado));
  switch (m) {
    case "itens":
      return somarBI(linhas.flatMap((l) => l.itens.map((i) => i.valor)));
    case "quadro":
      return new Set(linhas.filter((l) => l.quadro > 0).map((l) => l.id)).size;
    case "media": {
      const noQuadro = linhas.filter((l) => l.quadro > 0);
      const valor = custo(noQuadro);
      return !noQuadro.length || valor == null || noQuadro.some((l) => !valido(l.realizado))
        ? null
        : valor / noQuadro.length;
    }
    case "total":
      return somarBI(
        linhas.map((l) => (valido(l.realizado) && valido(l.reservas) ? l.realizado + l.reservas : null)),
      );
    case "faturamento":
    case "percentual": {
      const vs = meses.map((mes) => receitas[mes]);
      if (!vs.every(valido)) return null;
      const v = somarBI(vs),
        r = custo(linhas);
      if (m === "faturamento") return v;
      return v != null && v > 0 && r != null && !linhas.some((l) => l.parcial) ? (r / v) * 100 : null;
    }
    case "peso": {
      const geral = custo(universo),
        v = custo(linhas);
      return geral != null && geral > 0 && v != null ? (v / geral) * 100 : null;
    }
    case "variacao": {
      const prev = universo.filter((l) => l.mes === antes(meses[0]));
      const a = custo(prev),
        b = custo(linhas);
      return meses.length === 1 &&
        !prev.some((l) => l.parcial) &&
        !linhas.some((l) => l.parcial) &&
        a != null &&
        a > 0 &&
        b != null
        ? ((b - a) / a) * 100
        : null;
    }
    default:
      return somarBI(linhas.map((l) => l[m]));
  }
}

/** Linhas devem chegar uma vez por pessoa/mês. Repetição ambígua bloqueia a soma. */
export function validarLinhas(linhas: LinhaBI[]) {
  const vistos = new Set<string>();
  for (const l of linhas) {
    if (!l.id || !/^\d{4}-(0[1-9]|1[0-2])$/.test(l.mes)) return "Há mês ou pessoa sem identificação válida.";
    const id = l.mes + "|" + l.id;
    if (vistos.has(id))
      return "Há mais de um registro da mesma pessoa no mês. Revise a origem antes de comparar.";
    vistos.add(id);
  }
  return "";
}

function separar(l: LinhaBI[], g: GrupoBI) {
  const grupos = new Map<string, { nome: string; linhas: LinhaBI[] }>();
  function anexar(chave: string, nome: string, linha: LinhaBI) {
    const grupo = grupos.get(chave) ?? { nome, linhas: [] };
    grupo.linhas.push(linha);
    grupos.set(chave, grupo);
  }
  for (const linha of l) {
    if (g === "conta" || g === "verba") {
      const partes = new Map<string, LinhaBI["itens"]>();
      for (const item of linha.itens) {
        const nome = (g === "conta" ? item.conta : item.tipo)?.trim() || "Sem identificação";
        const itens = partes.get(nome) ?? [];
        itens.push(item);
        partes.set(nome, itens);
      }
      for (const [nome, itens] of partes)
        anexar(nome, nome, {
          ...linha,
          itens,
          pago: null,
          salarios: null,
          adiantamentos: null,
          adicionais: null,
          beneficios: null,
          encargos: null,
          reservas: null,
          realizado: null,
        });
    } else if (g === "pessoa") anexar(linha.id, linha.nome, linha);
    else if (g === "mes" || g === "trimestre" || g === "semestre" || g === "ano") {
      const k = periodo(linha.mes, g);
      anexar(k, g === "mes" ? k.slice(-2) + "/" + k.slice(0, 4) : k, linha);
    } else {
      const nome = linha[g]?.trim() || "Sem identificação";
      anexar(nome, nome, linha);
    }
  }
  return grupos;
}

export function pontosBI(
  linhas: LinhaBI[],
  g: GrupoBI,
  m: MedidaBI,
  receitas: Record<string, number> = {},
): PontoBI[] {
  if (!compativel(g, m) || validarLinhas(linhas)) return [];
  return [...separar(linhas, g)]
    .map(([chave, x]) => ({
      chave,
      ...x,
      valor: medir(m, x.linhas, linhas, receitas),
      parcial: x.linhas.some(
        (l) => l.parcial || (m === "total" && (!valido(l.realizado) || !valido(l.reservas))),
      ),
    }))
    .sort((a, b) =>
      temporal(g)
        ? a.chave.localeCompare(b.chave)
        : (b.valor ?? -Infinity) - (a.valor ?? -Infinity) || a.nome.localeCompare(b.nome, "pt-BR"),
    );
}

export function fatiasBI(p: PontoBI, m: MedidaBI) {
  const v = (t: number) =>
    medir(
      m,
      p.linhas.filter(
        (l) => (l.contrato === "CLT" ? 0 : !l.contrato || l.contrato === "A confirmar" ? 2 : 1) === t,
      ),
      p.linhas,
      {},
    );
  return { clt: v(0), demais: v(1), pendente: v(2) };
}
export function cascataBI(pontos: PontoBI[]) {
  let acumulado = 0;
  return pontos.map((p) => {
    const inicio = acumulado;
    if (p.valor == null) return null;
    acumulado = Math.round((acumulado + p.valor) * 100) / 100;
    return [Math.min(inicio, acumulado), Math.max(inicio, acumulado)];
  });
}

// Apenas opções de visualização e um nome por combinação de rótulos públicos.
// Nenhuma pesquisa, filtro pessoal, título ou valor pode ser persistido.
export const temasBI = [
  "Minha visão",
  "Reunião",
  "Gestão",
  "Conferência",
  "Planejamento",
  "Resultados",
  "Evolução",
  "Análise",
  "Indicadores",
];
export const escoposBI = [
  "Geral",
  "Equipe",
  "Mensal",
  "Trimestral",
  "Semestral",
  "Anual",
  "Custos",
  "Folha",
  "Benefícios",
  "Adicionais",
  "Encargos",
  "Comparativo",
];
export type SalvaBI = VistaBI & { tema: number; escopo: number; favorita: boolean };
export function preferenciasBI(dados: string | null): SalvaBI[] {
  try {
    const objeto: unknown = JSON.parse(dados || "[]");
    if (!Array.isArray(objeto)) return [];
    const saida: SalvaBI[] = [];
    for (const x of objeto.slice(0, 40)) {
      if (!x || typeof x !== "object") continue;
      const { grupo, medida, grafico, tema, escopo, favorita } = x;
      if (
        typeof grupo !== "string" ||
        !Object.keys(gruposBI).includes(grupo) ||
        typeof medida !== "string" ||
        !Object.keys(medidasBI).includes(medida) ||
        typeof grafico !== "string" ||
        !Object.keys(graficosBI).includes(grafico) ||
        !Number.isInteger(tema) ||
        !temasBI[tema] ||
        !Number.isInteger(escopo) ||
        !escoposBI[escopo] ||
        !compativel(x.grupo, x.medida) ||
        !aceitaGrafico(x)
      )
        continue;
      saida.push({
        grupo: x.grupo,
        medida: x.medida,
        grafico: x.grafico,
        tema,
        escopo,
        favorita: favorita === true,
      });
    }
    return saida;
  } catch {
    return [];
  }
}
export function moverSalva(lista: SalvaBI[], i: number, pulo: -1 | 1) {
  if (!lista[i] || !lista[i + pulo]) return lista;
  const nova = lista.slice();
  nova.splice(i + pulo, 0, ...nova.splice(i, 1));
  return nova;
}
export async function chaveBI(sessao: string) {
  if (!sessao || !globalThis.crypto?.subtle) return "";
  const bytes = new TextEncoder().encode("rh-silk:explorador:v1:" + sessao);
  const resumo = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return "rh-silk:v1:" + Array.from(new Uint8Array(resumo), (n) => n.toString(16).padStart(2, "0")).join("");
}
