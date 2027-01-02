import { useInicioFinanceiro } from "../NavegacaoFinanceira";
import { CentralPessoa, type InicioIndividual } from "./CentralPessoa";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  ChartColumn,
  ChevronDown,
  Download,
  EyeOff,
  LayoutGrid,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type { Pagamento } from "@/data/types";
import { formatDate, tempoDeCasa } from "@/lib/format";
import { competenciaLabel } from "@/lib/folha";
import { grupoDoItem, moverMes, type Base } from "@/lib/painelIndividual";
import { ehSocio } from "@/lib/societario";
import { dataValida, mesValido } from "@/lib/painelIndividual";
import { pagoNaFolha } from "@/lib/folhaDiariaCobertura";
import { comVerbasDasFichas } from "../adicionaisCaixa";
import { ComposicaoFolha } from "./ComposicaoFolha";
import { situacaoDiaria, type MesDiario } from "@/lib/folhaDiaria";
import { useCaixaAno } from "@/lib/useConsultaFolha";
import { useColecao } from "@/lib/store";
import { lerArmazem, gravarArmazem } from "@/lib/armazemLocal";
import { ehDecimo, type FonteGestao } from "@/lib/gestaoCustos";
import { Modal } from "@/components/ui/modal";
import { Avatar } from "@/components/ui/misc";
import {
  fonteAnalitica,
  anosCaixa,
  serieMeses,
  periodoBI,
  porVerba,
  porDimensao,
  rotulos,
  proporcao,
  resumoBI,
  decompor,
  somar,
  variacao,
  type Filtro,
  type Linha,
  type MesBI,
} from "@/lib/analisesSilk";
import { serieVofSilk, simularSilk, inicialSilk } from "@/lib/cenariosSilk";
import { exportarSilk } from "@/lib/saidaSilk";
import { Cenarios } from "./Cenarios";
import { Explorador } from "./Explorador";
import { Auditoria, categoriasCaixa, contasCaixa, conciliacao } from "./Caixa";
import {
  Cartao,
  Grade,
  Painel,
  Evolucao,
  Composicao,
  moeda,
  pct,
  titulos,
  contaNome,
  type Baixar,
  type Tabela,
} from "./Pecas";
import "./Dashboards.css";

type Props = {
  fonte: FonteGestao;
  historico: Pagamento[];
  sessao: string;
  master: boolean;
  comp: string;
  competencias: string[];
  hoje: string;
  esperada: string;
  diaria?: MesDiario[] | null;
  leitura: string;
  falha: boolean;
  nomeNivel: (id?: string | null) => string;
  abrirFicha: (id: string) => void;
  abrirAba: (s: string) => void;
  escolher: (s: string) => void;
  ocultar: (b: boolean) => void;
  oculto: boolean;
};
const modos = [
  "Executivo",
  "Folha",
  "Adicionais",
  "Por pessoa",
  "Setores",
  "Encargos",
  "V.O.F.",
  "Projeções",
  "Conciliação",
  "Personalizar",
  "Relatórios",
] as const;
type Modo = (typeof modos)[number];
const blocos = ["Produção", "Comercial", "Gestão e administrativo", "A classificar"];
const series = {
  pago: "Pago à equipe",
  salarios: "Salários",
  adiantamentos: "Adiantamentos",
  adicionais: "Adicionais",
  beneficios: "Benefícios",
  encargos: "Encargos",
  reservas: "Reservas CLT",
  realizado: "Registrado",
  extras: "Horas extras",
  decimo: "13º",
  outros: "Outras verbas",
};
const unica = (v: string[]) =>
  [...new Set(v.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
const mesesDoAno = (s: string) => s.slice(0, 4) + "-01";
function config(chave: string): Record<string, string> {
  try {
    const v = JSON.parse(lerArmazem(chave) || "{}");
    return Object.fromEntries(
      Object.entries(v).filter(([, valor]) => typeof valor === "string" && blocos.includes(valor)),
    ) as Record<string, string>;
  } catch {
    return {};
  }
}
function dadosFolha(meses: MesBI[], titulo: string): Tabela {
  return {
    titulo,
    colunas: [
      "Período",
      "Quadro",
      "Pagos",
      "Salários (R$)",
      "Adiant. (R$)",
      "Adicionais (R$)",
      "Benefícios (R$)",
      "Encargos (R$)",
      "Pago (R$)",
      "Registrado (R$)",
      "Reservas (R$)",
      "Cobertura",
    ],
    linhas: meses.map((m) => [
      m.mes,
      m.quadro,
      m.pagos,
      m.salarios,
      m.adiantamentos,
      m.adicionais,
      m.beneficios,
      m.encargos,
      m.pago,
      m.realizado,
      m.reservas,
      m.semValor ? "Sem lançamentos" : m.parcial ? "Parcial" : "Completa",
    ]),
  };
}
const formatos = ["pdf", "xlsx"] as const;
const visoes = ["área", "setor", "bloco", "empresa", "cargo"] as const;

export default function Dashboards(props: Props) {
  if (!props.sessao || !props.sessao.startsWith("ADMIN_RH:")) return <p role="alert">Consulta restrita ao RH.</p>;
  return <Central key={props.sessao + String(props.master)} {...props} />;
}
function Central({
  fonte,
  historico,
  sessao,
  master,
  comp,
  competencias,
  hoje,
  esperada,
  diaria,
  leitura,
  falha,
  nomeNivel,
  abrirFicha,
  abrirAba,
  escolher,
  ocultar,
  oculto,
}: Props) {
  const [individual,verIndividual]=useState<InicioIndividual>();
  const [modo, mudar] = useState<Modo>("Executivo");
  const painel = useInicioFinanceiro(modo, !!individual);
  // Abrir o mês de pagamento quando houver baixas datadas. Competências
  // históricas sem data de baixa continuam acessíveis já na primeira leitura.
  const [base, trocar] = useState<Base>(() => fonte.pagamentos.some(p =>
    p.pagoEm && dataValida(p.pagoEm) && p.pagoEm <= hoje && p.pagoEm.slice(0, 7) === comp && pagoNaFolha(p)
  ) ? "baixa" : "competencia");
  const primeiro = competencias.filter(mesValido).sort()[0] || comp;
  const [periodo, ajustar] = useState(() => periodoBI("1", comp, primeiro));
  const [janela, atalho] = useState("1");
  const [f, filtrar] = useState<Filtro>({});
  const [mais, expandir] = useState(false);
  const [dialogo, abrir] = useState<Tabela>();
  const [receitas, aoImportar] = useState<Record<string, number>>({});
  const [alerta, avisar] = useState("");
  const [dim, agrupar] = useState<(typeof visoes)[number]>("setor");
  const [anoAnterior, compararAno] = useState(false);
  const codigo = "impresilk.rh.silk.grupos." + encodeURIComponent(sessao);
  const [mapa, mapear] = useState(() => config(codigo));
  const [retrato, trocarRetrato] = useState(false);
  const ferias = useColecao("ferias").items;
  const movimentos = useColecao("movimentacoes").items;
  const contratos = useColecao("freelancers").items;
  const { inicio, fim } = periodo;
  const ano = Number(fim.slice(0, 4));
  const a = useCaixaAno(ano, sessao),
    b = useCaixaAno(ano - 1, sessao);
  const diario = diaria?.length ? situacaoDiaria(diaria) : null;
  const erro =
    a.erro || b.erro || !diario || diario.estado !== "Consulta concluída" || falha || leitura !== "pronta";
  const dados = useMemo(() => [...(a.dados ?? []), ...(b.dados ?? [])], [a.dados, b.dados]);
  const todas = useMemo(
    () => comVerbasDasFichas([
      ...anosCaixa(ano - 1, hoje, esperada, dados, historico),
      ...anosCaixa(ano, hoje, esperada, dados, historico),
    ], historico),
    [ano, hoje, esperada, dados, historico],
  );
  const criar = useMemo(
    () => fonteAnalitica(fonte, base, hoje, dados, historico, nomeNivel, mapa),
    [fonte, base, hoje, dados, historico, nomeNivel, mapa],
  );
  const disponiveis = useMemo(
    () => serieMeses(primeiro, hoje.slice(0, 7)).flatMap((s) => criar(s).linhas),
    [primeiro, hoje, criar],
  );
  const visiveis = useMemo(() => serieMeses(inicio, fim), [inicio, fim]);
  const consulta = useMemo(() => {
    const min = moverMes(inicio, -Math.max(12, visiveis.length));
    return serieMeses(min, fim).map((s) => criar(s, f));
  }, [inicio, fim, visiveis, criar, f]);
  const periodoMeses = consulta.slice(-visiveis.length);
  const horizonte = visiveis.length === 1 ? consulta.slice(-12) : periodoMeses;
  const antFim = moverMes(fim, anoAnterior ? -12 : -visiveis.length);
  const anterior = consulta.filter((m) => m.mes <= antFim).slice(-visiveis.length);
  const selecionado = resumoBI(periodoMeses),
    ant = resumoBI(anterior);
  const { linhas } = selecionado;
  const qtd = Object.values(f).filter(Boolean).length;
  const apenasCaixa = modo === "Conciliação";
  const empresaInteira = !qtd || apenasCaixa;
  const caixa = todas.filter((m) => m.mes >= inicio && m.mes <= fim);
  const cx = caixa.map(decompor);
  const totalCaixa = somar(cx.map((c) => c.caixa));
  const possivel = caixa.length === visiveis.length && caixa.every((m) => m.base);
  const comparavel = !(
    erro ||
    a.lendo ||
    b.lendo ||
    selecionado.parcial ||
    ant.parcial ||
    (anoAnterior && visiveis.length > 12)
  );
  const varPago = variacao(selecionado.pago, ant.pago, !comparavel);
  const pessoas = porDimensao(linhas, "id");
  const setores = porDimensao(linhas, dim === "área" ? "area" : dim);
  const verbas = porVerba(linhas);
  const semCorte = !!(f.conta || f.verba || f.origem || f.dia);
  const dadosVof = periodoMeses.map((m) => ({
    ...m,
    parcial: erro || m.parcial || m.semValor,
    salarios: somar([m.salarios, m.adiantamentos]),
    caixa: empresaInteira ? (cx.find((x) => x.mes === m.mes)?.caixa ?? null) : null,
  }));
  const autorizada = master && empresaInteira;
  const receita =
    autorizada && visiveis.every((m) => receitas[m] != null) ? somar(visiveis.map((m) => receitas[m])) : null;
  const leituraRecente = diaria
    ?.map((m) => m.concluidaEm || "")
    .filter(Boolean)
    .sort()
    .pop();
  const carimbo = leituraRecente
    ? "Última conclusão " +
      new Date(leituraRecente).toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "America/Sao_Paulo",
      }) +
      " BRT"
    : "Conclusão não informada";
  const idAtivo = new Set(linhas.map((l) => l.id));
  const agenda = [
    ...ferias
      .filter(
        (x) =>
          x.dataInicio &&
          x.dataInicio >= hoje &&
          idAtivo.has(x.colaboradorId) &&
          /agendada|andamento/i.test(x.status),
      )
      .map((x) => ({
        data: x.dataInicio!,
        nome: "Férias · " + linhas.find((l) => l.id === x.colaboradorId)?.nome,
      })),
    ...(!qtd
      ? contratos
          .filter((x) => x.situacao === "ativo" && x.contratoFim && x.contratoFim >= hoje)
          .map((x) => ({ data: x.contratoFim!, nome: "Vencimento de contrato de freelancer" }))
      : []),
    ...(!qtd
      ? fonte.colaboradores
          .filter((c) => c.dataAdmissao && c.dataAdmissao > hoje && !ehSocio(c))
          .map((c) => ({ data: c.dataAdmissao!, nome: "Admissão prevista" }))
      : []),
  ];
  const filtrosAtivos = (Object.keys(rotulos) as (keyof Filtro)[]).filter((k) => f[k]);
  const periodoTexto = competenciaLabel(inicio) + (fim !== inicio ? " a " + competenciaLabel(fim) : "");
  const nomeFiltros = filtrosAtivos
    .map(
      (k) =>
        rotulos[k] +
        " " +
        (k === "pessoa" ? disponiveis.find((l) => l.id === f.pessoa)?.nome || "Ficha selecionada" : f[k]),
    )
    .join(" · ");
  const origem =
    base === "competencia"
      ? "Folha por vencimento, dia 16 ao dia 15 seguinte"
      : "Equipe por data de baixa comprovada";
  const exportavel = useRef(true);
  useEffect(() => {
    exportavel.current = !oculto;
    return () => {
      exportavel.current = false;
    };
  }, [oculto]);
  const baixar: Baixar = async (titulo, colunas, linhas, formato) => {
    if (!exportavel.current || oculto || !linhas.length) return;
    try {
      const empresa =
        apenasCaixa ||
        /caixa|títulos no mesmo corte|plano no corte|baixas|sem ficha|fora de pessoal|conferida|a conferir|composição do caixa/i.test(
          titulo,
        );
      const mesesDaTabela =
        colunas[0] === "Mês" || colunas[0] === "Período"
          ? unica(linhas.map((l) => String(l[0])).filter(mesValido))
          : [];
      const recorte = /^\d{4}-\d{2} · pessoas/.test(titulo)
        ? titulo.slice(0, 7)
        : mesesDaTabela.length
          ? mesesDaTabela[0] + (mesesDaTabela.length > 1 ? " a " + mesesDaTabela[mesesDaTabela.length - 1] : "")
          : periodoTexto;
      await exportarSilk(
        {
          titulo,
          periodo: recorte,
          filtros: empresa ? "Impresilk · grupo de pessoal" : nomeFiltros || "Toda a equipe",
          colunas,
          linhas,
          origem: (empresa ? "Caixa do Mubisys por pagamento" : origem) + " · " + carimbo,
          ressalvas: [
            ...(selecionado.parcial && !empresa ? ["Período parcial. Ausências não representam zero."] : []),
            ...(erro ? ["Última cópia disponível. Atualização pendente."] : []),
            ...(empresa && (!possivel || caixa.some((c) => c.divergente || c.anterior))
              ? ["Cobertura parcial ou divergente. Confira o corte."]
              : []),
            ...(colunas.includes("Detalhe (R$)") ? [
              "Some apenas a coluna Valor. Detalhe mostra as baixas de adicionais já consideradas ou em comparação. (RH) identifica o tipo da ficha confirmada.",
            ] : []),
            "Caixa e folha são leituras separadas. Lotação referente ao cadastro disponível. Valores em reais.",
          ],
        },
        formato,
      );
      avisar("Arquivo gerado com a seleção exibida.");
    } catch {
      avisar("Não foi possível gerar o relatório. Tente novamente.");
    }
  };
  const tabelaEquipe = (titulo: string, ls: Linha[]) => {
    const gs = porDimensao(ls, "id");
    return {
      titulo,
      colunas: [
        "Pessoa e ID",
        "Setor",
        "Contrato",
        "Pago (R$)",
        "Adicionais (R$)",
        "Benefícios (R$)",
        "Encargos (R$)",
        "Rateio (R$)",
        "Registrado (R$)",
        "Reservas (R$)",
      ],
      linhas: gs.map((g) => [
        g.nome,
        g.linhas[0].setor,
        g.linhas[0].contrato,
        g.pago,
        g.adicionais,
        g.beneficios,
        g.encargos,
        g.rateio,
        g.realizado,
        g.reservas,
      ]),
      selecionar: (i: number) => abrir(titulos(gs[i].linhas, gs[i].nome)),
    };
  };
  const abrirMes = (mes: string) => {
    const l = consulta.find((d) => d.mes === mes);
    if (l) abrir(tabelaEquipe(mes + " · pessoas", l.linhas));
  };
  const grupos = {
    titulo: "Custos por " + dim,
    colunas: [
      "Grupo",
      "Pessoas",
      "Pago (R$)",
      "Adicionais (R$)",
      "Benefícios (R$)",
      "Extras (R$)",
      "Custo registrado (R$)",
      "Média por pessoa (R$)",
      "Participação no pago (%)",
    ],
    linhas: setores.map((g) => [
      g.nome,
      g.pessoas,
      g.pago,
      g.adicionais,
      g.beneficios,
      somar(g.linhas.map((l) => l.extras)),
      g.realizado,
      g.realizado == null ? null : g.realizado / g.pessoas,
      proporcao(g.pago, selecionado.pago),
    ]),
    selecionar: (i: number) => abrir(tabelaEquipe(setores[i].nome, setores[i].linhas)),
  };
  const abrirVerba = (k: string) =>
    abrir(
      titulos(
        linhas.map((l) => ({ ...l, itens: l.itens.filter((i) => i.tipo === k) })),
        k,
      ),
    );
  const categorias = {
    titulo: "Composição dos lançamentos",
    colunas: ["Verba", "Pessoas", "Meses", "Valor (R$)"],
    linhas: verbas.map((v) => [v.nome, v.pessoas, v.meses, v.valor]),
    selecionar: (i: number) => abrirVerba(verbas[i].nome),
  };
  const adicionais = linhas.map((l) => ({
    ...l,
    itens: l.itens.filter(
      (i) => !ehDecimo(i.tipo) && (/^honorários?/i.test(i.tipo) || grupoDoItem(i.tipo) === "adicionais"),
    ),
  }));
  const adicionaisTipos = porVerba(adicionais);
  const extraTab = {
    ...categorias,
    titulo: "Adicionais por categoria",
    linhas: adicionaisTipos.map((v) => [v.nome, v.pessoas, v.meses, v.valor]),
    selecionar: (i: number) => abrirVerba(adicionaisTipos[i].nome),
  };
  const encargos = {
    titulo: "Reservas e encargos por vínculo",
    colunas: [
      "Mês",
      "Pessoa e ID",
      "Contrato",
      "Base CLT (R$)",
      "FGTS estimado (R$)",
      "13º est. (R$)",
      "Férias est. (R$)",
      "Reservas (R$)",
      "Encargos registrados (R$)",
      "Custo registrado (R$)",
    ],
    linhas: linhas.map((l) => [
      l.mes,
      l.nome,
      l.contrato,
      l.detalheReserva?.bruto ?? null,
      l.detalheReserva?.fgts ?? null,
      l.detalheReserva?.decimoTerceiro ?? null,
      l.detalheReserva?.ferias ?? null,
      l.reservas,
      l.encargos,
      l.realizado,
    ]),
    selecionar: (i: number) => abrir(titulos([linhas[i]])),
  };
  const vof = serieVofSilk(dadosVof, receitas, autorizada);
  const proj = simularSilk([], hoje, 90, inicialSilk, agenda);
  const comparativo = {
    titulo: "Comparativo anual",
    colunas: [
      "Ano",
      "Meses com base",
      "Pago (R$)",
      "Adicionais (R$)",
      "Registrado (R$)",
      "Reservas (R$)",
      "Cobertura",
    ],
    linhas: unica(periodoMeses.map((m) => m.mes.slice(0, 4))).map((a) => {
      const ms = periodoMeses.filter((m) => m.mes.startsWith(a)),
        r = resumoBI(ms);
      return [
        a,
        ms.filter((m) => !m.semValor).length,
        r.pago,
        r.adicionais,
        r.realizado,
        r.reservas,
        r.parcial || ms.length !== 12 ? "Parcial" : "Completa",
      ];
    }),
  };
  const tabelaMes = {
    ...dadosFolha(periodoMeses, "Folha mensal"),
    selecionar: (i: number) => abrirMes(periodoMeses[i].mes),
  };
  const relatorios: Tabela[] = [
    {
      ...dadosFolha(periodoMeses, "Executivo da Direção"),
      nota: "Totais de pessoal por período, sem somar o caixa à folha.",
    },
    tabelaMes,
    tabelaEquipe("Individual", linhas),
    extraTab,
    grupos,
    encargos,
    comparativo,
    {
      titulo: "Folha e faturamento",
      colunas: ["Mês", "Pago (R$)", "Receita (R$)", "Folha (%)", "Caixa (%)", "Por pessoa (R$)", "Cobertura"],
      linhas: vof.map((m) => [
        m.mes,
        m.pago,
        m.receita,
        m.folhaPct,
        m.caixaPct,
        m.porPessoa,
        m.parcial ? "Parcial" : "Consultar corte fiscal",
      ]),
    },
    ...(!qtd ? [conciliacao(caixa), contasCaixa(caixa, "", abrir)] : []),
    titulos(linhas),
    {
      titulo: "Planejamento financeiro · agenda de 90 dias",
      colunas: ["Data", "Evento", "Valor confirmado (R$)"],
      linhas: proj.agenda.map((e) => [formatDate(e.data), e.nome, e.valor ?? null]),
    },
  ];
  const acao = (m: Modo) => {
    abrir(undefined);
    avisar("");
    if (m === "Conciliação" && janela === "dia") {
      atalho("1");
      campo("dia", "");
    }
    mudar(m);
  };
  const campo = (k: keyof Filtro, v: string) => filtrar((x) => ({ ...x, [k]: v }));
  const escolherBase = (nova: Base) => {
    if (nova === base) return;
    trocar(nova);
    if (f.dia) {
      atalho("1");
      campo("dia", "");
    }
  };
  const selecao = (k: keyof Filtro) => {
    const nomes = unica(disponiveis.map((l) => l.id))
      .map((id) => [id, disponiveis.find((l) => l.id === id)!.nome])
      .sort((a, b) => a[1].localeCompare(b[1]));
    const opcoes =
      k === "pessoa"
        ? nomes
        : (k === "situacao"
            ? ["Sem desligamento", "Desligados", "Com pagamento", "Sem pagamento", "Fora do quadro"]
            : k === "dia"
              ? []
              : k === "verba" || k === "conta" || k === "origem"
                ? unica(disponiveis.flatMap((l) => l.itens.map((i) => (k === "verba" ? i.tipo : i[k]))))
                : unica(disponiveis.map((l) => l[k]))
          ).map((x) => [x, x]);
    return (
      <label key={k}>
        {rotulos[k]}
        <select value={f[k] || ""} onChange={(e) => campo(k, e.target.value)}>
          <option value="">Todos</option>
          {opcoes.map(([v, n]) => (
            <option value={v} key={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
    );
  };
  const trocarPeriodo = (v: string) => {
    const hojeMes = hoje.slice(0, 7);
    const alvo = v === "dia" || v === "mes" ? hojeMes : fim;
    if (v === "tudo") compararAno(false);
    ajustar(periodoBI(v === "dia" || v === "mes" ? "1" : v, alvo, primeiro));
    atalho(v);
    if (v === "dia") trocar("baixa");
    campo("dia", v === "dia" ? hoje : "");
  };
  const alertaCaixa = caixa.filter((m) => m.divergente).length;
  const deltas = porVerba(ant.linhas);
  const diferencas = unica([...verbas, ...deltas].map((v) => v.nome))
    .map((nome) => ({
      nome,
      delta:
        (verbas.find((v) => v.nome === nome)?.valor ?? 0) - (deltas.find((v) => v.nome === nome)?.valor ?? 0),
    }))
    .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
  const alertaFolha = periodoMeses.filter((m) => m.parcial || m.semValor).length;
  const ponto = horizonte.map((m) => ({
    mes: m.mes,
    parcial: erro || m.parcial || m.semValor,
    pago: m.pago,
    salarios: m.salarios,
    adiantamentos: m.adiantamentos,
    extras: m.extras,
    adicionais: m.adicionais,
    beneficios: m.beneficios,
    encargos: m.encargos,
    reservas: m.reservas,
    realizado: m.realizado,
    decimo: m.decimo,
    outros: m.outros,
  }));
  const selecionada = linhas.find((l) => l.id === f.pessoa);
  const abrirPessoa = (id: string) => {
    campo("pessoa", id);
    acao("Por pessoa");
  };
  const avisos = erro
    ? "Última cópia · conferir atualização"
    : a.lendo
      ? "Atualizando"
      : alertaFolha
        ? "Folha parcial"
        : "Consulta concluída";
  const kpisPessoa = (
    <div className="sf-kpis">
      <Cartao
        titulo="Pago à equipe"
        valor={moeda(selecionado.pago)}
        nota={
          !varPago
            ? selecionado.pagos + " pessoas com pagamento"
            : moeda(varPago.valor) + " · " + pct(varPago.pct)
        }
        serie={horizonte.map((m) => m.pago)}
        abrir={() => abrir(tabelaEquipe("Pagamentos por pessoa", linhas))}
      />
      <Cartao
        titulo="Pessoas no quadro"
        cor={1}
        valor={String(selecionado.quadro)}
        nota={
          "Último mês · " +
          periodoMeses.reduce((s, m) => s + m.admitidos, 0) +
          " entradas e " +
          periodoMeses.reduce((s, m) => s + m.saidas, 0) +
          " saídas"
        }
        serie={horizonte.map((m) => m.quadro)}
        abrir={() =>
          abrir(
            tabelaEquipe(
              "Quadro no mês final",
              periodoMeses[periodoMeses.length - 1].linhas.filter((l) => l.quadro),
            ),
          )
        }
      />
      <Cartao
        titulo="Registrado com rateio"
        cor={2}
        valor={moeda(selecionado.realizado)}
        nota={"Pago por pessoa · " + moeda(selecionado.media)}
        serie={horizonte.map((m) => m.realizado)}
        abrir={() => abrir(grupos)}
      />
      <Cartao
        titulo="Reservas estimadas"
        cor={3}
        valor={moeda(selecionado.reservas)}
        nota={
          "CLT explícito · " +
          pessoas.filter((p) => p.linhas[0].contrato === "A confirmar").length +
          " a confirmar"
        }
        serie={horizonte.map((m) => m.reservas)}
        abrir={() => acao("Encargos")}
      />
    </div>
  );
  if(individual)return <CentralPessoa inicio={individual} voltar={()=>verIndividual(undefined)} sessao={sessao} comp={fim}
    primeiro={primeiro} hoje={hoje} fonte={fonte} historico={historico} atual={a} anterior={b} base={base}
    oculto={oculto} ocultar={ocultar} falha={falha||leitura!=="pronta"}/>;
  if (oculto)
    return (
      <div className="sf">
        <section className="sf-panel sf-row">
          <h3>Modo reunião · valores e pessoas ocultos</h3>
          <button onClick={() => ocultar(false)}>Mostrar painel</button>
        </section>
      </div>
    );

  const limites = (k: "inicio" | "fim", s: string) => {
    if (!mesValido(s) || s < primeiro || s > hoje.slice(0, 7)) return;
    compararAno(false);
    ajustar(k === "inicio" ? { inicio: s, fim: s > fim ? s : fim } : { inicio: s < inicio ? s : inicio, fim: s });
    atalho("personalizado");
    campo("dia", "");
  };
  const abrirContas = (categoria = "") => {
    const tabela = contasCaixa(caixa, categoria, abrir);
    abrir({ ...tabela, titulo: "Caixa · " + tabela.titulo });
  };
  const anoAte = todas.filter((x) => x.mes >= mesesDoAno(fim) && x.mes <= fim);
  const ultimas = todas
    .filter((x) => x.mes <= fim)
    .slice(-12)
    .map(decompor);
  const cobertura = cx.filter((c) => c.caixa != null).length;
  const ult = caixa[caixa.length - 1];
  const pares = cx.filter((x) => x.diferenca != null).length;
  const variacoesConta = caixa
    .flatMap((x) => x.comparacao)
    .reduce((map, a) => {
      if (a.titulos != null) map.set(a.codigo, (map.get(a.codigo) || 0) + a.plano - a.titulos);
      return map;
    }, new Map<string, number>());
  const principais = [...variacoesConta]
    .filter(([, v]) => v)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, 3);
  const listaPessoas = {
    ...tabelaEquipe("Equipe do período", linhas),
    selecionar: (i: number) => abrirPessoa(pessoas[i].id),
  };
  const grafico = (v: string[]) => (
    <Evolucao key={modo} pontos={ponto} variaveis={series} iniciais={v} abrir={abrirMes} />
  );
  const projecao = consulta
    .slice(-12)
    .map((m) => ({
      ...m,
      parcial: erro || m.parcial || m.semValor,
      salarios: somar([m.salarios, m.adiantamentos]),
      caixa: null,
    }));
  const selecaoData = (k: "inicio" | "fim") => (
    <label>
      {k === "inicio" ? "De" : "Até"}
      <input
        type="month"
        min={primeiro}
        max={hoje.slice(0, 7)}
        value={periodo[k]}
        onChange={(e) => limites(k, e.target.value)}
      />
    </label>
  );
  const quadro = selecionada?.pessoa;
  const equipe = () => {
    if (competencias.includes(fim)) escolher(fim);
  };
  const anual = anoAte.map(decompor);
  const parcialCaixa = !possivel || caixa.some((c) => c.anterior) || !!a.erro;
  const riscos = caixa.flatMap((x) => x.baixas).filter((x) => x.situacao === "A conferir").length;
  const comparacao = anterior.length
    ? competenciaLabel(anterior[0].mes) + (anterior.length > 1 ? " a " + competenciaLabel(antFim) : "")
    : "Sem histórico";
  return (
    <div ref={painel} className={"sf sf-main" + (retrato ? " sf-focus" : "")}>
      <header className="sf-header">
        <div>
          <div className="sf-tag">
            <Activity size={14} /> FINANCEIRO DO RH
          </div>
          <h2>{modo === "Executivo" ? "Visão executiva" : modo}</h2>
          <p>
            {periodoTexto} · {avisos} · {carimbo}
          </p>
        </div>
        <div className="sf-row">
          <button
            onClick={() => {
              a.atualizar();
              b.atualizar();
            }}
            disabled={a.lendo || b.lendo}
          >
            <RefreshCw size={15} />
            Atualizar caixa
          </button>
          <button
            onClick={() => {
              trocarRetrato(false);
              abrir(undefined);
              ocultar(true);
            }}
          >
            <EyeOff size={15} />
            Ocultar valores
          </button>
          <button onClick={() => trocarRetrato(!retrato)} aria-pressed={retrato}>
            <LayoutGrid size={15} />
            {retrato ? "Sair da apresentação" : "Apresentar"}
          </button>
        </div>
      </header>
      <label className="sf-mobile-nav">
        Dashboard
        <select value={modo} onChange={(e) => acao(e.target.value as Modo)}>
          {modos.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <nav className="sf-nav" aria-label="Dashboards financeiros">
        {modos.map((m) => (
          <button key={m} aria-current={m === modo ? "page" : undefined} onClick={() => acao(m)}>
            {m}
          </button>
        ))}
      </nav>
      <section className="sf-panel sf-filters">
        <div className="sf-row">
          <label>
            Período
            <select value={janela} onChange={(e) => trocarPeriodo(e.target.value)}>
              {[
                ["1", "Mês selecionado"],
                ["dia", "Hoje · baixas"],
                ["mes", "Este mês"],
                ["3", "Últimos 3 meses"],
                ["6", "Últimos 6 meses"],
                ["12", "Últimos 12 meses"],
                ["ano", "Ano até o mês"],
                ["tudo", "Todo o histórico"],
              ]
                .filter(([k]) => !apenasCaixa || k !== "dia")
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              <option disabled value="personalizado">
                Personalizado
              </option>
            </select>
          </label>
          {selecaoData("inicio")}
          {selecaoData("fim")}
          {!apenasCaixa && (
            <>
              <label>
                Base da equipe
                <select
                  value={base}
                  onChange={(e) => escolherBase(e.target.value as Base)}
                >
                  <option value="competencia">Competência · 16 a 15</option>
                  <option value="baixa">Pagamento · baixa</option>
                </select>
              </label>
              <label>
                Comparar com
                <select
                  value={anoAnterior ? "ano" : "anterior"}
                  onChange={(e) => compararAno(e.target.value === "ano")}
                >
                  <option value="anterior">Período anterior</option>
                  <option value="ano" disabled={visiveis.length > 12}>
                    Mesmo período há 1 ano
                  </option>
                </select>
              </label>
              <button aria-expanded={mais} onClick={() => expandir(!mais)}>
                <SlidersHorizontal size={15} />
                Filtros {qtd || ""}
                <ChevronDown size={14} />
              </button>
            </>
          )}
          {!!qtd && (
            <button
              onClick={() => {
                filtrar({});
                if (janela === "dia") atalho("1");
              }}
            >
              Limpar filtros
            </button>
          )}
        </div>
        {!apenasCaixa && mais && (
          <div className="sf-grid">
            {(Object.keys(rotulos) as (keyof Filtro)[]).filter((k) => k !== "dia").map(selecao)}
          </div>
        )}
        {apenasCaixa ? (
          <p className="sf-note">
            Caixa da Impresilk por mês de pagamento. A conciliação considera a empresa inteira e mantém os filtros
            de pessoas para sua volta.
          </p>
        ) : (
          <>
            {!!qtd && (
              <div className="sf-row">
                {filtrosAtivos.map((k) => (
                  <button
                    key={k}
                    onClick={() => {
                      campo(k, "");
                      if (k === "dia") atalho("1");
                    }}
                  >
                    {rotulos[k]} · {k === "pessoa" ? disponiveis.find((l) => l.id === f.pessoa)?.nome : f[k]} ×
                  </button>
                ))}
              </div>
            )}
            <p className="sf-note">
              {origem}. {qtd ? "O caixa global fica separado em Conciliação. " : ""}
              {semCorte ? "Recorte de títulos sem rateios e reservas. " : ""}Lotação e vínculo conforme a ficha
              disponível.{" "}
              {visiveis.length === 1 ? "Os gráficos de evolução mostram os 12 meses até a seleção." : ""}
            </p>
          </>
        )}
      </section>
      {(erro || diario?.atrasada || alerta) && (
        <p className="sf-notice" role="status">
          {alerta}{" "}
          {erro
            ? "Atualização pendente. " +
              (a.erro || b.erro
                ? "Falha ao consultar o caixa. Tente atualizar."
                : "Confira a sincronização na área de importação.")
            : ""}{" "}
          {diario?.atrasada ? "A última leitura do Mubi está atrasada." : ""}
        </p>
      )}
      {modo === "Executivo" && !qtd && (
        <>
          <div className="sf-row">
            <h3>Caixa de pessoal · Impresilk</h3>
            <span className="sf-note">
              {ult?.base ? "Até " + formatDate(ult.base.ate) : "Aguardando base"} · {cobertura} de{" "}
              {visiveis.length} {visiveis.length === 1 ? "mês" : "meses"} {parcialCaixa ? "· parcial" : ""}
            </span>
          </div>
          <div className="sf-kpis">
            <Cartao
              titulo="Total pago no caixa"
              valor={moeda(totalCaixa)}
              nota={"Grupo 2.1 · " + (parcialCaixa ? "base parcial" : "pagamentos")}
              serie={ultimas.map((x) => x.caixa)}
              abrir={() => abrirContas()}
            />
            {(["salariosCaixa", "adicionaisCaixa", "outras"] as const).map((k, i) => (
              <Cartao
                key={k}
                titulo={categoriasCaixa[i]}
                cor={i + 1}
                valor={moeda(somar(cx.map((x) => x[k])))}
                nota={pct(proporcao(somar(cx.map((x) => x[k])), totalCaixa)) + " do caixa"}
                serie={ultimas.map((x) => x[k])}
                abrir={() => abrirContas(categoriasCaixa[i])}
              />
            ))}
          </div>
          <section className="sf-ribbon">
            <div>
              <b>
                Acumulado de {ano} · {moeda(somar(anual.map((x) => x.caixa)))}
              </b>
              <p>
                {anual.filter((x) => x.caixa != null).length} de {Number(fim.slice(-2))} meses até a seleção. O
                caixa inclui gastos coletivos. Não some à folha.
              </p>
            </div>
            <button
              onClick={() => {
                trocarPeriodo("ano");
                acao("Conciliação");
              }}
            >
              Ver acumulado <ArrowUpRight size={15} />
            </button>
          </section>
          <button className="sf-status" onClick={() => acao("Conciliação")}>
            <span>
              <b>Plano menos títulos no mesmo corte · {moeda(somar(cx.map((x) => x.diferenca)))}</b>
              <small>
                {pares} {pares === 1 ? "mês comparável" : "meses comparáveis"} · {alertaCaixa} com diferença por
                conta · {riscos} {riscos === 1 ? "baixa" : "baixas"} a conferir
              </small>
              {!!principais.length && (
                <small>{principais.map(([c, v]) => contaNome(c) + " " + moeda(v / 100)).join("  ·  ")}</small>
              )}
            </span>
            <span>
              Explicar diferenças <ArrowUpRight size={15} />
            </span>
          </button>
        </>
      )}
      {["Executivo", "Folha", "Setores", "Por pessoa", "Encargos", "Adicionais"].includes(modo) && (
        <>
          <div className="sf-row">
            <h3>{base === "baixa" ? "Pagamentos identificados" : "Folha da equipe"}</h3>
            <span className="sf-note">
              {alertaFolha
                ? alertaFolha === 1
                  ? "1 mês parcial ou sem dados"
                  : alertaFolha + " meses parciais ou sem dados"
                : "Período com cobertura"}{" "}
              · {selecionado.pagos} pessoas com pagamento
            </span>
          </div>
          {kpisPessoa}
          {["Executivo", "Folha"].includes(modo) && (
            <section className="sf-panel sf-insights">
              <h3>
                <Sparkles size={16} /> O que mudou
              </h3>
              <p>
                {varPago
                  ? "Variação de " +
                    moeda(varPago.valor) +
                    " (" +
                    pct(varPago.pct) +
                    ") frente a " +
                    comparacao +
                    "."
                  : "Comparação com " + comparacao + " suspensa até haver duas bases completas."}
              </p>
              {varPago && (
                <div className="sf-row">
                  {diferencas
                    .filter((d) => Math.abs(d.delta) >= 0.005)
                    .slice(0, 3)
                    .map((d) => (
                      <button
                        key={d.nome}
                        onClick={() =>
                          abrir(
                            titulos(
                              [...ant.linhas, ...linhas].map((l) => ({
                                ...l,
                                itens: l.itens.filter((i) => i.tipo === d.nome),
                              })),
                              d.nome + " · dois períodos",
                            ),
                          )
                        }
                      >
                        {d.nome} {d.delta > 0 ? "+" : ""}
                        {moeda(d.delta)}
                      </button>
                    ))}
                </div>
              )}
              <div className="sf-row">
                <button
                  onClick={() =>
                    abrir({
                      ...dadosFolha([...anterior, ...periodoMeses], "Períodos comparados"),
                      selecionar: (i) => abrirMes([...anterior, ...periodoMeses][i].mes),
                    })
                  }
                >
                  Ver comparação
                </button>
                <button
                  onClick={() =>
                    abrir(
                      tabelaEquipe(
                        "Quadro sem pagamento em pelo menos um mês",
                        linhas.filter((l) => l.faltas),
                      ),
                    )
                  }
                >
                  Ver lacunas por pessoa
                </button>
                {autorizada && (
                  <button onClick={() => acao("V.O.F.")}>
                    {receita != null && comparavel
                      ? "Pago / receita · " + pct(proporcao(selecionado.pago, receita))
                      : "Comparar com faturamento"}
                  </button>
                )}
              </div>
            </section>
          )}
        </>
      )}
      {modo === "Executivo" && (
        <>
          <ComposicaoFolha
            base={base} periodo={f.dia ? formatDate(f.dia) : periodoTexto}
            linhas={linhas} verbas={verbas} parcial={selecionado.parcial || erro}
            dia={!!f.dia} trocar={escolherBase} abrirVerba={abrirVerba} abrir={abrir}
            verCaixa={empresaInteira && cobertura > 0 ? () => abrirContas() : undefined}
          />
          {grafico(["pago", "adicionais"])}
          <Grade dados={grupos} baixar={baixar} limite={6} />
          <div className="sf-row">
            <h3>Origem dos dados</h3>
            <span>{diario?.estado || "Situação diária indisponível"}</span>
            <button onClick={() => acao("Conciliação")}>Conciliação</button>
            <button
              onClick={() => {
                equipe();
                abrirAba("sync");
              }}
            >
              Importação e conferência
            </button>
          </div>
        </>
      )}
      {modo === "Folha" && (
        <>
          {grafico(["salarios", "adiantamentos", "adicionais", "beneficios"])}
          <Grade dados={tabelaMes} baixar={baixar} />
          <Grade dados={comparativo} baixar={baixar} />
          <Grade dados={categorias} baixar={baixar} />
          <Grade dados={titulos(linhas)} baixar={baixar} />
        </>
      )}
      {modo === "Adicionais" && (
        <>
          <div className="sf-panel">
            <div className="sf-row">
              <h3>Adicionais nas fichas · {moeda(somar(adicionaisTipos.map(v => v.valor)))}</h3>
              {empresaInteira && cobertura > 0 &&
                <button type="button" onClick={() => abrirContas("Adicionais")}>Ver conta 2.1.14 por verba</button>}
            </div>
            <p className="sf-note">{origem}. As horas extras já estão incluídas nos adicionais.
              O caixa segue as contas do Mubi e pode incluir pagamentos sem ficha. O 13º tem categoria própria.</p>
          </div>
          <div className="sf-split">
            {grafico(["adicionais", "extras"])}
            <Composicao titulo="Adicionais · composição" itens={adicionaisTipos} abrir={abrirVerba} />
          </div>
          <Grade dados={extraTab} baixar={baixar} />
          <Painel
            titulo="Adicionais por pessoa e mês"
            nota="A intensidade mostra a participação no maior valor mensal do recorte. Abra uma célula para conferir os títulos."
          >
            <Mapa linhas={adicionais} meses={visiveis} abrir={abrir} />
          </Painel>
          <Grade dados={titulos(adicionais, "Adicionais detalhados")} baixar={baixar} />
          <button
            onClick={() => {
              equipe();
              abrirAba("adicionais");
            }}
          >
            Abrir conferência anual do Mubi
          </button>
        </>
      )}

      {modo === "Por pessoa" && (
        <>
          <div className="sf-panel sf-row">
            {selecao("pessoa")}
            {pessoas.length>0&&<button onClick={()=>verIndividual({id:quadro?.id??pessoas[0].id,comparar:false})}>Painel individual</button>}
            {quadro && selecionada && (
              <>
                <Avatar nome={quadro.nome} foto={quadro.fotoDataUrl} size="lg" />
                <div className="sf-bio">
                  <h3>{selecionada.nome}</h3>
                  <p>
                    {selecionada.cargo} · {selecionada.nivel} · {selecionada.setor}
                  </p>
                  <p>
                    {selecionada.contrato} · Admissão {formatDate(quadro.dataAdmissao)}{" "}
                    {quadro.dataDesligamento
                      ? " · Saída " + formatDate(quadro.dataDesligamento)
                      : " · " + tempoDeCasa(quadro.dataAdmissao)}
                  </p>
                  <small>Salário cadastrado hoje · {moeda(quadro.salario)}</small>
                </div>
                <button
                  onClick={() => {
                    equipe();
                    abrirFicha(quadro.id);
                  }}
                >
                  Abrir ficha financeira <ArrowUpRight size={15} />
                </button>
              </>
            )}
            {f.pessoa && !quadro && <p>Sem registros desta pessoa para a seleção.</p>}
          </div>
          {!f.pessoa ? (
            <Grade dados={listaPessoas} baixar={baixar} />
          ) : (
            quadro && (
              <>
                {grafico(["salarios", "adiantamentos", "adicionais", "realizado"])}
                <Grade dados={tabelaMes} baixar={baixar} />
                <Grade dados={titulos(linhas)} baixar={baixar} />
                <Grade
                  dados={{
                    titulo: "Histórico de movimentações",
                    colunas: [
                      "Data",
                      "Movimentação",
                      "Cargo registrado",
                      "Salário anterior (R$)",
                      "Novo salário (R$)",
                    ],
                    linhas: movimentos
                      .filter(
                        (m) =>
                          m.colaboradorId === quadro.id &&
                          m.data?.slice(0, 7) >= inicio &&
                          m.data.slice(0, 7) <= fim,
                      )
                      .sort((a, b) => b.data.localeCompare(a.data))
                      .map((m) => [
                        formatDate(m.data),
                        m.tipo,
                        m.cargoNovo || null,
                        m.salarioAnterior ?? null,
                        m.salarioNovo ?? null,
                      ]),
                  }}
                  baixar={baixar}
                />
              </>
            )
          )}
        </>
      )}
      {modo === "Setores" && (
        <>
          <div className="sf-row">
            {visoes.map((x) => (
              <button key={x} aria-pressed={dim === x} onClick={() => agrupar(x)}>
                Por {x}
              </button>
            ))}
          </div>
          {dim === "bloco" && (
            <details className="sf-panel">
              <summary>Organizar áreas por bloco neste aparelho</summary>
              <p className="sf-note">Preferência deste usuário. Não altera cadastros ou a divisão de custos.</p>
              <div className="sf-grid">
                {unica(disponiveis.map((l) => l.area)).map((area) => (
                  <label key={area}>
                    {area}
                    <select
                      value={mapa[area] || "A classificar"}
                      onChange={(e) => {
                        const novo = { ...mapa, [area]: e.target.value };
                        mapear(novo);
                        if (!gravarArmazem(codigo, JSON.stringify(novo)))
                          avisar("Não foi possível guardar a preferência neste aparelho.");
                      }}
                    >
                      {blocos.map((b) => (
                        <option key={b}>{b}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </details>
          )}
          <div className="sf-split">
            {grafico(["realizado", "pago"])}
            <Composicao
              titulo={"Pago por " + dim}
              itens={setores.map((g) => ({ nome: g.nome, valor: g.pago }))}
              abrir={(n) => abrir(tabelaEquipe(n, setores.find((g) => g.nome === n)!.linhas))}
            />
          </div>
          <Grade dados={grupos} baixar={baixar} />
          <Grade dados={listaPessoas} baixar={baixar} />
        </>
      )}
      {modo === "Encargos" && (
        <>
          <section className="sf-panel">
            <h3>Custo registrado + Reservas estimadas (CLT)</h3>
            <p>
              As reservas estimam FGTS, 13º e férias com um terço sobre salário e adiantamento somente com CLT
              explícito. INSS patronal, RAT/FAP e Terceiros não entram na estimativa. Repasses lançados ficam
              identificados à parte.
            </p>
            <p className="sf-note">
              Sem vínculo confirmado, a ficha fica “A confirmar”. Os encargos pagos não são somados novamente como
              provisões. Sem base disponível, o painel exibe um traço.
            </p>
          </section>
          {grafico(["reservas", "encargos"])}
          <Grade dados={encargos} baixar={baixar} />
          <button
            onClick={() => {
              equipe();
              abrirAba("encargos");
            }}
          >
            Abrir reservas detalhadas
          </button>
        </>
      )}
      {(modo === "Projeções" || modo === "V.O.F.") && (
        <Cenarios
          modo={modo === "Projeções" ? "projecao" : "vof"}
          meses={modo === "Projeções" ? projecao : dadosVof}
          hoje={hoje}
          master={master}
          eventos={agenda}
          receitas={autorizada ? receitas : {}}
          aoImportar={aoImportar}
          filtrado={!!qtd}
        />
      )}
      {modo === "Conciliação" && <Auditoria meses={caixa} baixar={baixar} abrir={abrir} />}
      {modo === "Personalizar" && (
        <Explorador
          linhas={linhas.map((l) =>
            l.contrato !== "CLT" && l.contrato !== "A confirmar" && l.realizado != null
              ? { ...l, reservas: 0 }
              : l,
          )}
          sessao={sessao}
          receitas={autorizada ? receitas : {}}
          abrir={(t, ls) => abrir(titulos(ls as Linha[], t))}
          exportar={baixar}
        />
      )}
      {modo === "Relatórios" && (
        <>
          <div className="sf-row">
            <h3>
              <ChartColumn size={17} />
              Relatórios do período
            </h3>
            <span className="sf-note">Abra para filtrar ou ordenar antes de baixar.</span>
          </div>
          {qtd > 0 && (
            <p className="sf-notice">
              Limpe os filtros de pessoas e verbas para incluir os relatórios do caixa completo.
            </p>
          )}
          <div className="sf-reports">
            {relatorios.map((t) => (
              <section className="sf-panel" key={t.titulo}>
                <button className="sf-part" onClick={() => abrir(t)}>
                  <span>{t.titulo}</span>
                  <ArrowUpRight size={16} />
                </button>
                <p className="sf-note">
                  {t.linhas.length} registros · {periodoTexto}
                </p>
                <div className="sf-row">
                  {formatos.map((formato) => (
                    <button
                      key={formato}
                      disabled={!t.linhas.length}
                      onClick={() => baixar(t.titulo, t.colunas, t.linhas, formato)}
                    >
                      <Download size={15} />
                      {formato === "pdf" ? "PDF" : "Excel"}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
      <div className="sf-row sf-end">
        <span>
          <CalendarDays size={15} /> {periodoTexto}
        </span>
        <span>Valores em reais · Traço indica dado indisponível</span>
        <button
          onClick={() => {
            equipe();
            abrirAba("global");
          }}
        >
          Caixa e folha <ArrowUpRight size={14} />
        </button>
      </div>
      {dialogo && (
        <Modal aberto titulo={dialogo.titulo} largura="max-w-7xl" onFechar={() => abrir(undefined)}>
          <div className="sf sf-wide">
            <Grade key={dialogo.titulo} dados={dialogo} baixar={baixar} />
            {alerta && <p role="status">{alerta}</p>}
          </div>
        </Modal>
      )}
    </div>
  );
}
function Mapa({ linhas, meses, abrir }: { linhas: Linha[]; meses: string[]; abrir: (t: Tabela) => void }) {
  const pessoas = porDimensao(
    linhas.filter((l) => l.itens.length),
    "id",
  );
  const max = Math.max(1, ...linhas.map((l) => somar(l.itens.map((i) => i.valor)) ?? 0));
  return !pessoas.length ? (
    <p className="sf-empty">Nenhum adicional identificado.</p>
  ) : (
    <div className="sf-scroll" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th>Pessoa</th>
            {meses.map((m) => (
              <th key={m}>{competenciaLabel(m)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pessoas.map((p) => (
            <tr key={p.id}>
              <th>{p.nome}</th>
              {meses.map((m) => {
                const item = p.linhas.find((l) => l.mes === m),
                  v = item ? somar(item.itens.map((i) => i.valor)) : null;
                return (
                  <td key={m}>
                    {item && v != null ? (
                      <button
                        style={{ background: "rgba(12,165,147," + Math.max(0.07, (0.38 * v) / max) + ")" }}
                        onClick={() => abrir(titulos([item], p.nome + " · " + competenciaLabel(m)))}
                      >
                        {moeda(v)}
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
