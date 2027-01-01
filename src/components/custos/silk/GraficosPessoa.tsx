import { useState, type ReactNode } from "react";
import { Maximize2 } from "lucide-react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Modal } from "@/components/ui/modal";
import { competenciaLabel } from "@/lib/folha";
import { formatBRL } from "@/lib/format";
import { somar } from "@/lib/analisesSilk";
import { moverMes } from "@/lib/painelIndividual";
import { cores, Distribuicao } from "./Pecas";
import "./GraficosPessoa.css";

export type PontoPessoa = {
  mes: string;
  parcial: boolean;
  pago: number | null;
  salarios: number | null;
  adiantamentos: number | null;
  adicionais: number | null;
  realizado: number | null;
  estimado: number | null;
  recorrente: number | null;
  encargos: number | null;
  rateio: number | null;
  reservas: number | null;
  verbas: Record<string, number>;
  extras: Record<string, number>;
};
type Abrir = (mes: string, verba?: string) => void;
type Props = { meses: PontoPessoa[]; abrir: Abrir };
type Valor = number | null;
type Serie = { nome: string; cor: string; valores: Valor[]; verba?: string; ano?: string };

const campos = {
  pago: ["Recebido", "#06847c"],
  realizado: ["Custo realizado", "#244e87"],
  recorrente: ["Custo recorrente", "#b74469"],
  estimado: ["Custo estimado", "#b2760a"],
  salarios: ["Salários", "#3576ce"],
  adiantamentos: ["Adiantamentos", "#3e9ebb"],
  adicionais: ["Adicionais", "#8150bc"],
  encargos: ["Encargos", "#bc6953"],
  rateio: ["Rateio", "#56788b"],
  reservas: ["Reservas CLT", "#ba861d"],
};
type Campo = keyof typeof campos;
const variaveis: Campo[] = [
  "pago",
  "realizado",
  "recorrente",
  "estimado",
  "salarios",
  "adiantamentos",
  "adicionais",
];
const custos: Campo[] = ["pago", "encargos", "rateio", "reservas", "realizado", "estimado"];
const analises = [
  "Adicionais",
  "Recebido × custo",
  "Comparativo anual",
  "Mapa de calor",
  "Acumulado anual",
] as const;
type Analise = (typeof analises)[number];
const rotulo = (p: PontoPessoa) => competenciaLabel(p.mes) + (p.parcial ? " *" : "");
const cor = (i: number) => cores[i % cores.length];
const compactar = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

function rubricas(meses: PontoPessoa[], chave: "extras" | "verbas") {
  return Array.from(new Set(meses.flatMap((m) => Object.keys(m[chave]))))
    .map((nome, i) => {
      const valores = meses.map((m) =>
        Object.prototype.hasOwnProperty.call(m[chave], nome) ? m[chave][nome] : null,
      );
      return { nome, valores, cor: cor(i), verba: nome, valor: somar(valores) };
    })
    .sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0));
}

function medidas(meses: PontoPessoa[], chaves: Campo[]): Serie[] {
  return chaves.map((c) => ({ nome: campos[c][0], cor: campos[c][1], valores: meses.map((m) => m[c]) }));
}

// Soma só os meses selecionados de cada ano. Lacunas seguem vazias.
// Se uma baixa faltar, o gráfico posterior só mostra o acumulado conhecido.
function anos(meses: PontoPessoa[], campo: Campo, acumular: boolean): Serie[] {
  return Array.from(new Set(meses.map((m) => m.mes.slice(0, 4)))).map((ano, i) => {
    let centavos = 0;
    const valores = Array.from({ length: 12 }, (_, j) => {
      const alvo = ano + "-" + String(j + 1).padStart(2, "0");
      const valor = meses.find((m) => m.mes === alvo)?.[campo];
      if (valor == null) return null;
      centavos += Math.round(valor * 100);
      return acumular ? centavos / 100 : valor;
    });
    return { ano, nome: ano, cor: cor(i), valores };
  });
}

function Barras({
  meses,
  series,
  abrir,
  modo = "barras",
  comLegenda = true,
}: Props & { series: Serie[]; modo?: "linhas" | "pilha" | "barras"; comLegenda?: boolean }) {
  const anual = !!series[0]?.ano;
  const rotulos = anual
    ? Array.from(
        { length: 12 },
        (_, i) =>
          competenciaLabel(meses[0].mes.slice(0, 4) + "-" + String(i + 1).padStart(2, "0")).split("/")[0],
      )
    : meses.map(rotulo);
  const mesDe = (s: Serie, i: number) => (s.ano ? s.ano + "-" + String(i + 1).padStart(2, "0") : meses[i]?.mes);
  const parcial = new Set(meses.filter((m) => m.parcial).map((m) => m.mes));
  // A chave que entra no Recharts é sempre interna, nunca a descrição da verba.
  const dados = rotulos.map((x, i) => ({
    x,
    ...Object.fromEntries(series.map((s, j) => ["v" + j, s.valores[i]])),
  }));
  if (!series.some((s) => s.valores.some((v) => v != null)))
    return <p className="gip-empty">Sem valores identificados para esta seleção.</p>;
  return (
    <>
      {comLegenda && (
        <div className="gip-legenda">
          {series.map((s) => (
            <span key={s.nome}>
              <i style={{ background: s.cor }} />
              {s.nome}
            </span>
          ))}
        </div>
      )}
      {typeof ResizeObserver !== "undefined" && (
        <div className="gip-plot" aria-hidden="true">
          <ResponsiveContainer minWidth={1} width="100%" height="100%">
            <ComposedChart data={dados} margin={{ left: 0, top: 12, right: 16, bottom: 0 }} stackOffset="sign">
              <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="var(--gip-borda)" />
              <XAxis
                dataKey="x"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "var(--gip-mut)" }}
                minTickGap={10}
              />
              <YAxis
                width={54}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "var(--gip-mut)" }}
                tickFormatter={(v) => compactar.format(v)}
              />
              <Tooltip
                formatter={(v) => formatBRL(Number(v))}
                contentStyle={{
                  borderRadius: 10,
                  background: "var(--gip-bg)",
                  borderColor: "var(--gip-borda)",
                  fontSize: 12,
                }}
              />
              {series.map((s, i) =>
                modo === "linhas" ? (
                  <Line
                    key={s.nome}
                    dataKey={"v" + i}
                    name={s.nome}
                    connectNulls={false}
                    stroke={s.cor}
                    strokeWidth={2.5}
                    isAnimationActive={false}
                    dot={{ r: 3.5 }}
                    activeDot={({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) =>
                      index == null || s.valores[index] == null ? (
                        <g />
                      ) : (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={6}
                          stroke="#fff"
                          fill={s.cor}
                          cursor="pointer"
                          onClick={() => abrir(mesDe(s, index), s.verba)}
                        />
                      )
                    }
                  />
                ) : (
                  <Bar
                    key={s.nome}
                    dataKey={"v" + i}
                    name={s.nome}
                    fill={s.cor}
                    maxBarSize={42}
                    stackId={modo === "pilha" ? "parcelas" : undefined}
                    radius={[3, 3, 0, 0]}
                    cursor="pointer"
                    isAnimationActive={false}
                    onClick={(_, j) => abrir(mesDe(s, j), s.verba)}
                  />
                ),
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
      <details className="gip-detalhe">
        <summary>Valores por mês e lançamentos</summary>
        <div className="gip-over">
          <table>
            <thead>
              <tr>
                <th>Mês</th>
                {series.map((s) => (
                  <th key={s.nome} scope="col">
                    {s.nome}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rotulos.map((r, i) => (
                <tr key={r}>
                  <th scope="row">{r}</th>
                  {series.map((s) => {
                    const m = mesDe(s, i);
                    const v = s.valores[i];
                    return (
                      <td key={s.nome}>
                        {v == null ? (
                          "—"
                        ) : (
                          <button
                            type="button"
                            onClick={() => abrir(m, s.verba)}
                            aria-label={"Ver " + s.nome + " em " + competenciaLabel(m) + ", " + formatBRL(v)}
                          >
                            {formatBRL(v)}
                            {anual && parcial.has(m) ? " *" : ""}
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

function Mapa({ meses, abrir }: Props) {
  const linhas = rubricas(meses, "verbas");
  const max = Math.max(1, ...linhas.flatMap((l) => l.valores.map((v) => Math.abs(v ?? 0))));
  if (!linhas.length) return <p className="gip-empty">Sem verbas identificadas neste período.</p>;
  return (
    <>
      <p className="gip-nota">
        A cor acompanha o valor recebido na mesma escala. Abra uma célula para conferir a verba.
      </p>
      <div className="gip-over">
        <table className="gip-mapa">
          <thead>
            <tr>
              <th>Verba</th>
              {meses.map((m) => (
                <th key={m.mes} scope="col">
                  {rotulo(m)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.nome}>
                <th scope="row">{l.nome}</th>
                {l.valores.map((v, i) => (
                  <td key={meses[i].mes}>
                    {v == null ? (
                      "—"
                    ) : (
                      <button
                        type="button"
                        style={{
                          backgroundColor:
                            "rgba(" +
                            (v < 0 ? "210,110,40," : "0,160,152,") +
                            (0.06 + (0.33 * Math.abs(v)) / max) +
                            ")",
                        }}
                        onClick={() => abrir(meses[i].mes, l.nome)}
                        aria-label={l.nome + " em " + rotulo(meses[i]) + ", " + formatBRL(v)}
                      >
                        {formatBRL(v)}
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Quadro({
  titulo,
  children,
  amplo,
  ampliar,
}: {
  titulo: string;
  children: ReactNode;
  amplo: boolean;
  ampliar: () => void;
}) {
  return (
    <section className="gip-card">
      <header>
        <h3>{titulo}</h3>
        <button type="button" aria-label={"Ampliar " + titulo} onClick={ampliar}>
          <Maximize2 size={15} />
        </button>
      </header>
      {!amplo && children}
    </section>
  );
}

export function GraficosPessoa({ meses, abrir }: Props) {
  const [ativas, definir] = useState<Campo[]>(["pago", "realizado", "recorrente"]);
  const [analise, selecionar] = useState<Analise>("Adicionais");
  const [campo, medir] = useState<Campo>("pago");
  const [amplo, ampliar] = useState("");
  if (!meses.length) return <p className="gip-empty">Selecione ao menos um mês.</p>;
  const fatias = rubricas(meses, "verbas");
  const detalhar: Abrir = (m, v) => {
    ampliar("");
    abrir(m, v);
  };
  const consecutivos = meses.every((m, i) => !i || moverMes(meses[i - 1].mes, 1) === m.mes);
  const evolucao = (
    <>
      <div className="gip-legenda">
        {variaveis.map((c) => {
          const ativa = ativas.includes(c);
          return (
            <button
              key={c}
              type="button"
              aria-pressed={ativa}
              disabled={ativa && ativas.length === 1}
              onClick={() => definir(ativa ? ativas.filter((x) => x !== c) : [...ativas, c])}
            >
              <i style={{ background: campos[c][1] }} />
              {campos[c][0]}
            </button>
          );
        })}
      </div>
      <Barras
        meses={meses}
        series={medidas(meses, ativas)}
        modo={consecutivos && meses.length > 1 ? "linhas" : "barras"}
        comLegenda={false}
        abrir={detalhar}
      />
    </>
  );
  const composicao = (
    <div className="gip-distribuicao">
      <Distribuicao itens={fatias} abrir={(v) => detalhar("", v)} />
    </div>
  );
  const acumulado = analise === "Acumulado anual";
  const aprofundar = (
    <>
      <div className="gip-legenda">
        {analises.map((a) => (
          <button key={a} type="button" aria-pressed={analise === a} onClick={() => selecionar(a)}>
            {a}
          </button>
        ))}
      </div>
      {analise === "Adicionais" ? (
        <Barras meses={meses} series={rubricas(meses, "extras")} modo="pilha" abrir={detalhar} />
      ) : analise === "Recebido × custo" ? (
        <>
          <p className="gip-nota">
            Os benefícios pagos já fazem parte do recebido. Encargos e rateio integram o realizado. A estimativa
            acrescenta as reservas CLT aplicáveis.
          </p>
          <Barras meses={meses} series={medidas(meses, custos)} abrir={detalhar} />
        </>
      ) : analise === "Mapa de calor" ? (
        <Mapa meses={meses} abrir={detalhar} />
      ) : (
        <>
          <label className="gip-medida">
            Medida
            <select value={campo} onChange={(e) => medir(e.target.value as Campo)}>
              {variaveis.map((c) => (
                <option key={c} value={c}>
                  {campos[c][0]}
                </option>
              ))}
            </select>
          </label>
          {acumulado && (
            <p className="gip-nota">
              Acumulado dos meses selecionados com valor conhecido. A soma recomeça a cada ano.
            </p>
          )}
          {new Set(meses.map((m) => m.mes.slice(0, 4))).size === 1 && !acumulado && (
            <p className="gip-nota">Selecione meses de outro ano para sobrepor as duas séries.</p>
          )}
          <Barras meses={meses} series={anos(meses, campo, acumulado)} modo="linhas" abrir={detalhar} />
        </>
      )}
    </>
  );
  const quadros = [
    { titulo: "Evolução financeira", corpo: evolucao },
    { titulo: "Composição dos ganhos", corpo: composicao },
    { titulo: "Análises mensais", corpo: aprofundar },
  ];
  const ativo = quadros.find((q) => q.titulo === amplo);
  return (
    <div className="gip-wrap">
      <div className="gip-grid">
        {quadros.map((q) => (
          <Quadro key={q.titulo} titulo={q.titulo} amplo={ativo === q} ampliar={() => ampliar(q.titulo)}>
            {q.corpo}
          </Quadro>
        ))}
      </div>
      <p className="gip-nota">
        Valores em reais. Lacunas indicam ausência de registro.
        {meses.some((m) => m.parcial) && " * Base parcial. Os gráficos podem omitir parte dos pagamentos."}
      </p>
      {ativo && (
        <Modal aberto titulo={ativo.titulo} largura="max-w-6xl" onFechar={() => ampliar("")}>
          <div className="gip-wrap gip-amplo">{ativo.corpo}</div>
        </Modal>
      )}
    </div>
  );
}
