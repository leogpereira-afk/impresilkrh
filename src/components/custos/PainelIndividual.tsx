import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowUpRight,
  BadgeDollarSign,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Coins,
  Gift,
  Landmark,
  ListFilter,
  ReceiptText,
  Search,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { Avatar } from "@/components/ui/misc";
import { contratoDaFicha } from "@/lib/contratoFolha";
import { useCaixaAno } from "@/lib/useConsultaFolha";
import { detalharParaConsulta } from "@/lib/adicionaisAno";
import type { Colaborador, Pagamento } from "@/data/types";
import { idDaPessoa } from "@/lib/identidade";
import { formatBRL, formatDate, MESES_PT } from "@/lib/format";
import { competenciaLabel } from "@/lib/folha";
import { idMubiDe } from "@/lib/custos";
import { ehSocio } from "@/lib/societario";
import { ehDecimo } from "@/lib/gestaoCustos";
import {
  agrupar,
  type Base,
  custos,
  dois,
  ganhos,
  type Grupo,
  grupos,
  indicadores,
  type Item,
  janela,
  lerPessoa,
  mesValido,
  moverMes,
  type Periodo,
  resumo,
  serie,
  soma,
} from "@/lib/painelIndividual";
import "./PainelIndividual.css";

interface Props {
  pessoa?: Colaborador;
  pessoas: Colaborador[];
  pagamentos: Pagamento[];
  sessaoFinanceira?: string;
  competencia: string;
  hoje: string;
  cargo: string;
  area: string;
  nivel: string;
  foto?: string | null;
  situacao?: string;
  incluirInativos: boolean;
  foraDoQuadro: boolean;
  selecionar: (id: string) => void;
  avancar: (delta: number) => void;
  incluir: (ligar: boolean) => void;
  abrirMes: (mes: string) => void;
  /** Somente o aviso de equipe. Não atribui a esta ficha pendências de outras pessoas. */
  pendentes: Set<string>;
}
const cores: Record<Grupo, string> = {
  salario: "#3373d3",
  adicionais: "#098675",
  beneficios: "#8b65c9",
  outros: "#cca03f",
  impostos: "#df6a34",
  despesas: "#808ca3",
};
const paleta = ["#078574", "#346dc7", "#8665c7", "#ce8841", "#30a1b8", "#b35981", "#779444", "#828ba2"];
const dinheiro = (n: number | null) => formatBRL(n === null ? null : n / 100);
const pct = (n: number) => n.toLocaleString("pt-BR", { style: "percent", maximumFractionDigits: 1 });
const periodos: [[number, string], ...[number, string][]] = [
  [1, "Mensal"],
  [3, "Trimestral"],
  [6, "Semestral"],
  [12, "Anual"],
  [0, "Personalizado"],
];
const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
function tempo(entrada: string, ate: string) {
  const m = (Number(ate.slice(0, 4)) - Number(entrada.slice(0, 4))) * 12 + Number(ate.slice(5, 7)) -
    Number(entrada.slice(5, 7)) - (ate.slice(8) < entrada.slice(8) ? 1 : 0);
  if (!Number.isFinite(m) || entrada > ate) return "";
  if (m <= 0) return "menos de 1 mês";
  const a = Math.floor(m / 12);
  return [
    a ? a + (a === 1 ? " ano" : " anos") : "",
    m % 12 ? m % 12 + (m % 12 === 1 ? " mês" : " meses") : "",
  ].filter(Boolean).join(" e ");
}
function Pessoa(props: Props) {
  const [busca, buscar] = useState("");
  const [aberto, abrir] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const pessoa = props.pessoa;
  const lista = props.pessoas.filter((p) =>
    normal(p.nome + " " + (idDaPessoa(p) ?? "")).includes(normal(busca))
  );
  const fechar = () => {
    abrir(false);
    buscar("");
    botao.current?.focus();
  };
  const escolher = (id: string) => {
    props.selecionar(id);
    fechar();
  };
  const adm = pessoa?.dataAdmissao;
  const vinculo = contratoDaFicha(pessoa, props.situacao);
  return (
    <header className="pi-person pi-paper">
      <div className="pi-profile">
        <Avatar nome={pessoa?.nome || "?"} foto={props.foto} size="lg" className="pi-photo" />
        <div className="pi-bio">
          <div className="pi-line">
            {pessoa
              ? <Link to={"/colaboradores/" + pessoa.id}>{pessoa.nome}</Link>
              : <b>Selecione uma pessoa</b>}
            {pessoa && <span className="pi-id">ID {idDaPessoa(pessoa) ?? "a conferir"}</span>}
            {pessoa && <span className="pi-contract" data-pendente={vinculo === "A confirmar"}>
              <span className="sr-only">Contrato </span>{vinculo}
            </span>}
            {props.foraDoQuadro && <small>{props.situacao || "Fora do quadro"}</small>}
          </div>
          <p>
            {[props.cargo, props.area, props.nivel && props.nivel !== "—" ? "Nível " + props.nivel : ""]
              .filter((t) => t && t !== "—").join(" · ")}
          </p>
          {adm && (
            <small>
              Admissão em {formatDate(adm)} · {tempo(adm, pessoa?.dataDesligamento || props.hoje)}
            </small>
          )}
        </div>
      </div>
      <div className="pi-reference">
        <small>Salário-base cadastrado</small>
        <strong>
          {pessoa?.salario != null && pessoa.salario > 0 ? formatBRL(pessoa.salario) : "Sem registro"}
        </strong>
      </div>
      <div
        className="pi-picker"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            abrir(false);
            buscar("");
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            fechar();
          }
        }}
      >
        <div className="pi-line">
          <button
            type="button"
            className="pi-icon"
            aria-label="Colaborador anterior"
            disabled={props.pessoas.length < 2}
            onClick={() => props.avancar(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            ref={botao}
            className="pi-btn"
            aria-expanded={aberto}
            onClick={() => {
              abrir(!aberto);
              buscar("");
            }}
          >
            <Search /> Trocar pessoa <ChevronDown />
          </button>
          <button
            type="button"
            className="pi-icon"
            aria-label="Próximo colaborador"
            disabled={props.pessoas.length < 2}
            onClick={() => props.avancar(1)}
          >
            <ChevronRight />
          </button>
        </div>
        <label>
          <input
            type="checkbox"
            checked={props.incluirInativos}
            onChange={(e) => props.incluir(e.target.checked)}
          />
          Incluir quem saiu <span>({props.pessoas.length})</span>
        </label>
        {aberto && (
          <div className="pi-person-menu pi-paper">
            <input
              autoFocus
              value={busca}
              onChange={(e) => buscar(e.target.value)}
              aria-label="Buscar por nome ou ID"
              placeholder="Buscar por nome ou ID"
              onKeyDown={(e) => {
                if (e.key === "Enter" && lista[0]) escolher(lista[0].id);
              }}
            />
            <small>
              Quadro de {competenciaLabel(props.competencia)}
              {props.incluirInativos ? " e histórico" : ""}
            </small>
            <div>
              {lista.length
                ? lista.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => escolher(p.id)}
                  >
                    <span>
                      {p.nome} <small>ID {idDaPessoa(p) ?? "a conferir"}</small>
                    </span>
                    {pessoa?.id === p.id && <Check />}
                  </button>
                ))
                : <p>Ninguém encontrado.</p>}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

function Calendario({ mes, tamanho, personalizado, hoje, primeiro, mudar }: {
  mes: string;
  tamanho: number;
  personalizado: Periodo;
  hoje: string;
  primeiro: string;
  mudar: (ref: string, meses: number, periodo?: Periodo) => void;
}) {
  const ano = Number(mes.slice(0, 4)), atual = hoje.slice(0, 7), menor = Number(primeiro.slice(0, 4));
  const anos = Array.from({ length: Number(atual.slice(0, 4)) - menor + 1 }, (_, i) => menor + i);
  const inicio = tamanho ? janela(mes, tamanho).inicio : mes;
  const escolhas = tamanho
    ? Array.from({ length: 12 / tamanho }, (_, i) => ano + "-" + dois(i * tamanho + 1))
    : [];
  const ref = (m: string) => mudar(m > atual ? atual : m, tamanho);
  return (
    <div className="pi-filters">
      <div className="pi-segment pi-period" role="group" aria-label="Intervalo">
        {periodos.map(([n, rotulo]) => (
          <button
            key={n}
            type="button"
            aria-pressed={tamanho === n}
            onClick={() =>
              mudar(
                mes,
                n,
                !n && tamanho ? { inicio, fim: [janela(mes, tamanho).fim, atual].sort()[0] } : undefined,
              )}
          >
            {rotulo}
          </button>
        ))}
      </div>
      {tamanho !== 0
        ? (
          <div className="pi-calendar pi-line">
            <button
              className="pi-icon"
              type="button"
              aria-label="Período anterior"
              onClick={() => ref(moverMes(inicio, -tamanho))}
              disabled={inicio <= primeiro}
            >
              <ChevronLeft />
            </button>
            {tamanho !== 12 && (
              <select
                value={inicio}
                aria-label="Escolher período"
                onChange={(e) => ref(e.target.value)}
              >
                {escolhas.map((k, i) => (
                  <option key={k} value={k} disabled={k > atual}>
                    {tamanho === 1 ? MESES_PT[i] : i + 1 + "º " + (tamanho === 6 ? "semestre" : "trimestre")}
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label="Ano do demonstrativo"
              value={ano}
              onChange={(e) => ref(e.target.value + mes.slice(4))}
            >
              {anos.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <button
              type="button"
              className="pi-icon"
              aria-label="Próximo período"
              onClick={() => ref(moverMes(inicio, tamanho))}
              disabled={moverMes(inicio, tamanho) > atual}
            >
              <ChevronRight />
            </button>
          </div>
        )
        : (
          <div className="pi-line pi-custom">
            {(["inicio", "fim"] as const).map((c) => (
              <label key={c}>
                {c === "inicio" ? "De" : "Até"}{" "}
                <input
                  type="month"
                  value={personalizado[c]}
                  min={primeiro}
                  max={atual}
                  onChange={(e) => mudar(mes, 0, { ...personalizado, [c]: e.target.value })}
                />
              </label>
            ))}
          </div>
        )}
    </div>
  );
}

type Escolha = { rotulo: string; itens: Item[] };
const labelData = (k: string) =>
  k === "sem-data" ? "Sem data" : k.length === 10 ? formatDate(k) : competenciaLabel(k);
const eixo = (n: number) =>
  Math.abs(n) >= 10000000
    ? (n / 100000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil"
    : (n / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
function Barras(
  { itens, meses, base, hoje, ativos, abrir, mesesComDados }: {
    itens: Item[];
    mesesComDados: boolean;
    meses: string[];
    base: Base;
    hoje: string;
    ativos: Grupo[];
    abrir: (x: Escolha) => void;
  },
) {
  const [foco, ver] = useState("");
  const diario = meses.length === 1;
  const pontos = serie(itens, meses, base, hoje);
  const mesmoAno = meses[0].slice(0, 4) === meses[meses.length - 1].slice(0, 4);
  const largura = diario ? pontos.length * 19 + 66 : mesmoAno ? 0 : pontos.length * 51 + 64;
  const acima = pontos.map((d) => ativos.reduce((n, g) => n + Math.max(d.valores[g], 0), 0));
  const abaixo = pontos.map((d) => ativos.reduce((n, g) => n + Math.max(-d.valores[g], 0), 0));
  const teto = Math.max(...acima, 0), piso = Math.max(...abaixo, 0);
  const salto = Math.pow(10, Math.floor(Math.log10(Math.max(teto, piso, 1) / 4)));
  const passo = Math.max(1, Math.ceil(Math.max(teto, piso) / (salto * 4)) * salto);
  const inferior = Math.ceil(piso / passo) * passo, superior = Math.ceil(teto / passo) * passo;
  const escala = superior + inferior || 1;
  const indice = pontos.findIndex((p) => p.k === foco);
  const ponto = pontos[indice];
  const marcas = Array.from({ length: Math.round(escala / passo) + 1 }, (_, i) => superior - passo * i);
  const habilitado = (p: typeof ponto) => p.linhas.some((l) => ativos.includes(l.grupo));
  if (!pontos.some(habilitado) || (!teto && !piso)) {
    return (
      <div className="pi-empty">
        <ReceiptText />
        <b>{mesesComDados ? "Sem valores para este filtro" : "Sem pagamentos confirmados no período"}</b>
        <span>
          {base === "baixa"
            ? "Veja também a competência para conferir registros sem data de baixa."
            : "Escolha outro intervalo ou confira os lançamentos abaixo."}
        </span>
        {pontos.some(habilitado) && (
          <button
            type="button"
            className="pi-btn"
            onClick={() =>
              abrir({
                rotulo: "Lançamentos do período",
                itens: itens.filter((l) => ativos.includes(l.grupo)),
              })}
          >
            Ver lançamentos
          </button>
        )}
      </div>
    );
  }
  return (
    <div
      className="pi-chart-viewport"
      tabIndex={0}
      role="group"
      aria-label="Evolução em reais. Selecione uma barra para ver os pagamentos."
    >
      <div
        className={"pi-chart" + (mesmoAno && meses.length > 6 ? " pi-year" : "")}
        style={{ minWidth: largura }}
      >
        <div className="pi-plot">
          {marcas.map((n) => (
            <div
              aria-hidden
              key={n}
              className={"pi-axis" + (n === 0 ? " pi-zero" : "")}
              style={{ top: ((superior - n) / escala * 100) + "%" }}
            >
              <span>{eixo(n)}</span>
            </div>
          ))}
          <div className="pi-bars">
            {pontos.map((p, i) => {
              const linhas = p.linhas.filter((l) => ativos.includes(l.grupo));
              const rotulo = labelData(p.k);
              const dia = p.k.slice(8);
              const legenda = p.k === "sem-data"
                ? "S/d"
                : diario
                ? (i === 0 || dia === "01" || Number(dia) % 5 === 0 || linhas.length ? dia : "")
                : (!mesmoAno ? rotulo.slice(0, 3) + "/" + rotulo.slice(-2) : rotulo.slice(0, 3));
              const ativo = !!linhas.length;
              const valor = soma(linhas);
              const divisoes = (positivo: boolean) =>
                ativos.filter((g) => positivo ? p.valores[g] > 0 : p.valores[g] < 0).map((g) => (
                  <i
                    key={g}
                    style={{
                      height: (Math.abs(p.valores[g]) / escala * 100) + "%",
                      backgroundColor: cores[g],
                    }}
                  />
                ));
              return (
                <button
                  type="button"
                  key={p.k}
                  disabled={!ativo}
                  className={"pi-slot" + (p.futuro ? " pi-future" : "")}
                  onMouseEnter={() => ver(p.k)}
                  onMouseLeave={() => ver("")}
                  onFocus={() => ver(p.k)}
                  onBlur={() => ver("")}
                  aria-label={rotulo + ", " +
                    (ativo ? dinheiro(valor) : p.futuro ? "período futuro" : "sem registro")}
                  onClick={() => {
                    ver("");
                    abrir({ rotulo, itens: linhas });
                  }}
                >
                  <span className="pi-stack" style={{ bottom: inferior / escala * 100 + "%" }}>
                    {divisoes(true)}
                  </span>
                  <span className="pi-stack pi-below" style={{ top: superior / escala * 100 + "%" }}>
                    {divisoes(false)}
                  </span>
                  {ativo && !diario && pontos.length <= 12 && valor > 0 && !piso &&
                    (
                      <span
                        aria-hidden
                        className={"pi-bar-label" + (pontos.length <= 6 ? " pi-short" : "")}
                        style={{ bottom: (acima[i] / escala * 100) + "%" }}
                      >
                        {eixo(valor)}
                      </span>
                    )}
                  {!p.futuro && !ativo && <em>–</em>}
                  <span className="pi-caption">{legenda}</span>
                </button>
              );
            })}
          </div>
          {ponto && habilitado(ponto) && (
            <div
              className="pi-tip"
              role="tooltip"
              style={{
                left: "clamp(0px, calc(" + ((indice + .5) / pontos.length * 100) +
                  "% - 110px), 100% - 220px)",
              }}
            >
              <strong>{labelData(ponto.k)}</strong>
              {ativos.filter((g) => ponto.valores[g] !== 0).map((g) => (
                <div key={g}>
                  {grupos[g]} <b>{dinheiro(ponto.valores[g])}</b>
                </div>
              ))}
              <div className="pi-tip-total">
                Total <b>{dinheiro(soma(ponto.linhas.filter((l) => ativos.includes(l.grupo))))}</b>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Detalhe(
  { escolha, fechar, abrirMes }: { escolha: Escolha; fechar: () => void; abrirMes: Props["abrirMes"] },
) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = modal.current;
    el?.showModal?.();
    return () => el?.close?.();
  }, []);
  return (
    <dialog
      ref={modal}
      className="pi-modal"
      aria-label="Detalhamento dos pagamentos"
      onCancel={fechar}
      onClick={(e) => {
        if (e.target === modal.current) fechar();
      }}
    >
      <div className="pi-paper">
        <div className="pi-between">
          <div>
            <small>
              {escolha.rotulo} · {escolha.itens.length}{" "}
              {escolha.itens.length === 1 ? "lançamento" : "lançamentos"}
            </small>
            <h3>{dinheiro(soma(escolha.itens))}</h3>
          </div>
          <button type="button" className="pi-icon" aria-label="Fechar lançamentos" onClick={fechar}>
            <X />
          </button>
        </div>
        <div className="pi-scroll">
          {escolha.itens.map((l) => (
            <article key={l.p.id}>
              <div className="pi-between">
                <b>{l.p.tipo}{l.p.detalhadoPeloMubi && " · Detalhado pelo Mubi"}</b>
                <strong>{dinheiro(l.centavos)}</strong>
              </div>
              <small>
                {idMubiDe(l.p) ? "Título " + idMubiDe(l.p) : "Registro do RH"} · Baixa{" "}
                {l.p.pagoEm ? formatDate(l.p.pagoEm) : "sem data"} · Vencimento{" "}
                {formatDate(l.p.dataPagamento)}
              </small>
              <button
                type="button"
                className="pi-link"
                onClick={() => {
                  fechar();
                  abrirMes(l.p.competencia);
                }}
              >
                Conferir {competenciaLabel(l.p.competencia)} <ChevronRight />
              </button>
            </article>
          ))}
        </div>
      </div>
    </dialog>
  );
}

function Composicao({ itens, abrir }: { itens: Item[]; abrir: (x: Escolha) => void }) {
  const lista = agrupar(itens.filter((l) => l.grupo === "adicionais"));
  const total = lista.reduce((v, l) => v + l.valor, 0);
  const positivo = total > 0 && lista.every((l) => l.valor >= 0);
  let atual = 0;
  const partes = lista.map((l, i) => {
    const inicio = atual;
    if (positivo) atual += 100 * l.valor / total;
    return paleta[i % paleta.length] + " " + inicio + "% " + atual + "%";
  });
  return (
    <section className="pi-paper pi-padded">
      <div className="pi-between">
        <h3>Composição dos adicionais</h3>
        <Coins />
      </div>
      {!lista.length
        ? <p className="pi-note">Nenhum adicional identificado nesta ficha para o período.</p>
        : (
          <div className="pi-extra">
            <div
              className="pi-ring"
              style={positivo ? { background: "conic-gradient(" + partes.join(",") + ")" } : undefined}
            >
              <div>
                <small>Adicionais</small>
                <b>{dinheiro(total)}</b>
              </div>
            </div>
            <div className="pi-verbas">
              {lista.map((l, i) => (
                <button
                  type="button"
                  key={l.tipo}
                  onClick={() => abrir({ rotulo: l.tipo, itens: l.linhas })}
                >
                  <i style={{ background: paleta[i % paleta.length] }} />
                  <span>{l.tipo}</span>
                  <small>{positivo ? pct(l.valor / total) : ""}</small>
                  <b>{dinheiro(l.valor)}</b>
                  <ChevronRight />
                </button>
              ))}
            </div>
          </div>
        )}
    </section>
  );
}

export function PainelIndividual(props: Props) {
  const { pessoa, pagamentos: originais, hoje } = props;
  const agora = hoje.slice(0, 7);
  const [ref, definir] = useState(agora);
  const [tam, periodo] = useState(12);
  const [custom, personalizar] = useState<Periodo>({ inicio: ref, fim: ref });
  const [base, basear] = useState<Base>("baixa");
  const [empresa, modo] = useState(false);
  const [filtro, filtrar] = useState<Grupo[]>([]);
  const [horas, soHoras] = useState(false);
  const [detalhe, abrir] = useState<(Escolha & { pessoa: string }) | null>(null);
  useEffect(() => {
    abrir(null);
  }, [originais, pessoa?.id]);
  const intervalo = tam ? janela(ref, tam) : custom;
  const ano = Number(intervalo.fim.slice(0, 4));
  const anoInicio = Number(intervalo.inicio.slice(0, 4));
  const sessao = props.sessaoFinanceira && originais.some(p => p.tipo === "Honorários adicionais")
    ? props.sessaoFinanceira : "";
  const fim = useCaixaAno(ano, ano <= Number(agora.slice(0, 4)) ? sessao : "");
  const inicio = useCaixaAno(anoInicio, anoInicio < ano ? sessao : "");
  const pagamentos = useMemo(() => {
    const anteriores = detalharParaConsulta(anoInicio, hoje, inicio.dados, originais);
    return detalharParaConsulta(ano, hoje, fim.dados, anteriores);
  }, [anoInicio, ano, hoje, originais, inicio.dados, fim.dados]);
  const primeiro = useMemo(() => {
    const anos = pagamentos.flatMap((p) => [p.competencia, p.pagoEm?.slice(0, 7) ?? ""]).filter((m) =>
      mesValido(m) && m < agora
    );
    return (anos.sort()[0] || agora).slice(0, 4) + "-01";
  }, [pagamentos, agora]);
  const valido = mesValido(intervalo.inicio) && mesValido(intervalo.fim) &&
    intervalo.inicio <= intervalo.fim &&
    intervalo.inicio >= primeiro && (tam !== 0 || intervalo.fim <= agora);
  const fonte = useMemo(() => lerPessoa(pagamentos, pessoa?.id ?? "", base, hoje), [
    pagamentos,
    pessoa?.id,
    base,
    hoje,
  ]);
  const contrato = contratoDaFicha(pessoa, props.situacao);
  const d = useMemo(
    () =>
      indicadores(
        fonte,
        valido ? { inicio: intervalo.inicio, fim: intervalo.fim } : { inicio: agora, fim: agora },
        base,
        hoje,
        contrato,
      ),
    [fonte, intervalo.inicio, intervalo.fim, base, hoje, valido, agora, contrato],
  );
  const opcoes = empresa ? custos : ganhos;
  const ativos: Grupo[] = horas ? ["adicionais"] : filtro.length ? filtro : opcoes;
  const limpar = () => {
    soHoras(false);
    filtrar([]);
  };
  const total = d.totais;
  // A lista já está conciliada por título, pessoa e período. O destaque
  // apenas detalha os ganhos existentes, sem recalcular custos ou reservas.
  const decimo = d.itens.filter(l => ehDecimo(l.p.tipo));
  const outrasVerbas = d.itens.filter(l => l.grupo === "outros" && !ehDecimo(l.p.tipo));
  const tem = (...tipos: Grupo[]) => d.itens.some((i) => tipos.includes(i.grupo));
  const selecionar = (g: Grupo) => {
    soHoras(false);
    filtrar(filtro.length === 1 && filtro[0] === g ? [] : [g]);
  };
  const mostrar = (x: Escolha) => abrir({ ...x, pessoa: pessoa?.id ?? "" });
  const registrados = tem(...ganhos);
  const principal = empresa ? total.custo : total.recebido;
  const anterior = empresa ? d.anterior?.custo : d.anterior?.recebido;
  // A baixa no início do mês pode pertencer à competência anterior.
  const parcial = (m: string) => props.pendentes.has(m) ||
    (base === "baixa" && props.pendentes.has(moverMes(m, -1)));
  const anteriorPendente = d.anteriores.some(parcial);
  const haPendencias = d.meses.some(parcial);
  const variacao = !anteriorPendente && (!empresa || d.custoComparavel) && anterior && anterior > 0
    ? (principal - anterior) / anterior
    : null;
  const outras = tem("outros", "despesas");
  const linhas = d.itens.filter((l) => ativos.includes(l.grupo) && (!horas || l.p.tipo === "Horas Extras"));
  const motivo = d.pendencias.reduce(
    (m, e) => m.set(e.razao, (m.get(e.razao) ?? 0) + 1),
    new Map<string, number>(),
  );
  const ranking = d.ranking.filter(r => !parcial(r.m));
  const extremos = (i: number) =>
    ranking[i] ? dinheiro(ranking[i].valor) + " · " + competenciaLabel(ranking[i].m) : "Sem mês fechado";
  const inicial = d.meses[0], final = d.meses[d.meses.length - 1];
  const periodoTexto = inicial === final
    ? competenciaLabel(inicial)
    : competenciaLabel(inicial) + " a " + competenciaLabel(final);
  const porcentagem = total.recebido > 0 ? pct(total.adicionais / total.recebido) : "";
  const metricas = [
    { label: "Salário", tipo: "salario" as const, icon: Wallet, nota: "Com adiantamentos" },
    {
      label: "Adicionais",
      tipo: "adicionais" as const,
      icon: Coins,
      nota: porcentagem && tem("adicionais") ? porcentagem + " do recebido" : "Extras e incentivos",
    },
    { label: "Benefícios", tipo: "beneficios" as const, icon: Gift, nota: "Lançados na ficha" },
    { label: "Impostos e encargos", tipo: "impostos" as const, icon: Landmark, nota: "FGTS e INSS lançados" },
  ];
  return (
    <section className="pi" aria-label="Painel individual de remuneração">
      <Pessoa {...props} />
      {!pessoa
        ? <p className="pi-note">Escolha uma pessoa do quadro ou inclua quem saiu.</p>
        : ehSocio(pessoa)
        ? (
          <p className="pi-note">
            Os pagamentos da direção ficam separados da folha. Consulte o demonstrativo mensal ou a aba
            Pagamentos societários.
          </p>
        )
        : (
          <>
            <div className="pi-paper pi-main">
              <div className="pi-view pi-between">
                <div className="pi-segment" role="group" aria-label="Visão do demonstrativo">
                  <button
                    type="button"
                    aria-pressed={!empresa}
                    onClick={() => {
                      modo(false);
                      limpar();
                    }}
                  >
                    <UserRound />Ganhos
                  </button>
                  <button
                    type="button"
                    aria-pressed={empresa}
                    onClick={() => {
                      modo(true);
                      limpar();
                    }}
                  >
                    <BriefcaseBusiness />Custo + reservas
                  </button>
                </div>
                <div className="pi-line pi-basis">
                  <CalendarDays />
                  <select
                    aria-label="Critério do período"
                    value={base}
                    onChange={(e) => basear(e.target.value as Base)}
                  >
                    <option value="baixa">Data de pagamento</option>
                    <option value="competencia">Competência da folha</option>
                  </select>
                </div>
              </div>
              <Calendario
                mes={ref}
                tamanho={tam}
                personalizado={custom}
                hoje={hoje}
                primeiro={primeiro}
                mudar={(m, n, customizado) => {
                  definir(m);
                  periodo(n);
                  if (customizado) personalizar(customizado);
                }}
              />
              {!valido
                ? (
                  <p className="pi-note" role="alert">
                    Escolha um intervalo de {competenciaLabel(primeiro)} a{" "}
                    {competenciaLabel(agora)}, com o mês inicial antes ou igual ao final.
                  </p>
                )
                : (
                  <>
                    {(inicio.erro || fim.erro) && (
                      <p role="status" className="pi-note">
                        {inicio.dados || fim.dados ? "Último detalhamento disponível." : "Usando as verbas originais do RH."}
                        {" "}O detalhamento será atualizado automaticamente.
                      </p>
                    )}
                    {empresa && (
                      <section className="pi-estimativa" aria-label="Composição do custo">
                        <h3>Custo registrado + Reservas estimadas (CLT)</h3>
                        {d.itens.length > 0 && (
                          <dl>
                            <div><dt>Custo registrado</dt><dd>{dinheiro(total.custo)}</dd></div>
                            <div><dt>Reservas CLT</dt><dd>{formatBRL(d.provisoes.total)}</dd></div>
                            <div><dt>Estimativa do período</dt><dd>{dinheiro(d.custoComReservas)}</dd></div>
                          </dl>
                        )}
                        <p>{contrato === "A confirmar"
                          ? "Sem reservas. Confirme o tipo de contrato em Editar colaborador."
                          : contrato !== "CLT" ? "Sem reservas CLT para este vínculo."
                          : "Base CLT de " + formatBRL(d.provisoes.bruto) + " em salários e adiantamentos. FGTS de 8%, 13º de 1/12 e férias de 1/12 com 1/3."}</p>
                        <p>INSS patronal, RAT/FAP e Terceiros não estão incluídos. O gráfico mostra apenas os valores registrados.</p>
                      </section>
                    )}
                    <div className="pi-grid" aria-live="polite">
                      <div className="pi-hero">
                        <span>{empresa ? "Custo registrado" : "Total recebido"}</span>
                        <strong>{tem(...opcoes) ? dinheiro(principal) : "Sem registro"}</strong>
                        <small>
                          {variacao !== null && !haPendencias
                            ? (
                              <>
                                {variacao < 0 ? <ArrowDownRight /> : <ArrowUpRight />}
                                {pct(variacao)} sobre o período anterior
                              </>
                            )
                            : periodoTexto}
                        </small>
                      </div>
                      {metricas.map(({ tipo, label, nota, icon: Icon }) => (
                        <button
                          key={tipo}
                          type="button"
                          className="pi-metric"
                          disabled={!tem(tipo)}
                          onClick={() =>
                            mostrar({ rotulo: label, itens: d.itens.filter((l) => l.grupo === tipo) })}
                        >
                          <span>
                            <i style={{ "--pi-color": cores[tipo] } as CSSProperties}>
                              <Icon />
                            </i>
                            {label}
                          </span>
                          <strong>{tem(tipo) ? dinheiro(total[tipo]) : "Sem registro"}</strong>
                          <small>{nota}</small>
                        </button>
                      ))}
                      <button
                        type="button"
                        className="pi-metric pi-total"
                        disabled={empresa ? !registrados : !d.itens.length}
                        onClick={() => {
                          modo(!empresa);
                          limpar();
                        }}
                      >
                        <span>
                          <i>
                            <BadgeDollarSign />
                          </i>
                          {empresa ? "Total recebido" : "Custo registrado"}
                        </span>
                        <strong>
                          {(empresa ? registrados : d.itens.length)
                            ? dinheiro(empresa ? total.recebido : total.custo)
                            : "Sem registro"}
                        </strong>
                        <small>
                          {empresa
                            ? "Ver ganhos"
                            : d.semEncargos.length
                            ? "Ver custo parcial"
                            : "Ver custo + reservas"} <ChevronRight />
                        </small>
                      </button>
                    </div>
                    {decimo.length > 0 && (
                      <section
                        aria-label="13º salário pago"
                        className="pi-between mt-3 rounded-xl border border-[var(--line)] bg-[var(--pale)] px-4 py-3"
                      >
                        <div>
                          <h3>13º salário pago · {dinheiro(soma(decimo))}</h3>
                          <small>Já incluído no total recebido do período</small>
                        </div>
                        <div className="pi-line">
                          {decimo.map(({ p, centavos }) => (
                            <span key={p.id} className="pi-line rounded-lg bg-[var(--paper)] px-3 py-1">
                              <small>{p.pagoEm ? formatDate(p.pagoEm) : "Baixa sem data"}</small>
                              <b>{dinheiro(centavos)}</b>
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="pi-link"
                          onClick={() => mostrar({ rotulo: "13º salário pago", itens: decimo })}
                        >
                          Ver lançamentos <ChevronRight />
                        </button>
                      </section>
                    )}
                    <div className="pi-between pi-heading">
                      <div>
                        <h3>{empresa ? "Custo da empresa" : "Ganhos do colaborador"}</h3>
                        <small>
                          {periodoTexto} · {base === "baixa" ? "Por data de baixa" : "Por competência"}
                          {d.meses.length === 1 && base === "competencia" ? " (vencimentos de 16 a 15)" : ""}
                        </small>
                      </div>
                      <div className="pi-line">
                        {(empresa && d.semEncargos.length > 0) && (
                          <span className="pi-status">Custo parcial</span>
                        )}
                        {(d.parcial || haPendencias) && (
                          <span className="pi-status">
                            {final >= agora ? "Período em andamento" : "Valores parciais"}
                          </span>
                        )}
                        <button
                          type="button"
                          className="pi-btn"
                          disabled={!linhas.length}
                          onClick={() => mostrar({ rotulo: periodoTexto, itens: linhas })}
                        >
                          <ReceiptText />Lançamentos ({linhas.length})
                        </button>
                      </div>
                    </div>
                    <div className="pi-legend" role="group" aria-label="Exibir no gráfico">
                      <button type="button" aria-pressed={!horas && !filtro.length} onClick={limpar}>
                        <ListFilter />Todos
                      </button>
                      {opcoes.filter((g) => g !== "despesas" || tem(g)).map((g) => (
                        <button
                          key={g}
                          type="button"
                          aria-pressed={filtro.length === 1 && filtro.includes(g)}
                          onClick={() => selecionar(g)}
                        >
                          <i style={{ backgroundColor: cores[g] }} />
                          {grupos[g]}
                          {filtro.length === 1 && filtro.includes(g) && <Check />}
                        </button>
                      ))}
                      <button
                        type="button"
                        aria-pressed={filtro.length === 2}
                        onClick={() => {
                          soHoras(false);
                          filtrar(filtro.length === 2 ? [] : ["salario", "adicionais"]);
                        }}
                      >
                        Salário + adicionais
                      </button>
                      <button
                        type="button"
                        aria-pressed={horas}
                        onClick={() => {
                          filtrar([]);
                          soHoras(!horas);
                        }}
                      >
                        Só horas extras{horas && <Check />}
                      </button>
                      <strong aria-live="polite">
                        {linhas.length ? dinheiro(soma(linhas)) : "Sem registro"}
                      </strong>
                    </div>
                    <Barras
                      key={pessoa.id + base + inicial + final + ativos.join() + horas}
                      itens={horas ? linhas : d.itens}
                      mesesComDados={d.itens.length > 0}
                      meses={d.meses}
                      base={base}
                      hoje={hoje}
                      ativos={ativos}
                      abrir={mostrar}
                    />
                    <div className="pi-caption-row">
                      <small>
                        {base === "baixa"
                          ? "Mubi e RH com data de baixa."
                          : "Registros pagos na competência, incluindo lançamentos locais."}{" "}
                        {linhas.length > 0 && "Selecione uma barra para abrir os valores."}
                        {d.meses.length === 1 && linhas.length > 0 && (
                          <span className="pi-swipe">Deslize o gráfico para ver os outros dias.</span>
                        )}
                      </small>
                      <small>
                        {d.meses.length === 1
                          ? (d.comDados.length ? "Com recebimento no mês" : "Sem recebimento registrado")
                          : `${d.comDados.length} de ${d.meses.length} meses com recebimento`}
                      </small>
                    </div>
                    {d.duplicatas > 0 && (
                      <p className="pi-note pi-copias">
                        {d.duplicatas} {d.duplicatas === 1 ? "duplicata ignorada" : "duplicatas ignoradas"}.
                        {" "}Cada título válido entra uma vez no período.
                      </p>
                    )}
                    {(haPendencias || motivo.size > 0 || d.semEncargos.length > 0 || d.parcial) &&
                      (
                        <details className="pi-warn">
                          <summary>
                            <CircleHelp /> {motivo.size
                              ? d.pendencias.length + (d.pendencias.length === 1
                                ? " registro fora do cálculo"
                                : " registros fora do cálculo")
                              : "Cobertura dos dados"}
                            {d.semEncargos.length > 0
                              ? " · Encargos sem lançamento em " + d.semEncargos.length +
                                (d.semEncargos.length === 1 ? " mês" : " meses")
                              : ""}
                          </summary>
                          {motivo.size > 0 && (
                            <p>
                              {[...motivo.entries()].map(([k, v]) => k + " (" + v + ")").join(" · ")}. Sem
                              baixa datada, a pendência aparece na competência de origem.
                            </p>
                          )}
                          {haPendencias && (
                            <p>
                              Esta ficha inclui apenas pagamentos vinculados à pessoa. O RH atualiza os
                              totais e as comparações à medida que recebe as baixas.
                            </p>
                          )}
                          {d.parcial && (
                            <p>
                              Períodos abertos, sem recebimento ou com pendências da ficha ficam fora da
                              comparação com o período anterior.
                            </p>
                          )}
                          {d.semEncargos.length > 0 && (
                            <p>
                              O custo pode estar incompleto. Sem FGTS ou INSS individual em{" "}
                              {d.semEncargos.map(competenciaLabel).join(", ")}. As reservas ficam separadas.
                            </p>
                          )}
                        </details>
                      )}
                  </>
                )}
            </div>
            {valido && (
              <>
                <div className="pi-columns">
                  <Composicao itens={d.itens} abrir={mostrar} />
                  <section className="pi-paper pi-padded pi-insights">
                    <div className="pi-between">
                      <h3>Resumo dos ganhos</h3>
                      <Wallet />
                    </div>
                    {[
                      ["Recebido em " + d.ano, dinheiro(d.anual)],
                      [
                        "Além de salário e adiantamentos",
                        dinheiro(registrados ? total.recebido - total.salario : null),
                      ],
                      ...(outrasVerbas.length ? [[
                        decimo.length ? "Outras verbas sem o 13º" : "Outras verbas do período",
                        dinheiro(soma(outrasVerbas)),
                      ]] : []),
                      ["Média dos meses com recebimento", haPendencias ? "Série incompleta" : dinheiro(d.media)],
                      [
                        "Média de " + competenciaLabel(d.ultimos[0]) + " a " + competenciaLabel(d.ultimos[5]),
                        d.media6 === null || d.ultimos.some(parcial) ? "Série incompleta" : dinheiro(d.media6),
                      ],
                      ["Maior mês fechado", extremos(0)],
                      ["Menor mês fechado", extremos(ranking.length - 1)],
                    ].map(([k, v]) => (
                      <div key={k} className="pi-kv">
                        <span>{k}</span>
                        <b>{v}</b>
                      </div>
                    ))}
                    <small>
                      O total recebido inclui benefícios e outras verbas. Encargos e despesas da empresa
                      aparecem no custo.
                    </small>
                  </section>
                </div>
                <details className="pi-paper pi-reserve" open={empresa}>
                  <summary>
                    Encargos, outras verbas e provisões <ChevronDown />
                  </summary>
                  <div className="pi-columns">
                    <div>
                      <h4>Registros da ficha</h4>
                      {agrupar(d.itens.filter((l) =>
                        l.grupo === "impostos" || l.grupo === "outros" || l.grupo === "despesas" ||
                        l.grupo === "beneficios"
                      )).map((l) => (
                        <button
                          key={l.tipo}
                          className="pi-kv"
                          type="button"
                          onClick={() => mostrar({ rotulo: l.tipo, itens: l.linhas })}
                        >
                          <span>{l.tipo}</span>
                          <b>{dinheiro(l.valor)}</b>
                        </button>
                      ))}
                      {!outras && !tem("impostos", "beneficios") && <p>Sem outros lançamentos.</p>}
                      <p>
                        O custo registrado soma os ganhos, os encargos e as despesas da empresa que constam na
                        ficha. Pode haver impostos sem rateio individual.
                      </p>
                    </div>
                    <div>
                      <h4>Reservas estimadas (CLT)</h4>
                      {d.provisoes.bruto > 0
                        ? (
                          <>
                            {[["FGTS estimado", d.provisoes.fgts], ["13º estimado", d.provisoes.decimoTerceiro], [
                              "Férias e adicional",
                              d.provisoes.ferias,
                            ]].map(([k, v]) => (
                              <div className="pi-kv" key={k}>
                                <span>{k}</span>
                                <b>{formatBRL(Number(v))}</b>
                              </div>
                            ))}
                            <p>
                              Estimativas sobre {formatBRL(d.provisoes.bruto)}{" "}
                              de salários e adiantamentos do intervalo. Ficam fora do custo registrado para
                              evitar dupla contagem.
                            </p>
                          </>
                        )
                        : <p>{contrato === "A confirmar" ? "Vínculo a confirmar. Reservas zeradas até a confirmação de CLT."
                          : contrato !== "CLT" ? "Este vínculo não gera reservas CLT."
                          : "Sem salário ou adiantamento para estimar as reservas."}</p>}
                    </div>
                  </div>
                </details>
                {detalhe && detalhe.pessoa === pessoa.id && (
                  <Detalhe
                    escolha={detalhe}
                    fechar={() => abrir(null)}
                    abrirMes={props.abrirMes}
                  />
                )}
              </>
            )}
          </>
        )}
    </section>
  );
}
