import type { Colaborador, Pagamento } from "@/data/types";
import { ehManual, idMubiDe, type DiffPagamentos } from "./custos";
import { TIPOS_ENCARGO } from "./folha";
import { pagoNaFolha } from "./folhaDiariaCobertura";
import { idDaPessoa, soDigitos } from "./identidade";
import {
  casarColaboradorComo,
  norm,
  tipoCompraColetiva,
  conflitoDeIdentidade,
  type LinhaMubi,
} from "./mubiPagamentos";
import { ehSocio } from "./societario";

const cents = (n: number) => Math.round(n * 100);
export function anterior(p: Pagamento, c?: Colaborador) {
  const adm = c?.dataAdmissao?.slice(0, 10);
  return !!adm && [p.dataPagamento, p.pagoEm].some((d) => d && /^\d{4}-\d\d-\d\d/.test(d) && d.slice(0, 10) < adm);
}
export function chaveSemelhante(p: Pagamento) {
  return JSON.stringify([p.colaboradorId, String(p.dataPagamento || "").slice(0, 10), cents(p.valor)]);
}
export function resumoAlertas(
  diff: DiffPagamentos,
  salvos: Pagamento[],
  ficha: (id: string) => Colaborador | undefined,
) {
  const entradas = [...diff.novos, ...diff.alterados.map((x) => ({ ...x.novo, id: x.antigo.id }))];
  const alterados = new Set(diff.alterados.map((x) => x.antigo.id));
  const todos = salvos.filter((p) => !alterados.has(p.id)).concat(entradas);
  const titulos = new Map<string, number>(),
    coincidencias = new Map<string, number>();
  for (const p of todos) {
    const id = idMubiDe(p)?.trim();
    if (id) titulos.set(id, (titulos.get(id) ?? 0) + 1);
    const k = chaveSemelhante(p);
    coincidencias.set(k, (coincidencias.get(k) ?? 0) + 1);
  }
  const ambiguas = diff.alterados.filter(
    ({ antigo, novo }) =>
      !idMubiDe(antigo) &&
      idMubiDe(novo) &&
      salvos.some(
        (p) =>
          p.id !== antigo.id &&
          !idMubiDe(p) &&
          chaveSemelhante(p) === chaveSemelhante(antigo) &&
          p.competencia === antigo.competencia,
      ),
  );
  return {
    repetidos: entradas.filter((p) => (titulos.get(idMubiDe(p)?.trim() || "") ?? 0) > 1),
    ambiguas: ambiguas.map((x) => x.novo),
    semelhantes: entradas.filter((p) => (coincidencias.get(chaveSemelhante(p)) ?? 0) > 1),
    anteriores: entradas.filter((p) => anterior(p, ficha(p.colaboradorId))),
  };
}

export type Regras = {
  vinculosMubi?: Record<string, string>;
  vinculosMubiTitulo?: Record<string, string>;
  titulosForaRh?: string[];
};
export type Proposta = { p: Pagamento; destino: string; arquivar: boolean; conta: string };
export type Pendencia = { p: Pagamento; motivos: string[]; sugestao: string; proposta?: Proposta };
export function natureza(p: Pagamento, c?: Colaborador) {
  if (ehSocio(c) || ["Arrendamento", "Retirada"].includes(p.tipo)) return "Societário";
  if (TIPOS_ENCARGO.includes(p.tipo)) return "Encargos";
  return "Individual";
}

export function compararFinanceiro(
  pagos: Pagamento[],
  pessoas: Colaborador[],
  cfg: Regras,
  consulta?: { meses: string[]; linhas: LinhaMubi[] },
) {
  const porFicha = new Map(pessoas.map((c) => [c.id, c]));
  const porTitulo = new Map<string, LinhaMubi[]>();
  for (const l of consulta?.linhas ?? []) porTitulo.set(l.idMubi, [...(porTitulo.get(l.idMubi) ?? []), l]);
  const titulos = new Map<string, number>(),
    pares = new Map<string, number>();
  for (const p of pagos) {
    const t = idMubiDe(p),
      par = chaveSemelhante(p);
    if (t) titulos.set(t, (titulos.get(t) ?? 0) + 1);
    pares.set(par, (pares.get(par) ?? 0) + 1);
  }
  const resultado: Pendencia[] = [];
  for (const p of pagos) {
    const c = porFicha.get(p.colaboradorId),
      t = idMubiDe(p),
      par = chaveSemelhante(p);
    const motivos: string[] = [];
    let proposta: Proposta | undefined;
    let sugestao = "Conferir o comprovante e a ficha antes de alterar.";
    if (!c || !idDaPessoa(c)) motivos.push("Ficha sem identificação única");
    if (!t) motivos.push("Sem título do ERP");
    if (t && titulos.get(t)! > 1) motivos.push("Título repetido");
    if ((pares.get(par) ?? 0) > 1) {
      motivos.push("Mesmo dia e valor");
      sugestao = "Compare os serviços e as baixas. Dois plantões podem ter o mesmo valor.";
    }
    if (anterior(p, c)) {
      motivos.push("Antes da admissão");
      sugestao = "Verifique o período trabalhado e o recibo. Preserve a admissão documental.";
    }
    if (t && cfg.vinculosMubiTitulo?.[t] && cfg.vinculosMubiTitulo[t] !== p.colaboradorId)
      motivos.push("Vínculo em outra ficha");
    if (t && cfg.titulosForaRh?.includes(t)) motivos.push("Decisão fora do RH");
    if (t && consulta?.meses.includes(p.competencia)) {
      const ls = porTitulo.get(t) ?? [];
      if (ls.length !== 1) motivos.push(ls.length ? "Título repetido na leitura" : "Sem baixa na consulta");
      else if (c) {
        const l = ls[0];
        const problemaDoc = conflitoDeIdentidade(
          l,
          c,
          pessoas,
          cfg.vinculosMubi ?? {},
          cfg.vinculosMubiTitulo ?? {},
        );
        if (problemaDoc) motivos.push(problemaDoc);
        if (
          !pagoNaFolha(p) ||
          !l.dataPagamento ||
          l.dataPagamento !== p.pagoEm ||
          l.dataVencimento !== p.dataPagamento ||
          !/^PAG[OA]$/i.test(l.status)
        )
          motivos.push("Baixa ou vencimento divergente");
        if (cents(l.valor) !== cents(p.valor)) motivos.push("Valor divergente");
        const conta = norm(l.planoContas),
          descricao = norm(l.descricao),
          antigo = norm(p.descricao ?? "");
        const origem = casarColaboradorComo(l.nome, pessoas, {}, l.cpfCnpj)?.c;
        if (origem && origem.id !== c.id) motivos.push("Origem em outra ficha");
        const livre = !motivos.length && !p.tipoTravado && !ehManual(p) && p.valor > 0;
        if (tipoCompraColetiva(l)) {
          motivos.push("Fornecedor na ficha");
          sugestao = "Conferir a compra. Arquivar apenas o vínculo pessoal e manter a despesa no ERP.";
          if (livre && soDigitos(l.cpfCnpj).length === 14 && p.tipo === "Arrendamento" && ehSocio(c))
            proposta = { p, destino: "Arquivar vínculo pessoal", arquivar: true, conta: l.planoContas };
        } else if (!ehSocio(c)) {
          let destino = "";
          if (
            p.tipo === "Salário" &&
            /^ADIANTAMENTO\b/.test(antigo) &&
            /^ADIANTAMENTO\b/.test(descricao) &&
            /^ADIANTAMENTOS? (?:SALARIAL|SALARIAIS)$/.test(conta)
          )
            destino = "Adiantamento";
          if (
            p.tipo === "Outros" &&
            antigo.includes("HONORARIOS ADICIONAIS") &&
            conta.includes("ADICIONAIS E SERVICOS")
          ) {
            const he = /^(HE|HORAS? EXTRAS?)\b/;
            destino = he.test(descricao) && he.test(antigo) ? "Horas Extras" : "Honorários adicionais";
          }
          if (destino) {
            motivos.push("Verba a revisar");
            sugestao = "Conferir a descrição e a conta do ERP para classificar em " + destino + ".";
            if (livre && l.ehColaborador && origem?.id === c.id)
              proposta = { p, destino, arquivar: false, conta: l.planoContas };
          } else if (l.tipo && l.tipo !== p.tipo && !p.tipoTravado && l.tipo !== "Outros")
            motivos.push("Verba diferente da conta");
        }
      }
    }
    if (
      !motivos.length &&
      !p.tipoTravado &&
      (p.tipo === "Outros" || (p.tipo === "Salário" && /^ADIANTAMENTO\b/.test(norm(p.descricao ?? ""))))
    )
      motivos.push("Verba a revisar");
    if (motivos.length) resultado.push({ p, motivos, sugestao, proposta });
  }
  return resultado;
}
