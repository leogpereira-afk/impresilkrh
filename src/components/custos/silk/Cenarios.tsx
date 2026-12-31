import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Calculator, CalendarDays, FileUp, Info, RotateCcw, Target } from "lucide-react";
import {
  inicialSilk,
  lerFiscalSilk,
  serieVofSilk,
  simularSilk,
  type MesSilk,
  type EventoSilk,
  type HipotesesSilk,
  type HorizonteSilk,
} from "../../../lib/cenariosSilk";
import "./Cenarios.css";

type Props = {
  modo: "vof" | "projecao";
  meses: MesSilk[];
  hoje: string;
  master: boolean;
  eventos: EventoSilk[];
  receitas: Record<string, number>;
  aoImportar: (r: Record<string, number>) => void;
  filtrado: boolean;
};
const real = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const mil = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const dinheiro = (v: number | null | undefined) => (v == null ? "Sem base" : real.format(v));
const pct = (v: number | null) =>
  v === null
    ? "Sem base"
    : v.toLocaleString("pt-BR", { maximumFractionDigits: 2, minimumFractionDigits: 1 }) + "%";
const mes = (v: string) => v.slice(5, 7) + "/" + v.slice(2, 4);
const dia = (v: string) => v.split("-").reverse().join("/");
const cores = ["#087c78", "#2563eb", "#8b5cf6", "#bc6506"];
const mudanca = (antes: number | null, agora: number | null) =>
  antes !== null && agora !== null && antes > 0 ? ((agora - antes) / antes) * 100 : null;
function Dado({ titulo, valor, nota }: { titulo: string; valor: string; nota: string }) {
  return (
    <div className="sc-dado">
      <span>{titulo}</span>
      <strong>{valor}</strong>
      <small>{nota}</small>
    </div>
  );
}
function Grafico({
  dados,
  series,
  linha,
}: {
  dados: object[];
  series: [string, string][];
  linha?: [string, string];
}) {
  return (
    <div className="sc-grafico" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={dados} margin={{ top: 12, right: 8, bottom: 2, left: 0 }} barGap={4}>
          <CartesianGrid stroke="var(--sc-borda)" vertical={false} />
          <XAxis dataKey="mes" tickFormatter={mes} minTickGap={18} stroke="var(--sc-tinta)" tickLine={false} />
          <YAxis
            width={60}
            tickFormatter={(v) => mil.format(v)}
            stroke="var(--sc-tinta)"
            tickLine={false}
            axisLine={false}
          />
          {linha && (
            <YAxis
              yAxisId="p"
              orientation="right"
              width={48}
              tickFormatter={(v) => v + "%"}
              stroke="var(--sc-tinta)"
              axisLine={false}
              tickLine={false}
            />
          )}
          <Tooltip
            cursor={{ fill: "var(--sc-fundo)" }}
            labelFormatter={(v) => mes(String(v))}
            contentStyle={{
              background: "var(--sc-papel)",
              border: "1px solid var(--sc-borda)",
              borderRadius: 12,
            }}
            formatter={(value, name) => [
              name === linha?.[1] ? pct(Number(value)) : dinheiro(Number(value)),
              name,
            ]}
          />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
          {series.map(([key, titulo], i) => (
            <Bar
              key={key}
              dataKey={key}
              name={titulo}
              fill={cores[i]}
              radius={[5, 5, 0, 0]}
              maxBarSize={42}
              isAnimationActive={false}
            />
          ))}
          {linha && (
            <Line
              yAxisId="p"
              dataKey={linha[0]}
              name={linha[1]}
              stroke={cores[3]}
              strokeWidth={3}
              dot={{ r: 4 }}
              isAnimationActive={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
function Faturamento({ meses, hoje, receitas, aoImportar, master, filtrado }: Props) {
  const permitido = master && !filtrado;
  const [meta, metaPara] = useState("");
  const [mensagem, avisar] = useState("");
  const [lendo, leitura] = useState(false);
  const [escolha, escolher] = useState("");
  const [metrica, mostrar] = useState<"folhaPct" | "caixaPct" | "adicionaisPct">("folhaPct");
  const vivo = useRef(0);
  useEffect(
    () => () => {
      vivo.current++;
    },
    [],
  );
  const lista = useMemo(
    () => serieVofSilk(meses, receitas, permitido).sort((a, b) => a.mes.localeCompare(b.mes)),
    [meses, receitas, permitido],
  );
  const atual = lista.find((x) => x.mes === escolha) ?? lista.slice(-1)[0];
  const anterior = atual
    ? lista.find(
        (x) =>
          x.mes ===
          new Date(Date.UTC(+atual.mes.slice(0, 4), +atual.mes.slice(-2) - 2, 1)).toISOString().slice(0, 7),
      )
    : undefined;
  const validos = lista.filter((x) => x.receita !== null).length;
  const taxa = atual?.[metrica] ?? null;
  const temMeta = meta !== "" && Number.isFinite(+meta) && +meta > 0 && +meta <= 1000;
  const nomes = { folhaPct: "Folha", caixaPct: "Caixa de pessoal", adicionaisPct: "Adicionais" };
  const coluna = { folhaPct: "pago", caixaPct: "caixa", adicionaisPct: "adicionais" };
  async function importar(files: File[]) {
    if (!permitido || lendo || !files.length) return;
    const versao = ++vivo.current;
    leitura(true);
    try {
      if (files.length > 60 || files.some((f) => f.size > 64000))
        throw Error("Use até 60 arquivos de até 64 KB por vez.");
      const novos = lerFiscalSilk(await Promise.all(files.map((f) => f.text())), receitas, hoje, permitido);
      if (versao !== vivo.current) return;
      aoImportar(novos);
      avisar(Object.keys(novos).length + " mês(es) na sessão. Cada mês entra uma vez.");
    } catch (e) {
      if (versao === vivo.current) avisar(e instanceof Error ? e.message : "Falha na leitura do arquivo.");
    } finally {
      if (versao === vivo.current) leitura(false);
    }
  }
  if (!permitido)
    return (
      <div className="sc-nota">
        <Info size={16} />
        {filtrado
          ? "Limpe os filtros da equipe para comparar com a receita da empresa inteira."
          : "A consulta fiscal está disponível à Direção."}
      </div>
    );
  return (
    <>
      <div className="sc-topo">
        <div>
          <h3>
            <Target size={18} /> Folha e faturamento
          </h3>
          <p>
            Impresilk · {validos} de {lista.length} meses selecionados com referência fiscal
          </p>
        </div>
        <div className="sc-acoes">
          <label className="sc-arquivo">
            <FileUp size={16} />
            {lendo ? "Lendo arquivos…" : "Importar CSV fiscal"}
            <input
              type="file"
              aria-label="Importar CSV fiscal"
              multiple
              accept=".csv,text/csv"
              disabled={lendo}
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                void importar(files);
              }}
            />
          </label>
          {!!Object.keys(receitas).length && (
            <button
              type="button"
              disabled={lendo}
              onClick={() => {
                aoImportar({});
                avisar("Receitas retiradas da sessão.");
              }}
            >
              Limpar receitas
            </button>
          )}
        </div>
      </div>
      <p role="status">{mensagem}</p>
      <details open={!validos}>
        <summary>Como trazer os valores do Painel</summary>
        <p>
          Em Fiscal, escolha Impresilk e o mês desejado. Use “Baixar CSV” em Composição do DAS. Selecione um ou
          vários arquivos originais, um por mês. As receitas e metas ficam apenas na memória desta sessão.
        </p>
        <p>
          O total inclui as notas aprovadas de venda e serviço por emissão, sem abater devoluções. Pedidos
          aprovados, recebimentos e DAS não entram no denominador.
        </p>
      </details>
      {!!validos && (
        <p className="sc-nota">
          <Info size={16} />O CSV não informa a data de corte. Os índices são indicativos até a confirmação da
          cobertura fiscal.
        </p>
      )}
      {atual ? (
        <>
          <div className="sc-campos">
            <label>
              Mês em destaque
              <select value={atual.mes} onChange={(e) => escolher(e.target.value)}>
                {lista.map((m) => (
                  <option key={m.mes} value={m.mes}>
                    {mes(m.mes)}
                    {m.parcial ? " · Parcial" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Índice sobre receita
              <select
                value={metrica}
                onChange={(e) => {
                  mostrar(e.target.value as typeof metrica);
                  metaPara("");
                }}
              >
                <option value="folhaPct">Folha</option>
                <option value="caixaPct">Caixa de pessoal</option>
                <option value="adicionaisPct">Adicionais</option>
              </select>
            </label>
            <label>
              Meta do índice (%)
              <input
                type="number"
                inputMode="decimal"
                min={0.01}
                max={1000}
                step="any"
                placeholder="Opcional"
                value={meta}
                onChange={(e) => metaPara(e.target.value)}
              />
            </label>
          </div>
          <div className="sc-kpis">
            <Dado
              titulo="Receita fiscal"
              valor={dinheiro(atual.receita)}
              nota={atual.receita === null ? "Sem CSV para este mês" : "Notas emitidas no mês"}
            />
            <Dado
              titulo={nomes[metrica] + " / receita"}
              valor={pct(taxa)}
              nota={
                atual.parcial
                  ? "Folha parcial"
                  : taxa === null
                    ? "Exige receita positiva"
                    : temMeta
                      ? Math.abs(taxa - Number(meta)).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) +
                        " p.p. " +
                        (taxa > +meta ? "acima da meta" : taxa < +meta ? "abaixo da meta" : "de desvio da meta")
                      : meta
                        ? "Confira a meta"
                        : "Meta opcional"
              }
            />
            <Dado
              titulo="Receita por pessoa"
              valor={dinheiro(atual.porPessoa)}
              nota={atual.quadro + " pessoas no quadro"}
            />
            <Dado titulo="Folha por pessoa" valor={dinheiro(atual.media)} nota="Folha paga ÷ quadro do mês" />
          </div>
          <Grafico
            dados={lista}
            series={[
              ["receita", "Receita fiscal"],
              [coluna[metrica], nomes[metrica]],
            ]}
            linha={[metrica, "Peso na receita"]}
          />
          <p>
            {anterior && !anterior.parcial && !atual.parcial && anterior.receita && atual.receita
              ? "Variação indicativa sobre " +
                mes(anterior.mes) +
                " · Receita " +
                pct(mudanca(anterior.receita, atual.receita)) +
                " · Folha " +
                pct(mudanca(anterior.pago, atual.pago)) +
                " · Quadro " +
                pct(mudanca(anterior.quadro, atual.quadro))
              : "Comparação mensal exige dois meses consecutivos com receita positiva e folha completa."}
          </p>
          <div className="sc-tabela" tabIndex={0} role="region" aria-label="Detalhes mensais dos índices">
            <table>
              <caption>
                Percentuais sobre receita · Folha por período selecionado e caixa por pagamento. Não somar as duas
                bases.
              </caption>
              <thead>
                <tr>
                  {[
                    "Mês",
                    "Receita fiscal",
                    "Folha",
                    "Folha %",
                    "Caixa",
                    "Caixa %",
                    "Adicionais %",
                    "Quadro",
                    "Receita / pessoa",
                  ].map((n) => (
                    <th scope="col" key={n}>
                      {n}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lista.map((x) => (
                  <tr key={x.mes} className={x.mes === atual.mes ? "sc-escolha" : ""}>
                    <th scope="row">
                      <button type="button" onClick={() => escolher(x.mes)}>
                        {mes(x.mes)}
                        {x.parcial ? " · Parcial" : ""}
                      </button>
                    </th>
                    <td>{dinheiro(x.receita)}</td>
                    <td>{dinheiro(x.pago)}</td>
                    <td>{pct(x.folhaPct)}</td>
                    <td>{dinheiro(x.caixa)}</td>
                    <td>{pct(x.caixaPct)}</td>
                    <td>{pct(x.adicionaisPct)}</td>
                    <td>{x.quadro}</td>
                    <td>{dinheiro(x.porPessoa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p>Escolha um mês com dados da equipe.</p>
      )}
    </>
  );
}

const campos: { k: keyof HipotesesSilk; rotulo: string; min?: number; max?: number }[] = [
  { k: "pessoas", rotulo: "Novas pessoas", max: 999 },
  { k: "salarioNovo", rotulo: "Salário por admissão (R$)" },
  { k: "reajuste", rotulo: "Reajuste da equipe (%)", max: 1000 },
  { k: "beneficio", rotulo: "Variação mensal de benefícios (R$)", min: -99999999 },
  { k: "extras", rotulo: "Variação de horas extras (%)", min: -100, max: 1000 },
  { k: "avulsa", rotulo: "Despesa única no início (R$)" },
  { k: "receita", rotulo: "Receita mensal prevista (R$)" },
  { k: "variacao", rotulo: "Variação de receita (%)", min: -100, max: 1000 },
];
const prazos: HorizonteSilk[] = [30, 60, 90, "dezembro"];
function Projecao({ meses, hoje, eventos, master, filtrado }: Props) {
  const [prazo, mudar] = useState<HorizonteSilk>(30);
  const [s, definir] = useState(inicialSilk);
  const fiscal = master && !filtrado;
  const p = useMemo(() => simularSilk(meses, hoje, prazo, s, eventos), [meses, hoje, prazo, s, eventos]);
  const temBase = p.pago !== null;
  return (
    <>
      <div className="sc-topo">
        <div>
          <h3>
            <Calculator size={18} /> Projeção de desembolsos
          </h3>
          <p>
            {p.inicio
              ? dia(p.inicio) + " a " + dia(p.fim)
              : "O ano atual já terminou. Escolha um período em dias."}
          </p>
        </div>
        <div className="sc-acoes">
          {prazos.map((x) => (
            <button type="button" key={x} aria-pressed={prazo === x} onClick={() => mudar(x)}>
              {x === "dezembro" ? "Até dezembro" : x + " dias"}
            </button>
          ))}
        </div>
      </div>
      <div className="sc-kpis">
        <Dado
          titulo="Base mensal"
          valor={dinheiro(p.pago)}
          nota={temBase ? p.mesesBase.map((m) => mes(m.mes)).join(" · ") : "Sem mês completo no recorte"}
        />
        <Dado titulo="Sem mudanças" valor={dinheiro(p.antes)} nota="Proporcional aos dias e eventos" />
        <Dado
          titulo="Com as mudanças"
          valor={dinheiro(p.depois)}
          nota={p.peso !== null && fiscal ? pct(p.peso) + " da receita prevista" : "Simulação no horizonte"}
        />
        <Dado
          titulo="Diferença no período"
          valor={dinheiro(p.diferenca)}
          nota={p.delta !== null ? dinheiro(p.delta) + " por mês" : "Revise o cenário"}
        />
      </div>
      {!temBase && (
        <p className="sc-nota">
          <Info size={16} />
          Escolha meses anteriores completos. O efeito isolado das mudanças continua disponível quando houver base
          para calculá-lo.
        </p>
      )}
      <div className="sc-topo">
        <h4>Simulador da equipe</h4>
        <button type="button" onClick={() => definir(inicialSilk)}>
          <RotateCcw size={14} /> Limpar cenário
        </button>
      </div>
      <div className="sc-campos">
        {campos
          .filter((c) => fiscal || !["receita", "variacao"].includes(c.k))
          .map((c) => (
            <label key={c.k}>
              {c.rotulo}
              <input
                type="number"
                inputMode={c.k === "pessoas" ? "numeric" : "decimal"}
                min={c.min ?? 0}
                max={c.max ?? 99999999}
                step={c.k === "pessoas" ? 1 : "any"}
                placeholder="0"
                value={s[c.k] || ""}
                onChange={(e) => definir({ ...s, [c.k]: Number(e.target.value) })}
              />
            </label>
          ))}
      </div>
      {p.erro ? (
        <p role="alert">{p.erro}</p>
      ) : (
        <div className="sc-nota">
          <Info size={16} />
          <span>
            Impacto em 12 meses <b>{dinheiro(p.anual)}</b> · Despesa única incluída uma vez.{" "}
            {fiscal && s.receita > 0 ? "Receita no período " + dinheiro(p.faturamento) + ". " : ""}O cenário fica
            nesta tela e não altera a folha.
          </span>
        </div>
      )}
      <details>
        <summary>Base de cálculo e limites da projeção</summary>
        <p>
          A projeção usa até três meses completos dentre os 12 meses até o fim da seleção. O mês atual e os meses
          parciais ficam de fora. Valores extraordinários no histórico podem afetar a média. O cálculo começa
          amanhã e usa os dias de cada mês, sem prever a data efetiva das baixas.
        </p>
        <p>
          Salários com adiantamentos {dinheiro(p.salarios)} · Benefícios {dinheiro(p.beneficios)} · Horas extras{" "}
          {dinheiro(p.extras)}. Valores já incluídos na base. Somente o reajuste da equipe atual, as novas
          admissões e as variações informadas alteram o cenário recorrente.
        </p>
        <p>
          Reservas médias estimadas {dinheiro(p.reservas)}. Mantidas à parte. Sem pressupor encargos de novas
          contratações. Os eventos sem valor ficam apenas na agenda. A projeção não é uma conta a pagar.
        </p>
      </details>
      {temBase && p.serie.length > 0 && (
        <>
          <Grafico
            dados={p.serie}
            series={[
              ["antes", "Sem mudanças"],
              ["depois", "Com mudanças"],
            ]}
          />
          <div className="sc-tabela" tabIndex={0} role="region" aria-label="Projeção financeira por mês">
            <table>
              <caption>Valores proporcionais aos dias do período</caption>
              <thead>
                <tr>
                  {["Mês", "Dias", "Agenda com valor", "Extra único", "Sem mudanças", "Com mudanças"].map((x) => (
                    <th key={x} scope="col">
                      {x}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {p.serie.map((x) => (
                  <tr key={x.mes}>
                    <th scope="row">{mes(x.mes)}</th>
                    <td>
                      {x.dias} de {x.divisor}
                    </td>
                    <td>{dinheiro(x.extrasAgenda)}</td>
                    <td>{dinheiro(x.avulsa)}</td>
                    <td>{dinheiro(x.antes)}</td>
                    <td>{dinheiro(x.depois)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <h4>
        <CalendarDays size={16} /> Agenda do período · {p.agenda.length}
      </h4>
      {!!(p.faltantes || p.invalidos) && (
        <p>
          {p.faltantes} sem valor e {p.invalidos} com data inválida fora dos totais.
        </p>
      )}
      {p.agenda.length ? (
        <ul>
          {p.agenda.map((e, i) => (
            <li key={i}>
              <time dateTime={e.data}>{dia(e.data)}</time>
              <span>{e.nome}</span>
              <strong>
                {e.valor != null && Number.isFinite(e.valor) && e.valor >= 0 ? dinheiro(e.valor) : "A confirmar"}
              </strong>
            </li>
          ))}
        </ul>
      ) : (
        <p>Nenhum evento identificado para estas datas.</p>
      )}
    </>
  );
}
export function Cenarios(props: Props) {
  const chave = String(props.master) + String(props.filtrado);
  return (
    <section
      className="silk-cenarios"
      aria-label={props.modo === "vof" ? "Vendas, operação e finanças" : "Cenários financeiros"}
    >
      {props.modo === "vof" ? <Faturamento key={chave} {...props} /> : <Projecao key={chave} {...props} />}
    </section>
  );
}
