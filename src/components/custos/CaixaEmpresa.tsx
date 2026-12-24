import { useMemo, useState } from "react";
import { Wallet, ChevronDown } from "lucide-react";
import type { Pagamento } from "@/data/types";
import { formatBRL, formatDate, MESES_PT } from "@/lib/format";
import { caixaDaEmpresa } from "@/lib/caixaEmpresa";
import { useCaixaAno } from "@/lib/useConsultaFolha";
import { adicionais } from "@/lib/adicionaisAno";

const reais = (n: number | null) => n === null ? "—" : formatBRL(n / 100);
const nomeMes = (mes: string) => MESES_PT[Number(mes.slice(-2)) - 1];
const grupos = { ...adicionais, salario: "Salários", adiantamento: "Adiantamentos", decimo: "13º salário", ferias: "Férias",
  rescisao: "Rescisões", seguranca: "Segurança, EPI e exames", fgts: "Grupo FGTS", inss: "INSS", pessoal: "Outras despesas de pessoal",
  externo: "Serviços e comissões fora de pessoal" };
type Props = { sessao: string; hoje: string; esperada: string; mes: string; pagamentos: Pagamento[]; compacto?: boolean };

export function CaixaEmpresa({ sessao, hoje, esperada, mes, pagamentos, compacto }: Props) {
  const [escolha, selecionar] = useState<{ daFolha: string; caixa: string }>();
  const ano = Number((mes || hoje).slice(0,4));
  const { dados, erro } = useCaixaAno(ano, sessao);
  const caixa = useMemo(() => caixaDaEmpresa(ano, hoje, esperada, dados ?? [], pagamentos),
    [ano, hoje, esperada, dados, pagamentos]);
  const alvo = escolha?.daFolha === mes ? escolha.caixa : mes;
  const atual = caixa.meses.find(m => m.mes === alvo) ?? caixa.meses[caixa.meses.length - 1];
  if (!sessao || ano < 2026 || !atual) return null;
  const { base, usarApi, divergente, anterior, linhas, cruzado, salAd, rh } = atual;
  const fonte = base ? (usarApi ? "Baixas da empresa" : "Relatório da empresa") + " até " + formatDate(base.ate) :
    erro ? "Consulta indisponível. O RH tentará novamente." : !dados ? "Consultando o caixa…" :
    atual.semEmpresa ? "A API não confirmou a empresa. Total indisponível." : "Aguardando as baixas da empresa.";
  if (compacto) return <div className="mt-2 flex flex-wrap items-center justify-between gap-1 rounded-xl bg-brand px-4 py-3 text-sm text-white">
    <span>Caixa de pessoal · {nomeMes(atual.mes)} {ano} · {erro || anterior ? "Última leitura" : "Por pagamento"}</span>
    <span className="font-bold tabular-nums">{reais(base?.pessoal ?? null)}</span>
    <span className="w-full text-xs text-white/85">{fonte} · Grupo 2.1 com encargos e despesas coletivas</span>
  </div>;
  const recorte = caixa.meses.filter(m => m.mes <= atual.mes);
  const lidos = recorte.filter(m => m.base);
  const acumulado = lidos.length ? lidos.reduce((n, m) => n + m.base!.pessoal, 0) : null;
  const contas = new Map<string, number>();
  for (const l of linhas) {
    const chave = l.codigo + " · " + grupos[l.verba];
    contas.set(chave,(contas.get(chave) ?? 0) + l.centavos);
  }
  const somaRh = caixa.salAd == null || caixa.rh == null ? null : caixa.salAd - caixa.rh;
  return (
    <section aria-label="Caixa de pessoal da empresa" className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-brand px-4 py-4 text-white sm:px-5">
        <div>
          <h2 className="flex items-center gap-2 font-semibold !text-white"><Wallet size={19} /> Caixa de pessoal da Impresilk</h2>
          <p role="status" className="mt-1 text-xs text-white/90">{fonte}</p>
        </div>
        <select aria-label="Mês do pagamento" className="min-h-10 rounded-lg border border-white/50 bg-white px-3 text-sm font-medium text-brand"
          value={atual.mes} onChange={e => selecionar({ daFolha: mes, caixa: e.target.value })}>
          {caixa.meses.map(m => <option key={m.mes} value={m.mes}>{nomeMes(m.mes)} {ano}</option>)}
        </select>
      </div>
      <div className="space-y-3 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2 text-sm max-[355px]:grid-cols-1 sm:gap-3 xl:grid-cols-4">
          {[
            ["Total pago no mês", base?.pessoal, "Grupo 2.1 do Mubi"],
            ["Salários e adiantamentos", salAd, "Incluídos no total do mês"],
            ["Adicionais", base?.adicionais, "Incluídos no total do mês"],
            ["Acumulado até " + nomeMes(atual.mes), acumulado, lidos.length + " de " + recorte.length + " meses com dados" + (recorte.some(m=>m.anterior||!m.base) ? " · com ressalvas" : "")],
          ].map(([titulo, valor, legenda], i) => <div key={i} className={"min-w-0 rounded-xl p-2.5 sm:p-3 " + (i === 0 ? "bg-teal-50 text-teal-950" : "bg-slate-50 text-brand-ink")}>
            <div className="flex min-h-8 items-center text-xs font-medium sm:min-h-0">{titulo}</div>
            <div className="my-1 break-words text-[13px] font-semibold tabular-nums sm:text-lg">{reais(typeof valor === "number" ? valor : null)}</div>
            <div className="text-xs text-slate-600">{legenda}</div>
          </div>)}
        </div>
        <p className="text-xs leading-5 text-slate-600">O caixa inclui despesas coletivas e segue a data do pagamento. A folha usa vencimentos do dia 16 ao dia 15. Não some as duas visões.</p>
        {(erro || anterior || caixa.pendentes > 0) && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-950">
          {erro ? "Sem resposta. Veja a data da última leitura disponível." : divergente ? "O relatório e a API diferem no mesmo período. Vale o relatório até a data indicada." :
            base && !usarApi ? "Referência do relatório. A atualização automática ainda não confirmou todo o mês." :
            "O acumulado contém meses sem leitura atual."}</p>}
        <details>
          <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm font-semibold text-brand">
            <ChevronDown size={16}/> Ver contas e comparação mensal
          </summary>
          {!!base && <p className="mt-3 text-xs leading-5 text-slate-600">
            {usarApi && <>Mesmo título, dia e valor no RH em {reais(cruzado)}. Os demais {reais(base.pessoal - cruzado)} incluem despesas coletivas e baixas sem correspondência exata. </>}
            {atual.copias > 0 && <>{atual.copias} cópia(s) idêntica(s) ignorada(s). </>}
            {atual.semEmpresa > 0 && <>{atual.semEmpresa} título(s) sem empresa comprovada. </>}
            {divergente && atual.api && <>A API mostra {reais(atual.api.pessoal)} até {formatDate(atual.api.ate)}. </>}
            {divergente && atual.api && atual.api.ate === base.ate && <>A diferença da API em relação ao relatório é {reais(atual.api.pessoal - base.pessoal)}. </>}
            A diferença entre os sistemas não comprova saldo a pagar.
          </p>}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full whitespace-nowrap text-right text-xs tabular-nums [&_td]:p-2 [&_th]:p-2">
              <caption className="py-2 text-left font-medium">Pagamentos em {ano} · Diferença apenas de salários e adiantamentos, nas mesmas datas de baixa</caption>
              <thead className="bg-slate-100"><tr>{["Mês","Origem","Pessoal 2.1","Adicionais","Sal. + adiant. Mubi","Sal. + adiant. RH","Diferença"].map(n => <th key={n}>{n}</th>)}</tr></thead>
              <tbody>{caixa.meses.map(m => <tr key={m.mes} className={atual.mes === m.mes ? "bg-teal-50 font-semibold" : "border-b border-slate-100"}>
                <th><button type="button" className="text-brand underline" onClick={() => selecionar({ daFolha: mes, caixa: m.mes })}>{nomeMes(m.mes)}</button></th>
                <td>{m.base ? (m.usarApi ? "API" : "Plano") + " · " + formatDate(m.base.ate) : "Sem leitura"}</td>
                <td>{reais(m.base?.pessoal ?? null)}</td><td>{reais(m.base?.adicionais ?? null)}</td>
                <td>{reais(m.salAd)}</td><td>{reais(m.base ? m.rh : null)}</td><td>{reais(m.salAd == null ? null : m.salAd - m.rh)}</td>
              </tr>)}</tbody>
              <tfoot className="bg-slate-100 font-semibold"><tr><th colSpan={2}>Total do ano · {caixa.lidos} meses com dados</th>
                {[caixa.total, caixa.adicionais, caixa.salAd, caixa.rh, somaRh].map((n,i) => <td key={i}>{reais(n)}</td>)}</tr></tfoot>
            </table>
          </div>
          {!!contas.size && <div className="mt-4">
            <h3 className="text-sm font-semibold">Contas pagas em {nomeMes(atual.mes)} · fora de 2.1 em separado</h3>
            <dl className="mt-2 grid gap-x-6 text-xs sm:grid-cols-2">{[...contas].sort(([a],[b]) => a.localeCompare(b,"pt-BR",{numeric:true})).map(([k,v]) =>
              <div className="flex justify-between gap-2 border-b border-slate-100 py-2" key={k}><dt>{k}</dt><dd className="whitespace-nowrap font-semibold tabular-nums">{reais(v)}</dd></div>)}</dl>
            {!!atual.externos && <p className="mt-2 text-xs text-slate-600">Serviços e comissões externos somam {reais(atual.externos)} e ficam fora do total de pessoal.</p>}
          </div>}
        </details>
      </div>
    </section>);
}
