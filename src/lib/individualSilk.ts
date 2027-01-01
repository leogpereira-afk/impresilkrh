import type { Pagamento } from "@/data/types";
import { cent, somar, serieMeses, type Linha, type MesBI } from "./analisesSilk";
import { idMubiDe } from "./custos";
import { ehDecimo } from "./gestaoCustos";
import { ganhos, grupoDoItem, janela, mesValido, moverMes } from "./painelIndividual";
import { nomeDoPlano, planoDaDescricao } from "./tipoDoPlano";

export const opcoesPeriodo = {
  mes: "Mês",
  tres: "Últimos 3 meses",
  trimestre: "Trimestre",
  semestre: "Semestre",
  doze: "Últimos 12 meses",
  ano: "Ano completo",
  lista: "Escolher meses e anos",
  intervalo: "Intervalo",
};
export type PeriodoPessoa = keyof typeof opcoesPeriodo;
export function mesesPessoa(modo: PeriodoPessoa, fim: string, inicio = fim, lista: string[] = []) {
  if (!mesValido(fim)) return [];
  if (modo === "lista") return [...new Set(lista.filter(mesValido))].sort();
  if (modo === "intervalo") return serieMeses(inicio, fim);
  if (modo === "mes") return [fim];
  if (modo === "tres" || modo === "doze") return serieMeses(moverMes(fim, modo === "tres" ? -2 : -11), fim);
  const j = janela(fim, modo === "ano" ? 12 : modo === "semestre" ? 6 : 3);
  return serieMeses(j.inicio, j.fim);
}
export const referencias = {
  anterior: "Período anterior",
  ano: "Mesmo período no ano anterior",
  pessoa: "Outro funcionário",
  setor: "Média do setor",
  cargo: "Média do cargo",
  empresa: "Média da empresa",
};
export type Referencia = keyof typeof referencias;
export function mesesReferencia(meses: string[], ref: Referencia) {
  if (!meses.length) return [];
  // Deslocar a janela inteira, inclusive os intervalos de uma seleção avulsa.
  const largura = serieMeses(meses[0], meses[meses.length - 1]).length;
  const salto = ref === "anterior" ? largura : ref === "ano" ? 12 : 0;
  return meses.map((m) => moverMes(m, -salto));
}
export const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
export const naturezas = {
  base: "Base recorrente",
  variavel: "Variável",
  sazonal: "Sazonal",
  eventual: "Eventual",
  indefinida: "A classificar",
};
export type Natureza = keyof typeof naturezas;
const outros = "Adicional sem classificação";
const rotulosAdicionais: [RegExp, string][] = [
  [/\bhoras? extras?\b/, "Horas extras"],
  [/adicional noturno/, "Adicional noturno"],
  [/insalubr/, "Insalubridade"],
  [/periculos/, "Periculosidade"],
  [/comiss.*comercial/, "Comissão comercial"],
  [/comiss.*producao/, "Comissão de produção"],
  [/comiss/, "Comissão"],
  [/bon(us|ifica)/, "Bonificações"],
  [/premi/, "Premiação"],
  [/gratifica/, "Gratificação"],
  [/produtividade/, "Produtividade"],
  [/ajuda de custo/, "Ajuda de custo"],
  [/diaria/, "Diárias"],
  [/incentivo de viagem/, "Incentivo de viagens"],
];
/** A rubrica da ficha prevalece. Só detalhamos um percentual ou subtipo explícito.
 * Um código contábil isolado nunca identifica a verba. */
export function classificarVerba(p: Pick<Pagamento, "tipo" | "descricao" | "tipoTravado">) {
  const tipo = normalizar(p.tipo);
  const plano = normalizar(nomeDoPlano(planoDaDescricao(p.descricao)));
  const descricao = normalizar(p.descricao || "");
  const grupo = grupoDoItem(p.tipo);
  const encargo = grupo === "impostos";
  const decimo = ehDecimo(p.tipo);
  const ferias = !encargo && !decimo && /\bferias\b/.test(tipo) && !tipo.includes("rescis");
  const rescisao = /rescis/.test(tipo) || (encargo && /rescis/.test(descricao));
  const generica =
    /^(?:honorarios? adicionais?|adicionais|adicional|penduricalhos|honorarios? sem detalhamento)$/.test(tipo);
  const subconta =
    tipo === "outros" && !p.tipoTravado && /^(adicionais|honorarios adicionais|penduricalhos)$/.test(plano);
  const nome = rotulosAdicionais.find(([teste]) => teste.test(tipo))?.[1];
  const adicional =
    !encargo && !decimo && !ferias && !rescisao && (grupo === "adicionais" || !!nome || generica || subconta);
  let verba = decimo
    ? "13º salário"
    : ferias
      ? p.tipo
      : generica || subconta
        ? outros
        : nome || p.tipo || "Sem classificação";
  if (nome === "Horas extras") {
    const rotulo = tipo + " " + descricao;
    const taxas = [...rotulo.matchAll(/(?:^|[^\d.,])(\d+(?:[.,]\d+)?)\s*%/g)].map((m) => m[1]);
    if (taxas.length && taxas.every((t) => t === taxas[0]) && ["50", "100"].includes(taxas[0]))
      verba += " " + taxas[0] + "%";
  }
  if (nome === "Comissão" && !p.tipoTravado) {
    if (/comiss.*comercial/.test(plano)) verba = "Comissão comercial";
    else if (/comiss.*producao/.test(plano)) verba = "Comissão de produção";
  }
  const horas =
    nome === "Horas extras"
      ? [...descricao.matchAll(/(?:^|\s)(\d{1,3}(?:[,.]\d{1,2})?)\s*(?:horas?|h)(?=\s|$)/g)]
      : [];
  const quantidade = horas.length === 1 ? Number(horas[0][1].replace(",", ".")) : null;
  const bonus = !!nome && ["Bonificações", "Premiação", "Gratificação"].includes(nome);
  const comissao = nome?.startsWith("Comissão") ?? false;
  const natureza: Natureza =
    decimo || ferias
      ? "sazonal"
      : rescisao || bonus || grupo === "despesas" || /extraordinari|indeniza|nao recorrente|pontual/.test(tipo)
        ? "eventual"
        : verbaIndefinida(verba)
          ? "indefinida"
          : grupo === "salario" || grupo === "beneficios" || encargo
            ? "base"
            : adicional
              ? "variavel"
              : "indefinida";
  return {
    verba,
    natureza,
    adicional,
    encargo,
    decimo,
    ferias,
    bonus,
    comissao,
    quantidade,
    extra: nome === "Horas extras",
    grupo,
  };
}
function verbaIndefinida(verba: string) {
  return verba === outros || verba === "Sem classificação";
}
export const indicadores = {
  pago: "Total recebido",
  realizado: "Custo realizado",
  recorrente: "Custo recorrente",
  media: "Média recebida por mês",
  salarios: "Salários",
  adiantamentos: "Adiantamentos",
  adicionais: "Adicionais",
  extrasHora: "Horas extras",
  bonus: "Bônus e prêmios",
  comissoes: "Comissões",
  beneficios: "Benefícios",
  decimo: "13º salário",
  ferias: "Férias e terço",
  encargos: "Encargos registrados",
  rateio: "Rateio",
  reservas: "Reservas CLT",
  estimado: "Custo estimado",
};
export type Indicador = keyof typeof indicadores;
export const chaves = Object.keys(indicadores) as Indicador[];
export type Valores = Record<Indicador, number | null>;
export type Entrada = ReturnType<typeof classificarVerba> & {
  p: Pagamento;
  mes: string;
  origem: string;
  conta: string;
  titulo: string;
  empresa: string;
  conciliacao: string;
  valor: number;
};
function entrada(l: Linha, i: Linha["itens"][number]): Entrada {
  const { p, conta, origem } = i;
  const titulo = idMubiDe(p);
  const confirmada = !!titulo && conta !== "Sem vínculo de conta";
  const detalhe = planoDaDescricao(p.descricao);
  return {
    ...classificarVerba(p),
    p,
    mes: l.mes,
    empresa: l.empresa,
    valor: p.valor,
    titulo: titulo || "",
    origem,
    conta: confirmada ? conta : detalhe || "Sem conta identificada",
    conciliacao: confirmada ? "Conferido no caixa" : titulo ? "Sem confirmação no caixa" : "Sem título do ERP",
  };
}
export function pertence(i: Entrada, k: Indicador, incluir: boolean) {
  switch (k) {
    case "realizado":
    case "estimado":
      return true;
    case "pago":
    case "media":
      return !i.encargo;
    case "salarios":
      return i.p.tipo === "Salário";
    case "adiantamentos":
      return i.p.tipo === "Adiantamento";
    case "adicionais":
      return i.adicional;
    case "beneficios":
      return i.grupo === "beneficios";
    case "bonus":
      return i.bonus;
    case "comissoes":
      return i.comissao;
    case "extrasHora":
      return i.extra;
    case "encargos":
      return i.encargo;
    case "reservas":
      return i.grupo === "salario";
    case "rateio":
      return false;
    case "recorrente":
      return i.natureza === "base" || (incluir && i.natureza === "variavel");
    default:
      return i[k];
  }
}
function porVerba(lista: Entrada[]) {
  const mapa = new Map<string, number>();
  for (const i of lista) mapa.set(i.verba, (mapa.get(i.verba) ?? 0) + cent(i.valor));
  return Object.fromEntries([...mapa].map(([k, v]) => [k, v / 100])) as Record<string, number>;
}
function valores(fn: (k: Indicador) => number | null): Valores {
  return Object.fromEntries(chaves.map((k) => [k, fn(k)])) as Valores;
}
export function pontoIndividual(mes: string, l: Linha | undefined, incluir = false) {
  const itens = l?.itens.map((i) => entrada(l, i)) ?? [];
  const reservas = l?.detalheReserva && itens.some((i) => i.grupo === "salario") ? l.reservas : null;
  const realizado = l?.realizado ?? null;
  const rateio = l?.rateio ?? null;
  const recebidos = itens.filter((i) => !i.encargo);
  const custo = valores((k) => {
    if (k === "rateio") return rateio;
    if (k === "recorrente" && realizado == null) return null;
    if (k === "reservas") return reservas;
    if (k === "realizado") return realizado;
    if (k === "estimado") return realizado == null ? null : somar([realizado, reservas]);
    const linhas = itens.filter((i) => pertence(i, k, incluir)).map((i) => i.valor);
    if (k === "recorrente" && rateio != null) linhas.push(rateio);
    return somar(linhas);
  });
  return {
    ...custo,
    mes,
    itens,
    verbas: porVerba(recebidos),
    extras: porVerba(itens.filter((i) => i.adicional)),
    detalhe: l?.detalheReserva,
    parcial: !l || l.parcial || !l.pagos,
    fora: !!l?.fora,
    quadro: !!l?.quadro,
  };
}
export type PontoIndividual = ReturnType<typeof pontoIndividual>;
export function consolidar(pontos: Valores[]) {
  return valores((k) => {
    if (k !== "media") return somar(pontos.map((p) => p[k]));
    const pagos = pontos.map((p) => p.pago).filter((n): n is number => n != null);
    return pagos.length ? Math.round(pagos.reduce((s, n) => s + cent(n), 0) / pagos.length) / 100 : null;
  });
}
export function serieDaPessoa(dados: MesBI[], id: string, incluir = false) {
  return dados.map((m) =>
    pontoIndividual(
      m.mes,
      m.linhas.find((l) => l.id === id),
      incluir,
    ),
  );
}

export function idsComRecebimento(dados: MesBI[]) {
  const ids = new Set<string>();
  for (const mes of dados) {
    for (const linha of mes.linhas) {
      if (linha.itens.some((i) => cent(i.valor) > 0 && ganhos.includes(grupoDoItem(i.tipo)))) {
        ids.add(linha.id);
      }
    }
  }
  return ids;
}

// O total de referência é a soma das médias mensais de quem recebeu.
// Sem imputar zero a pessoas ausentes nem redividir o custo coletivo.
export function referenciaGrupo(
  dados: MesBI[],
  ref: "empresa" | "setor" | "cargo",
  id: string,
  incluir = false,
) {
  const porMes = dados.map((m) => {
    const alvo = m.linhas.find((l) => l.id === id);
    const campo = alvo?.[ref];
    const semGrupo =
      !campo || campo === { empresa: "Sem empresa", setor: "Sem setor", cargo: "Sem cargo" }[ref];
    const grupo = semGrupo ? [] : m.linhas.filter((l) => l[ref] === campo && l.pagos);
    const total = consolidar(grupo.map((l) => pontoIndividual(m.mes, l, incluir)));
    return {
      n: grupo.length,
      parcial: m.parcial || !grupo.length || !alvo?.pagos || grupo.some((l) => l.parcial),
      media: valores((k) =>
        total[k] == null || !grupo.length ? null : Math.round(cent(total[k]!) / grupo.length) / 100,
      ),
    };
  });
  return {
    total: consolidar(porMes.map((p) => p.media)),
    parcial: porMes.some((p) => p.parcial),
    contagens: porMes.map((p) => p.n),
  };
}
export function diferencas(a: Valores, b: Valores, parcial: boolean) {
  return chaves.map((k) => {
    const atual = a[k],
      ref = b[k];
    const delta = parcial || atual == null || ref == null ? null : (cent(atual) - cent(ref)) / 100;
    return { k, atual, ref, delta, pct: delta == null || ref == null || ref <= 0 ? null : (delta * 100) / ref };
  });
}
export function explicarVariacao(a: PontoIndividual[], b: PontoIndividual[]) {
  if (a.length !== b.length || [...a, ...b].some((p) => p.parcial)) return [];
  const movimento = new Map<string, number>();
  for (const [serie, sinal] of [
    [a, 1],
    [b, -1],
  ] as const) {
    for (const p of serie) {
      for (const i of p.itens) movimento.set(i.verba, (movimento.get(i.verba) ?? 0) + sinal * cent(i.valor));
      if (p.rateio != null) movimento.set("Rateio", (movimento.get("Rateio") ?? 0) + sinal * cent(p.rateio));
    }
  }
  return Array.from(movimento, ([nome, v]) => ({ nome, delta: v / 100 }))
    .filter((v) => v.delta !== 0)
    .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
}
export function extratoPessoa(
  itens: Entrada[],
  f: { mes?: string; verba?: string; termo?: string; origem?: string; ordem?: string },
) {
  const termo = normalizar(f.termo ?? "");
  return itens
    .filter(
      (i) =>
        (!f.mes || i.mes === f.mes) &&
        (!f.verba || i.verba === f.verba) &&
        (!f.origem || i.origem === f.origem) &&
        (!termo ||
          normalizar(
            [
              i.mes,
              i.verba,
              i.p.descricao,
              i.p.tipo,
              i.conta,
              i.origem,
              i.empresa,
              i.titulo,
              i.p.competencia,
              i.p.pagoEm,
              i.conciliacao,
            ].join(" "),
          ).includes(termo)),
    )
    .sort((a, b) => {
      const dia = (i: Entrada) => i.p.pagoEm || i.mes;
      switch (f.ordem) {
        case "antigos":
          return dia(a).localeCompare(dia(b));
        case "maior":
          return b.valor - a.valor;
        case "menor":
          return a.valor - b.valor;
        case "verba":
          return a.verba.localeCompare(b.verba, "pt-BR");
        default:
          return dia(b).localeCompare(dia(a));
      }
    });
}
