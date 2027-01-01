import { useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { formatBRL, formatDate } from "@/lib/format";
import { compLabel } from "@/lib/custos";
import { somar } from "@/lib/analisesSilk";
import {
  extratoPessoa,
  indicadores,
  naturezas,
  pertence,
  type Entrada,
  type PontoIndividual,
  type Indicador,
  type Valores,
} from "@/lib/individualSilk";
import type { RelatorioSilk } from "@/lib/saidaSilk";
import { Modal } from "@/components/ui/modal";

export type BaixarPessoa = (
  rel: Pick<RelatorioSilk, "titulo" | "colunas" | "linhas" | "resumo">,
  formato: "pdf" | "xlsx",
) => void;
export const moeda = (v: number | null) => (v == null ? "—" : formatBRL(v));
const opcoes = (lista: string[]) => [...new Set(lista)].sort((a, b) => a.localeCompare(b, "pt-BR"));
const data = (d?: string | null) => (d ? formatDate(d) : "Sem data");
const colunas = [
  "Baixa",
  "Competência",
  "Empresa da ficha",
  "Verba",
  "Conta",
  "Descrição original",
  "Título ERP",
  "Origem",
  "Situação",
  "Conciliação",
  "Natureza",
  "Valor (R$)",
];
const linha = (i: Entrada) => [
  data(i.p.pagoEm),
  i.p.competencia,
  i.empresa,
  i.verba,
  i.conta,
  i.p.descricao || "—",
  i.titulo || "—",
  i.origem,
  i.p.statusErp || "Registrado no RH",
  i.conciliacao,
  naturezas[i.natureza],
  i.valor,
];
export function ExtratoPessoa({
  pontos,
  baixar,
  inicial,
}: {
  pontos: PontoIndividual[];
  baixar: BaixarPessoa;
  inicial: { mes: string; verba: string };
}) {
  const [mes, mudarMes] = useState(inicial.mes);
  const [verba, mudarVerba] = useState(inicial.verba);
  const [termo, buscar] = useState("");
  const [ordem, ordenar] = useState("recentes");
  const [origem, filtrar] = useState("");
  const itens = pontos.flatMap((p) => p.itens);
  const lista = extratoPessoa(itens, { mes, verba, termo, ordem, origem });
  const recebido = somar(lista.filter((i) => !i.encargo).map((i) => i.valor));
  const encargos = somar(lista.filter((i) => i.encargo).map((i) => i.valor));
  function exportar(formato: "pdf" | "xlsx") {
    baixar(
      {
        titulo: "Extrato financeiro individual",
        colunas,
        linhas: lista.map(linha),
        resumo: [
          [
            "Seleção do extrato",
            [mes, verba, origem, termo].filter(Boolean).join(" · ") || "Todas as baixas do período",
          ],
          ["Recebido", moeda(recebido)],
          ["Encargos registrados", moeda(encargos)],
        ],
      },
      formato,
    );
  }
  return (
    <section className="ip-extrato ip-box" tabIndex={-1}>
      <div className="ip-row">
        <div>
          <h3>Extrato individual</h3>
          <p>Pagamentos e encargos registrados. Rateios e reservas aparecem na memória de cálculo.</p>
        </div>
        <div className="ip-flex">
          <button disabled={!lista.length} onClick={() => exportar("pdf")}>
            <Download size={15} />
            PDF do extrato
          </button>
          <button disabled={!lista.length} onClick={() => exportar("xlsx")}>
            <FileSpreadsheet size={15} />
            Excel
          </button>
        </div>
      </div>
      <div className="ip-flex ip-filtros">
        <input
          type="search"
          value={termo}
          onChange={(e) => buscar(e.target.value)}
          aria-label="Pesquisar no extrato"
          placeholder="Título, descrição ou conta"
        />
        <select aria-label="Mês do extrato" value={mes} onChange={(e) => mudarMes(e.target.value)}>
          <option value="">Todos os meses</option>
          {pontos.map((p) => (
            <option key={p.mes} value={p.mes}>
              {compLabel(p.mes)}
            </option>
          ))}
        </select>
        <select aria-label="Verba do extrato" value={verba} onChange={(e) => mudarVerba(e.target.value)}>
          <option value="">Todas as verbas</option>
          {opcoes(itens.map((i) => i.verba)).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select aria-label="Origem do extrato" value={origem} onChange={(e) => filtrar(e.target.value)}>
          <option value="">Todas as origens</option>
          {opcoes(itens.map((i) => i.origem)).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select aria-label="Ordenar extrato" value={ordem} onChange={(e) => ordenar(e.target.value)}>
          <option value="recentes">Mais recentes</option>
          <option value="antigos">Mais antigos</option>
          <option value="maior">Maior valor</option>
          <option value="menor">Menor valor</option>
          <option value="verba">Verba</option>
        </select>
        <button
          onClick={() => {
            mudarMes("");
            mudarVerba("");
            buscar("");
            filtrar("");
            ordenar("recentes");
          }}
        >
          Limpar
        </button>
      </div>
      <p aria-live="polite">
        <b>
          {lista.length} de {itens.length} registros
        </b>{" "}
        · Recebido {moeda(recebido)} · Encargos {moeda(encargos)}
      </p>
      {lista.length ? (
        <div className="ip-scroll" tabIndex={0} aria-label="Lançamentos filtrados">
          <table>
            <thead>
              <tr>
                <th>Baixa / competência</th>
                <th>Verba / natureza</th>
                <th>Valor</th>
                <th>Origem / título</th>
                <th>Situação / conciliação</th>
                <th>Empresa da ficha</th>
                <th>Conta e descrição original</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((i) => (
                <tr key={i.p.id}>
                  <td>
                    {data(i.p.pagoEm)}
                    <small>{compLabel(i.p.competencia)}</small>
                  </td>
                  <td>
                    <b>{i.verba}</b>
                    <small>
                      {naturezas[i.natureza]}
                      {i.quantidade != null ? " · " + i.quantidade.toLocaleString("pt-BR") + " h" : ""}
                    </small>
                  </td>
                  <td>
                    <b>{moeda(i.valor)}</b>
                  </td>
                  <td>
                    {i.origem}
                    <small>{i.titulo || "Sem título"}</small>
                  </td>
                  <td>
                    {i.p.statusErp || "Registrado no RH"}
                    <small>{i.conciliacao}</small>
                  </td>
                  <td>{i.empresa}</td>
                  <td className="ip-desc">
                    {i.conta}
                    <small>
                      {i.p.descricao || "Sem descrição"} · Vencimento {data(i.p.dataPagamento)}
                    </small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>Sem lançamentos para esta seleção.</p>
      )}
    </section>
  );
}

export function MemoriaPessoa({
  item,
  fechar,
  pontos,
  totais,
  incluir,
  alternar,
}: {
  item: Indicador;
  fechar: () => void;
  pontos: PontoIndividual[];
  totais: Valores;
  incluir: boolean;
  alternar: (v: boolean) => void;
}) {
  const itens = pontos
    .flatMap((p) => p.itens)
    .filter((i) => pertence(i, item, incluir) && (item !== "reservas" || totais.reservas != null));
  const cotas = ["realizado", "recorrente", "estimado", "rateio"].includes(item);
  const clt = item === "reservas" || item === "estimado";
  const n = pontos.filter((p) => p.pago != null).length;
  const total = totais[item];
  const parcelas = pontos.flatMap((p) => p.itens);
  return (
    <Modal aberto onFechar={fechar} titulo={indicadores[item]} largura="max-w-3xl">
      <div className="ip-central ip-memoria">
        <div className="ip-soma">
          <strong>{moeda(total)}</strong> · {pontos.length} {pontos.length === 1 ? "mês" : "meses"}{" "}
          {pontos.some((p) => p.parcial) ? " · Base parcial" : ""}
        </div>
        {item === "recorrente" && (
          <>
            <p>
              Base registrada de salários, adiantamentos, benefícios, encargos regulares e rateio confirmado. É
              uma leitura do período, sem projetar o contrato.
            </p>
            <label className="ip-check">
              <input type="checkbox" checked={incluir} onChange={(e) => alternar(e.target.checked)} />
              Incluir variáveis, como horas extras e comissões
            </label>
            <div className="ip-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Composição do realizado</th>
                    <th>Tratamento</th>
                    <th>Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(naturezas).map(([k, v]) => (
                    <tr key={k}>
                      <th>
                        {v}
                        {k === "base" ? " sem rateio" : ""}
                      </th>
                      <td>
                        {k === "base" || (k === "variavel" && incluir) ? "Incluído" : "Fora do recorrente"}
                      </td>
                      <td>{moeda(somar(parcelas.filter((i) => i.natureza === k).map((i) => i.valor)))}</td>
                    </tr>
                  ))}
                  <tr>
                    <th>Rateio</th>
                    <td>Incluído</td>
                    <td>{moeda(totais.rateio)}</td>
                  </tr>
                  <tr>
                    <th>Custo realizado</th>
                    <td>Todas as parcelas</td>
                    <td>{moeda(totais.realizado)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              13º e férias são sazonais. Rescisões, prêmios, bônus e gratificações ficam entre os eventuais.
              Itens sem classificação ficam separados. A mudança vale também para os gráficos e as comparações
              desta consulta.
            </p>
          </>
        )}
        {item === "media" && (
          <p>
            Recebido no período dividido pelos {n} meses com baixa individual. Mês sem registro não entra no
            divisor.
          </p>
        )}
        {item === "adicionais" && (
          <p>
            Inclui os adicionais identificados e os honorários sem detalhamento. As verbas específicas já estão
            no total.
          </p>
        )}
        {item === "extrasHora" && (
          <p>Horas e percentuais só aparecem quando informados. O valor pago não permite deduzir a duração.</p>
        )}
        {clt && (
          <p>
            Somente CLT confirmado, sobre salário e adiantamento. FGTS estimado de 8%, 13º de 1/12 e férias com
            um terço. INSS patronal, RAT/FAP e Terceiros não estão incluídos na estimativa. FGTS registrado
            entra uma vez no realizado.
          </p>
        )}
        {cotas && <p>Rateio calculado sobre o quadro da empresa antes de aplicar os filtros.</p>}
        {(cotas || clt) && (
          <div className="ip-scroll">
            <table>
              <thead>
                <tr>
                  <th>Mês</th>
                  {cotas && <th>Rateio</th>}
                  {clt && (
                    <>
                      <th>Base CLT</th>
                      <th>Reserva estimada</th>
                    </>
                  )}
                  <th>{indicadores[item]}</th>
                </tr>
              </thead>
              <tbody>
                {pontos.map((p) => (
                  <tr key={p.mes}>
                    <th>{compLabel(p.mes)}</th>
                    {cotas && <td>{moeda(p.rateio)}</td>}
                    {clt && (
                      <>
                        <td>{moeda(p.reservas == null ? null : (p.detalhe?.bruto ?? null))}</td>
                        <td>{moeda(p.reservas)}</td>
                      </>
                    )}
                    <td>{moeda(p[item])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {item !== "rateio" && (
          <>
            <h3>
              {item === "reservas" ? "Lançamentos da base" : "Lançamentos incluídos"} · {itens.length}
            </h3>
            {itens.length ? (
              <div className="ip-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>Baixa</th>
                      <th>Verba</th>
                      <th>Título</th>
                      <th>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {itens.map((i) => (
                      <tr key={i.p.id}>
                        <td>{compLabel(i.mes)}</td>
                        <td>{data(i.p.pagoEm)}</td>
                        <th>
                          {i.verba}
                          {i.quantidade != null && <small>{i.quantidade.toLocaleString("pt-BR")} h</small>}
                        </th>
                        <td>{i.titulo || i.origem}</td>
                        <td>{moeda(i.valor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>Nenhum lançamento identificado nesta seleção.</p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
