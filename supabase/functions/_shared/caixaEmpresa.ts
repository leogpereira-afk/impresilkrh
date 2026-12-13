import { grupoAdicional, movimentosDoTitulo, type Verba } from "./adicionais.ts";
import { empresaDoTitulo, type EscopoEmpresa } from "./empresaMubi.ts";

type Grupo = Verba | "salario" | "adiantamento" | "ferias" | "decimo" | "rescisao" | "seguranca" |
  "fgts" | "inss" | "pessoal" | "externo";
type Registro = Record<string, unknown>;
export type MovimentoPessoal = ReturnType<typeof movimentosDoTitulo<Grupo>>[number];
export type CaixaPagina = { movimentos: MovimentoPessoal[]; empresas: Record<EscopoEmpresa, number> };
export function novaPagina(): CaixaPagina {
  return { movimentos: [], empresas: { propria: 0, outra: 0, ausente: 0, numero: 0, conflito: 0 } };
}

// O grupo contábil é definido pelo prefixo completo. Dentro dele, o tipo
// acompanha o nome, porque a numeração do plano muda ao longo do ano.
export function grupoCaixa(plano: string): Grupo | null {
  const m = /^(\d+(?:\.\d+)*)(?:\s*-\s*(.*))?$/.exec(plano.trim());
  if (!m) return null;
  const codigo = m[1];
  const nome = (m[2] ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  if (!/^2\.1(?:\.|$)/.test(codigo)) {
    if (/^2\.8\.9\.1(?:\.|$)/.test(codigo) && /freela/.test(nome)) return "externo";
    if (/^2\.2\.1\.2(?:\.|$)/.test(codigo) && /limpeza|faxina/.test(nome)) return "externo";
    if (/^2\.7\.5(?:\.|$)/.test(codigo) && /comiss/.test(nome)) return "externo";
    return null;
  }
  if (/^(13|decimo terceiro)/.test(nome)) return "decimo";
  if (/^adiantamento/.test(nome)) return "adiantamento";
  if (/^salarios?\b/.test(nome)) return "salario";
  if (/^ferias/.test(nome)) return "ferias";
  if (/^(fgts|regular\b|emprestimo do trabalhador)/.test(nome) || /^2\.1\.12\./.test(codigo)) return "fgts";
  if (/^inss/.test(nome)) return "inss";
  if (/^rescis/.test(nome)) return "rescisao";
  if (/^(medicina|epi\b|equipamento de protecao|seguranca do trabalho)/.test(nome)) return "seguranca";
  return grupoAdicional(plano) ?? "pessoal";
}

export function coletarCaixa(pagina: CaixaPagina, i: Registro, inicio: string, fim: string, empresa: string, codigo = "") {
  const tipo = grupoCaixa(String(i.plano_contas ?? ""));
  if (!tipo) return;
  const escopo = empresaDoTitulo(i, empresa, codigo);
  pagina.empresas[escopo]++;
  if (escopo !== "propria") return;
  // Somente GET por PAGAMENTO + PAGO. Rejeitar contradição expressa do ERP.
  const situacao = String(i.status ?? "").trim().toUpperCase();
  if (situacao && !/^(PAG[OA]|BAIXAD[OA]|QUITAD[OA]|LIQUIDAD[OA]|COMPENSAD[OA])$/.test(situacao))
    throw new Error("Situação divergente na consulta de baixas");
  pagina.movimentos.push(...movimentosDoTitulo(i, inicio, fim, tipo));
}
