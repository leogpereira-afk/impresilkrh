// ============================================================================
// Pagamentos vindos do ERP Mubisys (contas a pagar) — lado do cliente.
//
// A busca em si é feita por uma Edge Function (o token do ERP não pode ir para
// o navegador). Aqui cuidamos de: casar cada pagamento com o colaborador certo,
// lembrar os vínculos que o RH fez à mão, e montar os registros no formato da
// coleção "pagamentos".
//
// O casamento erra por motivos bobos e conhecidos: o ERP escreve o nome por
// extenso ("BARBARA PATRICIA FERREIRA VASCONCELOS") e o cadastro tem abreviado
// ("Barbara Patrícia F. Vasconcelos"); ou o cadastro tem um erro de digitação
// ("Golçalves" x "Gonçalves"). Por isso existe o vínculo manual, que fica
// guardado e resolve o mesmo nome nos meses seguintes.
// ============================================================================
import { supabase, FN_MUBI_PAGAMENTOS } from "@/lib/supabase";
import { ehCustoDaEmpresa } from "./custoDaEmpresa";
import { competenciaPagto } from "@/lib/custos";
import type { Colaborador, Pagamento } from "@/data/types";
import { tipoDoPlanoErp } from "./tipoDoPlano";
import { tipoSocietario } from "./societario";
import { acharPorIdNoTexto, mapaDeIds } from "./identidade";

export interface LinhaMubi {
  idMubi: string;
  nome: string;
  ehColaborador: boolean;
  cpfCnpj: string | null;
  planoContas: string;
  tipo: string;
  descricao: string;
  valor: number;
  dataVencimento: string;
  dataPagamento: string | null;
  status: string;
  formaPagamento: string;
  centroCusto: string;
}

export interface RespostaMubi {
  competencia: string;
  buscadoEm: string;
  totalTitulosNoMes: number;
  paginas: number;
  truncado: boolean;
  /** Página devolvida (quando o cliente pediu página a página). */
  pagina?: number;
  /** Ainda há página depois desta? */
  temMais?: boolean;
  linhas: LinhaMubi[];
  /**
   * Contas que o filtro de folha RECUSOU mas cujo nome é de pagamento a pessoa
   * (faxina, empreita, comissão…). O filtro é por código, e código muda: sem
   * isto, a conta que o contador move para fora da lista some da folha em
   * silêncio. Agregado por conta — nenhum nome de pessoa. Ausente em versões
   * antigas da função no ar.
   */
  contasForaDaFolha?: ContaForaDaFolha[];
  /**
   * Quantas contas recusadas NÃO couberam na lista acima (teto de 80 por
   * página). Zero é o normal. Quando não é zero, a tela precisa dizer — uma
   * lista que parece completa sem ser é pior que uma lista curta declarada:
   * quem procura a conta que sumiu e não acha conclui que ela não existe.
   */
  contasForaOmitidas?: number;
  /**
   * Títulos que o ERP tem e ainda NÃO foram pagos. Não viram lançamento (a
   * régua é só o que foi pago), mas voltam identificados: a tela precisa dizer
   * que existem, e a prévia precisa saber que eles NÃO sumiram — senão o já
   * gravado cai no balde que oferece remover.
   */
  naoPagas?: LinhaMubi[];
  /**
   * Ids dos títulos que o filtro de folha recusou — só os ids.
   *
   * Serve a uma pergunta que a tela errava: "este lançamento gravado ainda
   * existe no ERP?". Um título cuja conta saiu da lista de folha não vem em
   * `linhas`, e a conciliação o dava como ausente, oferecendo remover um
   * registro que o ERP tem. Ausente em versões antigas da função no ar.
   */
  idsForaDaFolha?: string[];
}

export interface ContaForaDaFolha {
  plano: string;
  quantos: number;
  total: number;
  /**
   * O nome da conta parece pagamento a pessoa.
   *
   * A lista voltava SÓ as suspeitas, e o caso que mais dói é o contrário: o
   * contador renomeia a conta, o nome novo não bate em nada, e ela some das
   * duas listas — do filtro da folha e daqui. Foi assim que a faxina parou em
   * jun/2026 sem nada na tela dizer para onde foi. Agora vem tudo o que moveu
   * dinheiro; este campo é só o destaque.
   */
  pareceGente?: boolean;
}

/** Junta as listas de "ficou de fora" de várias páginas/meses numa só. */
export function juntarForaDaFolha(listas: (ContaForaDaFolha[] | undefined)[]): ContaForaDaFolha[] {
  const m = new Map<string, ContaForaDaFolha>();
  for (const l of listas) {
    for (const c of l ?? []) {
      const x = m.get(c.plano) ?? { plano: c.plano, quantos: 0, total: 0 };
      x.quantos += c.quantos;
      x.total = Math.round((x.total + c.total) * 100) / 100;
      // Basta um mês suspeitar para a conta ficar destacada em todos.
      //
      // Só carimba quando é VERDADE. Escrever `pareceGente: false` numa página
      // que veio de função antiga (sem o campo) inventaria um "já olhei e não
      // parece gente" que ninguém apurou — e a tela leria isso como resposta.
      if (c.pareceGente) x.pareceGente = true;
      m.set(c.plano, x);
    }
  }
  // Quem parece nome de pessoa primeiro: é a conta que pode estar escondendo
  // folha fora da folha. Depois, o maior valor ABSOLUTO — estorno é negativo e
  // um estorno de R$ 8.000 importa tanto quanto um pagamento de R$ 8.000.
  return [...m.values()].sort((a, b) => Number(!!b.pareceGente) - Number(!!a.pareceGente) || Math.abs(b.total) - Math.abs(a.total));
}

export const norm = (s: string) =>
  (s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z\s]/g, " ").replace(/\s+/g, " ").trim();

// Conectivos não ajudam a identificar ninguém e aparecem de forma inconsistente
// ("Jessica Fernanda Souza" no cadastro x "JESSICA FERNANDA DE SOUZA" no ERP).
const CONECTIVOS = new Set(["DE", "DA", "DO", "DAS", "DOS", "E"]);
const tokens = (s: string) => norm(s).split(" ").filter((t) => t && !CONECTIVOS.has(t));

// O Mubisys CORTA o nome em 30 caracteres: "Barbara Patricia Ferreira
// Vasconcelos" chega como "BARBARA PATRICIA FERREIRA VASC". Além disso, o
// cadastro às vezes abrevia ("F." no lugar de "Ferreira"). Por isso dois
// pedaços casam quando um é começo do outro — nos dois sentidos.
/**
 * Origem GENÉRICA do ERP: não é uma pessoa, é uma leva ("COLABORADORES", 44
 * títulos de gente diferente). Vínculo por nome não vale para ela — em
 * 07/09/2026 havia "COLABORADORES → pedro-ramos" gravado: cada título da leva
 * iria para o sócio e sumiria da folha da equipe. A leva casa pela DESCRIÇÃO,
 * título a título.
 */
/* Origens que NÃO são pessoa: leva do ERP ou ausência de credor.
   "SEM CREDOR" entrou em 08/09/2026: é o que o Mubisys escreve no título sem
   favorecido, e havia 23 deles em aberto somando R$ 12.972,80 — entre eles as
   duas faxinas de R$ 375 que o Léo procurava. Um vínculo por NOME aqui mandaria
   os 23 para uma pessoa só. O caminho certo é vincular título a título. */
export const ORIGEM_GENERICA = /^(COLABORADOR(ES)?|FUNCIONARIO(S)?|FOLHA( DE PAGAMENTO)?|PESSOAL|DIVERSOS|EMPRESA|SALARIOS?|SEM CREDOR|SEM FORNECEDOR|NAO INFORMADO|N I)$/;
export const ehOrigemGenerica = (nomeMubi: string): boolean => ORIGEM_GENERICA.test(norm(nomeMubi));

const pedacoCasa = (a: string, b: string) => a === b || a.startsWith(b) || b.startsWith(a);

/** Busca os pagamentos de pessoal de um mês no Mubisys. */
async function buscarPaginaMubi(competencia: string, page: number): Promise<RespostaMubi> {
  if (!supabase || !FN_MUBI_PAGAMENTOS) throw new Error("Nuvem não configurada.");
  const { data: sessao } = await supabase.auth.getSession();
  const token = sessao?.session?.access_token;
  if (!token) throw new Error("Faça login novamente para buscar do Mubisys.");

  let resp: RespostaMubi | undefined;
  // Esta função só lê o ERP. Uma segunda tentativa é limitada à página
  // interrompida, sem repetir meses, gravar ou contornar falhas de acesso.
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const controlador = new AbortController();
    const limite = setTimeout(() => controlador.abort(), 90000);
    try {
      const r = await fetch(FN_MUBI_PAGAMENTOS, {
        method: "POST", signal: controlador.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ competencia, page }),
      });
      if (!r.ok) {
        if (!tentativa && [408, 502, 503, 504].includes(r.status)) continue;
        throw new Error(r.status === 401 || r.status === 403
          ? "Confirme o acesso ao RH para consultar o Mubisys."
          : `O Mubisys não concluiu a página ${page} (${r.status}).`);
      }
      resp = await r.json();
      break;
    } catch (erro) {
      if (controlador.signal.aborted || erro instanceof TypeError || erro instanceof SyntaxError) {
        if (tentativa === 0) continue;
        throw new Error(`Falha na leitura da página ${page} do Mubisys. Tente consultar o mês novamente.`);
      }
      throw erro;
    } finally {
      clearTimeout(limite);
    }
  }
  if (!resp || !Array.isArray(resp.linhas) || (resp.competencia !== undefined && resp.competencia !== competencia)
    || (resp.pagina !== undefined && resp.pagina !== page)
    || (resp.temMais !== undefined && typeof resp.temMais !== "boolean")
    || (resp.paginas !== undefined && (!Number.isInteger(resp.paginas) || resp.paginas < 0))
    || (!resp.temMais && resp.paginas > page && !resp.truncado && resp.pagina !== undefined)) {
    throw new Error(`Resposta incompleta ou de outro período na página ${page}. Consulte o mês novamente.`);
  }
  const cruas = resp.linhas.map(l => {
    if (!l || !String(l.idMubi ?? "").trim()) throw new Error(`Título sem identificação na página ${page}.`);
    // A exceção para planilhas antigas sem status não vale para uma nova consulta.
    const status = String(l.status ?? "").trim();
    const dia = String(l.dataPagamento ?? "");
    const dataValida = /^\d{4}-\d{2}-\d{2}$/.test(dia) && Number.isFinite(Date.parse(dia))
      && new Date(dia).toISOString().slice(0, 10) === dia;
    if (!status || (tituloPago(status) && (!/^(PAG[OA]|QUITAD[OA]|BAIXAD[OA]|LIQUIDAD[OA]|COMPENSAD[OA])$/i.test(status)
      || !dataValida || !Number.isFinite(l.valor) || l.valor <= 0)))
      return { ...l, status: "SEM CONFIRMAÇÃO" };
    return l;
  });
  return { ...resp, linhas: normalizarLinhas(cruas), naoPagas: separarNaoPagos(cruas) };
}

/**
 * O TIPO é decidido aqui, no cliente, pelo NOME da conta do contador — ver
 * lib/tipoDoPlano. A Edge Function ainda manda um `tipo`, mas ele só vale
 * quando nem o nome nem o código da conta dizem nada. Toda linha do ERP passa
 * por `buscarPaginaMubi`, então este é o único lugar que precisa disso.
 */
/** Título que o ERP cancelou ou estornou: não é dinheiro, não entra. */
export const tituloCancelado = (status: unknown): boolean => /CANCEL|ESTORN/i.test(String(status ?? ""));

/**
 * Título que ainda não foi pago (em aberto, pendente, vencido). Ausente =
 * legado gravado antes de o estado existir: conta como pago, como sempre contou.
 */
export const tituloEmAberto = (status: unknown): boolean => /ABERT|PENDENT|VENCID|A ?PAGAR/i.test(String(status ?? ""));

/**
 * PAGO É PAGO; O RESTO NÃO ENTRA (08/09/2026).
 *
 * Ordem do Léo: "os lançamentos dos funcionários só incluir o que já foi pago;
 * o que não foi, não entrar".
 *
 * A régua é o STATUS, nunca a data. Nos títulos pendentes o ERP preenche
 * `data_pagamento` com a data PREVISTA — conferido no banco: pendentes de
 * setembro com data 30/09, 06/10 e 10/10, com hoje em 08/09. Quem olhasse a
 * data marcaria como pago o que ainda não saiu do caixa.
 *
 * O ÔNUS INVERTEU. Antes a régua listava o que é "em aberto" e tratava todo o
 * resto como pago; com a ordem nova, status que ninguém conhece não pode contar
 * como pago. Então: sem status = legado da planilha (conta, como sempre
 * contou); com status = só conta se ele DIZ que foi pago.
 */
const PAGO = /PAG|QUITAD|BAIXAD|LIQUIDAD|COMPENSAD/i;
export const tituloPago = (status: unknown): boolean => {
  const original = String(status ?? "").trim();
  if (!original) return true; // legado: nasceu sem status e sempre contou
  const t = norm(original);
  // Negação, baixa parcial e cancelamento prevalecem sobre a palavra "pago".
  return PAGO.test(t) && !tituloEmAberto(t) && !tituloCancelado(t) && !/\bNAO\b|PARCIAL/.test(t);
};

/** Os que a régua do pago reteve — para contar, dizer e proteger o já gravado. */
export const separarNaoPagos = (linhas: LinhaMubi[]): LinhaMubi[] =>
  linhas.filter((l) => !tituloCancelado(l.status) && !tituloPago(l.status));

export const normalizarLinhas = (linhas: LinhaMubi[]): LinhaMubi[] =>
  linhas
    // Cancelado/estornado nunca vira pagamento: a busca pede status TODOS e o
    // título cancelado entrava com valor cheio e era somado como pago (auditoria
    // de 07/09/2026). Quem já estava gravado e foi cancelado depois volta como
    // "não voltou" na prévia — e o RH decide.
    .filter((l) => !tituloCancelado(l.status))
    // Não pago não vira lançamento. Quem ficou de fora volta em
    // `separarNaoPagos` para a tela dizer — e para a prévia NÃO oferecer
    // remover o que já estava gravado.
    .filter((l) => tituloPago(l.status))
    // A reserva vale só quando o ERP NÃO mandou conta. Se mandou e nós não
    // reconhecemos, o certo é "Outros" — visível: aceitar o palpite da função
    // (que resolve 2.1.11.x pelo prefixo antigo) repetiria calado o erro de julho.
    .map((l) => ({ ...l, tipo: tipoDoPlanoErp(l.planoContas, l.planoContas ? "Outros" : (l.tipo || "Outros")) }));

/**
 * Uma competência inteira, percorrendo TODAS as páginas até o fim.
 *
 * O ERP devolve 500 títulos por página. A versão anterior parava na 4ª (2.000
 * títulos) e o que passasse disso ficava para trás sem ninguém saber — em mês
 * de 13º ou de rescisão, é justamente quando o volume estoura. Agora o laço vai
 * até o servidor dizer que acabou.
 *
 * O teto de segurança existe só para não girar para sempre se o ERP mentir na
 * paginação (last_page errado): 40 páginas = 20 mil títulos num mês, muito além
 * de qualquer realidade da empresa.
 */
export async function buscarCompetenciaCompleta(
  competencia: string,
  aoProgredir?: (pagina: number, totalPaginas: number) => void,
  cancelado?: () => boolean,
): Promise<{ linhas: LinhaMubi[]; paginas: number; incompleta: boolean; contasForaDaFolha: ContaForaDaFolha[]; contasForaOmitidas: number; idsForaDaFolha: string[]; naoPagas: LinhaMubi[]; totalTitulosNoMes: number }> {
  const TETO_PAGINAS = 40;
  const linhas: LinhaMubi[] = [];
  const fora: (ContaForaDaFolha[] | undefined)[] = [];
  const naoPagas: LinhaMubi[] = [];
  let foraOmitidas = 0;
  const idsFora = new Set<string>();
  let pagina = 1;
  let totalPaginas = 1;
  let totalTitulosNoMes = 0;
  let incompleta = false;
  const titulos = new Set<string>();

  for (;;) {
    if (cancelado?.()) { incompleta = true; break; }
    const r = await buscarPaginaMubi(competencia, pagina);
    for (const l of [...r.linhas, ...(r.naoPagas ?? [])]) {
      const id = String(l.idMubi);
      if (titulos.has(id)) throw new Error("O ERP repetiu um título na mesma competência. Refaça a consulta.");
      titulos.add(id);
    }
    totalTitulosNoMes += Number(r.totalTitulosNoMes) || 0;
    linhas.push(...r.linhas);
    if (r.truncado) incompleta = true;
    fora.push(r.contasForaDaFolha);
    naoPagas.push(...(r.naoPagas ?? []));
    foraOmitidas += Number(r.contasForaOmitidas) || 0;
    for (const id of r.idsForaDaFolha ?? []) idsFora.add(String(id));
    totalPaginas = r.paginas || 1;
    aoProgredir?.(pagina, totalPaginas);
    // `temMais` só existe na função nova. Numa função antiga (sem redeploy) ele
    // vem undefined e a busca se comporta como antes — uma chamada só.
    if (!r.temMais) break;
    pagina++;
    if (pagina > TETO_PAGINAS) { incompleta = true; break; }
  }
  return { linhas, paginas: totalPaginas, incompleta, totalTitulosNoMes, contasForaDaFolha: juntarForaDaFolha(fora), contasForaOmitidas: foraOmitidas, idsForaDaFolha: [...idsFora], naoPagas };
}

/** Consulta um mês usando a mesma paginação da varredura histórica. */
export async function buscarPagamentosMubi(
  competencia: string,
  aoProgredir?: (pagina: number, totalPaginas: number) => void,
): Promise<RespostaMubi> {
  const { incompleta, ...resultado } = await buscarCompetenciaCompleta(competencia, aoProgredir);
  if (incompleta) throw new Error("O Mubisys não entregou todas as páginas do mês. Refaça a consulta.");
  return { ...resultado, competencia, truncado: false, buscadoEm: new Date().toISOString() };
}

/**
 * Varre VÁRIAS competências do ERP, da mais recente para a mais antiga.
 *
 * Por que mês a mês e não tudo de uma vez: cada consulta ao Mubisys leva 25-40
 * segundos, e a janela de uma competência vai do dia 16 ao 15 do mês seguinte —
 * um intervalo largo devolveria títulos misturados, sem como dizer de que
 * competência é cada um. Então o laço é aqui, no navegador, e não dentro da
 * Edge Function, que tem tempo limitado e morreria no meio de uma varredura
 * longa deixando metade do histórico para trás.
 *
 * Sequencial de propósito: disparar 12 consultas ao mesmo tempo derruba o ERP
 * (e ele responde 25-40s por consulta, então o paralelo não ajudaria tanto
 * quanto atrapalha).
 *
 * `aoProgredir` recebe o andamento para a tela poder mostrar onde está — uma
 * varredura de 12 meses passa de 5 minutos e sem retorno visual parece travada.
 * `cancelado` é consultado a cada volta: o RH precisa poder desistir.
 */
export async function buscarHistoricoMubi(
  competencias: string[],
  aoProgredir?: (feitos: number, total: number, competencia: string) => void,
  cancelado?: () => boolean,
): Promise<{ linhas: LinhaMubi[]; buscadoEm: string; truncado: boolean; falhas: { competencia: string; erro: string }[]; competenciasLidas: string[]; contasForaDaFolha: ContaForaDaFolha[]; contasForaOmitidas: number; idsForaDaFolha: string[]; naoPagas: LinhaMubi[] }> {
  const linhas: LinhaMubi[] = [];
  const fora: (ContaForaDaFolha[] | undefined)[] = [];
  const naoPagas: LinhaMubi[] = [];
  let foraOmitidas = 0;
  const idsFora = new Set<string>();
  const falhas: { competencia: string; erro: string }[] = [];
  const competenciasLidas: string[] = [];
  let truncado = false;

  for (let i = 0; i < competencias.length; i++) {
    if (cancelado?.()) { truncado = true; break; }
    const comp = competencias[i];
    aoProgredir?.(i, competencias.length, comp);
    try {
      // Todas as páginas do mês — não só as 4 primeiras.
      const r = await buscarCompetenciaCompleta(
        comp,
        (pag, tot) => aoProgredir?.(i, competencias.length, tot > 1 ? `${comp} (página ${pag}/${tot})` : comp),
        cancelado,
      );
      // Um mês que falha NÃO derruba a varredura inteira: o ERP cai, dá tempo
      // limite ou vem 500 num mês qualquer, e perder os outros 11 por causa
      // dele seria pior. As falhas voltam listadas para o RH tentar de novo.
      if (r.incompleta) throw new Error("Consulta interrompida antes da última página.");
      linhas.push(...r.linhas);
      fora.push(r.contasForaDaFolha);
      naoPagas.push(...(r.naoPagas ?? []));
      foraOmitidas += Number(r.contasForaOmitidas) || 0;
      for (const id of r.idsForaDaFolha) idsFora.add(id);
      competenciasLidas.push(comp);
    } catch (e) {
      truncado = true;
      falhas.push({ competencia: comp, erro: e instanceof Error ? e.message : "falha" });
    }
  }
  aoProgredir?.(competencias.length, competencias.length, "");

  // O mesmo título pode voltar em duas competências vizinhas (a janela 16→15 faz
  // um vencimento de virada aparecer nas duas buscas). Fica só uma cópia — senão
  // a prévia mostraria o dobro de linhas antes mesmo de gravar.
  const vistos = new Map<string, LinhaMubi>();
  for (const l of [...linhas, ...naoPagas]) {
    const k = String(l.idMubi);
    const anterior = vistos.get(k);
    if (anterior && JSON.stringify(anterior) !== JSON.stringify(l))
      throw new Error("Um mesmo título voltou diferente entre os meses. Consulte novamente antes de aplicar.");
    vistos.set(k, l);
  }
  const unicas = [...vistos.values()];
  return { linhas: unicas.filter(l => tituloPago(l.status)), buscadoEm: new Date().toISOString(), truncado, falhas,
    competenciasLidas, contasForaDaFolha: juntarForaDaFolha(fora), contasForaOmitidas: foraOmitidas,
    idsForaDaFolha: [...idsFora], naoPagas: separarNaoPagos(unicas) };
}

/** Lista de competências (AAAA-MM) de `meses` atrás até a atual, da mais nova para a mais antiga. */
export function competenciasParaTras(meses: number, hoje = new Date()): string[] {
  const out: string[] = [];
  for (let i = 0; i < meses; i++) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

/**
 * Acha o colaborador de um nome vindo do ERP.
 * Ordem: vínculo salvo pelo RH → nome igual → todos os pedaços do nome do
 * cadastro cabem no nome do ERP (resolve o abreviado "F." x "Ferreira").
 */
const soDigitos = (v?: string | null) => String(v ?? "").replace(/\D/g, "");

export function casarColaborador(
  nomeMubi: string,
  colaboradores: Colaborador[],
  vinculos: Record<string, string>,
  cpfMubi?: string | null,
): Colaborador | null {
  return casarColaboradorComo(nomeMubi, colaboradores, vinculos, cpfMubi)?.c ?? null;
}

export type ComoCasou = NonNullable<Pagamento["casadoPor"]>;

/** Casa e DIZ como casou — a chave forte (CPF) é a única que não é palpite. */
export function casarColaboradorComo(
  nomeMubi: string,
  colaboradores: Colaborador[],
  vinculos: Record<string, string>,
  cpfMubi?: string | null,
): { c: Colaborador; como: ComoCasou } | null {
  // 1) CPF — a chave forte, e a que estava sobrando.
  //
  // O ERP manda o documento em cada título e nós casávamos só por NOME. Nos
  // pagamentos recorrentes isso funcionava (o nome do colaborador fixo é
  // escrito igual todo mês), mas quebrava justamente onde o nome varia: das 10
  // linhas de Limpeza/Faxina, NENHUMA casava; das 28 de Freelancer, só 1.
  // Eram os pagamentos que somem do extrato da pessoa sem ninguém perceber.
  //
  // 14 dígitos é CNPJ (fornecedor, não é gente) e fica de fora.
  const doc = soDigitos(cpfMubi);
  if (doc.length === 11) {
    const porCpf = colaboradores.filter((c) => soDigitos(c.cpf) === doc);
    if (porCpf.length === 1) return { c: porCpf[0], como: "cpf" };
  }

  const alvo = norm(nomeMubi);
  if (!alvo) return null;
  if (ehOrigemGenerica(alvo)) return null; // leva: casa pela descrição, nunca por vínculo

  const salvo = vinculos[alvo];
  if (salvo) {
    const c = colaboradores.find((x) => x.id === salvo);
    if (c) return { c, como: "vinculo" };
  }

  const exatos = colaboradores.filter(c => norm(c.nome) === alvo);
  if (exatos.length > 1) return null;
  if (exatos.length) return { c: exatos[0], como: "nome" };

  // Compara pedaço a pedaço, na ordem: o nome do ERP precisa ser o começo do
  // nome do cadastro (ele vem cortado em 30 caracteres). Exige pelo menos dois
  // pedaços para nunca casar alguém só pelo primeiro nome.
  const alvoToks = tokens(nomeMubi);
  if (alvoToks.length < 2) return null;

  const candidatos = colaboradores.filter((c) => {
    const toks = tokens(c.nome);
    if (toks.length < 2 || alvoToks.length > toks.length) return false;
    return alvoToks.every((t, i) => pedacoCasa(t, toks[i]));
  });
  // Só aceita quando não há dúvida: dois candidatos = decisão do RH.
  return candidatos.length === 1 ? { c: candidatos[0], como: "nome" } : null;
}

/**
 * Competência de um pagamento — a MESMA regra da planilha: vencimento até o dia
 * 15 conta para o mês anterior (`competenciaPagto`, em custos.ts).
 *
 * Antes aqui era `slice(0, 7)` (o mês do vencimento cru). Como 63% da folha
 * vence até o dia 15, o ERP jogava esses lançamentos um mês à frente do que já
 * estava gravado, e a conciliação os via como NOVOS: o mesmo dinheiro contado
 * em dois meses. A regra mora em UM lugar só; não copiar para cá.
 */
export const competenciaDe = (l: LinhaMubi) => {
  const venc = (l.dataVencimento || "").slice(0, 10);
  // Título sem vencimento não tem competência (competenciaPagto quebraria no split).
  return /^\d{4}-\d{2}-\d{2}$/.test(venc) ? competenciaPagto(venc) : "";
};

/**
 * Monta o registro da coleção "pagamentos" a partir da linha do ERP.
 *
 * `colaborador` é opcional só por compatibilidade: quando ele vem e é SÓCIO, o
 * tipo deixa de sair da conta do ERP (o contador lança honorário de sócio em
 * conta de folha) e passa a ser o societário — ver lib/societario.
 */
export function montarPagamento(
  l: LinhaMubi,
  colaboradorId: string,
  colaborador?: Colaborador | null,
  casadoPor?: Pagamento["casadoPor"],
): Pagamento {
  const societario = tipoSocietario(l.planoContas, colaborador ?? null);
  return {
    ...(casadoPor ? { casadoPor } : {}),
    // O id é só a chave do registro; a IDENTIDADE do título é o campo idMubi
    // abaixo — é ele que faz a reimportação atualizar em vez de duplicar, e é
    // ele que os lançamentos vindos de planilha adotam no primeiro encontro.
    id: `mubi-${l.idMubi}`,
    idMubi: String(l.idMubi),
    colaboradorId,
    competencia: competenciaDe(l),
    tipo: societario ?? l.tipo,
    valor: l.valor,
    dataPagamento: l.dataVencimento,
    descricao: [l.descricao, l.planoContas].filter(Boolean).join(" · ") || undefined,
    // O estado do título e a data real de pagamento (07/09/2026). Antes iam
    // fora: a busca pede status TODOS, e título em aberto entrava como pago.
    ...(l.status ? { statusErp: String(l.status).toUpperCase() } : {}),
    ...(l.dataPagamento ? { pagoEm: l.dataPagamento } : {}),
  };
}

/**
 * Casa uma linha pela DESCRIÇÃO do título.
 *
 * Por que existe (01/08/2026): o ERP lança levas inteiras com a ORIGEM
 * genérica — "Colaboradores", 44 títulos, R$ 70 mil — e o nome da pessoa vai
 * no texto da descrição. O casamento por origem não tem como resolver isso, e
 * o grupo aparecia na tela como um bloco opaco só com o total: impossível de
 * vincular, e perigoso (vincular o grupo a alguém mandaria títulos de gente
 * diferente para uma pessoa só).
 *
 * A régua: TODOS os pedaços do nome do colaborador (2+) precisam aparecer na
 * descrição, NA ORDEM (subsequência), aceitando truncamento/abreviação
 * (pedacoCasa). E só casa com UM candidato — descrição que menciona duas
 * pessoas não é de ninguém.
 */
export function casarPelaDescricao(descricao: string, colaboradores: Colaborador[]): Colaborador | null {
  const descToks = tokens(descricao);
  if (descToks.length < 2) return null;
  const candidatos = colaboradores.filter((c) => {
    const toks = tokens(c.nome);
    if (toks.length < 2) return false;
    // subsequência: cada pedaço do nome aparece na descrição, na ordem
    let i = 0;
    for (const t of descToks) {
      if (i < toks.length && pedacoCasa(t, toks[i])) i++;
    }
    return i === toks.length;
  });
  return candidatos.length === 1 ? candidatos[0] : null;
}

/**
 * Converte a resposta do ERP no MESMO formato que a importação por planilha
 * devolve, para reaproveitar a conciliação que já existe (prévia com o que é
 * novo, o que mudou e o que sumiu).
 *
 * Ordem de decisão por título:
 *  1. origem (CPF → vínculo salvo → nome), como sempre;
 *  2. vínculo manual POR TÍTULO (vinculosTitulo[idMubi]) — o RH apontou;
 *  3. DESCRIÇÃO (casarPelaDescricao) — para as levas de origem genérica;
 *  4. CNPJ (14 dígitos) → despesa coletiva: SUPER TRIGO não é colaborador;
 *  5. origem FGTS/INSS sem CPF → guia paga ao governo, coletiva (rateio);
 *  6. sobrou → "não encontrado", agora COM os títulos linha a linha.
 */
export function tipoCompraColetiva(l:LinhaMubi) {
  return !l.ehColaborador && soDigitos(l.cpfCnpj).length===14 &&
    /\b(EPI|EPIS|EQUIPAMENTOS? DE PROTECAO INDIVIDUAL)\b/.test(norm(l.planoContas));
}

/** A chave gravada prevalece sobre apelidos. Um documento incompatível nunca vira palpite por nome. */
export function conflitoDeIdentidade(l:LinhaMubi, c:Colaborador, pessoas:Colaborador[], vinculos:Record<string,string>, titulos:Record<string,string>) {
  const doc=soDigitos(l.cpfCnpj);
  if (doc && doc.length!==14) {
    const donos=pessoas.filter(x=>soDigitos(x.cpf)===doc);
    if(doc.length!==11 || donos.length>1 || (donos.length ? donos[0].id!==c.id : !!soDigitos(c.cpf))) return "Documento divergente";
  }
  const nome=norm(l.nome);
  if (l.ehColaborador && !doc && !acharPorIdNoTexto(l.nome+" "+(l.descricao||""),mapaDeIds(pessoas)) &&
      !ehOrigemGenerica(nome) && nome && nome!==norm(c.nome) &&
      pessoas.some(x=>x.id!==c.id && norm(x.nome)===nome)) return "Nome de outra ficha";
  const salvos=[titulos[l.idMubi], !ehOrigemGenerica(nome) && vinculos[nome]];
  if (salvos.some(id=>id && id!==c.id)) return "Vínculo em outra ficha";
  const texto=l.nome+" "+(l.descricao||"");
  const indicios=[...texto.matchAll(/\b(?:ID|IDENT(?:IDADE)?)\s*[:#.-]?\s*(\d{6})\b|#(\d{6})\b/gi)];
  if(indicios.length) {
    const mapa=mapaDeIds(pessoas);
    if(indicios.some(m=>mapa.get(m[1]||m[2])?.id!==c.id)) return "Código de pessoa divergente";
  }
  const cpfs=[...texto.matchAll(/(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)/g)];
  if(cpfs.some(m=>soDigitos(m[0])!==soDigitos(c.cpf)))return "Documento divergente";
  return "";
}

export function paraRegistros(
  linhas: LinhaMubi[],
  colaboradores: Colaborador[],
  vinculos: Record<string, string>,
  vinculosTitulo: Record<string, string> = {},
): { impedidos:{titulo:string;motivo:string}[]; registros: Pagamento[]; naoCasados: NaoCasado[]; coletivas: LinhaMubi[]; cpfsAprendidos: { colaboradorId: string; cpf: string }[] } {
  const impedidos: {titulo:string; motivo:string}[]=[];
  const registros: Pagamento[] = [];
  const porNome = new Map<string, NaoCasado>();
  const coletivas: LinhaMubi[] = [];
  const cpfs = new Map<string, string>();
  const porId = new Map(colaboradores.map((c) => [c.id, c]));
  const ids = mapaDeIds(colaboradores);

  for (const l of linhas) {
    /* ORIGEM VAZIA NÃO PODE SAIR ANTES DE ALGUÉM LER A DESCRIÇÃO (08/09/2026).
     *
     * Esta linha era `if (!l.nome.trim()) { coletivas.push(l); continue; }` e
     * era a PRIMEIRA do laço — antes do casamento por ID no texto e antes de
     * `casarPelaDescricao`, que existe exatamente para achar a pessoa quando a
     * origem não diz nada. Título sem fornecedor no ERP ia direto para
     * "Despesas de pessoal sem nome", que não tem seletor de vínculo: não
     * casava sozinho e não dava para consertar na mão.
     *
     * Achado na auditoria adversarial do caminho ERP → ficha (07/09/2026), no
     * caso do curso da Marcella: o Léo corrigiu no ERP pondo o nome na
     * descrição, e a correção dele não teria efeito nenhum por causa daqui.
     *
     * O que MUDA é só isto: a descrição passa a ser consultada. Quem não casar
     * volta para `coletivas` no fim, como sempre foi — a fila de "vincular a…"
     * é do RH, não um depósito de tudo que o ERP manda sem fornecedor.
     */
    const semOrigem = !l.nome.trim();
    const doc = String(l.cpfCnpj ?? "").replace(/\D/g, "");

    // A ordem é a força da chave: CPF do título → ID escrito no título (origem
    // ou descrição) → vínculo/nome da origem → vínculo por título → nome na
    // descrição. Só as duas primeiras não são palpite (regra do Leonardo).
    // O CPF identifica mesmo quando o ERP não informa a origem.
    const porChave = casarColaboradorComo(l.nome, colaboradores, vinculos, l.cpfCnpj);
    const porIdTexto = porChave?.como === "cpf" ? null : acharPorIdNoTexto(`${l.nome} ${l.descricao ?? ""}`, ids);
    const casado =
      (porChave?.como === "cpf" ? porChave : null) ??
      (porIdTexto ? { c: porIdTexto, como: "id" as const } : null) ??
      porChave ??
      (vinculosTitulo[l.idMubi] && porId.get(vinculosTitulo[l.idMubi]) ? { c: porId.get(vinculosTitulo[l.idMubi])!, como: "titulo" as const } : null) ??
      (() => { const d = casarPelaDescricao(l.descricao, colaboradores); return d ? { c: d, como: "descricao" as const } : null; })();
    const c = casado?.c ?? null;

    const motivo = tipoCompraColetiva(l) ? "Compra de fornecedor" :
      c ? conflitoDeIdentidade(l,c,colaboradores,vinculos,vinculosTitulo) : "";
    if (motivo) { impedidos.push({titulo:String(l.idMubi), motivo}); continue; }
    if (!c) {
      // Sem origem e sem ninguém na descrição: coletiva, como sempre foi.
      if (semOrigem) { coletivas.push(l); continue; }
      // CNPJ é fornecedor (padaria da alimentação, plano de saúde da empresa):
      // não é de ninguém — vai para as coletivas e segue no rateio, em vez de
      // ficar na lista pedindo um vínculo que seria errado.
      if (doc.length === 14) { coletivas.push(l); continue; }
      // Documento de recolhimento (guia de FGTS, DARF, GPS): é imposto da
      // empresa, não pagamento de ninguém. A régua antiga era `/^(FGTS|INSS)$/`
      // sobre a ORIGEM — só pegava quando o ERP escrevia exatamente isso ali, e
      // deixava passar a guia de R$ 5.515,62 com descrição "FGTS" e o DARF, que
      // caíam na lista pedindo "vincular este título a…". Não há a quem
      // vincular: jogar a guia do mês inteiro numa pessoa estouraria o custo
      // dela. Ver lib/custoDaEmpresa — a regra lê o texto, nunca o valor.
      if (doc.length !== 11 && ehCustoDaEmpresa(l.nome, l.descricao)) { coletivas.push(l); continue; }
      // Guarda o VALOR e os TÍTULOS junto do nome: uma lista só de nomes é
      // fácil de ignorar, e sem as linhas não dá para conferir até o fim nem
      // vincular título a título quando a origem é genérica.
      const chave = l.nome.trim();
      const atual = porNome.get(chave) ?? { nome: chave, cpf: l.cpfCnpj ?? null, linhas: 0, total: 0, tipos: new Set<string>(), titulos: [] as LinhaMubi[] };
      atual.linhas += 1;
      atual.total += l.valor || 0;
      atual.tipos.add(l.tipo);
      atual.titulos.push(l);
      if (!atual.cpf && l.cpfCnpj) atual.cpf = l.cpfCnpj;
      porNome.set(chave, atual);
      continue;
    }
    // Casou pelo NOME e o cadastro está sem CPF: aprende, para o mês que vem
    // casar pela chave forte e não depender de como o ERP escreveu o nome.
    if (doc.length === 11 && !String(c.cpf ?? "").replace(/\D/g, "")) cpfs.set(c.id, doc);
    registros.push(montarPagamento(l, c.id, c, casado!.como));
  }
  return {
    registros, impedidos,
    naoCasados: [...porNome.values()].sort((a, b) => b.total - a.total),
    coletivas,
    cpfsAprendidos: [...cpfs.entries()].map(([colaboradorId, cpf]) => ({ colaboradorId, cpf })),
  };
}

/**
 * Sugestão para um nome que o casamento automático NÃO resolveu — o sistema
 * pergunta em vez de deixar em aberto.
 *
 * Por que existe: 57 dos 88 do cadastro são INATIVOS, quase todos com
 * lançamento, e valores altos ficavam presos na lista de "não encontrados"
 * porque o seletor de vínculo escondia ex-colaborador. A pedido do Leonardo
 * (01/08/2026): quando parecer um inativo, o sistema tem que PERGUNTAR.
 *
 * A regra é mais frouxa que a do casamento automático de propósito — e por
 * isso ela NUNCA grava sozinha, só sugere com botão de confirmar:
 *  - automático: os pedaços têm de casar NA ORDEM, do começo do nome;
 *  - sugestão: cada pedaço do ERP acha par em QUALQUER posição do nome
 *    ("JESSICA SAMPAIO" acha "Jessica Fernanda Souza Sampaio").
 * Continua exigindo 2+ pedaços e um único candidato — dois candidatos é
 * decisão do RH no seletor, não chute do sistema.
 *
 * Erro de digitação (Golçalves × Gonçalves) segue NÃO sugerido, de propósito:
 * aproximação por semelhança de letras em folha de pagamento troca pessoa.
 * Para esses o caminho é o seletor manual — que agora mostra os inativos.
 */
export function sugerirVinculo(nomeMubi: string, colaboradores: Colaborador[]): Colaborador | null {
  if (ehOrigemGenerica(nomeMubi)) return null;
  const alvoToks = tokens(nomeMubi);
  if (alvoToks.length < 2) return null;
  const candidatos = colaboradores.filter((c) => {
    const toks = tokens(c.nome);
    if (toks.length < 2) return false;
    return alvoToks.every((t) => toks.some((x) => pedacoCasa(t, x)));
  });
  return candidatos.length === 1 ? candidatos[0] : null;
}

/** Nome do ERP que não casou com ninguém — com o que está ficando de fora. */
export interface NaoCasado {
  nome: string;
  cpf: string | null;
  linhas: number;
  total: number;
  tipos: Set<string>;
  /** Os títulos por trás do total — para conferir até a última linha e
   *  vincular um a um quando a origem é genérica ("Colaboradores"). */
  titulos: LinhaMubi[];
}

export interface PreviaMubi {
  vinculadas: { linha: LinhaMubi; colaborador: Colaborador }[];
  semVinculo: LinhaMubi[];   // nome no ERP que não casou com ninguém
  semNome: LinhaMubi[];      // despesa coletiva (bolo, Uber, reembolso) — não é de ninguém
  totalVinculado: number;
  totalSemVinculo: number;
  totalSemNome: number;
}

/** Separa o que já dá para gravar do que precisa da decisão do RH. */
export function montarPrevia(
  linhas: LinhaMubi[],
  colaboradores: Colaborador[],
  vinculos: Record<string, string>,
): PreviaMubi {
  const vinculadas: PreviaMubi["vinculadas"] = [];
  const semVinculo: LinhaMubi[] = [];
  const semNome: LinhaMubi[] = [];

  for (const l of linhas) {
    if (!l.nome.trim()) { semNome.push(l); continue; }
    const c = casarColaborador(l.nome, colaboradores, vinculos, l.cpfCnpj);
    if (c) vinculadas.push({ linha: l, colaborador: c });
    else semVinculo.push(l);
  }
  const soma = (arr: { valor: number }[]) => arr.reduce((s, x) => s + (x.valor || 0), 0);
  return {
    vinculadas, semVinculo, semNome,
    totalVinculado: soma(vinculadas.map((v) => v.linha)),
    totalSemVinculo: soma(semVinculo),
    totalSemNome: soma(semNome),
  };
}

// ---------------------------------------------------------------------------
// Salário do cadastro, a partir do que o ERP pagou.
//
// ISTO NÃO É O SALÁRIO DE CONTRATO. O que sai do contas a pagar é o LÍQUIDO: já
// saíram INSS, IRRF, vale-transporte e o desconto de falta do mês. Usar esse
// número como salário do cadastro rebaixaria quase todo mundo — e esse campo é
// a base de TODO o cálculo de hora extra e de desconto de falta
// (lib/pontoFolha). Um mês com falta rebaixaria a base e erraria o cálculo do
// mês seguinte, que por sua vez erraria o próximo: um ciclo se alimentando.
//
// Por isso só entra quem está SEM salário nenhum no cadastro. Ali não há o que
// rebaixar, e um ponto de partida conferido pelo RH é melhor do que o sistema
// não conseguir calcular nada para aquela pessoa. Quem já tem salário, o
// cadastro manda — o ERP não opina.
// ---------------------------------------------------------------------------

/** Tipos que, somados na competência, compõem a remuneração do mês. */
const TIPOS_SALARIO = ["Salário", "Adiantamento"];

export interface SugestaoSalario {
  colaborador: Colaborador;
  /** Soma de Salário + Adiantamento na competência usada (líquido pago). */
  sugerido: number;
  competencia: string;
  /** O que está gravado hoje no cadastro (null = em branco). */
  atual: number | null;
  /** As linhas do ERP que formaram a soma — para conferir a origem. */
  origem: LinhaMubi[];
  /** O mês tem as DUAS pernas (adiantamento e saldo)? Se não, é meio salário. */
  completo: boolean;
}

export function sugerirSalarios(
  linhas: LinhaMubi[],
  colaboradores: Colaborador[],
  vinculos: Record<string, string>,
  hoje = new Date(),
): SugestaoSalario[] {
  // A competência corrente ainda não fechou (a janela vai do 16 ao 15): nela
  // costuma haver só o adiantamento, e metade do salário viraria "o salário".
  const compCorrente = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;

  const porPessoa = new Map<string, Map<string, LinhaMubi[]>>();
  for (const l of linhas) {
    if (!TIPOS_SALARIO.includes(l.tipo) || !l.nome.trim()) continue;
    const c = casarColaborador(l.nome, colaboradores, vinculos, l.cpfCnpj);
    if (!c) continue;
    if (c.salario != null && c.salario > 0) continue; // já tem salário: o cadastro manda
    if (c.ehDirecao) continue;                        // direção não tem salário por definição
    const comp = competenciaDe(l);
    if (!comp || comp >= compCorrente) continue;
    const porComp = porPessoa.get(c.id) ?? new Map<string, LinhaMubi[]>();
    porComp.set(comp, [...(porComp.get(comp) ?? []), l]);
    porPessoa.set(c.id, porComp);
  }

  const out: SugestaoSalario[] = [];
  for (const [colaboradorId, porComp] of porPessoa) {
    const colaborador = colaboradores.find((c) => c.id === colaboradorId);
    if (!colaborador) continue;
    // Prefere o mês mais recente que tenha as DUAS pernas; se nenhum tiver, usa
    // o mais recente e marca como incompleto (a tela não deixa aplicar).
    const comps = [...porComp.keys()].sort().reverse();
    const completo = comps.find((k) => {
      const tipos = new Set((porComp.get(k) ?? []).map((l) => l.tipo));
      return tipos.has("Salário") && tipos.has("Adiantamento");
    });
    const competencia = completo ?? comps[0];
    if (!competencia) continue;
    const origem = porComp.get(competencia) ?? [];
    const sugerido = Math.round(origem.reduce((s, l) => s + (l.valor ?? 0), 0) * 100) / 100;
    if (sugerido <= 0) continue;
    out.push({
      colaborador, sugerido, competencia,
      atual: colaborador.salario ?? null,
      origem,
      completo: !!completo,
    });
  }

  return out.sort((a, b) =>
    Number(b.completo) - Number(a.completo) ||
    a.colaborador.nome.localeCompare(b.colaborador.nome, "pt"),
  );
}
