import { contextoDoUsuario } from "./armazenamentoUsuario";
import { executarEdicaoLocal, preparandoTransacaoLocal } from "./armazemLocal";
import { emLote } from "./auditoria";
import { compararFinanceiro, type Proposta } from "./controleFinanceiro";
import type { LinhaMubi } from "./mubiPagamentos";
import { ehMaster, podeGerir } from "./rbac";
import { obterSessao } from "./session";
import { atualizarPagamentosEmLote, criarEm, obter, obterConfig, removerEm } from "./store";
import { conflitosSync } from "./sync";

export type ComparacaoERP = { meses: string[]; linhas: LinhaMubi[]; em: number; contexto: string };
export async function aplicarRevisao(consulta: ComparacaoERP, propostas: Proposta[]) {
  return executarEdicaoLocal(() => {
    const usuario = obterSessao();
    const ids = new Set(propostas.map((i) => i.p.id));
    if (
      !preparandoTransacaoLocal() ||
      !usuario ||
      !podeGerir(usuario) ||
      !ehMaster(usuario) ||
      usuario.conferindoAcesso ||
      contextoDoUsuario() !== consulta.contexto ||
      Date.now() - consulta.em > 900000 ||
      !ids.size ||
      ids.size !== propostas.length ||
      conflitosSync().some((x) => x.colecao === "pagamentos" && ids.has(x.id))
    )
      throw Error("Refaça a conferência.");
    const atuais = compararFinanceiro(obter("pagamentos"), obter("colaboradores"), obterConfig(), consulta);
    const autorizadas = new Map(atuais.map((a) => [a.p.id, a.proposta]));
    if (propostas.some((a) => JSON.stringify(a) !== JSON.stringify(autorizadas.get(a.p.id))))
      throw Error("A prévia mudou.");
    const em = new Date().toISOString();
    const competencias = [...new Set(propostas.map((a) => a.p.competencia))].sort();
    const tocados = propostas.map(({ p, arquivar, destino }) => ({
      id: p.id,
      antes: p,
      depois: arquivar ? null : { ...p, tipo: destino, tipoTravado: true },
    }));
    const ajustes = new Map(
      propostas.filter((a) => !a.arquivar).map((a) => [a.p.id, { tipo: a.destino, tipoTravado: true }]),
    );
    const rotulo =
      "Revisão financeira · " +
      ajustes.size +
      " reclassificado(s) · " +
      (ids.size - ajustes.size) +
      " vínculo(s) de fornecedor arquivado(s)";
    emLote(rotulo, () => {
      criarEm("recuperacoesFolha", {
        id: "desfazer_" + em,
        em,
        competencias,
        tocados,
        rotulo,
        autorRevisao: usuario.colaboradorId,
      });
      if (ajustes.size) atualizarPagamentosEmLote(ajustes);
      for (const a of propostas) if (a.arquivar) removerEm("pagamentos", a.p.id);
    });
    return ids.size;
  });
}
