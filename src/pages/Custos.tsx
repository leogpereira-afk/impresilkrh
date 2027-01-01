import { DivergenciasFinanceiras } from "@/components/custos/DivergenciasFinanceiras";
import { anterior, chaveSemelhante } from "@/lib/controleFinanceiro";
import { competenciasRevisao, lerDecisoes, revisarTitulos, type Decisoes } from "@/lib/revisaoDosTitulos";
import { selecionarBaixas, previaVinculos, titulosDaPrevia } from "@/lib/vinculosCaixa";
import { useCaixaAno } from "@/lib/useConsultaFolha";
import { caixaDaEmpresa } from "@/lib/caixaEmpresa";
import { GestaoCustos } from "@/components/custos/GestaoCustos";
import { rateioGestao } from "@/lib/rateioGestao";
import type { FonteGestao } from "@/lib/gestaoCustos";
import { PainelIndividual } from "@/components/custos/PainelIndividual";
import { useAbaNaUrl } from "@/lib/useAbaNaUrl";
import { CaixaEmpresa } from "@/components/custos/CaixaEmpresa";
import { AdicionaisAno } from "@/components/custos/AdicionaisAno";
import { ConferenciaAno } from "@/components/custos/conferencia-ano";
import { competenciasDoAno } from "@/lib/conferenciaSincronizacao";
import { respostaDoHistorico } from "@/lib/historicoMubiPrevia";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  Wallet,
  Users,
  Upload,
  Settings2,
  TrendingUp,
  Coins,
  ReceiptText,
  Layers,
  ShieldCheck,
  FileSpreadsheet,
  Plus,
  Plane,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  RefreshCw,
  Clock, History, AlertTriangle, TrendingDown, Landmark, PiggyBank } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { ViagensPainel } from "@/pages/Viagens";
import { Card, CardHeader, CardBody, useAbertoPersistido } from "@/components/ui/card";
import { RelatoriosFinanceiros } from "@/components/custos/relatorios-financeiros";
import { conciliarDoRh, linhasDoRh, paraRegistrosDoRh } from "@/lib/foraRh";
import { HistoricoMensal } from "@/components/custos/historico-mensal";
import { AuditoriaLancamentos } from "@/components/custos/auditoria-lancamentos";
import { ConferenciaTipos } from "@/components/custos/conferencia-tipos";
import { FaixaMeses, LegendaMeses } from "@/components/custos/faixa-meses";
import { Societarias } from "@/components/custos/societarias";
import { PreviaFolha, type CoberturaBusca } from "@/components/custos/previa-folha";
import { TotalEquipe } from "@/components/custos/total-equipe";
import { EncargosEstimados } from "@/components/custos/encargos-estimados";
import { VinculosSalvos } from "@/components/custos/vinculos-salvos";
import { resumoDaEquipe, pesoDaPessoa, porPessoaNoMes, type PessoaNoMes } from "@/lib/provisaoEquipe";
import { normalizarNome } from "@/lib/renumeracao";
import { chaveDoAlarme, diffAplicavel, mudouSobAPrevia, partesAplicadas, patchDeAplicacao, patchDeDesfazer, planoDeDesfazer, resumoDaPrevia, retratoAntesDeAplicar } from "@/lib/previaFolha";
import { variacaoMensal, sinaisDaCompetencia, type Sinal, type Tom } from "@/lib/custosResumo";
import { StatCard } from "@/components/ui/stat-card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Progress } from "@/components/ui/misc";
import { useDrill, DrillModal } from "@/components/ui/drilldown";
import { Select, Campo, Input } from "@/components/ui/form";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { executarEdicaoLocal, preparandoTransacaoLocal } from "@/lib/armazemLocal";
import { contextoDoUsuario } from "@/lib/armazenamentoUsuario";
import { obter, obterConfig, useColecao, useConfig, salvarConfig } from "@/lib/store";
import { useDominio, noQuadro } from "@/lib/dominio";
import { ehSocio } from "@/lib/societario";
import { faltasDoMes, pagosForaDoQuadro, quadroDoMes, quantosNoQuadro } from "@/lib/quadroNoMes";
import { emAndamento, motivosDaConsulta, situacaoDiaria } from "@/lib/folhaDiaria";
import { useFolhaAutomatica } from "@/lib/useFolhaAutomatica";
import { BarraFinanceira } from "@/components/custos/BarraFinanceira";
import { ResumoAutomatico } from "@/components/custos/ResumoAutomatico";
import { obterSessao, useSessao } from "@/lib/session";
import { contratoDaFicha } from "@/lib/contratoFolha";
import { mesValido, semCopiasDeBaixas } from "@/lib/painelIndividual";
import { calcularEncargos, separarRecebido, PREFIXO_FUNCIONARIOS } from "@/lib/encargos";
import { podeGerir, ehMaster } from "@/lib/rbac";
import { formatBRL, formatDate } from "@/lib/format";
import {
  calcularHoraExtra, minutosDaDuracao, diferencaDoCalculo, valorDigitado,
  horasDecimais, ADICIONAIS_HE, FATOR_HE_PADRAO, DIVISOR_MENSAL_PADRAO, dinheiroAmbiguo } from "@/lib/pontoFolha";
import { minParaHora } from "@/lib/pontoImport";
import { somaPorTipo, totalPorColaborador, corDoTipo, TIPOS_PAGAMENTO, TIPOS_ENCARGO } from "@/lib/folha";
import { conflitoDeIdentidade, tipoCompraColetiva, buscarPagamentosMubi, buscarHistoricoMubi, competenciasParaTras, sugerirSalarios, sugerirVinculo, tituloPago, norm as normNome, type ContaForaDaFolha, type LinhaMubi, type RespostaMubi, type SugestaoSalario, type NaoCasado, ehOrigemGenerica } from "@/lib/mubiPagamentos";
import {
  classeMap,
  competenciasPlano,
  competenciasComDados,
  conferirCompetencia,
  compLabel,
  compLabelLongo,
  folhasDoMes,
  totaisDoMes,
  serieCustos,
  CLASSE_LABEL,
  parsePlanoContas,
  ehDoMubi,
  idMubiDe,
  ehManual,
  contaEhConfidencial,
  classeDaConta,
  confidencialDoMes,
  type DiffPagamentos,
} from "@/lib/custos";
import { lerPlanilha } from "@/lib/xlsx-lite";
import { CARDS_CONFIDENCIAIS } from "@/data/classificacaoContas";
import { buscarPlanoCompleto, compararPlano, competenciaEhDoContador, mesclarPlano, montarPlanoDoErp, type ComparacaoPlano, type ContaMubi, puxadaPerdeuAFolha } from "@/lib/mubiPlano";
import { enviarColecao, apagarRegistrosNuvem, enviarConfigNuvem, tentarSincronizarFinanceiro } from "@/lib/sync";
import { avisoCorrecao, corrigirFolha, type CorrecaoFolha } from "@/lib/correcaoFolha";
import { emLote, registrarAcaoManual } from "@/lib/auditoria";
import { idDaPessoa, idPessoa } from "@/lib/identidade";
import { INICIO_FOLHA_DIARIA, baixaIndefinida, coberturaFolha, historicoRecebido, pagoNaFolha, recebidoNaFolha } from "@/lib/folhaDiariaCobertura";
import type {
  ClassificacaoConta,
  ClasseCusto,
  Colaborador,
  ContaPlano,
  Pagamento,
  RetratoFolha,
} from "@/data/types";

// Classes disponíveis no editor (confidencial fica fora — societárias só do master).
const CLASSES_EDITAVEIS: ClasseCusto[] = ["individual", "rateio", "encargo", "ignorar"];

// Cor de cada tom do semáforo do topo. Semântica (ok / atenção / ruim), não a
// cor da marca — o chip precisa ler "tem problema" antes de a pessoa ler o texto.
const TOM_CLASSES: Record<Tom, string> = {
  ok: "border-green-200 bg-green-50 text-green-900 hover:border-green-300",
  atencao: "border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-300",
  ruim: "border-red-200 bg-red-50 text-red-900 hover:border-red-300",
  neutro: "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300",
};

// Última busca automática no ERP que FALHOU. Fica fora do componente de
// propósito: Custos é rota lazy, então um useRef morre ao navegar e, com o ERP
// fora do ar, cada volta à tela refazia a chamada de ~40s em silêncio. Não vai
// para a config (é sinal de rede, não dado do RH); recarregar a página tenta de novo.
let ultimaFalhaMubi: { competencia: string; em: number } | null = null;
const ESPERA_APOS_FALHA_MS = 30 * 60 * 1000;

const Dashboards = lazy(() => import("@/components/custos/silk/Dashboards"));
const ABAS = ["gestao", "dashboards", "custos", "global", "adicionais", "encargos", "societarias", "relatorios", "sync", "viagens"];

export default function Custos() {
  const sessao = useSessao();
  const d = useDominio();
  const toast = useToast();
  const drillBase = useDrill();
  // Valor de cada pessoa no mês aberto pelo drill — vira a coluna extra da lista.
  // Qualquer OUTRO drill limpa a coluna: uma lista de pessoas com a coluna
  // "Custo estimado" de um mês que não é o dela seria número errado na tela.
  const [valorDoMesPorPessoa, setValorDoMesPorPessoa] = useState<Map<string, PessoaNoMes>>(new Map());
  const drill = useMemo(
    () => ({
      ...drillBase,
      abrir: (titulo: string, lista: Colaborador[], subtitulo?: string) => {
        setValorDoMesPorPessoa(new Map());
        drillBase.abrir(titulo, lista, subtitulo);
      },
    }),
    [drillBase],
  );

  const config = useConfig(); // guarda o último mês buscado no ERP e os vínculos
  // salvarConfig só escreve no navegador. Os vínculos de nome do ERP são trabalho
  // manual do RH e precisam valer em qualquer computador — por isso todo salvar
  // daqui sobe para a nuvem, igual às Configurações do RH.
  const salvarCfg = (patch: Parameters<typeof salvarConfig>[0]) => { salvarConfig(patch); enviarConfigNuvem(); };
  const [decisaoForaRh, setDecisaoForaRh] = useState<{ id: string; desfazer: boolean; linha?: LinhaMubi; pagamento?: Pagamento } | null>(null);
  const planoColecao = useColecao("planoContas");
  const classifColecao = useColecao("classificacaoCustos");
  const pagamentosColecao = useColecao("pagamentos");
  const contratosFreelancer = useColecao("freelancers");
  const colaboradoresColecao = useColecao("colaboradores");
  const planoContas = planoColecao.items;
  const classificacaoCustos = classifColecao.items;
  const pagamentos = pagamentosColecao.items;
  const salvandoLoteRef = useRef(false);
  const [salvandoLote, setSalvandoLote] = useState(false);
  const salvarCorrecoes = async (itens: CorrecaoFolha[], antes: Pagamento[]) => {
    if (salvandoLoteRef.current) return;
    salvandoLoteRef.current = true;
    setSalvandoLote(true);
    try {
      const n = await corrigirFolha(antes, itens);
      toast(`${n} lançamento(s) salvos neste aparelho. Acompanhe o envio em Nuvem.`, "sucesso");
    } catch (erro) {
      toast(avisoCorrecao(erro), "erro");
    } finally {
      salvandoLoteRef.current = false;
      setSalvandoLote(false);
    }
  };
  // A prévia e o desfazer continuam usando a coleção original.
  const hojeFolha = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const semCopias = useMemo(() => semCopiasDeBaixas(pagamentos as Pagamento[], hojeFolha), [pagamentos, hojeFolha]);
  const baixas = useMemo(() => semCopias.filter(pagoNaFolha), [semCopias]);

  // ---------- Estado (hooks SEMPRE antes de qualquer return) ----------
  // Meses do plano de contas MAIS os meses que têm folha: o plano é planilha do
  // contador e chega depois, então o mês corrente (e todo mês ainda não fechado
  // por ele) ficava fora do seletor com a folha já lançada dentro.
  const competencias = useMemo(() => competenciasComDados(planoContas, pagamentos).filter(mesValido), [planoContas, pagamentos]);
  const ultimaComp = competencias[competencias.length - 1] ?? "";
  // Abre no mês MAIS RECENTE com dado (pedido do responsável, 07/09/2026). Antes abria
  // no último mês fechado pelo contador, com medo de mostrar rateio e Custo
  // Global zerados no mês corrente — mas agora a faixa de chips diz o estado de
  // cada mês, o rateio sem plano diz "indisponível" em vez de zero, e o plano
  // pode ser puxado do ERP na hora. Abrir em junho quando já há folha de agosto
  // fazia a tela parecer parada.
  const compPadrao = ultimaComp;
  // O cache pode ser anterior à folha que chega no primeiro pull. Só fixar por escolha explícita.
  const [comp, setComp] = useState("");
  // Aba ativa controlada por fora: os chips de "está atualizado?" precisam
  // mandar abrir Sincronização ou Custo Global antes de rolar até o alvo.
  const [abaSalva, setAba] = useAbaNaUrl("custos:aba", ABAS, "gestao");
  const [parametros] = useSearchParams();
  const localizacao = useLocation();
  const visaoInicial = parametros.get("aba") === "gestao" ? parametros.get("visao") : null;
  // O menu Financeiro sempre abre o resumo da empresa. Um link explícito
  // continua levando à aba solicitada, inclusive em voltar/avançar.
  const aba = !parametros.get("aba") || (abaSalva === "sync" && parametros.get("aba") !== "sync") ||
    (abaSalva === "societarias" && !ehMaster(sessao)) ? "gestao" : abaSalva;
  const [reuniao, setReuniao] = useState(false);
  // Declarado aqui em cima porque o quadro do mês (ativosOrdenados) precisa dele.
  const { leitura, diaria, esperada, semSituacao, incompletas, sessaoFinanceira } =
    useFolhaAutomatica(podeGerir(sessao) ? sessao : null, hojeFolha, d.colaboradores, semCopias);
  const competenciasVisiveis = useMemo(() => aba === "sync" && diaria?.length
    ? [...new Set([...competencias, ...diaria.map(m => m.competencia)])].sort()
    : competencias, [aba, competencias, diaria]);
  const compAtiva = comp && competenciasVisiveis.includes(comp) ? comp : compPadrao || competenciasVisiveis[competenciasVisiveis.length - 1] || "";
  const rodadaDoMes = diaria?.find(m => m.competencia === compAtiva);
  const motivos = motivosDaConsulta(rodadaDoMes);
  const hojeBrasil = hojeFolha;

  // O quadro reflete quem integrava a equipe no mês, sem remover quem foi pago no período.
  const ativosOrdenados = useMemo(() => quadroDoMes(d.colaboradores, compAtiva, pagamentos as Pagamento[]), [d.colaboradores, compAtiva, pagamentos]);
  // Fora do quadro mas COM lançamento: inativo, desligado, afastado ou direção
  // que tem folha histórica. Antes eles eram invisíveis na seção individual —
  // o dinheiro estava lá, contava na folha geral, e não havia como "entrar" na
  // pessoa para ver (pedido de 01/08/2026: os valores são altos demais para
  // ficarem em aberto).
  const foraDoQuadroComLanc = useMemo(() => {
    const noQuadro = new Set(ativosOrdenados.map((c) => c.id));
    const comPag = new Set((pagamentos as Pagamento[]).map((p) => p.colaboradorId));
    return d.colaboradores
      .filter((c: Colaborador) => !noQuadro.has(c.id) && comPag.has(c.id))
      .sort((a: Colaborador, b: Colaborador) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [ativosOrdenados, pagamentos, d.colaboradores]);
  // Quem estava no quadro do mês e não tem lançamento — a conferência que
  // faltava. Junho tinha 8 pessoas assim e a tela não dizia, porque ela só
  // mostrava quem TEM pagamento.
  const faltantes = useMemo(
    () => faltasDoMes(d.colaboradores, baixas, compAtiva),
    [d.colaboradores, baixas, compAtiva],
  );
  const recebeuForaDoQuadro = useMemo(
    () => pagosForaDoQuadro(d.colaboradores, baixas, compAtiva),
    [d.colaboradores, baixas, compAtiva],
  );
  // Seletor no topo da seção individual (pedido de 02/08): por padrão a
  // navegação fica SÓ no quadro atual — as setas passavam por inativo no meio
  // dos ativos e parecia erro. Ligando "Com inativos", entram os fora do
  // quadro que têm lançamento (rescisão, folha histórica).
  const [mostrarInativos, setMostrarInativos] = useState(false);
  // As setas ‹ › percorrem o que o seletor mostra: só o quadro, ou tudo.
  const navegaveis = useMemo(
    () => (mostrarInativos ? [...ativosOrdenados, ...foraDoQuadroComLanc] : ativosOrdenados),
    [ativosOrdenados, foraDoQuadroComLanc, mostrarInativos],
  );
  const [colabId, setColabId] = useState<string>(ativosOrdenados[0]?.id ?? "");
  // Trocar de mês pode tirar a pessoa aberta do quadro (ela entrou depois, ou
  // já tinha saído). Sem isto a tela ficava numa pessoa que o seletor daquele
  // mês diz não existir — mostrando zero, que se lê como "não recebeu".
  useEffect(() => {
    const visivel = mostrarInativos ? [...ativosOrdenados, ...foraDoQuadroComLanc] : ativosOrdenados;
    if (!visivel.some((c) => c.id === colabId)) setColabId(visivel[0]?.id ?? "");
  }, [ativosOrdenados, foraDoQuadroComLanc, mostrarInativos, colabId]);

  const [comAdiantamento, setComAdiantamento] = useState<boolean>(true);
  const [comEncargos, setComEncargos] = useState<boolean>(true);
  const [rateioPorPessoa, setRateioPorPessoa] = useState<boolean>(false);

  const [editorAberto, setEditorAberto] = useState<boolean>(false);

  // Lançamento manual (preencher itens faltantes na folha real, ex.: comissão).
  const [addLanc, setAddLanc] = useState<boolean>(false);
  const [lancTipo, setLancTipo] = useState<string>("Comissão");
  const [lancValor, setLancValor] = useState<string>("");
  const [lancDesc, setLancDesc] = useState<string>("");
  const [lancEditId, setLancEditId] = useState<string | null>(null);
  const [pagExcluir, setPagExcluir] = useState<string | null>(null);

  /* HORA EXTRA CALCULADA (pedido do RH: "seria melhor ele calcular, tipo a
     planilha — eu coloco o dia, a hora e o salário, aí ele calcula").
     A conta vem de pontoFolha.ts, a MESMA da Folha Variável: salário ÷ 220 ×
     adicional × horas. Uma regra só, em um lugar só — se o acordo coletivo
     mudar o divisor, muda lá e vale nas duas telas. */
  const [heDia, setHeDia] = useState<string>("");
  const [heDuracao, setHeDuracao] = useState<string>("");
  /* O RH pediu para poder AJUSTAR a conta ("é melhor deixar de uma maneira
     onde eu posso alterar e ajustar o cálculo"). Por isso o adicional é um
     percentual digitável, e não uma lista de dois itens: contabilidade que usa
     60%, ou adicional de acordo coletivo, não cabia nas opções fixas. */
  const [hePercentual, setHePercentual] = useState<string>("50");
  /* A jornada mensal também. 220h é a da Impresilk (44h/semana), mas quem faz
     40h/semana usa 200 — e quem faz a folha lá fora pode usar outro número. */
  const [heDivisor, setHeDivisor] = useState<string>(String(DIVISOR_MENSAL_PADRAO));
  const [heSalario, setHeSalario] = useState<string>("");
  /* O valor calculado preenche o campo, mas o RH pode escrever por cima —
     "tem horas que tem bônus". Esta marca lembra que ele mexeu, para o
     recálculo não apagar o que a pessoa acabou de digitar. */
  const [valorTocado, setValorTocado] = useState(false);

  // Competência efetiva (cai para a última quando a selecionada some / inicial vazia).

  // Navegação por setas: entre colaboradores (‹ ›, circular) e entre meses (‹ ›).
  const idxColab = navegaveis.findIndex((c) => c.id === colabId);
  const irColab = (delta: number) => {
    if (!navegaveis.length) return;
    const base = idxColab < 0 ? 0 : idxColab;
    setColabId(navegaveis[(base + delta + navegaveis.length) % navegaveis.length].id);
  };
  const idxComp = competencias.indexOf(compAtiva);
  const irMes = (delta: number) => {
    const i = idxComp + delta;
    if (i >= 0 && i < competencias.length) setComp(competencias[i]);
  };
  // O divisor é o quadro DAQUELE mês, não o de hoje (pedido do responsável, 07/09/2026).
  const nColab = useMemo(() => quantosNoQuadro(d.colaboradores, compAtiva, pagamentos as Pagamento[]), [d.colaboradores, compAtiva, pagamentos]);
  const mapaClasse = useMemo(() => classeMap(classificacaoCustos), [classificacaoCustos]);
  /* A CONTA QUE O DONO APONTOU AO SÓCIO É CONFIDENCIAL AQUI TAMBÉM (14/09/2026).
     A porta de dados já respeita este mapa; a tela não respeitava, e o editor
     de Classificação continuava oferecendo 2.11.2.2 ("Leonardo") com valor
     para qualquer ADMIN_RH. Passa junto em toda pergunta de confidencialidade. */
  // useMemo: `?? {}` cria objeto novo a cada render e derrubaria a memória de
  // todo cálculo que depende dele.
  const vinculosSocio = useMemo(() => config.vinculosSocioConta ?? {}, [config.vinculosSocioConta]);
  /* NA PUXADA DO ERP o master NÃO esconde de si mesmo: a conta do sócio tem de
     vir na resposta, senão `mesclarPlano` apaga a linha já gravada e o dinheiro
     some do card dele. Para todos os outros, vale o corte. (A régua de
     classificação/rateio continua usando `vinculosSocio` cheio — lá o master
     também não quer a conta do sócio no custo público.) */
  const vinculosNaPuxada = useMemo(() => (ehMaster(sessao) ? {} : vinculosSocio), [sessao, vinculosSocio]);
  /** A linha do plano que este usuário não pode ver — e portanto não pode apagar. */
  const naoPodeApagar = useCallback(
    (p: ContaPlano) => !ehMaster(sessao) && contaEhConfidencial(p, vinculosSocio),
    [sessao, vinculosSocio],
  );

  // ---------- Uploads ----------
  const hojeIso = hojeBrasil.slice(0, 7);
  // Fica no último mês COM plano (não no último com folha): o seletor de meses
  // cresceu e o envio de planilha sobrescreve a competência escolhida — mudar
  // esse padrão calado seria trocar o mês em que o plano do contador cai.
  // Abre no mês ATUAL (pedido do responsável, 07/09/2026), não no último com dado.
  const [compUpload, setCompUpload] = useState<string>(hojeIso);
  const [anoPlano, setAnoPlano] = useState<string>(hojeIso.slice(0, 4));
  // Importação avulsa de comissões, casando por NOME (caso à parte)
  // Prévia de conciliação da folha (subir a mesma planilha: mexe só no diferente).
  const [folhaPrev, setFolhaPrev] = useState<{
    revisao?: { texto: string; ano: number; itens: Decisoes; linhas: LinhaMubi[] };
    selecao?: {texto:string;ano:number;porComprovante:boolean;lista:ReturnType<typeof selecionarBaixas>};
    diff: DiffPagamentos;
    impedidos?: {titulo:string;motivo:string}[];
    naoCasados: NaoCasado[];
    cpfsAprendidos?: { colaboradorId: string; cpf: string }[];
    totalLinhas: number;
    // Presente só quando a origem foi o ERP (para mostrar as despesas coletivas
    // e permitir vincular quem não casou).
    mubi?: { linhas: LinhaMubi[]; coletivas: LinhaMubi[]; truncado: boolean; foraDaFolha?: ContaForaDaFolha[]; foraOmitidas?: number; idsForaDaFolha?: string[]; naoPagas?: LinhaMubi[]; busca?: CoberturaBusca };
    /** Competências que a busca cobriu — o que pode ser dado como ausente. */
    janela: string[];
  } | null>(null);
  // Remoção é POR LINHA marcada (07/09/2026) — nunca um checkbox que apaga
  // tudo. E cada aviso grave pede "conferi" antes de o botão liberar.
  const [ausentesMarcados, setAusentesMarcados] = useState<Set<string>>(new Set());
  /* Alterações que a pessoa DESMARCOU na prévia. Vazio = aplica tudo, que é o
     caso comum; o pedido do responsável era poder tirar as duvidosas sem cancelar a
     importação inteira. */
  const [excluidos, setExcluidos] = useState<Set<string>>(new Set());
  /* TUDO NASCE DESMARCADO — ordem do responsável em 08/09/2026: "tudo desmarcável, só
     marcar o que é certo".
     Antes vinha tudo marcado (opt-out), com a premissa de que a folha do mês é
     ~140 linhas certas e meia dúzia duvidosas. Serve para quem confia na
     importação inteira e quer só vetar exceções; não serve para quem precisa
     conferir e aprovar aos poucos, que é o uso real — e fazia a tela parecer
     "tudo ou nada", porque aprovar meia dúzia exigia desmarcar as outras 160.
     "Marcar todas" continua ali para quem quiser o comportamento antigo. */
  const jaApresentados = useRef<Set<string>>(new Set());
  // Chaves de alarme conferidas (chaveDoAlarme: tipo + quantos + valor + ids).
  // Guardar só o tipo deixava o "Conferi" de "remover 1" valendo para "remover 74".
  const [confirmados, setConfirmados] = useState<Set<string>>(new Set());
  const [confirmarAplicacao, setConfirmarAplicacao] = useState(false);
  const [confirmarDesfazer, setConfirmarDesfazer] = useState(false);
  const [confirmarDevolver, setConfirmarDevolver] = useState(false);
  // Retratos para desfazer: cada aplicação guarda antes/depois dos tocados.
  const recuperacoesColecao = useColecao("recuperacoesFolha");
  // Busca no ERP Mubisys
  const [compMubi, setCompMubi] = useState<string>(compAtiva || hojeIso);
  useEffect(() => { if (compAtiva) setCompMubi(compAtiva); }, [compAtiva]);
  const situacao = diaria && situacaoDiaria(diaria);
  const [buscandoMubi, setBuscandoMubi] = useState(false);
  const [paginaFolhaEmBusca, setPaginaFolhaEmBusca] = useState<number | null>(null);
  const [erroMubi, setErroMubi] = useState("");
  const [repetirMeses, setRepetirMeses] = useState<string[]>([]);
  const consultandoRef = useRef(false);
  // Resultado da busca automática, esperando o RH querer revisar.
  const [respostaMubi, setRespostaMubi] = useState<RespostaMubi | null>(null);
  // Plano de contas puxado do ERP, esperando a conferência do RH.
  const [planoPrev, setPlanoPrev] = useState<{
    competencia: string;
    contas: ContaPlano[];
    comparacao: ComparacaoPlano;
    titulos: number;
    incompleta: boolean;
    pessoais: ContaMubi[];
    societarias: ContaMubi[];
    /** Renumeradas pelo contador e reconhecidas pelo nome; e as que ficaram sem par. */
    renumeradas: number;
    semPar: ContaMubi[];
    referencia: string | null;
    naoReconhecidas: ContaMubi[];
    societariasOmitidasNoServidor: number;
    /** O mês já tem a planilha do contador: aqui só se confere, não se grava. */
    somenteConferencia: boolean;
  } | null>(null);
  const [buscandoPlano, setBuscandoPlano] = useState("");
  // Sugestões de salário para o cadastro (vindas do ERP) e quem o RH marcou.
  const [salarios, setSalarios] = useState<SugestaoSalario[]>([]);
  const [salariosMarcados, setSalariosMarcados] = useState<Set<string>>(new Set());
  // Um caminho só para fechar a prévia. Antes as marcações de salário
  // sobreviviam ao Cancelar e reapareciam — aplicáveis — na prévia seguinte,
  // inclusive na da PLANILHA, que não tem salário nenhum.
  const fecharPrevia = () => {
    setFolhaPrev(null);
    setSalarios([]);
    setSalariosMarcados(new Set());
    setGruposAbertos(new Set());
  };
  // Varredura do histórico: quantos meses para trás, onde está e o cancelamento.
  const [mesesHistorico, setMesesHistorico] = useState(12);
  const [varrendo, setVarrendo] = useState<{ feitos: number; total: number; onde: string } | null>(null);
  // A mesma régua do lado dos Pagamentos, para o plano do ano (pedido do
  // Leonardo, 07/09/2026): puxar 9 meses leva minutos e o botão sozinho não diz
  // onde está nem deixa parar.
  const [puxandoAno, setPuxandoAno] = useState<{ feitos: number; total: number; onde: string } | null>(null);
  const pararAnoRef = useRef(false);
  const cancelarVarreduraRef = useRef(false);
  // Quantos daqueles lançamentos já casam com alguém do cadastro. É a MESMA
  // contagem gravada em "Última busca" — sem isso o aviso mostra o total do ERP
  // e a linha de baixo mostra os vinculados, dois números diferentes no mesmo card.
  const vinculadosDaResposta = useMemo(
    () => (respostaMubi ? paraRegistrosDoRh(respostaMubi.linhas, d.colaboradores, config.vinculosMubi ?? {}, config.vinculosMubiTitulo ?? {}, config.titulosForaRh ?? []).registros.length : 0),
    [respostaMubi, d.colaboradores, config.vinculosMubi, config.vinculosMubiTitulo, config.titulosForaRh],
  );
  // Seletor de vínculo manual: o cadastro INTEIRO, separado em quadro atual e
  // inativos. Os inativos ficavam escondidos — e 57 dos 88 são inativos, quase
  // todos com lançamento, então valor alto ficava preso sem ter para onde ir.
  const opcoesVinculo = useMemo(() => {
    const ordena = (arr: Colaborador[]) => [...arr].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    return {
      quadro: ordena(d.colaboradores.filter((c: Colaborador) => noQuadro(c))),
      inativos: ordena(d.colaboradores.filter((c: Colaborador) => c.statusId === "inativo")),
    };
  }, [d.colaboradores]);
  // O sistema PERGUNTA em vez de deixar em aberto: para cada não encontrado,
  // procura um único candidato plausível (regra frouxa, só sugere — quem grava
  // é o clique do RH).
  const sugestoesVinculo = useMemo(() => {
    const m = new Map<string, Colaborador>();
    for (const n of folhaPrev?.naoCasados ?? []) {
      const s = sugerirVinculo(n.nome, d.colaboradores);
      if (s) m.set(n.nome, s);
    }
    return m;
  }, [folhaPrev, d.colaboradores]);
  // Grupos de não-encontrados abertos linha a linha na prévia.
  const [gruposAbertos, setGruposAbertos] = useState<Set<string>>(new Set());
  // Grupo com 2+ CPFs distintos por baixo = várias pessoas na mesma origem
  // genérica; vincular o grupo inteiro a alguém seria erro na certa.
  // Grupos que o RH fechou À MÃO — os que abrem sozinhos (origem sem nome de
  // pessoa) precisam poder ser fechados, e fechar não pode reabrir no próximo render.
  const [gruposFechados, setGruposFechados] = useState<Set<string>>(new Set());

  const ehGrupoDeVarios = (n: NaoCasado) => {
    const docs = new Set(
      (n.titulos ?? [])
        .map((t) => String(t.cpfCnpj ?? "").replace(/\D/g, ""))
        .filter((x) => x.length === 11),
    );
    return docs.size >= 2;
  };

  // O plano de contas do mês direto do ERP, para o mês que o contador ainda não
  // fechou. Cai na mesma regra da planilha: nada é gravado sem o RH conferir.
  const puxarPlanoDoErp = async () => {
    setBuscandoPlano("Consultando o Mubisys…");
    try {
      const r = await buscarPlanoCompleto(compUpload, (pag, tot) =>
        setBuscandoPlano(tot > 1 ? `Consultando o Mubisys… página ${pag}/${tot}` : "Consultando o Mubisys…"),
      );
      if (r.incompleta) throw new Error("O plano veio incompleto. Confira o período e consulte novamente antes de importar.");
      if (r.contas.length === 0) {
        toast(`O ERP não tem título nenhum vencendo em ${compLabelLongo(compUpload)}.`, "erro");
        return;
      }
      const montado = montarPlanoDoErp(r.contas, compUpload, mapaClasse, r.equivalencias, vinculosNaPuxada);
      const doMes = planoContas.filter((p: ContaPlano) => p.competencia === compUpload);
      setPlanoPrev({
        competencia: compUpload,
        contas: montado.contas,
        comparacao: compararPlano(doMes, montado.contas, { ocultarConfidenciais: !ehMaster(sessao), vinculosSocio }),
        titulos: r.titulos,
        incompleta: r.incompleta,
        pessoais: montado.pessoais,
        societarias: montado.societarias,
        renumeradas: montado.renumeradas,
        semPar: montado.semPar,
        referencia: r.equivalencias?.referencia ?? null,
        naoReconhecidas: montado.naoReconhecidas,
        societariasOmitidasNoServidor: r.societariasOmitidas,
        somenteConferencia: competenciaEhDoContador(planoContas, compUpload),
      });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Falha ao consultar o Mubisys.", "erro");
    } finally {
      setBuscandoPlano("");
    }
  };

  /**
   * Puxa e GRAVA o plano de um mês sem prévia — o caminho da automação e do
   * "puxar o ano". Devolve o que aconteceu, para quem chamou contar.
   * Mês fechado pelo contador não é tocado.
   */
  const puxarPlanoDoErpEmSilencio = async (comp: string): Promise<"gravado" | "contador" | "vazio" | "incompleto" | "falhou"> => {
    try {
      setBuscandoPlano(`Trazendo ${compLabel(comp)} do Mubisys…`);
      const r = await buscarPlanoCompleto(comp);
      if (r.incompleta) return "incompleto";
      const montado = montarPlanoDoErp(r.contas, comp, mapaClasse, r.equivalencias, vinculosNaPuxada);
      const base = planoColecao.items as ContaPlano[];
      if (competenciaEhDoContador(base, comp)) return "contador";
      salvarCfg({ ultimoPlanoMubi: { competencia: comp, em: new Date().toISOString(), contas: montado.contas.length } });
      if (montado.contas.length === 0) return "vazio";
      planoColecao.definir(mesclarPlano(base, montado.contas, comp, naoPodeApagar));
      void enviarColecao("planoContas");
      registrarAcaoManual(`Trouxe o plano de contas de ${compLabelLongo(comp)} do Mubisys`, `${montado.contas.length} conta(s) coletiva(s)`, "planoContas");
      return "gravado";
    } catch {
      salvarCfg({ ultimoPlanoMubi: { competencia: comp, em: new Date().toISOString(), contas: 0 } });
      return "falhou";
    } finally {
      setBuscandoPlano("");
    }
  };

  // O ANO INTEIRO (pedido do responsável, 07/09/2026): mês a mês, do primeiro ao
  // corrente, cada um pelo mesmo caminho seguro. Mês do contador é pulado e
  // dito no fim. Sequencial de propósito — o ERP não aguenta doze de uma vez.
  const puxarAnoDoErp = async (ano: string) => {
    const hojeComp = hojeIso;
    const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`).filter((c) => c <= hojeComp);
    const placar = { gravado: [] as string[], contador: [] as string[], vazio: [] as string[], incompleto: [] as string[], falhou: [] as string[] };
    pararAnoRef.current = false;
    setPuxandoAno({ feitos: 0, total: meses.length, onde: "" });
    try {
      for (let i = 0; i < meses.length; i++) {
        if (pararAnoRef.current) break;
        const comp = meses[i];
        setPuxandoAno({ feitos: i, total: meses.length, onde: compLabel(comp) });
        const r = await puxarPlanoDoErpEmSilencio(comp);
        placar[r].push(compLabel(comp));
      }
    } finally {
      setPuxandoAno(null);
    }
    const parou = pararAnoRef.current ? " (interrompido — o que já veio ficou gravado)" : "";
    const partes = [
      placar.gravado.length ? `${placar.gravado.length} mês(es) gravado(s)` : "",
      placar.contador.length ? `${placar.contador.length} do contador (não tocados)` : "",
      placar.vazio.length ? `${placar.vazio.length} sem coletivo` : "",
      placar.incompleto.length ? `${placar.incompleto.length} incompleto(s)` : "",
      placar.falhou.length ? `${placar.falhou.length} falharam: ${placar.falhou.join(", ")}` : "",
    ].filter(Boolean);
    toast(`Plano de ${ano} pelo Mubisys: ${partes.join(" · ") || "nada a trazer"}${parou}.`, placar.falhou.length ? "erro" : undefined);
  };

  const aplicarPlanoDoErp = () => {
    if (!planoPrev || planoPrev.somenteConferencia) return;
    const { competencia, contas } = planoPrev;
    /* PUXADA QUE PERDEU A FOLHA NÃO É APLICADA. `mesclarPlano` apaga as linhas
       do ERP que não vieram nesta puxada — de propósito, para a renumeração do
       contador não deixar lixo. Só que uma puxada parcial apagaria a folha de
       um mês que estava certo, e ninguém veria. */
    if (puxadaPerdeuAFolha(planoContas as ContaPlano[], contas, competencia, (p) => classeDaConta(p, mapaClasse, vinculosSocio))) {
      toast(
        `Esta puxada de ${compLabel(competencia)} não trouxe nenhuma conta de folha, e o mês já tem. Aplicar apagaria a folha que está gravada — puxe de novo.`,
        "erro",
      );
      return;
    }
    // MESCLA, não substitui: o que o ERP trouxe entra; o que já existia e ele
    // não trouxe fica — exceto linha do ERP que a puxada nova não repetiu.
    planoColecao.definir(mesclarPlano(planoContas as ContaPlano[], contas, competencia, naoPodeApagar));
    void enviarColecao("planoContas");
    setComp(competencia);
    registrarAcaoManual(`Montou o plano de contas de ${compLabelLongo(competencia)} pelo Mubisys`, `${contas.length} conta(s)`, "planoContas");
    toast(`Plano de contas de ${compLabel(competencia)} montado pelo ERP: ${contas.length} contas.`);
    setPlanoPrev(null);
  };

  // Busca a folha do mês direto no Contas a Pagar do Mubisys e cai na MESMA
  // prévia de conciliação da planilha — nada é gravado sem o RH confirmar.
  // Monta a prévia de conciliação a partir do que veio do ERP.
  const previaDoMubi = (r: RespostaMubi, vinculos: Record<string, string>, busca?: CoberturaBusca) => {
    const { registros, naoCasados, coletivas, cpfsAprendidos, impedidos } = paraRegistrosDoRh(r.linhas, d.colaboradores, vinculos, config.vinculosMubiTitulo ?? {}, config.titulosForaRh ?? []);
    // Compara contra as competências dos REGISTROS, não contra o mês pedido: uma
    // busca pode gerar lançamentos em mais de uma competência e o que ficasse de
    // fora da comparação voltaria como "novo" (duplicata).
    //
    // E entram TODOS os títulos já vindos do ERP, de qualquer competência. Sem
    // isso sobrava um caminho para duplicar: o ERP corrige o vencimento de
    // 15/07 para 16/07, a competência vira outra (a janela é do 16 ao 15), o
    // registro antigo fica fora do recorte e o mesmo título é gravado de novo.
    // Todos os títulos já vindos do ERP entram para poder casar por id; a JANELA
    // diz o que pode ser dado como ausente — sem ela, importar agosto listava a
    // folha inteira de julho como "fora da planilha", com o botão de apagar ao lado.
    const comps = new Set(registros.map((x) => x.competencia));
    const existentesDaComp = pagamentos.filter(
      (p: Pagamento) => comps.has(p.competencia) || ehDoMubi(p),
    );
    setAusentesMarcados(new Set());
    setConfirmados(new Set());
    setFolhaPrev({
      diff: conciliarDoRh(existentesDaComp, registros, comps, config.titulosForaRh ?? []),
      naoCasados, impedidos, cpfsAprendidos, totalLinhas: registros.length,
      janela: [...comps].filter(Boolean).sort(),
      mubi: { linhas: r.linhas, coletivas, truncado: r.truncado, foraDaFolha: r.contasForaDaFolha, foraOmitidas: r.contasForaOmitidas, idsForaDaFolha: r.idsForaDaFolha, naoPagas: r.naoPagas, busca: busca ?? { truncado: r.truncado, pedidas: [r.competencia], lidas: [r.competencia], falhas: [] } },
    });
    // Salário do cadastro sugerido pelo que o ERP pagou. Fica separado da folha:
    // são coisas diferentes e cada uma é aplicada por sua conta.
    setSalarios(sugerirSalarios(linhasDoRh(r.linhas, [...config.titulosForaRh??[],...impedidos.map(a=>a.titulo)]), d.colaboradores, vinculos));
    setSalariosMarcados(new Set()); // marcação vale para a lista da tela, não para a pessoa
    setRespostaMubi(null);
  };

  /**
   * Puxa o histórico inteiro do ERP, mês a mês e página a página.
   *
   * É a operação mais demorada do sistema (cada consulta ao Mubisys leva 25-40s,
   * e são várias por mês), por isso mostra onde está e pode ser cancelada. O que
   * já veio antes do cancelamento é aproveitado — nada se perde.
   *
   * Reimportar é seguro: título do ERP casa pelo id, então rodar de novo
   * ATUALIZA em vez de criar um segundo lançamento.
   */
  const [selecaoCaixa, setSelecaoCaixa] = useState("");
  const [porComprovante, setPorComprovante] = useState(false);
  const [porDecisao, setPorDecisao] = useState(false);
  const [atestouExtrato, setAtestouExtrato] = useState(false);
  const anoCaixa=Number(compAtiva.slice(0,4));
  const consultaCaixa=useCaixaAno(anoCaixa,aba==="sync" && podeGerir(sessao) ? sessaoFinanceira : "");
  const conferirSelecao=async()=>{
    if(consultandoRef.current||salvandoLoteRef.current||!consultaCaixa.dados||consultaCaixa.erro)return;
    const contexto=contextoDoUsuario();
    consultandoRef.current=true;
    cancelarVarreduraRef.current=false;
    setErroMubi("");setBuscandoMubi(true);
    try{
      const caixa=caixaDaEmpresa(anoCaixa,hojeFolha,esperada,consultaCaixa.dados,pagamentos);
      if (!podeGerir(obterSessao()) || (porComprovante && (!ehMaster(obterSessao()) || !atestouExtrato)))
        throw Error("Confira a autorização e os comprovantes antes de revisar.");
      if (porDecisao) {
        if (!porComprovante || !atestouExtrato || !ehMaster(obterSessao())) throw Error("Revise as decisões e os comprovantes.");
        const itens = lerDecisoes(selecaoCaixa, caixa);
        const meses = competenciasRevisao(itens);
        const leitura = await buscarHistoricoMubi(meses, (feitos,total,onde)=>setVarrendo({feitos,total,onde}),
          ()=>cancelarVarreduraRef.current);
        const ids = new Set(itens.flatMap(i=>i.anterior ? [i.id,i.anterior] : [i.id]));
        if (leitura.truncado || leitura.falhas.length || cancelarVarreduraRef.current ||
            meses.some(m=>!leitura.competenciasLidas.includes(m)) ||
            leitura.naoPagas.some(l=>ids.has(String(l.idMubi))) || leitura.idsForaDaFolha.some(t=>ids.has(String(t)))) {
          throw Error("Consulta incompleta ou título divergente. Confira o ERP antes de aplicar.");
        }
        const linhas = leitura.linhas.filter(l=>ids.has(String(l.idMubi)));
        const diff = revisarTitulos(itens,linhas,d.colaboradores,pagamentos,config);
        const sessaoAgora=obterSessao();
        if (contexto!==contextoDoUsuario() || !podeGerir(sessaoAgora) || !ehMaster(sessaoAgora) || sessaoAgora?.conferindoAcesso) return;
        setSalarios([]); setSalariosMarcados(new Set()); setConfirmados(new Set()); setAusentesMarcados(new Set());
        setFolhaPrev({ diff, naoCasados:[], totalLinhas:itens.length, janela:[...new Set(itens.map(i=>i.comp))].sort(),
          revisao:{texto:selecaoCaixa, ano:anoCaixa, itens, linhas} });
        setAtestouExtrato(false);
        setSelecaoCaixa("");
        return;
      }
      const lista=selecionarBaixas(selecaoCaixa,caixa,d.colaboradores,pagamentos,config.titulosForaRh??[],porComprovante);
      const comps=[...new Set(lista.filter(x=>!x.antigo).map(x=>x.comp))].sort();
      const novos:Pagamento[]=[];
      if(comps.length){
        const r=await buscarHistoricoMubi(comps,(feitos,total,onde)=>setVarrendo({feitos,total,onde}),()=>cancelarVarreduraRef.current);
        if(r.truncado||r.falhas.length||r.competenciasLidas.length!==comps.length||cancelarVarreduraRef.current)
          throw Error("Consulta incompleta. Tente novamente antes de vincular.");
        const linhas=r.linhas.filter(l=>lista.some(x=>x.id===String(l.idMubi)&&!x.antigo));
        if(linhas.some(l=>(!porComprovante && !l.ehColaborador)||!lista.some(x=>x.id===String(l.idMubi)&&x.codigo===l.planoContas.split("-")[0].trim())))
          throw Error("A origem ou a conta mudou. Confira a seleção.");
        const titulos=titulosDaPrevia(lista,linhas,pagamentos,config.vinculosMubiTitulo??{},d.colaboradores);
        const entrada=paraRegistrosDoRh(linhas,d.colaboradores,config.vinculosMubi??{},titulos,config.titulosForaRh??[]);
        novos.push(...conciliarDoRh(pagamentos,entrada.registros,new Set(comps),config.titulosForaRh??[]).novos);
      }
      if(contexto!==contextoDoUsuario()||!podeGerir(obterSessao())||obterSessao()?.conferindoAcesso)return;
      if (porComprovante && !ehMaster(obterSessao())) return;
      const diff=previaVinculos(lista,novos);
      setSalarios([]);setSalariosMarcados(new Set());setConfirmados(new Set());setAusentesMarcados(new Set());
      setFolhaPrev({diff,naoCasados:[],totalLinhas:lista.length,janela:[...new Set(lista.map(x=>x.antigo?.competencia??x.comp))].sort(),
        selecao:{texto:selecaoCaixa,ano:anoCaixa,porComprovante,lista}});
      setAtestouExtrato(false);
      setSelecaoCaixa("");
    }catch(e){setErroMubi(e instanceof Error?e.message:"Confira a seleção.");}
    finally{consultandoRef.current=false;setBuscandoMubi(false);setVarrendo(null);}
  };

  const buscarHistorico = async (competenciasEscolhidas?: string[]) => {
    if (consultandoRef.current || salvandoLoteRef.current) return;
    consultandoRef.current = true;
    const contexto = contextoDoUsuario();
    setRespostaMubi(null);
    setRepetirMeses([]);
    cancelarVarreduraRef.current = false;
    setErroMubi("");
    setBuscandoMubi(true);
    const comps = competenciasEscolhidas ?? competenciasParaTras(mesesHistorico);
    try {
      const r = await buscarHistoricoMubi(
        comps,
        (feitos, total, onde) => setVarrendo({ feitos, total, onde }),
        () => cancelarVarreduraRef.current,
      );
      if (contextoDoUsuario() !== contexto || !podeGerir(obterSessao()) || obterSessao()?.conferindoAcesso) return;
      const vinculos = config.vinculosMubi ?? {};
      const faltantes = comps.filter(c => !r.competenciasLidas.includes(c));
      setRepetirMeses(faltantes);
      if (faltantes.length) {
        const aviso = `${r.competenciasLidas.length} de ${comps.length} competências consultadas por inteiro. Faltam ${faltantes.map(compLabel).join(", ")}. ${r.falhas[0]?.erro || "Consulta interrompida."}`;
        setErroMubi(aviso);
        if (!r.competenciasLidas.length) { toast(aviso, "erro"); return; }
      }
      if (!faltantes.length && r.linhas.length === 0) {
        // Zero não é resultado: num mês em que TUDO ainda está em aberto — o
        // caso normal do mês corrente — dizer "não devolveu nada" seria falso.
        const naoPagos = r.naoPagas ?? [];
        const soma = naoPagos.reduce((s, l) => s + (Number(l.valor) || 0), 0);
        setErroMubi(
          naoPagos.length > 0
            ? `O Mubisys tem ${naoPagos.length} título(s) de pessoal no período de ${compLabel(comps[comps.length - 1])} a ${compLabel(comps[0])}, em aberto ou sem baixa confirmada (${formatBRL(soma)}). Nenhum entra na ficha até o ERP baixar.`
            : `O Mubisys não devolveu lançamento de pessoal no período de ${compLabel(comps[comps.length - 1])} a ${compLabel(comps[0])}.`,
        );
      }
      if (!r.linhas.length && !r.naoPagas.length && !r.contasForaDaFolha.length) return;
      previaDoMubi(
        respostaDoHistorico(r, r.competenciasLidas),
        vinculos,
        // A cobertura vai junto: mês que falhou aparecia só num toast e sumia.
        { truncado: r.truncado, pedidas: comps, lidas: r.competenciasLidas, falhas: r.falhas.map((f) => f.competencia) },
      );
      const parcial = cancelarVarreduraRef.current ? " (varredura interrompida)" : "";
      const falhou = r.falhas.length ? ` ${r.falhas.length} mês(es) falharam: ${r.falhas.map((f) => f.competencia).join(", ")}.` : "";
      toast(`${r.linhas.length} título(s) lidos em ${r.competenciasLidas.length} competência(s)${parcial}.${falhou}`, r.falhas.length ? "info" : "sucesso");
    } catch (e) {
      setRepetirMeses(comps);
      const msg = e instanceof Error ? e.message : "Falha ao varrer o histórico.";
      setErroMubi(msg); toast(msg, "erro");
    } finally {
      consultandoRef.current = false;
      setVarrendo(null);
      setBuscandoMubi(false);
    }
  };

  const buscarDoMubi = async (competencia: string, abrirPrevia = true) => {
    if (!/^\d{4}-\d{2}$/.test(competencia)) { setErroMubi("Escolha o mês."); return; }
    if (consultandoRef.current || salvandoLoteRef.current) return;
    consultandoRef.current = true;
    const contexto = contextoDoUsuario();
    setRepetirMeses([]);
    setBuscandoMubi(true);
    setErroMubi("");
    setRespostaMubi(null);
    try {
      const r = await buscarPagamentosMubi(competencia, setPaginaFolhaEmBusca);
      if (contextoDoUsuario() !== contexto || !podeGerir(obterSessao()) || obterSessao()?.conferindoAcesso) return;
      ultimaFalhaMubi = null;
      const vinculos = config.vinculosMubi ?? {};
      const { registros, naoCasados } = paraRegistrosDoRh(r.linhas, d.colaboradores, vinculos, config.vinculosMubiTitulo ?? {}, config.titulosForaRh ?? []);
      try {
        await executarEdicaoLocal(() => {
          if (contextoDoUsuario() !== contexto) return;
          salvarConfig({ ultimaBuscaMubi: {
            competencia, em: r.buscadoEm, quantidade: registros.length,
            consultados: r.linhas.length, naoCasados: naoCasados.length, truncado: !!r.truncado,
          } });
        });
        if (contextoDoUsuario() !== contexto) return;
        enviarConfigNuvem();
      } catch {
        if (contextoDoUsuario() !== contexto) return;
        setErroMubi("O Mubi respondeu, mas o aparelho não confirmou o registro da consulta. Confira o salvamento antes de aplicar.");
      }
      // Mostra o resultado mesmo com zero baixas: em aberto e fora da folha
      // ainda são úteis para entender o que o ERP encontrou.
      setRespostaMubi(r);
      if (abrirPrevia && (r.linhas.length > 0 || r.truncado)) {
        previaDoMubi(r, vinculos);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Falha ao consultar o Mubisys.";
      if (abrirPrevia) { setRepetirMeses([competencia]); setErroMubi(msg); toast(msg, "erro"); }
      else {
        // Falha na busca automática não pode passar em branco: sem registrar a
        // tentativa, cada volta à tela repetia a chamada de ~40s; e sem aviso o
        // RH acha que a tela já está atualizada com o ERP.
        ultimaFalhaMubi = { competencia, em: Date.now() };
        setErroMubi(`Não consegui falar com o ERP agora (${msg}). A tela mostra o que já estava gravado — use "Buscar do Mubisys" para tentar de novo.`);
      }
    } finally {
      consultandoRef.current = false;
      setPaginaFolhaEmBusca(null);
      setBuscandoMubi(false);
    }
  };

  // Para competências fora da rotina diária, mantém uma tentativa por
  // abertura, respeitando o intervalo de 6 horas para a mesma competência.
  const jaBuscouRef = useRef(false);
  useEffect(() => {
    if (leitura.estado !== "pronta" || aba === "adicionais" || aba === "gestao" || aba === "dashboards" || jaBuscouRef.current || !compAtiva || !podeGerir(sessao) || !diaria) return;
    if (compAtiva >= INICIO_FOLHA_DIARIA || diaria.some(m => m.competencia === compAtiva)) {
      jaBuscouRef.current = true;
      return;
    }
    const ultima = config.ultimaBuscaMubi;
    const recente = ultima?.competencia === compAtiva && ultima.em
      && Date.now() - new Date(ultima.em).getTime() < 6 * 60 * 60 * 1000;
    // Se o ERP acabou de recusar a conversa, espera meia hora antes de insistir
    // (a chamada custa ~40s e a falha costuma durar alguns minutos).
    const falhouHaPouco = ultimaFalhaMubi?.competencia === compAtiva
      && Date.now() - ultimaFalhaMubi.em < ESPERA_APOS_FALHA_MS;
    jaBuscouRef.current = true;
    if (recente || falhouHaPouco) return;
    setCompMubi(compAtiva);
    void buscarDoMubi(compAtiva, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compAtiva, sessao, diaria, aba, leitura.estado]);

  // PLANO DE CONTAS SOZINHO (pedido do responsável, 07/09/2026: "se resolve na
  // sincronização automática"). Ao abrir um mês que tem folha e não tem plano
  // nenhum — e que não é mês fechado pelo contador — o coletivo vem do ERP e
  // entra sem clique. É seguro porque o caminho já é o de mesclar: só entra o
  // que não é pagamento a pessoa, nada é apagado, 2.14 não passa. No máximo
  // uma tentativa por mês a cada 6 horas; falha fica quieta e espera.
  const planoAutoRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (leitura.estado !== "pronta" || aba === "adicionais" || aba === "gestao" || aba === "dashboards" || !compAtiva || !podeGerir(sessao) || buscandoPlano) return;
    if (planoAutoRef.current.has(compAtiva)) return;
    const temFolha = (pagamentos as Pagamento[]).some((p) => p.competencia === compAtiva);
    const temPlano = (planoContas as ContaPlano[]).some((p) => p.competencia === compAtiva);
    if (!temFolha || temPlano) return;
    const ultimo = config.ultimoPlanoMubi;
    if (ultimo?.competencia === compAtiva && ultimo.em && Date.now() - new Date(ultimo.em).getTime() < 6 * 60 * 60 * 1000) return;
    planoAutoRef.current.add(compAtiva);
    void puxarPlanoDoErpEmSilencio(compAtiva);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compAtiva, sessao, pagamentos, planoContas, aba, leitura.estado]);

  // Vincula um nome do ERP a um colaborador e REFAZ a prévia na hora, com o
  // pagamento já no lugar certo. O vínculo fica guardado (e sobe para a nuvem):
  // no mês que vem esse mesmo nome casa sozinho, em qualquer computador.
  const recomputarPrevia = (vinculos: Record<string, string>, vinculosTitulo: Record<string, string>) => {
    if (!folhaPrev?.mubi) return;
    const { registros, naoCasados, coletivas, cpfsAprendidos, impedidos } = paraRegistrosDoRh(folhaPrev.mubi.linhas, d.colaboradores, vinculos, vinculosTitulo, config.titulosForaRh ?? []);
    const comps = new Set(registros.map((r) => r.competencia));
    const existentesDaComp = pagamentos.filter(
      (p: Pagamento) => comps.has(p.competencia) || ehDoMubi(p),
    );
    // O vínculo novo pode fazer aparecer (ou sumir) uma sugestão de salário.
    setSalarios(sugerirSalarios(linhasDoRh(folhaPrev.mubi.linhas, [...config.titulosForaRh??[],...impedidos.map(a=>a.titulo)]), d.colaboradores, vinculos));
    setSalariosMarcados(new Set());
    setAusentesMarcados(new Set()); // o vínculo pode ter tirado alguém de "ausente"
    setFolhaPrev({
      diff: conciliarDoRh(existentesDaComp, registros, comps, config.titulosForaRh ?? []),
      naoCasados, impedidos, cpfsAprendidos, totalLinhas: registros.length,
      janela: [...comps].filter(Boolean).sort(),
      mubi: { ...folhaPrev.mubi, coletivas },
    });
  };

  // Um pull sem mudança pode recriar os objetos. Só invalidar a confirmação se os vínculos mudarem.
  const estadoVinculos=JSON.stringify([config.titulosForaRh,config.vinculosMubi,config.vinculosMubiTitulo]);
  useEffect(() => {
    recomputarPrevia(config.vinculosMubi ?? {}, config.vinculosMubiTitulo ?? {});
    setConfirmados(new Set());
    setConfirmarAplicacao(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estadoVinculos]);

  const vinculoIncompativel = (id:string, linhas:LinhaMubi[], nomes:Record<string,string>, titulos:Record<string,string>) => {
    if (!id) return false;
    const ficha = d.colaboradores.find(c=>c.id===id);
    if (ficha && linhas.length && linhas.every(l=> !tipoCompraColetiva(l) && !conflitoDeIdentidade(l,ficha,d.colaboradores,nomes,titulos))) return false;
    toast("Vínculo bloqueado. Confira a origem, o documento e a identificação da pessoa no título.", "erro");
    return true;
  };
  const vincularMubi = (nomeMubi: string, colaboradorId: string) => {
    // Origem genérica ("COLABORADORES") é uma leva de gente diferente: vincular
    // a uma pessoa mandaria a leva inteira para ela. Já aconteceu com o sócio.
    if (colaboradorId && ehOrigemGenerica(nomeMubi)) {
      toast(`"${nomeMubi}" não é uma pessoa, é uma leva do ERP. Vincule título a título, em "Despesas de pessoal sem nome".`, "erro");
      return;
    }
    if (!folhaPrev?.mubi) return;
    const chave = normNome(nomeMubi);
    const vinculos = { ...(config.vinculosMubi ?? {}) };
    if (colaboradorId) vinculos[chave] = colaboradorId;
    else delete vinculos[chave];
    if (vinculoIncompativel(colaboradorId, folhaPrev.mubi.linhas.filter(l=>normNome(l.nome)===chave), vinculos, config.vinculosMubiTitulo??{})) return;
    salvarCfg({ vinculosMubi: vinculos });
    recomputarPrevia(vinculos, config.vinculosMubiTitulo ?? {});
  };

  // Vínculo POR TÍTULO: para as levas com origem genérica ("Colaboradores"),
  // onde o vínculo por nome mandaria títulos de gente diferente para uma
  // pessoa só. O apontamento fica guardado por id do título no ERP.
  const vincularTitulo = (idMubi: string, colaboradorId: string) => {
    if (!folhaPrev?.mubi) return;
    const vinculosTitulo = { ...(config.vinculosMubiTitulo ?? {}) };
    if (colaboradorId) vinculosTitulo[idMubi] = colaboradorId;
    else delete vinculosTitulo[idMubi];
    if (vinculoIncompativel(colaboradorId, folhaPrev.mubi.linhas.filter(l=>l.idMubi===idMubi), config.vinculosMubi??{}, vinculosTitulo)) return;
    salvarCfg({ vinculosMubiTitulo: vinculosTitulo });
    recomputarPrevia(config.vinculosMubi ?? {}, vinculosTitulo);
  };

  /**
   * De quem é uma conta do plano, dito à mão na tela de Societárias.
   *
   * Vale para TODOS os meses: o contador renumera, mas a conta continua sendo
   * do mesmo sócio. Escolher "Não é de sócio" apaga o apontamento.
   */
  const vincularContaSocio = (chave: string, cardId: string) => {
    const v = { ...(config.vinculosSocioConta ?? {}) };
    if (cardId) v[chave] = cardId;
    else delete v[chave];
    salvarCfg({ vinculosSocioConta: v });
    registrarAcaoManual(
      cardId ? `Apontou a conta ${chave} como do card "${cardId}"` : `Tirou a conta ${chave} dos cards de sócio`,
      "Societárias",
    );
  };

  /**
   * Lançamento escrito à mão na tela de Societárias.
   *
   * Nem tudo que sai para um sócio passa pelo ERP ou pelo plano do contador, e
   * quando não passa não havia onde registrar. Some SEMPRE do total do mês —
   * é o dono dizendo "isto também é meu" — e a linha fica marcada "à mão".
   */
  const lancarManualSocio = (l: { socioId: string; competencia: string; rotulo: string; valor: number }) => {
    const lista = [...(config.lancamentosSocio ?? [])];
    // Id previsível o bastante para não colidir e único o bastante para o
    // "apagar" não pegar a linha errada.
    /* O ID NÃO CARREGA O VALOR. Ele era `..._6074530` — o dinheiro do sócio
       escrito dentro da chave, que viaja em toda lista e todo log. O carimbo
       de criação já dá unicidade suficiente para o "apagar" não pegar a linha
       errada. */
    const criadoEm = new Date().toISOString();
    const id = `ls_${l.socioId}_${l.competencia}_${criadoEm.replace(/\D/g, "")}`;
    lista.push({ ...l, id, criadoEm });
    salvarCfg({ lancamentosSocio: lista });
    // O histórico preserva a autoria e o período. O valor fica no cadastro de acesso restrito.
    registrarAcaoManual(`Lançou à mão "${l.rotulo}" em ${compLabelLongo(l.competencia)}`, "Societárias · valor no card do sócio");
  };

  const apagarManualSocio = (id: string) => {
    const lista = (config.lancamentosSocio ?? []).filter((x) => x.id !== id);
    salvarCfg({ lancamentosSocio: lista });
    registrarAcaoManual(`Apagou um lançamento manual de sócio`, "Societárias");
  };

  // Lê a planilha e monta a PRÉVIA de conciliação (não aplica nada ainda). Subir a
  // mesma planilha de novo mostra o que é igual, o que mudou e o que é novo.
  // Aplica a prévia: mexe SÓ no que mudou (corrige valores, insere novos, atualiza
  // descrições) e, opcionalmente, remove os ausentes. Iguais sem mudança não são tocados.
  // A inteligência da prévia (lib/previaFolha): quanto cada mês muda, o que
  // muda em cada linha, o que pede confirmação e o que bloqueia.
  const resumoPrev = useMemo(() => {
    if (!folhaPrev) return null;
    // Título que veio do ERP sem pessoa: existe, só não casou — nunca é "sumiu".
    const semDono = new Set<string>();
    for (const a of folhaPrev.impedidos??[]) semDono.add(a.titulo);
    for (const n of folhaPrev.naoCasados) for (const t of n.titulos ?? []) semDono.add(String(t.idMubi));
    for (const l of folhaPrev.mubi?.coletivas ?? []) semDono.add(String(l.idMubi));
    // Título que o ERP tem mas cuja conta ficou fora da lista de folha: existe,
    // e remover destrói registro de dinheiro real.
    const foraDaFolha = new Set((folhaPrev.mubi?.idsForaDaFolha ?? []).map(String));
    // Um título em aberto no ERP não pode ser oferecido para remoção por ausência.
    const emAberto = new Set<string>((folhaPrev?.mubi?.naoPagas ?? []).map((l) => String(l.idMubi)).filter(Boolean));
    return resumoDaPrevia({
      diff: folhaPrev.diff,
      gravados: pagamentos as Pagamento[],
      janela: new Set(folhaPrev.janela),
      ausentesMarcados,
      excluidos,
      colaboradorPor: (id) => d.colabById.get(id),
      tiposEncargo: TIPOS_ENCARGO,
      busca: folhaPrev.mubi?.busca,
      semDono,
      foraDaFolha,
      emAberto,
    });
  }, [folhaPrev, pagamentos, ausentesMarcados, excluidos, d.colabById]);

  // Itens novos começam desmarcados. Preservar as escolhas feitas na prévia ao recalcular.
  useEffect(() => {
    if (!folhaPrev) { jaApresentados.current = new Set(); setExcluidos(new Set()); return; }
    const todos = [
      ...folhaPrev.diff.alterados.map((a) => a.antigo.id),
      ...folhaPrev.diff.novos.map((n) => n.id),
    ];
    const inéditos = todos.filter((id) => !jaApresentados.current.has(id));
    if (inéditos.length === 0) return;
    for (const id of todos) jaApresentados.current.add(id);
    setExcluidos((antes) => new Set([...antes, ...inéditos]));
  }, [folhaPrev]);

  const ultimoRetrato = useMemo(
    () => [...(recuperacoesColecao.items as RetratoFolha[])].filter((r) => !r.usado).sort((a, b) => b.em.localeCompare(a.em))[0] ?? null,
    [recuperacoesColecao.items],
  );
  const planoDesfazer = useMemo(() => (ultimoRetrato ? planoDeDesfazer(ultimoRetrato, pagamentos as Pagamento[]) : null), [ultimoRetrato, pagamentos]);

  // Restaurar apenas os registros removidos, preservando as demais mudanças válidas das importações.
  const removidosParaVoltar = useMemo(() => {
    const vivos = new Set((pagamentos as Pagamento[]).map((p) => p.id));
    const porId = new Map<string, Pagamento>();
    for (const r of recuperacoesColecao.items as RetratoFolha[]) {
      for (const t of r.tocados) {
        if (t.antes && !t.depois && !vivos.has(t.id) && !porId.has(t.id)) porId.set(t.id, t.antes as Pagamento);
      }
    }
    return [...porId.values()].sort((a, b) => (b.valor || 0) - (a.valor || 0));
  }, [recuperacoesColecao.items, pagamentos]);

  const devolverRemovidos = () => {
    if (!removidosParaVoltar.length) return;
    const total = removidosParaVoltar.reduce((t, p) => t + (Number(p.valor) || 0), 0);
    emLote(`Devolveu ${removidosParaVoltar.length} lançamento(s) que a importação tinha removido`, () => {
      for (const p of removidosParaVoltar) pagamentosColecao.criar(p as Partial<Pagamento>);
    });
    toast(`${removidosParaVoltar.length} lançamento(s) de volta — ${formatBRL(total)}.`, "sucesso");
    setConfirmarDevolver(false);
  };

  const desfazerUltimaAplicacao = () => {
    if (!ultimoRetrato || !planoDesfazer) return;
    const { restaurar, apagar, pulados, recriar } = planoDesfazer;
    emLote(`Desfez a aplicação da folha do ERP de ${ultimoRetrato.competencias.map(compLabel).join(", ")}`, () => {
      for (const p of restaurar) pagamentosColecao.atualizar(p.id, patchDeDesfazer(p));
      for (const id of apagar) pagamentosColecao.remover(id);
      // O removido VOLTA com o mesmo id: gravar como novo ocupa a lápide do
      // servidor (migração 202609070001). Sem isto o dinheiro removido ficava
      // sem saída — só o banco devolvia.
      for (const p of recriar) pagamentosColecao.criar(p as Partial<Pagamento>);
    });
    recuperacoesColecao.atualizar(ultimoRetrato.id, { usado: true });
    const partes = [
      restaurar.length ? `${restaurar.length} restaurado(s)` : "",
      recriar.length ? `${recriar.length} removido(s) devolvido(s)` : "",
      apagar.length ? `${apagar.length} novo(s) apagado(s)` : "",
      pulados.length ? `${pulados.length} pulado(s) (editados depois)` : "",
    ].filter(Boolean).join(" · ");
    toast(`Aplicação desfeita: ${partes || "nada a desfazer"}.`, pulados.length ? "info" : "sucesso");
    setConfirmarDesfazer(false);
  };

  const aplicarFolha = () => {
    if (!folhaPrev || !resumoPrev?.podeAplicar || salvandoLoteRef.current || resumoPrev.precisaConfirmar.some(a=>!confirmados.has(chaveDoAlarme(a)))) return;
    // O clique abre a confirmação com o resumo em reais; quem grava é o passo seguinte.
    setConfirmarAplicacao(true);
  };

  const aplicarFolhaAgora = async () => {
    if (!folhaPrev || !resumoPrev?.podeAplicar || salvandoLoteRef.current || resumoPrev.precisaConfirmar.some(a=>!confirmados.has(chaveDoAlarme(a)))) return;
    setConfirmarAplicacao(false);
    /* SÓ O QUE ESTÁ MARCADO É GRAVADO.
       Isto aqui pegava o diff CRU, sem filtro. O corte por desmarcados existia
       só dentro de `resumoDaPrevia`, que é a conta da TELA: o botão dizia
       "Aplicar 57" e o clique gravava as 156, inclusive as recusadas. Com a
       seleção em opt-in, virou o caso normal — marcar uma e gravar todas.
       Filtrando AQUI, tudo abaixo vê só o aprovado: a faixa de competências, a
       conferência de "mexeram embaixo", o retrato do desfazer e as escritas. */
    const diff = diffAplicavel(folhaPrev.diff, excluidos);
    const removidos = diff.ausentes.filter((a) => ausentesMarcados.has(a.id));
    const comps = new Set<string>();
    for (const x of diff.alterados) { comps.add(x.antigo.competencia); comps.add(x.novo.competencia); }
    for (const x of diff.novos) comps.add(x.competencia);
    for (const a of removidos) comps.add(a.competencia);
    const lista = [...comps].filter(Boolean).sort();
    const faixa = lista.length === 0 ? compLabel(compAtiva) : lista.length === 1 ? compLabel(lista[0]) : `${compLabel(lista[0])}–${compLabel(lista[lista.length - 1])}`;

    // 1) O RETRATO ANTES DE QUALQUER ESCRITA. Cada registro tocado com antes e
    //    depois, numa coleção própria (nível RH no sync). É o que permite
    //    "Desfazer a última aplicação". Sem ele, o histórico guardava só
    //    contagens e o valor anterior de um "corrigido" não ficava em lugar nenhum.
    // 0) O CHÃO AINDA É O MESMO? A prévia congela o diff na hora da busca e o
    //    sync puxa a cada 20 s. Se alguém editou (ou apagou) um lançamento que
    //    esta aplicação ia tocar, gravar por cima apagaria esse trabalho — e o
    //    retrato guardaria como "antes" um valor que já não existia. Aborta e
    //    manda refazer a busca, que é barato.
    if (folhaPrev.revisao) {
      const r = folhaPrev.revisao;
      try {
        if (!ehMaster(obterSessao()) || r.ano!==anoCaixa || consultaCaixa.erro || !consultaCaixa.dados) throw Error();
        const atual = caixaDaEmpresa(anoCaixa,hojeFolha,esperada,consultaCaixa.dados,pagamentos);
        const itens = lerDecisoes(r.texto,atual);
        const revisado = revisarTitulos(itens,r.linhas,d.colaboradores,pagamentos,config);
        if (JSON.stringify(itens)!==JSON.stringify(r.itens) || JSON.stringify(revisado)!==JSON.stringify(folhaPrev.diff)) throw Error();
      } catch {
        toast("A ficha, o vínculo ou o caixa mudou. Refaça a conferência antes de aplicar.", "erro");
        return;
      }
    }
    if(folhaPrev.selecao){
      const s=folhaPrev.selecao;
      try{
        if(s.ano!==anoCaixa||consultaCaixa.erro||!consultaCaixa.dados)throw Error();
        if(s.porComprovante && (!ehMaster(obterSessao()) || s.lista.some(x=>{
          const ficha=config.vinculosMubiTitulo?.[x.id];
          return ficha && ficha!==x.ficha;
        }))) throw Error();
        const atual=caixaDaEmpresa(anoCaixa,hojeFolha,esperada,consultaCaixa.dados,pagamentos);
        if(JSON.stringify(selecionarBaixas(s.texto,atual,d.colaboradores,pagamentos,config.titulosForaRh??[],s.porComprovante))!==JSON.stringify(s.lista))throw Error();
      }catch{toast("A seleção mudou ou está indisponível. Refaça a conferência.","erro");return;}
    }
    const mexeramEmbaixo = mudouSobAPrevia(diff, ausentesMarcados, pagamentos as Pagamento[]);
    if (mexeramEmbaixo.length) {
      const sumiram = mexeramEmbaixo.filter((x) => x.motivo === "sumiu").length;
      toast(
        `${mexeramEmbaixo.length} lançamento(s) mudaram depois desta busca` +
          (sumiram ? ` (${sumiram} sumiram)` : "") +
          ". Nada foi gravado — busque de novo para ver o estado atual.",
        "erro",
      );
      return;
    }
    const partes = partesAplicadas(resumoPrev.grupos, excluidos, diff.novos.length, removidos.length);
    const aplicaveis = salarios.filter((x) => salariosMarcados.has(x.colaborador.id));
    let cpfsPreenchidos = 0;
    const contexto = contextoDoUsuario();
    salvandoLoteRef.current = true;
    setSalvandoLote(true);
    try {
      await executarEdicaoLocal(() => {
        const sessaoAtual = obterSessao();
        if (!preparandoTransacaoLocal() || contexto !== contextoDoUsuario() || !podeGerir(sessaoAtual)
          || ((folhaPrev.revisao || folhaPrev.selecao?.porComprovante) && !ehMaster(sessaoAtual))
          || sessaoAtual?.conferindoAcesso || JSON.stringify(obter("pagamentos")) !== JSON.stringify(pagamentos)
          || JSON.stringify(obter("colaboradores")) !== JSON.stringify(colaboradoresColecao.items)
          || JSON.stringify(obterConfig()) !== JSON.stringify(config)) {
          throw new Error("A prévia mudou ou o banco local está indisponível.");
        }
        const retrato = retratoAntesDeAplicar(diff, ausentesMarcados, new Date().toISOString(), `Folha do ERP · ${faixa}`, pagamentos as Pagamento[]);
        if (retrato.tocados.length > 0) recuperacoesColecao.criarOuAtualizar(retrato);

        // 2) O lote mecânico — UMA linha no histórico, com a faixa e o que mudou.
        // Conta o que foi GRAVADO, não o que foi oferecido — a régua mora na lib,
        // com teste, porque o histórico é a única memória do que aconteceu.
        emLote(`Aplicou a folha do ERP · ${faixa} · ${partes.join(" · ") || "nada"}`, () => {
          const nd = (x?: string) => (x ?? "").trim();
          for (const { antigo, novo } of diff.iguais) {
            const adotaId = !antigo.idMubi && !!novo.idMubi;
            if (nd(antigo.descricao) !== nd(novo.descricao) || adotaId) {
              pagamentosColecao.atualizar(antigo.id, { descricao: novo.descricao || undefined, ...(adotaId ? { idMubi: novo.idMubi } : {}) });
            }
          }
          // O registro inteiro, com a MESMA lista de campos do retrato (patchDeAplicacao):
          // gravar só valor/data deixava pessoa, competência e tipo congelados.
          for (const { antigo, novo } of diff.alterados) pagamentosColecao.atualizar(antigo.id, patchDeAplicacao(novo, antigo as Pagamento));
          for (const n of diff.novos) pagamentosColecao.criarOuAtualizar(n);
          for (const a of removidos) pagamentosColecao.remover(a.id);
        });

        // 3) O placar (só contagens — a config sobe inteira e é lida por qualquer logado).
        salvarConfig({ ultimaConciliacaoMubi: {
          em: new Date().toISOString(),
          competencias: lista,
          iguais: diff.iguais.length,
          corrigidos: diff.alterados.length,
          novos: diff.novos.length,
          mantidos: diff.ausentes.length - removidos.length,
          removidos: removidos.length,
        } });

        // 4) CPF aprendido do ERP, só onde o cadastro está vazio (fora do lote: tem linha própria).
        const cpfs = folhaPrev.cpfsAprendidos ?? [];
        if (cpfs.length) {
          const mapa = new Map(cpfs.map((x) => [x.colaboradorId, x.cpf]));
          const atualizados = colaboradoresColecao.items.map((c) => {
            const cpf = mapa.get(c.id);
            if (cpf && !String(c.cpf ?? "").replace(/\D/g, "")) { cpfsPreenchidos++; return { ...c, cpf }; }
            return c;
          });
          if (cpfsPreenchidos) {
            colaboradoresColecao.definir(atualizados);
            registrarAcaoManual("Preencheu CPF a partir do ERP", `${cpfsPreenchidos} colaborador(es)`, "colaboradores");
          }
        }

        // 5) Salários marcados — FORA do lote, um por pessoa: é decisão humana e o
        //    campo mais sensível do sistema; engolido no resumo do lote, mudava sem
        //    deixar rastro individual (o histórico mascara o valor, mas registra quem).
        for (const sug of aplicaveis) colaboradoresColecao.atualizar(sug.colaborador.id, { salario: sug.sugerido });
      });
    } catch {
      toast("A aplicação da folha foi cancelada por inteiro. Confira o salvamento do aparelho e atualize a prévia.", "erro");
      return;
    } finally {
      salvandoLoteRef.current = false;
      setSalvandoLote(false);
    }
    enviarConfigNuvem();
    if (cpfsPreenchidos) void enviarColecao("colaboradores");

    const mexeu = resumoPrev.contaNoBotao + resumoPrev.silenciosos;
    const parteSalario = aplicaveis.length ? ` Salário preenchido em ${aplicaveis.length} colaborador(es).` : "";
    const avisoCpf = cpfsPreenchidos ? ` CPF preenchido em ${cpfsPreenchidos} colaborador(es).` : "";
    toast(
      mexeu === 0
        ? `Folha já estava igual — nada a alterar.${parteSalario}${avisoCpf}`
        : `Folha aplicada (${faixa}): ${partes.join(", ")}.${parteSalario}${avisoCpf} Dá para desfazer em Importação e conferência.`,
      "sucesso",
    );
    fecharPrevia();
  };

  // ---------- Seção 1: custo individual por colaborador ----------
  const pagsDoColab = useMemo(
    () => baixas.filter(p => p.colaboradorId === colabId && p.competencia === compAtiva),
    [baixas, colabId, compAtiva],
  );
  // Base da régua de % nos lançamentos da pessoa: tudo que ela recebeu no mês.
  const totalLancColab = useMemo(() => pagsDoColab.reduce((t: number, p: Pagamento) => t + (Number(p.valor) || 0), 0), [pagsDoColab]);
  const linhasColab = useMemo(() => somaPorTipo(pagsDoColab), [pagsDoColab]);

  // ---------- Resumo geral do mês (folha de todos os colaboradores) ----------
  // A FOLHA GERAL É DA EQUIPE. O que sai para sócio (arrendamento, retirada,
  // plano de saúde da direção) é despesa societária: entra na ficha da pessoa,
  // mas não no custo da equipe, não vira base de FGTS/13º/férias e não entra na
  // variação do mês — senão o honorário de um fundador apareceria como
  // "a folha subiu". Ver lib/societario.
  const ehDeSocio = useMemo(() => {
    const socios = new Set(d.colaboradores.filter((c: Colaborador) => ehSocio(c)).map((c: Colaborador) => c.id));
    return (p: Pagamento) => socios.has(p.colaboradorId);
  }, [d.colaboradores]);
  const desligados = useMemo(() => new Set(d.colaboradores.filter(c =>
    c.statusId === "inativo" || (c.dataDesligamento && c.dataDesligamento <= hojeFolha)).map(c => c.id)),
    [d.colaboradores, hojeFolha]);
  const historicoEquipe = useMemo(() => {
    const ids = new Set(d.colaboradores.filter((c: Colaborador) => !ehSocio(c)).map((c: Colaborador) => c.id));
    return (pagamentos as Pagamento[]).filter(p => ids.has(p.colaboradorId));
  }, [d.colaboradores, pagamentos]);
  const fichasClt = useMemo(() => d.colaboradores.filter(c =>
    !ehSocio(c) && contratoDaFicha(c, d.nomeStatus(c.statusId)) === "CLT"), [d]);
  const idsClt = useMemo(() => new Set(fichasClt.map(c => c.id)), [fichasClt]);
  const pagamentosDaEquipe = useMemo(() => semCopias.filter(p => d.colabById.has(p.colaboradorId) && !ehDeSocio(p) && !baixaIndefinida(p))
    .map(p => ({ ...p, reservaClt: idsClt.has(p.colaboradorId) })), [semCopias, d.colabById, ehDeSocio, idsClt]);
  const pagamentosClt = useMemo(() => pagamentosDaEquipe.filter(p => p.reservaClt), [pagamentosDaEquipe]);
  const pagsDoMes = useMemo(() => pagamentosDaEquipe.filter((p: Pagamento) => p.competencia === compAtiva && tituloPago(p.statusErp)), [pagamentosDaEquipe, compAtiva]);
  const pagsSocietariosDoMes = useMemo(
    () => (pagamentos as Pagamento[]).filter((p) => p.competencia === compAtiva && ehDeSocio(p)),
    [pagamentos, compAtiva, ehDeSocio],
  );
  const totalSocietarioMes = useMemo(() => pagsSocietariosDoMes.reduce((s, p) => s + (Number(p.valor) || 0), 0), [pagsSocietariosDoMes]);
  const linhasMes = useMemo(() => somaPorTipo(pagsDoMes), [pagsDoMes]);
  // Quem compõe o total de um mês, pessoa por pessoa e com o valor de cada uma
  // (pedido do Leonardo, 07/09/2026: o número do mês tem de ser clicável).
  const abrirDrillDoMes = (comp: string) => {
    const linhas = porPessoaNoMes(pagamentosDaEquipe, comp);
    const pessoas = linhas
      .map((l) => d.colabById.get(l.colaboradorId))
      .filter((c): c is NonNullable<typeof c> => !!c);
    const porPessoa = new Map(linhas.map((l) => [l.colaboradorId, l]));
    setValorDoMesPorPessoa(porPessoa);
    // Lançamento de quem não está no cadastro entra na SOMA do mês mas não tem
    // linha na lista. Sem esta frase, o total do cabeçalho não fecharia com o
    // que está embaixo dele e ninguém saberia por quê.
    const semCadastro = linhas.filter((l) => !d.colabById.get(l.colaboradorId));
    const total = linhas.reduce((s, l) => s + l.estimado, 0);
    drillBase.abrir(
      `Custo estimado de ${compLabelLongo(comp)}`,
      pessoas,
      `${formatBRL(total)} · ${pessoas.length} pessoa(s) · pago + provisões, sem sócios` +
        (semCadastro.length
          ? ` · ${semCadastro.length} lançamento(s) de quem não está no cadastro (${formatBRL(semCadastro.reduce((s, l) => s + l.estimado, 0))}) entram na soma e não têm linha aqui`
          : ""),
    );
  };

  const abrirDrillTipo = (tipo: string) => {
    const doTipo = pagsDoMes.filter((p) => p.tipo === tipo);
    const ids = new Set(doTipo.map((p) => p.colaboradorId));
    const pessoas = [...ids].map((id) => d.colabById.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
    drill.abrir(`${tipo} · ${compAtiva}`, pessoas, `${formatBRL(doTipo.reduce((a, p) => a + p.valor, 0))} · ${ids.size} colaborador(es)`);
  };
  const totalMes = useMemo(() => linhasMes.reduce((s, l) => s + l.valor, 0), [linhasMes]);
  const pessoasNoMes = useMemo(() => new Set(pagsDoMes.map((p) => p.colaboradorId)).size, [pagsDoMes]);
  // Só para o drill-down dos cards: quem são as pessoas por trás da folha do mês.
  const colabsPagosNoMes = useMemo(
    () =>
      [...new Set(pagsDoMes.map((p: Pagamento) => p.colaboradorId))]
        .map((id) => d.colabById.get(id))
        .filter((c): c is Colaborador => !!c)
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    [pagsDoMes, d.colabById],
  );
  // Conferência do mês: a folha desta competência está inteira, ainda está
  // chegando, ou faltou gente? Sem isso o mês corrente aparecia pela metade sem
  // dizer que o salário só vence no mês seguinte.
  const conferencia = useMemo(
    () => conferirCompetencia(compAtiva, baixas, d.colaboradores),
    [compAtiva, baixas, d.colaboradores],
  );
  // Mês que tem folha mas ainda não tem a planilha do contador: o rateio e os
  // encargos ficam zerados e isso precisa estar escrito, não deduzido.
  const semPlanoNaComp = useMemo(
    () => pagsDoMes.length > 0 && !planoContas.some((p: ContaPlano) => p.competencia === compAtiva),
    [pagsDoMes, planoContas, compAtiva],
  );

  // ---------- Topo da tela: "está atualizado?" e "o que mudou?" ----------
  // A auditoria de 06/09/2026 mediu 4.591 px de altura e a resposta a "isto
  // está atualizado?" a seis telas dos números. Aqui ficam os dois juntos.
  //
  // "Pago" é o que foi pago ÀS PESSOAS: FGTS/INSS lançados são custo da empresa
  // e ficam fora — a mesma régua do `custoPago` de cada colaborador logo acima,
  // senão o topo e o detalhe discordariam sem ninguém saber por quê.
  const pagoMes = useMemo(
    () => pagsDoMes.filter((p) => !TIPOS_ENCARGO.includes(p.tipo)).reduce((s, p) => s + p.valor, 0),
    [pagsDoMes],
  );
  const abrirValoresDaFolha = (incluirEncargos: boolean) => {
    const lancamentos = incluirEncargos ? pagsDoMes : pagsDoMes.filter(p => !TIPOS_ENCARGO.includes(p.tipo));
    const valores = totalPorColaborador(lancamentos, compAtiva);
    const pessoas = [...valores.entries()].sort((a,b) => b[1] - a[1])
      .map(([id]) => d.colabById.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
    const titulo = incluirEncargos ? "Total pago no mês" : "Pago à equipe";
    const total = incluirEncargos ? totalMes : pagoMes;
    const origem = incluirEncargos
      ? "Soma dos lançamentos da equipe na competência selecionada, incluindo os encargos registrados na tabela. A folha do RH reúne baixas do Mubisys e lançamentos manuais ou legados que compõem essa competência. O Caixa de pessoal usa a data da baixa e inclui despesas coletivas."
      : "";
    setValorDoMesPorPessoa(new Map());
    drillBase.abrir(titulo, pessoas, [compLabelLongo(compAtiva), formatBRL(total), origem].filter(Boolean).join(" · "),
      { titulo: "Pago", render: c => <span className="whitespace-nowrap tabular-nums">{formatBRL(valores.get(c.id) ?? 0)}</span> });
  };
  const abrirPagoDaFolha = () => abrirValoresDaFolha(false);
  const abrirTotalDaFolha = () => abrirValoresDaFolha(true);
  const [detalheEstimado, abrirDetalheEstimado] = useState<"provisoes" | "estimado">();
  const fgtsLancadoMes = useMemo(() => pagsDoMes.filter((p) => p.tipo === "FGTS").reduce((s, p) => s + p.valor, 0), [pagsDoMes]);
  const provisoesMes = useMemo(() => calcularEncargos(pagsDoMes.filter(p => p.reservaClt), fgtsLancadoMes), [pagsDoMes, fgtsLancadoMes]);
  // O total da equipe no mês + a reserva mensal (lib/provisaoEquipe, com testes).
  // A régua é a MESMA do resumo do mês logo abaixo: se divergissem, o topo da
  // aba individual e a aba global diriam números diferentes do mesmo mês.
  const totalEquipe = useMemo(() => resumoDaEquipe(pagamentosDaEquipe, compAtiva), [pagamentosDaEquipe, compAtiva]);
  // Quantas pessoas estavam no quadro em cada mês — é o que denuncia a folha
  // que veio pela metade (importação que trouxe parte das pessoas). A reserva
  // NÃO usa conferirCompetencia: aquilo é diagnóstico por pessoa, e uma pessoa
  // com adiantamento sem salário (rotina) derrubava o mês inteiro.
  const quadroDoMesDe = useCallback(
    (c: string) => quantosNoQuadro(fichasClt, c, pagamentosClt),
    [fichasClt, pagamentosClt],
  );
  const pesoDoColab = useMemo(
    () => (colabId ? pesoDaPessoa(pagamentosDaEquipe, compAtiva, colabId) : null),
    [pagamentosDaEquipe, compAtiva, colabId],
  );
  const variacao = useMemo(() => variacaoMensal(pagamentosDaEquipe, compAtiva, TIPOS_ENCARGO), [pagamentosDaEquipe, compAtiva]);
  // Comparar com um mês que ainda está pela metade (adiantamento sem salário)
  // dá variação falsa: o aviso vai junto do número, nos dois lados.
  const anteriorIncompleto = useMemo(
    () => (variacao.compAnterior ? conferirCompetencia(variacao.compAnterior, baixas, d.colaboradores).estado !== "completa" : false),
    [variacao.compAnterior, baixas, d.colaboradores],
  );
  const cobertura = useMemo(() => coberturaFolha(compAtiva, d.colaboradores, semCopias,
    rodadaDoMes), [compAtiva, d.colaboradores, semCopias, rodadaDoMes]);
  const antesDaJanela = !!compAtiva && hojeBrasil < `${compAtiva}-16` && !cobertura.pagos;
  const parcial = compAtiva >= INICIO_FOLHA_DIARIA && (incompletas.has(compAtiva) || cobertura.parcial ||
    conferencia.estado !== "completa" || compAtiva > hojeBrasil.slice(0, 7));
  const semComparacao = parcial || (compAtiva >= INICIO_FOLHA_DIARIA && (anteriorIncompleto
    || !!(variacao.compAnterior && incompletas.has(variacao.compAnterior))));
  const ocultarMedia = parcial || totalEquipe.serie.some(m => incompletas.has(m.competencia));
  // Estes dois falam da IMPORTAÇÃO, não do custo: contam o mês inteiro, sócio
  // incluído. Se contassem só a equipe, o chip diria "132 gravados" ao lado de
  // uma busca que vinculou 136 e acusaria 4 faltando que estão lá.
  const pagsDoMesTodos = useMemo(() => (pagamentos as Pagamento[]).filter((p) => p.competencia === compAtiva), [pagamentos, compAtiva]);
  const manuaisNoMes = useMemo(() => pagsDoMesTodos.filter((p) => ehManual(p)).length, [pagsDoMesTodos]);
  const contasNoPlano = useMemo(() => planoContas.filter((p: ContaPlano) => p.competencia === compAtiva).length, [planoContas, compAtiva]);
  // O que cada mês tem, para os pontos sob os chips.
  const infoDoMes = useMemo(() => {
    const comFolha = new Set((pagamentos as Pagamento[]).map((p) => p.competencia));
    const plano = new Map<string, "contador" | "erp">();
    for (const p of planoContas as ContaPlano[]) {
      // Basta UMA linha do contador para o mês ser dele.
      if (p.origem !== "erp") plano.set(p.competencia, "contador");
      else if (!plano.has(p.competencia)) plano.set(p.competencia, "erp");
    }
    return (c: string) => ({ folha: comFolha.has(c), plano: plano.get(c) ?? null });
  }, [pagamentos, planoContas]);
  const sinais = useMemo(
    () => sinaisDaCompetencia({
      comp: compAtiva,
      gravados: pagsDoMesTodos.length,
      rodada: rodadaDoMes,
      origemPlano: infoDoMes(compAtiva).plano,
      cobertura: compAtiva >= INICIO_FOLHA_DIARIA ? cobertura : undefined,
      atrasada: situacao?.atrasada,
      antesDaJanela,
      manuais: manuaisNoMes,
      contasNoPlano,
      conferencia,
      ultimaBusca: config.ultimaBuscaMubi ?? null,
      ultimaConciliacao: config.ultimaConciliacaoMubi ?? null,
    }),
    [compAtiva, pagsDoMesTodos.length, manuaisNoMes, contasNoPlano, conferencia, config.ultimaBuscaMubi, config.ultimaConciliacaoMubi, rodadaDoMes, infoDoMes, cobertura, situacao?.atrasada, antesDaJanela],
  );
  // O pior sinal do mês vira o chip ao lado do seletor de competência.
  const sinalResumo = useMemo(() => {
    const peso: Record<Tom, number> = { ruim: 0, atencao: 1, ok: 2, neutro: 3 };
    return [...sinais].sort((a, b) => peso[a.tom] - peso[b.tom])[0] ?? null;
  }, [sinais]);
  const atualizacaoRef = useRef<HTMLDivElement>(null);
  // Recolhimento do "Resumo do mês" guardado aqui (e não dentro do Card) porque
  // o atalho das pendências precisa poder abri-lo de fora.
  const [resumoAberto, setResumoAberto] = useAbertoPersistido("custos:resumo-mes");
  const irParaSinal = (id: Sinal["id"]) => {
    // Troca de aba primeiro e rola depois do render — rolar antes leva a um
    // alvo que ainda não existe na tela.
    if (id === "pendencias" && compAtiva >= INICIO_FOLHA_DIARIA) {
      setAba("sync");
      window.setTimeout(() => document.getElementById("pendencias-mensais")?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
      return;
    }
    if (id === "pendencias") {
      setAba("global");
      // O aviso de pendências mora DENTRO do "Resumo do mês", que recolhe e
      // guarda a escolha: sem abrir, o atalho rolava até uma seção vazia.
      setResumoAberto(true);
      window.setTimeout(() => document.getElementById("folha-geral")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      return;
    }
    setAba("sync");
    window.setTimeout(() => atualizacaoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
  // No modo "Só Salário" excluímos o tipo "Adiantamento" (a soma não duplica).
  const linhasConsideradas = useMemo(
    () => (comAdiantamento ? linhasColab : linhasColab.filter((l) => l.tipo !== "Adiantamento")),
    [linhasColab, comAdiantamento],
  );
  // Custo pago = o que foi pago À PESSOA. Exclui encargos (FGTS lançado), que são
  // custo da empresa, não pagamento ao colaborador.
  const custoPago = useMemo(() => linhasConsideradas.filter((l) => !TIPOS_ENCARGO.includes(l.tipo)).reduce((s, l) => s + l.valor, 0), [linhasConsideradas]);
  // FGTS real lançado para a pessoa (ex.: rescisão) — encargo, entra no custo real.
  const fgtsLancado = useMemo(() => linhasColab.filter((l) => l.tipo === "FGTS").reduce((s, l) => s + l.valor, 0), [linhasColab]);

  // Bruto = base dos encargos (Salário + Adiantamento), independente do toggle de
  // adiantamento. Faxina/extras entram no total pago, mas não nesta base.
  // Regras de encargo vivem em lib/encargos.ts (com testes) — aqui só o uso.
  const clt = idsClt.has(colabId);
  const enc = useMemo(() => calcularEncargos(clt ? linhasColab : [], fgtsLancado), [clt, linhasColab, fgtsLancado]);
  const { bruto, fgts, decimoTerceiro: prov13, ferias: provFerias, total: encargos } = enc;
  // O recebido sempre inclui adiantamento, mesmo sem uma reserva CLT.
  const recebido = useMemo(() => separarRecebido(linhasColab, TIPOS_ENCARGO), [linhasColab]);
  const custoReal = custoPago + encargos;
  const custoTotalColab = comEncargos ? custoReal : custoPago;
  const colabSel = d.colabById.get(colabId);

  // ---------- Seção 1b: histórico do colaborador (mês a mês) + acumulado ----------
  const historicoColab = useMemo(
    () => historicoRecebido(semCopias, colabId).map(x => ({ ...x, nome: compLabel(x.competencia) })),
    [semCopias, colabId],
  );

  // ---------- Seção 2: custos coletivos (rateio) ----------
  const totais = useMemo(
    () => totaisDoMes(planoContas, mapaClasse, compAtiva, nColab, vinculosSocio),
    [planoContas, mapaClasse, compAtiva, nColab, vinculosSocio],
  );
  const totalColetivo = totais.individual + totais.rateio;
  const divisor = rateioPorPessoa && nColab > 0 ? nColab : 1;

  // ---------- Seção 3: evolução mês a mês ----------
  const serie = useMemo(
    () => serieCustos(planoContas, mapaClasse, (c) => quantosNoQuadro(d.colaboradores, c, pagamentos as Pagamento[]), vinculosSocio),
    [planoContas, mapaClasse, d.colaboradores, pagamentos, vinculosSocio],
  );
  // Meses cujo plano existe mas não traz nenhuma conta de folha: a coluna
  // Individual mostra "—" e o quadro amarelo explica.
  const mesesSemFolhaNoPlano = useMemo(() => serie.filter((x) => x.semIndividual).map((x) => x.competencia), [serie]);
  /* O MÊS ABERTO É UM DESSES? A tabela da evolução já mostrava "—" para eles,
     mas os cartões do mesmo mês mostravam R$ 0,00 — a mesma tela dizendo
     "desconhecido" numa metade e "zero" na outra, e o cartão é o que se lê
     primeiro. Zero não é resultado. */
  const semFolhaNaComp = useMemo(() => mesesSemFolhaNoPlano.includes(compAtiva), [mesesSemFolhaNoPlano, compAtiva]);

  // ---------- Editor de classificação ----------
  // Contas societárias confidenciais (2.14.*) NUNCA aparecem no editor de
  // classificação — independentemente de já estarem classificadas — para que
  // ninguém (nem gestor) consiga jogá-las no rateio público.
  const folhasEditor = useMemo(
    () =>
      folhasDoMes(planoContas, compAtiva)
        .filter((p: ContaPlano) => !contaEhConfidencial(p, vinculosSocio))
        .sort((a: ContaPlano, b: ContaPlano) => b.valor - a.valor),
    [planoContas, compAtiva, vinculosSocio],
  );

  const definirClasse = (conta: ContaPlano, classe: ClasseCusto) => {
    if (contaEhConfidencial(conta, vinculosSocio)) return; // não reclassificar confidenciais
    // As classes vivem na numeração do CONTADOR. Conta que chegou do ERP com
    // código renumerado grava pela referência (equivaleA) — gravar pelo código
    // novo mudava a classe de OUTRA conta nos meses do contador (07/09/2026).
    const chave = conta.equivaleA ?? conta.codigo;
    const existente = classificacaoCustos.find((c: ClassificacaoConta) => c.codigo === chave);
    if (existente) classifColecao.atualizar(existente.id, { classe, nome: conta.nome });
    else classifColecao.criar({ codigo: chave, nome: conta.nome, classe });
  };

  /* Abre o modal de lançamento em modo "novo", SEMPRE limpo. O dia e as horas
     do lançamento anterior reaparecendo no próximo passariam despercebidos,
     porque o valor "parece certo" — e sairia hora extra no dia errado. */
  const abrirNovoLanc = () => {
    setLancEditId(null);
    setLancTipo("Comissão");
    setLancValor("");
    setLancDesc("");
    limparHoraExtra();
    setAddLanc(true);
  };

  /** Zera os campos da hora extra e repõe o salário do cadastro. */
  function limparHoraExtra() {
    setHeDia("");
    setHeDuracao("");
    setHePercentual("50");
    setHeDivisor(String(DIVISOR_MENSAL_PADRAO));
    // Vem do cadastro; quem não tem aparece vazio para o RH digitar.
    setHeSalario(d.colabById.get(colabId)?.salario ? String(d.colabById.get(colabId)!.salario) : "");
    setValorTocado(false);
  }

  // Abre o modal de lançamento em modo "edição" de um pagamento existente.
  const abrirEdicaoLanc = (p: Pagamento) => {
    setLancEditId(p.id);
    setLancTipo(p.tipo);
    setLancValor(String(p.valor));
    setLancDesc(p.descricao === "Lançamento manual" ? "" : (p.descricao ?? ""));
    limparHoraExtra();
    /* Na edição o valor já é o gravado: marcar como "tocado" impede que o
       recálculo o substitua e apague um bônus lançado semanas atrás. */
    setValorTocado(true);
    setAddLanc(true);
  };

  /* ---------- Hora extra: a conta ---------- */
  const ehLancHE = lancTipo === "Horas Extras";
  const colabDoLanc = d.colabById.get(colabId);
  // `null` = não entendi o que foi digitado (ver minutosDaDuracao). Diferente de
  // vazio, que é só "ainda não preencheu".
  const heMinutos = ehLancHE ? minutosDaDuracao(heDuracao) : null;
  // "2.500.38" (milhar + centavo no teclado numérico) virava 250038 e o
  // lançamento saía cem vezes maior. A mesma trava da folha variável.
  const heSalarioAmbiguo = !!heSalario.trim() && dinheiroAmbiguo(heSalario);
  const heSalarioNum = heSalarioAmbiguo ? 0 : valorDigitado(heSalario);
  // "+50%" quer dizer hora × 1,5. Percentual vazio ou impossível cai no padrão
  // em vez de zerar o valor calado.
  const hePctNum = valorDigitado(hePercentual);
  const heFator = Number.isFinite(hePctNum) && hePctNum >= 0 ? 1 + hePctNum / 100 : FATOR_HE_PADRAO;
  const heDivisorNum = valorDigitado(heDivisor) || DIVISOR_MENSAL_PADRAO;
  const heCalc = useMemo(
    () => calcularHoraExtra({ salario: heSalarioNum, minutos: heMinutos ?? 0, fator: heFator, divisor: heDivisorNum }),
    [heSalarioNum, heMinutos, heFator, heDivisorNum],
  );
  const heValido = ehLancHE && heMinutos != null && heMinutos > 0 && !heCalc.semSalario;

  /* Preenche o campo de valor com o que a conta deu — mas só enquanto o RH não
     tiver escrito nele. Sobrescrever o que a pessoa acabou de digitar seria
     exatamente o defeito que o pedido pediu para evitar ("tem horas que tem
     bônus"): ela põe 80,00, mexe no adicional para conferir, e os 80 somem. */
  useEffect(() => {
    if (!heValido || valorTocado) return;
    setLancValor(heCalc.valor.toFixed(2));
  }, [heValido, valorTocado, heCalc.valor]);

  // Quanto o valor no campo se afasta do calculado — o bônus, em número.
  const heDiferenca = heValido ? diferencaDoCalculo(valorDigitado(lancValor), heCalc.valor) : 0;

  // Lança/edita um pagamento manual para o colaborador no mês (preenche o que faltou na folha).
  const salvarLancamento = () => {
    if (dinheiroAmbiguo(lancValor)) return toast("Valor ambíguo. Escreva assim: 2.500,38", "erro");
    if (ehLancHE && heSalarioAmbiguo) return toast("Salário base ambíguo. Escreva assim: 2.500,38", "erro");
    const valor = valorDigitado(lancValor);
    if (!lancTipo) return toast("Escolha o tipo de pagamento.", "erro");
    /* Duração escrita de um jeito que não dá para entender NÃO pode virar
       lançamento: sem esta trava ela valeria zero minuto, e o pagamento sairia
       com o valor que estivesse no campo — ou R$ 0,00 — sem ninguém notar. */
    if (ehLancHE && heDuracao.trim() && heMinutos == null) {
      return toast('Não entendi as horas. Escreva como na planilha: "02:50".', "erro");
    }
    if (!valor || valor <= 0) return toast("Informe um valor maior que zero.", "erro");

    // Registrar as etapas do cálculo para permitir a verificação posterior dos adicionais.
    let descricao = lancDesc.trim();
    if (ehLancHE && heValido) {
      const partes = [
        `${minParaHora(heMinutos ?? 0)} de hora extra`,
        heDia ? `em ${formatDate(heDia)}` : null,
        `+${hePctNum.toLocaleString("pt-BR")}%`,
        // O divisor entra na descrição só quando não é o da casa: registrar
        // "220h" em todo lançamento vira ruído; registrar quando é OUTRO é o
        // que explica um valor diferente meses depois.
        heDivisorNum !== DIVISOR_MENSAL_PADRAO ? `jornada ${heDivisorNum}h` : null,
        `base ${formatBRL(heSalarioNum)}`,
        `calculado ${formatBRL(heCalc.valor)}`,
        heDiferenca !== 0 ? `${heDiferenca > 0 ? "+" : "−"}${formatBRL(Math.abs(heDiferenca))} à mão` : null,
      ].filter(Boolean);
      descricao = [descricao, partes.join(" · ")].filter(Boolean).join(" — ");
    }
    const emEdicao=pagamentos.find(p=>p.id===lancEditId);
    if(lancEditId && !emEdicao)return toast("O lançamento mudou. Reabra a ficha.","erro");
    const candidato:Pagamento={id:lancEditId||"",colaboradorId:colabId,competencia:compAtiva,tipo:lancTipo,
      valor:Math.round(valor*100)/100,dataPagamento:emEdicao?.dataPagamento||(ehLancHE && heDia ? heDia : compAtiva+"-20"),pagoEm:emEdicao?.pagoEm};
    const semelhantes=pagamentos.filter(p=>p.id!==lancEditId&&chaveSemelhante(p)===chaveSemelhante(candidato));
    if(semelhantes.some(p=>p.tipo===lancTipo&&(p.descricao||"").trim().toLowerCase()===(descricao||"Lançamento manual").trim().toLowerCase()))
      return toast("Já existe uma linha idêntica. Confira o original ou identifique o serviço distinto na descrição.","erro");
    if(semelhantes.length && !window.confirm("Há outro lançamento com a mesma pessoa, data e valor. Confirma que são serviços distintos?"))return;
    if(anterior(candidato,d.colabById.get(colabId)) && !window.confirm("Data anterior à admissão. Conferiu o comprovante e o período do serviço?"))return;
    if (lancEditId) {
      // Trocar o tipo de um título do ERP é uma decisão da casa: o ERP
      // classifica pela conta (documento de veículo em "2.1.1-Salário" virava
      // Salário e gerava FGTS/13º/férias). A marca faz a importação seguinte
      // respeitar a correção em vez de propor desfazê-la todo mês.
      const original = (pagamentos as Pagamento[]).find((p) => p.id === lancEditId);
      const trocouTipo = !!original && original.tipo !== lancTipo && ehDoMubi(original);
      pagamentosColecao.atualizar(lancEditId, {
        tipo: lancTipo,
        valor: Math.round(valor * 100) / 100,
        descricao: descricao || "Lançamento manual",
        ...(trocouTipo ? { tipoTravado: true } : {}),
      });
      toast(trocouTipo
        ? `Lançamento atualizado. O tipo "${lancTipo}" fica travado: a próxima importação não vai desfazê-lo.`
        : "Lançamento atualizado.");
    } else {
      pagamentosColecao.criar({
        colaboradorId: colabId,
        competencia: compAtiva,
        tipo: lancTipo,
        valor: Math.round(valor * 100) / 100,
        // Hora extra tem dia próprio; os demais caem no dia 15 como antes.
        // Dia que PERTENCE à competência escolhida pela régua 16→15 (dia 20):
        // dia 15 caía no mês anterior e a auditoria oferecia "corrigir" a
        // comissão de agosto para julho.
        dataPagamento: ehLancHE && heDia ? heDia : `${compAtiva}-20`,
        descricao: descricao || "Lançamento manual",
        // Pagamento em dinheiro não passa pelo ERP: sem esta marca, a prévia
        // da varredura listaria o lançamento como "fora do ERP" com o botão
        // de remover em massa ao lado — um clique apagaria dinheiro real.
        manual: true,
      });
      toast("Lançamento adicionado.");
    }
    setLancEditId(null);
    setAddLanc(false);
  };

  // Consulta pura sobre o mesmo universo de títulos usado no demonstrativo.
  // Trocar filtros do painel não dispara busca nem gravação do plano do ERP.
  const fonteGestao = useMemo<FonteGestao>(() => ({
    colaboradores: d.colaboradores, pagamentos: pagamentosDaEquipe, todos: pagamentos,
    nomeArea: d.nomeArea, nomeCargo: d.nomeCargo, nomeStatus: d.nomeStatus,
    contasGerais: mes => infoDoMes(mes).plano ? rateioGestao(planoContas, mapaClasse, mes, vinculosSocio) : [],
    parcial: mes => leitura.estado !== "pronta" || incompletas.has(mes) ||
      mes > hojeIso || !infoDoMes(mes).folha ||
      conferirCompetencia(mes, baixas, d.colaboradores).estado !== "completa" ||
      coberturaFolha(mes, d.colaboradores, semCopias, diaria?.find(r => r.competencia === mes)).parcial,
  }), [d, pagamentosDaEquipe, pagamentos, infoDoMes, planoContas, mapaClasse, vinculosSocio, leitura.estado, incompletas, hojeIso, baixas, semCopias, diaria]);

  // ---------- Guard (após os hooks) ----------
  if (!podeGerir(sessao)) {
    return (
      <EmptyState
        title="Acesso restrito"
        description="Esta área de custos de colaboradores é exclusiva da gestão (RH e gestores)."
        icon={<ShieldCheck className="h-10 w-10" />}
      />
    );
  }

  const semPlano = competencias.length === 0;
  const semRegistros = !pagamentos.length && !planoContas.length;
  const tituloVazio = semRegistros ? "Nenhuma competência com dados" : "Há registros sem competência válida";
  const textoVazio = semRegistros
    ? "Os dados da folha aparecerão aqui assim que a sincronização diária trouxer pagamentos."
    : "Confira as datas dos pagamentos e do plano de contas em Importação e conferência.";
  const aguardando = leitura.estado === "inicial" || leitura.estado === "lendo";
  const semVinculoNaBase = !provisoesMes.bruto && pagsDoMes.some(p => {
    const ficha = d.colabById.get(p.colaboradorId);
    return ficha && contratoDaFicha(ficha, d.nomeStatus(ficha.statusId)) === "A confirmar" &&
      (p.tipo === "Salário" || p.tipo === "Adiantamento");
  });
  const avisoLeitura = leitura.estado === "erro" ? (
    <div role="alert" className="my-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <div><strong>Não foi possível sincronizar os dados do RH.</strong>
        <p>{leitura.motivo}</p>
        {!semPlano && !leitura.semCopia && <p>Mostrando a cópia deste aparelho. Os valores podem estar desatualizados.</p>}
      </div>
      <button type="button" className="btn-outline" onClick={tentarSincronizarFinanceiro}>
        <RefreshCw className="h-4 w-4" /> Tentar sincronizar novamente
      </button>
    </div>
  ) : aguardando ? (
    <div role="status" className="my-4 flex items-center gap-3 rounded-xl border border-slate-200 p-5 text-sm font-medium">
      <RefreshCw className="h-5 w-5 animate-spin text-brand" /> Sincronizando dados do RH...
    </div>
  ) : null;
  if ((semPlano || leitura.semCopia) && avisoLeitura) {
    return <div><PageHeader title="Financeiro do RH" description="Pagamentos e plano de contas" />{avisoLeitura}</div>;
  }
  // A análise individual tem período próprio. O seletor da folha se mantém
  // junto ao demonstrativo mensal e segue compartilhado com as outras abas.
  const faixaCompetencia = (
    <div className="mb-4 space-y-2">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-3">
            <div className="min-w-0 flex-1">
              <FaixaMeses competencias={competenciasVisiveis} ativa={compAtiva} onEscolher={setComp} info={infoDoMes} hoje={hojeIso} />
            </div>
            {aba === "sync" && compAtiva && sinalResumo && (
              <button
                type="button"
                onClick={() => irParaSinal(sinalResumo.id)}
                title={sinalResumo.detalhe}
                className={"inline-flex h-10 shrink-0 items-center gap-1.5 self-start rounded-xl border px-3 text-xs font-medium transition lg:self-auto " + TOM_CLASSES[sinalResumo.tom]}
              >
                {sinalResumo.tom === "ok" ? <ShieldCheck className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                <span>{sinalResumo.rotulo}: {sinalResumo.valor}</span>
              </button>
            )}
          </div>
          {competenciasVisiveis.length > 0 && <LegendaMeses />}
          {aba === "global" && sessaoFinanceira && leitura.estado === "pronta" && (
            <CaixaEmpresa key={sessaoFinanceira} hoje={hojeFolha} esperada={esperada} sessao={sessaoFinanceira}
              mes={compAtiva} pagamentos={historicoEquipe} />
          )}
          {aba === "sync" && semSituacao && (
            <p role="status" className="text-xs text-amber-900">O RH tentará consultar a situação da rotina novamente.
              {diaria && " Os dados abaixo são da última leitura disponível."}</p>
          )}
          {aba === "sync" && diaria && situacao && (
            <details className={"rounded-xl border px-3 py-2 text-xs " + (situacao.alerta
              ? "border-amber-300 bg-amber-50 text-amber-950" : "border-slate-200 bg-white text-brand-ink")}>
              <summary className="cursor-pointer">
                <strong>Folha do Mubisys · todos os dias às 5h de Brasília</strong>
                {" · "}{semSituacao ? "Última leitura" : situacao.estado}{situacao.quando && " · última conclusão em " + situacao.quando}
                {diaria.length > 0 && <> · {situacao.concluidas} {situacao.concluidas === 1 ? "competência concluída" : "competências concluídas"} · {situacao.gravados} {situacao.gravados === 1 ? "alteração" : "alterações"} no conjunto · {situacao.revisar} para conferir · {situacao.abertos} em aberto</>}
              </summary>
              <p className="mt-2">Cada mês mostra as alterações da última consulta. Uma nova leitura pode confirmar pagamentos já registrados sem fazer novas gravações. A competência considera vencimentos do dia 16 ao dia 15 do mês seguinte.</p>
              {diaria.map(m => (
                <div key={m.competencia} className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-black/10 pt-2">
                  <span><strong>{compLabel(m.competencia)}</strong>{" · "}
                    {m.estado === "falha" ? "Consulta interrompida. Dados anteriores preservados."
                      : emAndamento(m) ? "Aguardando conclusão"
                      : <>
                          {m.resumo.atualizados === undefined ? <>{m.resumo.gravados} gravados</> :
                            <>{m.resumo.novos} novos · {m.resumo.atualizados} baixas atualizadas</>}
                          {" · "}{m.resumo.iguais} já registrados · {m.resumo.abertos} em aberto · {m.resumo.revisar} para conferir
                          {!!m.resumo.vincular && <strong> ({m.resumo.vincular} sem vínculo individual)</strong>}
                          {!!m.resumo.codigosSemVinculo && <span> · {m.resumo.codigosSemVinculo} códigos individuais a identificar</span>}
                        </>}
                  </span>
                  <button type="button" className="btn-outline" disabled={buscandoMubi || emAndamento(m)}
                    onClick={() => { setComp(m.competencia); setAba("sync"); setCompMubi(m.competencia); void buscarHistorico([m.competencia]); }}>
                    Conferir {compLabel(m.competencia)}
                  </button>
                </div>
              ))}
            </details>
          )}
          {aba === "sync" && podeGerir(sessao) && compAtiva >= INICIO_FOLHA_DIARIA && (
            <section id="pendencias-mensais" aria-label="Conferência da folha do mês"
              className={`rounded-xl border p-3 text-sm ${cobertura.parcial ? "border-amber-300 bg-amber-50 text-amber-950" : "border-slate-200 bg-white text-brand-ink"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong>{compLabel(compAtiva)} · {antesDaJanela ? "Período ainda não iniciado" : cobertura.parcial ? "Folha parcial" : "Pagamentos registrados"}</strong>
                  {antesDaJanela ? <p>Os vencimentos desta competência começam no dia 16.</p> :
                    <p>{cobertura.cobertas} de {cobertura.quadro} {cobertura.quadro === 1 ? "pessoa" : "pessoas"} do quadro com pagamento confirmado · {cobertura.pagos} {cobertura.pagos === 1 ? "pagamento" : "pagamentos"} à equipe</p>}
                </div>
                <button type="button" className="btn-outline" disabled={buscandoMubi || !!diaria?.some(m => m.competencia === compAtiva && emAndamento(m))}
                  onClick={() => { setCompMubi(compAtiva); setAba("sync"); void buscarHistorico([compAtiva]); }}>
                  Conferir {compLabel(compAtiva)} no Mubi
                </button>
              </div>
              {cobertura.parcial && (
                <p className="mt-1 text-xs">
                  A variação pode refletir dados incompletos. O custo pago considera apenas as baixas confirmadas e os lançamentos manuais ou de planilha válidos.
                  {cobertura.revisar > 0 && <> · {cobertura.revisar} títulos para conferir no Mubi</>}
                  {cobertura.abertos > 0 && <> · {cobertura.abertos} em aberto no Mubi</>}
                  {cobertura.indefinidos.length > 0 && <> · {cobertura.indefinidos.length} no RH sem confirmação da baixa</>}
                  {cobertura.pendentes > 0 && <> · {cobertura.pendentes} pendentes no RH</>}
                </p>
              )}
              {motivos.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5 text-xs" aria-label="Motivos para conferir no Mubi">
                {motivos.map(m => <span key={m} className="rounded-md border border-amber-300 bg-white/70 px-2 py-1">{m}</span>)}
              </div>}
              {!antesDaJanela && cobertura.semBaixa.length > 0 && (
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer font-semibold">{cobertura.semBaixa.length} pessoas sem baixa confirmada neste mês</summary>
                  <p className="my-2">Confira o vínculo, a data de admissão e eventuais afastamentos ou saídas. Clique em uma pessoa para ver a ficha financeira.</p>
                  <div className="flex flex-wrap gap-1.5">
                    {cobertura.semBaixa.map(c => (
                      <button type="button" key={c.id} className="rounded-md border border-amber-300 bg-white px-2 py-1 text-left text-brand-ink hover:underline"
                        onClick={() => { setMostrarInativos(true); setColabId(c.id); setAba("custos"); }}>
                        {c.nome} · ID {idDaPessoa(c) ?? "a conferir"}
                      </button>
                    ))}
                  </div>
                </details>
              )}
            </section>
          )}
        </div>
  );

  return (
    <div>
      <PageHeader
        title="Financeiro do RH"
        className="gc-head"
      >
        {sessaoFinanceira && aba !== "dashboards" && !reuniao && <button className="btn-secondary" onClick={()=>setAba("dashboards")}>Dashboards</button>}
        <label>Área financeira
          <select value={aba} disabled={(aba === "gestao" || aba === "dashboards") && reuniao} onChange={e=>setAba(e.target.value)}>
            <option value="gestao">Painel de gestão</option>
            {sessaoFinanceira && <option value="dashboards">Dashboards</option>}
            <option value="global">Caixa e folha</option>
            <option value="custos">Por pessoa</option>
            <option value="adicionais">Adicionais do ano</option>
            <option value="encargos">Reservas estimadas</option>
            {ehMaster(sessao) && <option value="societarias">Pagamentos societários</option>}
            <option value="relatorios">Relatórios financeiros</option>
            <option value="sync">Importação e conferência</option>
            <option value="viagens">Viagens e diárias</option>
          </select>
        </label>
      </PageHeader>

      {avisoLeitura}


      <div aria-live="polite" className="mb-3">
            {varrendo && (
              <div className="rounded-lg border border-brand-200 bg-brand-50/50 px-3 py-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-brand-ink">
                    Consultando o Mubi · {varrendo.feitos} de {varrendo.total} mês(es)
                    {varrendo.onde ? ` · ${varrendo.onde}` : ""}
                  </p>
                  <button className="btn-ghost h-7 px-2 py-0 text-xs text-red-600"
                    onClick={() => { cancelarVarreduraRef.current = true; }}>
                    Parar
                  </button>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white">
                  <div className="h-full rounded-full bg-brand transition-all"
                    style={{ width: `${varrendo.total ? (varrendo.feitos / varrendo.total) * 100 : 0}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Ao parar, somente os meses lidos por inteiro entram na prévia.
                </p>
              </div>
            )}
            {buscandoMubi && !varrendo && (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                Cada página do Mubisys costuma levar de 30 segundos a 1 minuto.
                {paginaFolhaEmBusca && ` Páginas consultadas: ${paginaFolhaEmBusca}.`}
              </p>
            )}
            {erroMubi && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              <p>{erroMubi}</p>
              {repetirMeses.length > 0 && <button type="button" className="btn-outline" disabled={buscandoMubi}
                onClick={() => void buscarHistorico(repetirMeses)}>Tentar de novo · {repetirMeses.length} mês(es)</button>}
            </div>}
      </div>
      {aba === "dashboards" ? (
        !sessaoFinanceira ? <p role="status">A consulta gerencial exige acesso do RH.</p> :
        !compAtiva || !competencias.length ? <EmptyState title={tituloVazio} description={textoVazio}/> :
        <Suspense fallback={<p role="status">Carregando dashboards…</p>}>
          <Dashboards fonte={fonteGestao} historico={historicoEquipe} sessao={sessaoFinanceira} master={ehMaster(sessao)}
            comp={compAtiva} competencias={competencias} hoje={hojeFolha} esperada={esperada} diaria={diaria}
            leitura={leitura.estado} falha={semSituacao} nomeNivel={d.nomeNivel}
            abrirFicha={id=>{setMostrarInativos(true);setColabId(id);setAba("custos")}} abrirAba={setAba}
            escolher={setComp} ocultar={setReuniao} oculto={reuniao}/>
        </Suspense>
      ) : aba === "gestao" ? (
        !sessaoFinanceira ? <p role="status">A consulta gerencial exige acesso do RH.</p> :
        !compAtiva || !competencias.length ? <EmptyState title={tituloVazio} description={textoVazio}/> :
        <GestaoCustos verAdicionais={sessao?.perfil==="ADMIN_RH"} key={sessaoFinanceira + ":" + localizacao.key} visaoInicial={visaoInicial} fonte={fonteGestao} comp={compAtiva} competencias={competencias}
          escolher={setComp} sessao={sessaoFinanceira} esperada={esperada} hoje={hojeFolha}
          historico={historicoEquipe} rodada={rodadaDoMes} leitura={leitura.estado} falha={semSituacao}
          plano={infoDoMes(compAtiva).plano} abrirAba={setAba} reuniao={reuniao} aoOcultar={setReuniao}
          abrirFicha={id=>{setMostrarInativos(true);setColabId(id);setAba("custos");}}/>
      ) : <Tabs
        navegacao="abas"
        antesDoPainel={aba !== "viagens" && aba !== "adicionais" && aba !== "custos" && faixaCompetencia}
        envolverAbas={lista => (
          <BarraFinanceira aba={aba}>
            {aba !== "sync" && aba !== "viagens" && aba !== "adicionais" && !reuniao && sessaoFinanceira && compAtiva >= INICIO_FOLHA_DIARIA && (
              <ResumoAutomatico mes={compAtiva} cobertura={cobertura} pago={pagoMes} rodada={rodadaDoMes}
                esperada={esperada} inicial={aguardando || !diaria} falha={semSituacao || leitura.estado === "erro"}
                parcial={parcial} antesDaJanela={antesDaJanela} onAbrirTotal={abrirPagoDaFolha} />
            )}
            {lista}
          </BarraFinanceira>
        )}
        ativa={aba}
        aoMudar={setAba}
        abas={[
          {
            id: "global",
            label: "Caixa e folha",
            icon: <Layers className="h-4 w-4" />,
            conteudo: semPlano ? (
              <EmptyState
                title={tituloVazio}
                description={textoVazio}
                icon={<Layers className="h-10 w-10" />}
              />
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-slate-500">Custos da equipe e rateio de {compLabelLongo(compAtiva)}</p>
                  <button type="button" className="btn-outline" onClick={() => setEditorAberto(true)}>
                    <Settings2 className="h-4 w-4" /> Classificar contas
                  </button>
                </div>
                {/* ---------- Placar executivo do mês ----------
                    Pago, provisões, o estimado e a variação — com QUEM explica a
                    variação. "+33,5%" sozinho assusta; "diárias e horas extras
                    explicam 91%" é uma decisão. */}
                {pagsDoMes.length > 0 && (() => {
                  const dlt = variacao.delta;
                  const sobe = dlt > 0;
                  const pct = variacao.pct != null ? `${sobe ? "+" : ""}${(variacao.pct * 100).toFixed(1).replace(".", ",")}%` : null;
                  const motores = variacao.motores
                    .filter((m) => Math.sign(m.delta) === Math.sign(dlt))
                    .slice(0, variacao.quantosMaiores)
                    .map((m) => `${m.tipo} ${m.delta > 0 ? "+" : "−"}${formatBRL(Math.abs(m.delta))}`)
                    .join(", ");
                  const parcela = variacao.parcelaDosMaiores != null ? ` explicam ${Math.round(variacao.parcelaDosMaiores * 100)}%` : "";
                  const cautela = conferencia.estado !== "completa" || anteriorIncompleto ? " · mês incompleto, ler com cautela" : "";
                  const hintVar = !variacao.temAnterior
                    ? "Sem mês anterior com folha para comparar"
                    : dlt === 0
                      ? "Igual ao mês anterior"
                      : `${pct ? pct + " · " : ""}${motores}${parcela}${cautela}`;
                  const todosMotores = variacao.motores.map((m) => `${m.tipo}: ${m.delta > 0 ? "+" : "−"}${formatBRL(Math.abs(m.delta))}`).join("\n");
                  return (
                    <div className="mb-6 rh-stats">
                      <StatCard
                        label="Pago à equipe"
                        value={parcial && !cobertura.pagos ? "Sem baixa" : formatBRL(pagoMes)}
                        accent="brand"
                        icon={<Wallet className="h-4 w-4" />}
                        hint={fgtsLancadoMes ? "Pago às pessoas — sem o FGTS lançado" : "Pago às pessoas"}
                        onClick={abrirPagoDaFolha}
                      />
                      <StatCard
                        label="Provisões estimadas"
                        onClick={semVinculoNaBase || (parcial && !cobertura.pagos) ? undefined : () => abrirDetalheEstimado("provisoes")}
                        value={semVinculoNaBase ? "A confirmar" : parcial && !cobertura.pagos ? "—" : formatBRL(provisoesMes.total - fgtsLancadoMes)}
                        accent="blue"
                        icon={<ShieldCheck className="h-4 w-4" />}
                        hint={semVinculoNaBase ? "Sem base CLT confirmada para reservas" : `FGTS 8% + 13º + férias sobre ${formatBRL(provisoesMes.bruto)} (salário + adiantamento apenas de CLT)`}
                        title="Estimativa. Hora extra, comissão, diária e demais verbas não entram nesta base — decisão de 07/2026."
                      />
                      <StatCard
                        label="Custo estimado c/ provisões"
                        onClick={parcial && !cobertura.pagos ? undefined : () => abrirDetalheEstimado("estimado")}
                        value={parcial && !cobertura.pagos ? "Sem baixa" : formatBRL(pagoMes + provisoesMes.total)}
                        accent="gold"
                        icon={<Coins className="h-4 w-4" />}
                        hint={semVinculoNaBase ? "Parcial. Faltam vínculos para estimar as reservas." : fgtsLancadoMes ? `Pago + reservas CLT + ${formatBRL(fgtsLancadoMes)} de FGTS lançado` : "Pago + reservas CLT"}
                      />
                      <StatCard
                        label={variacao.compAnterior ? `Contra ${compLabel(variacao.compAnterior)}` : "Contra o mês anterior"}
                        value={semComparacao ? "Base parcial" : variacao.temAnterior ? `${sobe ? "+" : dlt < 0 ? "−" : ""}${formatBRL(Math.abs(dlt))}` : "—"}
                        accent={semComparacao ? "blue" : sobe ? "gold" : "green"}
                        icon={semComparacao ? <RefreshCw className="h-4 w-4" /> : sobe ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                        hint={semComparacao ? "O RH compara os meses assim que os dois estiverem completos." : hintVar}
                        title={!semComparacao && todosMotores ? `Variação por tipo:\n${todosMotores}` : undefined}
                      />
                    </div>
                  );
                })()}

          {/* ===================== SEÇÃO 1 — folha geral do mês (todos) ===================== */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <Users className="h-5 w-5 text-brand" />
              <h2 id="folha-geral" className="scroll-mt-20 text-base font-semibold text-brand-ink">Folha geral do mês</h2>
            </div>

            {/* O que sai para sócio aparece, mas separado: é despesa
                societária, não folha. Sem esta linha o dinheiro sumiria da vista
                ao ser tirado dos totais da equipe. */}
            {/* SÓ O MASTER VÊ O TOTAL. A porta de dados já corta os lançamentos
                de Arrendamento/Retirada para quem não é master — mas o que sai
                para um sócio com OUTRO tipo (plano de saúde, por exemplo)
                chegava, e esta linha somava tudo num número visível. Para quem
                não é master esse dinheiro nunca entrou nos totais da folha,
                então nada "some da vista": ele simplesmente não é dessa
                pessoa. Pendência aberta desde 07/09/2026. */}
            {ehMaster(sessao) && pagsSocietariosDoMes.length > 0 && (
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Direção · despesa societária</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {pagsSocietariosDoMes.length} lançamento(s) de sócio em {compLabelLongo(compAtiva)}. Fora da folha, fora da base de FGTS/13º/férias e fora do custo por colaborador. O detalhe está na aba Pagamentos societários.
                  </p>
                </div>
                <p className="text-xl font-semibold tabular-nums text-slate-700">{formatBRL(totalSocietarioMes)}</p>
              </div>
            )}

            <Card aberto={resumoAberto} onAlternar={() => setResumoAberto((v: boolean) => !v)}>
              <CardHeader
                title="Resumo do mês"
                subtitle={`Todos os colaboradores · ${compLabelLongo(compAtiva)}`}
                icon={<CalendarDays className="h-5 w-5" />}
                action={
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => irMes(-1)}
                      disabled={idxComp <= 0}
                      className="btn-outline h-9 w-9 shrink-0 p-0 disabled:opacity-40"
                      aria-label="Mês anterior"
                      title="Mês anterior"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="px-1 text-sm font-medium tabular-nums text-slate-700">{compLabelLongo(compAtiva)}</span>
                    <button
                      type="button"
                      onClick={() => irMes(1)}
                      disabled={idxComp < 0 || idxComp >= competencias.length - 1}
                      className="btn-outline h-9 w-9 shrink-0 p-0 disabled:opacity-40"
                      aria-label="Próximo mês"
                      title="Próximo mês"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                }
              />
              <CardBody>
                {conferencia.estado !== "completa" && (
                  <details className="mb-3 text-sm text-slate-600">
                    <summary className="cursor-pointer">Entender a cobertura do mês</summary>
                  <div
                    className={
                      "mb-4 rounded-xl border p-3 " +
                      (conferencia.estado === "incompleta"
                        ? "border-amber-200 bg-amber-50/60"
                        : "border-sky-200 bg-sky-50/60")
                    }
                  >
                    <div className="flex items-start gap-2.5">
                      {conferencia.estado === "incompleta" ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      ) : (
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className={"text-sm font-semibold " + (conferencia.estado === "incompleta" ? "text-amber-900" : "text-sky-900")}>
                          {conferencia.titulo}
                        </p>
                        <p className={"mt-0.5 text-xs " + (conferencia.estado === "incompleta" ? "text-amber-800" : "text-sky-800")}>
                          {conferencia.detalhe}
                        </p>
                        {/* Nome, não contagem: "3 pessoas" não diz a quem ir
                            perguntar. Até 8, cada nome abre a ficha; acima
                            disso vira um clique só, senão o aviso vira parede
                            de nomes justo no mês em que falta a folha toda. */}
                        {conferencia.semSalario.length > 0 && (
                          <p className="mt-1.5 flex flex-wrap gap-1">
                            {conferencia.semSalario.length <= 8 ? (
                              conferencia.semSalario.map((s) => (
                                <button
                                  key={s.id}
                                  type="button"
                                  onClick={() => {
                                    const c = d.colabById.get(s.id);
                                    if (c) drill.abrir("Sem salário nesta competência", [c], compLabelLongo(compAtiva));
                                  }}
                                  className={
                                    "rounded-full border px-2 py-0.5 text-[11px] hover:brightness-95 " +
                                    (conferencia.estado === "incompleta"
                                      ? "border-amber-300 bg-white/70 text-amber-900"
                                      : "border-sky-300 bg-white/70 text-sky-900")
                                  }
                                  title="Ver a ficha"
                                >
                                  {s.nome}
                                </button>
                              ))
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  drill.abrir(
                                    "Sem salário nesta competência",
                                    conferencia.semSalario
                                      .map((s) => d.colabById.get(s.id))
                                      .filter((c): c is Colaborador => !!c),
                                    compLabelLongo(compAtiva),
                                  )
                                }
                                className={
                                  "rounded-full border px-2 py-0.5 text-[11px] hover:brightness-95 " +
                                  (conferencia.estado === "incompleta"
                                    ? "border-amber-300 bg-white/70 text-amber-900"
                                    : "border-sky-300 bg-white/70 text-sky-900")
                                }
                              >
                                Ver as {conferencia.semSalario.length} pessoas
                              </button>
                            )}
                          </p>
                        )}
                        {conferencia.estado === "incompleta" && (
                          <button
                            type="button"
                            className="btn-outline mt-2 h-8 px-2.5 text-xs"
                            onClick={() => void buscarHistorico()}
                            disabled={buscandoMubi}
                            title="Varre o histórico do Mubisys e mostra a prévia antes de gravar"
                          >
                            <History className="h-3.5 w-3.5" /> Puxar histórico do ERP
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  </details>
                )}

                {/* Folha lançada antes de o contador mandar a planilha do mês:
                    o rateio e os encargos ficam em zero e isso tem de estar
                    escrito — zero sem explicação passa por número real. */}
                {semPlanoNaComp && (
                  <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <p className="text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">Sem plano de contas em {compLabelLongo(compAtiva)}.</span>{" "}
                      A folha por pessoa está aqui normalmente; o rateio, os encargos e o Custo Global ficam indisponíveis — não zerados — até o plano deste mês chegar do Mubisys, o que acontece sozinho ao abrir o mês.
                    </p>
                  </div>
                )}

                {pagsDoMes.length === 0 ? (
                  <EmptyState
                    title="Sem pagamentos confirmados neste mês"
                    description="Não há folha lançada nesta competência."
                    icon={<Coins className="h-8 w-8" />}
                  />
                ) : (
                  <div className="space-y-5">
                    {/* Cards em cima e as despesas em linha embaixo (pedido do
                        responsável, 07/09/2026): os quatro números primeiro, a lista
                        por tipo na largura toda — cabe mais e lê melhor. */}
                    {/* Destaques do mês */}
                    <div className="rh-stats">
                      <StatCard label="Total pago no mês" value={formatBRL(totalMes)} accent="brand" icon={<Wallet className="h-4 w-4" />} hint="Ver composição por pessoa" onClick={abrirTotalDaFolha} />
                      <StatCard
                        label="Colaboradores pagos"
                        value={pessoasNoMes}
                        accent="blue"
                        icon={<Users className="h-4 w-4" />}
                        hint="Com lançamento no mês"
                        title="Ver quem recebeu neste mês"
                        onClick={() => drill.abrir("Colaboradores pagos", colabsPagosNoMes, `${pessoasNoMes} com lançamento em ${compLabelLongo(compAtiva)}`)}
                      />
                      <StatCard
                        label="Média por colaborador"
                        value={pessoasNoMes ? formatBRL(totalMes / pessoasNoMes) : "—"}
                        accent="gold"
                        icon={<Coins className="h-4 w-4" />}
                        hint="Total ÷ pagos"
                        title="Ver quem entra no divisor da média"
                        onClick={() => drill.abrir("Média por colaborador", colabsPagosNoMes, `${formatBRL(totalMes)} ÷ ${pessoasNoMes} pago(s) em ${compLabelLongo(compAtiva)}`)}
                      />
                      <StatCard label="Tipos de pagamento" value={linhasMes.length} accent="green" icon={<ReceiptText className="h-4 w-4" />} hint="Categorias no mês" />
                    </div>
                    {/* Tabela por tipo (mês inteiro) */}
                    <div className="overflow-x-auto rounded-xl border border-slate-200/70">
                      <table className="w-full">
                        <thead className="border-b border-slate-100 bg-slate-50/50">
                          <tr>
                            <th className="th">Tipo de pagamento</th>
                            <th className="th">Parte do mês</th>
                            <th className="th text-right">Valor</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {linhasMes.map((l) => (
                            /* Detalhar os pagamentos desta verba. */
                            <tr key={l.tipo} className="cursor-pointer hover:bg-slate-50/60" onClick={() => abrirDrillTipo(l.tipo)} title={`Ver quem recebeu ${l.tipo}`}>
                              <td className="td">
                                <span className="flex items-center gap-2">
                                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: corDoTipo(l.tipo) }} />
                                  {l.tipo}
                                </span>
                              </td>
                              {/* A régua de % (pedido do responsável, 07/09/2026): a composição
                                  do mês num relance — o que está pesando salta aos olhos. */}
                              <td className="td w-56">
                                <span className="flex items-center gap-2">
                                  <span className="h-1.5 flex-1 rounded-full bg-slate-100" aria-hidden="true">
                                    <span className="block h-1.5 rounded-full" style={{ width: `${Math.max(0, Math.min(100, totalMes > 0 ? (l.valor / totalMes) * 100 : 0))}%`, backgroundColor: corDoTipo(l.tipo) }} />
                                  </span>
                                  <span className="w-11 text-right text-xs tabular-nums text-slate-500">{totalMes > 0 ? `${((l.valor / totalMes) * 100).toFixed(1).replace(".", ",")}%` : "—"}</span>
                                </span>
                              </td>
                              <td className="td text-right font-medium text-slate-800">{formatBRL(l.valor)}</td>
                            </tr>
                          ))}
                          <tr className="relative bg-slate-50/60 hover:bg-slate-100">
                            <th scope="row" className="td text-left font-semibold text-brand-ink">Total pago no mês</th>
                            <td className="td text-right text-xs text-slate-500">100%</td>
                            <td className="td p-0 text-right">
                              <button type="button" aria-haspopup="dialog" onClick={abrirTotalDaFolha}
                                aria-label={`Total pago no mês, ${formatBRL(totalMes)}. Ver valores por pessoa`}
                                className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap px-2 font-semibold text-brand underline underline-offset-2 after:absolute after:inset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                                {formatBRL(totalMes)} <ChevronRight className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                  </div>
                )}

                {/* No quadro do mês e SEM lançamento nenhum. O aviso acima só
                    pega quem tem adiantamento sem salário; quem não tem nada
                    passava batido — junho/2026 tinha 8 pessoas assim. */}
                {faltantes.some((f) => f.semLancamento) && (
                  <div className="mt-4 rounded-xl border border-red-200 bg-red-50/60 p-3">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-red-900">
                          {faltantes.filter((f) => f.semLancamento).length} pessoa(s) do quadro de {compLabelLongo(compAtiva)} sem baixa confirmada
                        </p>
                        <p className="mt-0.5 text-xs text-red-800">
                          Estas fichas estão no quadro do mês pelo cadastro. Confira títulos pendentes, datas e vínculos no Mubi antes de concluir que faltou pagamento.
                        </p>
                        <p className="mt-1.5 flex flex-wrap gap-1">
                          {faltantes.filter((f) => f.semLancamento).map((f) => (
                            <button
                              key={f.colaborador.id}
                              type="button"
                              onClick={() => drill.abrir("Sem baixa confirmada nesta competência", [f.colaborador], compLabelLongo(compAtiva))}
                              className="rounded-full border border-red-300 bg-white/70 px-2 py-0.5 text-[11px] text-red-900 hover:brightness-95"
                              title={f.semDataAdmissao ? "Sem data de admissão no cadastro — a presença é presumida" : "Ver a ficha"}
                            >
                              {f.colaborador.nome} · ID {idDaPessoa(f.colaborador) ?? "a conferir"}{f.semDataAdmissao ? " · sem data de admissão" : ""}
                            </button>
                          ))}
                        </p>
                        {recebeuForaDoQuadro.length > 0 && (
                          <p className="mt-2 text-[11px] text-red-800/80">
                            Recebeu neste mês sem estar no quadro dele (acerto de quem saiu, ou cadastro sem a data certa): {recebeuForaDoQuadro.map((c) => c.nome + " · ID " + (idDaPessoa(c) ?? "a conferir")).join(", ")}.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

              </CardBody>
            </Card>
          </section>

          {/* ===================== SEÇÃO 2 ===================== */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <Layers className="h-5 w-5 text-brand" />
              <h2 className="text-base font-semibold text-brand-ink">Custos coletivos (rateio para todos)</h2>
            </div>

            {totalColetivo === 0 ? (
              /* Zero aqui tem duas causas e só uma se resolve classificando
                 contas. Sem o plano do contador, mandar a pessoa "classificar"
                 é mandar procurar o que não existe — e o zero parecia resultado. */
              semPlanoNaComp ? (
                /* Sem cartão vazio com botão (pedido do responsável, 07/09/2026): o
                   plano vem sozinho do Mubisys ao abrir o mês. Se não veio, a
                   linha diz, e o chip lá em cima leva a Importação e conferência. */
                <p className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <RefreshCw className={"h-4 w-4 shrink-0 text-slate-400" + (buscandoPlano ? " animate-spin" : "")} />
                  <span>
                    {buscandoPlano
                      ? `${buscandoPlano} O rateio aparece assim que ele chegar.`
                      : `Sem plano de contas em ${compLabelLongo(compAtiva)} ainda. Ele é trazido do Mubisys sozinho ao abrir o mês; se não veio, tente em Importação e conferência.`}
                  </span>
                </p>
              ) : (
                <p className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <Layers className="h-4 w-4 shrink-0 text-slate-400" />
                  <span><span className="font-medium text-slate-700">Sem custos classificados nesta competência.</span> Use “Classificar contas” para marcar contas como individual ou rateio.</span>
                </p>
              )
            ) : (
              <div className="space-y-4">
                {/* O "—" tem de vir com o porquê, senão vira defeito de tela. */}
                {semFolhaNaComp && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    <b>O plano de {compLabelLongo(compAtiva)} veio sem a folha.</b> Nenhuma conta deste mês cai no custo individual das pessoas,
                    então o individual e o total aparecem como “—”, e não como R$ 0,00. O rateio abaixo é real. A folha por pessoa não depende
                    disto — ela está em “Financeiro do RH”, que lê os pagamentos.
                  </p>
                )}
                <div className="rh-stats">
                  <StatCard
                    label="Custo médio / colaborador"
                    value={semFolhaNaComp ? "—" : formatBRL(nColab > 0 ? totais.individual / nColab : 0)}
                    hint={semFolhaNaComp ? "O plano deste mês veio sem a folha" : `Individual ÷ ${nColab} ativos`}
                    accent="brand"
                    icon={<Users className="h-4 w-4" />}
                    title="Ver os ativos que entram no divisor"
                    /* A MESMA RESPOSTA NOS DOIS LADOS DO CLIQUE: o cartão diz
                       "—" e a descrição do modal dizia "Individual R$ 0,00" —
                       zero apresentado como resultado no mesmo clique em que a
                       tela acabou de dizer que não sabe. */
                    onClick={() => drill.abrir("Colaboradores ativos", ativosOrdenados, semFolhaNaComp
                      ? `${nColab} ativo(s) — o individual deste mês não veio no plano`
                      : `Individual ${formatBRL(totais.individual)} ÷ ${nColab} ativo(s)`)}
                  />
                  <StatCard
                    label="Total custos de colaboradores"
                    value={semFolhaNaComp ? "—" : formatBRL(totalColetivo)}
                    hint={semFolhaNaComp ? `Só o rateio veio: ${formatBRL(totais.rateio)}` : "Individual + rateio"}
                    accent="gold"
                    icon={<Wallet className="h-4 w-4" />}
                  />
                  {/* Clicar troca a tabela de contas de rateio para a visão por pessoa (clicar de novo volta). */}
                  <StatCard
                    label="Rateio por colaborador"
                    value={formatBRL(totais.rateioPorColab)}
                    hint={`Rateio ÷ ${nColab} ativos`}
                    accent="green"
                    icon={<Coins className="h-4 w-4" />}
                    title="Mostrar as contas de rateio por colaborador"
                    ativo={rateioPorPessoa}
                    onClick={() => setRateioPorPessoa((v) => !v)}
                  />
                </div>

                <Card>
                  <CardHeader title="Individual × Rateio" subtitle={compLabelLongo(compAtiva)} icon={<Coins className="h-5 w-5" />} />
                  <CardBody>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-slate-600">
                        <span className="h-2.5 w-2.5 rounded-full bg-brand" /> Individual {semFolhaNaComp ? "—" : formatBRL(totais.individual)}
                      </span>
                      <span className="flex items-center gap-2 text-slate-600">
                        Rateio {formatBRL(totais.rateio)} <span className="h-2.5 w-2.5 rounded-full bg-gold" />
                      </span>
                    </div>
                    {/* Sem o individual, a divisão não é "0% individual": é uma
                        conta que não dá para fazer. A barra some com a régua. */}
                    {!semFolhaNaComp && <Progress value={totalColetivo > 0 ? (totais.individual / totalColetivo) * 100 : 0} />}
                    <p className="mt-2 text-xs text-slate-400">
                      {semFolhaNaComp
                        ? "O plano deste mês não trouxe conta de folha, então a divisão individual × rateio não dá para fazer — não é 0% individual, é desconhecido."
                        : totalColetivo > 0
                        ? `${Math.round((totais.individual / totalColetivo) * 100)}% individual · ${Math.round((totais.rateio / totalColetivo) * 100)}% rateio`
                        : "Sem custos no período."}
                    </p>
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader
                    title="Contas de rateio"
                    subtitle="Custos coletivos divididos entre todos os colaboradores ativos."
                    icon={<Layers className="h-5 w-5" />}
                    action={
                      <SegToggle
                        opcoes={[
                          { v: false, label: "Total" },
                          { v: true, label: "Por colaborador" },
                        ]}
                        valor={rateioPorPessoa}
                        onChange={setRateioPorPessoa}
                      />
                    }
                  />
                  <CardBody className="p-0">
                    {totais.contasRateio.length === 0 ? (
                      <p className="p-4 text-sm text-slate-500">
                        <span className="font-medium text-slate-700">Nenhuma conta de rateio.</span> Classifique contas como “Rateio para todos” no editor.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="border-b border-slate-100 bg-slate-50/50">
                          <tr>
                            <th className="th">Conta</th>
                            <th className="th text-right">{rateioPorPessoa ? "Por colaborador" : "Valor"}</th>
                            <th className="th text-right">% do total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {totais.contasRateio.map((c: ContaPlano) => (
                            <tr key={c.codigo} className="transition hover:bg-slate-50/60">
                              <td className="td">
                                <span className="font-medium text-slate-800">{c.nome}</span>
                                <span className="ml-2 text-xs text-slate-400">{c.codigo}</span>
                              </td>
                              <td className="td text-right font-medium text-slate-800">{formatBRL(c.valor / divisor)}</td>
                              <td className="td text-right text-slate-500">
                                {totalColetivo > 0 && !semFolhaNaComp ? `${((c.valor / totalColetivo) * 100).toFixed(1)}%` : "—"}
                              </td>
                            </tr>
                          ))}
                          <tr className="bg-slate-50/60">
                            <td className="td font-semibold text-brand-ink">Total de rateio</td>
                            <td className="td text-right font-semibold text-brand-ink">{formatBRL(totais.rateio / divisor)}</td>
                            <td className="td text-right text-slate-500">
                              {totalColetivo > 0 && !semFolhaNaComp ? `${((totais.rateio / totalColetivo) * 100).toFixed(1)}%` : "—"}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                      </div>
                    )}
                  </CardBody>
                </Card>
              </div>
            )}
          </section>

          {/* ===================== evolução mês a mês ===================== */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-brand" />
              <h2 className="text-base font-semibold text-brand-ink">Evolução mês a mês</h2>
            </div>
            <Card idPersistencia="custos:evolucao">
              <CardHeader
                title="Custo da folha por mês"
                subtitle="Individual + rateio do plano de contas em cada competência, com o custo médio por colaborador ativo. Clique num mês para abri-lo."
                icon={<TrendingUp className="h-5 w-5" />}
                action={mesesSemFolhaNoPlano.length > 0 ? <Badge variant="warning">{mesesSemFolhaNoPlano.length} mês(es) sem folha no plano</Badge> : undefined}
              />
              <CardBody>
                {/* O PLANO DESTES MESES NÃO TEM FOLHA — e "—" sozinho não
                    explica por quê. O plano do contador vai até junho/2026; de
                    julho em diante o que existe veio do ERP e não trouxe conta
                    de salário nem de adiantamento. */}
                {mesesSemFolhaNoPlano.length > 0 && (
                  <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
                    <p className="font-semibold">O plano de {mesesSemFolhaNoPlano.map(compLabel).join(", ")} veio sem a folha.</p>
                    <p className="mt-1 text-xs text-amber-800">
                      Esses meses têm plano de contas, mas nenhuma conta cai no custo individual das pessoas — por isso a coluna mostra “—”, e não R$ 0,00, e o mês fica fora do total, da média e do gráfico. Duas causas possíveis: a busca do ERP não trouxe as contas de folha, ou trouxe e elas ainda não têm classe (Classificação, na aba Importação e conferência). A folha real por pessoa não depende disto: ela está na aba “Financeiro do RH”, que lê os pagamentos.
                    </p>
                  </div>
                )}
                <HistoricoMensal
                  // Mês cujo plano veio sem a folha entra na lista com a marca
                  // e fica fora do total, da média e do gráfico.
                  pontos={serie.map((x) => ({ competencia: x.competencia, valor: x.individual + x.rateio, incompleto: x.semIndividual }))}
                  selecionada={compAtiva}
                  onSelecionar={setComp}
                  rotuloValor="Custo do mês"
                  rotuloTotal="Custo do período"
                  altura={280}
                  colunas={[
                    // Mês cujo plano veio sem folha mostra "—", não R$ 0,00: o
                    // custo individual não é zero, é desconhecido.
                    { rotulo: "Individual", valorDe: (c) => { const x = serie.find((y) => y.competencia === c); return !x || x.semIndividual ? null : x.individual; } },
                    { rotulo: "Rateio", valorDe: (c) => serie.find((x) => x.competencia === c)?.rateio ?? null },
                    { rotulo: "Médio / colab.", valorDe: (c) => { const x = serie.find((y) => y.competencia === c); return !x || x.semIndividual ? null : x.medioIndividual; }, destaque: true },
                  ]}
                  vazio={<p className="text-sm text-slate-500">Sem histórico. Importe mais competências do plano de contas para ver a evolução.</p>}
                />
              </CardBody>
            </Card>
          </section>
                <CustoGlobalFuncionarios pagamentos={pagamentosDaEquipe} comp={compAtiva} competencias={competencias} onComp={setComp} irParaSync={() => irParaSinal("plano")} />
              </div>
            ),
          },
          ...(sessao?.perfil === "ADMIN_RH" ? [{
            id: "adicionais",
            label: "Adicionais do ano",
            icon: <Coins className="h-4 w-4" />,
            conteudo: <AdicionaisAno colaboradores={d.colaboradores}
              contratos={!sessao.conferindoAcesso ? contratosFreelancer.items : undefined} sessao={sessaoFinanceira} pagamentos={historicoEquipe} desligados={desligados} hoje={hojeFolha} ocupado={buscandoMubi || salvandoLote}
              previaDosMeses={meses => {
                setAba("sync");
                void buscarHistorico(meses);
              }}
              conferir={mes => {
                if (competencias.includes(mes) || diaria?.some(m => m.competencia === mes)) setComp(mes);
                setCompMubi(mes);
                setAba("sync");
                void buscarHistorico([mes]);
              }} />,
          }] : []),
          {
            id: "custos",
            label: "Por pessoa",
            icon: <Coins className="h-4 w-4" />,
            conteudo: semPlano ? (
              <EmptyState
                title={tituloVazio}
                description={textoVazio}
                icon={<Wallet className="h-10 w-10" />}
              />
            ) : (
              <div className="space-y-6">
          {/* ===================== custo individual por colaborador =====================
              A aba é só do colaborador (pedido de 06/09/2026): a ficha do mês e
              o histórico dele. O que é de todos — folha geral, rateio, evolução
              — mudou para a aba Visão geral. */}
          <PainelIndividual sessaoFinanceira={sessaoFinanceira}
            pessoa={colabSel} pessoas={navegaveis} pagamentos={pagamentos as Pagamento[]} competencia={compAtiva}
            hoje={new Date().toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"})}
            cargo={colabSel?d.nomeCargo(colabSel):""} area={colabSel?d.nomeArea(colabSel.areaId):""}
            nivel={colabSel?d.nomeNivel(colabSel.nivelId):""} foto={d.fotoColab(colabId)}
            situacao={colabSel?d.nomeStatus(colabSel.statusId):""} incluirInativos={mostrarInativos}
            foraDoQuadro={!!colabSel&&!ativosOrdenados.some(c=>c.id===colabId)}
            selecionar={setColabId} avancar={irColab} pendentes={incompletas}
            incluir={v=>{
              setMostrarInativos(v);
              if (!v && !ativosOrdenados.some(c=>c.id===colabId)) setColabId(ativosOrdenados[0]?.id??"");
            }}
            abrirMes={mes=>{
              if(!competencias.includes(mes)) { toast("Competência indisponível para conferência.", "info"); return; }
              if(!quadroDoMes(d.colaboradores,mes,pagamentos as Pagamento[]).some(c=>c.id===colabId)) setMostrarInativos(true);
              setComp(mes);
              document.getElementById("demonstrativo-mensal")?.scrollIntoView({block:"start"});
            }}
          />
          <section id="demonstrativo-mensal" className="scroll-mt-20">
            <h2 className="mb-3 text-base font-semibold text-brand-ink">Demonstrativo mensal</h2>
            {faixaCompetencia}
            <Card idPersistencia="custos:individual">
              <CardHeader title={"Lançamentos de "+compLabelLongo(compAtiva)}
                subtitle={colabSel ? colabSel.nome+" · ID "+(idDaPessoa(colabSel)??"a conferir") : "Sem colaborador selecionado"}
                icon={<Users className="h-5 w-5"/>}/>
              <CardBody>
                {/* Controles */}
                <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                  <SegToggle
                    opcoes={[
                      { v: true, label: "Salário + Adiantamento" },
                      { v: false, label: "Só Salário" },
                    ]}
                    valor={comAdiantamento}
                    onChange={setComAdiantamento}
                  />
                  <SegToggle
                    opcoes={[
                      { v: true, label: "Custo estimado (c/ provisões)" },
                      { v: false, label: "Custo pago" },
                    ]}
                    valor={comEncargos}
                    onChange={setComEncargos}
                  />
                  <button type="button" onClick={abrirNovoLanc} className="btn-outline h-9 py-0 text-sm sm:ml-auto" title="Adicionar um pagamento que faltou na folha (ex.: comissão)">
                    <Plus className="h-4 w-4" /> Lançamento
                  </button>
                </div>

                {pagsDoColab.length === 0 ? (
                  <EmptyState
                    title="Sem baixa confirmada nesta competência"
                    description="Confira os títulos no Mubi antes de concluir que esta pessoa não recebeu."
                    icon={<Coins className="h-8 w-8" />}
                    acao={podeGerir(sessao) && (
                      <button type="button" className="btn-outline" onClick={() => {
                        setCompMubi(compAtiva);
                        setAba("sync");
                      }}>
                        <RefreshCw className="h-4 w-4" /> Conferir mês no Mubisys
                      </button>
                    )}
                  />
                ) : (
                  <div className="grid gap-4 lg:grid-cols-2">
                    {/* Tabela por tipo */}
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="border-b border-slate-100 bg-slate-50/50">
                          <tr>
                            <th className="th">Tipo de pagamento</th>
                            <th className="th text-right">Valor</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {linhasColab.map((l) => {
                            const ehEncargo = TIPOS_ENCARGO.includes(l.tipo);
                            const ignorado = (!comAdiantamento && l.tipo === "Adiantamento") || ehEncargo;
                            return (
                              <tr key={l.tipo} className={ignorado ? "opacity-40" : undefined}>
                                <td className="td">
                                  <span className="flex items-center gap-2">
                                    <span
                                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                                      style={{ backgroundColor: corDoTipo(l.tipo) }}
                                    />
                                    {l.tipo}
                                    {ehEncargo
                                      ? <span className="text-xs text-slate-400">(encargo — entra no custo real)</span>
                                      : ignorado && <span className="text-xs text-slate-400">(não somado)</span>}
                                  </span>
                                </td>
                                <td className="td text-right font-medium text-slate-800">{formatBRL(l.valor)}</td>
                              </tr>
                            );
                          })}
                          <tr className="bg-slate-50/60">
                            <td className="td font-semibold text-brand-ink">Custo pago</td>
                            <td className="td text-right font-semibold text-brand-ink">{formatBRL(custoPago)}</td>
                          </tr>
                        </tbody>
                      </table>
                      {!comAdiantamento && (
                        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                          Política 60% saldo + 40% adiantamento = 1 salário (a soma não duplica).
                        </p>
                      )}
                    </div>

                    {/* Cálculo de custo real */}
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        {/* Os dois cards escolhem qual número o total do colaborador exibe (mesmo estado do toggle). */}
                        <StatCard
                          label="Custo pago"
                          value={formatBRL(custoPago)}
                          accent="blue"
                          icon={<Coins className="h-4 w-4" />}
                          hint={comAdiantamento ? "Salário + adiantamento" : "Só salário"}
                          title="Usar o custo pago (sem encargos) no total do colaborador"
                          ativo={!comEncargos}
                          onClick={() => setComEncargos(false)}
                        />
                        {/* Era "Custo real". O nome era mais forte que a conta: a
                            fórmula soma FGTS, 13º e férias ESTIMADOS sobre salário +
                            adiantamento, e só isso — hora extra, comissão e diária
                            ficam fora da provisão por decisão de 07/2026. Não é o
                            custo patronal completo, e o rótulo agora diz o que é. */}
                        <StatCard
                          label="Custo estimado c/ provisões"
                          value={formatBRL(custoReal)}
                          accent="brand"
                          icon={<Wallet className="h-4 w-4" />}
                          hint={clt ? "Pago + FGTS 8%, 13º e férias sobre salário + adiantamento" : "Sem reserva CLT. Inclui o FGTS registrado, se houver."}
                          title="Para CLT confirmado, soma ao pago as provisões de FGTS, 13º e férias calculadas sobre salário + adiantamento. Hora extra, comissão, diária e demais verbas entram no pago, não na provisão. Não é o custo patronal completo."
                          ativo={comEncargos}
                          onClick={() => setComEncargos(true)}
                        />
                      </div>
                        {/* Separar pagamentos de serviços da base de encargos. */}
                      <div className="rounded-xl border border-slate-200/70 bg-white p-3">
                        <div className="flex items-baseline justify-between">
                          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total recebido no mês</p>
                          <p className="text-lg font-semibold text-green-700 tabular-nums">{formatBRL(recebido.totalRecebido)}</p>
                        </div>
                        <dl className="mt-2 space-y-1.5 text-sm">
                          <div className="flex justify-between text-slate-600">
                            <dt>{clt ? "Base de encargo" : "Pagamentos"} <span className="text-xs text-slate-400">(salário + adiantamento)</span></dt>
                            <dd className="tabular-nums">{formatBRL(recebido.base)}</dd>
                          </div>
                          {recebido.linhasFora.map((l) => (
                            <div key={l.tipo} className="flex justify-between text-slate-500">
                              <dt className="flex items-center gap-2 pl-3">
                                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: corDoTipo(l.tipo) }} />
                                {l.tipo}
                              </dt>
                              <dd className="tabular-nums">{formatBRL(l.valor)}</dd>
                            </div>
                          ))}
                        </dl>
                        {clt && recebido.fora > 0 && (
                          <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] leading-relaxed text-slate-400">
                            Os {formatBRL(recebido.fora)} acima da base entram no que a pessoa recebeu, mas <strong className="font-semibold text-slate-500">não geram FGTS, 13º nem férias</strong> — a provisão ao lado continua igual à que a empresa deve de fato.
                          </p>
                        )}
                      </div>
                      <div className="rounded-xl border border-slate-200/70 bg-slate-50/40 p-3">
                        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                          {clt ? `Reservas CLT sobre ${formatBRL(bruto)}` : "Sem reservas CLT para este vínculo"}
                        </p>
                        <dl className="space-y-1.5 text-sm">
                          <LinhaEncargo label="FGTS (8%)" valor={fgts} />
                          <LinhaEncargo label="Provisão 13º (1/12)" valor={prov13} />
                          <LinhaEncargo label="Provisão Férias (1/12 × 1,3333)" valor={provFerias} />
                          {fgtsLancado > 0 && <LinhaEncargo label="FGTS lançado (rescisão)" valor={fgtsLancado} />}
                          <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-slate-700">
                            <dt>Total de encargos</dt>
                            <dd>{formatBRL(encargos)}</dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </div>
                )}

                {/* Lançamentos individuais (editar / excluir registro a registro) */}
                {pagsDoColab.length > 0 && (
                  <div className="mt-6 overflow-hidden rounded-xl border border-slate-200/70">
                    <div className="border-b border-slate-100 bg-slate-50/50 px-3 py-2">
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Lançamentos individuais</p>
                    </div>
                    <table className="w-full text-sm">
                      <tbody className="divide-y divide-slate-100">
                        {pagsDoColab.map((p) => (
                          <tr key={p.id} className="transition hover:bg-slate-50/60">
                            <td className="px-3 py-2">
                              <span className="flex items-center gap-2">
                                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: corDoTipo(p.tipo) }} />
                                <span className="text-slate-700">{p.tipo}</span>
                                {p.descricao && p.descricao !== "Lançamento manual" && (
                                  <span className="text-xs text-slate-400">· {p.descricao}</span>
                                )}
                                {/* Lançado à mão (dinheiro/acerto): a varredura do
                                    ERP nunca oferece este registro para remoção. */}
                                {ehManual(p) && (
                                  <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200" title="Lançado à mão pelo RH — não passa pelo ERP e a varredura não o remove">
                                    manual
                                  </span>
                                )}
                              </span>
                            </td>
                            {/* Régua de % também aqui (pedido do responsável, 07/09/2026):
                                a parte de cada lançamento no mês da pessoa. */}
                            <td className="w-44 px-3 py-2">
                              <span className="flex items-center gap-2">
                                <span className="h-1.5 flex-1 rounded-full bg-slate-100" aria-hidden="true">
                                  <span className="block h-1.5 rounded-full" style={{ width: `${Math.max(0, Math.min(100, totalLancColab > 0 ? ((Number(p.valor) || 0) / totalLancColab) * 100 : 0))}%`, backgroundColor: corDoTipo(p.tipo) }} />
                                </span>
                                <span className="w-11 text-right text-xs tabular-nums text-slate-500">{totalLancColab > 0 ? `${(((Number(p.valor) || 0) / totalLancColab) * 100).toFixed(1).replace(".", ",")}%` : "—"}</span>
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right font-medium text-slate-800">{formatBRL(p.valor)}</td>
                            <td className="px-3 py-2 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button className="btn-ghost p-1.5 text-slate-400 hover:text-brand" onClick={() => abrirEdicaoLanc(p)} aria-label={`Editar lançamento ${p.tipo}`}>
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button className="btn-ghost p-1.5 text-slate-400 hover:text-red-600" onClick={() => setPagExcluir(p.id)} aria-label={`Excluir lançamento ${p.tipo}`}>
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Destaque: custo total mensal do colaborador */}
                <div className="mt-6 flex flex-col gap-3 rounded-2xl bg-brand px-4 py-3 text-white sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-white/70">
                      Custo mensal da pessoa
                    </p>
                    <p className="mt-0.5 text-sm text-white/80">
                      {/* A aba inteira fala de uma pessoa e não tinha um único
                          caminho para a ficha dela. */}
                      {colabSel ? <Link to={`/colaboradores/${colabSel.id}`} className="font-medium underline decoration-white/40 underline-offset-2 hover:decoration-white">{colabSel.nome}</Link> : "—"} · {comEncargos ? "custo estimado (com reservas)" : "custo pago"}
                    </p>
                  </div>
                  <p className="text-2xl font-semibold tracking-tight">{pagsDoColab.length === 0 && compAtiva >= INICIO_FOLHA_DIARIA && cobertura.parcial ? "Sem baixa confirmada" : formatBRL(custoTotalColab)}</p>
                </div>
              </CardBody>
            </Card>
          </section>
          {/* O total da equipe fica ABAIXO da ficha individual (pedido do
              Leonardo, 07/09/2026): primeiro a pessoa aberta, depois quanto ela
              pesa no mês inteiro e quanto separar para a conta dos acertos. */}
          <TotalEquipe
            resumo={ocultarMedia ? { ...totalEquipe, pctSobreMedia: null } : totalEquipe}
            pessoaNome={colabSel?.nome}
            pessoaPeso={parcial ? null : pesoDoColab} parcial={parcial}
            comEncargos={comEncargos}
            onAbrirMes={abrirDrillDoMes}
          />

          {/* ===================== histórico do colaborador — mês a mês ===================== */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-brand" />
              <h2 className="text-base font-semibold text-brand-ink">Histórico de {colabSel?.nome ?? "colaborador"} mês a mês</h2>
            </div>
            <Card idPersistencia="custos:historico-colab">
              <CardHeader
                title="Quanto recebeu por mês"
                subtitle="Total efetivamente pago em cada competência, a variação contra o mês anterior e o acumulado. Clique num mês para abri-lo."
                icon={<TrendingUp className="h-5 w-5" />}
              />
              <CardBody>
                <HistoricoMensal
                  pontos={historicoColab}
                  selecionada={compAtiva}
                  onSelecionar={setComp}
                  rotuloValor="Recebido"
                  vazio={<p className="text-sm text-slate-500">Sem pagamentos para este colaborador.</p>}
                />
              </CardBody>
            </Card>
          </section>
              </div>
            ),
          },
          {
            id: "encargos",
            label: "Reservas estimadas",
            icon: <PiggyBank className="h-4 w-4" />,
            conteudo: (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  {fichasClt.length
                    ? "Reservas calculadas apenas para as fichas com CLT confirmado."
                    : "Nenhuma ficha com CLT confirmado. Revise o tipo de contrato em Editar colaborador."}
                </p>
                {fichasClt.length > 0 && (
                  <EncargosEstimados
                    pagamentos={pagamentosClt}
                    nomeDe={(id) => d.nomeColab(id)}
                    compAtiva={compAtiva}
                    quadroDe={quadroDoMesDe}
                    onVerPessoa={(id) => {
                      // Lançamento cujo cadastro sumiu: a tela abria a ficha de
                      // OUTRA pessoa (o seletor cai no primeiro visível) sem dizer
                      // nada. Melhor não abrir e falar.
                      if (!d.colaboradores.some((c: Colaborador) => c.id === id)) {
                        toast("Este lançamento está sem cadastro — conserte em Auditoria de lançamentos.", "erro");
                        return;
                      }
                      setColabId(id); setMostrarInativos(true); setAba("custos");
                    }}
                    onEscolherMes={setComp}
                  />
                )}
              </div>
            ),
          },
          ...(ehMaster(sessao) ? [{
            id: "societarias",
            label: "Pagamentos societários",
            icon: <Landmark className="h-4 w-4" />,
            conteudo: (
              <Societarias
                socios={d.colaboradores.filter((c: Colaborador) => ehSocio(c))}
                pagamentos={pagamentos as Pagamento[]}
                plano={planoContas as ContaPlano[]}
                vinculos={config.vinculosSocioConta ?? {}}
                onVincular={vincularContaSocio}
                onSincronizar={(comp) => { void puxarPlanoDoErpEmSilencio(comp); }}
                sincronizando={buscandoPlano}
                manuais={config.lancamentosSocio ?? []}
                onLancarManual={lancarManualSocio}
                onApagarManual={apagarManualSocio}
                compAtiva={compAtiva}
                onEscolherMes={setComp}
              />
            ),
          }] : []),
          {
            id: "relatorios",
            label: "Relatórios financeiros",
            icon: <FileSpreadsheet className="h-4 w-4" />,
            conteudo: <RelatoriosFinanceiros pagamentos={pagamentosDaEquipe} colaboradores={d.colaboradores} areas={d.areas} comp={compAtiva} onComp={setComp} onSincronizar={() => setAba('sync')} />,
          },
          {
            id: "sync",
            label: "Importação e conferência",
            icon: <RefreshCw className="h-4 w-4" />,
            conteudo: (
              <div className="space-y-6">
                <p className="text-sm text-slate-500">
                  Consulte o ERP, confira os títulos e escolha as alterações na prévia. Os indicadores abaixo se referem à competência selecionada no topo.
                </p>
                {/* ---------- Está atualizado? ----------
                    Quatro chips com tom e uma linha de porquê. Clicar leva ao
                    lugar onde se resolve (rola até o quadro de carga, ou vai à
                    folha geral no Custo Global). O texto completo fica no title. */}
                {compAtiva && (
                  <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-label="Estado da competência">
                    {sinais.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => irParaSinal(s.id)}
                        title={s.detalhe}
                        className={"rounded-xl border px-3 py-2 text-left transition " + TOM_CLASSES[s.tom]}
                      >
                        <p className="text-[10px] font-semibold uppercase tracking-wide opacity-70">{s.rotulo}</p>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums">{s.valor}</p>
                        <p className="mt-0.5 text-[11px] leading-snug opacity-80">{s.detalhe}</p>
                      </button>
                    ))}
                  </div>
                )}


                {ehMaster(sessao) && sessaoFinanceira && <DivergenciasFinanceiras key={sessaoFinanceira+compAtiva} comp={compAtiva} fonte={fonteGestao}
                  regras={config} historico={recuperacoesColecao.items} ocupado={buscandoMubi||salvandoLote||leitura.estado!=="pronta"}/>}
                <ConferenciaAno pagamentos={pagamentos} pessoas={d.colaboradores} ocupado={buscandoMubi} onBuscarAno={ano => void buscarHistorico(competenciasDoAno(ano))} onBuscarMes={mes => { setComp(mes); void buscarHistorico([mes]); }} />
                {(config.titulosForaRh ?? []).length > 0 && (
                  <Card><CardHeader title="Não faz parte do RH" /><CardBody>
                    <p className="mb-3 text-sm text-slate-500">Decisões por título do ERP. Lançamentos já gravados são preservados. Desfazer devolve o título à conferência na próxima busca ou na prévia aberta.</p>
                    <ul className="space-y-2">{(config.titulosForaRh ?? []).map(id => (
                      <li key={id} className="flex items-center justify-between gap-2 text-sm">
                        <span>Título ERP {id}</span>
                        <button type="button" className="btn-outline" onClick={() => setDecisaoForaRh({ id, desfazer: true })}>Desfazer</button>
                      </li>
                    ))}</ul>
                  </CardBody></Card>
                )}
      {/* ---------- Atualização de dados ----------
          Os dois quadros de carga (plano do contador + folha do ERP) moram na
          aba Importação e conferência (pedido de 06/09/2026): as outras abas ficam só com
          o que é do colaborador e só com o que é global. */}
      <div ref={atualizacaoRef} className="mb-6 scroll-mt-20">
      <div className="grid gap-4">
        <Card>
          <CardHeader
            title="Plano de Contas (custos coletivos)"
            subtitle="Somado do Contas a Pagar do Mubisys, conta a conta, no mês civil do vencimento. Só o que não é pagamento a pessoa: o individual já entra pela folha."
            icon={<FileSpreadsheet className="h-5 w-5" />}
          />
          <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Campo label="Competência" className="sm:w-44">
              <Select value={compUpload} onChange={(e) => setCompUpload(e.target.value)}>
                {opcoesCompetencia(compUpload).map((c) => (
                  <option key={c} value={c}>
                    {compLabelLongo(c)}
                  </option>
                ))}
              </Select>
            </Campo>
            {/* A planilha do contador saiu de cena (pedido do responsável, 07/09/2026):
                o plano vem só do Contas a Pagar. O que já foi importado por
                planilha continua valendo como está — nesses meses o ERP só
                confere. */}
            <button
              className="btn-primary sm:mb-0"
              onClick={puxarPlanoDoErp}
              disabled={!!buscandoPlano}
              title="Monta o plano de contas somando os títulos do Contas a Pagar que vencem no mês — mostra a comparação antes de gravar"
            >
              <RefreshCw className={"h-4 w-4" + (buscandoPlano ? " animate-spin" : "")} />
              {buscandoPlano || "Puxar do Mubisys"}
            </button>
            {/* O ano inteiro de uma vez (pedido do responsável, 07/09/2026): mês a mês,
                pelo mesmo caminho seguro, sem prévia. Mês do contador é pulado. */}
            <Campo label="Ano" className="sm:w-28">
              <Select value={anoPlano} onChange={(e) => setAnoPlano(e.target.value)}>
                {[...new Set([hojeIso.slice(0, 4), ...competencias.map((c) => c.slice(0, 4))])].sort().reverse().map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </Select>
            </Campo>
            <button
              className="btn-outline sm:mb-0"
              onClick={() => void puxarAnoDoErp(anoPlano)}
              disabled={!!buscandoPlano || !!puxandoAno}
              title="Traz e grava o plano coletivo de cada mês do ano, até o mês atual, direto do Contas a Pagar. Mês fechado pelo contador não é tocado."
            >
              <History className="h-4 w-4" /> Puxar o ano
            </button>
          </CardBody>
          {puxandoAno && (
            <CardBody className="pt-0">
              <div className="rounded-lg border border-brand-200 bg-brand-50/50 px-3 py-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-brand-ink">
                    Puxando o plano: {puxandoAno.feitos} de {puxandoAno.total} mês(es)
                    {puxandoAno.onde ? ` · ${puxandoAno.onde}` : ""}
                  </p>
                  <button className="btn-ghost h-7 px-2 py-0 text-xs text-red-600" onClick={() => { pararAnoRef.current = true; }}>
                    Parar
                  </button>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white">
                  <div className="h-full rounded-full bg-brand transition-all"
                    style={{ width: `${puxandoAno.total ? (puxandoAno.feitos / puxandoAno.total) * 100 : 0}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Cada mês leva de 30s a 1 minuto. O que já foi gravado permanece se você parar.
                </p>
              </div>
            </CardBody>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Pagamentos (custos individuais)"
            subtitle="A folha real por colaborador — vem do Contas a Pagar do Mubisys."
            icon={<ReceiptText className="h-5 w-5" />}
          />
          {/* O card vive em metade da tela (grid de 2 colunas). Texto e QUATRO
              controles na mesma linha faziam o texto virar uma coluna de duas
              palavras, o botão quebrar em três linhas e o seletor de histórico
              sair pela borda. Agora: explicação em cima, controles embaixo em
              duas duplas que quebram juntas — cada ação com seu campo ao lado. */}
          <CardBody className="space-y-3">
            <div>
              <p className="text-xs text-slate-500">
                Use a busca manual para conferir os títulos do mês. A prévia só altera a folha depois da sua confirmação.
              </p>
              {podeGerir(sessao)&&<details className="mt-3 rounded-xl border p-3">
                <summary className="cursor-pointer font-semibold text-brand">Conferir vínculos por título · {anoCaixa}</summary>
                <p className="my-2 text-xs">Uma baixa por linha. Informe título, ID da pessoa, valor sem milhar e data de pagamento (AAAA-MM-DD), separados por espaço. Use apenas vínculos já conferidos. O RH verifica o caixa e preserva as fichas existentes.</p>
                {ehMaster(sessao) && <label className="my-2 flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={porComprovante} disabled={buscandoMubi}
                    onChange={e=>{setPorComprovante(e.target.checked);setPorDecisao(false);setAtestouExtrato(false);}}/>
                  Conferir por comprovante individual
                </label>}
                {ehMaster(sessao) && porComprovante && <label className="my-2 flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={porDecisao} disabled={buscandoMubi}
                    onChange={e=>{setPorDecisao(e.target.checked);setAtestouExtrato(false);}}/>
                  Aplicar decisões do questionário
                </label>}
                {ehMaster(sessao) && porComprovante && porDecisao && <div className="my-3 rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs leading-relaxed text-teal-950">
                  <p className="font-semibold">Revise cada título antes de gravar</p>
                  <p>Depois da data de pagamento, informe conta, referência única do comprovante, ação, competência (AAAA-MM), vencimento no RH (AAAA-MM-DD) e nome completo da ficha.</p>
                  <details className="mt-1"><summary className="cursor-pointer font-semibold">Como preencher a ação</summary>
                    <p>Use <b>adotar</b> para vincular um adiantamento existente ou <b>baixa</b> para manter o vencimento e confirmar o pagamento de um bônus.</p>
                    <p>Para substituir um título de salário ou horas extras, use <b>trocar-N@data</b>. Coloque o número antigo no lugar de N e a baixa anterior no formato AAAA-MM-DD ou <b>sem</b> se estiver vazia.</p>
                    <p>Para incluir na ficha, use <b>salario</b>, <b>alimentacao</b>, <b>produtividade</b> ou <b>bonus</b>. As reclassificações de alimentação e produtividade ficam protegidas contra mudança pela importação.</p>
                  </details>
                </div>}
                {ehMaster(sessao) && porComprovante && !porDecisao && <p className="my-2 rounded-lg bg-teal-50 p-3 text-xs leading-relaxed text-teal-950">
                  Para pagamentos sem identificação direta, acrescente o código da conta, uma referência única do extrato e o nome completo da ficha.
                  Use uma referência sem dados bancários, de 6 a 40 caracteres, iniciada por letra, com letras, números, hífen ou sublinhado.
                  A referência só é comparada dentro desta lista. O RH não consulta o banco nem guarda a referência.
                </p>}
                <textarea className="w-full rounded-lg border p-2 text-sm" aria-label="Lista de títulos conferidos" rows={4}
                  autoComplete="off" spellCheck={false} disabled={buscandoMubi} value={selecaoCaixa}
                  onChange={e=>{setSelecaoCaixa(e.target.value);setAtestouExtrato(false);}}/>
                {ehMaster(sessao) && porComprovante && <label className="my-3 flex items-start gap-2 text-sm">
                  <input className="mt-1" type="checkbox" checked={atestouExtrato} disabled={buscandoMubi||!selecaoCaixa.trim()}
                    onChange={e=>setAtestouExtrato(e.target.checked)}/>
                  Conferi favorecido, valor e data de cada saída no extrato, sem reutilizar comprovantes.
                </label>}
                <button className="btn-outline" type="button" disabled={buscandoMubi||!selecaoCaixa.trim()||!consultaCaixa.dados||consultaCaixa.erro||(porComprovante&&!atestouExtrato)}
                  onClick={()=>void conferirSelecao()}>Revisar somente a lista</button>
                {consultaCaixa.erro&&<p role="alert">Caixa indisponível. Aguarde a próxima leitura.</p>}
              </details>}
              {/* Último mês buscado: some a dúvida de "isso já está atualizado?" */}
              <p className="mt-1 text-[11px] text-slate-400">
                {config.ultimaBuscaMubi
                  ? `Última busca pela tela · ${compLabel(config.ultimaBuscaMubi.competencia)} · ${(Number.isFinite(Date.parse(config.ultimaBuscaMubi.em)) ? new Date(config.ultimaBuscaMubi.em).toLocaleString("pt-BR") : "data da consulta não informada")} · ${config.ultimaBuscaMubi.quantidade} lançamento(s) vinculado(s) ao cadastro`
                  : "Nenhuma consulta manual nesta tela."}
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-x-3 gap-y-3">
              <div className="flex max-w-full flex-wrap items-end gap-2">
                <label className="flex shrink-0 flex-col text-[11px] text-slate-500">
                  Mês
                  <input type="month" value={compMubi} onChange={(e) => setCompMubi(e.target.value)}
                    className="mt-0.5 w-[150px] rounded-lg border border-slate-200 px-2 py-1.5 text-sm focus:border-brand-300 focus:outline-none" />
                </label>
                <button className="btn-primary shrink-0 whitespace-nowrap" onClick={() => void buscarDoMubi(compMubi)} disabled={buscandoMubi}>
                  {buscandoMubi ? <Clock className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  {buscandoMubi ? "Buscando no ERP…" : "Buscar do Mubisys"}
                </button>
              </div>
              {/* Histórico: o mês a mês só traz o mês pedido, e o que está mais
                  para trás no ERP nunca chegava. */}
              <div className="flex max-w-full flex-wrap items-end gap-2">
                <label className="flex shrink-0 flex-col text-[11px] text-slate-500">
                  Histórico
                  <select
                    value={mesesHistorico}
                    onChange={(e) => setMesesHistorico(Number(e.target.value))}
                    className="mt-0.5 w-[165px] rounded-lg border border-slate-200 px-2 py-1.5 text-sm focus:border-brand-300 focus:outline-none"
                  >
                    <option value={3}>últimos 3 meses</option>
                    <option value={6}>últimos 6 meses</option>
                    <option value={12}>últimos 12 meses</option>
                    <option value={24}>últimos 24 meses</option>
                    <option value={36}>últimos 36 meses</option>
                  </select>
                </label>
                <button className="btn-outline shrink-0 whitespace-nowrap" onClick={() => void buscarHistorico()} disabled={buscandoMubi}
                  title="Varre mês a mês e página a página — demora, mas traz tudo o que está lá atrás">
                  <History className="h-4 w-4" /> Puxar histórico
                </button>
              </div>
            </div>
            {/* Resultado da busca automática: avisa sem interromper. */}
            {respostaMubi && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brand/30 bg-brand/5 px-3 py-2">
                <p className="text-xs text-slate-700">
                  Em {compLabel(respostaMubi.competencia)}, a busca encontrou <b>{respostaMubi.linhas.length} título(s) pago(s) de pessoal</b> e <b>{respostaMubi.naoPagas?.length ?? 0} em aberto ou sem baixa confirmada</b>. {vinculadosDaResposta} pagamento(s) vinculado(s) a uma ficha na prévia.
                  {respostaMubi.truncado && <span className="text-red-700"> A busca veio incompleta. Confira a cobertura antes de aplicar.</span>}
                </p>
                <button className="btn-outline h-8 px-3 py-0 text-xs" onClick={() => previaDoMubi(respostaMubi, config.vinculosMubi ?? {})}>
                  Abrir prévia
                </button>
              </div>
            )}


          </CardBody>
        </Card>
      </div>
      </div>

                {/* A conferência que faltou em jul/2026: cada lançamento do ERP
                    contra o nome da conta do contador. Corrige em lote pelo
                    caminho normal (atualizar + sync), com rastro no histórico. */}
                {/* A volta: o retrato da última aplicação da folha. */}
                {ultimoRetrato && planoDesfazer && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Última aplicação da folha</p>
                      <p className="mt-0.5 text-sm text-slate-700">
                        {ultimoRetrato.rotulo ?? "Folha do ERP"} · {new Date(ultimoRetrato.em).toLocaleString("pt-BR")} · {ultimoRetrato.tocados.length} registro(s) tocado(s)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {planoDesfazer.restaurar.length + planoDesfazer.apagar.length > 0
                          ? `Dá para voltar ${planoDesfazer.restaurar.length + planoDesfazer.apagar.length} deles${planoDesfazer.pulados.length ? `; ${planoDesfazer.pulados.length} foram editados depois e ficam` : ""}.`
                          : "Tudo o que ela tocou já foi editado ou desfeito — nada a voltar."}
                      </p>
                    </div>
                    <button type="button" className="btn-outline" onClick={() => setConfirmarDesfazer(true)} disabled={planoDesfazer.restaurar.length + planoDesfazer.apagar.length === 0}>
                      <History className="h-4 w-4" /> Desfazer
                    </button>
                  </div>
                )}
                {/* O QUE FOI REMOVIDO E NÃO VOLTOU. Fica fora do card acima de
                    propósito: devolver não é desfazer, e desfazer a aplicação
                    inteira levaria junto as alterações que estão certas. */}
                {removidosParaVoltar.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Removidos pela importação</p>
                      <p className="mt-0.5 text-sm text-amber-900">
                        {removidosParaVoltar.length} lançamento(s) · {formatBRL(removidosParaVoltar.reduce((t, p) => t + (Number(p.valor) || 0), 0))} saíram da folha e não voltaram.
                      </p>
                      <p className="text-[11px] text-amber-800/90">
                        {removidosParaVoltar.slice(0, 3).map((p) => `${d.nomeColab(p.colaboradorId)} · ${compLabel(p.competencia)} · ${p.tipo} ${formatBRL(p.valor)}`).join(" · ")}
                        {removidosParaVoltar.length > 3 ? ` · e mais ${removidosParaVoltar.length - 3}` : ""}
                      </p>
                    </div>
                    <button type="button" className="btn-outline border-amber-300 text-amber-900" onClick={() => setConfirmarDevolver(true)}>
                      <History className="h-4 w-4" /> Devolver
                    </button>
                  </div>
                )}
                {/* A varredura de 07/09/2026 virou tela: roda sozinha, toda vez. */}
                {salvandoLote && <p role="status" className="text-sm font-medium">Salvando as correções do lote. Aguarde a confirmação antes de fechar o RH.</p>}
                <AuditoriaLancamentos key={compAtiva.slice(0, 4)} anoInicial={compAtiva.slice(0, 4)}
                  pagamentos={pagamentos as Pagamento[]}
                  colaboradores={d.colaboradores}
                  onVerPessoa={(id) => { setColabId(id); setMostrarInativos(true); setAba("custos"); }}
                  statusDisponiveis={d.status.filter((s2) => s2.contaComoAtivo).map((s2) => ({ id: s2.id, nome: s2.nome }))}
                  onReativar={(propostas) => {
                    // Uma escrita por pessoa, com linha no histórico: voltar ao
                    // quadro muda headcount e custo do mês — não é lote mudo.
                    for (const p of propostas) {
                      colaboradoresColecao.atualizar(p.colaboradorId, { statusId: p.statusId, dataDesligamento: null });
                      registrarAcaoManual("Corrigiu o cadastro: continua recebendo, tirou a data de saída", p.nome, "colaboradores");
                    }
                    void enviarColecao("colaboradores");
                    toast(`${propostas.length} cadastro(s) corrigido(s): a data de saída saiu e a pessoa voltou ao quadro.`, "sucesso");
                  }}
                  onCorrigirAdmissao={(propostas) => {
                    for (const p of propostas) {
                      colaboradoresColecao.atualizar(p.colaboradorId, { dataAdmissao: p.para.dataAdmissao });
                      registrarAcaoManual(`Recuou a admissão para ${p.para.dataAdmissao} (primeiro pagamento)`, p.nome, "colaboradores");
                    }
                    void enviarColecao("colaboradores");
                    toast(`${propostas.length} admissão(ões) recuada(s) para o primeiro mês com pagamento.`, "sucesso");
                  }}
                  onDesligar={(propostas) => {
                    // Uma escrita por pessoa, com linha própria no histórico:
                    // status e data de saída são o que decide de quais meses
                    // ela faz parte — não é coisa de passar num lote mudo.
                    for (const p of propostas) {
                      colaboradoresColecao.atualizar(p.colaboradorId, { statusId: "inativo", dataDesligamento: p.para.dataDesligamento });
                      registrarAcaoManual(`Desligou pelo último pagamento (${compLabel(p.ultimoMes)})`, p.nome, "colaboradores");
                    }
                    void enviarColecao("colaboradores");
                    toast(`${propostas.length} pessoa(s) marcada(s) como inativa(s) com a data do último mês em que receberam.`, "sucesso");
                  }}
                  salvando={salvandoLote || buscandoMubi}
                  onCorrigir={salvarCorrecoes}
                />

                <ConferenciaTipos anoInicial={compAtiva.slice(0, 4)}
                  pagamentos={pagamentos as Pagamento[]}
                  colaboradorPor={(id) => d.colaboradores.find((c: Colaborador) => c.id === id)}
                  nomeDe={(id) => d.colaboradores.find((c: Colaborador) => c.id === id)?.nome ?? id}
                  salvando={salvandoLote || buscandoMubi}
                  onCorrigir={salvarCorrecoes}
                />

                {/* ---------- Vínculos guardados ----------
                    Um vínculo errado era invisível: só reaparecia se o mesmo
                    nome voltasse numa importação, e enquanto isso mandava
                    dinheiro para a ficha errada calado. Achado do responsável em
                    07/09/2026 ("esse pedro henrique santos oliveira não
                    existe"). Aqui todos ficam à vista, com o ID da pessoa. */}
                <VinculosSalvos
                  vinculos={config.vinculosMubi ?? {}}
                  colaboradores={d.colaboradores as Colaborador[]}
                  podeEditar={podeGerir(sessao)}
                  conferidos={config.vinculosMubiConferidos ?? {}}
                  onRemover={(chave) => {
                    const vinc = { ...(config.vinculosMubi ?? {}) };
                    delete vinc[chave];
                    // O "conferi" morre com o vínculo: guardado sozinho, ele
                    // calaria o aviso de um vínculo futuro com a mesma chave.
                    const conf = { ...(config.vinculosMubiConferidos ?? {}) };
                    delete conf[chave];
                    salvarCfg({ vinculosMubi: vinc, vinculosMubiConferidos: conf });
                    toast(`Vínculo "${chave}" apagado. Os títulos com este nome voltam a ser casados por CPF, ID ou nome.`);
                  }}
                  onConferir={(chave, colaboradorId) => {
                    salvarCfg({ vinculosMubiConferidos: { ...(config.vinculosMubiConferidos ?? {}), [chave]: colaboradorId } });
                    registrarAcaoManual(`Conferiu o vínculo do ERP "${chave}"`, d.nomeColab(colaboradorId), "config");
                    toast(`"${chave}" conferido. O aviso volta se este vínculo for apontado para outra pessoa.`);
                  }}
                  onApontar={(chave, colaboradorId) => {
                    const anterior = config.vinculosMubi?.[chave];
                    if (anterior === colaboradorId) return;
                    // Apontar para outra ficha DERRUBA o "conferi" anterior: o
                    // que foi conferido era o par antigo, não este.
                    const conf = { ...(config.vinculosMubiConferidos ?? {}) };
                    delete conf[chave];
                    salvarCfg({
                      vinculosMubi: { ...(config.vinculosMubi ?? {}), [chave]: colaboradorId },
                      vinculosMubiConferidos: conf,
                    });
                    registrarAcaoManual(
                      `Apontou o vínculo do ERP "${chave}" para outra ficha (era ${anterior ?? "—"})`,
                      d.nomeColab(colaboradorId),
                      "config",
                    );
                    toast(`"${chave}" passa a apontar para ${d.nomeColab(colaboradorId)}. Vale da próxima importação em diante.`);
                  }}
                />
              </div>
            ),
          },
          {
            id: "viagens",
            label: "Viagens e diárias",
            icon: <Plane className="h-4 w-4" />,
            conteudo: <ViagensPainel />,
          },
        ]}
      />}

      {planoPrev && (() => {
        const cp = planoPrev.comparacao;
        const jaTinha = cp.iguais + cp.mudaram + cp.somem > 0;
        const fmtDif = (v: number) => `${v > 0 ? "+" : "−"}${formatBRL(Math.abs(v))}`;
        return (
          <Modal
            aberto
            onFechar={() => setPlanoPrev(null)}
            titulo={`Plano de contas de ${compLabelLongo(planoPrev.competencia)} pelo Mubisys`}
            descricao={planoPrev.somenteConferencia
              ? "Este mês já tem a planilha fechada do contador. O ERP só confere: nada é gravado por aqui."
              : "Soma dos títulos do Contas a Pagar que vencem no mês, por conta — só o coletivo e o encargo. Gravar MESCLA: entra o que veio, nada é apagado."}
            largura="max-w-3xl"
            rodape={<>
              <button className="btn-outline" onClick={() => setPlanoPrev(null)}>{planoPrev.somenteConferencia ? "Fechar" : "Cancelar"}</button>
              {!planoPrev.somenteConferencia && (
                <button className="btn-primary" onClick={aplicarPlanoDoErp} disabled={planoPrev.contas.length === 0}>
                  <FileSpreadsheet className="h-4 w-4" /> Gravar {planoPrev.contas.length} conta(s)
                </button>
              )}
            </>}
          >
            <div className="space-y-3">
              {planoPrev.incompleta && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-3">
                  <p className="text-xs font-semibold text-red-800">A consulta não chegou ao fim</p>
                  <p className="mt-1 text-[11px] text-red-700/90">Parte dos títulos do mês ficou de fora, então os valores abaixo estão incompletos. Tente de novo antes de gravar.</p>
                </div>
              )}
              {planoPrev.somenteConferencia && (
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-3">
                  <p className="text-xs font-semibold text-sky-900">Mês fechado pelo contador — só conferência</p>
                  <p className="mt-1 text-[11px] text-sky-800/90">
                    A planilha dele tem provisão (FGTS, férias) e reclassificação que o Contas a Pagar não tem; ela é a verdade contábil deste mês.
                    Use a tabela para ver onde os dois discordam.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { n: cp.iguais, r: "iguais", cor: "text-slate-600", borda: "border-slate-200 bg-slate-50/60" },
                  { n: cp.mudaram, r: "mudam", cor: "text-blue-700", borda: "border-blue-200 bg-blue-50/60" },
                  { n: cp.novas, r: "novas", cor: "text-green-700", borda: "border-green-200 bg-green-50/60" },
                  { n: cp.somemComValor, r: "com R$ que o ERP não tem", cor: "text-amber-700", borda: "border-amber-200 bg-amber-50/60" },
                ].map((x) => (
                  <div key={x.r} className={`rounded-xl border px-3 py-2 text-center ${x.borda}`}>
                    <p className={`text-xl font-bold tabular-nums ${x.cor}`}>{x.n}</p>
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">{x.r}</p>
                  </div>
                ))}
              </div>

              {/* O "somem" em três partes: só a terceira merece decisão. Antes
                  era um número só ("377 somem") e 218 delas valiam R$ 0,00. */}
              {cp.somem > 0 && (
                <p className="text-xs text-slate-600">
                  Existem hoje e o ERP não trouxe: <strong>{cp.somemComValor}</strong> com dinheiro ({formatBRL(cp.valorQueSome)}) ·{" "}
                  {cp.somemPais} conta(s)-pai (soma das filhas, o ERP nunca tem) · {cp.somemZeradas} zerada(s).
                  {planoPrev.somenteConferencia ? " Nada disso é apagado: este mês é do contador." : " Nada é apagado ao gravar."}
                </p>
              )}
              {cp.confidenciaisOcultas > 0 && (
                <p className="text-[11px] text-slate-500">{cp.confidenciaisOcultas} conta(s) societária(s) fora desta lista — só a direção vê.</p>
              )}

              <ListaFora
                titulo="conta(s) de pagamento a pessoa ficaram de fora"
                porque="Salário, comissão, hora extra, diária… já entram por pessoa pela folha. Trazer pelo plano seria o mesmo dinheiro em dois lugares."
                itens={planoPrev.pessoais}
                tom="border-slate-200 bg-slate-50 text-slate-700"
              />
              <ListaFora
                titulo="conta(s) societária(s) ficaram de fora"
                porque="2.14 nunca entra por este caminho. O servidor já corta; esta lista é a rede de segurança do lado de cá."
                itens={planoPrev.societarias}
                tom="border-slate-300 bg-slate-100 text-slate-700"
              />
              {planoPrev.societariasOmitidasNoServidor > 0 && (
                <p className="text-[11px] text-slate-500">O servidor deixou de fora {planoPrev.societariasOmitidasNoServidor} título(s) de contas societárias (sem valor, de propósito).</p>
              )}
              {/* O contador renumerou o plano em jul/2026: a tela diz quantas contas
                  foram reconhecidas pelo nome e classificadas pela numeração de
                  referência — e quais ficaram sem par (classe pelo código literal). */}
              {(planoPrev.renumeradas > 0 || planoPrev.semPar.length > 0) && (
                <p className="rounded-lg border border-sky-200 bg-sky-50/60 px-3 py-2 text-[11px] text-sky-900">
                  {planoPrev.renumeradas > 0 && <>{planoPrev.renumeradas} conta(s) com código diferente do plano do contador{planoPrev.referencia ? ` (${compLabel(planoPrev.referencia)})` : ""}, reconhecidas pelo nome e classificadas pela numeração dele. </>}
                  {planoPrev.semPar.length > 0 && <>{planoPrev.semPar.length} sem par no plano de referência — classificadas pelo código como está; confira em “Classificação”: {planoPrev.semPar.slice(0, 6).map((c) => `${c.codigo} ${c.nome}`).join(" · ")}{planoPrev.semPar.length > 6 ? " …" : ""}.</>}
                </p>
              )}
              <ListaFora
                titulo="conta(s) com código que não é do grupo 2"
                porque="Não é despesa (grupo 2) ou o texto da conta não começa com código. Ficam aqui para não sumir caladas."
                itens={planoPrev.naoReconhecidas}
                tom="border-amber-200 bg-amber-50 text-amber-900"
              />

              <p className="text-xs text-slate-500">
                {planoPrev.titulos} título(s) lidos do ERP · entra {formatBRL(cp.totalDepois)}
                {jaTinha && <> · hoje gravado {formatBRL(cp.totalAntes)} ({fmtDif(Math.round((cp.totalDepois - cp.totalAntes) * 100) / 100)})</>}
              </p>
              <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200/70">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 border-b border-slate-100 bg-slate-50">
                    <tr>
                      <th className="th">Conta</th>
                      <th className="th text-right">Hoje</th>
                      <th className="th text-right">Pelo ERP</th>
                      <th className="th text-right">Diferença</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cp.linhas.filter((l) => !(l.estado === "some" && Math.abs(l.antes ?? 0) < 0.005)).map((l) => (
                      <tr key={l.codigo} className={l.estado === "some" ? "bg-amber-50/40" : l.estado === "nova" ? "bg-green-50/30" : undefined}>
                        <td className="td">
                          <span className="font-mono text-xs text-slate-500">{l.codigo}</span> <span className="text-slate-700">{l.nome}</span>
                        </td>
                        <td className="td text-right tabular-nums text-slate-500">{l.antes == null ? <span className="text-slate-300">—</span> : formatBRL(l.antes)}</td>
                        <td className="td text-right font-medium tabular-nums text-slate-800">{l.depois == null ? <span className="text-amber-600">não veio</span> : formatBRL(l.depois)}</td>
                        <td className="td text-right tabular-nums text-xs">
                          {l.dif == null ? <span className="text-slate-300">—</span> : l.dif === 0 ? <span className="text-slate-400">igual</span> : <span className={l.dif > 0 ? "text-blue-700" : "text-slate-600"}>{fmtDif(l.dif)}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Modal>
        );
      })()}

      {folhaPrev && resumoPrev && (() => {
        const { naoCasados } = folhaPrev;
        // "Busca cortada" vale para o bloco de não encontrados, que fala de completude.
        const buscaIncompleta = !!folhaPrev.mubi?.truncado || !!folhaPrev.mubi?.busca?.truncado || (folhaPrev.mubi?.busca?.falhas.length ?? 0) > 0;
        void buscaIncompleta;
        /* DE QUAL NOME DO ERP VEIO ESTE LANÇAMENTO.
           O bloco "sem pessoa nesta busca" mandava vincular em "Não
           encontrados" — que fica no fim do mesmo modal, depois de outros
           blocos, sem nada ligando o aviso à ação. Com este mapa (idMubi → o
           nome que o ERP mandou) o vínculo passa a caber na própria linha,
           reusando o `vincularMubi` que já existia. A chave é o nome do ERP,
           não o do lançamento gravado: é ele que volta no mês que vem. */
        const nomeErpPorTitulo = new Map<string, string>();
        for (const n of naoCasados) for (const t of n.titulos ?? []) nomeErpPorTitulo.set(String(t.idMubi), n.nome);
        return (
          <PreviaFolha
            impedidos={folhaPrev.impedidos}
            resumo={resumoPrev}
            iguais={folhaPrev.diff.iguais.length}
            cobertura={folhaPrev.mubi?.busca}
            nomeDe={(id) => d.nomeColab(id)}
            ausentesMarcados={ausentesMarcados}
            excluidos={excluidos}
            onExcluir={(id, fora) => setExcluidos((s2) => { const n = new Set(s2); if (fora) n.add(id); else n.delete(id); return n; })}
            onExcluirBloco={(ids, fora) => setExcluidos((s2) => { const n = new Set(s2); for (const i of ids) { if (fora) n.add(i); else n.delete(i); } return n; })}
            onMarcarAusente={(id, ok) => setAusentesMarcados((atual) => { const n = new Set(atual); if (ok) n.add(id); else n.delete(id); return n; })}
            onMarcarBloco={(ids, ok) => setAusentesMarcados((atual) => { const n = new Set(atual); for (const id of ids) { if (ok) n.add(id); else n.delete(id); } return n; })}
            onForaRh={folhaPrev.mubi ? (p) => {
              const id = idMubiDe(p);
              if (!id) return;
              setDecisaoForaRh({ id, desfazer: false, pagamento: p, linha: folhaPrev.mubi?.linhas.find(l => String(l.idMubi) === id) });
            } : undefined}
            vincular={folhaPrev.mubi ? {
              nomeErpDe: (p) => nomeErpPorTitulo.get(idMubiDe(p) ?? "") ?? null,
              pessoas: [...d.colaboradores].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map((c) => ({ id: c.id, nome: c.nome })),
              onVincular: vincularMubi,
            } : undefined}
            confirmados={confirmados}
            onConfirmar={(chave, ok) => setConfirmados((atual) => { const n = new Set(atual); if (ok) n.add(chave); else n.delete(chave); return n; })}
            salarios={folhaPrev.mubi ? salarios : []}
            salariosMarcados={salariosMarcados}
            onMarcarSalario={(id) => setSalariosMarcados((atual) => { const n = new Set(atual); if (n.has(id)) n.delete(id); else n.add(id); return n; })}
            cpfs={folhaPrev.cpfsAprendidos ?? []}
            onAplicar={aplicarFolha}
            onCancelar={() => { if (!salvandoLoteRef.current) fecharPrevia(); }}
            extras={<>
              {folhaPrev.revisao && <div className="mb-3 rounded-lg bg-teal-50 p-3 text-sm text-teal-950">
                <h3 className="font-semibold">Decisões do questionário</h3>
                <p>A prévia contém {folhaPrev.diff.alterados.length} correções em registros existentes e {folhaPrev.diff.novos.length} inclusões.
                  Somente os itens marcados alteram o RH. Nenhuma baixa será enviada ao Mubisys.</p>
                <ul className="mt-2 divide-y divide-teal-100">
                  {folhaPrev.revisao.itens.map(i=><li className="py-1" key={i.id}>
                    <b>Título {i.id}</b> · {i.tipo} · {compLabel(i.comp)} · {formatBRL(i.centavos/100)} · baixa {formatDate(i.dia)}
                    {i.anterior ? " · substitui "+i.anterior : i.acao==="adotar" ? " · vínculo no registro existente" :
                      i.acao==="baixa" ? " · mantém vencimento "+formatDate(i.venc) : " · novo na ficha"}
                    {i.tipo!==i.origem && " · classificação do ERP: "+i.origem}
                  </li>)}
                </ul>
              </div>}
              {salvandoLote && <p role="status" className="text-sm font-semibold">Salvando a folha neste aparelho. Aguarde a confirmação.</p>}
              {/* Conta de pessoa que o filtro recusou. O filtro é por CÓDIGO e o
                  contador muda código: sem este aviso, a faxina simplesmente
                  para de aparecer e o mês fecha menor sem ninguém notar. */}
              {(folhaPrev.mubi?.foraDaFolha?.length ?? 0) > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
                  <p className="text-xs font-semibold text-amber-900">
                    Contas que ficaram de fora da folha
                    {(() => { const n = folhaPrev.mubi!.foraDaFolha!.filter((c) => c.pareceGente).length;
                      return n ? <span className="ml-1 font-normal">· {n} com cara de pagamento a pessoa</span> : null; })()}
                  </p>
                  <p className="mt-1 text-[11px] text-amber-800/90">
                    O ERP tem títulos nestas contas e elas não estão na lista de folha — então não entram na ficha de ninguém. As destacadas têm nome de pagamento a pessoa. Procure aqui a conta que sumiu: quando o contador renomeia (a faxina fez isso), o nome novo pode não parecer de gente e mesmo assim ser.
                  </p>
                  <ul className="mt-2 space-y-0.5">
                    {folhaPrev.mubi!.foraDaFolha!.map((c) => (
                      <li key={c.plano} className={"flex items-baseline justify-between gap-3 text-[11px] " + (c.pareceGente ? "font-semibold text-amber-900" : "text-amber-900/60")}>
                        <span className="font-mono">{c.plano}</span>
                        <span className="tabular-nums">{c.quantos} título(s) · {formatBRL(c.total)}</span>
                      </li>
                    ))}
                  </ul>
                  {(folhaPrev.mubi?.foraOmitidas ?? 0) > 0 && (
                    /* Lista que parece completa sem ser é pior que lista curta declarada:
                       quem procura a conta que sumiu e não acha conclui que ela não existe. */
                    <p className="mt-2 text-[11px] font-semibold text-amber-900">
                      E mais {folhaPrev.mubi!.foraOmitidas} conta(s) não listada(s) — a lista tem teto. Se a conta que você procura não está aqui, ela pode estar entre essas.
                    </p>
                  )}
                </div>
              )}
              {/* Despesas de pessoal sem dono (bolo, Uber, reembolso): não são de
                  ninguém e por isso não viram custo individual. */}
              {folhaPrev.mubi && folhaPrev.mubi.coletivas.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <p className="mb-1 text-xs font-semibold text-slate-700">
                    Despesas de pessoal sem nome ({folhaPrev.mubi.coletivas.length}) — {formatBRL(folhaPrev.mubi.coletivas.reduce((s, l) => s + l.valor, 0))}
                  </p>
                  <p className="mb-2 text-[11px] text-slate-500">Lançadas no ERP sem colaborador (alimentação, reembolso, confraternização). Não viram custo individual — continuam no rateio pelo plano de contas.</p>
                  <div className="max-h-28 overflow-y-auto rounded-lg bg-white/70">
                    <table className="w-full text-xs">
                      <tbody className="divide-y divide-slate-100">
                        {folhaPrev.mubi.coletivas.map((l) => (
                          <tr key={l.idMubi}>
                            <td className="td text-slate-600">{l.descricao || "—"}</td>
                            <td className="td text-slate-400">{l.planoContas}</td>
                            <td className="td text-right tabular-nums text-slate-500">{formatBRL(l.valor)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {naoCasados.length > 0 && (
                <div className="rounded-xl border border-red-200 bg-red-50/40 p-3">
                  {/* O VALOR na frente: uma lista só de nomes é fácil de passar
                      batido, e o que fica de fora some do extrato da pessoa. */}
                  <p className="mb-1 text-xs font-semibold text-red-800">
                    Não encontrados no cadastro: {naoCasados.length} nome(s) ·{" "}
                    {formatBRL(naoCasados.reduce((acc, x) => acc + x.total, 0))} ficando de fora
                  </p>
                  <p className="mb-2 text-[11px] text-red-700/80">
                    {folhaPrev.mubi
                      ? "Escolha a pessoa ao lado do nome — o sistema lembra, e do mês seguinte em diante casa pelo CPF. Quando o título vem SEM o nome de quem recebeu (\"Sem credor\", \"Colaboradores\"), a escolha é linha a linha, na tabela que já abre. Quem ficar sem escolha NÃO entra."
                      : "Não entram nesta importação."}
                  </p>
                  {folhaPrev.mubi ? (
                    <div className="space-y-1.5">
                      {naoCasados.map((n) => {
                        const sug = sugestoesVinculo.get(n.nome);
                        const escolhido = config.vinculosMubi?.[normNome(n.nome)] ?? "";
                        /* ORIGEM QUE NÃO É PESSOA ("Sem credor", "Colaboradores").
                           A tela oferecia o "Vincular a…" do grupo e o sistema
                           depois RECUSAVA — o responsável travou aqui em 08/09/2026
                           procurando as duas faxinas. Agora o caminho certo é o
                           único oferecido: título a título, já aberto. */
                        const semNome = ehOrigemGenerica(n.nome);
                        const umPorUm = semNome || ehGrupoDeVarios(n);
                        const aberto = gruposAbertos.has(n.nome) || (umPorUm && !gruposFechados.has(n.nome));
                        const apontados = (n.titulos ?? []).filter((t) => config.vinculosMubiTitulo?.[t.idMubi]).length;
                        return (
                          <div key={n.nome} className="rounded-lg bg-white/80 px-2.5 py-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-medium text-slate-700">{n.nome}</span>
                              <span className="block text-[11px] text-slate-400">
                                {n.linhas} lançamento(s) · {formatBRL(n.total)} · {[...n.tipos].join(", ")}
                                {n.cpf ? ` · CPF ${n.cpf}` : " · sem CPF no título"}
                              </span>
                              {semNome && (
                                <span className="mt-1 block rounded-lg bg-amber-50 px-2 py-1 text-[11px] leading-snug text-amber-900 ring-1 ring-amber-200">
                                  <strong className="font-semibold">Isto não é um nome de pessoa.</strong> O Mubisys mandou {n.linhas === 1 ? "este título" : `estes ${n.linhas} títulos`} sem o favorecido, então não dá para dizer de quem é pelo nome — apontar o grupo inteiro jogaria tudo numa pessoa só.
                                  {" "}Escolha a pessoa em cada linha abaixo{apontados > 0 ? ` — ${apontados} de ${n.linhas} já apontado(s)` : ""}. Para não repetir todo mês, preencha o favorecido do título no Mubisys.
                                </span>
                              )}
                              {/* O ID que o ERP mandou (6 primeiros dígitos do CPF do título). Se está
                                  aqui, nenhuma ficha tem esse ID: ou o CPF do ERP está errado, ou o do cadastro. */}
                              {idPessoa(n.cpf) && (
                                <span className="mt-0.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] text-amber-800" title="ID que veio no título do ERP. Nenhuma ficha tem este ID: confira o CPF no ERP ou no cadastro.">
                                  ID no ERP {idPessoa(n.cpf)} · nenhuma ficha com este ID
                                </span>
                              )}
                            </span>
                            {/* A pergunta: um candidato único e plausível vira botão
                                de confirmar — inclusive (principalmente) inativo.
                                Só aparece enquanto o RH não escolheu ninguém. */}
                            {sug && !escolhido && !umPorUm && (
                              <button
                                type="button"
                                onClick={() => vincularMubi(n.nome, sug.id)}
                                className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                                title="Confirmar o vínculo sugerido — o sistema lembra para os próximos meses"
                              >
                                É {sug.nome}{sug.statusId === "inativo" ? " (Inativo)" : ""}? Vincular
                              </button>
                            )}
                            {/* Origem genérica com CPFs diferentes por baixo =
                                VÁRIAS pessoas num grupo só ("Colaboradores",
                                44 títulos). Vincular o grupo a alguém mandaria
                                título de gente diferente para uma pessoa — o
                                seletor de grupo some e sobra o título a título. */}
                            {!umPorUm ? (
                              <Select
                                className="min-w-[190px] text-xs"
                                value={escolhido}
                                onChange={(e) => vincularMubi(n.nome, e.target.value)}
                              >
                                <option value="">Vincular a…</option>
                                <optgroup label={`Quadro de ${compLabel(compAtiva)}`}>
                                  {opcoesVinculo.quadro.map((c) => (
                                    <option key={c.id} value={c.id}>{c.nome} · ID {idDaPessoa(c) ?? "a conferir"}</option>
                                  ))}
                                </optgroup>
                                {opcoesVinculo.inativos.length > 0 && (
                                  <optgroup label="Inativos (ex-colaboradores)">
                                    {opcoesVinculo.inativos.map((c) => (
                                      <option key={c.id} value={c.id}>{c.nome} · ID {idDaPessoa(c) ?? "a conferir"}</option>
                                    ))}
                                  </optgroup>
                                )}
                              </Select>
                            ) : (
                              <span className="text-[11px] font-medium text-red-700">
                                {semNome ? "aponte cada título ↓" : "várias pessoas — vincule título a título ↓"}
                              </span>
                            )}
                            {(n.titulos ?? []).length > 0 && (
                              <button
                                type="button"
                                className="btn-outline h-7 px-2 text-[11px]"
                                onClick={() => {
                                  if (aberto) {
                                    setGruposAbertos((s) => { const x = new Set(s); x.delete(n.nome); return x; });
                                    setGruposFechados((s) => new Set(s).add(n.nome));
                                  } else {
                                    setGruposFechados((s) => { const x = new Set(s); x.delete(n.nome); return x; });
                                    setGruposAbertos((s) => new Set(s).add(n.nome));
                                  }
                                }}
                              >
                                {aberto ? "Fechar" : `Conferir os ${(n.titulos ?? []).length} título(s)`}
                              </button>
                            )}
                          </div>
                          {/* Linha a linha: a descrição é onde mora o nome quando
                              a origem é genérica — dá para conferir até a última
                              linha e apontar cada título para a pessoa certa. */}
                          {aberto && (
                            <div className="mt-2 overflow-x-auto rounded-lg border border-red-100">
                              <table className="w-full text-[11px]">
                                <thead className="bg-red-50/50 text-red-800">
                                  <tr>
                                    <th className="px-2 py-1 text-left">Venc.</th>
                                    <th className="px-2 py-1 text-left">Tipo</th>
                                    <th className="px-2 py-1 text-right">Valor</th>
                                    <th className="px-2 py-1 text-left">Descrição do título no ERP</th>
                                    <th className="px-2 py-1 text-left">De quem é este título?</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-red-50">
                                  {(n.titulos ?? []).map((t) => (
                                    <tr key={t.idMubi} className="bg-white">
                                      <td className="px-2 py-1 whitespace-nowrap text-slate-500">{t.dataVencimento?.slice(8, 10)}/{t.dataVencimento?.slice(5, 7)}/{t.dataVencimento?.slice(2, 4)}</td>
                                      <td className="px-2 py-1 whitespace-nowrap text-slate-600">{t.tipo}</td>
                                      <td className="px-2 py-1 text-right font-medium text-slate-800 whitespace-nowrap">{formatBRL(t.valor)}</td>
                                      <td className="px-2 py-1 text-slate-600" title={t.descricao || undefined}>
                                        <span className="block max-w-[260px] truncate">{t.descricao || "—"}</span>
                                      </td>
                                      <td className="px-2 py-1">
                                        <span className="block text-slate-500">Título ERP {t.idMubi}</span>
                                        <button type="button" className="btn-outline mb-1 text-[11px]" disabled={!t.idMubi} onClick={() => setDecisaoForaRh({ id: String(t.idMubi), desfazer: false, linha: t })}>Não faz parte do RH</button>
                                        <Select
                                          className="min-w-[170px] text-[11px]"
                                          value={config.vinculosMubiTitulo?.[t.idMubi] ?? ""}
                                          onChange={(e) => vincularTitulo(t.idMubi, e.target.value)}
                                        >
                                          <option value="">Escolher…</option>
                                          <optgroup label={`Quadro de ${compLabel(compAtiva)}`}>
                                            {opcoesVinculo.quadro.map((c) => (
                                              <option key={c.id} value={c.id}>{c.nome} · ID {idDaPessoa(c) ?? "a conferir"}</option>
                                            ))}
                                          </optgroup>
                                          {opcoesVinculo.inativos.length > 0 && (
                                            <optgroup label="Inativos (ex-colaboradores)">
                                              {opcoesVinculo.inativos.map((c) => (
                                                <option key={c.id} value={c.id}>{c.nome} · ID {idDaPessoa(c) ?? "a conferir"}</option>
                                              ))}
                                            </optgroup>
                                          )}
                                        </Select>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {naoCasados.map((n, i) => <span key={i} className="rounded-full bg-white px-2.5 py-0.5 text-xs text-red-700 ring-1 ring-red-200">{n.nome} · {formatBRL(n.total)}</span>)}
                    </div>
                  )}
                </div>
              )}
            </>}
          />
        );
      })()}

      <ConfirmDialog
        aberto={!!decisaoForaRh}
        onFechar={() => setDecisaoForaRh(null)}
        titulo={decisaoForaRh?.desfazer ? "Desfazer decisão" : "Não faz parte do RH"}
        textoConfirmar={decisaoForaRh?.desfazer ? "Desfazer decisão" : "Salvar decisão para este título"}
        perigo={false}
        mensagem={<>
          <strong>Título ERP {decisaoForaRh?.id}</strong>
          {decisaoForaRh?.linha && <span className="mt-2 block">{decisaoForaRh.linha.nome} · {decisaoForaRh.linha.descricao || "Sem descrição"} · {formatBRL(decisaoForaRh.linha.valor)} · vencimento {formatDate(decisaoForaRh.linha.dataVencimento)}</span>}
          {!decisaoForaRh?.linha && decisaoForaRh?.pagamento && <span className="mt-2 block">{decisaoForaRh.pagamento.descricao || decisaoForaRh.pagamento.tipo} · {formatBRL(decisaoForaRh.pagamento.valor)} · competência {compLabel(decisaoForaRh.pagamento.competencia)}</span>}
          <span className="mt-2 block">{decisaoForaRh?.desfazer ? "Este título voltará a participar da conferência." : "Somente este título ficará fora da importação do RH, inclusive nas próximas buscas. Outros títulos da mesma pessoa ou grupo continuam na conferência."} Nenhum lançamento já gravado será apagado. Você pode desfazer pela lista na aba Importação e conferência.</span>
        </>}
        onConfirmar={() => {
          if (!decisaoForaRh || !podeGerir(sessao)) return;
          const ids = new Set(config.titulosForaRh ?? []);
          if (decisaoForaRh.desfazer) ids.delete(decisaoForaRh.id);
          else ids.add(decisaoForaRh.id);
          salvarCfg({ titulosForaRh: [...ids] });
        }}
      />

      {/* Confirmação final: o resumo em reais mais uma vez, antes de gravar. */}
      {folhaPrev && resumoPrev && (
        <ConfirmDialog
          aberto={confirmarAplicacao}
          onFechar={() => setConfirmarAplicacao(false)}
          onConfirmar={aplicarFolhaAgora}
          // O padrão do diálogo é o botão vermelho escrito "Excluir": aqui o
          // que se faz é aplicar, e o texto tem de dizer o que vai acontecer.
          textoConfirmar={ausentesMarcados.size ? `Aplicar e remover ${ausentesMarcados.size}` : "Aplicar"}
          perigo={ausentesMarcados.size > 0}
          titulo={`Aplicar ${resumoPrev.contaNoBotao + resumoPrev.silenciosos} alteração(ões)?`}
          mensagem={[
            `Pago à equipe: ${formatBRL(resumoPrev.totalHoje)} → ${formatBRL(resumoPrev.totalDepois)}${resumoPrev.delta !== 0 ? ` (${resumoPrev.delta > 0 ? "+" : "−"}${formatBRL(Math.abs(resumoPrev.delta))})` : ""}.`,
            folhaPrev.revisao ? "Os pagamentos já existem no ERP. Esta revisão altera apenas as fichas do RH." : "",
            resumoPrev.silenciosos ? `${resumoPrev.silenciosos} mudança(s) só de texto, conta ou id do ERP entram junto.` : "",
            ausentesMarcados.size ? `${ausentesMarcados.size} lançamento(s) serão removidos.` : "",
            salariosMarcados.size ? `${salariosMarcados.size} salário(s) do cadastro serão preenchidos.` : "",
            "Um retrato do que muda fica guardado: dá para desfazer em Importação e conferência.",
          ].filter(Boolean).join(" ")}
        />
      )}

      {removidosParaVoltar.length > 0 && (
        <ConfirmDialog
          aberto={confirmarDevolver}
          onFechar={() => setConfirmarDevolver(false)}
          onConfirmar={devolverRemovidos}
          titulo={`Devolver ${removidosParaVoltar.length} lançamento(s)?`}
          textoConfirmar="Devolver"
          mensagem={`Eles voltam com o mesmo conteúdo e o mesmo id, na competência de origem — ${formatBRL(removidosParaVoltar.reduce((t, p) => t + (Number(p.valor) || 0), 0))} no total. O resto da importação fica como está.`}
        />
      )}

      {/* Desfazer a última aplicação da folha */}
      {ultimoRetrato && planoDesfazer && (
        <ConfirmDialog
          aberto={confirmarDesfazer}
          onFechar={() => setConfirmarDesfazer(false)}
          onConfirmar={desfazerUltimaAplicacao}
          textoConfirmar="Desfazer"
          perigo={false}
          titulo="Desfazer a última aplicação da folha?"
          mensagem={[
            `${ultimoRetrato.rotulo ?? "Folha do ERP"} · aplicada em ${new Date(ultimoRetrato.em).toLocaleString("pt-BR")}.`,
            planoDesfazer.restaurar.length ? `${planoDesfazer.restaurar.length} registro(s) voltam ao que eram.` : "",
            planoDesfazer.apagar.length ? `${planoDesfazer.apagar.length} novo(s) serão apagados.` : "",
            planoDesfazer.pulados.length ? `${planoDesfazer.pulados.length} ficam como estão (editados depois ou já desfeitos).` : "",
            planoDesfazer.recriar.length ? `${planoDesfazer.recriar.length} removido(s) na aplicação voltam com o mesmo conteúdo.` : "",
          ].filter(Boolean).join(" ")}
        />
      )}

      {/* ===================== Editor de classificação ===================== */}
      <Modal
        aberto={editorAberto}
        onFechar={() => setEditorAberto(false)}
        titulo="Classificar contas"
        descricao={`Defina a classe de cada conta-folha de ${compLabelLongo(compAtiva)}.`}
        largura="max-w-2xl"
        rodape={
          <button className="btn-primary" onClick={() => setEditorAberto(false)}>
            Concluir
          </button>
        }
      >
        {folhasEditor.length === 0 ? (
          <EmptyState title="Sem contas nesta competência" description="Importe um plano de contas para classificar." />
        ) : (
          <div className="space-y-2">
            <p className="mb-3 text-xs text-slate-500">
              Individual vai para a ficha do colaborador; rateio é dividido entre todos; encargo entra no custo real; ignorar fica de fora.
            </p>
            {folhasEditor.map((c: ContaPlano) => {
              // A mesma régua do rateio (classeDaConta): pela referência quando renumerou.
              const classeAtual = classeDaConta(c, mapaClasse, vinculosSocio);
              return (
                <div
                  key={c.codigo}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{c.nome}</p>
                    <p className="text-xs text-slate-400">
                      {c.codigo}{c.equivaleA ? ` (ref. ${c.equivaleA} no plano do contador)` : ""} · {formatBRL(c.valor)}
                    </p>
                  </div>
                  <Select
                    value={classeAtual}
                    onChange={(e) => definirClasse(c, e.target.value as ClasseCusto)}
                    className="h-9 w-40 shrink-0 py-0 text-sm"
                  >
                    {CLASSES_EDITAVEIS.map((cl) => (
                      <option key={cl} value={cl}>
                        {CLASSE_LABEL[cl]}
                      </option>
                    ))}
                  </Select>
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      {/* Lançamento manual de pagamento (preenche itens faltantes, ex.: comissão) */}
      <Modal
        aberto={addLanc}
        onFechar={() => { setAddLanc(false); setLancEditId(null); }}
        titulo={lancEditId ? "Editar lançamento" : "Adicionar lançamento"}
        descricao={`${d.colabById.get(colabId)?.nome ?? "Colaborador"} · ${compLabelLongo(compAtiva)}. Use para incluir um pagamento que faltou na folha.`}
        largura="max-w-md"
        rodape={
          <>
            <button className="btn-outline" onClick={() => { setAddLanc(false); setLancEditId(null); }}>Cancelar</button>
            <button className="btn-primary" onClick={salvarLancamento}>{lancEditId ? "Salvar" : "Adicionar"}</button>
          </>
        }
      >
        <div className="space-y-3">
          <Campo label="Tipo de pagamento">
            <Select value={lancTipo} onChange={(e) => setLancTipo(e.target.value)}>
              {TIPOS_PAGAMENTO.map((t) => <option key={t.tipo} value={t.tipo}>{t.tipo}</option>)}
            </Select>
          </Campo>
          {/* HORA EXTRA: os campos da planilha do RH — dia, horas e a base.
              Só aparecem neste tipo; nos outros o modal continua como era. */}
          {ehLancHE && (
            <div className="space-y-3 rounded-lg border border-slate-100 bg-slate-50/60 p-3">
              <div className="grid grid-cols-2 gap-3">
                <Campo label="Dia">
                  <Input type="date" value={heDia} onChange={(e) => setHeDia(e.target.value)} />
                </Campo>
                <Campo label="Horas" hint='Como na planilha: 02:50'>
                  <Input
                    value={heDuracao}
                    onChange={(e) => { setHeDuracao(e.target.value); setValorTocado(false); }}
                    placeholder="02:50"
                    inputMode="numeric"
                  />
                </Campo>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Campo label="Adicional (%)" hint="50 em dia útil · 100 em domingo/feriado">
                  <Input
                    value={hePercentual}
                    onChange={(e) => { setHePercentual(e.target.value); setValorTocado(false); }}
                    placeholder="50"
                    inputMode="decimal"
                  />
                </Campo>
                <Campo label="Jornada mensal (h)" hint="220 = 44h/semana · 200 = 40h">
                  <Input
                    value={heDivisor}
                    onChange={(e) => { setHeDivisor(e.target.value); setValorTocado(false); }}
                    placeholder="220"
                    inputMode="decimal"
                  />
                </Campo>
              </div>
              <Campo
                label="Salário base (R$)"
                hint={colabDoLanc?.salario ? "Veio do cadastro — pode corrigir só para esta conta" : "Sem salário no cadastro: digite para calcular"}
              >
                <Input
                  value={heSalario}
                  onChange={(e) => { setHeSalario(e.target.value); setValorTocado(false); }}
                  placeholder="0,00"
                  inputMode="decimal"
                />
              </Campo>

              {/* A conta à mostra. Número que aparece sem explicação vira número
                  em que ninguém confia — e aí o RH volta para a planilha. */}
              {heDuracao.trim() && heMinutos == null ? (
                <p className="text-xs text-red-600">
                  Não entendi as horas. Escreva como na planilha: <b>02:50</b> (ou 2,5 para duas horas e meia).
                </p>
              ) : heCalc.semSalario && (heMinutos ?? 0) > 0 ? (
                <p className="text-xs text-amber-700">
                  Falta o salário base para calcular. Digite acima — e vale cadastrar em Colaboradores para não precisar de novo.
                </p>
              ) : heValido ? (
            /* Exibir as mesmas etapas e arredondamentos do cálculo. */
                <p className="text-xs text-slate-500">
                  {formatBRL(heSalarioNum)} ÷ {heDivisorNum.toLocaleString("pt-BR")}h = {formatBRL(heCalc.valorHoraNormal)}/h
                  {" · "}+{hePctNum.toLocaleString("pt-BR")}% = {formatBRL(heCalc.valorHoraExtra)}/h
                  {" · "}× {horasDecimais(heMinutos ?? 0).toLocaleString("pt-BR")}h ={" "}
                  <b className="text-slate-700">{formatBRL(heCalc.valor)}</b>
                </p>
              ) : null}
            </div>
          )}

          <Campo
            label="Valor (R$)"
            hint={heValido ? "Calculado — pode alterar se houve bônus" : undefined}
          >
            {/* Texto, não type=number: o campo numérico devolve "" para "0," e
                comia o que estava sendo digitado. valorDigitado() lê os dois
                formatos brasileiros. */}
            <Input
              value={lancValor}
              onChange={(e) => { setLancValor(e.target.value); setValorTocado(true); }}
              placeholder="0,00"
              inputMode="decimal"
            />
          </Campo>
          {heDiferenca !== 0 && (
            <p className="text-xs text-amber-700">
              {heDiferenca > 0 ? "+" : "−"}{formatBRL(Math.abs(heDiferenca))} {heDiferenca > 0 ? "acima" : "abaixo"} do calculado
              {heDiferenca > 0 ? " (bônus)" : ""} — fica registrado na descrição.
            </p>
          )}
          <Campo label="Descrição (opcional)">
            <Input value={lancDesc} onChange={(e) => setLancDesc(e.target.value)} placeholder="Ex.: Comissão produção" />
          </Campo>
        </div>
      </Modal>

      <ConfirmDialog
        aberto={!!pagExcluir}
        onFechar={() => setPagExcluir(null)}
        onConfirmar={() => {
          if (pagExcluir) {
            pagamentosColecao.remover(pagExcluir);
            toast("Lançamento excluído.");
          }
          setPagExcluir(null);
        }}
        titulo="Excluir lançamento"
        mensagem="Este pagamento será removido da folha do colaborador. Esta ação não pode ser desfeita."
      />
      {detalheEstimado && <Modal aberto onFechar={() => abrirDetalheEstimado(undefined)}
        titulo={detalheEstimado === "estimado" ? "Custo estimado c/ provisões" : "Provisões estimadas"}
        descricao={compLabelLongo(compAtiva)}>
        {semVinculoNaBase && <p className="mb-3 text-sm text-slate-600">Faltam vínculos confirmados na base CLT.</p>}
        <dl className="divide-y divide-slate-100 text-sm">
          {(detalheEstimado === "estimado"
            ? [["Pago à equipe", pagoMes], ["Reservas CLT", provisoesMes.total - fgtsLancadoMes], ["FGTS lançado", fgtsLancadoMes], ["Custo estimado", pagoMes + provisoesMes.total]] as const
            : [["Base CLT", provisoesMes.bruto], ["FGTS estimado", provisoesMes.fgts], ["13º salário", provisoesMes.decimoTerceiro], ["Férias", provisoesMes.ferias], ["Provisões estimadas", provisoesMes.total - fgtsLancadoMes]] as const
          ).map(([rotulo,valor]) => <div key={rotulo} className="flex justify-between gap-4 py-2">
            <dt>{rotulo}</dt><dd className="font-semibold tabular-nums">{formatBRL(valor)}</dd>
          </div>)}
        </dl>
      </Modal>}
      <DrillModal
        {...drillBase.props}
        colunaExtra={
          valorDoMesPorPessoa.size
            ? {
                titulo: "Custo estimado",
                render: (c) => {
                  const l = valorDoMesPorPessoa.get(c.id);
                  return l ? <span className="tabular-nums">{formatBRL(l.estimado)}</span> : "—";
                },
              }
            : drillBase.props.colunaExtra
        }
      />
    </div>
  );
}

// ===================== Plano por vencimento e folha por competência =====================
// Soma as contas do grupo "Funcionários" do plano de contas — as que começam com
// "2.1." (Salário, Adiantamento, FGTS, Férias, Comissão Interna, Alimentação,
// Confraternização, etc.). O plano parcial não representa todo o caixa.
// Diferente da "Folha real" (que soma o pago por pessoa), aqui é a visão contábil
// global, incluindo os custos coletivos (alimentação, confraternização, FGTS mensal).
// O mês vem da página (seletor único para as três abas, 06/09/2026): o bloco
// não escolhe mais a competência sozinho — mostra a que está aberta, e diz
// quando ela não tem plano do contador em vez de pular calado para outro mês.
function CustoGlobalFuncionarios({
  pagamentos,
  comp,
  competencias,
  onComp,
  irParaSync,
}: {
  comp: string;
  competencias: string[];
  onComp: (c: string) => void;
  irParaSync: () => void;
  pagamentos: Pagamento[];
}) {
  const { items: plano } = useColecao("planoContas");
  // Conta em foco pelos cards: filtra a tabela de contas de pessoal (null = todas).
  const [focoBruto, setContaFoco] = useState<string | null>(null);
  const [detalhePlano, abrirDetalhePlano] = useState<"inteiro" | "visivel">();
  const compAtiva = comp;
  const idx = competencias.indexOf(compAtiva);
  const temPlano = useMemo(() => plano.some((p) => p.competencia === compAtiva), [plano, compAtiva]);
  // Trocar de mês limpa o foco — a conta filtrada pode nem existir na outra competência.
  const irMes = (d: number) => { const n = competencias[idx + d]; if (n) { onComp(n); setContaFoco(null); } };

  // Folha real por pessoa (soma dos pagamentos do mês) — para comparar lado a lado.
  const folhaReal = useMemo(
    () => pagamentos.filter((p: Pagamento) => p.competencia === compAtiva && recebidoNaFolha(p)).reduce((s, p) => s + (p.valor || 0), 0),
    [pagamentos, compAtiva],
  );

  const { grupos, total, contas } = useMemo(() => {
    const doMes = folhasDoMes(plano, compAtiva).filter((p) => String(p.codigo).startsWith(PREFIXO_FUNCIONARIOS));
    const nomePorCodigo = new Map(plano.filter((p) => p.competencia === compAtiva).map((p) => [p.codigo, p.nome]));
    /* `nomes` e `temPai` existem por causa do cartão de "Custos extras".
       O plano que vem do ERP só tem FOLHAS — não há linha de conta-pai —,
       então o nome do grupo virava o nome da PRIMEIRA filha da lista, que
       depende da ordem da coleção e não do dado. Um grupo com "Vale
       Alimentação" e "Vale Transporte" podia aparecer rotulado com um dos dois
       carregando a soma dos dois. */
    const g = new Map<string, { nome: string; valor: number; nomes: string[]; temPai: boolean }>();
    for (const p of doMes) {
      const cat = String(p.codigo).split(".").slice(0, 3).join("."); // agrupa no nível 2.1.X
      const doPai = nomePorCodigo.get(cat);
      const atual = g.get(cat) ?? { nome: doPai ?? p.nome, valor: 0, nomes: [], temPai: !!doPai };
      atual.valor += p.valor;
      atual.nomes.push(p.nome);
      g.set(cat, atual);
    }
    const grupos = [...g.entries()].map(([cod, v]) => ({ cod, ...v })).sort((a, b) => b.valor - a.valor);
    return { grupos, total: grupos.reduce((s, x) => s + x.valor, 0), contas: doMes };
  }, [plano, compAtiva]);

  // O mês agora muda por FORA deste bloco (seletor do topo, setas do resumo,
  // clique no histórico), e um foco preso numa conta que o outro mês não tem
  // deixava a tabela com zero linha e um total de R$ 0,00 "filtrado". O foco
  // vale enquanto a conta existir no mês aberto; fora disso, some sozinho.
  const contaFoco = focoBruto && grupos.some((g) => g.cod === focoBruto) ? focoBruto : null;

  if (!compAtiva || !temPlano) {
    // As setas ficam AQUI também: sem elas, cair num mês sem plano do contador
    // era um beco — o bloco sumia inteiro e só o seletor lá no topo trazia de
    // volta. Elas percorrem a mesma lista de meses do resto da tela.
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <Layers className="h-4 w-4 shrink-0 text-slate-400" />
        <p className="min-w-[14rem] flex-1 text-sm text-slate-600">
          <span className="font-medium text-slate-700">{compAtiva ? `Sem plano de contas em ${compLabelLongo(compAtiva)}` : "Sem plano de contas importado"}.</span>{" "}
          O plano por vencimento ainda não chegou. A consulta de caixa no topo é independente.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => irMes(-1)} disabled={idx <= 0} className="btn-outline h-9 w-9 shrink-0 p-0 disabled:opacity-40" aria-label="Mês anterior" title="Mês anterior">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" className="btn-outline" onClick={irParaSync}><RefreshCw className="h-4 w-4" /> Ver a sincronização</button>
          <button type="button" onClick={() => irMes(1)} disabled={idx < 0 || idx >= competencias.length - 1} className="btn-outline h-9 w-9 shrink-0 p-0 disabled:opacity-40" aria-label="Próximo mês" title="Próximo mês">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // O rodapé deve refletir as linhas visíveis depois da filtragem.
  const visiveis = grupos.filter((g) => !contaFoco || g.cod === contaFoco);
  const somaVisivel = visiveis.reduce((s, g) => s + g.valor, 0);
  const filtroDetalhe = detalhePlano === "visivel" ? contaFoco : null;
  const contasDetalhe = contas.filter(c => !filtroDetalhe || c.codigo === filtroDetalhe || c.codigo.startsWith(filtroDetalhe + "."))
    .sort((a,b) => a.codigo.localeCompare(b.codigo,"pt-BR",{numeric:true}));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Plano por vencimento e folha por competência"
          subtitle={`Contas de pessoal (grupo ${PREFIXO_FUNCIONARIOS}*) · ${compLabelLongo(compAtiva)}`}
          icon={<Layers className="h-5 w-5" />}
          action={
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => irMes(-1)} disabled={idx <= 0} className="btn-outline h-9 w-9 shrink-0 p-0 disabled:opacity-40" aria-label="Mês anterior" title="Mês anterior">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-1 text-sm font-medium text-slate-700 tabular-nums">{compLabelLongo(compAtiva)}</span>
              <button type="button" onClick={() => irMes(1)} disabled={idx < 0 || idx >= competencias.length - 1} className="btn-outline h-9 w-9 shrink-0 p-0 disabled:opacity-40" aria-label="Próximo mês" title="Próximo mês">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          }
        />
        <CardBody>
          {/* Lado a lado: folha real (por pessoa) × custo global (contábil) */}
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <p className="text-xs font-medium text-slate-400">Folha real (por pessoa)</p>
              <p className="mt-1 text-xl font-bold text-slate-800">{formatBRL(folhaReal)}</p>
              <p className="mt-0.5 text-xs text-slate-500">O que foi pago a cada colaborador — a folha geral do mês, logo acima.</p>
            </div>
            <button type="button" aria-haspopup="dialog" onClick={() => abrirDetalhePlano("inteiro")}
              className="rounded-2xl border border-brand/30 bg-brand/5 p-3 text-left hover:border-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
              <span className="flex items-center justify-between gap-2 text-xs font-medium text-brand">Plano salvo no RH <ChevronRight className="h-4 w-4" aria-hidden="true" /></span>
              <strong className="mt-1 block text-xl font-bold text-brand-ink">{formatBRL(total)}</strong>
              <span className="mt-0.5 block text-xs text-slate-500">Grupo {PREFIXO_FUNCIONARIOS}* do plano por vencimento. Veja as contas que compõem o total.</span>
            </button>
          </div>

          {/* Custos extras (coletivos) em destaque, separados da folha por pessoa */}
          {(() => {
            /* CÓDIGO NÃO É SIGNIFICADO. Isto escolhia a conta pelo NÚMERO e
               escrevia o rótulo à mão: 2.1.14 = "Alimentação". O contador
               renumerou o plano em jul/2026 e 2.1.14 passou a ser Contribuição
               Sindical — o cartão continuava dizendo "Alimentação" com o valor
               do sindicato, e ninguém tinha como desconfiar.
               Agora a conta é achada pelo NOME que o ERP manda, e o rótulo é o
               nome dela: se o contador renomear, o cartão acompanha; se a
               conta não existir no mês, o cartão não aparece. */
            /* O CARTÃO MOSTRA O TOTAL DO GRUPO, então ele só pode existir
               quando o grupo INTEIRO é aquela coisa: com linha de conta-pai,
               vale o nome do pai; sem ela (o caso do plano vindo do ERP), só
               quando TODAS as filhas casam com a mesma régua. Senão o cartão
               afirmaria "Vale Alimentação" sobre a soma de alimentação com
               vale-transporte. */
            const casa = (rx: RegExp, gr: { nome: string; nomes: string[]; temPai: boolean }) =>
              gr.temPai ? rx.test(normalizarNome(gr.nome)) : gr.nomes.length > 0 && gr.nomes.every((n) => rx.test(normalizarNome(n)));
            const extras = [
              { rx: /aliment|refei|cesta|lanche/, accent: "green" as const },
              { rx: /confratern|festa|comemora|evento/, accent: "amber" as const },
            ]
              .map(({ rx, accent }) => ({ c: grupos.find((g) => casa(rx, g)), accent }))
              .filter((x) => x.c)
              .map((x) => ({ ...x, label: x.c!.temPai ? x.c!.nome : x.c!.nomes[0] }))
              // Uma conta que casa com as duas réguas viraria dois cartões iguais.
              .filter((x, i, todos) => todos.findIndex((y) => y.c!.cod === x.c!.cod) === i);
            if (extras.length === 0) return null;
            return (
              <div className="mb-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Custos extras (coletivos) — não vão para a folha por pessoa</p>
                <div className="rh-stats">
                  {extras.map((x) => (
                    <StatCard
                      key={x.c!.cod}
                      label={x.label}
                      value={formatBRL(x.c!.valor)}
                      accent={x.accent}
                      icon={<ReceiptText className="h-4 w-4" />}
                      hint={compLabelLongo(compAtiva)}
                      title={`Isolar ${x.label} na tabela abaixo`}
                      ativo={contaFoco === x.c!.cod}
                      onClick={() => setContaFoco((atual) => (atual === x.c!.cod ? null : x.c!.cod))}
                    />
                  ))}
                  <StatCard
                    label="Categorias no mês"
                    value={grupos.length}
                    accent="blue"
                    icon={<Layers className="h-4 w-4" />}
                    hint="Contas de pessoal"
                    title="Ver todas as categorias na tabela"
                    // Este é o card do estado "sem filtro": ele precisa acender quando
                    // nada está isolado, senão nenhum card fica aceso no estado padrão.
                    ativo={contaFoco === null}
                    onClick={() => setContaFoco(null)}
                  />
                </div>
              </div>
            );
          })()}
          {grupos.length === 0 ? (
            <EmptyState title="Sem contas de funcionários neste mês" description="Não há lançamentos do grupo 2.1.* nesta competência." icon={<Coins className="h-8 w-8" />} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-slate-100 bg-slate-50/50">
                  <tr>
                    <th className="th">Conta</th>
                    <th className="th hidden sm:table-cell">Código</th>
                    <th className="th text-right">Valor</th>
                    <th className="th text-right">% do total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visiveis.map((g) => (
                    <tr key={g.cod} className="transition hover:bg-slate-50/60">
                      <td className="td font-medium text-slate-800">{g.nome}</td>
                      <td className="td hidden sm:table-cell text-slate-400">{g.cod}</td>
                      <td className="td text-right font-medium text-slate-800">{formatBRL(g.valor)}</td>
                      <td className="td text-right text-slate-500">{total > 0 ? `${((g.valor / total) * 100).toFixed(1)}%` : "—"}</td>
                    </tr>
                  ))}
                  <tr className="relative bg-slate-50/60 hover:bg-slate-100">
                    <th scope="row" className="td text-left font-semibold text-brand-ink">
                      Total de funcionários no mês{contaFoco ? " (filtrado)" : ""}
                    </th>
                    <td className="hidden sm:table-cell" />
                    <td className="td p-0 text-right">
                      <button type="button" aria-haspopup="dialog" onClick={() => abrirDetalhePlano("visivel")}
                        aria-label={`Total de funcionários no mês, ${formatBRL(somaVisivel)}. Ver contas`}
                        className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap px-2 font-semibold text-brand underline underline-offset-2 after:absolute after:inset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                        {formatBRL(somaVisivel)} <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                    <td className="td text-right font-semibold text-brand-ink">
                      {total > 0 ? `${((somaVisivel / total) * 100).toFixed(1)}%` : "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          {contaFoco && (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              Mostrando {visiveis.length} de {grupos.length} categorias · total do mês inteiro: <b className="text-slate-700">{formatBRL(total)}</b>
              <button type="button" className="btn-outline h-7 px-2 py-0 text-xs" onClick={() => setContaFoco(null)}>Limpar filtro</button>
            </p>
          )}
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
            O plano salvo inclui despesas coletivas e pode estar incompleto. Consulte o <strong>caixa de pessoal</strong> para ver os pagamentos da empresa e a aba <strong>Por pessoa</strong> para ver o que está registrado em cada ficha.
          </p>
        </CardBody>
      </Card>
      {detalhePlano && <Modal aberto onFechar={() => abrirDetalhePlano(undefined)}
        titulo={filtroDetalhe ? "Total de funcionários no mês (filtrado)" : "Total de funcionários no mês"}
        descricao={compLabelLongo(compAtiva) + " · Plano salvo no RH por vencimento"}>
        <p className="mb-3 text-sm text-slate-600">Contas do grupo 2.1 do plano salvo. Este valor segue o mês de vencimento. O Caixa de pessoal segue a data do pagamento.</p>
        {contasDetalhe.length === 0 && <p className="mb-3 text-sm">Sem contas no recorte.</p>}
        <dl className="divide-y divide-slate-100 text-sm">
          {contasDetalhe.map(c => <div key={c.id} className="flex justify-between gap-3 py-2">
            <dt className="min-w-0 break-words">{c.nome}<span className="block text-xs text-slate-500">{c.codigo}</span></dt>
            <dd className="whitespace-nowrap font-medium tabular-nums">{formatBRL(c.valor)}</dd>
          </div>)}
          <div className="flex justify-between gap-3 py-2 font-semibold text-brand-ink">
            <dt>{filtroDetalhe ? "Total filtrado" : "Total do plano salvo"}</dt>
            <dd className="whitespace-nowrap tabular-nums">{formatBRL(filtroDetalhe ? somaVisivel : total)}</dd>
          </div>
        </dl>
      </Modal>}
    </div>
  );
}

// ---------- Helpers de UI locais ----------

// Lista de competências para o seletor de upload: mês corrente + 23 meses anteriores,
// garantindo que a competência atualmente escolhida esteja presente.
/** Lista recolhível do que ficou de fora do plano do ERP — fora do componente, senão remonta a cada render. */
function ListaFora({ titulo, porque, itens, tom }: { titulo: string; porque: string; itens: ContaMubi[]; tom: string }) {
  if (itens.length === 0) return null;
  const soma = itens.reduce((s, x) => s + x.valor, 0);
  return (
    <details className={`rounded-xl border p-3 ${tom}`}>
      <summary className="cursor-pointer text-xs font-semibold">
        {itens.length} {titulo} · {formatBRL(soma)}
      </summary>
      <p className="mt-1 text-[11px] opacity-80">{porque}</p>
      <ul className="mt-2 max-h-40 space-y-0.5 overflow-y-auto">
        {itens.map((x) => (
          <li key={x.codigo} className="flex items-baseline justify-between gap-3 text-[11px]">
            <span><span className="font-mono">{x.codigo}</span> {x.nome}</span>
            <span className="tabular-nums">{formatBRL(x.valor)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function opcoesCompetencia(incluir: string): string[] {
  const set = new Set<string>();
  const agora = new Date();
  for (let i = 0; i < 24; i++) {
    const dt = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
    set.add(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`);
  }
  if (incluir) set.add(incluir);
  return [...set].sort((a, b) => b.localeCompare(a));
}

function LinhaEncargo({ label, valor }: { label: string; valor: number }) {
  return (
    <div className="flex justify-between text-slate-600">
      <dt>{label}</dt>
      <dd>{formatBRL(valor)}</dd>
    </div>
  );
}

// Alternador segmentado (estilo Apple) — genérico em booleano.
function SegToggle({
  opcoes,
  valor,
  onChange,
}: {
  opcoes: { v: boolean; label: string }[];
  valor: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="inline-flex rounded-xl bg-slate-100 p-0.5">
      {opcoes.map((o) => (
        <button
          key={o.label}
          type="button"
          onClick={() => onChange(o.v)}
          className={
            "rounded-lg px-3 py-1.5 text-xs font-medium transition " +
            (valor === o.v ? "bg-white text-brand-ink shadow-sm" : "text-slate-500 hover:text-slate-700")
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
