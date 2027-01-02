import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Download,
  EyeOff,
  Eye,
  CalendarDays,
  ChartNoAxesCombined,
  TableProperties,
  Info,
} from "lucide-react";
import type { Pagamento, Colaborador } from "@/data/types";
import { Avatar } from "@/components/ui/misc";
import { idDaPessoa } from "@/lib/identidade";
import { compLabel, compLabelLongo } from "@/lib/custos";
import { formatDate, tempoDeCasa } from "@/lib/format";
import type { FonteGestao } from "@/lib/gestaoCustos";
import { contratoDaFicha } from "@/lib/contratoFolha";
import { ehSocio } from "@/lib/societario";
import { fonteAnalitica, somar, serieMeses, variacao } from "@/lib/analisesSilk";
import { mesValido, moverMes, type Base } from "@/lib/painelIndividual";
import { useCaixaAno } from "@/lib/useConsultaFolha";

import { exportarSilk } from "@/lib/saidaSilk";
import {
  chaves,
  indicadores,
  referencias,
  mesesReferencia,
  mesesPessoa,
  opcoesPeriodo,
  idsComRecebimento,
  serieDaPessoa,
  consolidar,
  diferencas,
  referenciaGrupo,
  explicarVariacao,
  type Referencia,
  type Indicador,
  type PeriodoPessoa,
} from "@/lib/individualSilk";
import { GraficosPessoa } from "./GraficosPessoa";
import { ExtratoPessoa, MemoriaPessoa, moeda, type BaixarPessoa } from "./ExtratoPessoa";
import { AtalhosPessoa } from "./AtalhosPessoa";
import "./CentralPessoa.css";

export type InicioIndividual = { id: string; comparar: boolean };
type Consulta = Pick<ReturnType<typeof useCaixaAno>, "dados" | "lendo" | "erro">;
type Props = {
  inicio: InicioIndividual;
  voltar: () => void;
  sessao: string;
  comp: string;
  primeiro: string;
  hoje: string;
  fonte: FonteGestao;
  historico: Pagamento[];
  atual: Consulta;
  anterior: Consulta;
  base: Base;
  oculto: boolean;
  ocultar: (v: boolean) => void;
  falha: boolean;
};
const nome = (c: Colaborador) => c.nome + " · " + (idDaPessoa(c) || "sem ID");
const pct = (v: number | null) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 1, signDisplay: "exceptZero" }) + "%";
const sinal = (n: number | null) => (n != null && n > 0 ? "+" : "") + moeda(n);
function legenda(meses: string[]) {
  if (!meses.length) return "Selecione um período";
  if (meses.length === 1) return compLabelLongo(meses[0]);
  const fim = meses[meses.length - 1];
  return serieMeses(meses[0], fim).length === meses.length
    ? compLabel(meses[0]) + " a " + compLabel(fim)
    : meses.map(compLabel).join(", ");
}
const anosDe = (meses: string[]) => [...new Set(meses.map((m) => Number(m.slice(0, 4))))];

// O pai já consulta dois exercícios. Para os demais usar a mesma leitura autorizada.
function AnoExtra({
  ano,
  sessao,
  guardar,
}: {
  ano: number;
  sessao: string;
  guardar: React.Dispatch<React.SetStateAction<Record<number, Consulta>>>;
}) {
  const { dados, lendo, erro } = useCaixaAno(ano, sessao);
  useEffect(() => {
    guardar((ant) => ({ ...ant, [ano]: { dados, lendo, erro } }));
  }, [ano, dados, lendo, erro, guardar]);
  return null;
}

export function CentralPessoa(props: Props) {
  if (!props.sessao.startsWith("ADMIN_RH:")) return <p role="alert">Acesso restrito ao RH.</p>;
  return <Central key={props.sessao} {...props} />;
}
function Central({
  inicio,
  voltar,
  sessao,
  comp,
  primeiro,
  hoje,
  fonte,
  historico,
  atual,
  anterior,
  base: padrao,
  oculto,
  ocultar,
  falha,
}: Props) {
  const [selecionado, trocarPessoa] = useState(inicio.id);
  const [comparar, mudarVisao] = useState(inicio.comparar);
  const [base, mudarBase] = useState(padrao);
  const [modo, mudarModo] = useState<PeriodoPessoa>("mes");
  const [fim, ate] = useState(comp);
  const [de, desde] = useState(comp);
  const [lista, selecionar] = useState<string[]>([comp]);
  const [ref, referencia] = useState<Referencia>("anterior");
  const [par, selecionarPar] = useState("");
  const [incluir, alternar] = useState(false);
  const [item, detalhar] = useState<Indicador>();
  const [outros, guardar] = useState<Record<number, Consulta>>({});
  const [erroPdf, avisar] = useState(false);
  const [foco, filtrar] = useState({ mes: "", verba: "", n: 0, contexto: "" });
  const cabecalho = useRef<HTMLDivElement>(null);
  const extrato = useRef<HTMLDivElement>(null);
  const fichas = useMemo(
    () =>
      fonte.colaboradores.filter((c) => !ehSocio(c)).sort((a, b) => nome(a).localeCompare(nome(b), "pt-BR")),
    [fonte.colaboradores],
  );
  const ano = Number(comp.slice(0, 4));
  const inicioHistorico = mesValido(primeiro) ? primeiro : comp;
  const limite = [hoje.slice(0, 7), comp].sort().reverse()[0];
  const min = inicioHistorico.slice(0, 4) + "-01";
  const validar = (s: string) => mesValido(s) && s >= min && s <= limite;
  const meses = useMemo(
    () =>
      modo === "intervalo" && (de < min || fim > limite || de > fim || !mesValido(de))
        ? []
        : mesesPessoa(modo, fim, de, lista),
    [modo, fim, de, lista, min, limite],
  );
  const anos = anosDe(serieMeses(inicioHistorico, limite));
  const extras = anos.filter((a) => a >= 2026 && a !== ano && a !== ano - 1);
  const caixas = useMemo(
    () => [
      ...(anterior.dados ?? []),
      ...(atual.dados ?? []),
      ...Object.values(outros).flatMap((o) => o.dados ?? []),
    ],
    [anterior.dados, atual.dados, outros],
  );
  const obter = useMemo(() => {
    const fonteBI = fonteAnalitica(fonte, base, hoje, caixas, historico, () => "", {});
    const cache = new Map<string, ReturnType<typeof fonteBI>>();
    return (m: string) => {
      if (!cache.has(m)) cache.set(m, fonteBI(m));
      return cache.get(m)!;
    };
  }, [fonte, base, hoje, caixas, historico]);
  const principal = useMemo(() => meses.map(obter), [meses, obter]);
  const funcionarios = useMemo(() => {
    const pagos = idsComRecebimento(principal);
    return fichas.filter((c) => pagos.has(c.id));
  }, [fichas, principal]);
  const fichaDisponivel = fichas.some((c) => c.id === selecionado);
  const pos = Math.max(0, funcionarios.findIndex((c) => c.id === selecionado));
  const pessoa = fichaDisponivel ? funcionarios[pos] : undefined;
  const id = pessoa?.id ?? "";
  const pares = funcionarios.filter((c) => c.id !== id);
  const outro = pares.find((c) => c.id === par) ?? pares[0];
  const criterio = comparar && (ref !== "pessoa" || outro) ? ref : "anterior";
  const refs = useMemo(() => mesesReferencia(meses, criterio), [meses, criterio]);
  const comparado = useMemo(() => refs.map(obter), [refs, obter]);
  const anosUsados = anosDe([...meses, ...refs]).filter((n) => n >= 2026 && anos.includes(n));
  const consultas = anosUsados.map((a) => (a === ano ? atual : a === ano - 1 ? anterior : outros[a]));
  const lendo = consultas.some((c) => !c || c.lendo);
  const problema = falha || consultas.some((c) => c?.erro);
  useEffect(() => {
    if (id && !lendo && id !== selecionado) trocarPessoa(id);
  }, [id, lendo, selecionado]);
  const pontos = useMemo(() => serieDaPessoa(principal, id, incluir), [principal, id, incluir]);
  const outraBase = base === "baixa" ? "competencia" : "baixa";
  const paralelo = useMemo(() => {
    if (!id || oculto) return [];
    const outroPeriodo = fonteAnalitica(fonte, outraBase, hoje, caixas, historico, () => "", {});
    return serieDaPessoa(meses.map(m => outroPeriodo(m)), id);
  }, [id, oculto, fonte, outraBase, hoje, caixas, historico, meses]);
  const alvo = criterio === "pessoa" ? (outro?.id ?? "") : id;
  const contrapontos = useMemo(() => serieDaPessoa(comparado, alvo, incluir), [comparado, alvo, incluir]);
  const mediaGrupo = useMemo(
    () =>
      criterio === "setor" || criterio === "cargo" || criterio === "empresa"
        ? referenciaGrupo(comparado, criterio, id, incluir)
        : null,
    [comparado, id, incluir, criterio],
  );
  const totais = consolidar(pontos);
  const antes = mediaGrupo?.total ?? consolidar(contrapontos);
  const parcial = problema || lendo || pontos.some((p) => p.parcial);
  const incompleto =
    parcial ||
    (mediaGrupo ? mediaGrupo.parcial : contrapontos.some((p) => p.parcial)) ||
    (criterio === "ano" && meses.some((m) => refs.includes(m)));
  const comparativo = diferencas(totais, antes, incompleto);
  const variacoes = incompleto || mediaGrupo ? [] : explicarVariacao(pontos, contrapontos);
  const etiqueta = mediaGrupo
    ? referencias[criterio]
    : criterio === "pessoa"
      ? outro
        ? nome(outro)
        : "Sem outra pessoa"
      : legenda(refs);
  const titulo = legenda(meses);
  const baseTexto = base === "baixa" ? "Data de pagamento" : "Competência · 16 a 15";
  const recebidos = pontos.filter((p) => p.pago != null).length;
  const adicionais = pontos.flatMap((p) => p.itens).filter((i) => i.adicional);
  const semDetalhe = adicionais.filter((i) => i.natureza === "indefinida");
  const mediaRecorrente = pontos.filter((p) => p.pago != null && p.recorrente != null);
  const mensal = mediaRecorrente.length
    ? (somar(mediaRecorrente.map((p) => p.recorrente)) ?? 0) / mediaRecorrente.length
    : null;
  const subir = () => cabecalho.current?.scrollIntoView?.({ block: "start" });
  useEffect(() => {
    subir();
  }, []);
  function verExtrato(mes: string, verba = "") {
    filtrar((s) => ({ mes, verba, n: s.n + 1, contexto: id + base + titulo }));
    requestAnimationFrame(() => {
      extrato.current?.scrollIntoView?.({ block: "start" });
      extrato.current?.querySelector("section")?.focus({ preventScroll: true });
    });
  }
  function escolherModo(v: PeriodoPessoa) {
    if (!validar(fim)) ate(comp);
    if (v === "lista" && modo !== "lista") selecionar(meses.length ? meses : [validar(fim) ? fim : comp]);
    if (v === "intervalo" && modo !== "intervalo")
      desde(meses[0] && validar(meses[0]) ? meses[0] : validar(fim) ? fim : comp);
    mudarModo(v);
  }
  function ocultarTudo() {
    detalhar(undefined);
    ocultar(!oculto);
  }
  const notaRecorrente = incluir ? "Base, rateio e variáveis" : "Base com rateio, sem variáveis";
  const baixar: BaixarPessoa = async (rel, formato) => {
    if (oculto || !pessoa || !meses.length) return;
    avisar(false);
    try {
      await exportarSilk(
        {
          ...rel,
          periodo: titulo,
          filtros: nome(pessoa) + " · " + baseTexto + " · " + notaRecorrente,
          origem: "Folha do RH · baixas identificadas e rateio confirmado",
          ressalvas: [
            ...(parcial ? ["Período parcial. Valores conhecidos até a última leitura."] : []),
            "13º e adicionais já estão no recebido. Estimativa = realizado + reservas aplicáveis a CLT. Não inclui INSS patronal, RAT/FAP e Terceiros.",
            "Base recorrente inclui salários, adiantamentos, benefícios, encargos regulares e rateio. Sazonais, eventuais e valores a classificar ficam separados.",
          ],
        },
        formato,
      );
    } catch {
      avisar(true);
    }
  };
  function pdf() {
    const resumo: [string, string][] = [
      ["Meses com baixa", recebidos + " de " + meses.length],
      ["Média recebida", moeda(totais.media)],
      ["Custo recorrente", moeda(totais.recorrente)],
      ["Custo realizado", moeda(totais.realizado)],
    ];
    if (comparar)
      resumo.push(
        ["Referência", etiqueta],
        ["Variação", incompleto ? "Base insuficiente" : "Valores em reais e percentuais sobre a referência"],
      );
    void baixar(
      comparar
        ? {
            titulo: "Comparativo individual",
            resumo,
            colunas: ["Indicador", "Referência", "Seleção", "Diferença", "Variação"],
            linhas: comparativo.map((c) => [indicadores[c.k], c.ref, c.atual, c.delta, pct(c.pct)]),
          }
        : {
            titulo: "Painel financeiro individual",
            resumo: chaves.map((k) => [indicadores[k], moeda(totais[k])] as [string, string]),
            colunas: [
              "Mês",
              "Recebido",
              "Salários",
              "Adiantamentos",
              "Adicionais",
              "Encargos",
              "Rateio",
              "Recorrente",
              "Realizado",
              "Reservas",
              "Estimado",
              "Base",
            ],
            linhas: pontos.map((p) => [
              compLabel(p.mes),
              p.pago,
              p.salarios,
              p.adiantamentos,
              p.adicionais,
              p.encargos,
              p.rateio,
              p.recorrente,
              p.realizado,
              p.reservas,
              p.estimado,
              p.parcial || problema ? "Parcial" : "Conferida",
            ]),
          },
      "pdf",
    );
  }

  const navegacao = (
    <div className="ip-row ip-navegacao">
      <div className="ip-flex ip-view" role="group" aria-label="Visão de pessoas">
        <button onClick={voltar}>Equipe</button>
        <button aria-pressed={!comparar} onClick={() => mudarVisao(false)}>
          Individual
        </button>
        <button aria-pressed={comparar} onClick={() => mudarVisao(true)}>
          Comparar
        </button>
      </div>
      <div className="ip-flex">
        <button onClick={ocultarTudo}>
          {oculto ? <Eye size={16} /> : <EyeOff size={16} />}
          {oculto ? "Mostrar valores" : "Ocultar valores"}
        </button>
        {!oculto && fichaDisponivel && (
          <button className="ip-download" disabled={!pessoa || lendo} onClick={pdf}>
            <Download size={16} />
            Salvar PDF
          </button>
        )}
      </div>
    </div>
  );
  if (oculto)
    return (
      <div className="ip-central">
        {navegacao}
        <p role="status">Modo reunião · valores e identificação ocultos</p>
      </div>
    );
  if (!fichaDisponivel)
    return (
      <div className="ip-central">
        {navegacao}
        <p role="status">Ficha indisponível nesta consulta. Volte à equipe e selecione outra pessoa.</p>
      </div>
    );
  const contrato = pessoa && contratoDaFicha(pessoa, fonte.nomeStatus(pessoa.statusId ?? ""));
  const dicas: Partial<Record<Indicador, string>> = {
    pago: "Inclui 13º, benefícios e adicionais",
    realizado: "Baixas pessoais, encargos e rateio",
    recorrente: mensal != null ? moeda(mensal) + " / mês com baixa" : "Ver o que entra na base",
    media: recebidos + " de " + meses.length + " meses com baixa",
    estimado: "Realizado + reservas aplicáveis",
    reservas: contrato === "CLT" ? "Sobre salário e adiantamento" : "Sem CLT confirmado",
    rateio: "Parcela individual confirmada",
    extrasHora: "Ver horas e percentuais informados",
    adicionais: "Inclui honorários e variáveis",
  };
  function card(k: Indicador) {
    return (
      <button type="button" className="ip-metric" data-campo={k} key={k} onClick={() => detalhar(k)}>
        <span>
          {indicadores[k]}
          <ArrowUpRight size={15} />
        </span>
        <strong>{moeda(totais[k])}</strong>
        {dicas[k] && <small>{dicas[k]}</small>}
      </button>
    );
  }
  const custoDelta = comparativo.find((d) => d.k === "realizado")!;
  const parte =
    totais.pago != null && totais.pago > 0 && totais.adicionais != null
      ? (totais.adicionais / totais.pago) * 100
      : null;
  const tempo = variacao(totais.extrasHora, antes.extrasHora, incompleto);
  const anoEscolhido = fim.slice(0, 4);
  const referenciaMes = (
    <label>
      Mês de referência
      <select value={fim} onChange={(e) => ate(e.target.value)}>
        {serieMeses(inicioHistorico, limite)
          .reverse()
          .map((m) => (
            <option key={m} value={m}>
              {compLabelLongo(m)}
            </option>
          ))}
      </select>
    </label>
  );
  return (
    <div className="ip-central" ref={cabecalho}>
      {extras.map((a) => (
        <AnoExtra key={a} ano={a} sessao={sessao} guardar={guardar} />
      ))}
      {navegacao}
      {pessoa && (
        <header className="ip-profile">
          <Avatar
            nome={pessoa.nome}
            size="lg"
            foto={pessoa.fotoDataUrl?.startsWith("data:image/") ? pessoa.fotoDataUrl : undefined}
          />
          <div>
            <h2 aria-live="polite" aria-atomic="true">{nome(pessoa)}</h2>
            <div>
              {fonte.nomeCargo(pessoa) || "Sem cargo"} ·{" "}
              {pessoa.areaId ? fonte.nomeArea(pessoa.areaId) : "Sem área"} · {pessoa.setor || "Sem setor"}
            </div>
            <span>
              {contrato} · {fonte.nomeStatus(pessoa.statusId ?? "") || "Situação não informada"} · Admissão{" "}
              {formatDate(pessoa.dataAdmissao)} ·{" "}
              {pessoa.dataDesligamento
                ? "Saída " + formatDate(pessoa.dataDesligamento)
                : tempoDeCasa(pessoa.dataAdmissao) + " de empresa"}
            </span>
          </div>
          <span className="ip-posicao" aria-label="Posição na lista de funcionários">
            {pos + 1} de {funcionarios.length}
          </span>
        </header>
      )}
      <div className="ip-tools" data-periodo={modo}>
        <div className="ip-person">
          <button
            aria-label="Funcionário anterior" title="Funcionário anterior"
            disabled={pos < 1}
            onClick={() => trocarPessoa(funcionarios[pos - 1].id)}
          >
            <ChevronLeft size={20} />
          </button>
          <select aria-label="Funcionário" value={id} disabled={!pessoa} onChange={(e) => trocarPessoa(e.target.value)}>
            {!pessoa && <option value="">Sem pessoas no período</option>}
            {funcionarios.map((c) => (
              <option key={c.id} value={c.id}>
                {nome(c)}
              </option>
            ))}
          </select>
          <button
            aria-label="Próximo funcionário" title="Próximo funcionário"
            disabled={pos >= funcionarios.length - 1}
            onClick={() => trocarPessoa(funcionarios[pos + 1].id)}
          >
            <ChevronRight size={20} />
          </button>
        </div>
        <select
          aria-label="Período da análise"
          value={base}
          onChange={(e) => mudarBase(e.target.value as Base)}
        >
          <option value="baixa">Data de pagamento</option>
          <option value="competencia">Competência · 16 a 15</option>
        </select>
        {modo === "intervalo" ? (
          <div className="ip-dates">
            <label>
              De
              <input
                type="month"
                min={inicioHistorico.slice(0, 4) + "-01"}
                max={limite}
                value={de}
                onChange={(e) => desde(e.target.value)}
              />
            </label>
            <label>
              Até
              <input type="month" min={de} max={limite} value={fim} onChange={(e) => ate(e.target.value)} />
            </label>
          </div>
        ) : modo === "ano" ? (
          <label>
            Ano
            <select value={anoEscolhido} onChange={(e) => ate(e.target.value + fim.slice(4))}>
              {anos.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
        ) : modo !== "lista" ? (
          referenciaMes
        ) : null}
      </div>
      <div className="ip-flex ip-period" role="group" aria-label="Duração da análise">
        {Object.entries(opcoesPeriodo).map(([k, v]) => (
          <button key={k} aria-pressed={modo === k} onClick={() => escolherModo(k as PeriodoPessoa)}>
            {v}
          </button>
        ))}
      </div>
      {modo === "lista" && (
        <div className="ip-box ip-years">
          {anos.map((a) => {
            const todos = mesesPessoa("ano", a + "-01");
            const completo = todos.every((m) => meses.includes(m));
            return (
              <div className="ip-flex" key={a}>
                <button
                  aria-label={"Ano inteiro de " + a}
                  aria-pressed={completo}
                  onClick={() =>
                    selecionar(completo ? meses.filter((m) => !todos.includes(m)) : [...meses, ...todos])
                  }
                >
                  {a}
                </button>
                {todos.map((m) => (
                  <button
                    key={m}
                    aria-label={compLabelLongo(m)}
                    aria-pressed={meses.includes(m)}
                    onClick={() => selecionar(meses.includes(m) ? meses.filter((x) => x !== m) : [...meses, m])}
                  >
                    {compLabel(m).split("/")[0]}
                  </button>
                ))}
              </div>
            );
          })}
          <button onClick={() => selecionar([])}>Limpar seleção</button>
        </div>
      )}
      {erroPdf && <p role="alert">Não foi possível exportar. Tente novamente.</p>}
      {!meses.length ? (
        <p role="status">Escolha pelo menos um mês e confira a ordem das datas.</p>
      ) : !pessoa ? (
        <p className="ip-warn" role="status">
          {lendo
            ? "Consultando pagamentos do período…"
            : problema
              ? "Não foi possível confirmar pagamentos neste período."
              : "Nenhum pagamento individual identificado no período."}
        </p>
      ) : (
        <>
          <AtalhosPessoa comparar={comparar} />
          <div className="ip-row ip-caption" data-secao-pessoa="resumo" tabIndex={-1}>
            <b>
              <CalendarDays size={16} />
              {titulo}
            </b>
            <span role="status" className={parcial ? "ip-warn" : "ip-ready"}>
              {lendo
                ? "Atualizando dados"
                : problema
                  ? "Consulta incompleta"
                  : parcial
                    ? "Base parcial"
                    : "Base conferida"}{" "}
              · {recebidos} de {meses.length} meses com baixa
            </span>
          </div>
          {problema && (
            <p role="alert">
              Falha na leitura. Valores disponíveis podem estar incompletos. Variações suspensas.
            </p>
          )}
          <div className="ip-metrics">{chaves.slice(0, 4).map(card)}</div>
          <div className="ip-row ip-note">
            <span>
              {notaRecorrente} · 13º, férias, eventuais e itens sem classificação ficam fora do recorrente.
            </span>
            <button onClick={() => detalhar("recorrente")}>
              Ver cálculo <ArrowUpRight size={14} />
            </button>
          </div>
          {comparar && (
            <section className="ip-box" data-secao-pessoa="comparar" tabIndex={-1}>
              <div className="ip-row">
                <h3>Comparativo individual</h3>
                <div className="ip-flex">
                  <select
                    aria-label="Comparar com"
                    value={criterio}
                    onChange={(e) => referencia(e.target.value as Referencia)}
                  >
                    {Object.entries(referencias).map(([k, v]) => (
                      <option key={k} value={k} disabled={k === "pessoa" && !pares.length}>
                        {k === "anterior" && modo === "semestre"
                          ? "Semestre anterior"
                          : k === "anterior" && meses.length === 1
                            ? "Mês anterior"
                            : v}
                      </option>
                    ))}
                  </select>
                  {criterio === "pessoa" && (
                    <select
                      aria-label="Segundo funcionário"
                      value={outro?.id ?? ""}
                      onChange={(e) => selecionarPar(e.target.value)}
                    >
                      {pares.map((c) => (
                        <option key={c.id} value={c.id}>
                          {nome(c)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
              <p>
                Referência · {etiqueta}{" "}
                {mediaGrupo &&
                  " · Soma das médias mensais de pessoas com baixa, inclusive a ficha selecionada. Quantidades por mês em ordem cronológica · " +
                    mediaGrupo.contagens.join(", ")}
              </p>
              {incompleto && (
                <p className="ip-warn">
                  Valores disponíveis lado a lado. Variação suspensa por período incompleto, sem referência ou
                  com sobreposição.
                </p>
              )}
              <div className="ip-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Indicador</th>
                      <th>Referência</th>
                      <th>Selecionado</th>
                      <th>Diferença</th>
                      <th>Variação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparativo.map((v) => (
                      <tr key={v.k}>
                        <th>
                          <button className="ip-link" onClick={() => detalhar(v.k)}>
                            {indicadores[v.k]}
                          </button>
                        </th>
                        <td>{moeda(v.ref)}</td>
                        <td>
                          <b>{moeda(v.atual)}</b>
                        </td>
                        <td>{sinal(v.delta)}</td>
                        <td>{pct(v.pct)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                As diferenças usam os valores da seleção menos a referência. Percentual disponível apenas com
                referência positiva.
              </p>
            </section>
          )}

          <details className="ip-box ip-more" data-secao-pessoa="verbas">
            <summary>
              Ver todas as verbas, encargos e reservas <span>{chaves.length - 4} indicadores</span>
            </summary>
            <div className="ip-metrics">{chaves.slice(4).map(card)}</div>
            <p>
              O custo estimado acrescenta apenas as reservas CLT aplicáveis. Não inclui INSS patronal, RAT/FAP e
              Terceiros na estimativa. Um traço indica ausência de registro.
            </p>
          </details>
          <section className="ip-box ip-insights">
            <h3>
              <ChartNoAxesCombined size={18} />O que mudou neste período?
            </h3>
            <ul>
              {incompleto ? (
                <li>
                  Comparação com {etiqueta} sem base completa. Os gráficos mostram apenas registros disponíveis.
                </li>
              ) : (
                <>
                  <li>
                    Custo realizado em relação a {etiqueta} · <b>{sinal(custoDelta.delta)}</b>{" "}
                    {custoDelta.pct != null && "(" + pct(custoDelta.pct) + ")"}
                  </li>
                  {variacoes.length > 0 && (
                    <li>
                      Maiores diferenças no custo ·{" "}
                      {variacoes
                        .slice(0, 3)
                        .map((v) => v.nome + " " + sinal(v.delta))
                        .join(" · ")}
                    </li>
                  )}
                  {tempo?.pct != null && <li>Horas extras em reais · {pct(tempo.pct)}</li>}
                </>
              )}
              {parte != null && (
                <li>
                  Os adicionais representam {parte.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do
                  recebido.
                </li>
              )}
              {semDetalhe.length > 0 && (
                <li>
                  <button className="ip-link" onClick={() => verExtrato("", semDetalhe[0].verba)}>
                    {semDetalhe.length === 1 ? "1 adicional" : semDetalhe.length + " adicionais"} sem
                    classificação · {moeda(somar(semDetalhe.map((i) => i.valor)))}
                  </button>
                </li>
              )}
              {pontos.some((p) => p.fora) && (
                <li>Há pagamentos fora do quadro do mês. Consulte o extrato para conferir as datas.</li>
              )}
            </ul>
          </section>
          <p className="ip-base-graficos" data-secao-pessoa="graficos" tabIndex={-1}>
            {baseTexto} · {base === "baixa"
              ? "O gráfico segue a data de baixa registrada. Salários e comissões podem entrar no mês seguinte."
              : "O gráfico reúne os vencimentos do dia 16 do mês até o dia 15 do mês seguinte."}
          </p>
          <GraficosPessoa meses={pontos} abrir={verExtrato} />
          <details className="rounded-xl border border-slate-200 bg-white p-3">
            <summary className="cursor-pointer font-semibold">Comparar pagamento e competência</summary>
            <p className="my-2 text-sm">O mês de pagamento considera a baixa. A competência considera o vencimento entre o dia 16 e o dia 15 seguinte. Não some as colunas. O asterisco indica dados parciais.</p>
            <div className="ip-scroll ip-meses" tabIndex={0} aria-label="Pagamentos por mês e competência">
              <table aria-label="Recebimentos por data e competência">
                <thead><tr><th>Mês</th><th>Pago no mês</th><th>Competência (16 a 15)</th><th>O que muda de mês</th></tr></thead>
                <tbody>
                  {pontos.map((p,i) => {
                    const caixa = base === "baixa" ? p : paralelo[i];
                    const folha = base === "baixa" ? paralelo[i] : p;
                    const fora = folha?.itens.filter(item => !item.encargo && item.p.pagoEm && item.p.pagoEm.slice(0,7) !== p.mes) ?? [];
                    const anteriores = caixa?.itens.filter(item => !item.encargo && mesValido(item.p.competencia) && item.p.competencia !== p.mes) ?? [];
                    return <tr key={p.mes}>
                      <th>{compLabel(p.mes)}{(caixa?.parcial || folha?.parcial || problema || lendo) && " *"}</th>
                      <td>{moeda(caixa?.pago ?? null)}</td><td>{moeda(folha?.pago ?? null)}</td>
                      <td className="text-left">
                        {anteriores.map((item,j) => <div key={"baixa"+j}>
                          De {compLabel(item.p.competencia)} · {item.verba} · {moeda(item.valor)}
                        </div>)}
                        {fora.map((item,j) => <div key={"folha"+j}>
                          Pago em {formatDate(item.p.pagoEm!)} · {item.verba} · {moeda(item.valor)}
                        </div>)}
                        {!anteriores.length && !fora.length && "—"}
                      </td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
          </details>
          <div className="ip-row" data-secao-pessoa="historico" tabIndex={-1}>
            <h3>
              <TableProperties size={16} />
              Histórico mensal
            </h3>
            <button onClick={() => verExtrato("")}>Ver extrato completo</button>
          </div>
          <div className="ip-scroll ip-meses" tabIndex={0} aria-label="Valores do histórico mensal">
            <table>
              <thead>
                <tr>
                  <th>Mês</th>
                  <th>Recebido</th>
                  <th>Adicionais</th>
                  <th>Recorrente</th>
                  <th>Realizado</th>
                  <th>Estimado</th>
                  <th>Base</th>
                </tr>
              </thead>
              <tbody>
                {pontos.map((p) => (
                  <tr key={p.mes}>
                    <th>
                      <button className="ip-link" onClick={() => verExtrato(p.mes)}>
                        {compLabel(p.mes)}
                      </button>
                    </th>
                    <td>{moeda(p.pago)}</td>
                    <td>{moeda(p.adicionais)}</td>
                    <td>{moeda(p.recorrente)}</td>
                    <td>
                      <b>{moeda(p.realizado)}</b>
                    </td>
                    <td>{moeda(p.estimado)}</td>
                    <td>
                      {p.realizado == null ? "Sem registro" : p.parcial || problema ? "Parcial" : "Conferida"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div ref={extrato} className="ip-target" data-secao-pessoa="extrato">
            <ExtratoPessoa
              key={[id, base, ...meses, foco.n].join("|")}
              pontos={pontos}
              baixar={baixar}
              inicial={{
                mes: foco.contexto === id + base + titulo && meses.includes(foco.mes) ? foco.mes : "",
                verba: foco.contexto === id + base + titulo ? foco.verba : "",
              }}
            />
          </div>
          <p className="ip-foot">
            <Info size={15} />A ficha atual fornece vínculo, cargo, área, empresa e setor. A consulta individual
            considera todas as verbas e preserva o rateio original. A lista da equipe mantém seus filtros ao
            voltar.
          </p>
          {item && (
            <MemoriaPessoa
              item={item}
              fechar={() => detalhar(undefined)}
              pontos={pontos}
              totais={totais}
              incluir={incluir}
              alternar={alternar}
            />
          )}
        </>
      )}
    </div>
  );
}
