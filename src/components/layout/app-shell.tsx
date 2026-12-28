import { usePreferenciaVisual } from "@/lib/preferenciasVisuais";
import { destinosDaBusca } from "@/lib/buscaTelas";
import { Modal } from "@/components/ui/modal";
import { IconeVolume } from "@/components/ui/icone-volume";
import { useEffect, useState, useSyncExternalStore } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, Network, GitBranch, TrendingUp, FileText, UserCircle,
  ShieldCheck, Palmtree, ClipboardList, HardHat, BarChart3, FileSignature,
  Megaphone, Briefcase, SlidersHorizontal, Menu, X, LogOut, Clock, Send, GraduationCap, Lock, Coins, Brain, CalendarDays, MessageSquare,
  Sun, Moon, ChevronRight, Search,
  Printer, MoreHorizontal, Star, PanelLeftOpen, PanelLeftClose,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { useTema } from "@/lib/tema";
import { NotificacoesButton } from "./notificacoes-button";
import { Logo } from "@/components/brand/logo";
import { Avatar, EmptyState } from "@/components/ui/misc";
import { PERFIL_LABEL } from "@/lib/constants";
import { useSessao } from "@/lib/session";
import { logoutAuth } from "@/lib/auth";
import { useDominio } from "@/lib/dominio";
import { useColecao, configLegadaSemConta } from "@/lib/store";
import { assinarArmazem, estadoArmazem, confirmarArmazem } from "@/lib/armazemLocal";
import { modulosLiberados, moduloAcessivel, ehMaster, PERFIS_CONTRATOS_FREELANCER } from "@/lib/rbac";
import { useToast } from "@/components/ui/toast";
import { SyncButton } from "./sync-button";
import { BuscaTelas } from "./busca-telas";
import type { Perfil } from "@/data/types";

interface ItemNav {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  perfis: string[];
  grupo: string;
  destaque?: boolean; // item em evidência no menu (cor âmbar/dourada)
  sub?: boolean; // subitem (indentado sob o item anterior, ex.: sob Colaboradores)
}

const TODOS = ["ADMIN_RH", "GESTOR", "COLABORADOR"];
const GESTAO = ["ADMIN_RH", "GESTOR"];
const RH = ["ADMIN_RH"];

const NAV: ItemNav[] = [
  { href: "/painel", label: "Painel", icon: LayoutDashboard, perfis: TODOS, grupo: "Visão geral" },
  { href: "/calendario", label: "Calendário", icon: CalendarDays, perfis: RH, grupo: "Visão geral" },
  // Pessoas — operações do quadro. Desempenho e Treinamento ficam aninhados
  // sob Colaboradores (subitens indentados).
  { href: "/colaboradores", label: "Colaboradores", icon: Users, perfis: GESTAO, grupo: "Pessoas" },
  { href: "/desempenho", label: "Desempenho e desenvolvimento", icon: TrendingUp, perfis: GESTAO, grupo: "Pessoas", sub: true },
  { href: "/nps", label: "Feedback & Pesquisas", icon: MessageSquare, perfis: TODOS, grupo: "Pessoas", sub: true },
  { href: "/treinamento", label: "Treinamentos", icon: GraduationCap, perfis: GESTAO, grupo: "Pessoas", sub: true },
  { href: "/vagas", label: "Recrutamento e vagas", icon: Briefcase, perfis: RH, grupo: "Pessoas" },
  /* Contratos e participação no quadro são informações distintas. O status
     Freelancer do cadastro continua contando no quadro conforme configuração. */
  { href: "/freelancers", label: "Contratos de freelancer", icon: FileSignature, perfis: PERFIS_CONTRATOS_FREELANCER, grupo: "Pessoas" },
  { href: "/organograma", label: "Organograma", icon: Network, perfis: TODOS, grupo: "Pessoas" },
  { href: "/ponto", label: "Ponto, ausências e advertências", icon: Clock, perfis: GESTAO, grupo: "Pessoas" },
  { href: "/ferias", label: "Férias", icon: Palmtree, perfis: GESTAO, grupo: "Pessoas" },
  { href: "/integracao", label: "Onboarding e offboarding", icon: ClipboardList, perfis: GESTAO, grupo: "Pessoas" },
  { href: "/sst", label: "Saúde e segurança", icon: HardHat, perfis: GESTAO, grupo: "Pessoas" },
  // Estrutura e financeiro — estrutura e dinheiro. (A Folha Variável virou aba dentro de
  // "Ponto, ausências e advertências", junto do Ponto do mês.)
  { href: "/cargos", label: "Cargos e responsabilidades", icon: Briefcase, perfis: RH, grupo: "Estrutura e financeiro" },
  { href: "/carreira", label: "Carreira e salários", icon: GitBranch, perfis: RH, grupo: "Estrutura e financeiro" },
  { href: "/custos", label: "Financeiro do RH", icon: Coins, perfis: RH, grupo: "Estrutura e financeiro" },
  /* Performance saiu do menu na F25 (01/10/2026): o programa das equipes mora no PCP.
     O endereço /performance continua de pé e mostra o aviso com o link. */
  // Comunicação e documentos — comunicação interna e material de referência
  { href: "/endomarketing", label: "Endomarketing", icon: Megaphone, perfis: TODOS, grupo: "Comunicação e documentos" },
  { href: "/comunicacao", label: "Comunicação interna", icon: Megaphone, perfis: TODOS, grupo: "Comunicação e documentos" },
  { href: "/mensagens", label: "Mensagens e agendamentos", icon: Send, perfis: GESTAO, grupo: "Comunicação e documentos" },
  { href: "/comportamental", label: "Guia de gestão de pessoas", icon: Brain, perfis: TODOS, grupo: "Comunicação e documentos" },
  // Administração — só RH
  { href: "/relatorios", label: "Relatórios do RH", icon: BarChart3, perfis: RH, grupo: "Administração" },
  { href: "/painel-controle", label: "Configurações do RH", icon: SlidersHorizontal, perfis: RH, grupo: "Administração" },
  { href: "/lgpd", label: "Histórico de acessos", icon: ShieldCheck, perfis: RH, grupo: "Administração" },
  // Conta
  { href: "/meu-perfil", label: "Meu perfil", icon: UserCircle, perfis: TODOS, grupo: "Conta" },
];

const GRUPOS = ["Visão geral", "Pessoas", "Estrutura e financeiro", "Comunicação e documentos", "Administração", "Conta"];
const EMOJIS: Record<string, string> = {
  nps: "📊", painel: "🏠", calendario: "📅", colaboradores: "👥", desempenho: "📈", feedback: "💬", treinamento: "🎓", vagas: "💼", freelancers: "🤝", organograma: "🌳", ponto: "⏰", ferias: "🌴", integracao: "🧭", sst: "🦺", cargos: "🗂️", carreira: "🚀", custos: "💰", endomarketing: "💜", comunicacao: "📣", mensagens: "✉️", documentos: "📚", comportamental: "🧠", relatorios: "📊", aceites: "✅", "painel-controle": "⚙️", lgpd: "🔐", "meu-perfil": "👤",
};

/* NAVCONTEUDO E RODAPE MORAM AQUI FORA, e é de propósito.
 *
 * Os dois eram declarados DENTRO do AppShell. Um componente escrito dentro de
 * outro nasce com identidade nova a cada desenho, e o React decide o que
 * reaproveitar comparando o TIPO do elemento: tipo diferente = joga fora e
 * monta de novo. Ou seja, a barra lateral inteira era destruída e refeita o
 * tempo todo — e o <nav> é justamente quem tem a rolagem, com 24 itens em 6
 * grupos no perfil do RH.
 *
 * O AppShell redesenha muito: a cada navegação (useLocation), a cada mudança em
 * colaboradores/cargos/áreas/usuários (inclusive as que a sincronização traz em
 * segundo plano) e a cada grupo recolhido. O efeito para quem usa:
 *
 *  - rolava a barra até "Financeiro do RH" lá embaixo, clicava, e o menu
 *    pulava de volta para o topo — com outro item embaixo do cursor;
 *  - recolher um grupo, que é o recurso feito para encurtar o menu longo,
 *    também jogava a rolagem para o começo;
 *  - quem anda pelo teclado perdia o foco a cada clique: o Tab recomeçava do
 *    topo da página.
 *
 * Medido montando o AppShell de verdade: depois de um clique no menu, o <nav>
 * é OUTRO nó do DOM, a rolagem volta a zero e o foco cai no corpo da página —
 * enquanto <header> e <aside> continuam sendo os mesmos nós, o que isola a
 * causa nesta subárvore.
 *
 * useCallback/useMemo NÃO resolveriam: o problema é o tipo do componente, não
 * uma dependência. Ele precisa ser a mesma função entre um desenho e outro, e
 * é isso que estar no escopo do módulo garante.
 */
function NavConteudo({
  itensVisiveis, recolhidos, alternarGrupo, caminho, aoNavegar, className, favoritos,
}: {
  favoritos: string[];
  itensVisiveis: ItemNav[];
  recolhidos: Set<string>;
  alternarGrupo: (grupo: string) => void;
  caminho: string;
  aoNavegar: () => void;
  /** Espaçamento de fora: a lateral fixa já tem o recuo dela; a gaveta do celular não. */
  className?: string;
}) {
  /* Navegação agrupada e recolhível. Os ícones em relevo e a altura dos
     alvos ficam no visual-rh.css; o item ativo mantém a marca à esquerda. */
  return (
    <nav aria-label="Navegação do RH" className={cn("rh-nav min-h-0 flex-1 overflow-y-auto", className)}>
      {itensVisiveis.some(i => favoritos.includes(i.href)) && <div className="rh-nav-grupo">
        <p className="rh-nav-titulo">Favoritos</p>
        {itensVisiveis.filter(i => favoritos.includes(i.href)).map(i => <NavLink key={i.href} to={i.href} onClick={aoNavegar} className={cn("rh-nav-item", (caminho === i.href || caminho.startsWith(i.href + "/")) && "ativo")}><IconeVolume className="rh-nav-ic">{EMOJIS[i.href.slice(1)] ?? "⭐"}</IconeVolume><span className="rh-nav-rotulo">{i.label}</span></NavLink>)}
      </div>}
      {GRUPOS.map((grupo) => {
        const itens = itensVisiveis.filter((i) => i.grupo === grupo);
        if (!itens.length) return null;
        const recolhido = recolhidos.has(grupo);
        return (
          <div key={grupo} className="rh-nav-grupo">
            {/* O título do grupo virou botão: em tela baixa (ou com o menu
                inteiro liberado) a barra passa de 20 itens e o rodapé fica
                fora de alcance. Recolher o que não se usa encurta a lista, e
                a escolha fica guardada entre sessões. */}
            <button
              type="button"
              onClick={() => alternarGrupo(grupo)}
              aria-expanded={!recolhido}
              className="rh-nav-titulo"
            >
              <span className="flex-1 text-left">{grupo}</span>
              {/* Quantos itens sumiram: um grupo recolhido sem contador some da
                  cabeça de quem usa e vira "o sistema perdeu a tela". */}
              {recolhido && <span className="rh-nav-conta">{itens.length}</span>}
              <ChevronRight aria-hidden="true" className={cn("rh-nav-seta", !recolhido && "rotate-90")} />
            </button>
            <div className={cn("space-y-0.5", recolhido && "hidden")}>
              {itens.map((item) => {
                const ativo = caminho === item.href || caminho.startsWith(item.href + "/");
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.href}
                    to={item.href}
                    onClick={aoNavegar}
                    className={cn(
                      "rh-nav-item",
                      item.sub && "sub", // subitem aninhado (ex.: sob Colaboradores)
                      item.destaque && "destaque", // pílula dourada
                      ativo && "ativo",
                    )}
                  >
                    <IconeVolume className="rh-nav-ic">{EMOJIS[item.href.slice(1)] ?? <Icon className="h-[18px] w-[18px]" />}</IconeVolume>
                    <span className="rh-nav-rotulo">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

// A mesma lista já autorizada alimenta o menu e os atalhos. Os perfis
// menores recebem seus próprios destinos, na ordem de prioridade abaixo.
const PRIORIDADES = [
  ["/painel", "Painel"], ["/colaboradores", "Pessoas"], ["/calendario", "Calendário"],
  ["/ponto", "Ponto"], ["/ferias", "Férias"], ["/meu-perfil", "Perfil"],
  ["/nps", "Feedback"], ["/comunicacao", "Comunicados"],
] as const;

function atalhosRh(visiveis: ItemNav[]) {
  return PRIORIDADES.flatMap(([href, nome]) => {
    const item = visiveis.find(i => i.href === href);
    return item ? [{ ...item, nome }] : [];
  }).slice(0, 4);
}

export function AppShell() {
  const persistencia = useSyncExternalStore(assinarArmazem, estadoArmazem, estadoArmazem);
  const configAntigaPendente = configLegadaSemConta();
  const [opcoes, setOpcoes] = useState(false);
  const [compacto, setCompacto] = usePreferenciaVisual("compacto", true);
  const [movimentos, setMovimentos] = usePreferenciaVisual("movimentos", true);
  const [favoritosSalvos, setFavoritos] = usePreferenciaVisual<string[]>("favoritos", []);
  const favoritos = Array.isArray(favoritosSalvos) ? favoritosSalvos : [];

  // No html para alcançar também os diálogos em portal. O sistema operacional
  // pode reduzir os movimentos independentemente desta preferência local.
  useEffect(() => {
    document.documentElement.dataset.movimentoRh = movimentos ? "suave" : "reduzido";
    return () => { delete document.documentElement.dataset.movimentoRh; };
  }, [movimentos]);

  const location = useLocation();
  const navigate = useNavigate();
  const sessao = useSessao();
  const { tema, alternar: alternarTema } = useTema();
  const { colabById } = useDominio();
  const { items: usuarios } = useColecao("usuarios");
  const toast = useToast();
  const [aberto, setAberto] = useState(false);
  const [fixado, setFixado] = usePreferenciaVisual("menu-fixado", false);
  const [desktop, setDesktop] = useState(() => window.innerWidth >= 1024);
  const fixo = desktop && fixado;
  useEffect(() => {
    const ajustar = () => {
      const maior = window.innerWidth >= 1024;
      if (maior !== desktop) { setAberto(false); setDesktop(maior); }
    };
    window.addEventListener("resize", ajustar);
    return () => window.removeEventListener("resize", ajustar);
  }, [desktop]);
  useEffect(() => { setAberto(false); }, [location.pathname, location.search]);
  /* IR PARA UMA TELA DIGITANDO O NOME (Ctrl+K / ⌘K).
     São 25 itens em 6 grupos no perfil do RH, e vários rótulos não são o nome
     que a casa usa — ninguém procura "Ponto, ausências e advertências", procura "o
     ponto". Sem busca, chegar numa tela era rolar a barra e reconhecer. */
  const [buscando, setBuscando] = useState(false);

  // Os grupos abrem expandidos a cada entrada, conforme o padrão do painel.
  // Recolher durante o uso mantém a navegação curta sem esconder links no retorno.
  const [recolhidos, setRecolhidos] = useState<Set<string>>(() => new Set());
  const alternarGrupo = (grupo: string) => setRecolhidos(s => {
    const x = new Set(s); if (x.has(grupo)) x.delete(grupo); else x.add(grupo); return x;
  });
  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const nav = document.querySelector<HTMLElement>("[data-menu-rh]");
    const corpo = document.getElementById("rh-corpo");
    if (corpo) corpo.inert = true;
    nav?.querySelector<HTMLElement>('[aria-label="Fechar menu"]')?.focus();
    const teclado = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); setAberto(false); }
      if (e.key !== "Tab" || !nav) return;
      const itens = [...nav.querySelectorAll<HTMLElement>("a,button")].filter(el => el.getClientRects().length && !(el as HTMLButtonElement).disabled);
      const primeiro = itens[0], ultimo = itens[itens.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo?.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro?.focus(); }
    };
    document.addEventListener("keydown", teclado);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("keydown", teclado); if (corpo) corpo.inert = false; anterior?.focus({ preventScroll: true }); };
  }, [aberto]);

  // Aviso quando o armazenamento do navegador encher (cota do localStorage).
  // Sem isto, gravações falhavam em silêncio e os dados "sumiam" ao recarregar.
  useEffect(() => {
    const aviso = () =>
      toast(
        "Não foi possível concluir uma gravação neste aparelho. Confira o aviso de salvamento e tente novamente. Se faltar espaço, exporte um backup em Configurações do RH › Marca & Backup.",
        "erro",
      );
    window.addEventListener("impresilk:armazenamento-cheio", aviso);
    return () => window.removeEventListener("impresilk:armazenamento-cheio", aviso);
  }, [toast]);

  // O servidor aceitou um envio mas descartou parte dele (ex.: vínculo de O.S.
  // na apuração de performance, que agora é lançado no PCP).
  useEffect(() => {
    const aviso = (e: Event) => {
      const mensagem = (e as CustomEvent<{ mensagem?: string }>).detail?.mensagem;
      if (mensagem) toast(mensagem, "info");
    };
    window.addEventListener("impresilk:aviso-sync", aviso);
    return () => window.removeEventListener("impresilk:aviso-sync", aviso);
  }, [toast]);

  /* O atalho não dispara com o cursor dentro de campo de texto: Ctrl+K em
     alguns teclados/editores é usado para outra coisa, e roubar a tecla de
     quem está escrevendo uma observação seria pior que não ter atalho. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.key === "k" || e.key === "K") || !(e.metaKey || e.ctrlKey)) return;
      const alvo = e.target as HTMLElement | null;
      const tag = alvo?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || alvo?.isContentEditable) return;
      e.preventDefault();
      setAberto(false);
      setBuscando((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!sessao) return null;
  const colab = colabById.get(sessao.colaboradorId);
  const user = { nome: colab?.nome ?? "Usuário", perfil: sessao.perfil, foto: colab?.fotoDataUrl ?? null };
  // Permissões por módulo (Configurações do RH): além do perfil, respeita o que o
  // RH liberou para cada usuário. null = sem restrição extra.
  const liberados = modulosLiberados(sessao, usuarios);
  const itensVisiveis = NAV.filter(
    (i) => i.perfis.includes(sessao.perfil) && moduloAcessivel(i.href.slice(1), liberados),
  );
  // Bloqueio por URL direta: se o módulo da rota atual não está liberado, nega o acesso.
  const moduloAtual = location.pathname.split("/")[1] || "painel";
  const telaAtual = itensVisiveis.find(i => location.pathname === i.href || location.pathname.startsWith(i.href + "/"));
  const atalhos = atalhosRh(itensVisiveis);
  const rotaBloqueada = !moduloAcessivel(moduloAtual, liberados);

  return (
    <div data-densidade={compacto ? "compacta" : "confortavel"} className="rh-app flex min-h-screen bg-[var(--bg)]">
      <a href="#conteudo-rh" className="rh-pular-conteudo" onClick={e => { e.preventDefault(); document.getElementById("conteudo-rh")?.focus(); }}>Ir para o conteúdo</a>
      {aberto && <div className="fixed inset-0 z-40 bg-brand-ink/40 backdrop-blur-sm" onClick={() => setAberto(false)} />}
      <aside id="menu-rh" data-menu-rh={aberto || undefined} role={aberto ? "dialog" : undefined}
        aria-modal={aberto || undefined} aria-label="Menu do RH"
        className={cn("rh-sidebar rh-side flex-col border-r border-slate-200 bg-white",
          aberto ? "rh-gaveta flex" : fixo ? "flex" : "hidden")}>
        <div className="rh-side-marca">
          <Logo variant={tema === "escuro" ? "white" : "color"} className="h-11" />
          {desktop && <button type="button" className="btn-ghost min-h-11 min-w-11"
            title={fixo ? "Recolher lateral" : "Fixar menu lateral"}
            aria-label={fixo ? "Recolher lateral" : "Fixar menu lateral"}
            onClick={() => { setFixado(!fixado); setAberto(false); }}>
            {fixo ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />}
          </button>}
          {aberto && <button aria-label="Fechar menu" onClick={() => setAberto(false)} className="btn-ghost min-h-11 min-w-11">
            <X className="h-5 w-5" />
          </button>}
        </div>
        <NavConteudo favoritos={favoritos} itensVisiveis={itensVisiveis} recolhidos={recolhidos} alternarGrupo={alternarGrupo} caminho={location.pathname} aoNavegar={() => setAberto(false)} />
      </aside>

      {/* Só as telas que este perfil enxerga: a busca não pode revelar a
          existência de uma tela que a pessoa não pode abrir. */}
      <BuscaTelas
        telas={destinosDaBusca(itensVisiveis.map((i) => ({ href: i.href, label: i.label, grupo: i.grupo })), ehMaster(sessao))}
        aberto={buscando}
        onFechar={() => setBuscando(false)}
      />

      <div id="rh-corpo" className="flex min-w-0 flex-1 flex-col">
        <header className="rh-topbar glass sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200/70 px-4 sm:px-6">
          <button type="button" onClick={() => fixo ? setFixado(false) : setAberto(true)}
            className="btn-ghost rh-menu-botao min-h-11 min-w-11 p-1.5" aria-controls="menu-rh"
            aria-expanded={fixo || aberto} aria-label={fixo ? "Recolher menu" : "Abrir menu"}>
            {fixo ? <PanelLeftClose size={21} /> : <Menu size={22} />}
          </button>
          {!fixo && <Logo variant={tema === "escuro" ? "white" : "color"} className="rh-topo-marca" />}
          {/* A lupa fica ao lado do menu: no celular é o único jeito de chegar
              numa tela sem abrir a gaveta e rolar 25 itens. */}
          <button
            onClick={() => setBuscando(true)}
            className="rh-abrir-busca flex min-h-11 min-w-11 items-center gap-2 px-3 py-1.5 text-slate-600"
            aria-label="Ir para uma tela"
            title="Ir para uma tela (Ctrl+K)"
          >
            <Search className="h-[18px] w-[18px]" />
            <span className="text-sm"><span className="sm:hidden">Buscar</span><span className="hidden sm:inline">Buscar no RH</span></span><kbd className="hidden rounded border border-slate-200 px-1.5 text-[10px] text-slate-500 xl:inline">Ctrl+K</kbd>
          </button>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <div className="hidden min-w-0 max-w-44 text-right sm:block">
                <p className="truncate text-sm font-medium text-slate-800" title={user.nome}>{user.nome}</p>
                <p className="text-xs text-slate-500">{PERFIL_LABEL[user.perfil]}</p>
              </div>
              <NotificacoesButton />
              {/* "Salvar PDF" em toda tela (pedido do Léo, 07/09/2026): a
                  impressão do navegador com a folha de estilo de impressão —
                  menu, cabeçalho e botões somem, o conteúdo ocupa a página
                  inteira. "Salvar como PDF" é o destino padrão em qualquer
                  navegador, sem biblioteca e sem tela por tela. */}
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 text-sm font-medium text-slate-600 transition-all duration-200 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.97]"
                title="Salvar esta tela em PDF (imprimir)"
                aria-label="Salvar em PDF"
              >
                <Printer className="h-[18px] w-[18px]" />
                <span className="hidden xl:inline">PDF</span>
              </button>
              <button
                onClick={alternarTema}
                className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 transition-all duration-200 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.97]"
                title={tema === "escuro" ? "Mudar para tema claro" : "Mudar para tema escuro"}
                aria-label={tema === "escuro" ? "Tema claro" : "Tema escuro"}
              >
                {tema === "escuro" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
              </button>
              {sessao.perfil === "ADMIN_RH" && <SyncButton />}
              <span className="hidden sm:inline-flex"><Avatar nome={user.nome} foto={user.foto} size="sm" /></span>
              <button
                onClick={() => { logoutAuth(); navigate("/login"); }}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 transition-all duration-200 hover:border-red-200 hover:bg-red-50 hover:text-red-600 active:scale-[0.97]"
                title="Sair do sistema"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sair</span>
              </button>
              <button className="btn-ghost min-h-10 min-w-10" aria-label="Mais opções" onClick={() => setOpcoes(true)}><MoreHorizontal className="h-5 w-5" /></button>
            </div>
          </div>
        </header>
        {configAntigaPendente && <div role="alert" className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100 sm:px-6">Há uma configuração antiga pendente de identificar a conta. A cópia foi preservada e o envio dessa configuração está pausado.</div>}
        {persistencia !== "ok" && <div data-persistencia-local role={persistencia === "erro" ? "alert" : "status"} className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100 sm:px-6">
          <span>{persistencia === "pendente" ? "Cópia local de recuperação salva. Concluindo a gravação no aparelho…" : "Não foi possível concluir uma gravação neste aparelho. Confira a alteração e tente novamente."}</span>
          {persistencia === "erro" && <button type="button" className="min-h-10 rounded-lg border border-amber-300 px-3 font-semibold dark:border-amber-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => { void confirmarArmazem(); }}>Tentar concluir gravação</button>}
        </div>}
        <Modal aberto={opcoes} onFechar={() => setOpcoes(false)} titulo="Opções da conta" largura="max-w-sm">
          <p className="mb-3 text-sm">{user.nome} · {PERFIL_LABEL[user.perfil]}</p>
          <div className="grid gap-2">
            <button className="btn-outline min-h-11" aria-pressed={compacto} onClick={() => setCompacto(!compacto)}>Densidade: {compacto ? "compacta" : "confortável"}</button>
            <button className="btn-outline min-h-11" aria-pressed={movimentos} onClick={() => setMovimentos(!movimentos)}>Movimentos: {movimentos ? "suaves" : "reduzidos"}</button>
            <button className="btn-outline min-h-11" onClick={() => { setOpcoes(false); navigate('/meu-perfil'); }}>Meu perfil</button>
            <button className="btn-outline min-h-11" onClick={() => { setOpcoes(false); setTimeout(() => window.print(), 0); }}>Salvar esta tela em PDF</button>
            <button className="btn-outline min-h-11" onClick={alternarTema}>{tema === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro'}</button>
            <button className="btn-outline min-h-11" onClick={() => { setOpcoes(false); logoutAuth(); navigate('/login'); }}>Sair do sistema</button>
          </div>
        </Modal>

        <main id="conteudo-rh" tabIndex={-1} key={location.pathname} className="rh-conteudo mx-auto w-full max-w-7xl flex-1 animate-fade-in px-4 py-4 sm:px-6 lg:px-8">
          {telaAtual && <nav aria-label="Localização" className="rh-localizacao no-print mb-3 flex items-center gap-2 text-xs text-slate-500"><div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5"><span>{telaAtual.grupo}</span><ChevronRight aria-hidden="true" className="h-3 w-3" /><span aria-current="page" className="font-semibold text-slate-700">{telaAtual.label}</span></div><button type="button" className="rh-favoritar ml-auto inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3" aria-pressed={favoritos.includes(telaAtual.href)} onClick={() => setFavoritos(favoritos.includes(telaAtual.href) ? favoritos.filter(f => f !== telaAtual.href) : [...favoritos, telaAtual.href])}><Star aria-hidden="true" className={cn("h-4 w-4", favoritos.includes(telaAtual.href) && "fill-current text-amber-600")} />{favoritos.includes(telaAtual.href) ? "Favorito" : "Favoritar"}</button></nav>}
          {rotaBloqueada ? (
            <EmptyState
              title="Acesso restrito"
              description="Seu usuário não tem permissão para este módulo. Fale com o RH (Configurações do RH)."
              icon={<Lock className="h-8 w-8" />}
            />
          ) : (
            <Outlet />
          )}
        </main>
        <nav className="imp-atalhos no-print" aria-label="Atalhos do RH">
          {atalhos.map(({ href, nome, icon: Icon }) => (
            <NavLink key={href} to={href} end onClick={e => {
              if (location.pathname === href && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                document.getElementById("conteudo-rh")?.scrollTo({ top: 0 });
              }
            }}>
              <Icon className="h-5 w-5" /><span>{nome}</span>
            </NavLink>
          ))}
          <button type="button" aria-controls="menu-rh" aria-expanded={aberto}
            className={atalhos.some(i => i.href === location.pathname) ? undefined : "imp-atual"}
            onClick={() => fixo ? setBuscando(true) : setAberto(true)}>
            {fixo ? <Search aria-hidden="true" /> : <MoreHorizontal aria-hidden="true" />}
            <span>{fixo ? "Buscar" : "Mais"}</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
