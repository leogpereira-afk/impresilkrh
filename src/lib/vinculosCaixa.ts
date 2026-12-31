import type { Colaborador, Pagamento } from "@/data/types";
import { idDaPessoa } from "./identidade";
import { competenciaPagto, ehManual, idMubiDe, type DiffPagamentos } from "./custos";
import { dataValida } from "./painelIndividual";
import { ehSocio } from "./societario";
import { casarPelaDescricao, ehOrigemGenerica, type LinhaMubi } from "./mubiPagamentos";
import type { AnoCaixa } from "./totalEmpresa";

// Comprovante individual conferido pela direção. A referência opaca só serve
// para recusar a reutilização da mesma saída no lote. Nunca vira chave por nome.
const tipoIndividual = new Map([
  ["2.1.4", "Salário"], ["2.1.5", "Adiantamento"], ["2.1.8", "Vale Transporte"],
  ["2.1.9", "Rescisão"], ["2.1.14.1", "Diária"], ["2.1.14.2", "Freelancer (Empreita)"],
  ["2.1.14.4", "Horas Extras"], ["2.1.23", "Comissão"],
]);
const normalizar = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"")
  .trim().toUpperCase().replace(/\s+/g," ");
const guia = /fgts|inss|darf|imposto|consignado|guia\b|s[oó]cio|estorno|cancelad/i;

// A lista nunca fornece o pagamento. Ela restringe uma prévia a títulos
// conferidos. Todos os valores e datas vêm do caixa privado da empresa.
export function selecionarBaixas(texto:string, caixa:AnoCaixa, pessoas:Colaborador[], atuais:Pagamento[], fora:string[], porComprovante=false) {
  const referencias = new Set<string>();
  const vistas = new Set<string>();
  const baixas = caixa.meses.flatMap(m=>m.baixas);
  const lista=texto.trim().split(/\r?\n/).map((s,i)=>{
    const partes = s.trim().split(/\s+/);
    const campos=/^(\d+)\s+(\d{6})\s+(\d+)[,.](\d{2})\s+(\d{4}-\d\d-\d\d)$/.exec(partes.slice(0,4).join(" "));
    if(!campos || (porComprovante ? partes.length<8 : partes.length!==4)) throw Error("Confira o formato da linha "+(i+1)+".");
    const [,id,pessoa,reais,fracao,dia]=campos;
    const centavos=Number(reais+fracao);
    const c=pessoas.filter(p=>idDaPessoa(p)===pessoa);
    const m=caixa.meses.find(x=>x.mes===dia.slice(0,7));
    const ls=baixas.filter(l=>l.id===id);
    const l=ls[0];
    const ps=atuais.filter(p=>idMubiDe(p)===id||p.id==="mubi-"+id);
    const p=ps[0];
    if(vistas.has(id)||fora.includes(id)||!m?.apiAtual||!dataValida(dia)||ls.length!==1||
        !l.vencimento||!dataValida(l.vencimento)||l.dia!==dia||!Number.isSafeInteger(centavos)||
        l.centavos!==centavos||centavos<=0||l.verba==="externo"||c.length!==1||ehSocio(c[0])||
        ps.length>1|| (p && (ehManual(p)||p.tipoTravado||p.pagoEm||idMubiDe(p)!==id||
        p.colaboradorId!==c[0].id||p.dataPagamento!==l.vencimento||Math.round(p.valor*100)!==centavos||
        (p.statusErp && p.statusErp!=="PAGO"))))
      throw Error("Título "+id+" indisponível, já pago na ficha ou divergente. Confira a linha "+(i+1)+".");
    vistas.add(id);
    const comp=competenciaPagto(l.vencimento);
    let comprovante: {referencia:string;nome:string} | undefined;
    if (porComprovante) {
      const referencia = partes[5].toLowerCase(), nome = normalizar(partes.slice(6).join(" "));
      const pessoaRh = c[0];
      if (p || !tipoIndividual.has(l.codigo) || partes[4]!==l.codigo ||
          !/^[a-z][a-z0-9_-]{5,39}$/.test(referencia) || referencias.has(referencia) ||
          normalizar(pessoaRh.nome)!==nome || pessoaRh.empresa!=="Impresilk" ||
          !pessoaRh.dataAdmissao || pessoaRh.dataAdmissao>dia || pessoaRh.dataAdmissao.slice(0,7)>comp ||
          (pessoaRh.dataDesligamento && pessoaRh.dataDesligamento.slice(0,7)<comp))
        throw Error("Confira o comprovante, a conta e a ficha do título "+id+".");
      referencias.add(referencia);
      comprovante = {referencia,nome};
    }
    return {id,comp,comprovante,antigo:p as Pagamento|undefined,ficha:c[0].id,dia,centavos,vencimento:l.vencimento,codigo:l.codigo};
  });
  for(const item of lista){
    const {antigo:p,ficha,centavos,vencimento,dia,comp,id}=item;
    const pares=atuais.filter(x=>x!==p && x.colaboradorId===ficha && Math.abs(Math.round(x.valor*100)-centavos)<(item.comprovante ? 100 : 1) &&
      (x.dataPagamento===vencimento||x.pagoEm===dia||(!idMubiDe(x)&&x.competencia===comp)));
    if(!pares.length)continue;
    // Plantões de dias diferentes podem ser pagos juntos. Apenas datas em
    // linhas que já existem, com TODOS os títulos distintos no mesmo lote.
    const dicas=[p,...pares].map(x=>x?.descricao?.trim().match(/^plant[aã]o\s+(\d{1,2})\/([a-zç]+)/i));
    const dias=dicas.map(d=>Number(d?.[1]));
    if(!p || item.codigo!=="2.1.14.1" || dicas.some(d=>!d||d[2]!==dicas[0]?.[2]) ||
        new Set(dias).size!==dias.length || dias.some(d=>d<1||d>31) ||
        [p,...pares].some(x=>x.tipo!=="Diária"||!x.idMubi||!lista.some(o=>o.antigo===x&&o.dia===dia&&
          o.vencimento===vencimento&&o.codigo===item.codigo&&o.ficha===ficha)))
      throw Error("Possível duplicidade para o título "+id+".");
  }
  return lista;
}

// O vínculo vale só na prévia em andamento. Não memorizar o nome para
// outros títulos nem aceitar outra pessoa em uma série já identificada.
export function titulosDaPrevia(lista:ReturnType<typeof selecionarBaixas>,linhas:LinhaMubi[],atuais:Pagamento[],salvos:Record<string,string>,pessoas:Colaborador[]=[]){
  const titulos={...salvos};
  for(const l of linhas){
    const alvo=lista.find(x=>x.id===String(l.idMubi));
    if(!alvo||alvo.antigo)continue;
    if(alvo.comprovante){
      const {id, ficha, codigo, comprovante} = alvo;
      const origem = normalizar(l.nome);
      const descrita = casarPelaDescricao(l.descricao,pessoas);
      const identificada = !origem || ehOrigemGenerica(origem) ||
        ((comprovante.nome+" ").startsWith(origem+" ") &&
          pessoas.filter(p=>(normalizar(p.nome)+" ").startsWith(origem+" ")).length===1);
      if (!identificada || l.cpfCnpj?.trim() || (descrita && descrita.id!==ficha) ||
          (titulos[id] && titulos[id]!==ficha) || linhas.filter(x=>String(x.idMubi)===id).length!==1 ||
          l.status.toUpperCase()!=="PAGO" || l.dataPagamento!==alvo.dia ||
          l.dataVencimento!==alvo.vencimento || Math.round(l.valor*100)!==alvo.centavos ||
          l.planoContas.split("-")[0].trim()!==codigo || l.tipo!==tipoIndividual.get(codigo) ||
          guia.test(l.descricao+" "+l.planoContas) ||
          (codigo==="2.1.9" && !/rescis[aã]o\b/i.test(l.descricao)))
        throw Error("A origem, a rubrica ou a baixa diverge do comprovante do título "+id+".");
      titulos[id]=ficha;
      continue;
    }
    if(alvo.codigo!=="2.1.8")continue;
    const nome=l.descricao.split(/\s+[-–—]\s+/)[0].trim().toUpperCase();
    const historico=atuais.filter(x=>x.tipo==="Vale Transporte" && x.descricao?.split(" · ")[0]?.trim().toUpperCase()===nome);
    if(!/^VALE[ -]TRANSPORTE\s+\S+/.test(nome)||l.tipo!=="Vale Transporte"||!l.ehColaborador ||
      (titulos[alvo.id] && titulos[alvo.id]!==alvo.ficha) || historico.some(x=>x.colaboradorId!==alvo.ficha) ||
      new Set(historico.filter(x=>x.pagoEm&&x.idMubi&&x.statusErp==="PAGO"&&!ehManual(x)).map(x=>x.idMubi)).size<2)
      throw Error("Confira a série de vale-transporte do título "+alvo.id+".");
    titulos[alvo.id]=alvo.ficha;
  }
  return titulos;
}

export function previaVinculos(lista:ReturnType<typeof selecionarBaixas>, novos:Pagamento[]):DiffPagamentos {
  const diff:DiffPagamentos={novos:[],alterados:[],iguais:[],ausentes:[]};
  for(const l of lista){
    const antigo=l.antigo;
    if(antigo){
      diff.alterados.push({antigo,novo:{...antigo,pagoEm:l.dia,statusErp:"PAGO"}});
      continue;
    }
    const match=novos.filter(p=>idMubiDe(p)===l.id);
    const n=match[0];
    if(match.length!==1||n.colaboradorId!==l.ficha||n.pagoEm!==l.dia||n.dataPagamento!==l.vencimento||
        n.statusErp!=="PAGO"||n.competencia!==l.comp||Math.round(n.valor*100)!==l.centavos||
        !(l.comprovante
          ? n.tipo===tipoIndividual.get(l.codigo) && !guia.test(n.descricao??"") &&
            !!n.casadoPor
          : /^2\.1\.(4|5|7|14)(\.|$)/.test(l.codigo) ||
          (l.codigo==="2.1.8"&&n.tipo==="Vale Transporte") ||
          (l.codigo==="2.1.9"&&n.tipo==="Rescisão"&&/^rescis[aã]o de colaborador\b/i.test(n.descricao??"")&&!/fgts|inss/i.test(n.descricao??"")) )||n.casadoPor==="descricao"||
        diff.novos.some(x=>x.colaboradorId===l.ficha&&x.valor===n.valor&&(x.pagoEm===l.dia||x.dataPagamento===l.vencimento)))
      throw Error("Confira o título "+l.id+" na prévia individual. O lote não foi aplicado.");
    diff.novos.push(n);
  }
  return diff;
}
