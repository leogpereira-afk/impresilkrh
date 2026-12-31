import { useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  Expand,
  FileSpreadsheet,
  FileText,
  Pencil,
  Save,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  aceitaGrafico,
  cascataBI,
  chaveBI,
  compativel,
  escoposBI,
  fatiasBI,
  graficosBI,
  gruposBI,
  medidasBI,
  moverSalva,
  percentualBI,
  pontosBI,
  porItem,
  preferenciasBI,
  temasBI,
  temporal,
  validarLinhas,
  type LinhaBI,
  type MedidaBI,
  type PontoBI,
  type SalvaBI,
  type VistaBI,
} from "@/lib/exploradorSilk";
import "./Explorador.css";

type Props = {
  linhas: LinhaBI[];
  sessao: string;
  receitas: Record<string, number>;
  abrir: (titulo: string, linhas: LinhaBI[]) => void;
  exportar: (
    titulo: string,
    colunas: string[],
    linhas: (string | number | null)[][],
    formato: "pdf" | "xlsx",
  ) => void;
};
const col = ["#087c78", "#4266bf", "#bd681d", "#7c54b7", "#248eb3", "#b04464", "#607590", "#319665"];
const dinheiro = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const pct = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const compacto = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
function fmt(v: number | null, m: MedidaBI) {
  if (v == null) return "Sem dado";
  return percentualBI(m) ? pct.format(v) + "%" : m === "quadro" ? String(v) : dinheiro.format(v);
}
const legenda = (v: SalvaBI) => temasBI[v.tema] + " · " + escoposBI[v.escopo];
const inicial: VistaBI = { grupo: "mes", medida: "pago", grafico: "colunas" };
const identificador = (v: VistaBI) => medidasBI[v.medida] + " por " + gruposBI[v.grupo].toLowerCase();

function VisuaisSalvos({ chave, vista, usar }: { chave: string; vista: VistaBI; usar: (v: VistaBI) => void }) {
  const [aviso, dizer] = useState("");
  const [lista, definir] = useState<SalvaBI[]>(() => {
    try {
      return preferenciasBI(localStorage.getItem(chave));
    } catch {
      return [];
    }
  });
  const [indice, editar] = useState<number | null>(null);
  const [tema, trocarTema] = useState(0);
  const [escopo, trocarEscopo] = useState(0);
  function gravar(v: SalvaBI[]) {
    if (v.length > 40) {
      dizer("Limite de 40 visões neste aparelho.");
      return;
    }
    try {
      const texto = JSON.stringify(v);
      const seguras = preferenciasBI(texto);
      if (seguras.length !== v.length) throw Error();
      localStorage.setItem(chave, JSON.stringify(seguras));
      definir(seguras);
      editar(null);
      dizer("Preferências atualizadas neste aparelho.");
    } catch {
      dizer("Não foi possível salvar neste navegador. As preferências anteriores foram preservadas.");
    }
  }
  function rotular(i: number) {
    trocarTema(lista[i]?.tema ?? 0);
    trocarEscopo(lista[i]?.escopo ?? 0);
    dizer("");
    editar(i);
  }
  function salvar() {
    if (indice == null) return;
    const v = { ...(lista[indice] ?? { ...vista, favorita: false }), tema, escopo };
    gravar(indice < 0 ? [...lista, v] : lista.map((x, i) => (i === indice ? v : x)));
  }
  return (
    <div className="sx-salvos">
      <div className="sx-row">
        <button type="button" onClick={() => rotular(-1)}>
          <Save size={15} />
          Salvar visão
        </button>
        {lista.map((v, i) =>
          v.favorita ? (
            <button key={i} type="button" onClick={() => usar(v)}>
              <Star size={13} fill="currentColor" />
              {legenda(v)}
            </button>
          ) : null,
        )}
        <small role="status">{aviso}</small>
      </div>
      {indice != null && (
        <div className="sx-row sx-edit">
          <label>
            Nome da visão
            <select value={tema} onChange={(e) => trocarTema(+e.target.value)}>
              {temasBI.map((t, i) => (
                <option key={i} value={i}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            Complemento
            <select value={escopo} onChange={(e) => trocarEscopo(+e.target.value)}>
              {escoposBI.map((t, i) => (
                <option key={i} value={i}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="sx-cta" onClick={salvar}>
            {indice < 0 ? "Salvar neste aparelho" : "Renomear"}
          </button>
          <button type="button" onClick={() => editar(null)}>
            Cancelar
          </button>
          <small>
            Salvamos o nome escolhido, a métrica, o grupo e o gráfico. Cada acesso usa os dados e filtros atuais.
          </small>
        </div>
      )}
      {lista.length > 0 && (
        <details>
          <summary>Minhas visões ({lista.length})</summary>
          {lista.map((x, i) => (
            <div className="sx-row sx-item" key={i}>
              <button type="button" onClick={() => usar(x)}>
                {legenda(x)}
              </button>
              <small>
                {identificador(x)} · {graficosBI[x.grafico]}
              </small>
              <div className="sx-row">
                <button
                  type="button"
                  aria-label="Favoritar"
                  aria-pressed={x.favorita}
                  onClick={() => gravar(lista.map((s, j) => (i === j ? { ...s, favorita: !s.favorita } : s)))}
                >
                  <Star size={15} fill={x.favorita ? "currentColor" : "none"} />
                </button>
                <button type="button" aria-label="Renomear" onClick={() => rotular(i)}>
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Duplicar"
                  onClick={() => gravar([...lista, { ...x, favorita: false }])}
                >
                  <Copy size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Subir"
                  disabled={i === 0}
                  onClick={() => gravar(moverSalva(lista, i, -1))}
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Descer"
                  disabled={i === lista.length - 1}
                  onClick={() => gravar(moverSalva(lista, i, 1))}
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Excluir visão"
                  onClick={() => {
                    if (window.confirm("Excluir esta visão salva neste aparelho?"))
                      gravar(lista.filter((_, j) => i !== j));
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}

type GrafProps = { dados: PontoBI[]; vista: VistaBI; selecionar: (p: PontoBI) => void };
function Grafico({ dados, vista, selecionar }: GrafProps) {
  const { medida: m, grafico: g } = vista;
  const nome = medidasBI[m];
  const acum = g === "cascata" ? cascataBI(dados) : [];
  const serie = dados.map((p, i) => ({
    nome: p.nome,
    valor: p.valor,
    quadro: new Set(p.linhas.filter((l) => l.quadro).map((l) => l.id)).size,
    ...(g === "pilha" ? fatiasBI(p, m) : {}),
    intervalo: acum[i],
  }));
  const clique = (s: { activeTooltipIndex?: number } | null) => {
    if (s?.activeTooltipIndex != null && dados[s.activeTooltipIndex]) selecionar(dados[s.activeTooltipIndex]);
  };
  const tooltip = (
    <Tooltip
      contentStyle={{
        borderRadius: 10,
        background: "var(--sx-card)",
        border: "1px solid var(--sx-edge)",
        maxWidth: 260,
        whiteSpace: "normal",
      }}
      itemStyle={{ color: "var(--sx-ink)" }}
      cursor={{ fill: "var(--sx-fill)" }}
      formatter={(valor, rotulo, info) => [
        fmt(
          Array.isArray(valor) ? info.payload.valor : Number(valor),
          rotulo === "Pessoas no quadro" ? "quadro" : m,
        ),
        rotulo,
      ]}
    />
  );
  const grade = <CartesianGrid stroke="var(--sx-edge)" strokeDasharray="3 4" />;
  const cortes = (a: string) => (a.length > 17 ? a.slice(0, 16) + "…" : a);
  const numero = (x: number) => compacto.format(x) + (percentualBI(m) ? "%" : "");
  const eixoX = (
    <XAxis dataKey="nome" tickFormatter={cortes} tick={{ fill: "currentColor", fontSize: 11 }} minTickGap={18} />
  );
  const eixoY = <YAxis tickFormatter={numero} tick={{ fill: "currentColor", fontSize: 11 }} width={62} />;
  const altura = g === "barras" ? Math.max(300, dados.length * 39) : 310;
  if (
    g === "rosca" &&
    (dados.some((p) => p.valor != null && p.valor < 0) || !dados.some((p) => p.valor != null && p.valor > 0))
  )
    return <p>A rosca exige valores positivos e nenhum saldo negativo. Consulte a tabela ou escolha barras.</p>;
  if (g === "cards")
    return (
      <div className="sx-cards">
        {dados.map((p) => (
          <button key={p.chave} type="button" onClick={() => selecionar(p)}>
            <span>{p.nome}</span>
            <strong>{fmt(p.valor, m)}</strong>
            {p.parcial && <small>Parcial</small>}
          </button>
        ))}
      </div>
    );
  return (
    <div className="sx-graph" style={{ height: altura }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={1} debounce={80}>
        {g === "rosca" ? (
          <PieChart>
            <Pie
              data={serie}
              dataKey="valor"
              nameKey="nome"
              innerRadius="46%"
              outerRadius="78%"
              paddingAngle={2}
              onClick={(_, i) => selecionar(dados[i])}
              isAnimationActive={false}
            >
              {dados.map((p, i) => (
                <Cell key={p.chave} fill={col[i % col.length]} />
              ))}
            </Pie>
            {tooltip}
          </PieChart>
        ) : g === "linha" ? (
          <LineChart data={serie} onClick={clique}>
            {grade}
            {eixoX}
            {eixoY}
            {tooltip}
            <Line dataKey="valor" name={nome} stroke={col[0]} strokeWidth={3} isAnimationActive={false} />
          </LineChart>
        ) : g === "area" ? (
          <AreaChart data={serie} onClick={clique}>
            {grade}
            {eixoX}
            {eixoY}
            {tooltip}
            <Area
              dataKey="valor"
              name={nome}
              stroke={col[0]}
              fill={col[0]}
              fillOpacity={0.15}
              dot
              strokeWidth={3}
              isAnimationActive={false}
            />
          </AreaChart>
        ) : g === "duplo" ? (
          <ComposedChart data={serie} onClick={clique}>
            {grade}
            {eixoX}
            {eixoY}
            <YAxis
              yAxisId="q"
              orientation="right"
              width={40}
              allowDecimals={false}
              tick={{ fill: "currentColor", fontSize: 11 }}
            />
            {tooltip}
            <Legend />
            <Bar dataKey="valor" name={nome} fill={col[0]} maxBarSize={50} isAnimationActive={false} />
            <Line
              dataKey="quadro"
              yAxisId="q"
              name="Pessoas no quadro"
              stroke={col[2]}
              strokeWidth={3}
              isAnimationActive={false}
            />
          </ComposedChart>
        ) : g === "barras" ? (
          <BarChart data={serie} layout="vertical" onClick={clique}>
            {grade}
            <XAxis type="number" tickFormatter={numero} tick={{ fill: "currentColor", fontSize: 11 }} />
            <YAxis
              type="category"
              dataKey="nome"
              width={120}
              tickFormatter={cortes}
              tick={{ fill: "currentColor", fontSize: 11 }}
            />
            {tooltip}
            <Bar
              dataKey="valor"
              name={nome}
              maxBarSize={25}
              radius={[0, 5, 5, 0]}
              fill={col[0]}
              isAnimationActive={false}
            />
          </BarChart>
        ) : (
          <BarChart data={serie} onClick={clique}>
            {grade}
            {eixoX}
            {eixoY}
            {tooltip}
            {g === "pilha" && <Legend />}
            {g === "pilha" ? (
              ["clt", "demais", "pendente"].map((k, i) => (
                <Bar
                  dataKey={k}
                  key={k}
                  name={["CLT", "Outros contratos", "A confirmar"][i]}
                  stackId="a"
                  fill={col[i]}
                  maxBarSize={55}
                  isAnimationActive={false}
                />
              ))
            ) : (
              <Bar
                dataKey={g === "cascata" ? "intervalo" : "valor"}
                name={nome}
                maxBarSize={55}
                radius={[4, 4, 0, 0]}
                fill={col[0]}
                isAnimationActive={false}
              >
                {dados.map((p) => (
                  <Cell key={p.chave} fill={(p.valor ?? 0) < 0 ? col[5] : col[0]} />
                ))}
              </Bar>
            )}
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

const porPagina = 12;

function Painel({ linhas, receitas, abrir, exportar, chave }: { chave: string } & Omit<Props, "sessao">) {
  const [vista, trocar] = useState<VistaBI>(inicial);
  const [pagina, paginar] = useState(0);
  const [grande, expandir] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const { grupo, medida, grafico } = vista;
  const titulo = identificador(vista);
  const erro = useMemo(() => validarLinhas(linhas), [linhas]);
  const meses = useMemo(() => [...new Set(linhas.map((l) => l.mes))].sort(), [linhas]);
  const pontos = useMemo(() => pontosBI(linhas, grupo, medida, receitas), [linhas, grupo, medida, receitas]);
  const grade = grafico === "calor" || grafico === "tabela";
  const matriz = useMemo(() => {
    if (!grade || temporal(grupo) || erro) return [];
    return meses.map(
      (mes) =>
        new Map(
          pontosBI(
            linhas.filter((l) => l.mes === mes),
            grupo,
            medida,
            receitas,
          ).map((p) => [p.chave, p]),
        ),
    );
  }, [linhas, grupo, medida, meses, grade, erro, receitas]);
  const maximo = Math.max(
    1,
    ...pontos.map((p) => Math.abs(p.valor ?? 0)),
    ...matriz.map((m) => Math.max(0, ...Array.from(m.values(), (p) => Math.abs(p.valor ?? 0)))),
  );
  const completo = grafico === "cascata" || grafico === "rosca";
  const num = Math.max(1, Math.ceil(pontos.length / porPagina));
  const pos = Math.min(pagina, num - 1);
  const fatia = pontos.slice(pos * porPagina, (pos + 1) * porPagina);
  const gruposConta = porItem(grupo);
  const exportavel = (v: number | null) => (v == null ? null : Math.round(v * 100) / 100);
  const cabecalhos = [gruposBI[grupo], ...(matriz.length ? meses : []), medidasBI[medida], "Cobertura"];
  const temReceita = meses.some((m) => Number.isFinite(receitas[m]));
  const parcial = pontos.some((p) => p.parcial);
  function download(formato: "pdf" | "xlsx") {
    const rows = pontos.map((p) => [
      p.nome,
      ...matriz.map((m) => exportavel(m.get(p.chave)?.valor ?? null)),
      exportavel(p.valor),
      p.valor == null ? "Sem dado" : p.parcial ? "Parcial" : "Com dados",
    ]);
    exportar(titulo, cabecalhos, rows, formato);
  }
  function selecionar(p: PontoBI) {
    if (grande) {
      dialogo.current?.close();
      expandir(false);
    }
    abrir(titulo + " · " + p.nome + " · " + fmt(p.valor, medida), p.linhas);
  }
  function configurar(v: VistaBI) {
    const opcoes = { ...v };
    if (!compativel(v.grupo, v.medida)) opcoes.medida = porItem(v.grupo) ? "itens" : "pago";
    if (!aceitaGrafico(opcoes)) opcoes.grafico = "colunas";
    trocar(opcoes);
    paginar(0);
  }
  const escala = (p: PontoBI) => {
    if (grafico !== "calor" || p.valor == null) return undefined;
    return {
      backgroundColor:
        "rgba(" +
        (p.valor < 0 ? "199,83,86" : "7,157,142") +
        "," +
        (0.04 + (Math.abs(p.valor) / maximo) * 0.3) +
        ")",
    };
  };
  const rotulo =
    medida === "media"
      ? "Custo de quem está no quadro dividido pelas participações mensais com custo. Exige todos os meses disponíveis."
      : medida === "quadro"
        ? "Pessoas distintas no quadro em algum mês do grupo. Uma pessoa pode aparecer em mais de um período."
        : medida === "variacao"
          ? "Custo registrado versus mês anterior no recorte. Exige dois meses consecutivos completos e base anterior positiva."
          : medida === "peso"
            ? "Custo de cada grupo dividido pelo custo registrado do recorte. Nas colunas mensais, a base é o próprio mês."
            : medida === "total"
              ? "Custo registrado acrescido somente das reservas estimadas, sem repetir encargos lançados."
              : medida === "faturamento" || medida === "percentual"
                ? "Receita considerada uma vez por mês. O percentual exige valor positivo e período completo. O detalhe mostra a equipe."
                : medida === "itens"
                  ? "Apenas lançamentos individuais do recorte, sem rateio ou reservas. Cada verba entra uma vez."
                  : medida === "reservas"
                    ? "Estimativa apenas em contrato CLT confirmado. O valor não representa pagamento."
                    : "Soma dos registros disponíveis no recorte selecionado.";
  const miolo = (
    <>
      <div className="sx-row sx-between">
        <h4>{titulo}</h4>
        <div className="sx-row">
          {!!pontos.length && (
            <>
              <button type="button" onClick={() => download("pdf")}>
                <FileText size={15} />
                PDF
              </button>
              <button type="button" onClick={() => download("xlsx")}>
                <FileSpreadsheet size={15} />
                Excel
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              if (grande) {
                dialogo.current?.close();
                expandir(false);
              } else {
                expandir(true);
                dialogo.current?.showModal();
              }
            }}
          >
            {grande ? (
              <>
                <X size={15} />
                Fechar
              </>
            ) : (
              <>
                <Expand size={15} />
                Tela cheia
              </>
            )}
          </button>
        </div>
      </div>
      <p>{rotulo}</p>
      {parcial && (
        <p role="status" className="sx-alerta">
          A análise inclui dados parciais. Confira a cobertura antes de tomar decisões.
        </p>
      )}
      {erro ? (
        <p role="alert">{erro}</p>
      ) : !pontos.length ? (
        <p role="status">Nenhum registro para o recorte atual.</p>
      ) : (
        <>
          {!grade && pontos.some((p) => p.valor != null) && (
            <Grafico dados={completo ? pontos : fatia} vista={vista} selecionar={selecionar} />
          )}
          {grafico === "rosca" && (
            <small>A rosca considera todos os grupos. A tabela identifica cada cor e valor.</small>
          )}
          {grafico === "cascata" && <small>Acumulado progressivo de todos os grupos, na ordem da tabela.</small>}
          {grafico === "calor" && (
            <small>
              Quanto mais intensa a cor, maior o valor absoluto. Valores negativos aparecem em vermelho.
            </small>
          )}
          {grafico === "duplo" && (
            <small>Colunas no eixo esquerdo. Pessoas distintas no quadro no eixo direito.</small>
          )}
          <div className="sx-row sx-between sx-pag">
            <small>
              {pontos.length} grupos · Abra uma linha para conferir a origem. Exportações incluem todas as
              páginas.
            </small>
            {num > 1 && (
              <div className="sx-row">
                <button
                  type="button"
                  disabled={!pos}
                  aria-label="Página anterior"
                  onClick={() => paginar(pos - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <span>
                  {pos + 1} / {num}
                </span>
                <button
                  type="button"
                  disabled={pos + 1 >= num}
                  aria-label="Página seguinte"
                  onClick={() => paginar(pos + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
          <div className="sx-tab" tabIndex={0} role="region" aria-label={titulo}>
            <table>
              <thead>
                <tr>
                  {cabecalhos.map((c) => (
                    <th scope="col" key={c}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fatia.map((p, i) => (
                  <tr key={p.chave}>
                    <th scope="row">
                      <button type="button" onClick={() => selecionar(p)}>
                        {grafico === "rosca" && (
                          <i style={{ background: col[(pos * porPagina + i) % col.length] }} />
                        )}
                        {p.nome}
                      </button>
                    </th>
                    {matriz.map((m, j) => {
                      const item = m.get(p.chave);
                      return item ? (
                        <td key={meses[j]} style={escala(item)}>
                          <button type="button" onClick={() => selecionar(item)}>
                            {fmt(item.valor, medida)}
                          </button>
                        </td>
                      ) : (
                        <td key={meses[j]}>Sem dado</td>
                      );
                    })}
                    <td style={escala(p)}>
                      <button type="button" onClick={() => selecionar(p)}>
                        {fmt(p.valor, medida)}
                      </button>
                    </td>
                    <td>{p.valor == null ? "Sem dado" : p.parcial ? "Parcial" : "Com dados"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
  return (
    <section className="sx-explorador" aria-label="Construtor de dashboards">
      <div className="sx-top">
        <div className="sx-row sx-between">
          <div>
            <h3>Monte sua análise</h3>
            <p>Escolha uma métrica, um agrupamento e um gráfico.</p>
          </div>
          <button type="button" onClick={() => configurar(inicial)}>
            Restaurar visualização
          </button>
        </div>
        <div className="sx-selecao">
          <label>
            Agrupar por
            <select
              value={grupo}
              onChange={(e) => configurar({ ...vista, grupo: e.target.value as VistaBI["grupo"] })}
            >
              {Object.entries(gruposBI).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            Medida
            <select value={medida} onChange={(e) => configurar({ ...vista, medida: e.target.value as MedidaBI })}>
              {Object.entries(medidasBI).map(([k, t]) => (
                <option disabled={!compativel(grupo, k as MedidaBI)} key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            Visualização
            <select
              value={grafico}
              onChange={(e) => configurar({ ...vista, grafico: e.target.value as VistaBI["grafico"] })}
            >
              {Object.entries(graficosBI).map(([k, t]) => (
                <option
                  key={k}
                  disabled={!aceitaGrafico({ ...vista, grafico: k as VistaBI["grafico"] })}
                  value={k}
                >
                  {t}
                </option>
              ))}
            </select>
          </label>
        </div>
        {gruposConta && (
          <small>Para preservar o valor de cada título, este agrupamento aceita apenas o valor lançado.</small>
        )}
        {!temporal(grupo) && !gruposConta && (
          <small>Dados da ficha atual. O faturamento só é exibido por período.</small>
        )}
        {!temReceita && (medida === "percentual" || medida === "faturamento") && (
          <p className="sx-alerta">Não há faturamento compatível com os filtros atuais.</p>
        )}
        {chave ? (
          <VisuaisSalvos chave={chave} vista={vista} usar={configurar} />
        ) : (
          <small>Preferências locais indisponíveis.</small>
        )}
      </div>
      <div className="sx-corpo">{!grande && miolo}</div>
      <dialog ref={dialogo} onClose={() => expandir(false)} aria-label="Visualização ampliada">
        <div className="sx-corpo">{grande && miolo}</div>
      </dialog>
    </section>
  );
}

export function Explorador({ sessao, ...props }: Props) {
  const [local, definir] = useState({ usuario: "", chave: "" });
  useEffect(() => {
    let ativo = true;
    chaveBI(sessao)
      .then((chave) => {
        if (ativo) definir({ usuario: sessao, chave });
      })
      .catch(() => {});
    return () => {
      ativo = false;
    };
  }, [sessao]);
  if (!sessao) return null;
  return <Painel key={sessao} {...props} chave={sessao === local.usuario ? local.chave : ""} />;
}
