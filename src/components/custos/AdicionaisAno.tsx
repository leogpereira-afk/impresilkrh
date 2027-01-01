import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Avatar } from "@/components/ui/misc";
import { SincronizarCaixa, VincularFreelancer } from "./VincularFreelancer";
import { verbaFreelancer } from "@/lib/vinculosFreelancer";
import type { Colaborador, Pagamento, Freelancer } from "@/data/types";
import { ehManual, idMubiDe } from "@/lib/custos";
import { idDaPessoa } from "@/lib/identidade";
import { ehSocio } from "@/lib/societario";
import { adicionais, apurarAdicionais, filtrarAdicionais, type MotivoPendente, type Verba } from "@/lib/adicionaisAno";
import { competenciaLabel } from "@/lib/folha";
import { formatBRL, formatDate, MESES_PT } from "@/lib/format";
import { diaDaRodada } from "@/lib/folhaDiaria";
import { caixaDaEmpresa } from "@/lib/caixaEmpresa";
import { useCaixaAno } from "@/lib/useConsultaFolha";

type Props = {
  sessao: string;
  pagamentos: Pagamento[];
  colaboradores?: Colaborador[];
  contratos?: Freelancer[];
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

// A conciliação financeira do título não confirma, por si só, a identidade.
function titulares(pagamentos: Pagamento[], colaboradores: Colaborador[]) {
  const fichas = new Map<string, Colaborador | undefined>();
  for (const c of colaboradores) {
    fichas.set(c.id, fichas.has(c.id) || ehSocio(c) ? undefined : c);
  }
  const porTitulo = new Map<string, Colaborador>();
  for (const p of pagamentos) {
    const id = idMubiDe(p);
    if (!id || ehManual(p) || (p.id.startsWith("mubi-") && p.id !== "mubi-" + id)) continue;
    if (!["cpf", "id", "titulo", "vinculo"].includes(p.casadoPor ?? "")) continue;
    const pessoa = fichas.get(p.colaboradorId);
    if (pessoa) porTitulo.set(id, pessoa);
  }
  return porTitulo;
}

function NomePrestador({ contrato, historico }: { contrato?: Freelancer; historico: boolean }) {
  if (!contrato) return <span>Freelancer · ficha indisponível</span>;
  return <div>{contrato.nome} · ID {idDaPessoa(contrato) ?? "a conferir"}
    <div className="text-xs text-teal-800">{historico ? "Freelancer · prestação histórica" : "Freelancer"}</div>
  </div>;
}

function Titular({ pessoa }: { pessoa?: Colaborador }) {
  if (!pessoa) {
    return <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900">Pessoa a conferir</span>;
  }
  const id = idDaPessoa(pessoa);
  return (
    <div className="flex items-center gap-2">
      <Avatar nome={pessoa.nome} foto={pessoa.fotoDataUrl?.startsWith("data:image/") ? pessoa.fotoDataUrl : null} size="sm" />
      <div className="w-44 whitespace-normal break-words font-medium text-brand-ink">
        {pessoa.nome}
        <span className="block text-xs font-normal text-slate-600">{id ? "ID " + id : "ID indisponível"}</span>
      </div>
    </div>
  );
}

export function AdicionaisAno({ sessao, pagamentos, colaboradores, contratos, desligados, hoje, ocupado, conferir, previaDosMeses }: Props) {
  const atual = Math.max(2026, Number(hoje.slice(0, 4)));
  const [ano, mudarAno] = useState(atual);
  const [soDre, mudarDre] = useState(false);
  const [mes, filtrarMes] = useState("");
  const [verba, filtrarVerba] = useState<Verba | "">("");
  const [titulo, filtrarTitulo] = useState("");
  const [pendentes, soPendentes] = useState(false);
  const [motivo, filtrarMotivo] = useState<MotivoPendente | "">("");
  const { dados, erro, lendo, atualizar } = useCaixaAno(ano, sessao);
  const anoRh = useMemo(() => apurarAdicionais(ano, hoje, dados ?? [], pagamentos, soDre, desligados), [
    desligados,
    ano,
    hoje,
    dados,
    pagamentos,
    soDre,
  ]);
  const porTitulo = useMemo(() => titulares(pagamentos, colaboradores ?? []), [pagamentos, colaboradores]);
  const porContrato = useMemo(() => new Map(contratos?.map(c => [c.id,c])), [contratos]);
  const referencias = dados?.flatMap(m => m.controle ? [m.controle] : []) ?? [];
  const oficial = useMemo(()=>!soDre && dados?.some(d=>d.controle?.contas)
    ? caixaDaEmpresa(ano,hoje,diaDaRodada(),dados,[]) : null, [ano,hoje,dados,soDre]);
  const parcial = anoRh.lidos !== anoRh.previstos || anoRh.meses.some((m) => m.falhou || m.atualizando);
  const { linhas, porMotivo, total } = useMemo(
    () => filtrarAdicionais(anoRh.linhas, { mes, verba, motivo, pendentes, titulo }),
    [anoRh.linhas, mes, verba, motivo, pendentes, titulo],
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
              Impresilk por data de pagamento. Atualização diária às 5h de Brasília.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              className={seletor}
              aria-label="Ano dos adicionais"
              value={ano}
              onChange={(e) => {
                filtrarMes("");
                filtrarVerba("");
                filtrarMotivo("");
                filtrarTitulo("");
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
            {contratos && <SincronizarCaixa key={sessao + ano} ano={ano} atualizar={atualizar}
              bloqueado={ocupado || lendo || !!dados?.some(m => m.estado !== "falha" && m.estado !== "concluida")} />}
            <button type="button" className="btn-outline" disabled={lendo} onClick={atualizar}>
              <RefreshCw className={"h-4 w-4 " + (lendo ? "animate-spin" : "")} /> Atualizar leitura
            </button>
          </div>
        </div>
        <p role="status" className={"mt-3 text-sm " + (parcial ? "text-amber-800" : "text-slate-600")}>
          {erro
            ? (dados ? "Última leitura disponível. " : "") + "Sem resposta do Mubi. O RH tentará novamente."
            : !dados
            ? "Consultando os meses…"
            : (parcial ? "Leitura parcial. " : "") + anoRh.lidos + " de " + anoRh.previstos +
              " meses disponíveis." + (ano === atual ? " O mês atual está em andamento." : "")}
        </p>
        {!soDre && referencias.length > 0 && <p className="mt-2 text-sm text-brand">
          Relatório da empresa · {referencias.length} meses até {formatDate(referencias[referencias.length - 1].ate)} ·
          {" "}<strong>{dinheiro(referencias.reduce((s, c) => s + c.adicionais, 0))}</strong> de adicionais. Esta referência não se soma aos títulos.
        </p>}
        {anoRh.lidos > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              {
                label: oficial ? "Adicionais no caixa" : "Pago no Mubi",
                valor: oficial?.adicionais ?? anoRh.mubi,
                detalhe: anoRh.quantidade + " títulos distintos" + (oficial ? " · API " + dinheiro(anoRh.mubi) : ""),
                cor: "bg-brand text-white",
              },
              {
                label: "Também no RH",
                valor: anoRh.conferido,
                detalhe: "Mesmo título, datas e valor. Inclui contas detalhadas pelo Mubi.",
                cor: "bg-emerald-50 text-emerald-950",
              },
              {
                label: "Diferenças em separado",
                valor: anoRh.revisar,
                detalhe: anoRh.pendentes + " títulos fora da soma conciliada",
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
          O Mubi mostra as baixas do mês civil nas contas 2.1.11 e 2.1.14. A folha agrupa os vencimentos
          do dia 16 ao dia 15 seguinte. Somar os dois totais duplicaria pagamentos.
        </p>
        {anoRh.detalhados > 0 && (
          <p className="mt-1 text-xs text-slate-600">
            O Mubi detalhou {anoRh.detalhados} {anoRh.detalhados === 1 ? "título" : "títulos"} de honorários
            já no RH ({dinheiro(anoRh.valorDetalhado)}). A leitura preserva a ficha e o lançamento original.
          </p>
        )}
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
                    {oficial && <th>Caixa</th>}<th>{oficial ? "Títulos da API" : "Mubi"}</th>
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
                      {oficial && <td>{oficial.meses[i]?.base ? dinheiro(oficial.meses[i].base!.adicionais) : "—"}</td>}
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
                        {oficial && <th>Caixa</th>}<th>{oficial ? "Títulos da API" : "Mubi"}</th>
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
                  <input className={seletor + " w-40"} type="search" inputMode="numeric" aria-label="Número do título"
                    placeholder="Nº do título" value={titulo} onChange={e=>filtrarTitulo(e.target.value.trim())} />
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
                <p className="mb-3 text-xs text-slate-600">
                  A pessoa aparece quando o título confere e o RH tem um vínculo seguro com a ficha.
                </p>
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
                            <th className="text-left">Pessoa e ID</th>
                            <th className="text-left">Título</th>
                            <th>Baixa</th>
                            <th>Conta</th>
                            <th>Verba</th>
                            <th>Valor</th>
                            <th>DRE</th>
                            <th>Conferência do título</th>
                            <th>Folha por vencimento</th>
                          </tr>
                        </thead>
                        <tbody>
                          {linhas.map((l) => (
                            <tr key={l.id + "-" + l.dia}>
                              <td className="text-left">
                                {l.prestador
                                  ? <NomePrestador contrato={porContrato.get(l.prestador.contrato)} historico={l.prestador.historico} />
                                  : <Titular pessoa={l.motivo ? undefined : porTitulo.get(l.id)} />}
                                {contratos && verbaFreelancer(l.codigo) && l.vencimento &&
                                  (l.motivo === "Sem título na equipe" || l.motivo === "Verificar subconta") &&
                                  <VincularFreelancer key={[sessao, l.id, l.dia, l.vencimento, l.codigo, l.centavos].join(":")}
                                    contratos={contratos} linha={l} atualizar={atualizar}
                                    bloqueado={ocupado || erro || lendo || !dados?.some(m =>
                                      m.mes === l.dia.slice(0,7) && m.rodada === diaDaRodada() && m.estado === "concluida")} />}
                              </td>
                              <td className="text-left">{l.id}</td>
                              <td>{formatDate(l.dia)}</td>
                              <td>{l.codigo}</td>
                              <td>{adicionais[l.verba]}</td>
                              <td>{dinheiro(l.centavos)}</td>
                              <td>{l.dre ? "Sim" : "Não"}</td>
                              <td className={l.motivo ? "text-amber-800" : "text-emerald-800"}>
                                {l.motivo || (l.detalhado ? "Detalhado pelo Mubi" : "Conferido")}{l.motivo && l.desligado && " · Desligado"}
                              </td>
                              <td>
                                {l.prestador ? "Já incluído no caixa" : l.competencia && l.competencia >= "2026-01" && l.competencia <= hoje.slice(0, 7)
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
