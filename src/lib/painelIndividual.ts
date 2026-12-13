import type { TipoContrato } from "./contratoFolha";
import type { Pagamento } from "@/data/types";
import { ehDoMubi, idMubiDe } from "./custos";
import { pagoNaFolha } from "./folhaDiariaCobertura";
import { tituloCancelado } from "./mubiPagamentos";
import { calcularEncargos, TIPOS_BASE_ENCARGOS } from "./encargos";
import { TIPOS_ENCARGO } from "./folha";
import { tipoPorVerba } from "../../supabase/functions/_shared/adicionais";

export const grupos = {
  salario: "Salário",
  adicionais: "Adicionais",
  beneficios: "Benefícios",
  outros: "Outras verbas",
  impostos: "Impostos e encargos",
  despesas: "Outros custos",
};
export type Grupo = keyof typeof grupos;
export type Base = "baixa" | "competencia";
export type Periodo = { inicio: string; fim: string };
export type Item = { p: Pagamento & { detalhadoPeloMubi?: boolean }; mes: string; dia: string; grupo: Grupo; centavos: number };
export type Exclusao = { mes: string; razao: string };
export const ganhos: Grupo[] = ["salario", "adicionais", "beneficios", "outros"];
export const custos: Grupo[] = [...ganhos, "impostos", "despesas"];
const adicionais = new Set([
  ...Object.values(tipoPorVerba).filter((t) => t !== "Outros"),
  "Incentivo de Produtividade",
]);
const beneficios = new Set(["Vale Transporte", "Alimentação", "Plano de Saúde", "Farmácia"]);
const despesas = new Set(["Uniforme", "Treinamentos", "Confraternização", "EPI", "Exames"]);
export function grupoDoItem(tipo: string): Grupo {
  if (TIPOS_ENCARGO.includes(tipo)) return "impostos";
  if (TIPOS_BASE_ENCARGOS.some((t) => t === tipo)) return "salario";
  if (adicionais.has(tipo)) return "adicionais";
  if (beneficios.has(tipo)) return "beneficios";
  return despesas.has(tipo) ? "despesas" : "outros";
}

export const mesValido = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
export const dataValida = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
export const dois = (n: number) => String(n).padStart(2, "0");
export function moverMes(mes: string, delta: number) {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

export function janela(mes: string, tamanho: number): Periodo {
  const inicio = moverMes(mes, -((Number(mes.slice(5)) - 1) % tamanho));
  return { inicio, fim: moverMes(inicio, tamanho - 1) };
}
export function listarMeses({ inicio, fim }: Periodo) {
  if (!mesValido(inicio) || !mesValido(fim) || inicio > fim) return [];
  const n = (Number(fim.slice(0, 4)) - Number(inicio.slice(0, 4))) * 12 + Number(fim.slice(5)) -
    Number(inicio.slice(5)) + 1;
  return Array.from({ length: n }, (_, i) => moverMes(inicio, i));
}
export function intervaloDoMes(mes: string, base: Base) {
  const inicio = mes + (base === "baixa" ? "-01" : "-16");
  const limite = moverMes(mes, 1) + inicio.slice(7);
  const fim = new Date(Date.parse(limite) - 86400000).toISOString().slice(0, 10);
  return { inicio, fim };
}

const chave = (p: Pagamento) => {
  const titulo = idMubiDe(p)?.trim();
  return titulo ? "erp:" + titulo : "rh:" + p.id;
};

function examinar(p: Pagamento, base: Base, hoje: string) {
  const baixa = dataValida(p.pagoEm ?? "") ? p.pagoEm! : "";
  const mes = base === "baixa" && baixa ? baixa.slice(0, 7) : p.competencia;
  let razao: string | undefined;
  if (!Number.isFinite(p.valor)) razao = "Valor inválido";
  else if (["Arrendamento", "Retirada"].includes(p.tipo)) razao = "Despesa societária";
  else if (!pagoNaFolha(p) || (ehDoMubi(p) && !p.statusErp?.trim()) || baixa > hoje || (!baixa && p.pagoEm))
    razao = "Baixa a confirmar";
  else if (base === "baixa" && !baixa) razao = "Sem data de baixa";
  else if (!mesValido(mes)) razao = "Sem competência";
  return { mes, baixa, razao };
}

// A seleção é só para leitura. Uma cópia em aberto ou com valor inválido
// não pode ocupar o lugar da baixa. Entre baixas da mesma pessoa preferimos
// o id original do ERP, depois o id estável do RH, sem depender da paginação.
function escolherTitulos(pagamentos: Pagamento[], base: Base, hoje: string) {
  const escolhidos = new Map<string, number>();
  const conflitos = new Set<string>();
  const prioridade = (p: Pagamento) => (p.id === "mubi-" + idMubiDe(p) ? "0" : "1") + p.id;
  for (const [i, p] of pagamentos.entries()) {
    if (!p.colaboradorId || tituloCancelado(p.statusErp) || examinar(p, base, hoje).razao) continue;
    const k = chave(p);
    const j = escolhidos.get(k);
    if (j === undefined) escolhidos.set(k, i);
    else if (pagamentos[j].colaboradorId !== p.colaboradorId) conflitos.add(k);
    else if (prioridade(p) < prioridade(pagamentos[j])) escolhidos.set(k, i);
  }
  return { escolhidos, conflitos };
}

// Mantém as pendências sem baixa disponíveis para os outros avisos do mês.
// Prévia, auditoria e edição continuam recebendo a coleção original.
export function semCopiasDeBaixas(pagamentos: Pagamento[], hoje: string) {
  const { escolhidos, conflitos } = escolherTitulos(pagamentos, "competencia", hoje);
  return pagamentos.filter((p, i) => {
    // Quando não há cópia boa, um valor inválido ou uma baixa futura também
    // não podem entrar como recebidos na capa e na visão de equipe.
    if (!Number.isFinite(p.valor) || (p.pagoEm && (!dataValida(p.pagoEm) || p.pagoEm > hoje))) return false;
    const k = chave(p);
    return !conflitos.has(k) && (!escolhidos.has(k) || escolhidos.get(k) === i);
  });
}

export function lerPessoa(pagamentos: Pagamento[], id: string, base: Base, hoje: string) {
  const { escolhidos, conflitos } = escolherTitulos(pagamentos, base, hoje);
  const itens: Item[] = [], excluidos: Exclusao[] = [], copias: string[] = [];
  for (const [i, p] of pagamentos.entries()) {
    if (!id || p.colaboradorId !== id || tituloCancelado(p.statusErp)) continue;
    const { mes, baixa, razao } = examinar(p, base, hoje);
    const k = chave(p);
    const j = escolhidos.get(k);
    if (conflitos.has(k)) excluidos.push({ mes, razao: "Título repetido" });
    else if (j !== undefined && j !== i && pagamentos[j].colaboradorId === id)
      copias.push(examinar(pagamentos[j], base, hoje).mes);
    else if (razao) excluidos.push({ mes, razao });
    else {
      const dia = base === "baixa" ? baixa : p.dataPagamento;
      itens.push({ p, mes, dia, grupo: grupoDoItem(p.tipo), centavos: Math.round(p.valor * 100) });
    }
  }
  itens.sort((a, b) => a.mes.localeCompare(b.mes) || (a.dia || "").localeCompare(b.dia || ""));
  return { itens, excluidos, copias };
}
export const soma = (itens: Item[]) => itens.reduce((s, l) => s + l.centavos, 0);
export function resumo(itens: Item[]) {
  const v = { salario: 0, adicionais: 0, beneficios: 0, outros: 0, impostos: 0, despesas: 0 };
  for (const i of itens) v[i.grupo] += i.centavos;
  const recebido = v.salario + v.adicionais + v.beneficios + v.outros;
  return { ...v, recebido, custo: recebido + v.impostos + v.despesas };
}
export function agrupar(itens: Item[]) {
  const porTipo = new Map<string, Item[]>();
  for (const i of itens) {
    const lista = porTipo.get(i.p.tipo) ?? [];
    lista.push(i);
    porTipo.set(i.p.tipo, lista);
  }
  return [...porTipo].map(([tipo, linhas]) => ({ tipo, linhas, valor: soma(linhas) })).sort((a, b) =>
    b.valor - a.valor
  );
}
export function serie(itens: Item[], meses: string[], base: Base, hoje: string) {
  const diario = meses.length === 1;
  const datas = diario ? intervaloDoMes(meses[0], base) : null;
  const chaves = datas
    ? Array.from(
      { length: 1 + (Date.parse(datas.fim) - Date.parse(datas.inicio)) / 86400000 },
      (_, i) => new Date(Date.parse(datas.inicio) + i * 86400000).toISOString().slice(0, 10),
    )
    : [...meses];
  const porData = new Map<string, Item[]>();
  for (const l of itens) {
    if (!meses.includes(l.mes)) continue;
    const k = !datas
      ? l.mes
      : dataValida(l.dia) && l.dia >= datas.inicio && l.dia <= datas.fim
      ? l.dia
      : "sem-data";
    const lista = porData.get(k) ?? [];
    lista.push(l);
    porData.set(k, lista);
  }
  if (porData.has("sem-data")) chaves.push("sem-data");
  return chaves.map((k) => {
    const linhas = porData.get(k) ?? [];
    const futuro = k !== "sem-data" && !linhas.length && (diario ? k : intervaloDoMes(k, base).inicio) > hoje;
    return { k, linhas, futuro, valores: resumo(linhas) };
  });
}

export function indicadores(
  fonte: ReturnType<typeof lerPessoa>,
  intervalo: Periodo,
  base: Base,
  hoje: string,
  contrato: TipoContrato = "A confirmar",
) {
  const meses = listarMeses(intervalo);
  const porMes = new Map<string, Item[]>();
  for (const l of fonte.itens) {
    const lista = porMes.get(l.mes) ?? [];
    lista.push(l);
    porMes.set(l.mes, lista);
  }
  const ler = (mes: string) => porMes.get(mes) ?? [];
  const itens = meses.flatMap(ler);
  const pendencias = fonte.excluidos.filter((e) => meses.includes(e.mes));
  const faltas = new Set(fonte.excluidos.map((e) => e.mes));
  const valido = (m: string) =>
    intervaloDoMes(m, base).fim < hoje && !faltas.has(m) && ler(m).some((l) => ganhos.includes(l.grupo));
  const completos = meses.filter(valido);
  const anteriores = meses.map((m) => moverMes(m, -meses.length));
  const anterior = meses.length && completos.length === meses.length && anteriores.every(valido)
    ? resumo(anteriores.flatMap(ler))
    : null;
  const ranking = completos.map((m) => ({ m, valor: resumo(ler(m)).recebido })).sort((a, b) =>
    b.valor - a.valor
  );
  const ref = intervalo.fim < hoje.slice(0, 7) ? intervalo.fim : hoje.slice(0, 7);
  let fechado = ref;
  // Antes do dia 16 a competência anterior também está aberta.
  while (intervaloDoMes(fechado, base).fim >= hoje) fechado = moverMes(fechado, -1);
  const ultimos = Array.from({ length: 6 }, (_, i) => moverMes(fechado, i - 5));
  const media6 = ultimos.every(valido) ? resumo(ultimos.flatMap(ler)).recebido / 6 : null;
  const ano = intervalo.fim.slice(0, 4);
  const anuais = fonte.itens.filter((l) => l.mes.startsWith(ano + "-") && ganhos.includes(l.grupo));
  const comDados = meses.filter((m) => ler(m).some((l) => ganhos.includes(l.grupo)));
  const semEncargos = contrato === "CLT" ? comDados.filter((m) => !ler(m).some((l) => l.grupo === "impostos")) : [];
  const custoComparavel = !!anterior && !semEncargos.length &&
    anteriores.every((m) => ler(m).some((l) => l.grupo === "impostos"));
  const totais = resumo(itens);
  const provisoes = calcularEncargos(contrato === "CLT" ? itens.map((i) => i.p) : []);
  return {
    meses,
    itens,
    pendencias,
    totais,
    anterior,
    anteriores,
    semEncargos,
    custoComparavel,
    ranking,
    media6,
    ultimos,
    ano,
    anual: anuais.length ? soma(anuais) : null,
    comDados,
    media: comDados.length ? totais.recebido / comDados.length : null,
    provisoes,
    custoComReservas: totais.custo + Math.round(provisoes.total * 100),
    duplicatas: fonte.copias.filter(m => meses.includes(m)).length,
    parcial: completos.length !== meses.length,
  };
}
