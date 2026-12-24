import type { ClasseCusto, ContaPlano } from "@/data/types";
import { grupoAdicional } from "../../supabase/functions/_shared/adicionais";
import { chaveContaSocio, classeDaConta, contaEhConfidencial, folhasDoMes } from "./custos";
import { tipoDoPlanoErp } from "./tipoDoPlano";

const ALIMENTACAO = "2.1.14";
const refeicoesDaEquipe = new Set(["padaria e lanches da equipe", "refeicoes externas da equipe"]);
const tiposPossivelmenteColetivos = new Set(["Alimentação", "Confraternização", "Treinamentos", "Outros"]);

/**
 * O custo individual já vem da folha. O número do plano sozinho não identifica
 * uma despesa coletiva: 2.1.14 já foi Alimentação e depois virou Adicionais.
 * Somente os dois nomes completos e específicos da equipe permitem recuperar
 * uma classificação de alimentação ausente. Nunca inferir por "outros" ou pelo pai.
 */
function coletiva(p: ContaPlano, classes: Map<string, ClasseCusto>, socios: Record<string, string>): boolean {
  if (contaEhConfidencial(p, socios) || classes.get(p.codigo) === "confidencial") return false;
  const ref = p.equivaleA ?? p.codigo;
  const nome = chaveContaSocio("", p.nome).slice(1);
  if (p.codigo.startsWith("2.1.") && refeicoesDaEquipe.has(nome)) {
    // Respeitar exclusão explícita na linha, na referência e na classe Alimentação.
    if ([p.codigo, ref].some(c => classes.has(c) && classes.get(c) !== "rateio")) return false;
    return classeDaConta({ ...p, equivaleA: ALIMENTACAO }, classes, socios) === "rateio"
      && !contaEhConfidencial({ codigo: ALIMENTACAO, nome: p.nome }, socios);
  }

  if (classeDaConta(p, classes, socios) !== "rateio") return false;
  if (/^(honorarios?\b|adicionais e servicos da equipe\b|penduricalhos\b)/.test(nome)) return false;
  if (grupoAdicional(p.codigo + "-" + p.nome) || grupoAdicional(ref + "-" + p.nome)) return false;
  // Ler apenas o nome: o desempate pelo número antigo repetiria a colisão.
  // Fora de Pessoal, "material de limpeza", por exemplo, não é uma faxina.
  if (p.codigo.startsWith("2.1.") || ref.startsWith("2.1.")) {
    return tiposPossivelmenteColetivos.has(tipoDoPlanoErp("-" + p.nome));
  }
  return true;
}

export function rateioGestao(
  planoContas: ContaPlano[],
  mapaClasse: Map<string, ClasseCusto>,
  mes: string,
  vinculosSocio: Record<string, string> = {},
): Pick<ContaPlano, "codigo" | "nome" | "valor">[] {
  // A planilha fechada substitui o ERP na competência inteira. Cada código
  // representa um agregado do mês, mesmo se houver cópia na sincronização.
  const doMes = planoContas.filter(p => p.competencia === mes);
  const planilha = doMes.filter(p => p.origem !== "erp");
  const unicas = new Map((planilha.length ? planilha : doMes).map(p => [p.codigo, p]));

  // Subtrair TODAS as filhas do pai antes de filtrar, inclusive as restritas.
  // No ERP cada linha já soma só os títulos próprios, inclusive a conta-pai.
  return folhasDoMes([...unicas.values()], mes)
    .filter(p => Number.isFinite(p.valor) && coletiva(p, mapaClasse, vinculosSocio))
    .map(({ codigo, nome, valor }) => ({ codigo, nome, valor }))
    .sort((a, b) => b.valor - a.valor);
}
