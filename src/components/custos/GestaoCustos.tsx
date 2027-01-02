import { comVerbasDasFichas } from "./adicionaisCaixa";
import { TotalEmpresa } from "./TotalEmpresa";
import type { InicioIndividual } from "./silk/CentralPessoa";
import { lazy, Suspense, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Activity, ArrowLeft, ArrowUpRight, BarChart3, Building2, ChevronRight, CircleAlert, Eye, EyeOff, GitCompareArrows, LayoutDashboard, Search, SlidersHorizontal, Users, Wallet } from "lucide-react";
import type { Colaborador, Pagamento } from "@/data/types";
import { compLabel, compLabelLongo, idMubiDe } from "@/lib/custos";
import { idDaPessoa } from "@/lib/identidade";
import { formatBRL, formatDate, tempoDeCasa } from "@/lib/format";
import { fonteDoPeriodo, ehDecimo, grupo, semBase, mesGestao, semFiltros, type FiltrosGestao, type FonteGestao, type GrupoGestao, type MesGestao, type LinhaGestao, type ResumoGestao } from "@/lib/gestaoCustos";
import { moverMes, listarMeses, intervaloDoMes, type Base } from "@/lib/painelIndividual";
import { leituraDoDia, motivosDaConsulta, type MesDiario } from "@/lib/folhaDiaria";
import { pagoNaFolha } from "@/lib/folhaDiariaCobertura";
import { caixaDaEmpresa } from "@/lib/caixaEmpresa";
import { useCaixaAno } from "@/lib/useConsultaFolha";
import { useColecao } from "@/lib/store";
import { Avatar } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { CompararGestao } from "./CompararGestao";
import "./GestaoCustos.css";
import { useInicioFinanceiro } from "./NavegacaoFinanceira";

const CentralPessoa = lazy(() => import("./silk/CentralPessoa").then(m=>({default:m.CentralPessoa})));
const paginas = [
  ["Visão executiva", LayoutDashboard], ["Por setor", Building2], ["Pessoas", Users],
  ["Comparativos", GitCompareArrows], ["Evolução", BarChart3], ["Auditoria", Activity],
] as const;
type Dim = "areas"|"setores";
type Dinheiro = (n?:number|null)=>string;
type Props = {
  visaoInicial?: string | null;
  verAdicionais?:boolean; reuniao?:boolean; aoOcultar?:(v:boolean)=>void;
  fonte: FonteGestao; comp: string; competencias: string[]; escolher: (s:string)=>void;
  sessao:string; esperada:string; hoje:string; historico:Pagamento[]; rodada?:MesDiario;
  leitura:string; falha:boolean; plano:string|null; abrirAba:(s:string)=>void; abrirFicha:(id:string)=>void;
};
const media = (n:number|null, divisor:number) => n===null || !divisor ? null : n/divisor;
const pct = (n:number|null,t:number|null)=> n===null || t===null || t<=0 ? "—" : (n*100/t).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%";
const nome = (p:Colaborador) => p.nome+" · "+(idDaPessoa(p)||"sem ID");
const buscaSimples = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
function Foto({pessoa, grande=false}:{pessoa:Colaborador;grande?:boolean}) {
  const foto=pessoa.fotoDataUrl?.startsWith("data:image/") ? pessoa.fotoDataUrl : undefined;
  return <span aria-hidden="true" className="gc-foto"><Avatar nome={pessoa.nome} foto={foto} size={grande?"lg":"sm"}/></span>;
}
const indice = (n:number|null,total:number) => Math.min(100,Math.abs(n??0)*100/Math.max(1,total));
const unicos = (v:string[])=>[...new Set(v)].filter(Boolean).sort((a,b)=>a.localeCompare(b,"pt-BR"));
const categorias = [
  ["salarios","Salários"],["adiantamentos","Adiantamentos"],["decimo","13º salário pago"],["adicionais","Honorários e adicionais"],["beneficios","Benefícios"],["outros","Outras verbas"],
  ["encargos","Encargos lançados"],["rateio","Custos gerais rateados"],["realizado","Custo realizado"]
] as const;
type Rubrica = (typeof categorias)[number][0];
function Seletor({label,value,options,onChange}:{label:string;value:string;options:[string,string][];onChange:(s:string)=>void}){
  return <label className="gc-field">{label}<select value={value} onChange={e=>onChange(e.target.value)}>{options.map(([v,t])=><option value={v} key={v}>{t}</option>)}</select></label>;
}
function Composicao({g,brl,rubrica,selecionar}:{g:ResumoGestao;brl:Dinheiro;rubrica?:Rubrica;selecionar?:(k:Rubrica)=>void}){
  return <>{selecionar?<div className="gc-composicao">
    {categorias.map(([k,t])=><button type="button" key={k} aria-pressed={rubrica===k} onClick={()=>selecionar(k)}>
      <span>{t}</span><strong>{brl(g[k])}</strong>
    </button>)}
  </div>:<dl className="gc-composicao">{categorias.map(([k,t])=><div key={k}><dt>{t}</dt><dd>{brl(g[k])}</dd></div>)}</dl>}
  <p className="gc-info">O realizado soma as verbas individuais, os encargos registrados e a cota das despesas gerais pagas. Um traço indica que falta informação ou que a parcela não se aplica.</p>
  {g.estimado!=null&&<p className="gc-info">Estimativa da folha · {semBase(g)?"A confirmar":brl(g.estimado)} com reservas e FGTS. As provisões de 13º e férias ficam fora do realizado.</p>}</>;
}
function Serie({serie,ocultar,brl,abrir}:{serie:MesGestao[];ocultar:boolean;brl:Dinheiro;abrir:(s:MesGestao)=>void}){
  const max=Math.max(...serie.map(s=>Math.abs(s.pago??0)),1);
  return <div className="gc-plot" style={{gridTemplateColumns:"repeat("+serie.length+", minmax(36px,1fr))"}}>
    {serie.map(s=><button key={s.comp} type="button" disabled={!s.linhas.length}
      title={compLabel(s.comp)+" · "+brl(s.pago)+(s.parcial?" · Parcial":"")}
      aria-label={compLabelLongo(s.comp)+" · "+brl(s.pago)+(s.parcial?" · Parcial":"")} onClick={()=>abrir(s)}>
      <span className="gc-strip">{s.pago===null||ocultar?<span>{ocultar?"••":"—"}</span>:<i className={s.pago<0?"neg":s.parcial?"incompleta":""} style={{height:indice(s.pago,max)+"%"}}/>}</span>
      <span>{compLabel(s.comp).split("/")[0].slice(0,3)}<small>{s.comp.slice(2,4)}</small></span>
    </button>)}
  </div>;
}
function Lista({linhas,brl,abrir,rubrica,painel}:{painel?:(id:string)=>void;linhas:LinhaGestao[];brl:Dinheiro;abrir:(id:string)=>void;rubrica?:Rubrica}){
  const visiveis=rubrica?linhas.filter(l=>l[rubrica]!=null):linhas;
  const titulo=categorias.find(([k])=>k===rubrica)?.[1];
  return <div className="gc-over"><table className="gc-table"><thead><tr><th>Pessoa e ID</th><th>Área / setor</th><th>Vínculo</th>{rubrica?<th>{titulo}</th>:<><th>Pago</th><th>13º salário</th><th>Honorários e adicionais</th><th>Encargos</th><th>Rateio</th><th>Realizado</th></>}</tr></thead>
    <tbody>{visiveis.map(l=><tr key={l.pessoa.id}>
      <th><div className="gc-colaborador">{painel?<button type="button" aria-label={"Abrir painel de "+nome(l.pessoa)} onClick={()=>painel(l.pessoa.id)}><Foto pessoa={l.pessoa}/></button>:<Foto pessoa={l.pessoa}/>}<div>
        <button type="button" className="gc-link" onClick={()=>(painel??abrir)(l.pessoa.id)}>{nome(l.pessoa)} <ChevronRight size={14}/></button>
        <small>{painel&&<button type="button" onClick={()=>abrir(l.pessoa.id)} className="gc-mensal">Resumo do mês</button>}{l.cargo}{l.fora?" · Fora do quadro":l.faltas?" · Sem baixa":" · Com baixa"}</small>
      </div></div></th>
      <td>{l.area}<small>{l.setor}</small></td><td>{l.contrato}</td>{rubrica?<td><strong>{brl(l[rubrica])}</strong></td>:<><td>{brl(l.pago)}</td>
      <td>{brl(l.decimo)}</td><td>{brl(l.adicionais)}</td><td>{brl(l.encargos)}</td><td>{brl(l.rateio)}</td>
      <td><strong>{brl(l.realizado)}</strong>{l.realizado!=null&&!l.lancamentos.length&&<small>Só rateio</small>}</td></>}
    </tr>)}</tbody></table>{!visiveis.length&&<p className="gc-info">{rubrica?"Sem valores registrados para esta rubrica.":"Nenhuma pessoa neste recorte."}</p>}</div>;
}
function PessoaDetalhe({linha,fonte,comp,brl,ocultar,abrirFicha}:{linha:LinhaGestao;fonte:FonteGestao;comp:string;brl:Dinheiro;ocultar:boolean;abrirFicha?:()=>void}){
  const c=linha.pessoa;
  const lancamentos=[...linha.lancamentos].sort((a,b)=>(a.pagoEm??a.dataPagamento).localeCompare(b.pagoEm??b.dataPagamento));
  const decimos=lancamentos.filter(p=>ehDecimo(p.tipo));
  const {items}=useColecao("movimentacoes");
  const historico=items.filter(m=>m.colaboradorId===c.id&&(m.cargoNovo||m.salarioNovo!=null)).sort((a,b)=>b.data.localeCompare(a.data));
  const gestor=fonte.colaboradores.find(x=>x.id===c.gestorId);
  const serie=useMemo(()=>listarMeses({inicio:moverMes(comp,-11),fim:comp}).map(m=>mesGestao(fonte,m,{...semFiltros,pessoa:c.id})),[comp,c.id,fonte]);
  const ano=serie.filter(s=>s.comp.startsWith(comp.slice(0,4))&&s.pago!==null);
  return <div className="gc-ficha">
    <div className="gc-ident"><Foto pessoa={c} grande/><div>
      <strong>{linha.cargo} · {linha.contrato}</strong>
      <p>{linha.area} / {linha.setor} · Admissão {formatDate(c.dataAdmissao)}{!c.dataDesligamento?" · "+tempoDeCasa(c.dataAdmissao):" · Saída "+formatDate(c.dataDesligamento)}</p>
      <p>Gestor {gestor?nome(gestor):"não identificado"} · Salário contratual atual {brl(c.salario)}</p></div></div>
    <h3>{compLabelLongo(comp)} · Valores do recorte</h3>
    <p>Pago {brl(linha.pago)} · <strong>Custo realizado {brl(linha.realizado)}</strong>{!lancamentos.length&&linha.rateio!=null?" · Só rateio":""}</p>
    <Composicao g={linha} brl={brl}/>
    {decimos.length>0&&<div className="gc-decimo"><strong>13º salário pago · {brl(linha.decimo)}</strong>
      {decimos.map(p=><span key={p.id}>{p.pagoEm?formatDate(p.pagoEm):"Baixa sem data"} · {brl(p.valor)}</span>)}
      <small>Já incluído no valor pago. Cada linha corresponde a uma baixa.</small>
    </div>}
    <h3>Lançamentos {fonte.baseData==="baixa"?"por data de pagamento":"da competência"}</h3>
    {linha.lancamentos.length?<div className="gc-over"><table className="gc-table"><thead><tr><th>Tipo</th><th>Competência</th><th>Vencimento</th><th>Baixa</th><th>Valor</th></tr></thead>
      <tbody>{lancamentos.map(l=><tr key={l.id}><th>{l.tipo}{idMubiDe(l)&&<small>Título {idMubiDe(l)}</small>}</th><td>{compLabel(l.competencia)}</td><td>{formatDate(l.dataPagamento)}</td><td>{formatDate(l.pagoEm)}</td><td>{brl(l.valor)}</td></tr>)}</tbody></table></div>:<p>Sem lançamento identificado neste recorte.</p>}
    <h3>Histórico individual · Todas as verbas</h3>
    <p>Pago no ano até {compLabel(comp)} · {brl(ano.length?ano.reduce((v,m)=>v+(m.pago??0),0):null)} · {ano.length} de {Number(comp.slice(-2))} meses com valor{ano.some(m=>m.parcial)?" · Parcial":""}</p>
    <div className="gc-row">{[3,6,12].map(n=>{
      const ms=serie.slice(-n),ok=ms.every(m=>!m.parcial&&m.pago!==null);
      return <span key={n}>Média de {n} meses <b>{ok?brl(ms.reduce((t,m)=>t+m.pago!,0)/n):"Base parcial"}</b></span>
    })}</div>
    <details><summary>Pagamentos, adicionais e custo por mês</summary><div className="gc-over"><table className="gc-table"><thead><tr><th>Mês</th><th>Pago</th><th>13º salário</th><th>Honorários e adicionais</th><th>Rateio</th><th>Realizado</th></tr></thead>
      <tbody>{serie.map(s=><tr key={s.comp}><th>{compLabel(s.comp)}{s.parcial?" · Parcial":""}</th><td>{brl(s.pago)}</td><td>{brl(s.decimo)}</td><td>{brl(s.adicionais)}</td><td>{brl(s.rateio)}</td><td>{brl(s.realizado)}</td></tr>)}</tbody></table></div></details>
    <details><summary>Histórico de cargo e salário</summary>
      {!historico.length&&<p>Sem alterações registradas.</p>}
      {historico.map(m=><p key={m.id}>{formatDate(m.data)} · {m.cargoNovo&&[m.cargoAnterior,m.cargoNovo].filter(Boolean).join(" → ")} {m.salarioNovo!=null&&brl(m.salarioAnterior)+" → "+brl(m.salarioNovo)}</p>)}
    </details>
    {!abrirFicha&&<p className="gc-info">Competência indisponível para o demonstrativo completo.</p>}
    {!ocultar&&abrirFicha&&<button type="button" className="gc-action" onClick={abrirFicha}>Abrir demonstrativo completo <ArrowUpRight size={15}/></button>}
  </div>;
}

export function GestaoCustos({visaoInicial,verAdicionais,reuniao,aoOcultar,fonte:origem,comp,competencias,escolher,sessao,esperada,hoje,historico,rodada,leitura,falha,plano,abrirAba,abrirFicha}:Props){
  const [baseData,setBaseData]=useState<Base>("baixa");
  const [individual,verIndividual]=useState<InicioIndividual>();
  const [pag,setPag]=useState(() => Math.max(0, ["resumo","setores","pessoas","comparativos","evolucao","auditoria"].indexOf(visaoInicial ?? "")));
  const painel = useInicioFinanceiro(pag, !!individual);
  const [f,setF]=useState(semFiltros);
  const [dim,setDim]=useState<Dim>(visaoInicial === "setores" ? "setores" : "areas");
  const [local,setLocal]=useState(false);
  const olho=reuniao??local;
  const ocultar=aoOcultar??setLocal;
  const [mais,expandir]=useState(false);
  const [de,inicio]=useState("");
  const [ref,referencia]=useState("");
  const [foco,detalhe]=useState<{mes:string;grupo?:string;pessoa?:string;dim?:Dim;titulo?:string;rubrica?:Rubrica;quadro?:"todos"|"pagos"|"faltas"}>();
  const brl:Dinheiro=n=>olho?"••••":n==null?"—":formatBRL(n);
  const [busca,buscar]=useState("");
  const campoBusca = useRef<HTMLInputElement>(null);
  const tabela = useRef<HTMLElement>(null);
  const retorno = useRef<{ topo: number; esquerda: number; botao?: string }>();
  function buscarNaEquipe() {
    campoBusca.current?.focus({ preventScroll: true });
    campoBusca.current?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }
  function abrirNaLista(id: string) {
    const lista = tabela.current?.querySelector<HTMLElement>(".gc-over");
    if (lista) {
      const botao = lista.querySelector("button:focus");
      retorno.current = { topo: lista.scrollTop, esquerda: lista.scrollLeft,
        botao: botao?.getAttribute("aria-label") || botao?.textContent || undefined };
    }
    mostrar(id);
  }
  useLayoutEffect(() => {
    if (individual || !retorno.current) return;
    const anterior = retorno.current;
    retorno.current = undefined;
    const lista = tabela.current?.querySelector<HTMLElement>(".gc-over");
    if (!lista) return;
    lista.scrollTop = anterior.topo;
    lista.scrollLeft = anterior.esquerda;
    const botao = anterior.botao && Array.from(lista.querySelectorAll("button")).find(
      b => (b.getAttribute("aria-label") || b.textContent) === anterior.botao,
    );
    (botao || campoBusca.current)?.focus({ preventScroll: true });
    tabela.current?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }, [individual]);
  const ano=Number(comp.slice(0,4));
  const consulta=useCaixaAno(ano,sessao);
  const caixaAnterior=useCaixaAno(ano-1,sessao);
  const fonte=useMemo(()=>fonteDoPeriodo(origem,baseData,hoje,ano,
    [...(caixaAnterior.dados??[]),...(consulta.dados??[])],historico),
    [origem,baseData,hoje,ano,caixaAnterior.dados,consulta.dados,historico]);
  const {items:planoAno}=useColecao("planoContas");
  const caixa=useMemo(()=>{
    const dados=caixaDaEmpresa(ano,hoje,esperada,consulta.dados??[],historico);
    return {...dados,meses:comVerbasDasFichas(dados.meses,historico,planoAno)};
  },[ano,hoje,esperada,consulta.dados,historico,planoAno]);
  const caixaMes=caixa.meses.find(m=>m.mes===comp);

  const adicionaisMes=consulta.dados?.find(d=>d.mes===comp&&d.estado==="concluida")?.dados;
  const idsEquipe=new Set(origem.pagamentos.filter(p=>pagoNaFolha(p)&&p.pagoEm?.startsWith(comp+"-")).map(idMubiDe).filter(Boolean));
  const semFicha=adicionaisMes?.empresas?.propria && !adicionaisMes.empresas.conflito && !adicionaisMes.empresas.numero && !adicionaisMes.empresas.ausente
    ? new Set(adicionaisMes.linhas.filter(l=>!idsEquipe.has(l.id)).map(l=>l.id)).size : 0;
  const primeiro=moverMes(comp,-11);
  const min=de&&de<=comp?de:primeiro;
  const anterior=ref&&ref<comp?ref:moverMes(comp,-1);
  const base=useMemo(()=>mesGestao(fonte,comp,semFiltros),[fonte,comp]);
  const serie=useMemo(()=>listarMeses({inicio:min<primeiro?min:primeiro,fim:comp}).map(m=>mesGestao(fonte,m,f)),[fonte,f,min,primeiro,comp]);
  const meses=serie.filter(s=>s.comp>=min);
  const mes=serie[serie.length-1];
  const outro=useMemo(()=>serie.find(s=>s.comp===anterior)??mesGestao(fonte,anterior,f),[serie,fonte,f,anterior]);
  const termo=buscaSimples(busca);
  const visivel=mes.linhas.filter(l=>buscaSimples(nome(l.pessoa)).includes(termo));
  const grupos=mes[dim];
  const unidade=dim==="areas"?(grupos.length===1?"área":"áreas"):(grupos.length===1?"setor":"setores");
  const equipe=mes.linhas.filter(l=>l.quadro);
  const motivos=motivosDaConsulta(rodada);
  const max=Math.max(...grupos.map(g=>Math.abs(g.pago??0)),1);
  const mesDetalhe=foco&&[...serie,outro].find(m=>m.comp===foco.mes);
  const grupoDetalhe=mesDetalhe&&foco?.quadro
    ? grupo("Quadro",mesDetalhe.linhas.filter(l=>l.quadro && (foco.quadro==="pagos"?l.pagos:foco.quadro==="faltas"?l.faltas:true)))
    : mesDetalhe&&foco?.grupo?mesDetalhe[foco.dim??dim].find(g=>g.nome===foco.grupo):mesDetalhe;
  const pessoaDetalhe=foco?.pessoa?mesDetalhe?.linhas.find(l=>l.pessoa.id===foco.pessoa):undefined;
  function pessoa(id:string){detalhe({...foco,mes:foco?.mes??comp,pessoa:id})}
  const abrirGrupo=(g:GrupoGestao,m=comp)=>detalhe({grupo:g.nome,mes:m,dim});
  const qtd=Object.values(f).filter(Boolean).length;
  const filtro=(k:keyof FiltrosGestao,v:string)=>setF(t=>({...t,[k]:v}));
  const reset=()=>{setF(semFiltros);buscar("");inicio("");referencia("")};
  const opcoes=(k:"area"|"setor"|"contrato"|"cargo",titulo:string):[string,string][]=>[["",titulo],...unicos([...base.linhas.map(l=>l[k]),f[k]]).map((x):[string,string]=>[x,x])];
  const pessoas=base.linhas.map(l=>[l.pessoa.id,nome(l.pessoa)] as [string,string]);
  if(f.pessoa&&!pessoas.some(([id])=>id===f.pessoa))pessoas.push([f.pessoa,"Fora deste mês"]);
  const agrupador=<div className="gc-toggle">{(["areas","setores"] as const).map(x=><button key={x} type="button" aria-pressed={dim===x} onClick={()=>setDim(x)}>{x==="areas"?"Áreas":"Setores"}</button>)}</div>;
  const acao=(texto:string,fn:()=>void)=><button type="button" className="gc-link" onClick={fn}>{texto}<ChevronRight size={15}/></button>;
  const selecionados=unicos([...competencias,moverMes(comp,-1),moverMes(comp,-12)]).filter(m=>m<comp).reverse();
  const janela=intervaloDoMes(comp,baseData);
  const diferenca=mes.parcial||outro.parcial||mes.pago==null||outro.pago==null?null:mes.pago-outro.pago;
  const comparacao=diferenca===null?"Sem comparação fechada":(!olho&&diferenca>0?"+":"")+brl(diferenca)+(olho||!outro.pago||outro.pago<=0?"":" ("+pct(diferenca,outro.pago)+")");
  const grupoInfo=dim==="areas"?"Áreas do cadastro":"Setores informados";
  const pendentes=base.linhas.filter(l=>l.pagos&&l.contrato==="A confirmar").length;
  const status=rodada?.concluidaEm?new Date(rodada.concluidaEm).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"sem leitura confirmada";
  const vinculos=base.linhas.filter(l=>l.quadro&&!l.pessoa.setor?.trim()).length;
  const lidos=meses.filter(m=>m.pago!==null);
  const limite=Math.max(1,...meses.flatMap(m=>m[dim].map(g=>Math.abs(g.pago??0))));
  const quadroPagos=mes.quadro-mes.faltas;
  const operacao=(key:string)=>{if(!olho)abrirAba(key)};
  const tituloMes=compLabelLongo(comp);
  const faixa=<div className="gc-row gc-between gc-faixa" data-parcial={mes.parcial}><div><strong>{tituloMes}</strong> · {baseData==="baixa"?"Pagamentos":"Vencimentos"} de {formatDate(janela.inicio)} a {formatDate(janela.fim)}</div>
    <span>{mes.parcial?"Base parcial":"Base conferida"} · {quadroPagos} de {mes.quadro} com baixa no quadro{mes.fora>0?" · "+mes.fora+" fora do quadro":""}</span></div>;
  const autoriza=sessao.startsWith("ADMIN_RH:");
  function mostrar(id:string,comparar=false){detalhe(undefined);verIndividual({id,comparar})}
  const primeira=visivel[0]?.pessoa.id??origem.colaboradores.find(c=>!c.ehDirecao&&c.statusId!=="direcao")?.id;
  if(individual&&autoriza)return <Suspense fallback={<p role="status">Abrindo painel individual…</p>}>
    <CentralPessoa inicio={individual} voltar={()=>verIndividual(undefined)} sessao={sessao} comp={comp}
      primeiro={[...competencias].sort()[0]||comp} hoje={hoje} fonte={origem} historico={historico}
      atual={consulta} anterior={caixaAnterior} base={baseData} oculto={olho} ocultar={ocultar} falha={falha||leitura!=="pronta"}/>
  </Suspense>;
  return <div className="gc" ref={painel}>
    <nav className="gc-nav gc-principal" aria-label="Visões do painel de gestão">{paginas.map(([rotulo,Icon],i)=><button type="button" key={rotulo} aria-pressed={pag===i} onClick={()=>{ if (i===1 && pag!==1) setDim("setores"); setPag(i); }}><Icon size={16}/>{rotulo}</button>)}</nav>
    {pag === 2 && <div className="gc-pessoas-topo">
      {autoriza && !olho && <div className="gc-toggle gc-analise" role="group" aria-label="Visão de pessoas">
        <button type="button" aria-pressed="true">Equipe</button>
        <button type="button" disabled={!primeira} onClick={()=>primeira&&mostrar(primeira)}>Individual</button>
        <button type="button" disabled={!primeira} onClick={()=>primeira&&mostrar(primeira,true)}>Comparar</button>
      </div>}
      <button type="button" className="gc-outline no-print" onClick={buscarNaEquipe}
        aria-label="Buscar por nome ou ID" title="Buscar por nome ou ID">
        <Search size={17} /><span>Buscar por nome ou ID</span>
      </button>
    </div>}
    <div className="gc-controles" role="group" aria-label="Filtros do painel de gestão">
      <Seletor label="Período" value={baseData} options={[["baixa","Data de pagamento"],["competencia","Competência · 16 a 15"]]} onChange={v=>{setBaseData(v as Base);detalhe(undefined)}}/>
      <Seletor label={baseData==="baixa"?"Mês":"Competência"} options={[...competencias].reverse().map(m=>[m,compLabelLongo(m)])} value={comp} onChange={v=>{escolher(v);if(de>v)inicio("");if(ref>=v)referencia("")}}/>
      <Seletor label="Área" options={opcoes("area","Todas as áreas")} value={f.area} onChange={v=>filtro("area",v)}/>
      <Seletor label="Setor" options={opcoes("setor","Todos os setores")} value={f.setor} onChange={v=>filtro("setor",v)}/>
      <button type="button" className="gc-outline" aria-expanded={mais} onClick={()=>expandir(!mais)}><SlidersHorizontal size={16}/>Filtros{qtd?" ("+qtd+")":""}</button>
      <button type="button" className="gc-outline" onClick={()=>ocultar(!olho)} aria-pressed={olho} title="Ocultar valores neste painel">{olho?<Eye size={16}/>:<EyeOff size={16}/>}{olho?"Mostrar valores":"Ocultar valores"}</button>
      {(qtd>0||de||ref||busca)&&<button type="button" className="gc-link" onClick={reset}>Limpar</button>}
    </div>
    {mais&&<div className="gc-filtros">
      <Seletor label="Cargo" value={f.cargo} options={opcoes("cargo","Todos")} onChange={v=>filtro("cargo",v)}/>
      <Seletor label="Vínculo" value={f.contrato} options={opcoes("contrato","Todos")} onChange={v=>filtro("contrato",v)}/>
      <Seletor label="Colaborador" value={f.pessoa} options={[["","Todas as pessoas"],...pessoas]} onChange={v=>filtro("pessoa",v)}/>
      <Seletor label="Verba" value={f.tipo} options={[["","Todas"],...unicos([...fonte.pagamentos.map(p=>p.tipo),f.tipo]).map((t):[string,string]=>[t,t])]} onChange={v=>filtro("tipo",v)}/>
      <Seletor label="Situação" value={f.situacao} options={[["","Todas"],["quadro","No quadro"],["pagos","Com baixa"],["faltas","Sem baixa"],["fora","Fora do quadro"]]} onChange={v=>filtro("situacao",v)}/>
    </div>}
    {pag===0 && baseData==="baixa" && !qtd && caixaMes && <TotalEmpresa key={comp} ano={caixa} mes={caixaMes}
      erro={consulta.erro} lendo={consulta.lendo} ocultar={olho} abrir={operacao} escolher={escolher} disponiveis={competencias}/>}
    {faixa}
    {pag===0 && baseData==="baixa" && qtd>0 && <small>Os valores abaixo seguem os filtros. Limpe os filtros para ver o total da empresa.</small>}
    {!mais&&(f.cargo||f.pessoa||f.situacao||f.tipo||f.contrato)&&<p className="gc-info">Filtros ativos · {[f.cargo,f.contrato,pessoas.find(([id])=>id===f.pessoa)?.[1],f.tipo,({quadro:"No quadro",pagos:"Com baixa",faltas:"Sem baixa",fora:"Fora do quadro"} as Record<string,string>)[f.situacao]].filter(Boolean).join(" · ")}</p>}
    {f.tipo&&<p className="gc-alert">Apenas {f.tipo}. A seleção por verba restringe a lista às pessoas com esse lançamento. O custo total e o rateio ficam disponíveis em Todas as verbas.</p>}
    {!mes.linhas.length&&<div className="gc-alert">Sem pessoas para os filtros deste mês. {acao("Limpar filtros",reset)}</div>}
    {!f.tipo&&pag<=2&&<details className="gc-card gc-divisao">
      <summary>Rateio da empresa · {mes.coletivo==null?"Sem despesas gerais confirmadas":
        <>{brl(mes.coletivo)} ÷ {mes.divisor} pessoas ≈ {brl(mes.coletivo/mes.divisor)} por pessoa</>}</summary>
      <p className="gc-info">Custos gerais pagos no mês civil de {tituloMes}, conferidos com o plano de contas. Quem está no quadro entra na divisão mesmo sem pagamento individual. Os filtros preservam a cota e os centavos restantes são distribuídos entre as fichas.</p>
      {mes.gerais.map(c=><div className="gc-row gc-between" key={c.codigo}><span>{c.nome}</span><strong>{brl(c.valor)}</strong></div>)}
      {mes.pendentesRateio>0&&<p className="gc-info">Contas fora do rateio por falta de confirmação no caixa · {mes.pendentesRateio}</p>}
    </details>}
    {consulta.erro&&<p className="gc-alert">Falha ao consultar o caixa. Confira o rateio antes de usar os totais.</p>}
    {semFicha>0&&baseData==="baixa"&&(pag<=2||pag===5)&&<div className="gc-alert"><CircleAlert size={16}/>
      <span>Empresa · {semFicha} {semFicha===1?"título de adicionais sem baixa vinculada":"títulos de adicionais sem baixa vinculada"} no RH. Essas baixas já constam no caixa. Confira o vínculo antes de lançar novamente.</span>
      {!olho&&verAdicionais&&acao("Conferir adicionais",()=>operacao("adicionais"))}</div>}
    {pag===0&&<>
      <div className="gc-kpis">
        {([[Wallet,"Pago à equipe",brl(mes.pago),mes.pagos+" pessoas com pagamento"],
           [BarChart3,"Custo realizado",brl(mes.realizado),f.tipo?"Selecione todas as verbas":(mes.parcial?"Parcial das fichas · ":"Fichas · ")+(mes.rateio==null?"Sem rateio confirmado":mes.encargos==null?"Inclui rateio":"Inclui encargos e rateio")],
           [Users,"Pessoas no quadro",String(mes.quadro),mes.faltas+" sem baixa identificada"],
           [Activity,"Média paga",brl(media(mes.pago,mes.pagos)),"Por pessoa com baixa"]] as const).map(([I,t,v,hint],i)=>
          <button key={t} type="button" onClick={()=>detalhe({mes:comp,titulo:t,quadro:i===2?"todos":undefined})}><span><I size={16}/>{t}</span><b>{v}</b><small>{hint}</small></button>)}
      </div>
      <section className="gc-card gc-reparticao">
        <div className="gc-rubricas">
          <div><small>13º salário pago</small><strong>{brl(mes.decimo)}</strong></div>
          <div><small>Honorários e adicionais</small><strong>{brl(mes.adicionais)}</strong></div>
          <div><small>Encargos registrados</small><strong>{brl(mes.encargos)}</strong></div>
          <div><small>Custos gerais do recorte</small><strong>{brl(mes.rateio)}</strong></div>
        </div>
        <div className="gc-row gc-between">
          <span>O pago já inclui 13º e adicionais.</span>{acao("Ver por pessoa",()=>setPag(2))}
        </div>
      </section>
      <div className="gc-cards">
        <section className="gc-card"><div className="gc-row gc-between"><h3>Pago à equipe</h3>{acao("Ver evolução",()=>setPag(4))}</div>
          <p className="gc-sub">{compLabel(meses[0].comp)} a {compLabel(comp)} · Barras listradas indicam mês parcial</p>
          <div className="gc-over"><Serie serie={meses} brl={brl} ocultar={olho} abrir={m=>detalhe({mes:m.comp})}/></div>
          <p className="gc-info">{comparacao} em relação a {compLabel(anterior)}</p>
          {equipe.length>0&&<div className="gc-equipe">
            <div className="gc-row gc-between"><h3>Equipe do mês</h3>
              <div className="gc-row">
                {acao(quadroPagos+" com baixa",()=>detalhe({mes:comp,quadro:"pagos",titulo:"Pessoas com baixa no quadro"}))}
                {acao(mes.faltas+" sem baixa",()=>detalhe({mes:comp,quadro:"faltas",titulo:"Pessoas sem baixa identificada"}))}
              </div>
            </div>
            <div className="gc-fotos">{equipe.map(l=>{
              const rotulo=nome(l.pessoa)+(l.faltas?" · Sem baixa identificada":" · Com baixa");
              return <button type="button" key={l.pessoa.id} title={rotulo} aria-label={rotulo}
                onClick={()=>detalhe({mes:comp,quadro:"todos",titulo:"Pessoas no quadro",pessoa:l.pessoa.id})}>
                <Foto pessoa={l.pessoa}/>
              </button>;
            })}</div>
          </div>}
        </section>
        <section className="gc-card"><div className="gc-row gc-between"><h3>Distribuição do pago</h3>{agrupador}</div>
          <p className="gc-sub">{grupos.length} {unidade} · {mes.quadro} no quadro{mes.fora>0?" · "+mes.fora+" fora do quadro":""} · Abra um grupo para ver as pessoas</p>
          <div className="gc-ranking">{grupos.map(g=><button key={g.nome} type="button" onClick={()=>abrirGrupo(g)}>
            <span>{g.nome} <strong>({g.quadro})</strong>
              <small>{g.quadro-g.faltas} com baixa · {g.faltas} sem baixa{g.fora>0?" · "+g.fora+" fora do quadro":""}</small>
            </span><b>{brl(g.pago)}</b><em>{olho?"":pct(g.pago,mes.pago)}</em>
            {!olho&&g.pago!==null&&<span className="gc-track"><i style={{width:indice(g.pago,max)+"%"}}/></span>}
          </button>)}</div>
          {acao("Ver tabela completa",()=>setPag(1))}
        </section>
      </div>
      <div className="gc-alert"><CircleAlert size={16}/><div><strong>Conferência da empresa</strong> · {base.faltas} sem baixa · {pendentes} com baixa e vínculo a confirmar · {vinculos} sem setor no quadro
      {caixaMes?.oficial && caixaMes.divergente?" · Plano e títulos diferem":caixaMes?.divergente?" · Caixa com divergência":""}<small>Mubisys · {status} (Brasília)</small></div>{acao("Conferir",()=>setPag(5))}</div>
      <details className="gc-card"><summary>Composição do mês e critério de rateio</summary><Composicao g={mes} brl={brl}/><p className="gc-info">Divisor da empresa no mês · {mes.divisor} pessoas. Os filtros mantêm o valor da parcela individual.</p></details>
    </>}
    {pag===1&&<section className="gc-card">
      <div className="gc-row gc-between"><h3>{grupoInfo} · {tituloMes}</h3>{agrupador}</div>
      <p className="gc-sub">Selecione um grupo para abrir sua composição e as fichas individuais. Participação sobre o pago no recorte.</p>
      <div className="gc-over"><table className="gc-table"><thead><tr>{["Grupo","Quadro","Pagos","Total pago","Média paga","% do pago","13º salário","Honorários e adicionais","Salários","Adiantamentos","Benefícios","Outras verbas","Encargos","Rateio","Realizado","Estimado","Estimativa média"].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{[...grupos,mes].map(g=>{
          const elegiveis=g.linhas.filter(l=>l.quadro);
          const mediaQuadro=!g.quadro||g.pendentesClt||elegiveis.some(l=>l.estimado===null)?null:elegiveis.reduce((v,l)=>v+l.estimado!,0)/g.quadro;
          return <tr key={g===mes?"soma":"g-"+g.nome}><th>{g===mes?"Total":acao(g.nome,()=>abrirGrupo(g))}<small>{g.faltas} sem baixa</small></th>
            <td>{g.quadro}</td><td>{g.pagos}</td><td><strong>{brl(g.pago)}</strong></td><td>{brl(media(g.pago,g.pagos))}</td>
            <td>{olho?"••":pct(g.pago,mes.pago)}</td>
            {(["decimo","adicionais","salarios","adiantamentos","beneficios","outros","encargos","rateio","realizado"] as const).map(k=><td key={k}>{brl(g[k])}</td>)}
            <td>{semBase(g)?"A confirmar":brl(g.estimado)}{g.pendentesClt>0&&<small>Vínculos pendentes</small>}</td><td>{brl(mediaQuadro)}</td>
          </tr>})}</tbody></table></div>
      <p className="gc-info">A média estimada do quadro exige estimativa de todos os integrantes. Quem recebeu fora do quadro entra no pago. Rateio calculado com o divisor original da empresa ({mes.divisor}), sem redistribuição ao filtrar.</p>
    </section>}
    {pag===2&&<section className="gc-card" ref={tabela}><div className="gc-row gc-between"><h3>Pessoas · {visivel.length}</h3>
      <input ref={campoBusca} value={busca} placeholder="Nome ou ID" aria-label="Buscar pessoa na lista" onChange={e=>buscar(e.target.value)}/></div>
      <p className="gc-sub">{autoriza&&!olho?"Abra a foto ou o nome para explorar o histórico individual.":"Abra o nome para ver cada pagamento."} O 13º e os adicionais já fazem parte do pago. O realizado inclui encargos e rateio confirmados.</p>
      <Lista linhas={visivel} brl={brl} abrir={pessoa} painel={autoriza&&!olho?abrirNaLista:undefined}/></section>}
    {pag===3&&<CompararGestao mes={mes} serie={serie.slice(-12)} ocultar={olho} abrirPessoa={pessoa}/>}
    {pag===4&&<>
      <section className="gc-card">
        <div className="gc-row gc-between"><h3>Evolução do pago</h3>
          <div className="gc-row">{[3,6,12].map(n=><button type="button" key={n} className="gc-outline" aria-pressed={min===moverMes(comp,1-n)} onClick={()=>inicio(moverMes(comp,1-n))}>{n} meses</button>)}</div></div>
        <div className="gc-row">
          <Seletor label="Início do histórico" options={unicos([...competencias.filter(m=>m<=comp),min]).map(m=>[m,compLabel(m)])} value={min} onChange={inicio}/>
          <Seletor label="Comparar o mês selecionado com" options={selecionados.map(m=>[m,compLabel(m)])} value={anterior} onChange={referencia}/>
          <div><b>{comparacao}</b><small>{compLabel(comp)} em relação a {compLabel(anterior)}</small></div>
        </div>
        <div className="gc-over"><Serie serie={meses} brl={brl} ocultar={olho} abrir={m=>detalhe({mes:m.comp})}/></div>
        <p className="gc-info">Soma conhecida · {brl(lidos.length?lidos.reduce((v,m)=>v+m.pago!,0):null)} em {lidos.length} de {meses.length} meses. Barras listradas indicam cobertura parcial.</p>
        <details><summary>Comparar composição e conferir os dois meses</summary>
          <div className="gc-cards">{[outro,mes].map(m=><div key={m.comp}><h3>{compLabel(m.comp)} · {brl(m.pago)}</h3><Composicao g={m} brl={brl}/>{acao("Ver pessoas",()=>detalhe({mes:m.comp}))}</div>)}</div>
        </details>
      </section>
      <section className="gc-card"><div className="gc-row gc-between"><h3>Mapa mensal de custos</h3>{agrupador}</div>
        <p className="gc-info">Quanto mais forte o azul, maior o valor pago na mesma escala. Abra uma célula para ver as pessoas. Meses parciais têm asterisco.</p>
        <div className="gc-over"><table className="gc-table"><thead><tr><th>{grupoInfo}</th>{meses.map(m=><th key={m.comp}>{compLabel(m.comp)}{m.parcial?" *":""}</th>)}</tr></thead>
          <tbody>{unicos(meses.flatMap(m=>m[dim].map(g=>g.nome))).map(n=><tr key={n}><th>{n}</th>{meses.map(m=>{
            const g=m[dim].find(x=>x.nome===n);
            return <td key={m.comp} style={{background:!olho&&g?.pago!=null&&g.pago>=0?"rgba(33,121,190,"+(indice(g.pago,limite)*.003)+")":undefined}}>{g?<button type="button" onClick={()=>abrirGrupo(g,m.comp)}>{brl(g.pago)}</button>:"—"}</td>
          })}</tr>)}</tbody></table></div>
      </section>
    </>}
    {pag===5&&<section className="gc-card"><div className="gc-row gc-between"><h3>Qualidade das informações · Empresa</h3>
      {!olho&&acao("Importação e conferência",()=>operacao("sync"))}</div>
      <p className="gc-info">A auditoria cobre a empresa no mês selecionado, independentemente dos filtros de pessoa. Situação conforme a última leitura disponível.</p>
      <div className="gc-over"><table className="gc-table gc-audit"><thead><tr><th>Origem</th><th>Situação</th><th>Conferência</th></tr></thead><tbody>
        <tr><th>Dados do RH</th><td>{leitura==="pronta"?"Leitura concluída":leitura==="erro"?"Falha de leitura":"Consultando"}</td><td>{leitura==="pronta"?"Dados disponíveis na sessão":"Aguarde a sincronização antes de comparar"}</td></tr>
        <tr><th>Rotina Mubisys</th><td>{falha||rodada?.estado==="falha"?"Falha na leitura":leituraDoDia(rodada,esperada)?"Atualizada":rodada?.estado==="concluida"?"Leitura anterior":"A confirmar"}</td><td>{status} · Brasília</td></tr>
        <tr><th>Conciliação</th><td>{rodada?.resumo.revisar??"—"} a revisar</td><td>{rodada?.resumo.vincular??"—"} para vincular · {rodada?.resumo.duplicados??"—"} duplicidades · {rodada?.resumo.divergencias??"—"} divergências. Contagem de ocorrências.</td></tr>
        {motivos.length>0&&<tr><th>Pendências do Mubisys</th><td>Títulos para conferir</td><td>{motivos.join(" · ")}. Uma pessoa pode ter vários títulos.</td></tr>}
        <tr><th>Folha da equipe</th><td>{base.parcial?"Parcial":"Conferida"}</td><td>{base.quadro-base.faltas} de {base.quadro} no quadro com baixa · {base.fora} fora do quadro</td></tr>
        <tr><th>Contrato e reservas</th><td>{pendentes?"A confirmar":"Ver vínculos"}</td><td>{pendentes} com baixa sem vínculo confirmado. Só CLT identificado gera reserva estimada.</td></tr>
        <tr><th>Lotação</th><td>{vinculos?"Incompleta":"Setores informados"}</td><td>{vinculos} no quadro sem setor · {base.linhas.filter(l=>l.quadro&&l.area==="Sem área").length} sem área</td></tr>
        <tr><th>Plano de contas</th><td>{plano==="erp"?"ERP":plano==="contador"?"Contador":"Indisponível"}</td><td>{base.rateio==null?"Rateio não identificado":"Divisor do rateio · "+base.divisor}</td></tr>
        <tr><th>Caixa da empresa</th><td>{consulta.erro?"Falha na consulta":caixaMes?.oficial?(caixaMes.posterior?"Plano e baixas posteriores":caixaMes.divergente?"Plano aplicado · títulos diferentes":"Plano aplicado"):caixaMes?.divergente?"Divergência":caixaMes?.anterior?"Leitura anterior":caixaMes?.usarApi?"API em uso":"Sem confirmação"}</td>
          <td>
            {caixaMes?.oficial && caixaMes.base && <div>Caixa até {formatDate(caixaMes.base.ate)} · {brl(caixaMes.base.pessoal / 100)}</div>}{caixaMes?.api && <div>API até {formatDate(caixaMes.api.ate)} · {brl(caixaMes.api.pessoal / 100)}</div>}
            {caixaMes?.controle && <div>Relatório até {formatDate(caixaMes.controle.ate)} · {brl(caixaMes.controle.pessoal / 100)}</div>}
            {!caixaMes?.base && "Sem base para o mês"}
            {caixaMes?.divergente && caixaMes.controle && caixaMes.noCorte && <small>
              {caixaMes.api?.ate !== caixaMes.controle.ate && <>Mubisys até {formatDate(caixaMes.controle.ate)} · {brl(caixaMes.noCorte.pessoal / 100)} · </>}
              {caixaMes.oficial ? "Plano menos títulos no mesmo corte" : "Diferença no mesmo corte"} {brl((caixaMes.oficial ? -1 : 1) * (caixaMes.noCorte.pessoal - caixaMes.controle.pessoal) / 100)}
              {caixaMes.noCorte.pessoal === caixaMes.controle.pessoal && " · A composição por verba difere."}
            </small>}
          </td></tr>
      </tbody></table></div>
      <p className="gc-info">O caixa segue a data de pagamento. A folha segue o vencimento. A comparação considera as baixas do Mubisys até a data do relatório. As baixas posteriores entram na consulta atualizada.</p>
      <div className="gc-row">{acao("Ver equipe sem baixa",()=>{setF({...semFiltros,situacao:"faltas"});buscar("");setPag(2)})}
        {acao("Ver vínculos a confirmar",()=>{setF({...semFiltros,contrato:"A confirmar",situacao:"pagos"});buscar("");setPag(2)})}
        {!olho&&acao("Abrir caixa e folha",()=>operacao("global"))}</div>
    </section>}
    <p className="gc-note">{baseData==="baixa"?"Pagamentos com data de baixa confirmada. Para lançamentos sem essa data, consulte a competência.":"Folha por competência de vencimento."} Área, setor, cargo e vínculo conforme a ficha atual. Sem histórico de lotação confirmado, os meses anteriores usam o cadastro disponível. {olho?"Valores ocultos somente neste painel.":""}</p>
    {mesDetalhe&&grupoDetalhe&&<Modal aberto largura="max-w-4xl" onFechar={()=>detalhe(undefined)}
      titulo={pessoaDetalhe?nome(pessoaDetalhe.pessoa):foco?.grupo||foco?.titulo||"Equipe"}
      descricao={compLabelLongo(mesDetalhe.comp)+(mesDetalhe.parcial?" · Base parcial":"")}>
      <div className="gc">
      {pessoaDetalhe?<>{foco?.pessoa&&<button type="button" className="gc-link" onClick={()=>detalhe({...foco,pessoa:undefined})}><ArrowLeft size={14}/> Voltar à lista</button>}
        <PessoaDetalhe linha={pessoaDetalhe} fonte={fonte} comp={mesDetalhe.comp} brl={brl} ocultar={olho} abrirFicha={competencias.includes(mesDetalhe.comp)?()=>{escolher(mesDetalhe.comp);abrirFicha(pessoaDetalhe.pessoa.id)}:undefined}/></>:
        <><div className="gc-row"><strong>Pago {brl(grupoDetalhe.pago)}</strong><span>{grupoDetalhe.quadro} no quadro</span><span>{grupoDetalhe.faltas} sem baixa</span><span>{grupoDetalhe.fora} fora do quadro</span></div>
         {foco?.quadro==="faltas"?<p className="gc-info">O RH ainda não identificou uma baixa individual neste período. Pode haver títulos em aberto ou aguardando vínculo no Mubisys.</p>:<Composicao g={grupoDetalhe} brl={brl} rubrica={foco?.rubrica}
           selecionar={rubrica=>detalhe(atual=>atual&&({...atual,rubrica:atual.rubrica===rubrica?undefined:rubrica}))}/>}
         {foco?.grupo&&<details><summary>Histórico do grupo, entradas e saídas</summary>
           <div className="gc-over"><table className="gc-table"><thead><tr><th>Competência</th><th>Quadro</th><th>Admissões</th><th>Saídas</th><th>Pago</th><th>Média paga</th></tr></thead>
             <tbody>{meses.map(s=>{const g=s[foco.dim??dim].find(x=>x.nome===foco.grupo);
               return <tr key={s.comp}><th>{g?acao(compLabel(s.comp),()=>abrirGrupo(g,s.comp)):compLabel(s.comp)}{s.parcial?" *":""}</th><td>{g?.quadro??"—"}</td><td>{g?.linhas.filter(l=>l.pessoa.dataAdmissao?.startsWith(s.comp)).length??"—"}</td><td>{g?.linhas.filter(l=>l.pessoa.dataDesligamento?.startsWith(s.comp)).length??"—"}</td><td>{brl(g?.pago)}</td><td>{g?brl(media(g.pago,g.pagos)):"—"}</td></tr>
             })}</tbody></table></div><p className="gc-info">* Mês parcial. Datas de admissão e desligamento na empresa conforme fichas do grupo atual.</p></details>}
         <Lista linhas={grupoDetalhe.linhas} brl={brl} abrir={pessoa} rubrica={foco?.rubrica}/></>}
      </div>
    </Modal>}
  </div>;
}
