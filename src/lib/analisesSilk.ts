import type { Pagamento } from "@/data/types";
import { calcularEncargos } from "./encargos";
import { grupo, mesGestao, fonteDoPeriodo, type FonteGestao } from "./gestaoCustos";
import { caixaDaEmpresa } from "./caixaEmpresa";
import type { CaixaMes } from "./adicionaisAno";
import { idMubiDe, ehManual } from "./custos";
import { idDaPessoa } from "./identidade";
import { dataValida, mesValido, moverMes, listarMeses, type Base } from "./painelIndividual";

export type CaixaBI = ReturnType<typeof caixaDaEmpresa>["meses"][number];
export type Filtro = Partial<
  Record<
    | "empresa"
    | "area"
    | "setor"
    | "bloco"
    | "pessoa"
    | "gestor"
    | "cargo"
    | "nivel"
    | "contrato"
    | "situacao"
    | "verba"
    | "conta"
    | "origem"
    | "dia",
    string
  >
>;
export const rotulos: Record<keyof Filtro, string> = {
  empresa: "Empresa da ficha",
  area: "Área",
  setor: "Setor",
  bloco: "Bloco",
  pessoa: "Colaborador",
  gestor: "Gestor",
  cargo: "Cargo",
  nivel: "Nível",
  contrato: "Contrato",
  situacao: "Situação",
  verba: "Verba",
  conta: "Conta Mubi",
  origem: "Origem",
  dia: "Dia da baixa",
};
export const cent = (n: number) => Math.round(n * 100);
export function somar(valores: (number | null | undefined)[]) {
  const v = valores.filter((n): n is number => Number.isFinite(n));
  return v.length ? v.reduce((s, n) => s + cent(n), 0) / 100 : null;
}
export const brlCent = (n: number | null | undefined) => (n == null ? null : n / 100);
export const proporcao = (a: number | null, b: number | null) =>
  a == null || b == null || b <= 0 ? null : (a * 100) / b;
export function variacao(a: number | null, b: number | null, incompleto: boolean) {
  return incompleto || a == null || b == null
    ? null
    : { valor: (cent(a) - cent(b)) / 100, pct: proporcao(a - b, b) };
}
export function serieMeses(inicio: string, fim: string) {
  if (!mesValido(inicio) || !mesValido(fim) || inicio > fim || inicio < "1900-01" || fim > "2199-12") return [];
  return listarMeses({ inicio, fim });
}
export function mediaMovel(valores: (number | null)[], tamanho: number) {
  return valores.map((_, i) => {
    if (tamanho < 1 || i + 1 < tamanho) return null;
    const v = valores.slice(i - tamanho + 1, i + 1);
    return v.includes(null) ? null : (somar(v) ?? 0) / tamanho;
  });
}
export function anosCaixa(
  ano: number,
  hoje: string,
  esperada: string,
  meses: CaixaMes[],
  historico: Pagamento[],
) {
  return caixaDaEmpresa(ano, hoje, esperada, meses, historico).meses;
}
export function decompor(m: CaixaBI) {
  const b = m.base;
  const contas = new Map<string, number>();
  const incluir = (c: string, v: number) => contas.set(c, (contas.get(c) ?? 0) + v);
  if (b && m.oficial && m.controle?.contas) for (const [k, v] of Object.entries(m.controle.contas)) incluir(k, v);
  if (b && (m.posterior || m.usarApi))
    for (const l of m.baixas) {
      if (l.verba === "externo" || l.dia > b.ate || (m.posterior && l.dia <= m.controle!.ate)) continue;
      incluir(l.codigo.split(".").slice(0, 3).join("."), l.centavos);
    }
  if (b && !contas.size) {
    incluir("2.1.4", b.salario);
    incluir("2.1.5", b.adiantamento);
    incluir("2.1.14", b.adicionais);
    incluir("Sem abertura por conta", b.pessoal - b.salario - b.adiantamento - b.adicionais);
  }
  return {
    mes: m.mes,
    caixa: brlCent(b?.pessoal),
    salariosCaixa: brlCent(m.salAd),
    adicionaisCaixa: brlCent(b?.adicionais),
    outras: b ? (b.pessoal - b.salario - b.adiantamento - b.adicionais) / 100 : null,
    diferenca: m.controle && m.noCorte ? (m.controle.pessoal - m.noCorte.pessoal) / 100 : null,
    contas: Array.from(contas, ([codigo, valor]) => ({ codigo, valor: valor / 100 })).filter(
      (c) => c.valor !== 0,
    ),
  };
}
export function fonteAnalitica(
  origem: FonteGestao,
  base: Base,
  hoje: string,
  dados: CaixaMes[],
  historico: Pagamento[],
  nivel: (id?: string | null) => string,
  blocos: Record<string, string>,
) {
  const porAno = new Map<string, FonteGestao>();
  const pessoas = new Map(origem.colaboradores.map((c) => [c.id, c.nome + " · " + (idDaPessoa(c) || "sem ID")]));
  const contas = new Map<string, string>();
  for (const ano of new Set(dados.map((m) => m.mes.slice(0, 4)))) {
    for (const m of anosCaixa(Number(ano), hoje, hoje, dados, historico))
      for (const b of m.baixas) if (b.situacao === "Conferida") contas.set(b.id + "|" + b.dia, b.codigo);
  }
  return (mes: string, f: Filtro = {}) => {
    const ano = mes.slice(0, 4);
    if (!porAno.has(ano)) porAno.set(ano, fonteDoPeriodo(origem, base, hoje, Number(ano), dados, historico));
    const fonte = porAno.get(ano)!;
    const conta = (p: Pagamento) => contas.get(idMubiDe(p) + "|" + p.pagoEm) ?? "Sem vínculo de conta";
    const origemDe = (p: Pagamento) => (ehManual(p) ? "Manual" : idMubiDe(p) ? "Mubisys" : "Planilha ou legado");
    const parcialVerba = !!(f.verba || f.conta || f.origem || f.dia);
    const filtrada = parcialVerba
      ? {
          ...fonte,
          contasGerais: undefined,
          rateio: undefined,
          pagamentos: fonte.pagamentos.filter(
            (p) =>
              (!f.conta || f.conta === conta(p)) &&
              (!f.verba || f.verba === p.tipo) &&
              (!f.origem || f.origem === origemDe(p)) &&
              (!f.dia || f.dia === p.pagoEm),
          ),
        }
      : fonte;
    const m = mesGestao(filtrada, mes);
    const linhas = m.linhas.flatMap((l) => {
      const c = l.pessoa;
      const gestor = pessoas.get(c.gestorId || "") || "Sem gestor";
      const empresa = c.empresa?.trim() || "Sem empresa";
      const bloco = blocos[l.area] || "A classificar";
      const status =
        c.statusId === "inativo" || (c.dataDesligamento && c.dataDesligamento <= hoje)
          ? "Desligados"
          : "Sem desligamento";
      const dadosPessoa = {
        empresa,
        gestor,
        bloco,
        area: l.area,
        setor: l.setor,
        cargo: l.cargo,
        nivel: nivel(c.nivelId) || "Sem nível",
        contrato: l.contrato,
        pessoa: c.id,
      };
      if (
        Object.entries(dadosPessoa).some(([k, v]) => f[k as keyof Filtro] && f[k as keyof Filtro] !== v) ||
        (parcialVerba && !l.lancamentos.length) ||
        (f.situacao &&
          !(
            f.situacao === status ||
            (f.situacao === "Sem pagamento" && l.faltas) ||
            (f.situacao === "Fora do quadro" && l.fora) ||
            (f.situacao === "Com pagamento" && l.pagos)
          ))
      )
        return [];
      const itens = l.lancamentos.map((p) => ({
        tipo: p.tipo,
        valor: p.valor,
        conta: conta(p),
        origem: origemDe(p),
        p,
      }));
      const encargos =
        l.contrato === "CLT" && !parcialVerba && l.lancamentos.length ? calcularEncargos(l.lancamentos) : null;
      const reservas = encargos ? cent(encargos.total) / 100 : null;
      const extras = somar(itens.filter((i) => /horas? extra/i.test(i.tipo)).map((i) => i.valor));
      return [
        {
          ...l,
          ...dadosPessoa,
          pessoa: c,
          mes,
          id: c.id,
          nome: pessoas.get(c.id)!,
          itens,
          extras,
          reservas,
          detalheReserva: encargos,
          estimado: parcialVerba ? null : l.estimado,
          provisoes: parcialVerba ? null : l.provisoes,
          realizado: parcialVerba ? null : l.realizado,
          parcial: m.parcial || !!f.dia || mes >= hoje.slice(0, 7),
        },
      ];
    });
    const g = grupo("Seleção", linhas);
    const reservas = somar(linhas.map((l) => l.reservas));
    return {
      ...g,
      mes,
      parcial: m.parcial || !!f.dia || mes >= hoje.slice(0, 7),
      linhas,
      reservas,
      extras: somar(linhas.map((l) => l.extras)),
      admitidos: linhas.filter((l) => l.pessoa.dataAdmissao?.startsWith(mes + "-")).length,
      saidas: linhas.filter((l) => l.pessoa.dataDesligamento?.startsWith(mes + "-")).length,
      semValor: !linhas.some((l) => l.lancamentos.length),
      gerais: m.gerais,
      pendentesRateio: m.pendentesRateio,
    };
  };
}
export type MesBI = ReturnType<ReturnType<typeof fonteAnalitica>>;
export type Linha = MesBI["linhas"][number];

export function resumoBI(meses: MesBI[]) {
  const linhas = meses.flatMap((m) => m.linhas);
  const ids = new Set(linhas.filter((l) => l.pagos).map((l) => l.id));
  const total = grupo("Período", linhas);
  const pago = somar(meses.map((m) => m.pago));
  return {
    ...total,
    quadro: meses.slice(-1)[0]?.quadro ?? 0,
    pagos: ids.size,
    pago,
    extras: somar(meses.map((m) => m.extras)),
    reservas: somar(meses.map((m) => m.reservas)),
    media: pago == null || !ids.size ? null : pago / ids.size,
    parcial: !meses.length || meses.some((m) => m.parcial || m.semValor),
    linhas,
  };
}
export function porDimensao(
  linhas: Linha[],
  dim: "id" | "area" | "setor" | "bloco" | "cargo" | "contrato" | "empresa" | "nivel" | "gestor",
) {
  const mapa = new Map<string, Linha[]>();
  for (const l of linhas) {
    const k = l[dim];
    if (!mapa.has(k)) mapa.set(k, []);
    mapa.get(k)!.push(l);
  }
  return Array.from(mapa, ([id, lista]) => ({
    ...grupo(dim === "id" ? lista[0].nome : id, lista),
    linhas: lista,
    id,
    pessoas: new Set(lista.map((l) => l.id)).size,
    reservas: somar(lista.map((l) => l.reservas)),
  })).sort((a, b) => (b.pago ?? -Infinity) - (a.pago ?? -Infinity));
}
export function porVerba(linhas: Linha[]) {
  const rubricas = new Map<string, { valor: number; meses: Set<string>; pessoas: Set<string> }>();
  for (const l of linhas)
    for (const i of l.itens) {
      const item = rubricas.get(i.tipo) ?? { valor: 0, meses: new Set<string>(), pessoas: new Set<string>() };
      item.valor += cent(i.valor);
      item.meses.add(l.mes);
      item.pessoas.add(l.id);
      rubricas.set(i.tipo, item);
    }
  return Array.from(rubricas, ([nome, r]) => ({
    nome,
    valor: r.valor / 100,
    meses: r.meses.size,
    pessoas: r.pessoas.size,
  })).sort((a, b) => b.valor - a.valor);
}
export function periodoBI(chave: string, fim: string, primeiro: string) {
  const inicio =
    chave === "ano" ? fim.slice(0, 4) + "-01" : chave === "tudo" ? primeiro : moverMes(fim, 1 - Number(chave));
  return { inicio: inicio < primeiro ? primeiro : inicio, fim };
}
export function validarDia(d: string, hoje: string) {
  return dataValida(d) && d <= hoje;
}
