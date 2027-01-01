import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { formatBRL, formatDate, MESES_PT } from "@/lib/format";
import { prepararRelatorio } from "@/lib/relatorioCaixa";
import type { CaixaMes } from "@/lib/adicionaisAno";
import type { caixaDaEmpresa } from "@/lib/caixaEmpresa";

const moeda = (v: number) => formatBRL(v / 100);
type Props = { ano: number; hoje: string; dados: CaixaMes[]; atualizar: () => void;
  meses: ReturnType<typeof caixaDaEmpresa>["meses"] };
type Previa = ReturnType<typeof prepararRelatorio>;

export function RelatorioCaixa({ ano, hoje, dados, atualizar, meses }: Props) {
  const [texto, mudar] = useState("");
  const [ate, cortar] = useState(hoje.slice(0,4)===String(ano) ? hoje : ano+"-12-31");
  const [previa, mostrar] = useState<Previa>();
  const [aviso, avisar] = useState("");
  const [ocupado, ocupar] = useState(false);
  const [confirmado, marcar] = useState(false);
  function limpar() { mostrar(undefined); marcar(false); avisar(""); }
  function analisar() {
    limpar();
    try { mostrar(prepararRelatorio(texto,ate,hoje,ano,dados)); }
    catch(e) { avisar(e instanceof Error ? e.message : "Confira o relatório."); }
  }
  async function salvar() {
    if (!previa || !confirmado || ocupado || !supabase) return;
    ocupar(true);
    avisar("");
    try {
      const {data,error} = await supabase.rpc("rh_confirmar_relatorio_caixa",{
        p_ate:ate,p_meses:previa.linhas,p_total:previa.total,
      });
      if (error || !Number.isInteger(data)) throw Error();
      limpar();
      mudar("");
      avisar(data ? "Relatório salvo. Meses atualizados: "+data+"." : "Esse relatório já estava salvo.");
    } catch {
      limpar();
      avisar("Gravação não confirmada. Confira a referência atual, a empresa e seu acesso antes de tentar novamente.");
    } finally { ocupar(false); atualizar(); }
  }
  return <details className="rounded-xl border border-slate-200 p-3 text-sm">
    <summary className="cursor-pointer font-semibold text-brand">Atualizar relatório do Mubisys · {ano}</summary>
    <p className="mt-3 text-xs leading-5 text-slate-600">No plano de contas, selecione Impresilk, data de pagamento,
      todas as contas bancárias e o comparativo de janeiro ao mês desejado. Em <strong>Considerar plano de itens de notas fiscais</strong>,
      escolha <strong>Não, utilizar plano utilizado no financeiro</strong>. A classificação por item pode mudar o valor de pessoal.
      Copie o quadro com o cabeçalho e o grupo
      2.1 completo, incluindo as sete subcontas de adicionais. Somente os totais das contas de pessoal serão enviados ao RH.</p>
    <fieldset disabled={ocupado} className="mt-3 min-w-0 space-y-3">
      <label className="block">Último dia incluído no relatório
        <input type="date" min={ano+"-01-01"} max={hoje < ano+"-12-31" ? hoje : ano+"-12-31"} value={ate}
          className="ml-2 rounded-lg border p-2" onChange={e=>{limpar();cortar(e.target.value);}} /></label>
      <label className="block">Comparativo do Mubisys
        <textarea className="mt-1 block w-full rounded-lg border p-2 text-xs" rows={4} autoComplete="off" spellCheck={false}
          value={texto} onChange={e=>{limpar();mudar(e.target.value);}} placeholder="Cole o relatório mensal aqui" /></label>
      <button type="button" className="rounded-lg bg-slate-100 px-4 py-2 font-semibold text-brand" onClick={analisar}>Conferir relatório</button>
      {previa && <div className="space-y-3">
        <p className="rounded-lg bg-slate-50 p-3 text-sm">{previa.linhas.every(l=>l.categorias)
          ? "Sete categorias conferidas por mês. A conta 2.1.14 fica em revisão e entra uma única vez no caixa."
          : "Comparativo sem as sete categorias completas. O total fica em revisão, sem distribuir diferenças."}</p>
        <div className="overflow-x-auto"><table aria-label="Prévia do relatório de pessoal"
          className="w-full whitespace-nowrap text-right text-xs tabular-nums [&_td]:p-2 [&_th]:p-2">
          <thead className="bg-slate-100"><tr><th>Mês</th><th>Até</th><th>Referência anterior</th><th>Plano Mubisys</th><th>Variação</th><th>Adicionais</th></tr></thead>
          <tbody>{previa.linhas.map((l,i)=>{
            const atual=l.anterior?.pessoal ?? meses.find(m=>m.mes===l.mes)?.base?.pessoal;
            return <tr key={l.mes} className="border-b"><th>{MESES_PT[i]}</th><td>{formatDate(l.ate)}</td>
              <td>{atual==null?"—":moeda(atual)}</td><td>{moeda(l.pessoal)}</td><td>{atual==null?"—":moeda(l.pessoal-atual)}</td><td>{moeda(l.contas["2.1.14"])}</td></tr>;
          })}</tbody></table></div>
        <p className="font-semibold">Total do relatório · {moeda(previa.total)}</p>
        <details><summary className="cursor-pointer">Mudanças nas contas de pessoal</summary>
          {previa.linhas.map(l=>{
            const antes=l.anterior?.contas;
            const codigos=[...new Set([...Object.keys(antes??{}),...Object.keys(l.contas)])];
            return codigos.filter(k=>(antes?.[k]??0)!==(l.contas[k]??0)).map(k=>
              <p key={l.mes+k}>{l.mes} · {k} · {moeda(antes?.[k]??0)} → {moeda(l.contas[k]??0)}</p>);
          })}
        </details>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmado}
          onChange={e=>marcar(e.target.checked)} />Conferi a empresa Impresilk, a data de pagamento, o plano financeiro e os totais.
          Atualizar apenas as referências do caixa, preservando pagamentos e fichas.</label>
        <button type="button" className="rounded-lg bg-brand px-4 py-2 font-semibold text-white disabled:opacity-50"
          disabled={!confirmado || ocupado} onClick={salvar}>{ocupado?"Salvando…":"Confirmar referências do caixa"}</button>
      </div>}
    </fieldset>
    {aviso && <p role="status" className="mt-2 font-medium">{aviso}</p>}
  </details>;
}
