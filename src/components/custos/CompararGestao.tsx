import { useState } from "react";
import { AlertCircle, ArrowUpRight, Plus, X } from "lucide-react";
import { competenciaLabel, TIPOS_PAGAMENTO } from "@/lib/folha";
import { formatBRL, formatNumber, formatPercent, parseData } from "@/lib/format";
import { idDaPessoa } from "@/lib/identidade";
import { grupoDoItem, mesValido, moverMes } from "@/lib/painelIndividual";
import { semBase, type GrupoGestao, type LinhaGestao, type MesGestao } from "@/lib/gestaoCustos";
import "./CompararGestao.css";

interface Props {
  mes: MesGestao;
  serie: MesGestao[];
  ocultar: boolean;
  abrirPessoa: (id: string) => void;
}

const modos = { pessoas: "Pessoas", areas: "Áreas", setores: "Setores" };
type Modo = keyof typeof modos;
type Item = LinhaGestao | GrupoGestao;
type Valor = number | null;
const series = {
  pago: "Total pago", realizado: "Custo realizado", rateio: "Rateio coletivo",
  decimo: "13º salário", adicionais: "Honorários e adicionais", estimado: "Custo estimado",
};
type Metrica = keyof typeof series;
const origem = (m: MesGestao, modo: Modo): Item[] => modo === "pessoas" ? m.linhas : m[modo];
const chave = (x: Item) => "pessoa" in x ? x.pessoa.id : x.nome;
const nome = (x: Item) => "pessoa" in x ? x.pessoa.nome + " · " + (idDaPessoa(x.pessoa) || "Sem ID") : x.nome;
const iniciais = (xs: Item[]) => [
  ...xs.filter(x => x.pago != null), ...xs.filter(x => x.pago == null),
].slice(0, 2).map(chave);

function detalhe(x: Item, tipo: string): Valor {
  const linhas = "pessoa" in x ? [x] : x.linhas;
  const valores = linhas.flatMap(l => l.lancamentos).filter(p => p.tipo === tipo);
  return valores.length ? valores.reduce((acc, p) => acc + p.valor, 0) : null;
}

function tempoNoPeriodo({ pessoa }: LinhaGestao, comp: string) {
  const inicio = parseData(pessoa.dataAdmissao);
  if (!inicio || !mesValido(comp)) return "Sem data";
  const [a, m] = comp.split("-").map(Number);
  const fim = new Date(Math.min(+new Date(a, m, 0, 23, 59), +(parseData(pessoa.dataDesligamento) || new Date()), Date.now()));
  if (inicio > fim) return "Fora do período";
  const n = (fim.getFullYear() - inicio.getFullYear()) * 12 + fim.getMonth() - inicio.getMonth() - Number(fim.getDate() < inicio.getDate());
  return n >= 12 ? Math.floor(n / 12) + "a " + n % 12 + "m" : n === 0 ? "Menos de 1 mês" : n + (n === 1 ? " mês" : " meses");
}

function diferenca(atual: Valor, base: Valor, emReais: boolean) {
  if (atual == null || base == null) return null;
  // Evita centavos residuais, por exemplo, no rateio do quadro geral.
  const delta = (Math.round(atual * 100) - Math.round(base * 100)) / 100;
  const sinal = delta > 0 ? "+" : "";
  const valor = sinal + (emReais ? formatBRL(delta) : formatNumber(delta));
  return base > 0 ? valor + " (" + sinal + formatPercent(delta / base) + ")" : valor;
}

interface Indicador {
  nome: string;
  obter: (x: Item) => Valor;
  contagem?: boolean;
  reserva?: boolean;
  sub?: boolean;
  destaque?: boolean;
}

const pagamentos: Indicador[] = [
  { nome: "Salários pagos", obter: x => x.salarios },
  { nome: "Adiantamentos", obter: x => x.adiantamentos },
  { nome: series.decimo, obter: x => x.decimo },
  { nome: series.adicionais, obter: x => x.adicionais },
  ...TIPOS_PAGAMENTO.filter(({ tipo }) => grupoDoItem(tipo) === "adicionais").map(({ tipo }) => ({
    nome: tipo === "Horas Extras" ? "Horas extras" : tipo, obter: (x: Item) => detalhe(x, tipo), sub: true,
  })),
  { nome: "Benefícios", obter: x => x.beneficios },
  { nome: "Outros pagamentos", obter: x => x.outros },
  { nome: series.pago, obter: x => x.pago, destaque: true },
  { nome: "Encargos lançados", obter: x => x.encargos },
  { nome: series.rateio, obter: x => x.rateio },
  { nome: series.realizado, obter: x => x.realizado, destaque: true },
  { nome: "Provisões", obter: x => x.provisoes, reserva: true },
  { nome: series.estimado, obter: x => x.estimado, reserva: true, destaque: true },
];
const equipe: Indicador[] = [
  { nome: "No quadro", obter: x => x.quadro, contagem: true },
  { nome: "Com baixa", obter: x => x.pagos, contagem: true },
  { nome: "Sem baixa", obter: x => x.faltas, contagem: true },
  { nome: "Média por pessoa paga", obter: x => x.pagos > 0 && x.pago != null ? x.pago / x.pagos : null },
];

export function CompararGestao({ mes, serie, ocultar, abrirPessoa }: Props) {
  const [modo, setModo] = useState<Modo>("pessoas");
  const [escolhas, setEscolhas] = useState<Partial<Record<Modo, string[]>>>({});
  const [periodo, setPeriodo] = useState(6);
  const [metrica, setMetrica] = useState<Metrica>("pago");
  const [compararCom, setCompararCom] = useState("");
  const opcoes = [...origem(mes, modo)].sort((a, b) => nome(a).localeCompare(nome(b), "pt-BR"));
  const possiveis = new Map(opcoes.map(o => [chave(o), o]));
  const selecionados = escolhas[modo] || iniciais(opcoes);
  // Um filtro pode retirar uma ficha. Não substitua uma escolha explícita por outra pessoa.
  const ids = selecionados.filter(id => possiveis.has(id));
  const colunas = ids.map(id => possiveis.get(id)!);
  const escolher = (novos: string[]) => setEscolhas({ ...escolhas, [modo]: novos });
  const livre = opcoes.find(o => !ids.includes(chave(o)));
  const pessoas = colunas.filter((x): x is LinhaGestao => "pessoa" in x);
  const porPessoa = modo === "pessoas";
  const contratosDiferentes = new Set(pessoas.map(x => x.contrato)).size > 1;
  const indicadores = [...(porPessoa ? [{ nome: "Salário contratual atual", obter: (x: Item) => "pessoa" in x ? x.pessoa.salario ?? null : null }] : equipe), ...pagamentos];
  const dinheiro = (v: Valor) => ocultar ? "••••" : formatBRL(v);
  const meses = new Map([...serie, mes].map(m => [m.comp, m]));
  const ano = mes.comp.slice(0, 4);
  const historico = mesValido(mes.comp) ? Array.from({ length: 12 }, (_, i) => {
    const comp = moverMes(mes.comp, i - 11);
    const fonte = meses.get(comp);
    const itens = new Map(fonte ? origem(fonte, modo).map(x => [chave(x), x]) : []);
    return { comp, parcial: !!fonte?.parcial, itens: ids.map(id => itens.get(id)) };
  }) : [];
  const desteAno = historico.filter(m => m.comp.slice(0, 4) === ano);
  const acumulados = (["realizado", "estimado"] as const).map(campo => ({
    titulo: campo === "realizado" ? "Realizado" : "Estimado",
    totais: colunas.map((_, i) => {
      const estimativa = campo === "estimado";
      const lidos = desteAno.filter(m => m.itens[i]?.[campo] != null && (!estimativa || !semBase(m.itens[i]!)));
      const incompleto = lidos.length !== desteAno.length ||
        lidos.some(m => m.parcial || m.itens[i]?.faltas || (estimativa && m.itens[i]?.pendentesClt));
      const valor = lidos.length ? lidos.reduce((s, m) => s + (m.itens[i]?.[campo] ?? 0), 0) : null;
      return { meses: lidos.length, incompleto, valor };
    }),
  }));
  const visiveis = historico.slice(-periodo);
  const anteriores = historico.slice(0, -1).filter(m => m.itens.some(x => x?.[metrica] != null));
  const refMes = anteriores.find(m => m.comp === compararCom);
  const maximo = Math.max(0, ...visiveis.flatMap(m => m.itens.map(x => Math.abs(x?.[metrica] ?? 0))));
  const parciais = mes.parcial || colunas.some(x => x.faltas > 0);
  const vinculos = colunas.some(x => x.pendentesClt > 0);
  const subtitulo = porPessoa ? "Mesmo período e critério de data do painel. As jornadas não estão disponíveis para comparação." :
    "Agrupamento pela ficha atual. Uma mudança de lotação pode afetar a leitura histórica.";
  return <section aria-label="Comparar custos" className="rhcg">
    <header className="rhcg-top">
      <div><h3>Comparar custos</h3><p>Escolha de dois a quatro itens. A primeira coluna é a referência.</p></div>
      <div className="rhcg-toggle" role="group" aria-label="Comparar por">
        {(Object.keys(modos) as Modo[]).map(m =>
          <button type="button" key={m} aria-pressed={modo === m} onClick={() => setModo(m)}>{modos[m]}</button>)}
      </div>
    </header>
    {ids.length !== selecionados.length && <div className="rhcg-aviso">Há seleções fora do recorte. Ajuste os filtros ou escolha novamente.</div>}
    {opcoes.length < 2 ? <p className="rhcg-vazio">A comparação precisa de pelo menos dois itens. Amplie os filtros de {modos[modo].toLowerCase()}.</p> : <>
      <div className="rhcg-picks">
        {ids.map((id, i) => <div key={id} className="rhcg-pick">
          <span>{i === 0 ? "Referência" : "Comparação " + i}</span>
          <div><select aria-label={i === 0 ? "Referência" : "Comparação " + i} value={id}
            onChange={e => escolher(ids.map((k, j) => i === j ? e.target.value : k))}>
            {opcoes.map(x => <option key={chave(x)} value={chave(x)} disabled={id !== chave(x) && ids.includes(chave(x))}>{nome(x)}</option>)}
          </select>
          {ids.length > 2 && <button type="button" aria-label={"Retirar " + nome(colunas[i])} onClick={() => escolher(ids.filter(k => k !== id))}><X size={16}/></button>}</div>
        </div>)}
        {ids.length < 4 && livre && <button type="button" className="rhcg-incluir" onClick={() => escolher([...ids, chave(livre)])}><Plus size={16}/> Adicionar</button>}
      </div>
      {ids.length < 2 ? <button type="button" className="rhcg-incluir" onClick={() => escolher(iniciais(opcoes))}>Selecionar dois itens do recorte</button> : <>
        <p className="rhcg-contexto">{subtitulo}</p>
        {(parciais || contratosDiferentes || vinculos) && <div className="rhcg-aviso" role="status"><AlertCircle size={17} aria-hidden/>
          <div>{parciais && <p>Base parcial em {competenciaLabel(mes.comp)}. Os valores disponíveis aparecem sem calcular diferenças.</p>}
            {mes.pendentesRateio > 0 && <p>Há despesas gerais em conferência. Só o rateio confirmado entra no custo realizado.</p>}
            {contratosDiferentes && <p>Os vínculos são diferentes. Considere as condições de cada contrato.</p>}
            {vinculos && <p>Há vínculos a confirmar. Provisões e estimativas podem estar incompletas.</p>}</div>
        </div>}
        <div className="rhcg-scroll" role="region" aria-label="Indicadores lado a lado" tabIndex={0}>
          <table><thead><tr><th scope="col">{competenciaLabel(mes.comp)}</th>
            {colunas.map((x, i) => <th scope="col" key={chave(x)}>
              {"pessoa" in x ? <><button type="button" className="rhcg-link" disabled={ocultar} onClick={() => abrirPessoa(x.pessoa.id)}>{nome(x)} {!ocultar && <ArrowUpRight size={14}/>}</button>
                <small>{x.cargo} · {x.contrato}</small><small>{x.area} · {x.setor}</small></> : nome(x)}
              {i === 0 ? <small>Referência</small> : <button type="button" className="rhcg-base" onClick={() => escolher([ids[i], ...ids.filter(k => k !== ids[i])])}>Usar como referência</button>}
            </th>)}</tr></thead>
            <tbody>
              {porPessoa && <tr><th scope="row">Tempo de empresa</th>{pessoas.map(x => <td key={chave(x)}>{tempoNoPeriodo(x, mes.comp)}</td>)}</tr>}
              {indicadores.map(({ nome: titulo, obter, contagem, destaque, sub, reserva }) => {
                if (sub && ocultar) return null;
                const valores = colunas.map(obter);
                if (sub && valores.every(v => v == null)) return null;
                return <tr className={destaque ? "rhcg-total" : sub ? "rhcg-sub" : ""} key={titulo}>
                  <th scope="row">{titulo}</th>
                  {valores.map((v, i) => {
                    const delta = i && !ocultar && !parciais && !(reserva && vinculos) ? diferenca(v, valores[0], !contagem) : null;
                    return <td key={ids[i]}>{contagem ? formatNumber(v) : reserva && !ocultar && semBase(colunas[i]) ? "A confirmar" : dinheiro(v)}{delta && <small>{delta}</small>}</td>;
                  })}
                </tr>;
              })}
              {!porPessoa && <tr><th scope="row">Participação no pago<small>Total do recorte</small></th>
                {colunas.map(x => <td key={chave(x)}>{ocultar ? "••••" : mes.pago != null && mes.pago > 0 && x.pago != null
                  ? formatPercent(x.pago / mes.pago) : "—"}</td>)}</tr>}
              {desteAno.length > 0 && acumulados.map(({ titulo, totais }) => (
                <tr key={titulo}><th scope="row">{titulo} em {ano}<small>Até {competenciaLabel(mes.comp)}</small></th>
                  {totais.map(({ meses: n, valor, incompleto }, i) => {
                    const delta = i && !ocultar && !incompleto && !totais[0].incompleto
                      ? diferenca(valor, totais[0].valor, true) : null;
                    return <td key={ids[i]}>{dinheiro(valor)}
                      {!ocultar && <small>{n} de {desteAno.length} meses{incompleto ? " · parcial" : ""}</small>}
                      {delta && <small>{delta}</small>}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="rhcg-nota">
          O custo realizado reúne o total pago, os encargos lançados e o rateio coletivo disponível.
          {!ocultar && mes.divisor > 0 && mes.rateio != null && <> Os custos gerais foram divididos por {mes.divisor} {mes.divisor === 1 ? "pessoa" : "pessoas"} do quadro do mês.</>}
        </p>
        {!ocultar && <p className="rhcg-nota">As linhas recuadas detalham os honorários e adicionais já incluídos no total pago.</p>}
        <p className="rhcg-nota">O custo estimado soma o pago e as provisões, que já consideram o FGTS lançado. Os dois custos são visões separadas. O traço indica dado indisponível.</p>
        {!parciais && !ocultar && <p className="rhcg-nota">Diferenças em relação à primeira coluna. O percentual exige referência positiva.</p>}

        <div className="rhcg-top rhcg-hist">
          <div><h3>Evolução mensal</h3><p>Escala comum em reais. O tamanho da barra representa o valor absoluto.</p></div>
          <div className="rhcg-series">
            <select aria-label="Indicador histórico" value={metrica} onChange={e => setMetrica(e.target.value as Metrica)}>
              {(Object.keys(series) as Metrica[]).map(k => <option key={k} value={k}>{series[k]}</option>)}
            </select>
            <select aria-label="Janela de análise" value={periodo} onChange={e => setPeriodo(Number(e.target.value))}>
              {[3, 6, 12].map(n => <option key={n} value={n}>{n} meses</option>)}
            </select>
          </div>
        </div>
        {!ocultar && anteriores.length > 0 && <label className="rhcg-datas">Comparar {competenciaLabel(mes.comp)} com
          <select value={refMes?.comp || ""} onChange={e => setCompararCom(e.target.value)}>
            <option value="">Selecionar mês</option>
            {anteriores.map(m => <option value={m.comp} key={m.comp}>{competenciaLabel(m.comp)}{m.parcial ? " · parcial" : ""}</option>)}
          </select></label>}
        <div className="rhcg-scroll" tabIndex={0} role="region" aria-label="Valores históricos">
          <table><thead><tr><th scope="col">{series[metrica]}</th>
            {colunas.map(x => <th key={chave(x)} scope="col">{nome(x)}</th>)}
          </tr></thead><tbody>
            {!ocultar && refMes && <tr className="rhcg-total"><th scope="row">Variação<small>Desde {competenciaLabel(refMes.comp)}</small></th>
              {colunas.map((x, i) => {
                const antes = refMes.itens[i];
                const parcial = parciais || refMes.parcial || !!antes?.faltas || (metrica === "estimado" && (vinculos || !!antes?.pendentesClt));
                return <td key={chave(x)}>{parcial ? "Base parcial" :
                  diferenca(x[metrica], antes?.[metrica] ?? null, true) || "Sem base"}
                  <small>Antes · {metrica === "estimado" && antes && semBase(antes) ? "A confirmar" : dinheiro(antes?.[metrica] ?? null)}</small></td>;
              })}
            </tr>}
            {visiveis.slice().reverse().map(m => <tr key={m.comp}>
              <th scope="row">{competenciaLabel(m.comp)}
                {(m.parcial || m.itens.some(x => x?.faltas || (metrica === "estimado" && x?.pendentesClt))) && <small>Parcial</small>}</th>
              {m.itens.map((x, i) => {
                const pendente = metrica==="estimado" && x && semBase(x);
                const valor = pendente ? null : x?.[metrica] ?? null;
                return <td key={ids[i]}>{pendente && !ocultar ? "A confirmar" : dinheiro(valor)}
                  {!ocultar && valor != null && maximo > 0 && <span aria-hidden className="rhcg-trilho">
                    <i className={valor < 0 ? "rhcg-neg" : ""} style={{ width: Math.abs(valor) / maximo * 100 + "%" }}/>
                  </span>}</td>;
              })}
            </tr>)}
          </tbody></table>
        </div>
      </>}
    </>}
  </section>;
}
