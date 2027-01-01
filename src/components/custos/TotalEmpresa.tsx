import { abrirConta, type ParcelaCaixa } from "./adicionaisCaixa";
import { VerbasDoAno } from "./VerbasDoAno";
import { useState } from "react";
import { Wallet, ChevronRight } from "lucide-react";
import { formatBRL, formatDate, MESES_PT } from "@/lib/format";
import { compLabel } from "@/lib/custos";
import { acumuladoEmpresa, resumoEmpresa, composicaoEmpresa, naturezaConta, contaPrincipal, tiposGasto, type AnoCaixa, type MesCaixa } from "@/lib/totalEmpresa";

const abas = ["Resumo","Plano × baixas","Sem ficha","Histórico"];
const nomes = ["","Farmácia","Saúde e segurança","Contribuições sindicais","Salários","Adiantamentos",
  "Férias","13º salário","Vale-transporte","Rescisões","Estágios","Uniformes","FGTS","INSS",
  "Adicionais","Alimentação","Treinamento","Convênios","Divulgação de vagas","Serviços jurídicos e acordos",
  "Outros benefícios","Outros adicionais da folha","Seleção e integração","Comissão comercial","Transporte avulso","Auxílio-combustível"];
const conta = (codigo:string) => {
  const grupo = contaPrincipal(codigo);
  const nome = nomes[Number(grupo.split(".")[2])];
  return nome ? codigo+" · "+nome : codigo;
};
type Props = { ano:AnoCaixa; mes:MesCaixa; ocultar:boolean; erro:boolean; lendo:boolean;
  abrir:(aba:string)=>void; escolher:(mes:string)=>void; disponiveis:string[] };

export function TotalEmpresa({ano,mes:m,ocultar,erro,lendo,abrir,escolher,disponiveis}:Props) {
  const [aba,trocar]=useState(0);
  const [filtro,filtrar]=useState("");
  const [natureza,selecionarNatureza]=useState("");
  const [grupo,selecionarGrupo]=useState<number>();
  const [codigo,selecionarConta]=useState("");
  const {total,diferenca,semFicha,contas}=resumoEmpresa(m);
  const anual=acumuladoEmpresa(ano.meses);
  const dinheiro=(v?:number|null)=>ocultar?"••••":v==null?"Indisponível":formatBRL(v/100);
  if (!total) return <p className="gc-info" role="status">{lendo?"Consultando o caixa da empresa…":"Total da empresa indisponível para este mês."}</p>;
  const fonte=m.posterior?"Plano e baixas posteriores":m.oficial?"Plano do Mubisys":m.api?"Baixas do Mubisys":"Relatório da empresa";
  const ateMes=ano.meses.filter(x=>x.mes<=m.mes);
  const acumulado=acumuladoEmpresa(ateMes);
  const nomeMes=MESES_PT[Number(m.mes.slice(-2))-1];
  const tipos=composicaoEmpresa(m);
  const categorias=Array.from(new Set(semFicha.map(l=>naturezaConta(l.codigo))));
  const porNatureza=semFicha.filter(l=>!natureza||naturezaConta(l.codigo)===natureza);
  const lista=porNatureza.filter(l=>!filtro || l.codigo===filtro);
  const mostrarGrupo=(i?:number)=>{
    trocar(0);
    selecionarGrupo(i);
    selecionarConta("");
  };
  const itens=tipos.filter(t=>grupo===-1||t.i===grupo).flatMap(t=>t.contas).flatMap(([k,v]):ParcelaCaixa[]=>
    k==="2.1.14" ? abrirConta(m,v,total.ate) : [{chave:k,nome:conta(k),centavos:v,revisar:false,
      baixas:m.baixas.filter(l=>l.verba!=="externo" && contaPrincipal(l.codigo)===k && l.dia<=total.ate)}]);
  const alvo=itens.find(i=>i.chave===codigo)??(itens.length===1?itens[0]:undefined);
  const lancamentos=alvo?.baixas??[];
  const cards=[
    {nome:"Total pago no mês", valor:total.pessoal, nota:"Grupo 2.1 · Impresilk", grupo:-1},
    {nome:"Salários e adiantamentos", valor:total.salario+total.adiantamento, nota:"Incluídos no total", grupo:0},
    {nome:"Adicionais", valor:total.adicionais, nota:"2.1.14 · Em revisão · Já incluído no total", grupo:1},
    {nome:"Acumulado até "+nomeMes, valor:acumulado.soma, nota:acumulado.lidos+" de "+ateMes.length+" meses com dados", grupo:-2}
  ];
  const tabela=(rows:ParcelaCaixa["baixas"])=><div className="gc-over gc-titulos"><table className="gc-table">
    <thead><tr><th>Conta</th><th>Título</th><th>Baixa</th><th>Valor</th><th>Situação</th></tr></thead>
    <tbody>{rows.map(l=><tr key={l.id+":"+l.dia}><td>{conta(l.codigo)}{l.tipoFicha&&<small> · RH · {l.tipoFicha}</small>}</td><td>{l.id}</td><td>{formatDate(l.dia)}</td><td>{dinheiro(l.centavos)}</td><td>{l.situacao}</td></tr>)}</tbody>
  </table></div>;
  const linha=(nome:string,v?:number|null)=><div className="gc-row gc-between"><span>{nome}</span><strong>{dinheiro(v)}</strong></div>;
  return <section className="gc-card gc-total" aria-label="Total de pessoal da empresa">
    <div className="gc-caixa-top">
      <div><h3><Wallet size={18}/>Caixa de pessoal da Impresilk</h3>
        <small>{nomeMes} · {fonte} até {formatDate(total.ate)}</small></div>
      <div><small>Acumulado de {m.mes.slice(0,4)} · {anual.lidos} de 12 meses com dados</small>
        <strong>{dinheiro(anual.soma)}</strong>
        {ano.meses.some(x=>!x.oficial||x.posterior)&&<small>Inclui meses sem plano completo</small>}</div>
      {!ocultar&&<button className="gc-outline" type="button" onClick={()=>abrir("global")}>Detalhar baixas <ChevronRight size={14}/></button>}
    </div>
    <div className="gc-caixa-kpis">
      {cards.map(c=><button type="button" key={c.nome} disabled={ocultar}
        aria-pressed={c.grupo===-2?aba===3:aba===0&&grupo===c.grupo}
        onClick={()=>c.grupo===-2?trocar(3):mostrarGrupo(aba===0&&grupo===c.grupo?undefined:c.grupo)}>
        <span>{c.nome}<ChevronRight size={14}/></span>
        <b>{c.grupo===-1&&<span className="sr-only">Caixa de pessoal · </span>}{dinheiro(c.valor)}</b>
        <small>{c.nota}</small>
      </button>)}
    </div>
    {(erro || (m.api && !m.apiAtual))&&<small role="status">Última leitura disponível. Confira a data antes de fechar o mês.</small>}
    {m.posterior && m.controle && <p>Plano de {dinheiro(m.controle.pessoal)} até {formatDate(m.controle.ate)} mais {dinheiro(m.posterior.pessoal)} pagos depois dessa data.</p>}
    <div className="gc-nav" role="group" aria-label="Conferência financeira">
      {abas.map((t,i)=><button type="button" key={t} aria-pressed={aba===i} onClick={()=>{trocar(i);selecionarGrupo(undefined);selecionarConta("")}}>{t}</button>)}
    </div>
    {aba===0&&<>
      {!ocultar&&tipos.length>0&&<>
        <div className="gc-row gc-between"><h3>Gastos por categoria</h3>
          <small>Selecione um gasto para abrir as contas e os títulos.</small></div>
        <div className="gc-gastos">{tipos.map(t=>
          <button type="button" key={t.nome} aria-pressed={t.i===grupo} onClick={()=>mostrarGrupo(grupo===t.i?undefined:t.i)}>
            <span>{t.nome}</span><b>{dinheiro(t.valor)}</b>
            {total.pessoal>0&&tipos.every(c=>c.valor>=0)&&<span className="gc-barra" aria-hidden="true">
              <i style={{background:t.cor,width:t.valor*100/total.pessoal+"%"}}/></span>}
          </button>)}</div>
      </>}
      {!ocultar&&grupo!==undefined&&<div className="gc-detalhe-caixa">
        <div className="gc-row gc-between"><h3>{grupo===-1?"Todas as contas":tiposGasto[grupo].nome}</h3>
          <button type="button" className="gc-link" onClick={()=>mostrarGrupo()}>Fechar detalhe</button></div>
        {!itens.length&&<p>{tipos.length?"Sem movimento nessa categoria.":"Composição por conta indisponível."}</p>}
        {itens.some(i=>i.chave.startsWith("2.1.14."))&&<p className="gc-info">2.1.14 · Em revisão · {dinheiro(total.adicionais)} já incluídos no caixa. Selecione uma categoria para conferir os títulos.</p>}
        <div className="gc-linhas-caixa">{itens.map(i=>
          <button type="button" key={i.chave} data-revisao={i.revisar} aria-pressed={alvo===i} onClick={()=>selecionarConta(i.chave)}>
            <span>{i.nome}</span><b>{dinheiro(i.centavos)}</b>
            {i.chave.startsWith("2.1.14.")&&<small>{i.chave} · {i.baixas.length} baixas</small>}
            {i.revisar&&<small>{i.chave==="saldo"?"Plano menos baixas":"A conferir"}</small>}</button>)}</div>
        {alvo&&<>
          <p className="gc-info">{alvo.nome}{alvo.chave.startsWith("verba:")?" · Origem 2.1.14":""} · {lancamentos.length===1?"1 baixa disponível":lancamentos.length+" baixas disponíveis"} até {formatDate(total.ate)}.
            {lancamentos.some(l=>l.pista)?"O nome vem do plano de vencimentos do mês. Nenhum vínculo com a ficha foi atribuído.":alvo.chave==="saldo"?"A diferença preserva o total do plano. Não representa um novo pagamento.":"Os títulos podem diferir do plano por faturas, juros ou notas com várias contas."}</p>
          {alvo.diferenca!==undefined&&alvo.diferenca!==0&&<p className="gc-info">{alvo.diferenca===null?"Leitura de títulos indisponível para este corte.":"Plano menos baixas · "+dinheiro(alvo.diferenca)+". A diferença já está considerada no total."}</p>}
          {lancamentos.length>0&&tabela(lancamentos)}
        </>}
      </div>}
      {!ocultar&&<VerbasDoAno key={m.mes.slice(0,4)} ano={m.mes.slice(0,4)} meses={ano.meses}/>}
      <div className="gc-row gc-between"><span>O total inclui encargos e despesas coletivas. O vínculo identifica quem recebeu sem alterar o caixa.</span>
        {m.api&&<button type="button" className="gc-link" onClick={()=>trocar(2)}>{m.semFicha} sem ficha · {m.conferir} a conferir <ChevronRight size={14}/></button>}</div>
      <details><summary>Como o plano e as baixas se relacionam</summary>
      {m.api&&<div className="gc-soma">
        {linha("Baixas conferidas nas fichas",m.cruzado)}
        {linha(m.semFicha+" sem ficha, inclusive despesas coletivas",m.valorSemFicha)}
        {m.conferir>0&&linha(m.conferir+" com vínculo a conferir",m.valorConferir)}
        {linha("Total das baixas até "+formatDate(m.api.ate),m.api.pessoal)}
      </div>}
      {m.controle&&linha("Plano menos títulos até "+formatDate(m.controle.ate),diferenca)}
      {diferenca!==null && diferenca!==0 && <small>Abra Plano × baixas para localizar as diferenças. O plano pode incluir itens de cartão e partes de notas de outras contas. Já os títulos podem incluir juros classificados em despesas financeiras. Essa diferença por si só não indica falta de pagamento.</small>}
      <small>O rateio distribui despesas já pagas. Não some a folha nem o rateio novamente ao caixa.</small></details>
    </>}
    {aba===1&&<>
      {m.controle&&linha("Plano até "+formatDate(m.controle.ate),m.controle.pessoal)}
      {m.controle&&linha("Baixas até a mesma data",m.noCorte?.pessoal)}
      {contas.length>0 ? <>
        <p>Diferença = plano menos baixas até a data do plano. Valor positivo indica que o plano é maior.</p>
        <div className="overflow-x-auto"><table className="gc-table"><thead><tr><th>Conta</th><th>Plano</th><th>Baixas</th><th>Diferença</th></tr></thead>
        <tbody>{contas.map(c=><tr key={c.codigo}><th>{!ocultar&&tipos.some(t=>t.contas.some(([k])=>k===c.codigo))?
          <button type="button" className="gc-link" onClick={()=>{if(c.codigo==="2.1.14")mostrarGrupo(1);else{mostrarGrupo(-1);selecionarConta(c.codigo)}}}>{conta(c.codigo)}<ChevronRight size={12}/></button>
          :conta(c.codigo)}</th><td>{dinheiro(c.plano)}</td><td>{dinheiro(c.titulos)}</td><td>{dinheiro(c.titulos==null?null:c.plano-c.titulos)}</td></tr>)}</tbody>
        <tfoot><tr><th>Total</th><td>{dinheiro(m.controle?.pessoal)}</td><td>{dinheiro(m.noCorte?.pessoal)}</td><th>{dinheiro(diferenca)}</th></tr></tfoot></table></div>
      </> : <p>Sem composição por conta. Confira o relatório em Caixa e folha.</p>}
    </>}
    {aba===2&&<>
      <p>A conta indica a natureza provável do gasto. Encargos e despesas coletivas podem ficar na empresa. Confira a pessoa e o título antes de vincular.</p>
      {!m.api ? <p>Baixas indisponíveis para conferência.</p> : !semFicha.length ? <p>Nenhuma baixa pendente de conferência.</p> :
        <><div className="gc-row gc-between">
        <select aria-label="Natureza das baixas" value={natureza} onChange={e=>{selecionarNatureza(e.target.value);filtrar("")}}>
          <option value="">Todas as naturezas</option>{categorias.map(n=><option key={n} value={n}>{n} ({semFicha.filter(l=>naturezaConta(l.codigo)===n).length})</option>)}
        </select>
        <select aria-label="Conta das baixas" value={filtro} onChange={e=>filtrar(e.target.value)}>
          <option value="">Todas as contas</option>{Array.from(new Set(porNatureza.map(l=>l.codigo))).sort().map(c=><option key={c} value={c}>{conta(c)}</option>)}
        </select><strong>{lista.length} baixas · {dinheiro(lista.reduce((s,l)=>s+l.centavos,0))}</strong>
        {!ocultar&&<button className="gc-outline" type="button" onClick={()=>abrir("sync")}>Conferir vínculos</button>}</div>
        {!ocultar&&tabela(lista)}</>}
    </>}
    {aba===3&&<>
      <p>Histórico mensal por data de pagamento. A diferença compara apenas o período coberto pelo plano.</p>
      <div className="overflow-x-auto"><table className="gc-table"><thead><tr><th>Mês</th><th>Total da empresa</th><th>Plano até</th><th>Diferença</th><th>Sem ficha</th></tr></thead>
      <tbody>{ano.meses.map(x=><tr key={x.mes}><th>{disponiveis.includes(x.mes)?<button type="button" onClick={()=>{escolher(x.mes);trocar(0)}}>{compLabel(x.mes)}</button>:compLabel(x.mes)}</th>
        <td>{dinheiro(resumoEmpresa(x).total?.pessoal)}</td><td>{x.controle?formatDate(x.controle.ate):"Sem plano"}</td>
        <td>{dinheiro(resumoEmpresa(x).diferenca)}</td><td>{x.api?x.semFicha:"Indisponível"}</td></tr>)}</tbody></table></div>
    </>}
  </section>;
}
