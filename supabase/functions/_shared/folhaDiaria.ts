// Única entrada da rotina diária. A conferência interativa continua podendo
// sugerir nomes. A rotina sem operador exige um vínculo verificável.
export type PessoaFolha = {
  id: string; cpf: string; nome: string; ids: string[]; impedida: boolean;
};
type Config = {
  vinculosMubiTitulo?: Record<string, string>;
  vinculosMubi?: Record<string, string>;
  titulosForaRh?: string[];
};
export type TituloDiario = {
  idMubi: string; nome: string; cpfCnpj: string | null; tipo: string;
  dataVencimento: string; dataPagamento: string | null; descricao: string;
  planoContas: string; status: string; valorBaixado: number; valorTitulo: number;
  contaFolha: boolean;
  // Somente a ficha já gravada sob o ID deste mesmo título, nunca a de outro mês.
  fichaDoTitulo?: string;
  conflitoDocumento?: boolean;
  origemIndividual?: boolean;
};
type Contexto = { competencia: string; hoje: string; inicio: string; fim: string };
const digitos = (s: string) => s.replace(/\D/g, "");
const chave = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toUpperCase().replace(/[^A-Z\s]/g, " ").replace(/\s+/g, " ").trim();
const generica = /^(COLABORADOR(ES)?|FUNCIONARIO(S)?|FOLHA( DE PAGAMENTO)?|PESSOAL|DIVERSOS|EMPRESA|SALARIOS?|SEM CREDOR|SEM FORNECEDOR|NAO INFORMADO|N I)$/;
const dataValida = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s)
  && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const dinheiro = (n: number) => n > 0 && Number.isSafeInteger(Math.round(n * 100))
  && Math.abs(n * 100 - Math.round(n * 100)) < 0.000001 && Math.round(n * 100) > 0;

// Sem um ID ou CPF inequívoco, exige uma escolha anterior do RH. Nenhum
// pedaço de nome, conta genérica ou prefixo de CPF autoriza uma gravação.
export function fichasPorTitulo(registros: Record<string, unknown>[], competencia: string) {
  const vinculados = new Map<string,string>();
  for (const p of registros) {
    const titulo = String(p.idMubi ?? "");
    if (!titulo || p.competencia !== competencia) continue;
    const pode = p.id === "mubi-" + titulo && !p.manual && !p.tipoTravado && !p._apagado && !vinculados.has(titulo);
    vinculados.set(titulo, pode ? String(p.colaboradorId ?? "") : "");
  }
  return vinculados;
}

function identificar(l: TituloDiario, pessoas: PessoaFolha[], cfg: Config) {
  const indicios: { id: string; via: string }[] = [];
  const unico = (c: PessoaFolha[], via: string) =>
    indicios.push({ id: c.length === 1 ? c[0].id : "", via });
  const texto = l.nome + " " + l.descricao;
  const cpfs = [...texto.matchAll(/(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)/g)].map(m => digitos(m[0]));
  if (l.cpfCnpj) cpfs.push(digitos(l.cpfCnpj));
  for (const cpf of new Set(cpfs)) {
    if (!/^\d{11}$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return;
    unico(pessoas.filter(p => digitos(p.cpf) === cpf), "cpf");
  }
  for (const m of texto.matchAll(/\b(?:ID|IDENT(?:IDADE)?)\s*[:#.-]?\s*(\d{6})\b|#(\d{6})\b/gi)) {
    unico(pessoas.filter(p => p.ids.includes(m[1] || m[2])), "id");
  }
  // O ERP também pode exibir o ID sem o prefixo. Só o aceitamos como
  // identificação quando a origem individual inteira é o número.
  if (l.origemIndividual && /^\d{6}$/.test(l.nome.trim()))
    unico(pessoas.filter(p => p.ids.includes(l.nome.trim())), "id");
  const titulo = cfg.vinculosMubiTitulo?.[l.idMubi];
  if (titulo) indicios.push({ id: titulo, via: "titulo" });
  const origem = chave(l.nome);
  const vinculo = origem && !generica.test(origem) && cfg.vinculosMubi?.[origem];
  if (vinculo) indicios.push({ id: vinculo, via: "vinculo" });
  if (l.fichaDoTitulo !== undefined) indicios.push({ id: l.fichaDoTitulo, via: "existente" });
  const alvo = indicios[0];
  if (!alvo?.id || indicios.some(i => i.id !== alvo.id)) return;
  const [pessoa, repetida] = pessoas.filter(p => p.id === alvo.id);
  if (!pessoa || repetida || pessoa.impedida || !pessoa.ids.length) return;
  // Uma outra pessoa na mesma descrição ou em um número solto é dúvida.
  const frase = " " + chave(texto) + " ";
  const numeros = [...texto.matchAll(/(?<!\d)\d{6}(?!\d)/g)].map(m => m[0]);
  if (pessoas.some(p => p.id !== alvo.id && (p.ids.some(id => numeros.includes(id))
    || (chave(p.nome).includes(" ") && frase.includes(" " + chave(p.nome) + " "))))) return;
  return alvo;
}

export function avaliarTitulo(l: TituloDiario, pessoas: PessoaFolha[], cfg: Config, ctx: Contexto) {
  const idMubi = l.idMubi;
  const rever = (detalhe: string) => ({ idMubi, motivo: "revisar", detalhe });
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(idMubi)) return rever("identificador");
  if (cfg.titulosForaRh?.includes(idMubi)) return { idMubi, motivo: "excluido" };
  const status = l.status.trim().toUpperCase();
  if (/^(PENDENTE|ABERTO|EM ABERTO|VENCIDO|A PAGAR)$/.test(status) && !l.dataPagamento && !l.valorBaixado)
    return { idMubi, motivo: "aberto" };
  if (!/^(PAG[OA]|QUITAD[OA]|BAIXAD[OA]|LIQUIDAD[OA]|COMPENSAD[OA])$/.test(status)) return rever("estado");
  if (!l.contaFolha || !l.tipo || ["Outros", "Arrendamento", "Retirada"].includes(l.tipo)) return rever("conta");
  if (!dinheiro(l.valorBaixado) || !dinheiro(l.valorTitulo)
    || Math.round(l.valorBaixado * 100) !== Math.round(l.valorTitulo * 100)) return rever("valor");
  if (!dataValida(l.dataVencimento) || l.dataVencimento < ctx.inicio || l.dataVencimento > ctx.fim
    || !l.dataPagamento || !dataValida(l.dataPagamento) || l.dataPagamento > ctx.hoje) return rever("data");
  if (l.conflitoDocumento) return rever("conflito");
  const vinculo = identificar(l, pessoas, cfg);
  if (!vinculo) {
    if (l.cpfCnpj && digitos(l.cpfCnpj).length === 14) return rever("cnpj");
    if (l.fichaDoTitulo !== undefined || l.cpfCnpj || cfg.vinculosMubiTitulo?.[idMubi]
      || /\b(?:ID|IDENT(?:IDADE)?)\s*[:#.-]?\s*\d{6}\b|#\d{6}\b/i.test(l.nome + " " + l.descricao))
      return rever("conflito");
    return rever(!chave(l.nome) || generica.test(chave(l.nome)) ? "generico" : "semVinculo");
  }
  return { idMubi, motivo: "seguro", pagamento: {
    id: "mubi-" + idMubi, idMubi, casadoPor: vinculo.via, colaboradorId: vinculo.id,
    competencia: ctx.competencia, tipo: l.tipo, valor: Math.round(l.valorBaixado * 100) / 100,
    dataPagamento: l.dataVencimento, pagoEm: l.dataPagamento, statusErp: status,
    descricao: [l.descricao, l.planoContas].filter(Boolean).join(" · "),
  } };
}

export function validarPagina(dados: unknown, pagina: number, declarada: unknown, total: number, mais: boolean) {
  if (!Array.isArray(dados) || dados.some(i => !i || typeof i !== "object" || Array.isArray(i))
    || (declarada != null && Number(declarada) !== pagina)
    || !Number.isInteger(total) || pagina < 1 || total < pagina || total > 40
    || (mais && !dados.length) || (pagina >= 40 && mais)) throw new Error("Página de folha incompleta.");
}
