import { adiantarCodigoFicha } from "./carregarFicha";
import { origemFotoFreelancer } from "@/lib/fotoFreelancer";
import { useSearchParams } from "react-router-dom";
import { tituloPago } from "@/lib/mubiPagamentos";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Plus, Users, ChevronRight, ChevronDown, Building2, LayoutGrid, Rows3, ArrowDownAZ, Download, FileDown, FileText, UserCheck, HeartPulse, Hourglass, CalendarOff, AlertTriangle, Handshake } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Avatar, EmptyState } from "@/components/ui/misc";
import { DotBadge, Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/form";
import { MotivacaoRosto } from "@/components/ui/indicadores";
import { ColaboradorForm } from "@/components/colaboradores/colaborador-form";
import { useColecao } from "@/lib/store";
import { useDominio, faixaDefinida } from "@/lib/dominio";
import { quadroPorSituacao, presenteHoje, chaveDeStatus, ausenciasDe } from "@/lib/quadroPorSituacao";
import { useSessao } from "@/lib/session";
import { colaboradoresVisiveis, ehRH, modulosLiberados, podeVerContratosFreelancer, podeVerDadosSensiveis, podeVerGestao } from "@/lib/rbac";
import { tempoDeCasa, parseData, formatBRL, diaLocalISO } from "@/lib/format";
import { useToast } from "@/components/ui/toast";
import { TIPOS_ENCARGO, corDoTipo, competenciaLabel } from "@/lib/folha";
import { foraDaExperiencia, explicar as explicarForaDaExperiencia, type ForaDaExperiencia } from "@/lib/foraDaExperiencia";
import { AvisosPrevios } from "@/components/colaboradores/avisos-previos";
import { quemEstaEmAviso } from "@/lib/avisoPrevio";
import { useHoje } from "@/lib/useHoje";
import { quemEstaEmExperiencia } from "@/lib/emExperiencia";
import { feriasEmCurso } from "@/lib/ferias";
import { cn } from "@/lib/cn";
import type { Colaborador, Freelancer, Pagamento } from "@/data/types";
import { SeloCompletude } from "@/components/colaboradores/completude";
import { idDaPessoa } from "@/lib/identidade";
import { cpfPendente } from "@/lib/freelancerContrato";
import {
  COLUNA_CONTRATO, STATUS_DO_CONTRATO, STATUS_FREELANCER,
  ateQuando, camposDoContrato, celulaDoContrato, contratosDaTela, contratosForaDoCard,
} from "@/lib/freelancerNoQuadro";

// Cor do selo de perfil comportamental (temperamentos). Sem perfil = neutro.
const COR_PERFIL: Record<string, string> = {
  "Colérico": "bg-red-50 text-red-700 ring-red-200",
  "Sanguíneo": "bg-amber-50 text-amber-700 ring-amber-200",
  "Fleumático": "bg-sky-50 text-sky-700 ring-sky-200",
  "Melancólico": "bg-violet-50 text-violet-700 ring-violet-200",
};

const varianteEnq: Record<string, "danger" | "warning" | "success" | "info"> = {
  Crítico: "danger", Abaixo: "warning", Dentro: "success", Acima: "info",
};

// Ordenação da lista. A tabela vinha SEMPRE em ordem alfabética, sem como trocar:
// para achar quem está há mais tempo de casa ou quem está com salário crítico,
// era preciso ler linha por linha. Agora cada coluna ordena ao ser clicada.
type CampoOrdem = "nome" | "area" | "nivel" | "tempo" | "enquadramento" | "status" | "custo" | "perfil" | "motivacao";
interface Ordem { campo: CampoOrdem; asc: boolean }
const ORDEM_ENQUADRAMENTO: Record<string, number> = { Crítico: 0, Abaixo: 1, Dentro: 2, Acima: 3 };

// Inativo = desligado (data de desligamento) ou status "inativo".
const ehInativo = (c: Colaborador) => c.statusId === "inativo" || !!c.dataDesligamento;

/* Enfeite dos cards de presença: ícone e legenda por status conhecido. É só
   enfeite mesmo — o que NÃO está aqui ganha o ícone genérico e segue com card
   próprio. Nenhum número depende destas tabelas. */
const ICONE_DO_STATUS: Record<string, typeof UserCheck> = {
  ativo: UserCheck,
  experiencia: Hourglass,
  freelancer: Handshake,
};
const NOTA_DO_STATUS: Record<string, string> = {
  ativo: "carteira assinada",
  experiencia: "contrato de experiência",
  freelancer: "empreita, sem carteira",
};

/* Cor do status + alfa, para o fundo do ícone. Só mexe em hex de 6 dígitos: o
   resto passa direto, e um valor estranho vira fundo transparente em vez de
   quebrar o card. */
const comAlfa = (cor: string, alfa: string) => (/^#[0-9a-f]{6}$/i.test(cor) ? `${cor}${alfa}` : cor);

/* As células do meio de cada lente, com as MESMAS classes do cabeçalho. A
   linha de contrato não tem esses dados, mas precisa das células: um colSpan
   no lugar delas contaria também as colunas escondidas no celular e no tablet
   (hidden md:table-cell), e a tabela ganharia colunas fantasmas à direita. */
const CELULAS_DA_LENTE: Record<"cadastro" | "custo" | "comportamental", string[]> = {
  cadastro: ["td hidden md:table-cell", "td hidden sm:table-cell", "td hidden lg:table-cell", "td"],
  custo: ["td", "td hidden md:table-cell", "td hidden sm:table-cell"],
  comportamental: ["td", "td hidden sm:table-cell", "td hidden md:table-cell"],
};

/* Para onde a linha de contrato leva: a tela de Freelancers, com o contrato
   destacado. Colaboradores não tem ficha para abrir, porque contrato não é
   ficha. */
const linkDoContrato = (f: Freelancer) => `/freelancers?contrato=${encodeURIComponent(f.id)}`;

/* A tag da linha que tem contrato, e o selo do CPF que falta. Os dois no mesmo
   estilo da tela de Freelancers, para a pessoa reconhecer o que já viu lá. */
function TagContrato({ contrato, rotulo = "Contrato" }: { contrato: Freelancer; rotulo?: string }) {
  const ate = ateQuando(contrato);
  return (
    <>
      <Badge variant="info" className="shrink-0">
        <span title={`Contrato de freelancer ativo${ate ? `, ${ate}` : ", sem data de fim"}`}>{rotulo}</span>
      </Badge>
      {cpfPendente(contrato) && <Badge variant="warning" className="shrink-0">CPF pendente</Badge>}
    </>
  );
}

function ThOrdenavel({
  campo, ordem, setOrdem, className, children,
}: {
  campo: CampoOrdem;
  ordem: Ordem;
  setOrdem: (o: Ordem) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const ativo = ordem.campo === campo;
  return (
    <th className={cn("th", className)} aria-sort={ativo ? (ordem.asc ? "ascending" : "descending") : undefined}>
      <button
        type="button"
        // Clicar de novo na mesma coluna inverte; em outra, começa crescente.
        onClick={() => setOrdem(ativo ? { campo, asc: !ordem.asc } : { campo, asc: true })}
        className={cn("inline-flex items-center gap-1 transition hover:text-brand", ativo && "text-brand")}
        title={`Ordenar por ${String(children)}`}
      >
        {children}
        {ativo
          ? <ArrowDownAZ className={cn("h-3.5 w-3.5", !ordem.asc && "rotate-180")} />
          : <ArrowDownAZ className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-40" />}
      </button>
    </th>
  );
}

// A lista de cartões e a tabela nunca precisam existir ao mesmo tempo.
// A largura segue o sm do Tailwind, inclusive ao girar o celular.
function useListaCompacta() {
  const [media] = useState(() => window.matchMedia?.("(min-width: 640px)"));
  const [compacta, setCompacta] = useState(() => media ? !media.matches : window.innerWidth < 640);
  const foco = useRef<string | null>(null);
  useLayoutEffect(() => {
    const atualizar = () => {
      const proxima = media ? !media.matches : window.innerWidth < 640;
      if (proxima === compacta) return;
      const atual = document.activeElement;
      if (atual?.closest("[data-lista-pessoas]")) {
        foco.current = atual.closest("a")?.getAttribute("href") ?? "ordem";
      }
      setCompacta(proxima);
    };
    const alvo = typeof media?.addEventListener === "function" ? media : window;
    const evento = alvo === window ? "resize" : "change";
    alvo.addEventListener(evento, atualizar);
    return () => alvo.removeEventListener(evento, atualizar);
  }, [compacta, media]);

  useLayoutEffect(() => {
    const destino = foco.current;
    foco.current = null;
    if (!destino) return;
    const lista = document.querySelector("[data-lista-pessoas]");
    const item = destino === "ordem"
      ? lista?.querySelector<HTMLElement>("select, th[aria-sort] button")
      : Array.from(lista?.querySelectorAll("a") ?? []).find(a => a.getAttribute("href") === destino);
    item?.focus();
  }, [compacta]);
  return compacta;
}

// Só prepara o código da tela no início de um clique do RH. Sem buscar
// dados, montar a ficha ou registrar uma consulta antes da navegação.
function prepararFicha(e: React.PointerEvent<HTMLAnchorElement>) {
  if (!e.isPrimary || e.pointerType !== "mouse" || e.button !== 0 ||
      e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || document.hidden || !navigator.onLine) return;
  const rede = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (rede?.saveData || (rede?.effectiveType && rede.effectiveType !== "4g")) return;
  adiantarCodigoFicha();
}

export default function Colaboradores() {
  const compacta = useListaCompacta();
  const sessao = useSessao();
  const aoPressionarFicha = ehRH(sessao) ? prepararFicha : undefined;
  const toast = useToast();
  const d = useDominio();
  const chaveVista = `rh:colaboradores:vista:${sessao?.colaboradorId ?? "sem-sessao"}`;
  const [vistaInicial] = useState(() => {
    try { return (JSON.parse(sessionStorage.getItem(chaveVista) || "{}") ?? {}) as { busca?: string; inativos?: boolean; chips?: string[]; scroll?: number }; } catch { return {}; }
  });
  const [busca, setBusca] = useState(typeof vistaInicial.busca === "string" ? vistaInicial.busca : "");
  const [paramsStatus, setParamsStatus] = useSearchParams();
  const fStatus = paramsStatus.get("status") ?? "";
  const setFStatus = (status: string) => setParamsStatus(p => { const novo = new URLSearchParams(p); if (status) novo.set("status", status); else novo.delete("status"); return novo; }, { replace: true });
  const [mostrarInativos, setMostrarInativos] = useState(vistaInicial.inativos === true); // padrão: só ativos
  const [novo, setNovo] = useState(false);
  const [verNomes, setVerNomes] = useState(false); // lista simples de nomes (A–Z)

  // Áreas/setores navegáveis (sem a Direção).
  const areasNav = useMemo(() => d.areas.filter((a) => a.id !== "direcao"), [d.areas]);

  // Visão padrão: LISTA (abre direto a tabela). Chips de área e o alternador
  // "Por setor" continuam para quem quiser navegar por setor.
  const [visao, setVisao] = useState<"setor" | "lista">("lista");
  // Card do quadro clicado (filtro rápido): um status presente, ou indisponíveis.
  /* Card selecionado. Era uma união fechada de três nomes; agora há um card
     por status presente, então a chave de status vai embutida: "st:<id>". */
  const [foco, setFoco] = useState<string | null>(null);
  // Um destino da busca pode trocar o status sem remontar a página.
  useEffect(() => setFoco(null), [fStatus]);
  const [ordem, setOrdem] = useState<Ordem>({ campo: "nome", asc: true });
  const [chips, setChips] = useState<Set<string>>(() => new Set(Array.isArray(vistaInicial.chips) ? vistaInicial.chips : []));
  useEffect(() => {
    try { const anterior = JSON.parse(sessionStorage.getItem(chaveVista) || "{}"); sessionStorage.setItem(chaveVista, JSON.stringify({ ...anterior, busca, inativos: mostrarInativos, chips: [...chips] })); } catch { /* filtro segue funcionando sem armazenamento */ }
  }, [chaveVista, busca, mostrarInativos, chips]);
  useEffect(() => {
    const area = document.getElementById("conteudo-rh") ?? document.scrollingElement;
    let posicao = vistaInicial.scroll ?? 0;
    const lembrar = () => { posicao = area?.scrollTop ?? 0; };
    area?.addEventListener("scroll", lembrar, { passive: true });
    const quadro = requestAnimationFrame(() => area?.scrollTo(0, posicao));
    return () => {
      cancelAnimationFrame(quadro);
      area?.removeEventListener("scroll", lembrar);
      try { const anterior = JSON.parse(sessionStorage.getItem(chaveVista) || "{}"); sessionStorage.setItem(chaveVista, JSON.stringify({ ...anterior, scroll: posicao })); } catch { /* preferência local */ } };
  }, [chaveVista, vistaInicial]);
  // Sanfonas: primeira área aberta por padrão; subáreas começam fechadas.
  const [areasAbertas, setAreasAbertas] = useState<Set<string>>(
    () => new Set(areasNav.length ? [areasNav[0].id] : []),
  );
  const [subsAbertas, setSubsAbertas] = useState<Set<string>>(() => new Set());

  // O que cada LINHA da lista mostra (pedido de 02/08): a mesma lista, três
  // lentes — cadastro (a de sempre), custo do mês e perfil comportamental.
  const [visaoLinha, setVisaoLinha] = useState<"cadastro" | "custo" | "comportamental">("cadastro");
  // Mês da lente de custo. Nasce no último mês FECHADO: o corrente está pela
  // metade até a folha vencer e pareceria que todo mundo custou menos.
  const [mesCusto, setMesCusto] = useState<string>(() => {
    const h = new Date();
    const m = h.getMonth() === 0 ? 12 : h.getMonth();
    const y = h.getMonth() === 0 ? h.getFullYear() - 1 : h.getFullYear();
    return `${y}-${String(m).padStart(2, "0")}`;
  });
  const pagamentos = useColecao("pagamentos").items as Pagamento[];
  // Custo por pessoa no mês escolhido: o que foi PAGO à pessoa (FGTS/INSS
  // lançados ficam de fora — são custo da empresa, não recebimento).
  const custoPorColab = useMemo(() => {
    const m = new Map<string, { total: number; n: number; tipos: { tipo: string; valor: number }[] }>();
    for (const p of pagamentos) {
      if (p.competencia !== mesCusto || !tituloPago(p.statusErp) || TIPOS_ENCARGO.includes(p.tipo)) continue;
      const atual = m.get(p.colaboradorId) ?? { total: 0, n: 0, tipos: [] };
      atual.total += p.valor || 0;
      atual.n += 1;
      const t = atual.tipos.find((x) => x.tipo === p.tipo);
      if (t) t.valor += p.valor || 0;
      else atual.tipos.push({ tipo: p.tipo, valor: p.valor || 0 });
      m.set(p.colaboradorId, atual);
    }
    for (const v of m.values()) v.tipos.sort((a, b) => b.valor - a.valor);
    return m;
  }, [pagamentos, mesCusto]);
  /* Resumo do quadro ABERTO por padrão. Ele já veio recolhido, para a lista (o
     trabalho do dia a dia) subir na tela — mas recolhido os cards somem, e eles
     são o painel que responde "com quantas mãos eu conto hoje". Quem abria a
     tela achava que os cards tinham sumido do sistema.
     Continua sendo um acordeão: quem quiser a lista logo de cara recolhe, e a
     escolha vale enquanto a tela estiver aberta. */
  const [resumoAberto, setResumoAberto] = useState<boolean | null>(null);

  const escopo = useMemo(() => colaboradoresVisiveis(sessao, d.colaboradores), [sessao, d.colaboradores]);
  const { items: ferias } = useColecao("ferias");

  /* CONTRATOS DE FREELANCER NO FILTRO FREELANCER (decisão do Léo de
     30/09/2026). Quem trabalha por contrato não tem ficha, e a tela respondia
     "freelancers no quadro" sem ele. Agora, no filtro Freelancer, os contratos
     ativos entram na lista em linha própria, FORA de toda conta (total na
     empresa, cards, headcount, custo, folha). Só para quem abre /freelancers:
     a guarda é a mesma da rota e do menu, perfil e módulo. Para os outros
     perfis a coleção nem chega do servidor, mas a tela não conta com isso. */
  const { items: usuarios } = useColecao("usuarios");
  const podeVerContratos = podeVerContratosFreelancer(sessao, modulosLiberados(sessao, usuarios));
  const { items: contratosFreelancer } = useColecao("freelancers");
  const agora = useHoje();
  const hoje = diaLocalISO(agora);
  const { items: movimentos } = useColecao("movimentacoes");
  const avisos = useMemo(() => quemEstaEmAviso(escopo, movimentos, agora), [escopo, movimentos, agora]);


  // Quem está em férias agora (usado nos cards e no filtro rápido). Vem das
  // DATAS do período, não do texto "Em andamento": esse texto é digitado à mão e
  // ninguém volta para atualizá-lo, então ele contava quem já voltou e deixava
  // de fora quem está fora hoje.
  const emFerias = useMemo(
    () => new Set(ferias.filter((f) => feriasEmCurso(f)).map((f) => f.colaboradorId)),
    [ferias],
  );

  // Quem está em contrato de experiência, do prazo mais curto para o mais longo
  // (quem vence antes aparece primeiro). Usa a regra da CLT que já existe.
  //
  // Este bloco é CENSO, não alarme: o título diz "N pessoas estão em contrato de
  // experiência", e isso precisa ser verdade. Já teve dois filtros que mentiam:
  //
  //   1. só entrava quem foi marcado À MÃO com o status "Em experiência" — mas o
  //      cadastro nasce "Ativo", então quem ninguém marcou nunca aparecia;
  //   2. depois, só a partir de 35 dias de casa — o que escondia justamente o
  //      recém-admitido. E é nele que o relógio dos 90 dias está correndo desde o
  //      primeiro dia: quem cadastrava alguém hoje não via a pessoa aqui e
  //      concluía, com razão, que o sistema tinha perdido o cadastro.
  //
  // Quem separa urgente de tranquilo é a COR do cartão e o "decidir!", não a
  // presença na lista. Estar em experiência é um fato; ser urgente é um juízo.
  /* A conta saiu daqui para lib/emExperiencia: a tela de Onboarding e
     offboarding passou a mostrar os mesmos números, e duas telas contando por
     conta própria acabam discordando sem ninguém ser avisado. */
  const emExperiencia = useMemo(() => quemEstaEmExperiencia(escopo), [escopo]);

  // Sem data de admissão, situacaoExperiencia() devolve null e a pessoa some de
  // TODA conta da CLT — não entra no bloco acima, não gera férias — e nada na
  // tela diz por quê. A ficha dela já avisa; aqui o quadro avisa, senão só
  // descobre quem por acaso abrir a ficha certa.
  const semAdmissao = useMemo(
    () => escopo.filter((c) => !c.ehDirecao && !ehInativo(c) && !c.dataAdmissao),
    [escopo],
  );

  /* Marcado à mão como "Em experiência", mas as DATAS dizem outra coisa. Estas
     pessoas sumiam do bloco acima sem nada na tela dizendo por quê — e o selo do
     topo, que conta o bloco e não o status, dizia "5 em experiência" enquanto o
     cadastro tinha seis assim. Quem abrisse a ficha do sexto via "Em
     experiência" e não entendia a diferença.
     O caso mais grave cai justamente aqui: passar dos 90 dias sem decidir torna
     o contrato indeterminado sozinho, e era exatamente nesse momento que a
     pessoa desaparecia do aviso. */
  const experienciaIncoerente = useMemo(
    () => escopo
      .filter((c) => !c.ehDirecao && !ehInativo(c) && c.statusId === "experiencia" && c.dataAdmissao)
      .map((c) => ({ c, fora: foraDaExperiencia(c) }))
      .filter((x): x is { c: Colaborador; fora: ForaDaExperiencia } => !!x.fora),
    [escopo],
  );

  /* Está trabalhando HOJE? A régua mora em lib/quadroPorSituacao, junto com a
     conta dos cards, para as duas não divergirem — e ela lista as AUSÊNCIAS, não
     as presenças, para um status novo não sumir dentro de "Indisponíveis". */
  const ausencias = useMemo(() => ausenciasDe(d.status), [d.status]);
  const presente = useCallback((c: Colaborador) => presenteHoje(c, emFerias, ausencias), [emFerias, ausencias]);

  /* Cards do quadro — sobre o escopo de acesso, sem a Direção (mesma base da lista).
   *
   * Eram quatro e se sobrepunham: "Ativos" somava quem estava de férias (a nota
   * dizia "já contados em Ativos") e ainda incluía atestado médico e abandono,
   * porque esses status contam no headcount. Viraram três, cada pessoa em um só.
   *
   * Agora são um por STATUS presente, mais Indisponíveis e Desligados. Dois
   * motivos, os dois do Léo em 08/09/2026:
   *   "tenho que saber quantas pessoas estão na empresa" — o card único de
   *   "Ativos" escondia que 7 dos 28 estavam em contrato de experiência;
   *   "uma com a tela de freelancer que entra o Osmane" — e o Osmane, recém
   *   marcado como Freelancer, estava caindo em "Indisponíveis · férias,
   *   atestado, afastamento…" enquanto trabalhava.
   * A soma dos cards de presença com os indisponíveis é o total na empresa. */
  const quadro = useMemo(
    () => quadroPorSituacao(escopo, d.status, emFerias),
    [escopo, d.status, emFerias],
  );
  /* A palavra sai de UM lugar e vai para o cabeçalho recolhido e para a linha
     do total: a revisão de 08/09 pegou "1 indisponíveis" numa e
     "2 indisponíveleis" na outra — a mesma tela se contradizendo. */
  const indisponiveisTxt = `${quadro.indisponiveis} indisponíve${quadro.indisponiveis === 1 ? "l" : "is"}`;
  /* Os desligados só ganham número quando o Léo os chama para a lista pelo
     "Incluir inativos" — ele não quer card deles, mas 49 linhas embaixo de
     "30 na empresa" sem explicar os 19 é a tela mentindo por omissão. */
  const desligadosTxt = mostrarInativos && quadro.desligados > 0 ? ` · +${quadro.desligados} desligado${quadro.desligados === 1 ? "" : "s"} na lista` : "";
  /* O card Freelancer conta fichas, e no filtro Freelancer a lista mostra
     também os contratos. Sem esta menção, o card diria 1 com 2 linhas
     embaixo. O número NÃO entra no valor do card nem no total: contrato é
     gente de fora do quadro, e é justamente isso que ele existe para dizer. */
  const maisPorContrato = useMemo(
    () => (podeVerContratos ? contratosForaDoCard(escopo, contratosFreelancer, hoje) : 0),
    [podeVerContratos, escopo, contratosFreelancer, hoje],
  );

  // Exporta a lista filtrada atual para CSV (Excel-friendly, separador ;).
  const exportarCsv = () => {
    const cols: [string, (c: Colaborador) => string | number][] = [
      ["Nome", (c) => c.nome],
      ["E-mail", (c) => c.email ?? ""],
      ["Telefone", (c) => c.telefone ?? ""],
      ["Cargo", (c) => d.nomeCargo(c)],
      ["Área", (c) => d.nomeArea(c.areaId)],
      ["Nível", (c) => d.nomeNivel(c.nivelId)],
      ["Status", (c) => d.nomeStatus(c.statusId)],
      ["Enquadramento", (c) => d.enquadrarColab(c)],
      ["Admissão", (c) => (c.dataAdmissao ?? "").slice(0, 10)],
      // Uniforme: a planilha de compra sai daqui, filtrada por área se quiser.
      ["Camisa (modelo)", (c) => c.camisaModelo ?? ""],
      ["Camisa (tamanho)", (c) => c.camisaTamanho ?? ""],
      ["Calça", (c) => c.calcaTamanho ?? ""],
      ["Bota", (c) => c.botaNumero ?? ""],
    ];
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    /* O arquivo mostra o que a tela mostra. No filtro Freelancer, com
       contrato na lista, entra a coluna "Contrato de freelancer" (a tag da
       tela, por escrito) e as linhas de contrato, com o Status "Freelancer
       (contrato)" e VAZIAS onde o contrato não tem o dado. Fora disso, o CSV
       é o de sempre. */
    const comContrato = linhasContrato.length > 0 || contratoPorFicha.size > 0;
    const cabecalho = [...cols.map((x) => x[0]), ...(comContrato ? [COLUNA_CONTRATO] : [])];
    const linhas = [
      cabecalho.join(";"),
      ...lista.map((c) => {
        const campos = cols.map(([, fn]) => esc(fn(c)));
        if (comContrato) {
          const k = contratoPorFicha.get(c.id);
          campos.push(esc(k ? celulaDoContrato(k) : ""));
        }
        return campos.join(";");
      }),
      ...linhasContrato.map((f) => {
        const campos = camposDoContrato(f);
        return cabecalho.map((nome) => esc(campos[nome] ?? "")).join(";");
      }),
    ];
    const blob = new Blob(["\uFEFF" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `colaboradores-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /**
   * Baixa a lista FILTRADA em PDF (pedido do Léo, 22/09/2026: "ver em lista e
   * baixar os dados via PDF para usar em outras coisas").
   *
   * As colunas são as MESMAS da tela — muda a visão no Select, muda o papel.
   * E o documento carrega o que a tela dizia por ele: o recorte que produziu a
   * lista e quantos ficaram de fora, por filtro e por acesso. Um PDF de 12
   * pessoas com cara de quadro inteiro é o pior resultado possível, e é o caso
   * normal, porque quem exporta quase sempre exportou filtrado.
   */
  const [baixandoPdf, setBaixandoPdf] = useState(false);
  const exportarPdf = async () => {
    setBaixandoPdf(true);
    try {
      const { exportarColaboradoresPdf } = await import("@/lib/colaboradoresPdf");
      await exportarColaboradoresPdf({
        lista,
        contratos: contratosDoArquivo,
        visao: visaoLinha,
        noEscopo: escopo.filter((c) => !c.ehDirecao).length,
        totalCadastro: d.colaboradores.length,
        competencia: visaoLinha === "custo" ? competenciaLabel(mesCusto) : undefined,
        quem: d.colabById.get(sessao?.colaboradorId ?? "")?.nome,
        filtros: {
          busca,
          areas: [...chips].map((id) => d.nomeArea(id)).filter(Boolean),
          status: fStatus ? d.nomeStatus(fStatus) : "",
          cardSelecionado: foco === "indisponiveis" ? "só indisponíveis" : foco?.startsWith("st:") ? `só ${d.nomeStatus(foco.slice(3))}` : "",
          incluiInativos: mostrarInativos,
        },
        apoio: {
          nomeCargo: (c) => d.nomeCargo(c),
          nomeArea: (id) => d.nomeArea(id ?? undefined),
          nomeNivel: (id) => d.nomeNivel(id ?? undefined),
          nomeStatus: (id) => d.nomeStatus(id ?? undefined),
          custoDe: (c) => {
            const x = custoPorColab.get(c.id);
            return x ? { total: formatBRL(x.total), lancamentos: x.n } : undefined;
          },
        },
      });
    } catch (e) {
      toast(`Não consegui gerar o PDF (${e instanceof Error ? e.message : "erro"}).`, "erro");
    } finally {
      setBaixandoPdf(false);
    }
  };

  /**
   * Baixa a FICHA COMPLETA de cada pessoa da lista filtrada.
   *
   * Pedido do Léo (22/09/2026): "o cadastro quero com tudo que tem preenchido
   * dele". É outro documento, não outra visão da mesma tabela: 62 campos não
   * cabem em colunas, então vira uma ficha por pessoa, com só o que está
   * preenchido.
   *
   * As permissões são as MESMAS da ficha na tela — `podeVerDadosSensiveis`
   * mascara salário e faixa, `podeVerGestao` tira perfil, humor, motivação,
   * risco e potencial (e nunca libera para a própria pessoa). O papel não pode
   * mostrar o que a tela esconde.
   */
  const [baixandoFichas, setBaixandoFichas] = useState(false);
  const exportarFichas = async () => {
    setBaixandoFichas(true);
    try {
      const { exportarFichasPdf } = await import("@/lib/colaboradoresPdf");
      const r = await exportarFichasPdf({
        lista,
        contratos: contratosDoArquivo,
        visao: "cadastro",
        noEscopo: escopo.filter((c) => !c.ehDirecao).length,
        totalCadastro: d.colaboradores.length,
        quem: d.colabById.get(sessao?.colaboradorId ?? "")?.nome,
        fmtDinheiro: formatBRL,
        permissaoDe: (c) => ({
          sensiveis: podeVerDadosSensiveis(sessao, c.id),
          gestao: podeVerGestao(sessao, c.id, d.colaboradores),
        }),
        filtros: {
          busca,
          areas: [...chips].map((id) => d.nomeArea(id)).filter(Boolean),
          status: fStatus ? d.nomeStatus(fStatus) : "",
          cardSelecionado: foco === "indisponiveis" ? "só indisponíveis" : foco?.startsWith("st:") ? `só ${d.nomeStatus(foco.slice(3))}` : "",
          incluiInativos: mostrarInativos,
        },
        apoio: {
          nomeCargo: (c) => d.nomeCargo(c),
          nomeArea: (id) => d.nomeArea(id ?? undefined),
          nomeNivel: (id) => d.nomeNivel(id ?? undefined),
          nomeStatus: (id) => d.nomeStatus(id ?? undefined),
          nomeDe: (id) => d.colabById.get(id)?.nome ?? "",
          // Calculado agora, como na tela (ver ApoioDaLinha em colaboradoresPdf).
          faixaDe: (c) => {
            const cargo = c.cargoId ? d.cargoById.get(c.cargoId) : undefined;
            return cargo && faixaDefinida(cargo.faixas) ? { min: cargo.faixas[0], max: cargo.faixas[4] } : null;
          },
          enquadramentoDe: (c) => {
            const e = d.enquadrarColab(c);
            return e === "Sem dados" ? "" : e;
          },
        },
      });
      toast(`${r.linhas} ficha(s) no arquivo.`);
    } catch (e) {
      toast(`Não consegui gerar as fichas (${e instanceof Error ? e.message : "erro"}).`, "erro");
    } finally {
      setBaixandoFichas(false);
    }
  };

  // Comparador da coluna escolhida. Nome é o desempate em tudo, para a lista
  // nunca "dançar" entre pessoas com o mesmo valor.
  const comparar = useCallback(
    (a: Colaborador, b: Colaborador) => {
      const porNome = a.nome.localeCompare(b.nome, "pt-BR");
      const sinal = ordem.asc ? 1 : -1;
      switch (ordem.campo) {
        case "area": return sinal * (d.nomeArea(a.areaId).localeCompare(d.nomeArea(b.areaId), "pt-BR") || porNome);
        case "nivel": return sinal * (d.nomeNivel(a.nivelId).localeCompare(d.nomeNivel(b.nivelId), "pt-BR") || porNome);
        // Tempo de casa: quem entrou ANTES tem mais casa, então compara a data.
        case "tempo": {
          const ta = parseData(a.dataAdmissao)?.getTime() ?? Infinity;
          const tb = parseData(b.dataAdmissao)?.getTime() ?? Infinity;
          return sinal * ((ta - tb) || porNome);
        }
        // Ordem de gravidade (Crítico primeiro), não alfabética.
        case "enquadramento": {
          const ea = ORDEM_ENQUADRAMENTO[d.enquadrarColab(a)] ?? 9;
          const eb = ORDEM_ENQUADRAMENTO[d.enquadrarColab(b)] ?? 9;
          return sinal * ((ea - eb) || porNome);
        }
        case "status": return sinal * (d.nomeStatus(a.statusId).localeCompare(d.nomeStatus(b.statusId), "pt-BR") || porNome);
        // Lente de custo: maior custo primeiro no 1º clique (é o que se procura).
        case "custo": {
          const ca = custoPorColab.get(a.id)?.total ?? 0;
          const cb = custoPorColab.get(b.id)?.total ?? 0;
          return sinal * ((cb - ca) || porNome);
        }
        case "perfil": return sinal * (((a.perfilComportamental ?? "zzz").localeCompare(b.perfilComportamental ?? "zzz", "pt-BR")) || porNome);
        case "motivacao": {
          const ma = a.motivacao ?? -1;
          const mb = b.motivacao ?? -1;
          return sinal * ((mb - ma) || porNome);
        }
        default: return sinal * porNome;
      }
    },
    [ordem, d, custoPorColab],
  );

  // Lista filtrada (busca + filtros + chips). Compartilhada pelas duas visões.
  // Por padrão mostra só os ativos; "Incluir inativos" libera os desligados.
  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return escopo
      .filter((c) => !c.ehDirecao)
      // Card clicado tem prioridade sobre o checkbox "incluir inativos".
      .filter((c) => {
        if (foco === "indisponiveis") return !ehInativo(c) && !presente(c);
        // "st:<id>" — um card de presença. Exige presente() além do status: quem
        // está de férias saiu do card, e a lista tem de concordar com o número.
        if (foco?.startsWith("st:")) return presente(c) && chaveDeStatus(c) === foco.slice(3);
        return mostrarInativos || !ehInativo(c);
      })
      // Área tem um filtro só (os chips). O Select abaixo é outra porta para o
      // MESMO estado — antes eram dois filtros somados em E, e escolher áreas
      // diferentes nos dois zerava a lista sem explicar.
      .filter((c) => (chips.size ? !!c.areaId && chips.has(c.areaId) : true))
      .filter((c) => (fStatus ? c.statusId === fStatus : true))
      .filter((c) =>
        termo
          ? c.nome.toLowerCase().includes(termo) ||
            d.nomeCargo(c).toLowerCase().includes(termo) ||
            (c.email ?? "").toLowerCase().includes(termo) ||
            d.nomeArea(c.areaId).toLowerCase().includes(termo)
          : true,
      )
      .sort(comparar);
  }, [escopo, fStatus, busca, chips, mostrarInativos, foco, presente, d, comparar]);

  /* A DIREÇÃO, EM GRUPO PRÓPRIO, FORA DO QUADRO. "a parte de direcao nao tem
     como editar da direcao" (dono, 12/10/2026): a lista acima tira a Direção
     (ela não conta no quadro, no headcount nem nos cards), e com isso a ficha
     dela ficava sem caminho. Aqui ela volta só como atalho para a ficha: as
     contas, os cards, os arquivos e os filtros de área continuam sem ela.
     Vem do mesmo escopo de acesso (quem não vê a ficha não vê a linha), segue
     a busca e o "Incluir inativos", e sai de cena quando um card, uma área ou
     um status está filtrando, porque esses filtros são do quadro. */
  const direcao = useMemo(() => {
    if (foco || chips.size || fStatus) return [];
    const termo = busca.trim().toLowerCase();
    return escopo
      .filter((c) => c.ehDirecao)
      .filter((c) => mostrarInativos || !ehInativo(c))
      .filter((c) =>
        termo
          ? c.nome.toLowerCase().includes(termo) ||
            d.nomeCargo(c).toLowerCase().includes(termo) ||
            (c.email ?? "").toLowerCase().includes(termo)
          : true,
      )
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [escopo, foco, chips, fStatus, busca, mostrarInativos, d]);

  /* Os contratos que a lista mostra, e a tag das fichas que têm contrato. A
     regra (quem é a mesma pessoa, quem entra, o que a busca e a área fazem)
     mora em lib/freelancerNoQuadro, com teste; aqui só se passa o estado da
     tela. Fora do filtro Freelancer, ou para quem não abre /freelancers, vem
     vazio, e a tela fica como sempre foi. */
  const contratosDaLista = useMemo(
    () => contratosDaTela({
      podeVer: podeVerContratos, fStatus, foco, lista, contratos: contratosFreelancer, hoje, busca, comArea: chips.size > 0,
    }),
    [podeVerContratos, fStatus, foco, lista, contratosFreelancer, hoje, busca, chips],
  );
  const linhasContrato = contratosDaLista.avulsos;
  const contratoPorFicha = contratosDaLista.comContrato;
  const semLinhas = lista.length === 0 && linhasContrato.length === 0;
  /* Vai para os arquivos só quando há o que dizer, inclusive "a busca tirou
     N contratos". Sem nada, o PDF sai idêntico ao de antes. */
  const contratosDoArquivo = linhasContrato.length > 0 || contratoPorFicha.size > 0 || contratosDaLista.foraDoRecorte > 0
    ? contratosDaLista
    : undefined;

  // Lista simples de nomes, agrupada por inicial (A, B, C…) — só os nomes, sem
  // cargo/setor. Usa a mesma lista já filtrada e ordenada alfabeticamente.
  const inicial = (nome: string) =>
    (nome.trim()[0] || "#").toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const porLetra = useMemo(() => {
    const m = new Map<string, Colaborador[]>();
    for (const c of lista) {
      const L = inicial(c.nome);
      const arr = m.get(L) ?? [];
      arr.push(c);
      m.set(L, arr);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "pt-BR"));
  }, [lista]);

  // Agrupamento por setor (área) → subárea, sobre a lista já filtrada.
  const grupos = useMemo(() => {
    return areasNav
      .map((area) => {
        const pessoas = lista.filter((c) => c.areaId === area.id);
        const porSub = new Map<string, Colaborador[]>();
        for (const c of pessoas) {
          const sub = d.subareaDe(c);
          const arr = porSub.get(sub) ?? [];
          arr.push(c);
          porSub.set(sub, arr);
        }
        const subareas = [...porSub.entries()]
          .map(([nome, itens]) => ({ nome, itens }))
          .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
        return { area, total: pessoas.length, subareas };
      })
      .filter((g) => g.total > 0);
  }, [areasNav, lista, d]);

  const toggleChip = (id: string) =>
    setChips((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const toggleArea = (id: string) =>
    setAreasAbertas((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const toggleSub = (chave: string) =>
    setSubsAbertas((prev) => {
      const next = new Set(prev);
      next.has(chave) ? next.delete(chave) : next.add(chave);
      return next;
    });

  return (
    <div className="rh-piloto-compacto">
      <PageHeader
        title="Colaboradores"
        description={`${lista.length} colaborador(es) no seu escopo de acesso.${linhasContrato.length ? ` Mais ${linhasContrato.length} contrato(s) de freelancer, fora do quadro.` : ""}`}
      >
        {ehRH(sessao) && <Link className="btn-outline" to="/painel-controle?aba=cadastros">Conferir cadastros</Link>}
        <details className="relative no-print"><summary className="btn-outline cursor-pointer">Exportar lista</summary><div className="absolute right-0 z-20 mt-1 grid w-56 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
        <button className="btn-outline" onClick={exportarCsv} disabled={semLinhas} title="Exporta a lista filtrada para CSV">
          <Download className="h-4 w-4" /> Exportar CSV
        </button>
        <button
          className="btn-outline"
          onClick={() => void exportarPdf()}
          disabled={semLinhas || baixandoPdf}
          title="Baixa a lista filtrada em PDF, com as mesmas colunas que a tela está mostrando"
        >
          <FileDown className="h-4 w-4" /> {baixandoPdf ? "Gerando…" : "PDF da lista"}
        </button>
        <button
          className="btn-outline"
          onClick={() => void exportarFichas()}
          disabled={lista.length === 0 || baixandoFichas}
          title="Uma ficha por pessoa, com TODOS os campos preenchidos do cadastro, respeitando o que o seu acesso permite ver"
        >
          <FileText className="h-4 w-4" /> {baixandoFichas ? "Gerando…" : "Fichas completas"}
        </button>
        </div></details>
        {ehRH(sessao) && (
          <button className="btn-primary" onClick={() => setNovo(true)}>
            <Plus className="h-4 w-4" /> Novo colaborador
          </button>
        )}
      </PageHeader>

      {/* Resumo do quadro — RECOLHÍVEL (pedido de 02/08): a lista é o trabalho
          do dia a dia e vinha depois de uma tela inteira de cards; agora ela
          sobe e o panorama abre num clique. Exceção que abre sozinha: contrato
          de experiência com prazo URGENTE — perder os 90 dias vira contrato
          por tempo indeterminado, isso não pode ficar atrás de um recolher. */}
      {(() => {
        const urgente = emExperiencia.some((e) => e.sit.diasParaFim <= 15);
        const aberto = resumoAberto ?? true; // `urgente` deixou de importar: agora abre sempre
        return (
          <Card className="mb-4 overflow-hidden">
            <button
              type="button"
              onClick={() => setResumoAberto(!aberto)}
              aria-expanded={aberto}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50/60"
              title={aberto ? "Recolher o resumo" : "Abrir o resumo do quadro"}
            >
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                {aberto ? <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />}
                <span className="font-semibold text-slate-800">Resumo do quadro</span>
                <span className="truncate text-xs text-slate-500">
                  {quadro.naEmpresa} na empresa · {indisponiveisTxt}{desligadosTxt}
                </span>
                {emExperiencia.length > 0 && (
                  <span className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1",
                    urgente ? "bg-red-50 text-red-700 ring-red-200" : "bg-amber-50 text-amber-700 ring-amber-200",
                  )}>
                    {emExperiencia.length} em experiência{urgente ? " · decidir!" : ""}
                  </span>
                )}
                {avisos.length > 0 && (
                  <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 ring-1 ring-sky-200">
                    {avisos.length} em aviso prévio
                  </span>
                )}
                {semAdmissao.length > 0 && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-300">
                    {semAdmissao.length} sem admissão
                  </span>
                )}
                {experienciaIncoerente.length > 0 && (
                  <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-700 ring-1 ring-orange-200">
                    {experienciaIncoerente.length} com status a acertar
                  </span>
                )}
                {(foco || chips.size > 0) && (
                  <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-medium text-brand">filtros ativos aqui dentro</span>
                )}
              </span>
            </button>
            {aberto && (
              <div className="border-t border-slate-100 p-4">
      {/* AVISO DE EXPERIÊNCIA — perder o prazo dos 90 dias transforma o contrato
          em indeterminado sozinho, e aí desligar custa aviso prévio e multa do
          FGTS. Por isso este bloco é grande, fica no topo e não some. */}
      {emExperiencia.length > 0 && (
        <div className={cn(
          "mb-4 rounded-2xl border-2 p-4",
          emExperiencia.some((e) => e.sit.diasParaFim <= 15) ? "border-red-300 bg-red-50" : "border-amber-300 bg-amber-50",
        )}>
          <div className="mb-3 flex items-center gap-2">
            <span className={cn(
              "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
              emExperiencia.some((e) => e.sit.diasParaFim <= 15) ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700",
            )}>
              <Hourglass className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-bold text-slate-800">
                {emExperiencia.length} {emExperiencia.length === 1 ? "pessoa está" : "pessoas estão"} em contrato de experiência
              </p>
              <p className="text-xs text-slate-600">
                Decida antes do prazo: passou de 90 dias sem decisão, o contrato vira por tempo indeterminado. Desligar depois custa aviso prévio e multa do FGTS.
              </p>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {emExperiencia.map(({ c, sit, marcado }) => {
              const urgente = sit.diasParaFim <= 15;
              const atencao = sit.diasParaFim <= 45;
              return (
                <Link
                  key={c.id}
                  to={`/colaboradores/${c.id}`} onPointerDown={aoPressionarFicha}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border bg-white p-3 transition hover:shadow-md",
                    urgente ? "border-red-300" : atencao ? "border-amber-300" : "border-slate-200",
                  )}
                >
                  <Avatar nome={c.nome} foto={c.fotoDataUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 break-words text-sm font-semibold text-slate-800">{c.nome}{idDaPessoa(c) && <span className="whitespace-nowrap rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-normal text-slate-500" title="ID da pessoa (o gravado na ficha; sem ele, os 6 primeiros dígitos do CPF)">ID {idDaPessoa(c)}</span>}</p>
                    <p className="text-[11px] text-slate-500">
                      {sit.diasDeCasa} dias de casa · {d.nomeCargo(c) || "—"}
                    </p>
                    {/* Entrou pela data de admissão, não pelo status: avisa que a
                        ficha ainda está como outro status, para o RH acertar. */}
                    {!marcado && (
                      <p className="truncate text-[10px] text-slate-400">
                        pela data de admissão · status não está como “Em experiência”
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn("text-sm font-bold tabular-nums", urgente ? "text-red-700" : atencao ? "text-amber-700" : "text-slate-600")}>
                      {sit.diasParaFim < 0 ? "venceu!" : `${sit.diasParaFim} dia${sit.diasParaFim === 1 ? "" : "s"}`}
                    </p>
                    <p className="text-[11px] text-slate-400">até {sit.fim.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</p>
                  </div>
                </Link>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Marco dos 45 dias: decidir se prorroga. Marco dos 90: efetivar ou desligar. Clique no nome para abrir a ficha.
          </p>
        </div>
      )}

      <AvisosPrevios avisos={avisos} nomeCargo={d.nomeCargo} aoPressionarFicha={aoPressionarFicha} />

      {/* STATUS DIZ EXPERIÊNCIA, AS DATAS DIZEM OUTRA COISA — some do bloco
          acima em silêncio, inclusive no caso mais caro (passou dos 90 dias). */}
      {experienciaIncoerente.length > 0 && (
        <div className="mb-4 rounded-2xl border-2 border-orange-300 bg-orange-50 p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-bold text-slate-800">
                {experienciaIncoerente.length === 1
                  ? "1 pessoa está marcada como “Em experiência”, mas as datas dizem outra coisa"
                  : `${experienciaIncoerente.length} pessoas estão marcadas como “Em experiência”, mas as datas dizem outra coisa`}
              </p>
              <p className="text-xs text-slate-600">
                Elas não entram no aviso acima: o prazo é contado pela data de admissão, não pelo status. Abra a ficha para acertar.
              </p>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {experienciaIncoerente.map(({ c, fora }) => (
              <Link
                key={c.id}
                to={`/colaboradores/${c.id}`} onPointerDown={aoPressionarFicha}
                className="flex items-center gap-3 rounded-xl border border-orange-200 bg-white p-3 transition hover:shadow-md"
              >
                <Avatar nome={c.nome} foto={c.fotoDataUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">{c.nome}</p>
                  <p className="text-[11px] text-slate-500">{explicarForaDaExperiencia(fora)}</p>
                </div>
                <span className="shrink-0 text-[11px] font-semibold text-brand">Acertar</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* SEM DATA DE ADMISSÃO — nada da CLT pode ser calculado, então a pessoa
          não entra no bloco de experiência nem gera férias. Sem este aviso ela
          simplesmente não existe para os prazos, e o quadro parece em dia. */}
      {semAdmissao.length > 0 && (
        <div className="mb-4 rounded-2xl border-2 border-slate-300 bg-slate-50 p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-600">
              <CalendarOff className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-bold text-slate-800">
                {semAdmissao.length} {semAdmissao.length === 1 ? "pessoa está" : "pessoas estão"} sem data de admissão
              </p>
              <p className="text-xs text-slate-600">
                Sem ela não dá para calcular contrato de experiência nem férias, e estas pessoas ficam de fora do aviso acima.
              </p>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {semAdmissao.map((c) => (
              <Link
                key={c.id}
                to={`/colaboradores/${c.id}`} onPointerDown={aoPressionarFicha}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:shadow-md"
              >
                <Avatar nome={c.nome} foto={c.fotoDataUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">{c.nome}</p>
                  <p className="truncate text-[11px] text-slate-500">{d.nomeCargo(c) || "—"}</p>
                </div>
                <span className="shrink-0 text-[11px] font-semibold text-brand">Preencher</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Cards do quadro — clicáveis: filtram a lista abaixo.
          Um por status presente COM gente (na ordem do próprio status), mais
          Indisponíveis e Desligados. Status novo entra sozinho. */}
      <div className="mb-2 rh-stats">
        {([
          ...quadro.presentes.map((g) => ({
            key: `st:${g.statusId}`,
            label: g.nome,
            nota: NOTA_DO_STATUS[g.statusId] ?? "",
            valor: g.quantidade,
            icon: ICONE_DO_STATUS[g.statusId] ?? Users,
            // A cor vem do próprio status, a mesma do selo dele na lista e na
            // ficha — não há segunda paleta para sair de sincronia.
            tint: g.cor,
            // Só o card Freelancer, e só para quem vê contrato (ver maisPorContrato).
            extra: g.statusId === STATUS_FREELANCER && maisPorContrato > 0 ? `+${maisPorContrato} por contrato` : "",
          })),
          // Não é "afastado" no sentido do status: é todo mundo que ainda é da
          // casa mas hoje não está — férias, atestado, afastamento, abandono,
          // aviso prévio. Quem precisa saber com quantas mãos conta amanhã olha
          // este número, não o cadastro de cada um.
          { key: "indisponiveis", label: "Indisponíveis", nota: "férias, atestado, afastamento…", valor: quadro.indisponiveis, icon: HeartPulse, tint: "#ea580c", extra: "" },
          // NAO ha card de Desligados: "eu nao preciso ver os desligados" (Léo,
          // 08/09/2026). Os cards respondem "com quem eu conto hoje" — quem saiu
          // não é essa pergunta. Continua alcançável pelo "Incluir inativos"
          // logo abaixo, que é onde se vai de propósito procurar quem saiu.
        ]).map(({ key, label, nota, valor, icon: Icon, tint, extra }) => {
          const ativoCard = foco === key;
          // Card zerado não vira filtro: clicar só levaria à lista vazia.
          const semNinguem = valor === 0;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFoco(ativoCard ? null : key)}
              disabled={semNinguem}
              aria-pressed={ativoCard}
              title={
                semNinguem ? "Ninguém nesta situação agora"
                  : ativoCard ? "Clique para limpar o filtro"
                    : `Filtrar por ${label.toLowerCase()}`
              }
              className={cn(
                "flex items-center gap-3 rounded-2xl border bg-white p-3 text-left shadow-soft transition",
                ativoCard ? "border-brand ring-1 ring-brand/40" : "border-slate-200/70",
                semNinguem ? "cursor-default opacity-70" : !ativoCard && "hover:border-slate-300 hover:shadow-md",
              )}
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: comAlfa(tint, "1a") }}>
                <Icon className="h-4 w-4" style={{ color: tint }} />
              </span>
              <div className="min-w-0">
                <p className="text-xl font-bold leading-none text-slate-800">{valor}</p>
                <p className="mt-1 truncate text-xs text-slate-500">{label}{ativoCard && " · filtrando"}</p>
                {nota && <p className="truncate text-[10px] text-slate-400">{nota}</p>}
                {extra && (
                  <p className="truncate text-[10px] font-semibold text-brand" title="Contratos de freelancer ativos: aparecem na lista deste filtro, mas não contam no quadro">
                    {extra}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* O total que o Léo pediu: "tenho que saber quantas pessoas estão na
          empresa". É a soma exata dos cards de presença com os indisponíveis —
          a Direção fica de fora, como no resto da tela, porque é este o número
          que bate com a folha. */}
      <p className="mb-4 text-xs text-slate-500">
        <strong className="font-semibold text-slate-700">{quadro.naEmpresa}</strong>{" "}
        {quadro.naEmpresa === 1 ? "pessoa na empresa hoje" : "pessoas na empresa hoje"}
        {/* Sem repetir os cards logo acima: "21 ativo · 7 em experiência" não
            flexiona (o nome do status é do Léo, pode ser qualquer palavra) e
            era só eco. Fica o que os cards NÃO mostram. */}
        {quadro.indisponiveis > 0 && <> · {indisponiveisTxt}</>}
        {desligadosTxt}
      </p>

      {/* Chips de área (multi-seleção) */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setChips(new Set())}
          aria-pressed={chips.size === 0}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition",
            chips.size === 0
              ? "border-brand bg-brand text-white"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
          )}
        >
          <Building2 className="h-3.5 w-3.5" /> Todas
        </button>
        {areasNav.map((a) => {
          const ativo = chips.has(a.id);
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => toggleChip(a.id)}
              aria-pressed={ativo}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition",
                ativo
                  ? "border-brand bg-brand text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
              )}
            >
              {a.nome}
            </button>
          );
        })}
      </div>
              </div>
            )}
          </Card>
        );
      })()}


      <Card className="mb-4 p-3">
        <div className="rh-colaboradores-toolbar flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative flex-1 sm:min-w-[200px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input aria-label="Buscar colaboradores" className="pl-9" placeholder="Buscar por nome, cargo, e-mail ou área…" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          {/* Mesma seleção dos chips, em forma de lista: escolher uma área aqui
              marca o chip dela; a 1ª opção limpa. Com mais de uma área marcada
              nos chips, a lista mostra quantas são (não dá para representar
              multi-seleção num Select simples). */}
          <Select
            aria-label="Filtrar por área"
            value={chips.size === 1 ? [...chips][0] : ""}
            onChange={(e) => setChips(e.target.value ? new Set([e.target.value]) : new Set())}
            className="sm:w-56"
          >
            <option value="">{chips.size > 1 ? `Várias áreas (${chips.size}) · limpar` : "Todas as áreas"}</option>
            {areasNav.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </Select>
          <Select aria-label="Situação no quadro" value={fStatus} onChange={(e) => setFStatus(e.target.value)} className="sm:w-44">
            <option value="">Todos os status</option>
            {d.status.filter((s) => s.id !== "direcao" && s.id !== "externo").map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
          </Select>
          <label
            className={cn("inline-flex shrink-0 items-center gap-2 text-sm text-slate-600", foco ? "cursor-not-allowed opacity-40" : "cursor-pointer")}
            title={foco ? "O card selecionado acima já define este filtro. Clique nele de novo para liberar." : "Por padrão a lista mostra só os colaboradores ativos"}
          >
            <input
              type="checkbox"
              checked={mostrarInativos}
              disabled={!!foco}
              onChange={(e) => setMostrarInativos(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand disabled:cursor-not-allowed"
            />
            Incluir inativos
          </label>
          {/* O que cada linha mostra: cadastro, custo do mês ou comportamental.
              Só faz sentido na visão em lista — por setor são mini-cards. */}
          {visao === "lista" && (
            <>
              <Select aria-label="Informações da lista" value={visaoLinha} onChange={(e) => setVisaoLinha(e.target.value as typeof visaoLinha)} className="sm:w-52" title="O que cada linha da lista mostra">
                <option value="cadastro">Ver: Cadastro</option>
                <option value="custo">Ver: Custo do mês</option>
                <option value="comportamental">Ver: Comportamental</option>
              </Select>
              {visaoLinha === "custo" && (
                <input
                  type="month"
                  value={mesCusto}
                  onChange={(e) => e.target.value && setMesCusto(e.target.value)}
                  className="shrink-0 rounded-lg border border-slate-200 px-2 py-2 text-sm focus:border-brand-300 focus:outline-none"
                  title="Competência do custo mostrado na lista"
                />
              )}
            </>
          )}
          {/* Alternador de visão */}
          <div className="inline-flex shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setVisao("setor")}
              aria-pressed={visao === "setor"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition",
                visao === "setor" ? "bg-white text-brand shadow-sm" : "text-slate-500 hover:text-slate-700",
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Por setor
            </button>
            <button
              type="button"
              onClick={() => setVisao("lista")}
              aria-pressed={visao === "lista"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition",
                visao === "lista" ? "bg-white text-brand shadow-sm" : "text-slate-500 hover:text-slate-700",
              )}
            >
              <Rows3 className="h-3.5 w-3.5" /> Lista
            </button>
          </div>
        </div>
      </Card>

      {direcao.length > 0 && (
        <section aria-label="Direção" className="mb-4 rounded-2xl border border-slate-200/70 bg-white p-3 shadow-soft">
          <p className="mb-2 flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-semibold text-slate-800">Direção</span>
            <span className="text-xs text-slate-500">
              {direcao.length} {direcao.length === 1 ? "ficha" : "fichas"} · fora do quadro: não entra na contagem, nos cards nem no headcount
            </span>
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {direcao.map((c) => (
              <Link
                key={c.id}
                to={`/colaboradores/${c.id}`} onPointerDown={aoPressionarFicha}
                className="flex min-h-[44px] items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 transition hover:border-slate-300 hover:shadow-md"
              >
                <Avatar nome={c.nome} foto={c.fotoDataUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {c.nome}
                    {idDaPessoa(c) && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-normal text-slate-500" title="ID da pessoa (o gravado na ficha; sem ele, os 6 primeiros dígitos do CPF)">ID {idDaPessoa(c)}</span>}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">{d.nomeCargo(c) || "Cargo não informado"}{ehInativo(c) ? " · inativo" : ""}</p>
                </div>
                <span className="shrink-0 text-[11px] font-semibold text-brand">Abrir ficha</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {compacta && !semLinhas && visao === 'lista' && <div data-lista-pessoas role="region" className="grid gap-2" aria-label="Pessoas encontradas">
        <div className="flex gap-2"><Select aria-label="Ordenar pessoas" value={ordem.campo} onChange={e => setOrdem({ ...ordem, campo: e.target.value as CampoOrdem })}>
          <option value="nome">Nome</option><option value="status">Situação</option>
          {visaoLinha === 'cadastro' && <><option value="area">Área</option><option value="nivel">Nível</option><option value="tempo">Tempo de casa</option><option value="enquadramento">Enquadramento</option></>}
          {visaoLinha === 'custo' && <option value="custo">Custo do mês</option>}
          {visaoLinha === 'comportamental' && <><option value="perfil">Perfil</option><option value="motivacao">Motivação</option></>}
        </Select><button className="btn-outline shrink-0" aria-label="Inverter ordenação" onClick={() => setOrdem({ ...ordem, asc: !ordem.asc })}>{ordem.asc ? 'Crescente' : 'Decrescente'}</button></div>
        {lista.map(c => <Link key={c.id} to={`/colaboradores/${c.id}`} onPointerDown={aoPressionarFicha} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center gap-3"><Avatar nome={c.nome} foto={c.fotoDataUrl} size="sm" /><p className="flex flex-wrap items-center gap-1.5 break-words font-semibold text-slate-800">{c.nome}{contratoPorFicha.has(c.id) && <TagContrato contrato={contratoPorFicha.get(c.id)!} />}</p></div>
          <p className="mt-1 text-sm text-slate-600">{d.nomeCargo(c)} · {d.statusById.get(c.statusId ?? "")?.nome ?? 'Situação não informada'}</p>
          {visaoLinha === 'cadastro' && <p className="mt-1 text-xs text-slate-500">{d.nomeArea(c.areaId)} · {d.nomeNivel(c.nivelId)} · {d.enquadrarColab(c)}</p>}
          {visaoLinha === 'custo' && <p className="mt-1 text-sm">{competenciaLabel(mesCusto)}: {custoPorColab.has(c.id) ? formatBRL(custoPorColab.get(c.id)!.total) : 'Sem lançamentos'} · {custoPorColab.get(c.id)?.n ?? 0} lançamento(s)</p>}
          {visaoLinha === 'comportamental' && <p className="mt-1 text-sm">{c.perfilComportamental || 'Perfil não informado'}{podeVerGestao(sessao, c.id, d.colaboradores) && c.motivacao != null ? ` · Motivação: ${c.motivacao}` : ''}</p>}
          <span className="mt-1 block text-sm font-medium text-brand">Abrir ficha →</span>
        </Link>)}
        {/* Contrato de freelancer (só no filtro Freelancer): leva à tela dele. */}
        {linhasContrato.map(f => <Link key={`contrato-${f.id}`} to={linkDoContrato(f)} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center gap-3"><Avatar nome={f.nome} foto={origemFotoFreelancer(f, d.colaboradores).foto} size="sm" /><p className="flex flex-wrap items-center gap-1.5 break-words font-semibold text-slate-800">{f.nome}<TagContrato contrato={f} rotulo="Contrato de freelancer" /></p></div>
          <p className="mt-1 text-sm text-slate-600">{f.funcao || 'Função não informada'} · {STATUS_DO_CONTRATO}</p>
          <p className="mt-1 text-xs text-slate-500">{ateQuando(f) || 'Sem data de fim'} · fora do quadro</p>
          <span className="mt-1 block text-sm font-medium text-brand">Abrir contrato →</span>
        </Link>)}
      </div>}

      {semLinhas ? (
        <EmptyState
          title={direcao.length ? "Ninguém do quadro encontrado" : "Nenhum colaborador encontrado"}
          description={direcao.length ? "Só a Direção, acima, bate com a busca." : "Ajuste a busca ou os filtros."}
          icon={<Users className="h-8 w-8" />}
        />
      ) : visao === "lista" ? !compacta && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table data-lista-pessoas aria-label="Lista de colaboradores" className="w-full">
              <thead className="border-b border-slate-100 bg-slate-50/50">
                <tr>
                  <ThOrdenavel campo="nome" ordem={ordem} setOrdem={setOrdem}>Colaborador</ThOrdenavel>
                  {visaoLinha === "cadastro" && (
                    <>
                      <ThOrdenavel campo="area" ordem={ordem} setOrdem={setOrdem} className="hidden md:table-cell">Área</ThOrdenavel>
                      <ThOrdenavel campo="nivel" ordem={ordem} setOrdem={setOrdem} className="hidden sm:table-cell">Nível</ThOrdenavel>
                      <ThOrdenavel campo="tempo" ordem={ordem} setOrdem={setOrdem} className="hidden lg:table-cell">Tempo de casa</ThOrdenavel>
                      <ThOrdenavel campo="enquadramento" ordem={ordem} setOrdem={setOrdem}>Enquadramento</ThOrdenavel>
                    </>
                  )}
                  {visaoLinha === "custo" && (
                    <>
                      <ThOrdenavel campo="custo" ordem={ordem} setOrdem={setOrdem}>Custo de {competenciaLabel(mesCusto)}</ThOrdenavel>
                      <th className="th hidden md:table-cell">Composição (maiores)</th>
                      <th className="th hidden sm:table-cell">Lançamentos</th>
                    </>
                  )}
                  {visaoLinha === "comportamental" && (
                    <>
                      <ThOrdenavel campo="perfil" ordem={ordem} setOrdem={setOrdem}>Perfil</ThOrdenavel>
                      <ThOrdenavel campo="motivacao" ordem={ordem} setOrdem={setOrdem} className="hidden sm:table-cell">Motivação</ThOrdenavel>
                      <th className="th hidden md:table-cell">Área</th>
                    </>
                  )}
                  <ThOrdenavel campo="status" ordem={ordem} setOrdem={setOrdem}>Status</ThOrdenavel>
                  <th className="th" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lista.map((c, i) => {
                  const custo = custoPorColab.get(c.id);
                  return (
                  <tr key={c.id} className="group transition hover:bg-slate-50/60">
                    <td className="td">
                      <Link to={`/colaboradores/${c.id}`} onPointerDown={aoPressionarFicha} className="flex items-center gap-3">
                        {/* Contador de POSIÇÃO na lista, não um código da pessoa:
                            ele responde "quantos já conferi e quantos faltam" e
                            acompanha o filtro e a ordenação. Um número fixo por
                            colaborador seria outra coisa — viraria matrícula, e
                            aí passaria a valer como identificação. */}
                        <span className="w-6 shrink-0 text-right text-xs tabular-nums text-slate-400">{i + 1}</span>
                        <Avatar nome={c.nome} foto={c.fotoDataUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">{c.nome}</p>
                          <p className="truncate text-xs text-slate-500">{d.nomeCargo(c)}</p>
                        </div>
                        {/* Ficha que tem contrato de freelancer do mesmo CPF: a
                            pessoa aparece uma vez só, aqui, com a tag. */}
                        {contratoPorFicha.has(c.id) && <TagContrato contrato={contratoPorFicha.get(c.id)!} />}
                        {/* % de preenchimento. Só aparece quando NÃO está 100%:
                            selo em toda linha vira ruído e ensina a ignorar.
                            O ⚠ marca falta de campo obrigatório, que é outra
                            gravidade — na base real são 5 fichas de 33. */}
                        <SeloCompletude colab={c as unknown as Record<string, unknown>} />
                      </Link>
                    </td>
                    {visaoLinha === "cadastro" && (
                      <>
                        <td className="td hidden md:table-cell text-slate-500">{d.nomeArea(c.areaId)}</td>
                        <td className="td hidden sm:table-cell">{d.nomeNivel(c.nivelId)}</td>
                        <td className="td hidden lg:table-cell text-slate-500">{tempoDeCasa(c.dataAdmissao)}</td>
                        <td className="td">
                          <Badge variant={varianteEnq[d.enquadrarColab(c)] ?? "neutral"}>{d.enquadrarColab(c)}</Badge>
                        </td>
                      </>
                    )}
                    {visaoLinha === "custo" && (
                      <>
                        <td className="td font-semibold tabular-nums text-slate-800">
                          {custo ? formatBRL(custo.total) : <span className="font-normal text-slate-300">—</span>}
                        </td>
                        <td className="td hidden md:table-cell">
                          {custo ? (
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                              {custo.tipos.slice(0, 3).map((t) => (
                                <span key={t.tipo} className="inline-flex items-center gap-1 whitespace-nowrap">
                                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: corDoTipo(t.tipo) }} />
                                  {t.tipo} {formatBRL(t.valor)}
                                </span>
                              ))}
                              {custo.tipos.length > 3 && <span className="text-slate-400">+{custo.tipos.length - 3}</span>}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-300">sem lançamento no mês</span>
                          )}
                        </td>
                        <td className="td hidden sm:table-cell text-slate-500">{custo?.n ?? 0}</td>
                      </>
                    )}
                    {visaoLinha === "comportamental" && (
                      <>
                        <td className="td">
                          {c.perfilComportamental ? (
                            <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium ring-1", COR_PERFIL[c.perfilComportamental] ?? "bg-slate-50 text-slate-600 ring-slate-200")}>
                              {c.perfilComportamental}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-300">sem perfil</span>
                          )}
                        </td>
                        <td className="td hidden sm:table-cell">
                          {podeVerGestao(sessao, c.id, d.colaboradores) && c.motivacao != null ? (
                            <span className="inline-flex items-center gap-2">
                              <MotivacaoRosto score={c.motivacao} tamanho="sm" comTexto={false} />
                              <span className="text-xs tabular-nums text-slate-500">{c.motivacao}</span>
                            </span>
                          ) : (
                            <span className="text-xs text-slate-300">—</span>
                          )}
                        </td>
                        <td className="td hidden md:table-cell text-slate-500">{d.nomeArea(c.areaId)}</td>
                      </>
                    )}
                    <td className="td"><DotBadge label={d.nomeStatus(c.statusId)} cor={d.corStatus(c.statusId)} /></td>
                    <td className="td text-right">
                      <Link to={`/colaboradores/${c.id}`} onPointerDown={aoPressionarFicha} className="inline-flex text-slate-300 transition group-hover:text-brand">
                        <ChevronRight className="h-5 w-5" />
                      </Link>
                    </td>
                  </tr>
                  );
                })}
                {/* CONTRATOS DE FREELANCER, depois das fichas (só no filtro
                    Freelancer). O contador continua a contagem da lista, que é
                    o que ele responde ("quantos já conferi"); o Status diz que
                    é contrato, e as colunas do quadro ficam vazias. */}
                {linhasContrato.map((f, j) => (
                  <tr key={`contrato-${f.id}`} className="group transition hover:bg-slate-50/60">
                    <td className="td">
                      <Link to={linkDoContrato(f)} className="flex min-h-10 items-center gap-3" title="Abrir o contrato na tela de Freelancers">
                        <span className="w-6 shrink-0 text-right text-xs tabular-nums text-slate-400">{lista.length + j + 1}</span>
                        <Avatar nome={f.nome} foto={origemFotoFreelancer(f, d.colaboradores).foto} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">{f.nome}</p>
                          <p className="truncate text-xs text-slate-500">
                            {[f.funcao || "Função não informada", ateQuando(f)].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <TagContrato contrato={f} rotulo="Contrato de freelancer" />
                      </Link>
                    </td>
                    {CELULAS_DA_LENTE[visaoLinha].map((cls, k) => (
                      <td key={k} className={cls}>
                        {k === CELULAS_DA_LENTE[visaoLinha].findIndex((x) => x === "td") && (
                          <span className="text-xs text-slate-400">fora do quadro</span>
                        )}
                      </td>
                    ))}
                    <td className="td"><DotBadge label={STATUS_DO_CONTRATO} cor={d.corStatus(STATUS_FREELANCER)} /></td>
                    <td className="td text-right">
                      <Link to={linkDoContrato(f)} aria-label={`Abrir o contrato de ${f.nome}`} className="inline-flex text-slate-300 transition group-hover:text-brand">
                        <ChevronRight className="h-5 w-5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        /* Visão por setor — sanfona de áreas → subáreas → mini-cards */
        <div className="space-y-3">
          {grupos.map(({ area, total, subareas }) => {
            const aberta = areasAbertas.has(area.id);
            return (
              <Card key={area.id} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleArea(area.id)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50/60"
                >
                  <span className="flex items-center gap-3">
                    {aberta ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                    <Building2 className="h-4 w-4 text-brand" />
                    <span className="text-sm font-semibold text-slate-800">{area.nome}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    <Users className="h-3.5 w-3.5" /> {total}
                  </span>
                </button>

                {aberta && (
                  <div className="space-y-2 border-t border-slate-100 bg-slate-50/40 p-3">
                    {subareas.map(({ nome, itens }) => {
                      const chaveSub = `${area.id}::${nome}`;
                      const subAberta = subsAbertas.has(chaveSub);
                      return (
                        <div key={chaveSub} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                          <button
                            type="button"
                            onClick={() => toggleSub(chaveSub)}
                            className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-slate-50"
                          >
                            <span className="flex items-center gap-2">
                              {subAberta ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                              <span className="text-sm font-medium text-slate-700">{nome}</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                              <Users className="h-3 w-3" /> {itens.length}
                            </span>
                          </button>

                          {subAberta && (
                            <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 p-3 sm:grid-cols-2 xl:grid-cols-3">
                              {itens.map((c) => (
                                <Link
                                  key={c.id}
                                  to={`/colaboradores/${c.id}`} onPointerDown={aoPressionarFicha}
                                  className="group flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 transition hover:border-brand/40 hover:bg-slate-50/80 hover:shadow-sm"
                                >
                                  <Avatar nome={c.nome} foto={c.fotoDataUrl} size="sm" className="h-9 w-9" />
                                  <div className="min-w-0 flex-1">
                                    <p className="flex items-center gap-1.5 text-sm font-medium text-slate-800"><span className="truncate">{c.nome}</span>{contratoPorFicha.has(c.id) && <TagContrato contrato={contratoPorFicha.get(c.id)!} />}</p>
                                    <p className="truncate text-xs text-slate-500">{d.nomeCargo(c)}</p>
                                    <p className="mt-0.5 text-[11px] text-slate-400">{tempoDeCasa(c.dataInicioCargo)} no cargo</p>
                                  </div>
                                  {podeVerGestao(sessao, c.id, d.colaboradores) && (
                                    <MotivacaoRosto score={c.motivacao} tamanho="sm" comTexto={false} />
                                  )}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
          {/* Contrato não tem setor: fica num grupo próprio, depois das áreas,
              em vez de sumir da visão por setor (só no filtro Freelancer). */}
          {linhasContrato.length > 0 && (
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="flex min-w-0 items-center gap-3">
                  <Handshake className="h-4 w-4 shrink-0 text-brand" />
                  <span className="text-sm font-semibold text-slate-800">Contratos de freelancer</span>
                  <span className="truncate text-xs text-slate-500">fora do quadro, sem setor</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  <Users className="h-3.5 w-3.5" /> {linhasContrato.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 bg-slate-50/40 p-3 sm:grid-cols-2 xl:grid-cols-3">
                {linhasContrato.map((f) => (
                  <Link
                    key={`contrato-${f.id}`}
                    to={linkDoContrato(f)}
                    className="group flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 transition hover:border-brand/40 hover:bg-slate-50/80 hover:shadow-sm"
                  >
                    <Avatar nome={f.nome} foto={origemFotoFreelancer(f, d.colaboradores).foto} size="sm" className="h-9 w-9" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{f.nome}</p>
                      <p className="truncate text-xs text-slate-500">{f.funcao || "Função não informada"}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{ateQuando(f) || "Sem data de fim"}</p>
                    </div>
                    <span className="flex shrink-0 flex-col items-end gap-1"><TagContrato contrato={f} /></span>
                  </Link>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Atalho ao final: lista simples de nomes (A–Z), fora de cargos/setores */}
      {!semLinhas && (
        <div className="mt-6 flex justify-center">
          <button onClick={() => setVerNomes(true)} className="btn-outline">
            <ArrowDownAZ className="h-4 w-4" /> Ver todos os nomes (A–Z)
          </button>
        </div>
      )}

      <Modal
        aberto={verNomes}
        onFechar={() => setVerNomes(false)}
        titulo="Colaboradores em ordem alfabética"
        descricao={`${lista.length + linhasContrato.length} nome(s). Toque em um nome para abrir a ficha${linhasContrato.length ? " ou o contrato" : ""}.`}
        largura="max-w-2xl"
      >
        <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          {porLetra.map(([letra, itens]) => (
            <div key={letra}>
              <p className="sticky top-0 z-10 bg-white py-1 text-xs font-bold uppercase tracking-[0.18em] text-brand">{letra}</p>
              <ul className="grid grid-cols-1 gap-x-6 gap-y-0.5 sm:grid-cols-2">
                {itens.map((c) => (
                  <li key={c.id}>
                    <Link
                      to={`/colaboradores/${c.id}`} onPointerDown={aoPressionarFicha}
                      onClick={() => setVerNomes(false)}
                      className="block truncate rounded-md px-2 py-1 text-sm text-slate-700 transition hover:bg-slate-50 hover:text-brand"
                    >
                      {c.nome}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {linhasContrato.length > 0 && (
            <div>
              <p className="sticky top-0 z-10 bg-white py-1 text-xs font-bold uppercase tracking-[0.18em] text-brand">Contratos de freelancer</p>
              <ul className="grid grid-cols-1 gap-x-6 gap-y-0.5 sm:grid-cols-2">
                {linhasContrato.map((f) => (
                  <li key={`contrato-${f.id}`}>
                    <Link
                      to={linkDoContrato(f)}
                      onClick={() => setVerNomes(false)}
                      className="block truncate rounded-md px-2 py-1 text-sm text-slate-700 transition hover:bg-slate-50 hover:text-brand"
                    >
                      {f.nome}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Modal>

      {novo && <ColaboradorForm aberto={novo} onFechar={() => setNovo(false)} />}
    </div>
  );
}
