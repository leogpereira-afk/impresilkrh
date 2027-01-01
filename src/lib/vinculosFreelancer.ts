import type { CaixaMes } from "./adicionaisAno";
import type { MovimentoAdicional } from "../../supabase/functions/_shared/adicionais";

// A saída continua sendo a do caixa. O registro privado só identifica o prestador.
export type VinculoFreelancer = Pick<MovimentoAdicional, "dia" | "centavos" | "codigo" | "vencimento"> & {
  contrato: string;
  historico: boolean;
  valido: boolean;
};

export function verbaFreelancer(codigo: string) {
  return codigo === "2.1.14.2" ? "empreita" : codigo === "2.1.14.1" ? "diaria" : null;
}

export function indiceFreelancers(dados: CaixaMes[]) {
  const vistos = new Map<string, number>();
  const vinculos = new Map<string, VinculoFreelancer>();
  for (const mes of dados) {
    const caixa = mes.dados;
    if (!caixa) continue;
    for (const l of [...caixa.linhas, ...(caixa.outras ?? [])]) vistos.set(l.id, (vistos.get(l.id) ?? 0) + 1);
    for (const [titulo, v] of Object.entries(caixa.freelancers ?? {})) vinculos.set(titulo,v);
  }
  return (mes: CaixaMes | undefined, l: Pick<MovimentoAdicional, "id" | "dia" | "centavos" | "codigo" | "vencimento"> & { verba: string },
    comFolha: boolean) => {
    const v = vinculos.get(l.id);
    if (!v) return undefined;
    const tipo = verbaFreelancer(l.codigo);
    if (!v.valido || !tipo || !v.contrato || comFolha || !mes?.dados?.freelancers?.[l.id] ||
        mes.estado !== "concluida" || vistos.get(l.id) !== 1 || mes.dados.conflitos?.includes(l.id) ||
        l.codigo !== v.codigo || l.dia !== v.dia || l.centavos !== v.centavos || !l.vencimento ||
        l.vencimento !== v.vencimento || (l.verba !== "outra" && l.verba !== tipo)) return null;
    return v;
  };
}
