import { useState, useMemo } from "react";
import {
  AreaChart,
  Area,
  Tooltip,
  ResponsiveContainer,
  YAxis,
  XAxis,
  CartesianGrid,
  Bar,
  Line,
  ComposedChart,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { ArrowDownUp, ChevronLeft, ChevronRight, Download, FileSpreadsheet, Maximize2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { formatBRL, formatDate } from "@/lib/format";
import { idMubiDe } from "@/lib/custos";
import { competenciaLabel } from "@/lib/folha";
import { mediaMovel, type Linha } from "@/lib/analisesSilk";
import type { ReactNode } from "react";

export const moeda = (v: number | null | undefined) => (v == null ? "—" : formatBRL(v));
export const pct = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
export type Celula = number | string | null;
export type Tabela = {
  titulo: string;
  colunas: string[];
  linhas: Celula[][];
  selecionar?: (i: number) => void;
  nota?: string;
};
export type Baixar = (titulo: string, colunas: string[], linhas: Celula[][], formato: "pdf" | "xlsx") => void;
export const cores = ["#087e7b", "#3374cd", "#8461cc", "#c58116", "#c44378", "#4389a9", "#578441", "#a7776a",
  "#255581", "#886832", "#be4b2b", "#238d55", "#945685", "#5359c8", "#337d91", "#726054"];
export const contaNome = (c: string) => {
  const grupos = [
    "",
    "Farmácia",
    "Saúde e segurança",
    "Contribuições sindicais",
    "Salários",
    "Adiantamentos",
    "Férias",
    "13º salário",
    "Transporte",
    "Rescisões",
    "Estágios",
    "Uniformes",
    "FGTS e repasses",
    "INSS",
    "Adicionais",
    "Alimentação e eventos",
    "Treinamentos",
    "Convênios",
    "Vagas",
    "Serviços jurídicos",
    "Outros benefícios",
    "Outros adicionais",
    "Seleção",
    "Comissão comercial",
    "Transporte avulso",
    "Auxílio-combustível",
  ];
  const nome = /^2\.1\.\d+$/.test(c) && grupos[Number(c.split(".")[2])];
  return nome ? c + " · " + nome : c;
};
export function titulos(linhas: Linha[], titulo = "Detalhamento dos lançamentos"): Tabela {
  return {
    titulo,
    colunas: [
      "Período",
      "Competência",
      "Pessoa e ID",
      "Título",
      "Verba",
      "Conta",
      "Origem",
      "Vencimento",
      "Baixa",
      "Estado",
      "Valor (R$)",
    ],
    linhas: linhas.flatMap((l) =>
      l.itens.map(({ p, origem, conta }) => [
        l.mes,
        p.competencia,
        l.nome,
        idMubiDe(p) || "Sem título ERP",
        p.tipo,
        conta,
        origem,
        formatDate(p.dataPagamento),
        p.pagoEm ? formatDate(p.pagoEm) : "Sem data",
        p.statusErp || "Registro do RH",
        p.valor,
      ]),
    ),
    nota: "Lançamentos registrados. As estimativas e as parcelas de rateio ficam fora da lista de títulos. Juros, descontos e valor original só podem ser detalhados na origem quando não vêm na consulta.",
  };
}
export function Grade({ dados, baixar, limite = 12 }: { dados: Tabela; baixar: Baixar; limite?: number }) {
  const [termo, buscar] = useState(""),
    [pagina, ir] = useState(0),
    [ordem, ordenar] = useState({ i: -1, f: 1 });
  const lista = useMemo(() => {
    const normal = (x: Celula) =>
      String(x ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
    const t = normal(termo.trim());
    const l = dados.linhas
      .map((linha, i) => ({ linha, i }))
      .filter(({ linha }) => !t || linha.some((c) => normal(c).includes(t)));
    const pos = ordem.i;
    if (pos >= 0 && pos < dados.colunas.length)
      l.sort((a, b) => {
        const x = a.linha[pos],
          y = b.linha[pos];
        if (x == null || y == null) return Number(x == null) - Number(y == null);
        const iso = (s: string) => s.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, "$3-$2-$1");
        return (
          ordem.f *
          (typeof x === "number" && typeof y === "number"
            ? x - y
            : iso(String(x)).localeCompare(iso(String(y)), "pt-BR", { numeric: true }))
        );
      });
    return l;
  }, [dados, ordem, termo]);
  const max = Math.max(0, Math.ceil(lista.length / limite) - 1),
    pag = Math.min(max, pagina);
  return (
    <section className="sf-panel">
      <div className="sf-row">
        <h3>{dados.titulo}</h3>
        <input
          type="search"
          aria-label={"Buscar em " + dados.titulo}
          placeholder="Buscar na tabela"
          value={termo}
          onChange={(e) => {
            buscar(e.target.value);
            ir(0);
          }}
        />
        {(["pdf", "xlsx"] as const).map((f) => (
          <button
            key={f}
            disabled={!lista.length}
            onClick={() =>
              baixar(
                dados.titulo + (termo ? " · seleção da tabela" : ""),
                dados.colunas,
                lista.map((l) => l.linha),
                f,
              )
            }
          >
            {f === "pdf" ? <Download size={15} /> : <FileSpreadsheet size={15} />}
            {f === "pdf" ? "PDF" : "Excel"}
          </button>
        ))}
      </div>
      {dados.nota && <p className="sf-note">{dados.nota}</p>}
      {!lista.length ? (
        <p className="sf-empty">
          {termo ? "Nenhuma correspondência." : "Sem registros disponíveis para este recorte."}
        </p>
      ) : (
        <>
          <div className="sf-scroll" tabIndex={0} aria-label={dados.titulo}>
            <table>
              <thead>
                <tr>
                  {dados.colunas.map((k, i) => (
                    <th key={k} aria-sort={ordem.i !== i ? "none" : ordem.f === 1 ? "ascending" : "descending"}>
                      <button
                        onClick={() => {
                          ordenar({ i, f: ordem.i === i ? -ordem.f : 1 });
                          ir(0);
                        }}
                      >
                        {k}
                        <ArrowDownUp size={12} />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lista.slice(pag * limite, (pag + 1) * limite).map(({ linha, i }) => (
                  <tr
                    key={i}
                    onClick={dados.selecionar ? () => dados.selecionar?.(i) : undefined}
                    className={(dados.selecionar ? "sf-click " : "") + (dados.colunas[dados.colunas.length - 1] === "Detalhe (R$)" && linha[linha.length - 1] != null ? "sf-subconta" : "")}
                  >
                    {linha.map((c, j) => (
                      <td key={j} className={typeof c === "number" ? "sf-num" : ""}>
                        {j === 0 && dados.selecionar ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              dados.selecionar?.(i);
                            }}
                          >
                            {c}
                            <ChevronRight size={13} />
                          </button>
                        ) : typeof c === "number" ? (
                          dados.colunas[j]?.includes("R$") ? (
                            moeda(c)
                          ) : dados.colunas[j]?.includes("%") ? (
                            pct(c)
                          ) : (
                            c.toLocaleString("pt-BR")
                          )
                        ) : (
                          (c ?? "—")
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sf-row sf-foot">
            <span>
              {pag * limite + 1} a {Math.min((pag + 1) * limite, lista.length)} de {lista.length}
            </span>
            <button disabled={!pag} aria-label="Página anterior" onClick={() => ir(pag - 1)}>
              <ChevronLeft size={16} />
            </button>
            <button aria-label="Página seguinte" disabled={pag === max} onClick={() => ir(pag + 1)}>
              <ChevronRight size={16} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export function Cartao({
  titulo,
  valor,
  nota,
  serie,
  cor = 0,
  abrir,
}: {
  titulo: string;
  valor: string;
  nota: string;
  serie: (number | null)[];
  cor?: number;
  abrir: () => void;
}) {
  return (
    <button className="sf-card" onClick={abrir}>
      <span>
        {titulo}
        <ChevronRight size={16} />
      </span>
      <b>{valor}</b>
      <small>{nota}</small>
      <div aria-hidden="true" style={{ height: 36, width: "100%" }}>
        {serie.some((v) => v != null) && (
          <ResponsiveContainer width="100%" height="100%" minWidth={1}>
            <AreaChart data={serie.map((y) => ({ y }))} margin={{ left: 1, right: 1, top: 3, bottom: 1 }}>
              <Area
                dataKey="y"
                type="linear"
                stroke={cores[cor]}
                fill={cores[cor]}
                strokeWidth={2}
                fillOpacity={0.1}
                dot={serie.length === 1}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </button>
  );
}
export function Painel({ titulo, nota, children }: { titulo: string; nota?: string; children: ReactNode }) {
  const [amplo, mudar] = useState(false);
  return (
    <section className="sf-panel">
      <div className="sf-row">
        <h3>{titulo}</h3>
        <button aria-label={"Ampliar " + titulo} onClick={() => mudar(true)}>
          <Maximize2 size={15} />
        </button>
      </div>
      {nota && <p className="sf-note">{nota}</p>}
      {!amplo ? (
        children
      ) : (
        <Modal aberto titulo={titulo} onFechar={() => mudar(false)} largura="max-w-7xl">
          <div className="sf sf-wide">{children}</div>
        </Modal>
      )}
    </section>
  );
}
export type Ponto = { mes: string; parcial: boolean; [k: string]: number | string | boolean | null };
export function Evolucao({
  pontos,
  abrir,
  variaveis,
  iniciais,
  titulo = "Evolução mensal",
}: {
  titulo?: string;
  pontos: Ponto[];
  abrir: (m: string) => void;
  variaveis: Record<string, string>;
  iniciais: string[];
}) {
  const [vars, setVars] = useState(iniciais),
    [media, mudar] = useState(0),
    [pilha, empilhar] = useState(false);
  const chave = vars[0];
  const numeros = pontos.map((p) => (p.parcial ? null : (p[chave] as number | null)));
  const mm = mediaMovel(numeros, media);
  const dados = pontos.map((p, i) => ({
    ...p,
    rotulo: competenciaLabel(p.mes) + (p.parcial ? " *" : ""),
    movel: mm[i],
  }));
  const permitePilha = vars.every((k) =>
    ["salarios", "adiantamentos", "adicionais", "beneficios", "encargos", "outros", "decimo"].includes(k),
  );
  const tem = pontos.some((p) => vars.some((k) => p[k] != null));
  return (
    <Painel
      titulo={titulo}
      nota="Selecione as séries e abra um mês para ver a composição. Lacunas indicam dados ausentes. O asterisco indica uma leitura parcial."
    >
      <div className="sf-row sf-legend">
        {Object.entries(variaveis).map(([k, v], i) => (
          <button
            key={k}
            aria-pressed={vars.includes(k)}
            disabled={vars.length === 1 && vars.includes(k)}
            onClick={() => setVars(vars.includes(k) ? vars.filter((x) => x !== k) : [...vars, k])}
          >
            <i style={{ background: cores[i % cores.length] }} />
            {v}
          </button>
        ))}
      </div>
      {tem ? (
        <div className="sf-plot">
          <ResponsiveContainer minWidth={1} width="100%" height="100%">
            <ComposedChart
              data={dados}
              margin={{ top: 12, right: 14, bottom: 0, left: 0 }}
              onClick={(d) => {
                const p = d?.activePayload?.[0]?.payload;
                if (p?.mes) abrir(p.mes);
              }}
            >
              <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="var(--sf-line)" />
              <XAxis
                dataKey="rotulo"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--sf-muted)", fontSize: 11 }}
                minTickGap={18}
              />
              <YAxis
                width={59}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--sf-muted)", fontSize: 11 }}
                tickFormatter={(v) => v.toLocaleString("pt-BR", { notation: "compact" })}
              />
              <Tooltip
                formatter={(v) => moeda(Number(v))}
                contentStyle={{ borderRadius: 12, background: "var(--sf-bg)", borderColor: "var(--sf-line)" }}
                labelFormatter={(v, p) => v + (p[0]?.payload.parcial ? " · parcial" : "")}
              />
              {vars.map((k, i) => {
                const cor = cores[Object.keys(variaveis).indexOf(k) % cores.length];
                return i === 0 || (pilha && permitePilha) ? (
                  <Bar
                    key={k}
                    stackId={pilha && permitePilha ? "a" : undefined}
                    dataKey={k}
                    name={variaveis[k]}
                    fill={cor}
                    maxBarSize={46}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                ) : (
                  <Line
                    key={k}
                    type="linear"
                    dataKey={k}
                    name={variaveis[k]}
                    stroke={cor}
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    isAnimationActive={false}
                  />
                );
              })}
              {!!media && (
                <Line
                  type="linear"
                  dataKey="movel"
                  name={"Média de " + variaveis[chave]}
                  stroke="var(--sf-ink)"
                  strokeDasharray="6 3"
                  dot={false}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="sf-empty">Sem dados para essas séries.</p>
      )}
      <div className="sf-row">
        <select aria-label="Média móvel" value={media} onChange={(e) => mudar(+e.target.value)}>
          <option value="0">Sem média móvel</option>
          {[3, 6, 12].map((n) => (
            <option key={n} value={n}>
              Média de {n} meses
            </option>
          ))}
        </select>
        {permitePilha && (
          <button aria-pressed={pilha} onClick={() => empilhar(!pilha)}>
            Empilhar verbas
          </button>
        )}
        <select
          aria-label="Abrir mês"
          value=""
          onChange={(e) => {
            if (e.target.value) abrir(e.target.value);
          }}
        >
          <option value="">Abrir mês…</option>
          {pontos.map((p) => (
            <option key={p.mes} value={p.mes}>
              {competenciaLabel(p.mes)}
            </option>
          ))}
        </select>
      </div>
      {!!media && (
        <small>
          Média de {variaveis[chave]} somente com {media} meses completos consecutivos.
        </small>
      )}
    </Painel>
  );
}
type Fatias = {
  itens: { nome: string; valor: number | null }[];
  abrir: (n: string) => void;
};

export function Composicao({ titulo, ...props }: Fatias & { titulo: string }) {
  return <Painel titulo={titulo}><Distribuicao {...props} /></Painel>;
}

export function Distribuicao({ itens, abrir }: Fatias) {
  const dados = itens.filter((i) => i.valor != null);
  const total = dados.reduce((v, i) => v + i.valor!, 0);
  const positivo = dados.every((i) => i.valor! >= 0) && total > 0;
  return (
    <>
      {!dados.length ? (
        <p className="sf-empty">Sem base no período.</p>
      ) : (
        <>
          {positivo && (
            <div style={{ height: 154, width: "100%" }}>
              <ResponsiveContainer minWidth={1} height="100%" width="100%">
                <PieChart>
                  <Pie
                    data={dados}
                    dataKey="valor"
                    nameKey="nome"
                    innerRadius="62%"
                    outerRadius="93%"
                    paddingAngle={dados.length > 6 ? 0 : 2}
                    isAnimationActive={false}
                    onClick={(_, i) => abrir(dados[i].nome)}
                  >
                    {dados.map((d, i) => (
                      <Cell key={d.nome} fill={cores[i % cores.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => moeda(Number(v))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          {dados.map((d, i) => (
            <button className="sf-part" key={d.nome} onClick={() => abrir(d.nome)}>
              <i style={{ background: cores[i % cores.length] }} />
              <span>{d.nome}</span>
              <small>{positivo ? pct((100 * d.valor!) / total) : ""}</small>
              <b>{moeda(d.valor)}</b>
            </button>
          ))}
        </>
      )}
    </>
  );
}
