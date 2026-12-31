import type { Colaborador, Pagamento } from "@/data/types";
import { competenciaPagto, ehManual, idMubiDe, type DiffPagamentos } from "./custos";
import { idDaPessoa } from "./identidade";
import { dataValida } from "./painelIndividual";
import { ehSocio } from "./societario";
import { casarPelaDescricao, type LinhaMubi } from "./mubiPagamentos";
import { paraRegistrosDoRh } from "./foraRh";
import type { AnoCaixa } from "./totalEmpresa";

type ConfigRevisao = {
  titulosForaRh?: string[];
  vinculosMubiTitulo?: Record<string,string>;
  vinculosMubi?: Record<string,string>;
};
const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"")
  .toUpperCase().trim().replace(/\s+/g," ");
const cent = (v: number) => Math.round(v * 100);
const regras = new Map([
  ["adotar:2.1.5", ["Adiantamento", "Adiantamento"]],
  ["trocar:2.1.4", ["Salário", "Salário"]],
  ["trocar:2.1.14.4", ["Horas Extras", "Horas Extras"]],
  ["baixa:2.1.14.6", ["Bônus", "Bônus"]],
  ["salario:2.1.4", ["Salário", "Salário"]],
  ["alimentacao:2.1.15.2", ["Confraternização", "Alimentação"]],
  ["produtividade:2.1.14.7", ["Incentivo de Viagens", "Incentivo de Produtividade"]],
  ["bonus:2.1.14.6", ["Bônus", "Bônus"]],
]);

// O texto de conferência e a referência do extrato só vivem na prévia.
// Nenhuma decisão vale para uma pessoa inteira ou para a próxima competência.
export function lerDecisoes(texto: string, caixa: AnoCaixa) {
  const refs = new Set<string>(), ids = new Set<string>();
  const baixas = caixa.meses.flatMap(m => m.baixas);
  return texto.trim().split(/\r?\n/).map((s, i) => {
    const [id,pessoa,valor,dia,codigo,ref,op,comp,venc,...nome] = s.trim().split(/\s+/);
    const ajuda = "Confira o formato, a conta e a referência da linha " + (i+1) + ".";
    if (!nome.length || !/^[1-9]\d*$/.test(id) || !/^\d{6}$/.test(pessoa) ||
        !/^\d+[,.]\d{2}$/.test(valor) || !dataValida(dia) || !dataValida(venc) ||
        !/^[a-z][a-z0-9_-]{5,39}$/.test(ref) || refs.has(ref) || ids.has(id)) throw Error(ajuda);
    const troca = /^trocar-([1-9]\d*)@(sem|\d{4}-\d{2}-\d{2})$/.exec(op);
    const anterior = troca?.[1], pagoAntes = troca?.[2];
    const acao = troca ? "trocar" : op;
    const regra = regras.get(acao+":"+codigo);
    if (!regra || (acao === "trocar" && !troca) ||
        (anterior && (anterior === id || ids.has(anterior) || baixas.some(l => l.id===anterior))) ||
        (pagoAntes && pagoAntes!=="sem" && !dataValida(pagoAntes))) throw Error(ajuda);
    const mes = caixa.meses.find(m => m.mes===dia.slice(0,7));
    const linhas = baixas.filter(l => l.id===id), l = linhas[0];
    const centavos = Number(valor.replace(/[,.]/,""));
    if (!mes?.apiAtual || linhas.length!==1 || !l.vencimento || !dataValida(l.vencimento) ||
        l.codigo!==codigo || l.dia!==dia || l.verba==="externo" || centavos!==l.centavos ||
        !Number.isSafeInteger(centavos) || centavos<=0 || (acao!=="baixa" && l.vencimento!==venc) ||
        (comp!==competenciaPagto(venc) && !(acao==="salario" && comp===dia.slice(0,7) && comp===venc.slice(0,7)))) {
      throw Error("Caixa, valor, vencimento ou competência divergente no título "+id+".");
    }
    refs.add(ref);
    ids.add(id);
    if (anterior) ids.add(anterior);
    return {id,pessoa,centavos,dia,codigo,acao,comp,venc,anterior,pagoAntes,nome:normal(nome.join(" ")),
      vencErp:l.vencimento, origem:regra[0],tipo:regra[1]};
  });
}

export type Decisoes = ReturnType<typeof lerDecisoes>;
export const competenciasRevisao = (lista: Decisoes) =>
  [...new Set(lista.flatMap(i=>[i.comp, competenciaPagto(i.vencErp)]))].sort();

export function revisarTitulos(lista: Decisoes, linhas: LinhaMubi[], pessoas: Colaborador[],
  atuais: Pagamento[], cfg: ConfigRevisao): DiffPagamentos {
  const diff: DiffPagamentos = {iguais:[],ausentes:[],novos:[],alterados:[]};
  const usados = new Set<string>();
  const destinos: Pagamento[] = [];
  const fora = new Set(cfg.titulosForaRh ?? []);
  for (const item of lista) {
    const {id,acao,anterior,pagoAntes,centavos,comp,dia,tipo,venc} = item;
    const fichas = pessoas.filter(c => idDaPessoa(c)===item.pessoa), c = fichas[0];
    const erp = linhas.filter(l => String(l.idMubi)===id), l = erp[0];
    const erro = (motivo: string) => Error("Título "+id+". "+motivo+" Nada foi aplicado.");
    if (fichas.length!==1 || ehSocio(c) || c.empresa!=="Impresilk" || normal(c.nome)!==item.nome ||
        !c.dataAdmissao || c.dataAdmissao>dia || c.dataAdmissao.slice(0,7)>comp ||
        (c.dataDesligamento && (comp>c.dataDesligamento.slice(0,7) || dia>c.dataDesligamento)) ||
        [id,anterior].some(k => k && (fora.has(k) || (cfg.vinculosMubiTitulo?.[k] && cfg.vinculosMubiTitulo[k]!==c.id)))) {
      throw erro("Confira o cadastro e o vínculo da pessoa.");
    }
    if (erp.length!==1 || l.status.toUpperCase()!=="PAGO" || l.dataPagamento!==dia ||
        l.dataVencimento!==item.vencErp || cent(l.valor)!==centavos || l.tipo!==item.origem ||
        l.planoContas.split("-")[0].trim()!==item.codigo || l.cpfCnpj?.trim() ||
        (l.nome.trim() && normal(l.nome)!==item.nome) ||
        /FGTS|INSS|DARF|IMPOSTO|CONSIGNADO|GUIA\b|SOCIO|ESTORNO|CANCELAD/.test(normal(l.descricao+" "+l.planoContas)) ||
        (anterior && linhas.some(a => String(a.idMubi)===anterior))) {
      throw erro("A origem, a rubrica ou a baixa no ERP diverge da decisão.");
    }
    const descrita = casarPelaDescricao(l.descricao,pessoas);
    const {registros} = paraRegistrosDoRh([l],pessoas,cfg.vinculosMubi ?? {},{[id]:c.id});
    if (registros.length!==1 || registros[0].colaboradorId!==c.id || registros[0].tipo!==item.origem ||
        (descrita && descrita.id!==c.id)) throw erro("Há outra identificação na origem.");
    const mesmo = (p: Pagamento) => p.colaboradorId===c.id && p.competencia===comp &&
      p.dataPagamento===venc && cent(p.valor)===centavos && p.tipo===tipo;
    const alvo = atuais.filter(p=>idMubiDe(p)===id || p.id==="mubi-"+id);
    const origem = acao==="adotar" ? atuais.filter(p=>!idMubiDe(p) && mesmo(p)) :
      anterior ? atuais.filter(p=>idMubiDe(p)===anterior) : acao==="baixa" ? alvo : [];
    const editar = ["adotar","trocar","baixa"].includes(acao);
    const p = origem[0];
    if (alvo.length!==(acao==="baixa"?1:0) || origem.length!==(editar?1:0) ||
        (p && (!mesmo(p) || usados.has(p.id) || ehManual(p) || p.tipoTravado ||
         (acao==="baixa" && (idMubiDe(p)!==id || p.statusErp!=="PENDENTE")) ||
         (acao!=="baixa" && p.statusErp && p.statusErp!=="PAGO") ||
         (p.pagoEm || "sem")!==(pagoAntes ?? "sem")))) {
      throw erro("Registro já vinculado, alterado ou sem correspondência única.");
    }
    if ([...atuais,...destinos].some(a => a!==p && a.colaboradorId===c.id &&
        Math.abs(cent(a.valor)-centavos)<100 && (a.pagoEm===dia || a.dataPagamento===venc ||
          a.dataPagamento===item.vencErp || (!idMubiDe(a) && a.competencia===comp)))) {
      throw erro("Possível duplicidade na ficha.");
    }
    if (p) {
      usados.add(p.id);
      const novo = {...p, idMubi:id, pagoEm:dia, statusErp:"PAGO"};
      diff.alterados.push({antigo:p,novo});
      destinos.push(novo);
    } else {
      const novo = {...registros[0],competencia:comp,tipo,...(tipo!==item.origem ? {tipoTravado:true} : {})};
      diff.novos.push(novo);
      destinos.push(novo);
    }
  }
  return diff;
}
