import { useMemo, useState } from "react";
import { RelatorioCaixa } from "./RelatorioCaixa";
import { Modal } from "@/components/ui/modal";
import { Wallet, ChevronDown, ChevronRight } from "lucide-react";
import type { Pagamento } from "@/data/types";
import { formatBRL, formatDate, MESES_PT } from "@/lib/format";
import { caixaDaEmpresa } from "@/lib/caixaEmpresa";
import { useCaixaAno } from "@/lib/useConsultaFolha";
import { adicionais } from "@/lib/adicionaisAno";
import { categoriasDoPlano, baixasDaConta, comVerbasDasFichas, detalhesAdicionais, nomeBaixa } from "./adicionaisCaixa";

const reais = (n: number | null) => n === null ? "—" : formatBRL(n / 100);
const nomeMes = (mes: string) => MESES_PT[Number(mes.slice(-2)) - 1];
const rubricas = ["", "Farmácia", "Saúde e segurança", "Contribuições sindicais", "Salários", "Adiantamentos", "Férias",
  "13º salário", "Transporte", "Rescisões", "Estágios", "Uniformes", "FGTS e repasses", "INSS", "Adicionais", "Alimentação e eventos",
  "Treinamentos", "Convênios", "Vagas", "Serviços jurídicos", "Outros benefícios", "Outros adicionais", "Seleção", "Comissão comercial",
  "Transporte avulso", "Auxílio-combustível"];
type DetalheCaixa = "mes" | "salarios" | "adicionais" | "acumulado";
type Props = { sessao: string; hoje: string; esperada: string; mes: string; pagamentos: Pagamento[]; compacto?: boolean };

export function CaixaEmpresa({ sessao, hoje, esperada, mes, pagamentos, compacto }: Props) {
  const [escolha, selecionar] = useState<{ daFolha: string; caixa: string }>();
  const [detalhe, abrirDetalhe] = useState<DetalheCaixa>();
  const [filtro, filtrar] = useState("");
  const ano = Number((mes || hoje).slice(0,4));
  const { dados, erro, atualizar } = useCaixaAno(ano, sessao);
  const caixa = useMemo(() => {
    const leitura = caixaDaEmpresa(ano, hoje, esperada, dados ?? [], pagamentos);
    return { ...leitura, meses: comVerbasDasFichas(leitura.meses, pagamentos) };
  }, [ano, hoje, esperada, dados, pagamentos]);
  const alvo = escolha?.daFolha === mes ? escolha.caixa : mes;
  const atual = caixa.meses.find(m => m.mes === alvo) ?? caixa.meses[caixa.meses.length - 1];
  if (!sessao || ano < 2026 || !atual) return null;
  const { base, controle, api, noCorte, usarApi, divergente, anterior, cruzado, salAd } = atual;
  const fonte = base ? (atual.posterior ? "Plano e baixas posteriores" : atual.oficial ? "Plano do Mubisys" : usarApi ? "Baixas do Mubisys" : "Relatório da empresa") + " até " + formatDate(base.ate) :
    erro ? "Consulta indisponível. O RH tentará novamente." : !dados ? "Consultando o caixa…" :
    atual.semEmpresa ? "A API não confirmou a empresa. Total indisponível." : "Aguardando as baixas da empresa.";
  if (compacto) return <div className="mt-2 flex flex-wrap items-center justify-between gap-1 rounded-xl bg-brand px-4 py-3 text-sm text-white">
    <span>Caixa de pessoal · {nomeMes(atual.mes)} {ano} · {erro || anterior ? "Última leitura" : "Por pagamento"}</span>
    <span className="font-bold tabular-nums">{reais(base?.pessoal ?? null)}</span>
    <span className="w-full text-xs text-white/85">{fonte} · Grupo 2.1 com encargos e despesas coletivas</span>
    {atual.oficial && controle && noCorte && divergente && <span className="w-full text-xs">Plano menos títulos até {formatDate(controle.ate)} · {reais(controle.pessoal-noCorte.pessoal)}</span>}
    {!atual.oficial && divergente && controle && <span className="w-full text-xs">Conferir o relatório de {formatDate(controle.ate)} · {reais(controle.pessoal)}</span>}
  </div>;
  const recorte = caixa.meses.filter(m => m.mes <= atual.mes);
  const lidos = recorte.filter(m => m.base);
  const acumulado = lidos.length ? lidos.reduce((n, m) => n + m.base!.pessoal, 0) : null;
  const contas = new Map<string, number>();
  for (const l of atual.baixas) {
    const chave = l.codigo + " · " + nomeBaixa(l);
    contas.set(chave,(contas.get(chave) ?? 0) + l.centavos);
  }
  const oficiais = caixa.meses.filter(m=>m.oficial);
  const fechados = oficiais.filter(m=>m.noCorte);
  const lacunas = fechados.filter(m=>m.divergente);
  const somaRh = caixa.salAd == null || caixa.rh == null ? null : caixa.salAd - caixa.rh;
  const exibidas = atual.baixas.filter(l => !filtro || l.situacao === filtro)
    .sort((a, b) => b.dia.localeCompare(a.dia) || a.id.localeCompare(b.id));
  const cartoes = [
    { id: "mes", titulo: "Total pago no mês", valor: base?.pessoal, legenda: "Grupo 2.1 do Mubi" },
    { id: "salarios", titulo: "Salários e adiantamentos", valor: salAd, legenda: "Incluídos no total do mês" },
    { id: "adicionais", titulo: "Adicionais", valor: base?.adicionais, legenda: "2.1.14 · Em revisão · Incluídos no total" },
    { id: "acumulado", titulo: "Acumulado até " + nomeMes(atual.mes), valor: acumulado,
      legenda: lidos.length + " de " + recorte.length + " meses com dados" + (recorte.some(m=>m.anterior||m.divergente||!m.base) ? " · com ressalvas" : "") },
  ] as const;
  const selecionado = cartoes.find(c => c.id === detalhe);
  const salarios = base ? [["Salários", base.salario], ["Adiantamentos", base.adiantamento]] as const : [];
  let composicao: readonly (readonly [string, number | null])[] = [];
  if (detalhe === "acumulado") composicao = recorte.map(m => [nomeMes(m.mes), m.base?.pessoal ?? null]);
  if (base && detalhe === "salarios") composicao = salarios;
  const baixasAdicionais = atual.oficial ? baixasDaConta(atual, "2.1.14") :
    atual.baixas.filter(l => base && l.dia <= base.ate && Object.prototype.hasOwnProperty.call(adicionais, l.verba));
  const categorias = base ? categoriasDoPlano(atual, base.adicionais, base.ate) : null;
  const porBaixa = base ? detalhesAdicionais(baixasAdicionais, base.adicionais) : null;
  const abertura = categorias && porBaixa ? {...porBaixa, verbas: categorias} : porBaixa;
  if (base && detalhe === "adicionais" && abertura) {
    composicao = abertura.verbas.map(g => [g.nome + " · " + g.baixas.length + (g.baixas.length === 1 ? " baixa" : " baixas"), g.centavos]);
    if (!composicao.length) composicao = [["Conta 2.1.14 · Sem detalhamento no corte", base.adicionais]];
  }
  if (base && detalhe === "mes") {
    if (atual.oficial || usarApi) {
      const porConta = new Map(atual.comparacao.filter(l => l.plano !== 0).map(l => [l.codigo, l.plano]));
      for (const l of atual.baixas) {
        if (l.situacao === "Fora de pessoal" || l.dia > base.ate) continue;
        if (!usarApi && (!atual.posterior || !controle || l.dia <= controle.ate)) continue;
        const codigo = l.codigo.split(".").slice(0,3).join(".");
        porConta.set(codigo, (porConta.get(codigo) ?? 0) + l.centavos);
      }
      composicao = [...porConta].sort(([a],[b]) => a.localeCompare(b,"pt-BR",{numeric:true})).map(([codigo,valor]) =>
        [codigo + " · " + (rubricas[Number(codigo.split(".")[2])] ?? "Outras despesas de pessoal"), valor]);
    } else {
      composicao = [...salarios, ["Adicionais", base.adicionais], ["Demais despesas de pessoal", base.pessoal - base.salario - base.adiantamento - base.adicionais]];
    }
  }
  const baixasDoCartao = base && detalhe && detalhe !== "acumulado" ? atual.baixas.filter(l => {
    if (l.dia > base.ate || l.situacao === "Fora de pessoal") return false;
    if (detalhe === "salarios") return l.verba === "salario" || l.verba === "adiantamento";
    return detalhe === "mes" || baixasAdicionais.includes(l);
  }).sort((a,b) => b.dia.localeCompare(a.dia) || a.id.localeCompare(b.id)) : [];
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
          {cartoes.map(({id,titulo,valor,legenda}) => <button type="button" key={id} onClick={() => abrirDetalhe(id)}
            aria-haspopup="dialog" className={"min-w-0 rounded-xl p-2.5 text-left hover:ring-1 hover:ring-slate-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand sm:p-3 " + (id === "mes" ? "bg-teal-50 text-teal-950" : "bg-slate-50 text-brand-ink")}>
            <span className="flex min-h-8 items-center justify-between gap-1 text-xs font-medium sm:min-h-0">{titulo}<ChevronRight size={14} className="shrink-0" aria-hidden="true" /></span>
            <strong className="my-1 block break-words text-[13px] font-semibold tabular-nums sm:text-lg">{reais(valor ?? null)}</strong>
            <span className="block text-xs text-slate-600">{legenda}</span>
          </button>)}
        </div>
        <p className="text-xs leading-5 text-slate-600">O caixa inclui despesas coletivas e segue a data do pagamento. A folha usa vencimentos do dia 16 ao dia 15. Não some as duas visões.</p>
        {categorias && base && <section aria-label="Categorias de adicionais" className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-brand">2.1.14 · Adicionais e serviços da equipe</h3>
            <div className="flex flex-wrap items-center gap-2 text-sm"><strong>{reais(base.adicionais)}</strong>
              <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">Em revisão</span>
            </div>
          </div>
          <p className="mb-3 mt-1 text-xs text-slate-600">Valores incluídos no caixa de {nomeMes(atual.mes)}. Abra uma categoria para conferir as baixas.</p>
          <div className="grid grid-cols-1 gap-2 min-[390px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {categorias.map(g=><details key={g.chave} className="group min-w-0 self-start rounded-lg border border-slate-200 bg-white open:col-span-full">
              <summary className="cursor-pointer break-words p-3 text-xs font-medium text-slate-700 hover:text-brand">
                {g.nome}
                <strong className="mt-1 block text-base tabular-nums text-brand-ink">{reais(g.centavos)}</strong>
                <span className="mt-1 block text-slate-500">{g.chave.startsWith("2.1.14.")?g.chave+" · ":""}{g.baixas.length} {g.baixas.length===1?"baixa":"baixas"}</span>
                {g.diferenca===null?<span className="text-amber-900">Leitura incompleta</span>:g.diferenca?<span className="text-amber-900">Plano menos baixas · {reais(g.diferenca)}</span>:null}
              </summary>
              <div className="max-h-72 space-y-1 overflow-auto border-t p-3 text-xs text-slate-700">
                {!g.baixas.length&&<p>Sem baixa individual disponível.</p>}
                {g.baixas.map(b=><p className="flex flex-wrap justify-between gap-1 border-b py-1.5" key={b.id+":"+b.dia}>
                  <span>Título {b.id} · {formatDate(b.dia)} · {b.situacao}{b.tipoFicha?" · RH · "+b.tipoFicha:""}</span>
                  <strong>{reais(b.centavos)}</strong></p>)}
                <p className="pt-2 text-slate-600">A categoria segue o plano do Mubi. Faturas e reclassificações podem gerar diferenças entre o plano e as baixas.</p>
              </div>
            </details>)}
          </div>
        </section>}
        {!categorias && !!abertura?.verbas.length && <details className="rounded-xl border border-slate-200 p-3 text-xs">
          <summary className="cursor-pointer font-semibold text-brand">Adicionais por verba · {baixasAdicionais.length} {baixasAdicionais.length === 1 ? "baixa" : "baixas"}</summary>
          <p className="my-2 text-slate-600">Pagamentos até {formatDate(base?.ate)}. (RH) identifica a verba na ficha confirmada.</p>
          <dl>{abertura.verbas.map(g => <div key={g.nome} className="flex flex-wrap justify-between gap-2 border-t py-2">
            <dt>{g.nome} · {g.baixas.length} {g.baixas.length === 1 ? "baixa" : "baixas"}</dt>
            <dd className="font-semibold tabular-nums">{reais(g.centavos)}</dd>
          </div>)}</dl>
          {abertura.diferenca != null && abertura.diferenca !== 0 &&
            <strong className="text-amber-900">Conta menos baixas no corte · {reais(abertura.diferenca)}. Diferença sem atribuição.</strong>}
        </details>}
        {(erro || anterior) && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-950">
          {erro ? "Sem resposta. Veja a data da última leitura disponível." : atual.posterior && controle ?
            "Plano até "+formatDate(controle.ate)+" mais "+reais(atual.posterior.pessoal)+" em baixas posteriores. Confira novas faturas no próximo relatório." : !usarApi
            ? "O total usa o relatório da empresa até a data indicada." : "A última leitura disponível ainda não cobre o período esperado."}</p>}
        {!!oficiais.length && <details className="rounded-xl border border-slate-200 p-3 text-xs">
          <summary className="cursor-pointer font-semibold text-brand">Conciliação de {ano} · {oficiais.length} de {caixa.meses.length} meses com plano confirmado
            {lacunas.length>0 && <span className="ml-1 text-amber-900"> · {lacunas.length} com diferença entre plano e títulos</span>}
          </summary>
          <p className="my-2 leading-5 text-slate-600">As duas colunas cobrem o mesmo período. Cada total mensal usa o plano uma única vez.
            A API pode trazer só o título agrupador da fatura. Diferenças também podem indicar reclassificações.</p>
          <div className="overflow-x-auto"><table aria-label="Conciliação mensal do caixa" className="w-full whitespace-nowrap text-right tabular-nums [&_td]:p-2 [&_th]:p-2">
            <thead className="bg-slate-100"><tr><th>Mês</th><th>Até</th><th>Plano Mubisys</th><th>Títulos da API</th><th>Plano menos títulos</th></tr></thead>
            <tbody>{oficiais.map(m=><tr className="border-b" key={m.mes}>
              <th><button type="button" className="text-brand underline" onClick={()=>selecionar({daFolha:mes,caixa:m.mes})}>{nomeMes(m.mes)}</button></th>
              <td>{formatDate(m.controle!.ate)}</td><td>{reais(m.controle!.pessoal)}</td><td>{reais(m.noCorte?.pessoal??null)}</td>
              <td className={m.divergente?"text-amber-900 font-semibold":""}>{m.noCorte?reais(m.controle!.pessoal-m.noCorte.pessoal):"Aguardando leitura"}</td>
            </tr>)}</tbody>
            <tfoot className="bg-slate-100 font-semibold"><tr><th colSpan={2}>Acumulado do plano</th>
              <td>{reais(oficiais.reduce((n,m)=>n+m.controle!.pessoal,0))}</td>
              <td>{reais(fechados.length===oficiais.length?fechados.reduce((n,m)=>n+m.noCorte!.pessoal,0):null)}</td>
              <td>{reais(fechados.length===oficiais.length?fechados.reduce((n,m)=>n+m.controle!.pessoal-m.noCorte!.pessoal,0):null)}</td>
            </tr></tfoot>
          </table></div>
        </details>}
        {atual.oficial && controle && <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs leading-5">
          <p className="font-semibold text-brand">Plano do Mubisys · {formatDate(controle.ate)} · {reais(controle.pessoal)}</p>
          {noCorte && <p className={divergente ? "font-medium text-amber-900" : "text-teal-800"}>
            {divergente ? "Plano menos títulos no mesmo período · "+reais(controle.pessoal-noCorte.pessoal)+
              ". Confira os valores por conta. O plano inclui itens de faturas agrupadas." : "O plano e as baixas coincidem no mesmo período."}
          </p>}
          <details><summary className="cursor-pointer font-semibold text-brand">Comparar plano e títulos por conta</summary>
            <div className="overflow-x-auto"><table aria-label="Plano e títulos por conta" className="w-full whitespace-nowrap text-right tabular-nums [&_th]:p-2 [&_td]:p-2">
              <thead><tr><th>Conta</th><th>Plano</th><th>Títulos</th><th>Diferença</th></tr></thead>
              <tbody>{atual.comparacao.map(l=><tr key={l.codigo} className={l.titulos!==null && l.plano!==l.titulos?"bg-amber-50":"border-t"}>
                <th className="text-left">{l.codigo} {rubricas[Number(l.codigo.split(".")[2])]}</th><td>{reais(l.plano)}</td><td>{reais(l.titulos)}</td><td>{reais(l.titulos===null?null:l.plano-l.titulos)}</td>
              </tr>)}</tbody>
            </table></div>
          </details>
        </div>}
        {!atual.oficial && divergente && controle && noCorte && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-950">
          <strong>Conferência até {formatDate(controle.ate)}</strong> · Relatório da empresa {reais(controle.pessoal)} · Mubisys {reais(noCorte.pessoal)}.
          {" "}{controle.pessoal === noCorte.pessoal
            ? "Os totais coincidem, mas a composição por verba difere."
            : "Diferença no mesmo período (Mubisys menos relatório) " + reais(noCorte.pessoal - controle.pessoal) + "."}
        </p>}
        {api && <details key={atual.mes} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <summary className="cursor-pointer font-semibold leading-5 text-brand">
            Baixas do Mubisys até {formatDate(api.ate)} · {reais(api.pessoal)} em pessoal · {atual.semFicha} sem ficha · {atual.conferir} a conferir
          </summary>
          <p className="my-2 leading-5 text-slate-700">
            Mesmo título, data e valor no RH {reais(cruzado)} · Sem ficha {reais(atual.valorSemFicha)} · A conferir {reais(atual.valorConferir)}.
            {" "}As baixas sem ficha incluem encargos e despesas coletivas. Serviços externos ficam fora do total de pessoal.
          </p>
          <label className="flex flex-wrap items-center gap-2 font-medium">Filtrar baixas
            <select className="min-h-9 rounded-lg border border-slate-300 bg-white px-2" value={filtro} onChange={e => filtrar(e.target.value)}>
              <option value="">Todas as baixas</option>
              <option>Sem ficha</option><option>A conferir</option><option>Conferida</option><option>Fora de pessoal</option>
            </select>
            <span>{exibidas.length} de {atual.baixas.length}</span>
          </label>
          <div className="mt-3 max-h-80 overflow-auto">
            <table className="w-full whitespace-nowrap text-left tabular-nums [&_td]:p-2 [&_th]:p-2">
              <caption className="sr-only">Baixas de {nomeMes(atual.mes)} por título e data de pagamento</caption>
              <thead className="sticky top-0 bg-slate-200"><tr><th>Pagamento</th><th>Título</th><th>Conta</th><th>Vínculo no RH</th><th className="text-right">Valor</th></tr></thead>
              <tbody>{exibidas.map(l => <tr className="border-b border-slate-200" key={l.id + ":" + l.dia}>
                <td>{formatDate(l.dia)}</td><td>{l.id}</td><td>{l.codigo} · {nomeBaixa(l)}</td>
                <td>{l.situacao}</td><td className="text-right">{reais(l.centavos)}</td>
              </tr>)}</tbody>
            </table>
            {!exibidas.length && <p className="p-3">Nenhuma baixa com esse filtro.</p>}
          </div>
        </details>}
        <details>
          <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm font-semibold text-brand">
            <ChevronDown size={16}/> Ver contas e comparação mensal
          </summary>
          {!!base && <p className="mt-3 text-xs leading-5 text-slate-600">
            {atual.copias > 0 && <>{atual.copias} cópia(s) idêntica(s) ignorada(s). </>}
            {atual.semEmpresa > 0 && <>{atual.semEmpresa} título(s) sem empresa comprovada. </>}
            A diferença entre os sistemas não comprova saldo a pagar.
          </p>}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full whitespace-nowrap text-right text-xs tabular-nums [&_td]:p-2 [&_th]:p-2">
              <caption className="py-2 text-left font-medium">Pagamentos em {ano} · Diferença apenas de salários e adiantamentos, nas mesmas datas de baixa</caption>
              <thead className="bg-slate-100"><tr>{["Mês","Origem","Pessoal 2.1","Adicionais","Sal. + adiant. Mubi","Sal. + adiant. RH","Diferença"].map(n => <th key={n}>{n}</th>)}</tr></thead>
              <tbody>{caixa.meses.map(m => <tr key={m.mes} className={atual.mes === m.mes ? "bg-teal-50 font-semibold" : "border-b border-slate-100"}>
                <th><button type="button" className="text-brand underline" onClick={() => selecionar({ daFolha: mes, caixa: m.mes })}>{nomeMes(m.mes)}</button></th>
                <td>{m.base ? (m.posterior ? "Plano + baixas" : m.usarApi ? "API" : "Plano") + " · " + formatDate(m.base.ate) : "Sem leitura"}</td>
                <td>{reais(m.base?.pessoal ?? null)}</td><td>{reais(m.base?.adicionais ?? null)}</td>
                <td>{reais(m.salAd)}</td><td>{reais(m.base ? m.rh : null)}</td><td>{reais(m.salAd == null ? null : m.salAd - m.rh)}</td>
              </tr>)}</tbody>
              <tfoot className="bg-slate-100 font-semibold"><tr><th colSpan={2}>Total do ano · {caixa.lidos} meses com dados</th>
                {[caixa.total, caixa.adicionais, caixa.salAd, caixa.rh, somaRh].map((n,i) => <td key={i}>{reais(n)}</td>)}</tr></tfoot>
            </table>
          </div>
          {!!contas.size && <div className="mt-4">
            <h3 className="text-sm font-semibold">Títulos consultados pela API até {formatDate(api!.ate)} · fora de 2.1 em separado</h3>
            <dl className="mt-2 grid gap-x-6 text-xs sm:grid-cols-2">{[...contas].sort(([a],[b]) => a.localeCompare(b,"pt-BR",{numeric:true})).map(([k,v]) =>
              <div className="flex justify-between gap-2 border-b border-slate-100 py-2" key={k}><dt>{k}</dt><dd className="whitespace-nowrap font-semibold tabular-nums">{reais(v)}</dd></div>)}</dl>
            {!!atual.externos && <p className="mt-2 text-xs text-slate-600">Serviços e comissões externos somam {reais(atual.externos)} e ficam fora do total de pessoal.</p>}
          </div>}
        </details>
        {!erro && dados?.length ? <RelatorioCaixa key={ano} ano={ano} hoje={hoje} dados={dados} atualizar={atualizar} meses={caixa.meses}/> : null}
      </div>
      {selecionado && <Modal aberto titulo={selecionado.titulo} descricao={nomeMes(atual.mes) + " de " + ano + " · " + reais(selecionado.valor ?? null)}
        onFechar={() => abrirDetalhe(undefined)}>
        <p className="mb-3 text-xs text-slate-600">{detalhe === "acumulado" ? selecionado.legenda : fonte}</p>
        {detalhe === "mes" && atual.posterior && controle && <p className="mb-3 text-sm text-slate-700">
          Plano até {formatDate(controle.ate)} ({reais(controle.pessoal)}) + baixas posteriores ({reais(atual.posterior.pessoal)}).
        </p>}
        {detalhe === "adicionais" && abertura && <p className="mb-3 text-xs text-slate-600">
          {categorias?"2.1.14 · Em revisão. As categorias já estão no total. Os títulos explicam os pagamentos.":"As baixas abaixo detalham os adicionais. A indicação (RH) mostra o tipo registrado na ficha confirmada."}
          {abertura.diferenca != null && abertura.diferenca !== 0 &&
            <strong className="block text-amber-900">Conta menos baixas no corte · {reais(abertura.diferenca)}. Diferença sem atribuição.</strong>}
        </p>}
        {composicao.length > 0 && <dl className="divide-y divide-slate-100 text-sm">
          {composicao.map(([nome,valor]) => <div className="flex justify-between gap-4 py-2" key={nome}>
            <dt>{nome}</dt><dd className="font-semibold tabular-nums">{reais(valor)}</dd>
          </div>)}
          {detalhe === "mes" && <div className="flex justify-between gap-4 py-2 font-semibold text-brand-ink">
            <dt>Total do caixa de pessoal</dt><dd className="tabular-nums">{reais(selecionado.valor ?? null)}</dd>
          </div>}
        </dl>}
        {detalhe !== "acumulado" && !base && <p className="text-sm">Sem valores disponíveis para este mês.</p>}
        {baixasDoCartao.length > 0 && <details className="mt-3 rounded-lg border border-slate-200 p-3 text-xs" open={detalhe === "adicionais"}>
          <summary className="cursor-pointer font-semibold text-brand">Títulos consultados · {reais(baixasDoCartao.reduce((s,l) => s + l.centavos, 0))}</summary>
          {!usarApi && <p className="my-2 text-slate-600">{atual.posterior
            ? "A lista inclui títulos anteriores e posteriores ao corte do plano. Somente as baixas posteriores são somadas ao plano."
            : "O total acima vem do plano ou relatório. A lista de títulos é uma referência da consulta ao Mubisys."}</p>}
          <div className="mt-2 max-h-64 overflow-auto">
            <table className="w-full whitespace-nowrap text-left tabular-nums [&_th]:p-2 [&_td]:p-2">
              <thead className="sticky top-0 bg-slate-100"><tr><th>Pagamento</th><th>Título</th><th>Conta</th><th>Valor</th></tr></thead>
              <tbody>{baixasDoCartao.map(l => <tr className="border-b border-slate-100" key={l.id + ":" + l.dia}>
                <td>{formatDate(l.dia)}</td><td>{l.id}</td><td>{l.codigo} · {nomeBaixa(l)}</td><td>{reais(l.centavos)}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </details>}
      </Modal>}
    </section>);
}
