import type { Colaborador, Pagamento } from "@/data/types";
import { idDaPessoa } from "./identidade";
import { competenciaPagto, ehManual, idMubiDe, type DiffPagamentos } from "./custos";
import { dataValida } from "./painelIndividual";
import { ehSocio } from "./societario";
import type { AnoCaixa } from "./totalEmpresa";

// A lista nunca fornece o pagamento. Ela restringe uma prévia a títulos
// conferidos. Todos os valores e datas vêm do caixa privado da empresa.
export function selecionarBaixas(texto:string, caixa:AnoCaixa, pessoas:Colaborador[], atuais:Pagamento[], fora:string[]) {
  const vistas = new Set<string>();
  const baixas = caixa.meses.flatMap(m=>m.baixas);
  return texto.trim().split(/\r?\n/).map((s,i)=>{
    const campos=/^(\d+)\s+(\d{6})\s+(\d+)[,.](\d{2})\s+(\d{4}-\d\d-\d\d)$/.exec(s.trim());
    if(!campos) throw Error("Confira o formato da linha "+(i+1)+".");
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
    if(atuais.some(x=>x!==p && x.colaboradorId===c[0].id && Math.round(x.valor*100)===centavos &&
        (x.dataPagamento===l.vencimento||x.pagoEm===dia||(!idMubiDe(x)&&x.competencia===comp))))
      throw Error("Possível duplicidade para o título "+id+".");
    return {id,comp,antigo:p as Pagamento|undefined,ficha:c[0].id,dia,centavos,vencimento:l.vencimento,codigo:l.codigo};
  });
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
        !/^2\.1\.(4|5|7|14)(\.|$)/.test(l.codigo)||n.casadoPor==="descricao"||
        diff.novos.some(x=>x.colaboradorId===l.ficha&&x.valor===n.valor&&(x.pagoEm===l.dia||x.dataPagamento===l.vencimento)))
      throw Error("Confira o título "+l.id+" na prévia individual. O lote não foi aplicado.");
    diff.novos.push(n);
  }
  return diff;
}
