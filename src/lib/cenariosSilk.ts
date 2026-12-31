export type MesSilk = {
  mes: string;
  pago: number | null;
  salarios: number | null;
  adicionais: number | null;
  beneficios: number | null;
  extras: number | null;
  reservas: number | null;
  caixa: number | null;
  quadro: number;
  parcial: boolean;
};
export type EventoSilk = { data: string; nome: string; valor?: number };
export type HorizonteSilk = 30 | 60 | 90 | "dezembro";
export type HipotesesSilk = {
  pessoas: number;
  salarioNovo: number;
  reajuste: number;
  beneficio: number;
  extras: number;
  receita: number;
  variacao: number;
  avulsa: number;
};
export const inicialSilk: HipotesesSilk = {
  pessoas: 0,
  salarioNovo: 0,
  reajuste: 0,
  beneficio: 0,
  extras: 0,
  receita: 0,
  variacao: 0,
  avulsa: 0,
};
const moeda = (x: number) => Math.round(x * 100) / 100;
const valido = (x: number | null | undefined): x is number =>
  typeof x === "number" && Number.isFinite(x) && x >= 0;
const periodoValido = (s: string) => /^20\d\d-(0[1-9]|1[0-2])$/.test(s);
const dataValida = (s: string) =>
  /^20\d\d-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const cabecalho = "Origem;Competência;Empresa;Anexo;Receita (R$);Efetiva (%);DAS (R$)";
function centavos(v: string) {
  if (!/^(?:0|[1-9]\d{0,2}(?:\.\d{3})*|[1-9]\d*),\d{2}$/.test(v)) throw Error("Valor de receita inválido.");
  const n = Number(v.replace(/[.,]/g, ""));
  if (!Number.isSafeInteger(n)) throw Error("Receita fora do limite.");
  return n;
}

// Formato de src/lib/fiscal/painel.js do Painel. O CSV contém somente um mês.
// A receita Total já inclui valores que aguardam classificação tributária.
export function lerFiscalSilk(textos: string[], atuais: Record<string, number>, hoje: string, master: boolean) {
  if (!master) throw Error("Consulta exclusiva da Direção.");
  if (!textos.length || textos.length > 60 || !dataValida(hoje))
    throw Error("Confira a data e selecione de 1 a 60 arquivos.");
  const resultado = { ...atuais };
  for (const texto of textos) {
    if (texto.length > 64000) throw Error("Arquivo maior que o esperado.");
    const linhas = texto
      .replace(/^\uFEFF/, "")
      .trimEnd()
      .split(/\r?\n/);
    if (linhas.shift() !== cabecalho || linhas.length < 2)
      throw Error("Use o CSV mensal original da área Fiscal do Painel.");
    const vistos = new Set<string>();
    let periodo = "",
      total: number | null = null,
      detalhes = 0;
    for (const linha of linhas) {
      const campos = linha.split(";");
      const [origem, mes, empresa, anexo, valor] = campos;
      if (
        campos.length !== 7 ||
        empresa !== "Impresilk" ||
        !periodoValido(mes) ||
        mes > hoje.slice(0, 7) ||
        (periodo && periodo !== mes)
      )
        throw Error("Exporte um único mês da Impresilk por arquivo, sem consolidar empresas.");
      if (origem !== "Mubisys • estimativa" && !(origem === "A classificar" && anexo === "Pendente"))
        throw Error("Use dados do Mubisys sem simulação ou demonstração.");
      if (
        total !== null ||
        vistos.has(anexo) ||
        !["I", "II", "III", "IV", "V", "Pendente", "Sem receita", "Total"].includes(anexo)
      )
        throw Error("Linhas repetidas ou formato fiscal inesperado.");
      periodo = mes;
      vistos.add(anexo);
      if (anexo === "Total") total = centavos(valor);
      else detalhes += centavos(valor);
    }
    if (total === null || detalhes !== total || !Number.isSafeInteger(detalhes))
      throw Error("O total não confere com as linhas do arquivo.");
    if (Object.prototype.hasOwnProperty.call(resultado, periodo) && resultado[periodo] !== total / 100)
      throw Error(
        "Receitas divergentes em " + periodo + ". Confira o arquivo ou limpe a série antes de substituir.",
      );
    resultado[periodo] = total / 100;
  }
  return resultado;
}
export function razaoSilk(n: number | null, d: number | null) {
  return valido(n) && valido(d) && d > 0 ? (n / d) * 100 : null;
}
export function serieVofSilk(meses: MesSilk[], receitas: Record<string, number>, permitido: boolean) {
  return meses.map((m) => {
    const receita = permitido && valido(receitas[m.mes]) ? receitas[m.mes] : null;
    return {
      ...m,
      receita,
      caixa: permitido ? m.caixa : null,
      folhaPct: razaoSilk(m.pago, receita),
      caixaPct: razaoSilk(permitido ? m.caixa : null, receita),
      adicionaisPct: razaoSilk(m.adicionais, receita),
      porPessoa: razaoSilk(receita, m.quadro) === null ? null : receita! / m.quadro,
      media: razaoSilk(m.pago, m.quadro) === null ? null : m.pago! / m.quadro,
    };
  });
}

// Semanas corridas a partir de amanhã. Proporcional aos dias de cada mês civil.
function faixas(hoje: string, h: HorizonteSilk) {
  if (!dataValida(hoje)) return [];
  const d = new Date(hoje);
  const fim = h === "dezembro" ? Date.UTC(d.getUTCFullYear(), 11, 31) : +d + h * 86400000;
  const grupos = new Map<string, { mes: string; inicio: string; fim: string; dias: number; divisor: number }>();
  while (+d < fim) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dia = d.toISOString().slice(0, 10),
      mes = dia.slice(0, 7);
    const g = grupos.get(mes) ?? {
      mes,
      inicio: dia,
      fim: dia,
      dias: 0,
      divisor: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(),
    };
    g.dias++;
    g.fim = dia;
    grupos.set(mes, g);
  }
  return [...grupos.values()];
}
export function simularSilk(
  meses: MesSilk[],
  hoje: string,
  h: HorizonteSilk,
  s: HipotesesSilk,
  eventos: EventoSilk[],
) {
  const mesesBase = meses
    .filter((m) => periodoValido(m.mes) && m.mes < hoje.slice(0, 7) && !m.parcial && valido(m.pago))
    .sort((a, b) => b.mes.localeCompare(a.mes))
    .slice(0, 3);
  const media = (k: "pago" | "salarios" | "extras" | "reservas" | "beneficios") => {
    const valores = mesesBase.map((m) => m[k]);
    return valores.length && valores.every(valido)
      ? moeda(valores.reduce((a, b) => a + b, 0) / valores.length)
      : null;
  };
  const pago = media("pago"),
    salarios = media("salarios"),
    extras = media("extras"),
    reservas = media("reservas"),
    beneficios = media("beneficios");
  const parcelas = faixas(hoje, h);
  const inicio = parcelas[0]?.inicio,
    fim = parcelas.slice(-1)[0]?.fim ?? "";
  const agenda = eventos
    .filter((e) => dataValida(e.data) && e.data >= inicio && e.data <= fim)
    .sort((a, b) => a.data.localeCompare(b.data));
  const invalidos = eventos.filter((e) => !dataValida(e.data)).length;
  const faltantes = agenda.filter((e) => !valido(e.valor)).length;
  let erro = "";
  if (
    !Object.values(s).every((n) => Number.isFinite(n) && Math.abs(n) <= 99999999) ||
    !Number.isInteger(s.pessoas) ||
    s.pessoas < 0 ||
    s.pessoas > 999 ||
    s.salarioNovo < 0 ||
    s.reajuste < 0 ||
    s.reajuste > 1000 ||
    s.receita < 0 ||
    s.avulsa < 0 ||
    s.extras < -100 ||
    s.extras > 1000 ||
    s.variacao < -100 ||
    s.variacao > 1000
  )
    erro = "Confira os valores e percentuais do cenário.";
  else if (s.pessoas > 0 && s.salarioNovo <= 0) erro = "Informe o salário mensal de cada nova pessoa.";
  else if (s.reajuste && salarios === null) erro = "Faltam salários na série para calcular o reajuste.";
  else if (s.extras && extras === null) erro = "Faltam horas extras na série para aplicar a variação.";
  else if (s.beneficio < 0 && (beneficios === null || -s.beneficio > beneficios))
    erro = "A redução ultrapassa os benefícios documentados.";
  const delta = erro
    ? null
    : moeda(
        s.pessoas * s.salarioNovo +
          ((salarios ?? 0) * s.reajuste) / 100 +
          s.beneficio +
          ((extras ?? 0) * s.extras) / 100,
      );
  const mensal = delta === null || pago === null ? null : moeda(pago + delta);
  const receita = erro || !s.receita ? null : moeda(s.receita * (1 + s.variacao / 100));
  const serie = parcelas.map((p, i) => {
    const fracao = p.dias / p.divisor;
    const extrasAgenda = moeda(
      agenda.reduce((a, e) => a + (e.data.startsWith(p.mes) && valido(e.valor) ? e.valor : 0), 0),
    );
    const avulsa = i === 0 && !erro ? s.avulsa : 0;
    const antes = pago === null ? null : moeda(pago * fracao + extrasAgenda);
    const depois = mensal === null ? null : moeda(mensal * fracao + extrasAgenda + avulsa);
    return {
      ...p,
      antes,
      depois,
      extrasAgenda,
      avulsa,
      receita: receita === null ? null : moeda(receita * fracao),
    };
  });
  const acumulado = (k: "antes" | "depois" | "receita") =>
    serie.length && serie.every((p) => p[k] !== null) ? moeda(serie.reduce((a, p) => a + p[k]!, 0)) : null;
  const antes = acumulado("antes"),
    depois = acumulado("depois"),
    faturamento = acumulado("receita");
  return {
    mesesBase,
    pago,
    salarios,
    extras,
    reservas,
    beneficios,
    inicio,
    fim,
    agenda,
    faltantes,
    invalidos,
    erro,
    delta,
    mensal,
    serie,
    antes,
    depois,
    diferenca: antes === null || depois === null ? null : moeda(depois - antes),
    anual: delta === null ? null : moeda(delta * 12 + s.avulsa),
    faturamento,
    peso: razaoSilk(depois, faturamento),
  };
}
