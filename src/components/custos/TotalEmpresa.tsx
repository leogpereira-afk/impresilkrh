import { useState } from "react";
import { formatBRL, formatDate } from "@/lib/format";
import { compLabel } from "@/lib/custos";
import { acumuladoEmpresa, resumoEmpresa, type AnoCaixa, type MesCaixa } from "@/lib/totalEmpresa";

const abas = ["Resumo","Plano × baixas","Sem ficha","Histórico"];
const nomes = ["","Farmácia","Saúde e segurança","Contribuições sindicais","Salários","Adiantamentos",
  "Férias","13º salário","Vale-transporte","Rescisões","Estágios","Uniformes","FGTS","INSS",
  "Adicionais","Alimentação","Treinamento","Convênios","Divulgação de vagas","Serviços jurídicos e acordos",
  "Outros benefícios","Outros adicionais da folha","Seleção e integração","Comissão comercial","Transporte avulso","Auxílio-combustível"];
const conta = (codigo:string) => {
  const grupo = codigo.split(".").slice(0,3).join(".");
  const nome = nomes[Number(grupo.split(".")[2])];
  return nome ? codigo+" · "+nome : codigo;
};
type Props = { ano:AnoCaixa; mes:MesCaixa; ocultar:boolean; erro:boolean; lendo:boolean;
  abrir:(aba:string)=>void; escolher:(mes:string)=>void; disponiveis:string[] };

export function TotalEmpresa({ano,mes:m,ocultar,erro,lendo,abrir,escolher,disponiveis}:Props) {
  const [aba,trocar]=useState(0);
  const [filtro,filtrar]=useState("");
  const {total,diferenca,semFicha,contas}=resumoEmpresa(m);
  const anual=acumuladoEmpresa(ano.meses);
  const dinheiro=(v?:number|null)=>ocultar?"••••":v==null?"Indisponível":formatBRL(v/100);
  if (!total) return <p className="gc-info" role="status">{lendo?"Consultando o caixa da empresa…":"Total da empresa indisponível para este mês."}</p>;
  const fonte=m.posterior?"Plano e baixas posteriores":m.oficial?"Plano do Mubisys":m.api?"Baixas do Mubisys":"Relatório da empresa";
  const lista=semFicha.filter(l=>!filtro || l.codigo===filtro);
  const linha=(nome:string,v?:number|null)=><div className="gc-row gc-between"><span>{nome}</span><strong>{dinheiro(v)}</strong></div>;
  return <section className="gc-card gc-total" aria-label="Total de pessoal da empresa">
    <div className="gc-row gc-between">
      <div><small>Total da empresa · {compLabel(m.mes)}</small>
        <h3>Caixa de pessoal · <b>{dinheiro(total.pessoal)}</b></h3>
        <small>{fonte} até {formatDate(total.ate)} · Grupo 2.1</small></div>
      <div><small>Acumulado de {m.mes.slice(0,4)} · {anual.lidos} de {ano.meses.length} meses disponíveis</small>
        <strong>{dinheiro(anual.soma)}</strong>
        <small>{ano.meses.some(x=>!x.oficial||x.posterior)?"Inclui meses sem plano completo":"Planos confirmados"}</small></div>
      {!ocultar&&<button className="gc-outline" type="button" onClick={()=>abrir("global")}>Detalhar baixas</button>}
    </div>
    {(erro || (m.api && !m.apiAtual))&&<small role="status">Última leitura disponível. Confira a data antes de fechar o mês.</small>}
    {m.posterior && m.controle && <p>Plano de {dinheiro(m.controle.pessoal)} até {formatDate(m.controle.ate)} mais {dinheiro(m.posterior.pessoal)} pagos depois dessa data.</p>}
    <div className="gc-nav" role="group" aria-label="Conferência financeira">
      {abas.map((t,i)=><button type="button" key={t} aria-pressed={aba===i} onClick={()=>trocar(i)}>{t}</button>)}
    </div>
    {aba===0&&<>
      <p>O total inclui encargos e despesas coletivas. Vincular um pagamento à ficha identifica quem recebeu e mantém o total da empresa.</p>
      {m.api&&<div className="gc-soma">
        {linha("Baixas conferidas nas fichas",m.cruzado)}
        {linha(m.semFicha+" sem ficha, inclusive despesas coletivas",m.valorSemFicha)}
        {m.conferir>0&&linha(m.conferir+" com vínculo a conferir",m.valorConferir)}
        {linha("Total das baixas até "+formatDate(m.api.ate),m.api.pessoal)}
      </div>}
      {m.controle&&linha("Plano menos títulos até "+formatDate(m.controle.ate),diferenca)}
      {diferenca!==null && diferenca!==0 && <small>Abra Plano × baixas para localizar as diferenças. O plano pode incluir itens de cartão e partes de notas de outras contas. Já os títulos podem incluir juros classificados em despesas financeiras. Essa diferença por si só não indica falta de pagamento.</small>}
      <small>O rateio distribui despesas já pagas. Não some a folha nem o rateio novamente ao caixa.</small>
    </>}
    {aba===1&&<>
      {m.controle&&linha("Plano até "+formatDate(m.controle.ate),m.controle.pessoal)}
      {m.controle&&linha("Baixas até a mesma data",m.noCorte?.pessoal)}
      {contas.length>0 ? <>
        <p>Diferença = plano menos baixas até a data do plano. Valor positivo indica que o plano é maior.</p>
        <div className="overflow-x-auto"><table className="gc-table"><thead><tr><th>Conta</th><th>Plano</th><th>Baixas</th><th>Diferença</th></tr></thead>
        <tbody>{contas.map(c=><tr key={c.codigo}><th>{conta(c.codigo)}</th><td>{dinheiro(c.plano)}</td><td>{dinheiro(c.titulos)}</td><td>{dinheiro(c.titulos==null?null:c.plano-c.titulos)}</td></tr>)}</tbody>
        <tfoot><tr><th>Total</th><td>{dinheiro(m.controle?.pessoal)}</td><td>{dinheiro(m.noCorte?.pessoal)}</td><th>{dinheiro(diferenca)}</th></tr></tfoot></table></div>
      </> : <p>Sem composição por conta. Confira o relatório em Caixa e folha.</p>}
    </>}
    {aba===2&&<>
      <p>Encargos e despesas coletivas podem ficar na empresa. Para pagamentos individuais, confira a pessoa, a data e o título antes de vincular.</p>
      {!m.api ? <p>Baixas indisponíveis para conferência.</p> : !semFicha.length ? <p>Nenhuma baixa pendente de conferência.</p> :
        <><div className="gc-row gc-between"><select aria-label="Conta das baixas" value={filtro} onChange={e=>filtrar(e.target.value)}>
          <option value="">Todas as contas</option>{Array.from(new Set(semFicha.map(l=>l.codigo))).sort().map(c=><option key={c} value={c}>{conta(c)}</option>)}
        </select><strong>{lista.length} baixas · {dinheiro(lista.reduce((s,l)=>s+l.centavos,0))}</strong>
        {!ocultar&&<button className="gc-outline" type="button" onClick={()=>abrir("sync")}>Conferir vínculos</button>}</div>
        {!ocultar&&<div className="overflow-auto max-h-80"><table className="gc-table"><thead><tr><th>Conta</th><th>Título</th><th>Baixa</th><th>Valor</th><th>Situação</th></tr></thead>
        <tbody>{lista.map(l=><tr key={l.id+":"+l.dia}><td>{conta(l.codigo)}</td><td>{l.id}</td><td>{formatDate(l.dia)}</td><td>{dinheiro(l.centavos)}</td><td>{l.situacao}</td></tr>)}</tbody></table></div>}</>}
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
