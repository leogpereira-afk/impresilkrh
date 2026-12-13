import { useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { Pagamento } from "@/data/types";
import { adicionais, apurarAdicionais, filtrarAdicionais, type CaixaMes, type MotivoPendente, type Verba } from "@/lib/adicionaisAno";
import { competenciaLabel } from "@/lib/folha";
import { formatBRL, formatDate, MESES_PT } from "@/lib/format";
import { supabase } from "@/lib/supabase";

type Props = {
  pagamentos: Pagamento[];
  desligados?: ReadonlySet<string>;
  hoje: string;
  ocupado: boolean;
  conferir: (mes: string) => void;
  previaDosMeses?: (meses: string[]) => void;
};
const dinheiro = (centavos: number) => formatBRL(centavos / 100);
const hora = (em: string) =>
  new Date(em).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
const tabela =
  "w-full whitespace-nowrap text-right text-sm tabular-nums [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th]:py-2 [&_th]:text-xs [&_thead]:bg-slate-50 [&_thead]:text-slate-600 [&_tbody_tr]:border-t [&_tbody_tr]:border-slate-100";
const seletor = "min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm";

export function AdicionaisAno({ pagamentos, desligados, hoje, ocupado, conferir, previaDosMeses }: Props) {
  const atual = Math.max(2026, Number(hoje.slice(0, 4)));
  const [ano, mudarAno] = useState(atual);
  const [soDre, mudarDre] = useState(false);
  const [busca, atualizar] = useState(0);
  const [mes, filtrarMes] = useState("");
  const [verba, filtrarVerba] = useState<Verba | "">("");
  const [pendentes, soPendentes] = useState(true);
  const [motivo, filtrarMotivo] = useState<MotivoPendente | "">("");
  const [dados, definir] = useState<CaixaMes[] | null>(null);
  const [erro, falhou] = useState(false);
  const [lendo, lendoAgora] = useState(false);
  useEffect(() => {
    let saiu = false;
    let timer: number;
    const db = supabase;
    async function ler() {
      lendoAgora(true);
      try {
        if (!db) throw new Error("Sem conexão");
        const { data, error } = await db.rpc("rh_adicionais_ano", { p_ano: ano }).abortSignal(
          AbortSignal.timeout(15000),
        );
        if (saiu) return;
        if (error || !Array.isArray(data)) throw new Error("Leitura indisponível");
        const lista: CaixaMes[] = data;
        definir(lista);
        falhou(false);
        timer = window.setTimeout(
          ler,
          lista.some((m) => !["falha", "concluida"].includes(m.estado)) ? 30000 : 300000,
        );
      } catch {
        if (saiu) return;
        definir(null);
        falhou(true);
        timer = window.setTimeout(ler, 60000);
      } finally {
        if (!saiu) lendoAgora(false);
      }
    }
    void ler();
    return () => {
      saiu = true;
      window.clearTimeout(timer);
    };
  }, [ano, busca]);
  const anoRh = useMemo(() => apurarAdicionais(ano, hoje, dados ?? [], pagamentos, soDre, desligados), [
    desligados,
    ano,
    hoje,
    dados,
    pagamentos,
    soDre,
  ]);
  const parcial = anoRh.lidos !== anoRh.previstos || anoRh.meses.some((m) => m.falhou || m.atualizando);
  const { linhas, porMotivo, total } = useMemo(
    () => filtrarAdicionais(anoRh.linhas, { mes, verba, motivo, pendentes }),
    [anoRh.linhas, mes, verba, motivo, pendentes],
  );
  const competencias = [...new Set(linhas.flatMap(l =>
    l.motivo && l.competencia && l.competencia >= "2026-01" && l.competencia <= hoje.slice(0, 7) ? [l.competencia] : [],
  ))].sort().reverse();
  const bloco = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";
  function escolha(m: string, v: Verba | "") {
    filtrarMes(m);
    filtrarVerba(v);
    filtrarMotivo("");
    soPendentes(false);
    document.getElementById("titulos-adicionais")?.scrollIntoView?.({ block: "start" });
  }
  return (
    <section className="space-y-4" aria-label="Adicionais por ano">
      <div className={bloco}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-brand-ink">Adicionais do Mubi</h2>
            <p className="text-sm text-slate-600">
              Impresilk e Universo por data de pagamento. Atualização diária às 5h de Brasília.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              className={seletor}
              aria-label="Ano dos adicionais"
              value={ano}
              onChange={(e) => {
                definir(null);
                falhou(false);
                filtrarMes("");
                filtrarVerba("");
                filtrarMotivo("");
                mudarAno(Number(e.target.value));
              }}
            >
              {Array.from({ length: atual - 2025 }, (_, i) => <option key={i}>{atual - i}</option>)}
            </select>
            <select
              className={seletor}
              aria-label="Escopo dos adicionais"
              value={soDre ? "dre" : "todos"}
              onChange={(e) => mudarDre(e.target.value === "dre")}
            >
              <option value="todos">Todas as baixas</option>
              <option value="dre">Somente as que compõem a DRE</option>
            </select>
            <button type="button" className="btn-outline" disabled={lendo} onClick={() => atualizar((n) => n + 1)}>
              <RefreshCw className={"h-4 w-4 " + (lendo ? "animate-spin" : "")} /> Atualizar leitura
            </button>
          </div>
        </div>
        <p role="status" className={"mt-3 text-sm " + (parcial ? "text-amber-800" : "text-slate-600")}>
          {erro
            ? "Não foi possível consultar o Mubi. Tente atualizar a leitura."
            : !dados
            ? "Consultando os meses…"
            : (parcial ? "Leitura parcial. " : "") + anoRh.lidos + " de " + anoRh.previstos +
              " meses disponíveis." + (ano === atual ? " O mês atual está em andamento." : "")}
        </p>
        {anoRh.lidos > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              {
                label: "Pago no Mubi",
                valor: anoRh.mubi,
                detalhe: anoRh.quantidade + " títulos distintos",
                cor: "bg-brand text-white",
              },
              {
                label: "Também no RH",
                valor: anoRh.conferido,
                detalhe: "Mesmos títulos, datas, verbas e valores",
                cor: "bg-emerald-50 text-emerald-950",
              },
              {
                label: "Para conferir",
                valor: anoRh.revisar,
                detalhe: anoRh.pendentes + " títulos com pendência",
                cor: "bg-amber-50 text-amber-950",
              },
            ].map((t) => (
              <div key={t.label} className={"rounded-xl p-4 " + t.cor}>
                <div className="text-sm">{t.label}</div>
                <div className="my-1 text-xl font-semibold tabular-nums">{dinheiro(t.valor)}</div>
                <div className="text-xs">{t.detalhe}</div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs leading-5 text-slate-600">
          A conferência inclui os códigos 2.1.11 e 2.1.14 pelo nome da verba. Os títulos já lançados estão no total
          da equipe. A folha usa o vencimento do dia 16 ao dia 15 seguinte. Diferenças de vínculo, valor ou data
          exigem revisão antes de lançar.
        </p>
      </div>
      {dados && (
        <>
          <div className={bloco}>
            <h3 className="mb-3 font-semibold">Pagamentos por mês</h3>
            <div className="overflow-x-auto">
              <table className={tabela}>
                <thead>
                  <tr>
                    <th className="text-left">Mês de caixa</th>
                    <th>Mubi</th>
                    <th>Também no RH</th>
                    <th>Para conferir</th>
                    <th>Leitura</th>
                    <th>Atualizado em</th>
                  </tr>
                </thead>
                <tbody>
                  {anoRh.meses.map((m, i) => (
                    <tr key={m.mes}>
                      <td className="text-left">
                        <button
                          type="button"
                          disabled={!m.lido}
                          onClick={() => escolha(m.mes, "")}
                          className="font-medium text-brand underline disabled:text-slate-400 disabled:no-underline"
                        >
                          {MESES_PT[i]}
                        </button>
                      </td>
                      <td>{m.lido ? dinheiro(m.mubi) : "—"}</td>
                      <td>{m.lido ? dinheiro(m.conferido) : "—"}</td>
                      <td className={m.pendentes ? "font-semibold text-amber-800" : ""}>
                        {m.lido ? dinheiro(m.revisar) : "—"}
                      </td>
                      <td className={m.falhou ? "text-red-700" : "text-slate-600"}>{m.rotulo}</td>
                      <td>{m.em ? hora(m.em) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {anoRh.lidos > 0 && (
            <>
              <div className={bloco}>
                <h3 className="mb-3 font-semibold">Adicionais por verba em {ano}</h3>
                <div className="overflow-x-auto">
                  <table className={tabela}>
                    <thead>
                      <tr>
                        <th className="text-left">Verba</th>
                        <th>Títulos</th>
                        <th>Mubi</th>
                        <th>Também no RH</th>
                        <th>Para conferir</th>
                      </tr>
                    </thead>
                    <tbody>
                      {anoRh.porVerba.filter((x) => x.verba !== "outra" || x.quantidade > 0).map((v) => (
                        <tr key={v.verba}>
                          <td className="text-left">
                            <button
                              className="font-medium text-brand underline"
                              type="button"
                              onClick={() =>
                                escolha("", v.verba)}
                            >
                              {adicionais[v.verba]}
                            </button>
                          </td>
                          <td>{v.quantidade}</td>
                          <td>{dinheiro(v.mubi)}</td>
                          <td>{dinheiro(v.conferido)}</td>
                          <td>{dinheiro(v.revisar)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div id="titulos-adicionais" className={bloco + " scroll-mt-24"}>
                <div className="mb-3 flex flex-wrap items-center gap-3">
                  <h3 className="mr-auto font-semibold">Baixas por título ({linhas.length})</h3>
                  <select
                    aria-label="Filtrar mês de pagamento"
                    className={seletor}
                    value={mes}
                    onChange={(e) => filtrarMes(e.target.value)}
                  >
                    <option value="">Todos os meses</option>
                    {anoRh.meses.map((m, i) => (
                      <option key={m.mes} value={m.mes} disabled={!m.lido}>{MESES_PT[i]}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Filtrar verba"
                    className={seletor}
                    value={verba}
                    onChange={(e) => filtrarVerba(e.target.value as Verba | "")}
                  >
                    <option value="">Todas as verbas</option>
                    {Object.entries(adicionais).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                  </select>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={pendentes} onChange={(e) => { soPendentes(e.target.checked); if (!e.target.checked) filtrarMotivo(""); }} />Só
                    pendências
                  </label>
                </div>
                <div role="group" aria-label="Filtrar por motivo" className="flex flex-wrap gap-2">
                  {[{ chave: "" as const, rotulo: "Todos os motivos", pendentes: 0 }, ...porMotivo].map(f => (
                    <button key={f.chave} type="button" aria-pressed={motivo === f.chave}
                      className={"min-h-10 rounded-xl border px-3 py-2 text-left text-sm font-medium " +
                        (motivo === f.chave ? "border-brand bg-brand text-white" : "border-slate-200 bg-white text-slate-700")}
                      onClick={() => { filtrarMotivo(f.chave); if (f.chave) soPendentes(true); }}>
                      {f.rotulo}{f.chave && <span className="ml-2 tabular-nums">({f.pendentes})</span>}
                    </button>
                  ))}
                </div>
                <div className="my-3 flex flex-wrap items-center justify-between gap-2">
                  <p role="status" className="text-sm font-medium text-slate-700">
                    {total.quantidade} {total.quantidade === 1 ? "título" : "títulos"} no filtro · {dinheiro(total.mubi)}
                    {" · "}{dinheiro(total.revisar)} a conferir
                  </p>
                  {motivo && previaDosMeses && competencias.length > 0 && (
                    <button type="button" className="btn-outline" disabled={ocupado}
                      onClick={() => previaDosMeses(competencias)}>
                      Abrir prévia de {competencias.length} {competencias.length === 1 ? "competência" : "competências"}
                    </button>
                  )}
                </div>
                {motivo && previaDosMeses && competencias.length > 0 && (
                  <p className="mb-3 text-xs text-slate-600">
                    A prévia consulta os meses inteiros com vencimento identificado, inclusive outros títulos. Nada é aplicado ao abrir.
                  </p>
                )}
                {!linhas.length
                  ? (
                    <p className="text-sm text-slate-600">
                      Nenhuma baixa com estes filtros nos meses disponíveis.
                    </p>
                  )
                  : (
                    <div className="overflow-x-auto">
                      <table className={tabela}>
                        <thead>
                          <tr>
                            <th className="text-left">Título</th>
                            <th>Baixa</th>
                            <th>Conta</th>
                            <th>Verba</th>
                            <th>Valor</th>
                            <th>DRE</th>
                            <th>Conferência</th>
                            <th>Folha por vencimento</th>
                          </tr>
                        </thead>
                        <tbody>
                          {linhas.map((l) => (
                            <tr key={l.id + "-" + l.dia}>
                              <td className="text-left">{l.id}</td>
                              <td>{formatDate(l.dia)}</td>
                              <td>{l.codigo}</td>
                              <td>{adicionais[l.verba]}</td>
                              <td>{dinheiro(l.centavos)}</td>
                              <td>{l.dre ? "Sim" : "Não"}</td>
                              <td className={l.motivo ? "text-amber-800" : "text-emerald-800"}>
                                {l.motivo || "Conferido"}{l.motivo && l.desligado && " · Desligado"}
                              </td>
                              <td>
                                {l.competencia && l.competencia >= "2026-01" && l.competencia <= hoje.slice(0, 7)
                                  ? (
                                    <button
                                      type="button"
                                      className="text-brand underline disabled:opacity-50"
                                      disabled={ocupado}
                                      onClick={() => conferir(l.competencia!)}
                                    >
                                      Conferir {competenciaLabel(l.competencia)}
                                    </button>
                                  )
                                  : l.competencia
                                  ? competenciaLabel(l.competencia)
                                  : "Sem vencimento"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
