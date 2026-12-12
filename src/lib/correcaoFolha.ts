import type { Pagamento } from "@/data/types";
import { contextoDoUsuario } from "./armazenamentoUsuario";
import { executarEdicaoLocal, preparandoTransacaoLocal } from "./armazemLocal";
import { ehManual } from "./custos";
import { pagoNaFolha } from "./folhaDiariaCobertura";
import { emLote } from "./auditoria";
import type { AchadoAuditoria } from "./auditoriaLancamentos";
import { podeGerir } from "./rbac";
import { obterSessao } from "./session";
import { atualizarPagamentosEmLote, obter } from "./store";
import { conflitosSync } from "./sync";

export type CorrecaoFolha = Pick<AchadoAuditoria, "pagamentoIds" | "conserto">;
type Alteracao = Partial<Pick<Pagamento, "tipo" | "tipoTravado" | "competencia">>;
class RevisarLote extends Error {}

export function avisoCorrecao(erro: unknown): string {
  if (erro instanceof RevisarLote) return erro.message;
  return "O aparelho não confirmou a gravação. O lote foi cancelado por inteiro. Confira o salvamento e as outras abas do RH antes de tentar novamente.";
}

/** A prévia delimita as linhas. Valor, vínculo, data de baixa e cadastro não entram no patch. */
export async function corrigirFolha(anteriores: readonly Pagamento[], propostas: readonly CorrecaoFolha[]) {
  const contexto = contextoDoUsuario();
  const origem = new Map(anteriores.map(p => [p.id, p]));
  const alteracoes = new Map<string, Alteracao>();
  const revisar = () => new RevisarLote("Lote cancelado. Há uma alteração, trava ou conflito nas linhas selecionadas. Confira os lançamentos e abra a prévia novamente.");
  let ano: string | undefined;
  for (const { pagamentoIds, conserto } of propostas) {
    if (!conserto) continue;
    for (const id of pagamentoIds) {
      const original = origem.get(id);
      const patch = alteracoes.get(id) ?? {};
      const { campo, para } = conserto;
      if (!original || !para || (patch[campo] && patch[campo] !== para)) throw revisar();
      ano ??= original.competencia.slice(0, 4);
      if (original.competencia.slice(0, 4) !== ano || ehManual(original) || !pagoNaFolha(original)) throw revisar();
      if (campo === "tipo" && original.tipoTravado) throw revisar();
      patch[campo] = para;
      if (campo === "tipo" && conserto.travar) patch.tipoTravado = true;
      alteracoes.set(id, patch);
    }
  }
  if (!alteracoes.size) throw revisar();

  return executarEdicaoLocal(() => {
    // O modo legado grava chave a chave. Não iniciar um lote sem transação.
    if (!preparandoTransacaoLocal()) throw new RevisarLote("Lote cancelado. O banco local ainda não está disponível. Confira o aviso de salvamento do RH.");
    const sessao = obterSessao();
    if (contexto !== contextoDoUsuario() || !podeGerir(sessao) || sessao?.conferindoAcesso) throw revisar();
    const atuais = new Map(obter("pagamentos").map(p => [p.id, p]));
    if (conflitosSync().some(a => a.colecao === "pagamentos" && alteracoes.has(a.id))) throw revisar();
    for (const id of alteracoes.keys()) {
      if (JSON.stringify(atuais.get(id)) !== JSON.stringify(origem.get(id))) throw revisar();
    }
    const n = alteracoes.size;
    emLote(`Conferência da folha · corrigiu ${n} lançamento(s)`, () => atualizarPagamentosEmLote(alteracoes));
    return n;
  });
}
