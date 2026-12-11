import { quantidadeFilhos, erroDatasCadastro, erroContatosCadastro } from "@/lib/edicaoCadastro";
import { useHoje } from '@/lib/useHoje';
import { FormularioFerias } from '@/components/ferias/formulario-ferias';
import { ResumoFerias } from '@/components/ferias/resumo-ferias';
import { estadoFerias } from '@/lib/feriasPeriodos';
import { tituloPago } from "@/lib/mubiPagamentos";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import {
  ArrowLeft, Pencil, UserMinus, FileText, Upload, ExternalLink, Trash2, Plus,
  IdCard, Briefcase, Palmtree, Target, History, Lock, Wallet, Brain, Smile, Activity, Camera,
  Eye, Ear, Hand, Plane, ChevronLeft, ChevronRight, LayoutGrid, AlertTriangle,
} from "lucide-react";
import { Card, CardBody, CardHeader, SecaoColapsavel } from "@/components/ui/card";
import { Avatar, Field, EmptyState, Progress } from "@/components/ui/misc";
import { HumorIndicador, PerfilComportamentalBadge, MotivacaoRosto, PerfilComportamentalGuia } from "@/components/ui/indicadores";
import { DESC_PERFIL_COMPORTAMENTAL, COR_PERFIL_COMPORTAMENTAL, ARQUETIPOS } from "@/lib/constants";
import { Badge, DotBadge } from "@/components/ui/badge";
import { useAbaNaUrl } from "@/lib/useAbaNaUrl";
import { Tabs } from "@/components/ui/tabs";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { Campo, Input, Select } from "@/components/ui/form";
import { CampoEditavel } from "@/components/ui/campo-editavel";
import { ColaboradorForm } from "@/components/colaboradores/colaborador-form";
import { useToast } from "@/components/ui/toast";
import { useColecao } from "@/lib/store";
import { useCicloAtivo } from "@/lib/ciclo";
import { useDominio, senioridadeDe as senioridade, enquadrar, noQuadro, faixaDefinida } from "@/lib/dominio";
import { useSessao } from "@/lib/session";
import { podeVerColaborador, podeVerDadosSensiveis, podeVerGestao, podeEditarFicha, colaboradoresVisiveis } from "@/lib/rbac";
import { registrarAcesso } from "@/lib/lgpd";
import { removerSenhaUsuario } from "@/lib/auth";
import { formatBRL, formatCPF, maskCPF, formatDate, tempoDeCasa, parseData, diaLocalISO, diasDeCalendario } from "@/lib/format";
import { somaPorTipo, serieMensal, totalDe, competenciasDisponiveis, competenciaLabelLongo, corDoTipo, TIPOS_ENCARGO } from "@/lib/folha";
import { valorDigitado, dinheiroAmbiguo } from "@/lib/pontoFolha";
import { comprimirImagem } from "@/lib/imagem";
import { putBlob, getBlob, delBlob } from "@/lib/blobstore";
import { abrirAnexoEmNovaAba } from "@/lib/abrirArquivo";
import { enviarArquivoNuvem, buscarArquivoNuvem } from "@/lib/sync";
import { BarrasVerticais } from "@/components/charts/charts";
import { CATEGORIAS_DOCUMENTO, CATEGORIAS_SST, COR_POSICAO_FAIXA, JANELA_ALERTA_DIAS, NIVEIS_RISCO, CATEGORIAS_CNH, ESTILOS_APRENDIZAGEM, EMPRESAS, HUMORES, MODELOS_CAMISA, TAMANHOS_CAMISA, TAMANHOS_CALCA, NUMEROS_BOTA } from "@/lib/constants";
import { HOJE } from "@/data/_gen";
import { situacaoFerias, situacaoExperiencia, inicioDoHistorico } from "@/lib/clt";
import { vinculosDoColaborador } from "@/lib/vinculos";
import { registrarMovimentacaoDeCarreira } from "@/lib/movimentacoes";
import type { Colaborador } from "@/data/types";
import { BlocoCompletude } from "@/components/colaboradores/completude";
import { competenciaPagto } from "@/lib/custos";
import { SeloIdPessoa } from "@/components/colaboradores/id-pessoa";

const diasAte = (d?: string | null) => diasDeCalendario(d, HOJE);

// Confere os dois dígitos verificadores do CPF (mesma regra do cadastro
// completo — a edição no lugar não pode ser a porta de entrada de CPF inválido).
function cpfValido(cpf: string): boolean {
  const n = cpf.replace(/\D/g, "");
  if (n.length !== 11 || /^(\d)\1{10}$/.test(n)) return false;
  const dv = (base: string, pesoInicial: number) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (pesoInicial - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(n.slice(0, 9), 10) === Number(n[9]) && dv(n.slice(0, 10), 11) === Number(n[10]);
}

/**
 * O novo gestor está abaixo desta pessoa na hierarquia (ou é ela mesma)?
 *
 * Sem esta trava dá para fazer A reportar a B e B reportar a A: o organograma
 * vira um laço infinito e qualquer tela que suba a cadeia trava o navegador.
 */
function criaCicloDeGestor(id: string, novoGestorId: string, colabById: Map<string, Colab>): boolean {
  let atual: string | null | undefined = novoGestorId;
  const vistos = new Set<string>();
  while (atual) {
    if (atual === id) return true;
    if (vistos.has(atual)) return false; // ciclo pré-existente: não é culpa desta troca
    vistos.add(atual);
    atual = colabById.get(atual)?.gestorId;
  }
  return false;
}

// Idade em anos a partir de uma data de nascimento (ISO). Retorna null se ausente/inválida.
function idadeAnos(nascimento?: string | null): number | null {
  const n = parseData(nascimento);
  if (!n) return null;
  let anos = HOJE.getFullYear() - n.getFullYear();
  const m = HOJE.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && HOJE.getDate() < n.getDate())) anos -= 1;
  return anos < 0 ? 0 : anos;
}

// Selo compacto do estilo de aprendizagem (ícone + nome). Visual/Auditivo/Cinestésico.
const ICONE_ESTILO: Record<string, typeof Eye> = { Visual: Eye, Auditivo: Ear, Cinestésico: Hand, Cinestesico: Hand };
function EstiloAprendizagemBadge({ estilo }: { estilo?: string | null }) {
  if (!estilo) return <span className="text-xs text-slate-400">—</span>;
  const Icon = ICONE_ESTILO[estilo] ?? Brain;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700" title={`Estilo de aprendizagem: ${estilo}`}>
      <Icon className="h-4 w-4 text-brand" /> {estilo}
    </span>
  );
}

// Selo compacto do arquétipo (ícone + nome, na cor do perfil) — mesmo padrão.
function ArquetipoMini({ perfil }: { perfil?: string | null }) {
  if (!perfil) return <span className="text-xs text-slate-400">—</span>;
  const cor = COR_PERFIL_COMPORTAMENTAL[perfil] ?? "#64748b";
  const nome = ARQUETIPOS[perfil]?.arquetipo ?? perfil;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium" style={{ color: cor }} title={`Arquétipo: ${nome}`}>
      <Brain className="h-4 w-4" /> {nome}
    </span>
  );
}

export default function ColaboradorFicha() {
  const { id = "" } = useParams();
  const sessao = useSessao();
  const d = useDominio();
  const c = d.colabById.get(id);
  const podeVer = podeVerColaborador(sessao, id, d.colaboradores);
  const sens = podeVerDadosSensiveis(sessao, id);
  const verGestao = podeVerGestao(sessao, id, d.colaboradores);

  // Navegação por nome (setas ◀ ▶ na ficha): lista visível ao usuário, em ordem
  // alfabética, só ativos (mantém o "ver apenas ativos"). Se a ficha aberta for de
  // um inativo, ele entra na lista para a navegação funcionar a partir dele.
  const { anterior, proximo } = useMemo(() => {
    const vis = colaboradoresVisiveis(sessao, d.colaboradores).filter(noQuadro);
    if (c && !vis.some((x) => x.id === c.id)) vis.push(c);
    vis.sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
    const i = vis.findIndex((x) => x.id === id);
    return { anterior: i > 0 ? vis[i - 1] : null, proximo: i >= 0 && i < vis.length - 1 ? vis[i + 1] : null };
  }, [sessao, d.colaboradores, c, id]);

  useEffect(() => {
    if (podeVer && sens && sessao && sessao.colaboradorId !== id) {
      const nome = d.colabById.get(sessao.colaboradorId)?.nome ?? "Usuário";
      registrarAcesso(sessao, nome, { acao: "VISUALIZAR_DADOS_SENSIVEIS", recurso: "Colaborador:Ficha", colaboradorId: id, detalhe: c?.nome });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (sessao?.conferindoAcesso) return <EmptyState title="Conferindo acesso" description="Aguarde a validação das permissões para consultar esta ficha." />;
  if (!c) return <EmptyState title="Colaborador não encontrado" />;
  if (!podeVer) {
    return <EmptyState title="Acesso restrito" description="Você não tem permissão para ver este colaborador." icon={<Lock className="h-8 w-8" />} />;
  }

  return <FichaConteudo c={c} sens={sens} verGestao={verGestao} podeEditar={podeEditarFicha(sessao, id, d.colaboradores)} anterior={anterior} proximo={proximo} />;
}

type Colab = import("@/data/types").Colaborador;

// ---------------------------------------------------------------------------
// Ação disparada por um aviso de "Precisa de atenção".
//
// Cada aviso do Resumo 360º é um botão: clicar leva à aba onde o problema se
// resolve E JÁ ABRE a edição do registro certo. Antes o aviso só informava —
// quem lia tinha de adivinhar onde agir e caçar a linha na lista.
// ---------------------------------------------------------------------------
type AcaoFicha =
  | { tipo: "admissao" }
  | { tipo: "ferias"; aquisitivoInicio: string; aquisitivoFim: string }
  | { tipo: "documento"; id: string }
  | { tipo: "experiencia" }
  | { tipo: "nr"; id: string };

const ABAS_FICHA = ["resumo", "dados", "docs", "ferias", "financeiro", "comportamental", "desenv", "hist"];

function FichaConteudo({ c, sens, verGestao, podeEditar, anterior, proximo }: { c: Colab; sens: boolean; verGestao: boolean; podeEditar: boolean; anterior: Colab | null; proximo: Colab | null }) {
  const d = useDominio();
  const navegar = useNavigate();
  const toast = useToast();
  const { atualizar } = useColecao("colaboradores");
  const fotoRef = useRef<HTMLInputElement>(null);
  const [editar, setEditar] = useState(false);
  /* Veio do "Editar minha ficha" do Meu perfil (navigate com state): abre a
     edição direto. Era o caminho que faltava para a Direção, que não aparece
     na lista do quadro (pedido do dono de 12/10/2026). Quem não pode editar
     cai na ficha normal. O state é limpo para um F5 não reabrir o modal. */
  const local = useLocation();
  const pedidoEditar = (local.state as { editar?: boolean } | null)?.editar === true;
  useEffect(() => {
    if (!pedidoEditar) return;
    if (podeEditar) setEditar(true);
    navegar({ pathname: local.pathname, search: local.search, hash: local.hash }, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidoEditar]);
  const [desligar, setDesligar] = useState(false);
  const [aba, setAba] = useAbaNaUrl("ficha-colaborador", ABAS_FICHA, "resumo");
  const [experiencia, setExperiencia] = useState(false);
  // Pedido pendente para a aba de destino (ela abre o modal e devolve null).
  const [pedido, setPedido] = useState<AcaoFicha | null>(null);

  // Leva o clique do aviso até onde se resolve. Documento e férias moram em
  // abas desta ficha; NR mora na tela de SST (a ficha não tem aba de NR) e vai
  // por rota, com o id no state para a SST já abrir a renovação.
  const executar = (a: AcaoFicha) => {
    if (a.tipo === "admissao") { setAba("dados"); return; }
    if (a.tipo === "experiencia") { setExperiencia(true); return; }
    if (a.tipo === "nr") { navegar("/sst", { state: { renovarNr: a.id } }); return; }
    setAba(a.tipo === "ferias" ? "ferias" : "docs");
    setPedido(a);
  };
  const consumir = () => setPedido(null);
  const cargo = c.cargoId ? d.cargoById.get(c.cargoId) : undefined;
  const enq = d.enquadrarColab(c);
  const corEnq = COR_POSICAO_FAIXA[enq];
  const onFoto = async (f: File) => {
    if (!f.type.startsWith("image/")) {
      toast("Selecione um arquivo de imagem.", "erro");
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      toast("Imagem muito grande. Escolha uma de até 8 MB.", "erro");
      return;
    }
    try {
      // Comprime para miniatura leve (~20 KB) antes de salvar — evita estourar o armazenamento.
      const thumb = await comprimirImagem(f);
      atualizar(c.id, { fotoDataUrl: thumb });
      toast("Foto atualizada.");
    } catch {
      toast("Não foi possível processar a imagem.", "erro");
    }
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <Link to="/colaboradores" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand">
          <ArrowLeft className="h-4 w-4" /> <span className="hidden sm:inline">Voltar para colaboradores</span><span className="sm:hidden">Voltar</span>
        </Link>
        {/* Navegação entre colaboradores (ordem alfabética dos visíveis/ativos). */}
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => anterior && navegar(`/colaboradores/${anterior.id}`)}
            disabled={!anterior}
            title={anterior ? `Anterior: ${anterior.nome}` : "Primeiro da lista"}
            aria-label="Colaborador anterior"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-600 transition hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronLeft className="h-4 w-4" /> <span className="hidden sm:inline">Anterior</span>
          </button>
          <button
            type="button"
            onClick={() => proximo && navegar(`/colaboradores/${proximo.id}`)}
            disabled={!proximo}
            title={proximo ? `Próximo: ${proximo.nome}` : "Último da lista"}
            aria-label="Próximo colaborador"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-600 transition hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <span className="hidden sm:inline">Próximo</span> <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <Card className="mb-3">
        <CardBody className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="flex w-full min-w-0 items-center gap-4 sm:w-auto sm:min-w-[20rem] sm:flex-1">
          <div className="relative shrink-0">
            <Avatar nome={c.nome} foto={c.fotoDataUrl} size="lg" />
            {podeEditar && (
              <>
                <input
                  ref={fotoRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => { if (e.target.files?.[0]) onFoto(e.target.files[0]); e.target.value = ""; }}
                />
                <button
                  type="button"
                  onClick={() => fotoRef.current?.click()}
                  title="Enviar foto"
                  aria-label="Enviar foto do colaborador"
                  className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm hover:text-brand"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-brand-ink">Ficha · {c.nome}</h1>
              <DotBadge label={d.nomeStatus(c.statusId)} cor={d.corStatus(c.statusId)} />
              {c.experienciaProrrogadaEm && !c.experienciaDecididaEm && noQuadro(c) && (
                <Badge variant="info">Experiência prorrogada 45 + 45</Badge>
              )}
              {/* O ID da pessoa: o gravado na ficha (D-004), que não muda quando
                  o CPF é corrigido; sem ele, os 6 primeiros dígitos do CPF. É a
                  chave pela qual o ERP e os outros sistemas a reconhecem. Nome
                  só exibe. A marca de divergência e a troca (só admin) moram no selo. */}
              <SeloIdPessoa cadastro={c} colecao="colaboradores" podeTrocar={podeEditar && sens} />
            </div>
            <p className="mt-0.5 text-sm text-slate-500">
              {d.nomeCargo(c)} · {d.nomeArea(c.areaId)} · Nível {d.nomeNivel(c.nivelId)} ({senioridade(c.nivelId)})
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {tempoDeCasa(c.dataAdmissao)} de casa · Admissão em {formatDate(c.dataAdmissao)}
              {c.dataInicioCargo && <> · {tempoDeCasa(c.dataInicioCargo)} no cargo atual</>}
            </p>
          </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto sm:justify-end">
            {verGestao && c.motivacao != null && (
              <div className="flex flex-col items-center rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-1.5">
                <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Motivação</span>
                <MotivacaoRosto score={c.motivacao} anterior={c.motivacaoAnterior} tamanho="lg" />
              </div>
            )}
            {verGestao && c.perfilComportamental && (
              <div className="flex flex-col items-center rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-1.5">
                <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Arquétipo</span>
                <ArquetipoMini perfil={c.perfilComportamental} />
              </div>
            )}
            {c.estiloAprendizagem && (
              <div className="flex flex-col items-center rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-1.5">
                <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Aprendizagem</span>
                <EstiloAprendizagemBadge estilo={c.estiloAprendizagem} />
              </div>
            )}
            <DotBadge label={`Enquadramento: ${enq}`} cor={corEnq} />
            {podeEditar && (
              <>
                <button className="btn-outline" onClick={() => setEditar(true)}><Pencil className="h-4 w-4" /> Editar</button>
                {!c.dataDesligamento && !c.ehDirecao && (
                  <button className="btn-ghost text-red-600" onClick={() => setDesligar(true)}><UserMinus className="h-4 w-4" /> Desligar</button>
                )}
              </>
            )}
          </div>
        </CardBody>
      </Card>

      {/* QUANTO DA FICHA ESTÁ PREENCHIDO. Fica no topo, antes das abas: é a
          primeira coisa a saber sobre um cadastro, e o único lugar onde a
          lacuna aparece antes de ser necessária. */}
      {podeEditar && <BlocoCompletude colab={c as unknown as Record<string, unknown>} />}

      <Tabs
        idPersistencia="ficha-colaborador"
        ativa={aba}
        aoMudar={(id) => { setAba(id); setPedido(null); }}
        abas={[
          { id: "resumo", label: "Resumo 360º", icon: <LayoutGrid className="h-4 w-4" />, conteudo: <AbaResumo360 c={c} onAgir={podeEditar ? executar : undefined} /> },
          { id: "dados", label: "Dados", icon: <IdCard className="h-4 w-4" />, conteudo: <AbaDados key={c.id} c={c} sens={sens} cargo={cargo} podeEditar={podeEditar} verGestao={verGestao} onEditarCompleto={() => setEditar(true)} /> },
          { id: "docs", label: "Documentos", icon: <FileText className="h-4 w-4" />, conteudo: <AbaDocumentos colaboradorId={c.id} podeEditar={podeEditar} sens={sens} nome={c.nome} pedido={pedido?.tipo === "documento" ? pedido : null} onConsumir={consumir} /> },
          { id: "ferias", label: "Férias", icon: <Palmtree className="h-4 w-4" />, conteudo: <AbaFerias colaboradorId={c.id} podeEditar={podeEditar} pedido={pedido?.tipo === "ferias" ? pedido : null} onConsumir={consumir} /> },
          { id: "financeiro", label: "Financeiro", icon: <Wallet className="h-4 w-4" />, conteudo: <AbaFinanceiro key={c.id} c={c} sens={sens} /> },
          ...(verGestao ? [{ id: "comportamental", label: "Comportamental", icon: <Brain className="h-4 w-4" />, conteudo: <AbaComportamental c={c} /> }] : []),
          { id: "desenv", label: "Desenvolvimento", icon: <Target className="h-4 w-4" />, conteudo: <AbaDesenvolvimento colaboradorId={c.id} /> },
          { id: "hist", label: "Histórico", icon: <History className="h-4 w-4" />, conteudo: <AbaHistorico colaboradorId={c.id} /> },
        ]}
      />

      {editar && podeEditar && <ColaboradorForm aberto={editar} onFechar={() => setEditar(false)} editar={c} />}
      <DesligarModal aberto={desligar} onFechar={() => setDesligar(false)} c={c} />
      <DecidirExperienciaModal
        aberto={experiencia}
        onFechar={() => setExperiencia(false)}
        c={c}
        onDesligar={() => { setExperiencia(false); setDesligar(true); }}
        onAbrirCadastro={() => { setExperiencia(false); setEditar(true); }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Resumo 360º — o que estava espalhado por 7 abas, numa tela só.
// Junta os prazos que custam dinheiro (férias da CLT, contrato de experiência),
// o que está vencendo (documento, NR) e o volume de cada área da ficha, para o
// RH bater o olho e saber onde precisa agir.
// ---------------------------------------------------------------------------
function AbaResumo360({ c, onAgir }: { c: Colaborador; onAgir?: (a: AcaoFicha) => void }) {
  const hoje = useHoje();
  const d = useDominio();
  const { items: ferias } = useColecao("ferias");
  const { items: documentos } = useColecao("documentos");
  const { items: certificacoesNr } = useColecao("certificacoesNr");
  const { items: treinamentos } = useColecao("treinamentos");
  const { items: advertencias } = useColecao("advertencias");
  const { items: ausencias } = useColecao("ausencias");
  const { items: movimentacoes } = useColecao("movimentacoes");
  const { items: avaliacoes } = useColecao("avaliacoes");

  const meus = <T extends { colaboradorId: string }>(arr: T[]) => arr.filter((x) => x.colaboradorId === c.id);
  // O corte sai de TODA a base, não só das férias desta pessoa: o que define
  // até onde o sistema enxerga é quando a empresa começou a lançar.
  const sFerias = situacaoFerias(c, meus(ferias), hoje, inicioDoHistorico(ferias));
  const sExp = situacaoExperiencia(c);
  const vinc = vinculosDoColaborador(c.id);

  const diasPara = (v?: string | null) => diasDeCalendario(v, hoje);
  const docsVencendo = meus(documentos).filter((x) => { const dd = diasPara(x.dataVencimento); return !isNaN(dd) && dd <= JANELA_ALERTA_DIAS; });
  const nrsVencendo = meus(certificacoesNr).filter((x) => { const dd = diasPara(x.dataValidade); return !isNaN(dd) && dd <= JANELA_ALERTA_DIAS; });

  // Cada aviso carrega o que fazer a respeito (`acao`) e o rótulo do botão.
  // Sem isso o aviso era um beco sem saída: dizia o problema e parava ali.
  const alertas: { texto: string; grave: boolean; acao?: AcaoFicha; rotulo?: string }[] = [];
  const desligado = !!c.dataDesligamento || c.statusId === "inativo";

  // Sem data de admissão nada da CLT pode ser calculado — e a ficha dizia
  // "Nada pendente", como se soubesse. É o contrário: não dá para saber.
  if (!desligado && !c.dataAdmissao) {
    alertas.push({
      grave: true,
      texto: "Sem data de admissão: férias e contrato de experiência não podem ser calculados para esta pessoa.",
      rotulo: "Preencher",
      acao: { tipo: "admissao" },
    });
  }
  if (!desligado && sFerias && sFerias.situacao !== "em-dia") {
    alertas.push({
      // "sem-registro" não é alarme: é o sistema dizendo que não enxerga aquele
      // período. Tratar como grave era o que fazia dez anos de casa virarem
      // "VENCIDAS há 3.847 dias" na cara de quem abre a ficha.
      grave: sFerias.situacao === "vencida",
      texto: sFerias.situacao === "vencida"
        /* Agendar NÃO quita o período (ver clt.ts), então o alerta continua —
           mas repeti-lo igual para quem já marcou as férias faz parecer que o
           sistema não registrou o lançamento. Dizer que existe agendamento
           mantém a cobrança de pé e mostra que o passo seguinte já foi dado. */
        ? `Prazo de férias encerrado há ${Math.abs(sFerias.diasParaLimite)} dia(s), em ${sFerias.limiteConcessao.toLocaleDateString("pt-BR")}. Confira gozos realizados e saldo com o RH.`
          + (sFerias.diasAgendados > 0 && sFerias.agendadoPara
            ? ` Já há ${sFerias.diasAgendados} dia(s) agendados para ${sFerias.agendadoPara.toLocaleDateString("pt-BR")}; confira se as datas atendem ao prazo.`
            : "")
        : sFerias.situacao === "sem-registro"
        ? `Histórico ou direito de férias a conferir no aquisitivo iniciado em ${sFerias.aquisitivoInicio.toLocaleDateString("pt-BR")}. Confira os registros antes de programar.`
        : `Férias a conceder até ${sFerias.limiteConcessao.toLocaleDateString("pt-BR")} (${sFerias.diasParaLimite} dia(s)). Confira a programação completa.`,
      rotulo: sFerias.situacao === "sem-registro" ? "Conferir férias" : "Agendar férias",
      acao: {
        tipo: "ferias",
        aquisitivoInicio: diaLocalISO(sFerias.aquisitivoInicio),
        // Véspera: `direitoDesde` é o dia em que o direito NASCE, ou seja o
        // primeiro dia do período seguinte. Gravar ele como "fim" fazia um
        // período terminar no mesmo dia em que o outro começa — e a tela /ferias,
        // que lê este campo como prazo, pintava "vencido" um dia antes.
        aquisitivoFim: diaLocalISO(new Date(sFerias.direitoDesde.getTime() - 86400000)),
      },
    });
  }
  if (!desligado && sExp && sExp.situacao !== "primeiro-periodo") {
    alertas.push({
      grave: sExp.situacao === "expirou",
      texto: sExp.situacao === "expirou"
        ? `Contrato de experiência expirou em ${sExp.fim.toLocaleDateString("pt-BR")} — já é por prazo indeterminado.`
        : `Contrato de experiência termina em ${sExp.fim.toLocaleDateString("pt-BR")} (${sExp.diasParaFim} dia(s)). ${sExp.situacao === "decidir-prorrogacao" ? "Conferir prorrogação." : "Decidir efetivação."}`,
      rotulo: "Decidir",
      acao: { tipo: "experiencia" },
    });
  }
  /* Cobrança de providência só faz sentido para quem ainda trabalha aqui: os
     três alertas acima já são guardados por `desligado`, e estes dois ficaram de
     fora. Na ficha de quem saiu apareciam "Documento vencido — Renovar" e "NR
     vencida — Renovar em SST", com botão e tudo, sobre alguém que nunca vai
     renovar. As ABAS de documentos e certificações continuam visíveis: aquilo é
     o arquivo da pessoa, histórico legítimo. O que sai é a cobrança. */
  if (!desligado) {
    for (const x of meus(documentos).filter(doc => CATEGORIAS_SST.includes(doc.categoria as typeof CATEGORIAS_SST[number]) && !parseData(doc.dataVencimento))) {
      alertas.push({grave:false, texto:`Exame "${x.nome}" sem validade informada. Confira o prazo.`, rotulo:"Conferir exame", acao:{tipo:"documento", id:x.id}});
    }
    for (const x of docsVencendo) {
      const dd = diasPara(x.dataVencimento);
      alertas.push({
        grave: dd < 0,
        texto: `Documento "${x.nome}" ${dd < 0 ? `vencido há ${Math.abs(dd)} dia(s)` : `vence em ${dd} dia(s)`}.`,
        rotulo: "Renovar",
        acao: { tipo: "documento", id: x.id },
      });
    }
    for (const x of nrsVencendo) {
      const dd = diasPara(x.dataValidade);
      alertas.push({
        grave: dd < 0,
        texto: `${x.nr} ${dd < 0 ? `vencida há ${Math.abs(dd)} dia(s)` : `vence em ${dd} dia(s)`}.`,
        rotulo: "Renovar em SST",
        acao: { tipo: "nr", id: x.id },
      });
    }
  }

  const blocos = [
    { rotulo: "Documentos", n: meus(documentos).length },
    { rotulo: "Períodos de férias", n: meus(ferias).length },
    { rotulo: "Treinamentos", n: meus(treinamentos).length },
    { rotulo: "Certificações NR", n: meus(certificacoesNr).length },
    { rotulo: "Avaliações", n: meus(avaliacoes).length },
    { rotulo: "Movimentações", n: meus(movimentacoes).length },
    { rotulo: "Faltas/ausências", n: meus(ausencias).length },
    { rotulo: "Advertências", n: meus(advertencias).length },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Precisa de atenção" subtitle="Prazos legais e vencimentos desta pessoa" icon={<AlertTriangle className="h-[18px] w-[18px]" />} />
        <CardBody>
          {desligado ? (
            /* Prazo legal só corre para quem está no quadro. A ficha de um
               desligado seguia estampando "férias vencidas há N dias" com o
               contador crescendo todo dia — ruído em 53 pessoas inativas. */
            <p className="text-sm text-slate-500">
              Colaborador(a) desligado(a){c.dataDesligamento ? ` em ${formatDate(c.dataDesligamento)}` : ""} — os prazos legais não correm mais.
            </p>
          ) : alertas.length === 0 ? (
            <p className="text-sm text-emerald-700">Sem alertas nos prazos informados. Isso não confirma documentos ou histórico ainda não cadastrados.</p>
          ) : (
            <ul className="space-y-2">
              {alertas.map((a, i) => {
                const cor = a.grave ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-800";
                const conteudo = (
                  <>
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span className="flex-1">{a.texto}</span>
                  </>
                );
                // Só vira botão quem tem para onde ir E quem pode agir (o próprio
                // colaborador vê o aviso, mas não edita o próprio cadastro).
                if (!a.acao || !onAgir) {
                  return <li key={i} className={`flex gap-2 rounded-lg border p-2.5 text-sm ${cor}`}>{conteudo}</li>;
                }
                const acao = a.acao;
                return (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => onAgir(acao)}
                      title={`${a.rotulo}: ir para onde isto se resolve`}
                      className={`flex w-full items-start gap-2 rounded-lg border p-2.5 text-left text-sm transition hover:brightness-95 ${cor}`}
                    >
                      {conteudo}
                      <span className="ml-auto inline-flex shrink-0 items-center gap-1 self-center rounded-md border border-black/10 bg-white/70 px-2 py-1 text-xs font-semibold">
                        {a.rotulo} <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Histórico e saldo de férias" icon={<Palmtree className="h-[18px] w-[18px]" />} />
          <CardBody>
            <ResumoFerias registros={meus(ferias)} />
            <Link to={`/colaboradores/${c.id}?aba=ferias`} className="mt-3 inline-flex text-sm font-semibold text-brand underline">Conferir férias desta pessoa</Link>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="O que existe na ficha" icon={<LayoutGrid className="h-[18px] w-[18px]" />} />
          <CardBody>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
              {blocos.map((b) => (
                <div key={b.rotulo} className="flex items-baseline justify-between border-b border-slate-100 py-1">
                  <span className="text-sm text-slate-600">{b.rotulo}</span>
                  <span className={`text-sm font-semibold tabular-nums ${b.n ? "text-brand-ink" : "text-slate-300"}`}>{b.n}</span>
                </div>
              ))}
            </div>
            {/* `total` conta só o que é DA PESSOA. Trilha (quem abriu a ficha,
                o que foi alterado) vem à parte de propósito: ela não se apaga
                nem se transfere, e somá-la aqui fazia uma ficha vazia parecer
                cheia — era o que dizia "10 registros" numa ficha repetida que
                não tinha nada além de terem aberto ela. */}
            <p className="mt-3 text-xs text-slate-400">
              {vinc.total} registro(s) desta pessoa
              {vinc.trilha > 0 && ` · ${vinc.trilha} de trilha (não se apagam)`}
              {vinc.contas > 0 && ` · ${vinc.contas} conta(s) de acesso`}
              {vinc.subordinados > 0 && ` · ${vinc.subordinados} subordinado(s) diretos`}.
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

export function AbaDados({ c, sens, cargo, podeEditar, verGestao = false, onEditarCompleto }: { c: import("@/data/types").Colaborador; sens: boolean; cargo?: import("@/data/types").Cargo; podeEditar: boolean; verGestao?: boolean; onEditarCompleto?: () => void }) {
  const d = useDominio();
  const toast = useToast();
  const { atualizar } = useColecao("colaboradores");
  const { criar: criarMov } = useColecao("movimentacoes");
  const faixa = d.faixaColab(c);

  // ---------------------------------------------------------------------
  // Gravação campo a campo.
  //
  // Cuidado que custou caro no formulário grande e vale aqui: mexer em SALÁRIO,
  // CARGO ou NÍVEL muda o enquadramento e a faixa de referência. Gravar só o
  // campo digitado deixaria o selo "Dentro/Abaixo/Acima" e o refMin/refMax
  // GRUDADOS no valor antigo — a ficha mostraria um enquadramento que não
  // corresponde ao salário. Por isso todo salvamento passa por aqui, que
  // recalcula os derivados exatamente como o formulário faz ao salvar.
  // ---------------------------------------------------------------------
  const gravar = (patch: Partial<Colaborador>) => {
    if (!podeEditar) return "Seu acesso de edição foi retirado.";
    const depois = { ...c, ...patch } as Colaborador;
    const erroData = erroDatasCadastro(depois, c) || erroContatosCadastro(depois, c);
    if (erroData) return erroData;
    const cargoNovo = depois.cargoId ? d.cargoById.get(depois.cargoId) : undefined;
    if ("cargoId" in patch && patch.cargoId && (!cargoNovo || (depois.areaId && cargoNovo.areaId !== depois.areaId))) return "Este cargo não pertence à área atual. Confira a área e escolha o cargo novamente.";
    const mexeuNoDinheiro = "salario" in patch || "cargoId" in patch || "nivelId" in patch;
    atualizar(c.id, mexeuNoDinheiro
      ? {
        ...patch,
        // Cargo ainda sem faixa não grava "R$ 0 a R$ 0" (ver faixaDefinida).
        refMin: cargoNovo && faixaDefinida(cargoNovo.faixas) ? cargoNovo.faixas[0] : null,
        refMax: cargoNovo && faixaDefinida(cargoNovo.faixas) ? cargoNovo.faixas[4] : null,
        enquadramento: cargoNovo && faixaDefinida(cargoNovo.faixas) && depois.salario != null ? enquadrar(depois.salario, cargoNovo.faixas) : null,
      }
      : patch);
    if (mexeuNoDinheiro) registrarMovimentacaoDeCarreira(c, depois, d, criarMov);
  };

  // Edita quem é RH; os campos sensíveis exigem também poder VER o dado — não
  // faz sentido (nem é seguro) editar às cegas um valor que está mascarado.
  const edit = podeEditar;
  const editSens = podeEditar && sens;

  const soDigitos = (v: string) => v.replace(/\D/g, "");
  // Cargos da área — mais o cargo atual, mesmo que ele seja de outra área. Sem
  // essa exceção, quem está com cargo fora da área abriria o select já mostrando
  // OUTRO cargo, e um clique fora gravaria essa troca que ninguém pediu.
  const cargosDaArea = d.cargos.filter((x) => (!c.areaId || x.areaId === c.areaId) || x.id === c.cargoId);
  // O gestor ATUAL entra na lista mesmo desligado. Sem isso, a ficha de quem
  // reporta a alguém que saiu abria o campo mostrando "— sem gestor —", como se
  // já não houvesse chefe: o editor mentia sobre o dado gravado.
  const opcoesColab = [{ valor: "", rotulo: "— sem gestor —" }].concat(
    d.colaboradores.filter((x) => x.id !== c.id && (noQuadro(x) || x.id === c.gestorId))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt"))
      .map((x) => ({ valor: x.id, rotulo: x.statusId === "inativo" ? `${x.nome} (desligado)` : x.nome })),
  );
  const anoOk = (iso: string) => { const a = Number(iso.slice(0, 4)); return a >= 1940 && a <= HOJE.getFullYear() + 1; };
  const lista = (arr: readonly string[], vazio = "—") =>
    [{ valor: "", rotulo: vazio }].concat(arr.map((x) => ({ valor: x, rotulo: x })));

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
      <SecaoColapsavel title="Dados pessoais" subtitle={edit ? "Clique em um valor para editar" : undefined} icon={<IdCard className="h-[18px] w-[18px]" />}>
          <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
            <CampoEditavel
              label="CPF" exibicao={sens ? formatCPF(c.cpf) : maskCPF(c.cpf)} valor={c.cpf ?? ""}
              editavel={editSens} placeholder="Somente números" dica="11 dígitos"
              onSalvar={(v) => {
                const n = soDigitos(v);
                if (n && !cpfValido(n)) return "CPF inválido (confira os dígitos).";
                // Dois cadastros com o mesmo CPF é a mesma pessoa duas vezes.
                const outro = n && d.colaboradores.find((x) => x.id !== c.id && soDigitos(x.cpf ?? "") === n);
                if (outro) return `Este CPF já é de ${outro.nome}.`;
                return gravar({ cpf: n });
              }}
            />
            {/* O APELIDO É O LOGIN DA PESSOA EM TODOS OS SISTEMAS. Fica ao lado
                do CPF porque é dado de identidade, não de contato — e porque é
                aqui que alguém repara que falta, no dia de dar acesso. */}
            <CampoEditavel
              label="Apelido (login)" exibicao={c.apelido || "—"} valor={c.apelido ?? ""}
              editavel={edit} placeholder="Ex.: adilando" dica="entra com ele em todos os sistemas"
              onSalvar={(v) => {
                const a = (v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "")
                  .toLowerCase().replace(/[^a-z0-9]/g, "");
                if (!a) return gravar({ apelido: "" });
                if (a.length < 3) return "O apelido precisa de ao menos 3 letras.";
                /* DOIS APELIDOS IGUAIS FAZEM DUAS PESSOAS DISPUTAREM A MESMA
                   PORTA. O banco também recusa (índice único), mas avisar aqui
                   diz DE QUEM é o apelido — o erro do banco não diz. */
                const outro = d.colaboradores.find((x) => x.id !== c.id && (x.apelido ?? "") === a);
                if (outro) return `Este apelido já é de ${outro.nome}. Use outro — por exemplo com o sobrenome.`;
                // Grava o normalizado, não o digitado: quem escrever "Adilando"
                // ou "adilando " entra com `adilando` do mesmo jeito.
                return gravar({ apelido: a });
              }}
            />
            <CampoEditavel
              label="Nascimento" exibicao={formatDate(c.dataNascimento)} valor={(c.dataNascimento ?? "").slice(0, 10)}
              tipo="data" editavel={edit}
              onSalvar={(v) => {
                if (v && !anoOk(v)) return "Ano fora do razoável — confira a data.";
                if (v && v > diaLocalISO(HOJE)) return "Data de nascimento no futuro.";
                return gravar({ dataNascimento: v });
              }}
            />
            <CampoEditavel
              label="E-mail" exibicao={c.email || "—"} valor={c.email ?? ""} editavel={edit}
              onSalvar={(v) => {
                const t = v.trim();
                if (t && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return "E-mail inválido.";
                return gravar({ email: t });
              }}
            />
            <CampoEditavel label="Telefone" exibicao={sens ? (c.telefone || "—") : "•••"} valor={sens ? (c.telefone ?? "") : ""} editavel={editSens}
              placeholder="(00) 00000-0000" onSalvar={(v) => gravar({ telefone: v.trim() })} />
            <CampoEditavel
              label="Endereço (rua)" exibicao={sens ? (c.enderecoRua || "—") : "•••"} valor={sens ? (c.enderecoRua ?? "") : ""} editavel={editSens}
              className="sm:col-span-2" onSalvar={(v) => gravar({ enderecoRua: v.trim() })}
            />
            <CampoEditavel
              label="Número" exibicao={sens ? (c.enderecoNumero || "—") : "•••"} valor={sens ? (c.enderecoNumero ?? "") : ""} editavel={editSens}
              placeholder="nº" onSalvar={(v) => gravar({ enderecoNumero: v.trim() })}
            />
            <CampoEditavel label="Complemento" exibicao={sens ? (c.enderecoComplemento || "—") : "•••"} valor={sens ? (c.enderecoComplemento ?? "") : ""}
              editavel={editSens} onSalvar={(v) => gravar({ enderecoComplemento: v.trim() || null })} />
            <CampoEditavel label="Bairro" exibicao={sens ? (c.enderecoBairro || "—") : "•••"} valor={sens ? (c.enderecoBairro ?? "") : ""} editavel={editSens}
              onSalvar={(v) => gravar({ enderecoBairro: v.trim() })} />
            <CampoEditavel label="Cidade" exibicao={c.cidade || "—"} valor={c.cidade ?? ""} editavel={edit}
              onSalvar={(v) => gravar({ cidade: v.trim() })} />
            <CampoEditavel label="CEP" exibicao={sens ? (c.enderecoCep || "—") : "•••"} valor={sens ? (c.enderecoCep ?? "") : ""} editavel={editSens}
              placeholder="00000-000" onSalvar={(v) => gravar({ enderecoCep: v.trim() })} />
            {sens && (
              <CampoEditavel label="Cônjuge" exibicao={c.conjugeNome ?? "—"} valor={c.conjugeNome ?? ""} editavel={editSens}
                onSalvar={(v) => gravar({ conjugeNome: v.trim() || null })} />
            )}
            {/* Filhos vem da LISTA de filhos (nome + nascimento); um número solto
                aqui brigaria com a lista. Edita no cadastro completo. */}
            <CampoEditavel label="Telefone do cônjuge" exibicao={sens ? (c.conjugeTelefone || "—") : "•••"} valor={sens ? (c.conjugeTelefone ?? "") : ""}
              editavel={editSens} onSalvar={(v) => gravar({ conjugeTelefone: v.trim() || null })} />
            {sens && <Field label="Filhos" value={quantidadeFilhos(c) ?? "Não informado"} />}
          </dl>
          {/* UNIFORME (pedido do Léo, 28/09/2026): para comprar uniforme e EPI
              sem sair perguntando. Mora em Dados pessoais, num quadro próprio,
              em vez de numa seção nova: seção nova mexeria na grade da ficha. */}
          <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50/60 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Uniforme</p>
            <dl className="mt-1 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
              <CampoEditavel
                label="Camisa (modelo)" exibicao={c.camisaModelo || "Não informado"} valor={c.camisaModelo ?? ""}
                tipo="chips" editavel={edit} opcoes={lista(MODELOS_CAMISA, "Não informado")}
                onSalvar={(v) => gravar({ camisaModelo: v || null })}
              />
              <CampoEditavel
                label="Camisa (tamanho)" exibicao={c.camisaTamanho || "Não informado"} valor={c.camisaTamanho ?? ""}
                tipo="select" editavel={edit} opcoes={lista(TAMANHOS_CAMISA, "Não informado")}
                onSalvar={(v) => gravar({ camisaTamanho: v || null })}
              />
              <CampoEditavel
                label="Calça" exibicao={c.calcaTamanho || "Não informado"} valor={c.calcaTamanho ?? ""}
                tipo="select" editavel={edit} opcoes={lista(TAMANHOS_CALCA, "Não informado")}
                onSalvar={(v) => gravar({ calcaTamanho: v || null })}
              />
              <CampoEditavel
                label="Bota (número)" exibicao={c.botaNumero || "Não informado"} valor={c.botaNumero ?? ""}
                tipo="select" editavel={edit} opcoes={lista(NUMEROS_BOTA, "Não informado")}
                onSalvar={(v) => gravar({ botaNumero: v || null })}
              />
            </dl>
          </div>
          {sens && (c.filhos?.length ?? 0) > 0 && (
            <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/60 px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Filhos</p>
              <ul className="mt-2 space-y-1">
                {c.filhos!.map((f, i) => {
                  const idade = idadeAnos(f.nascimento);
                  return (
                    <li key={i} className="flex items-center justify-between text-sm text-slate-600">
                      <span className="font-medium text-slate-700">{f.nome}</span>
                      <span className="text-xs text-slate-500">{f.nascimento ? `${formatDate(f.nascimento)} · ` : ""}{idade != null ? `${idade} ${idade === 1 ? "ano" : "anos"}` : "idade não informada"}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {sens && (
            <div className="mt-3 rounded-lg border border-red-100 bg-red-50/40 px-4 py-3">
              <p className="text-xs font-semibold text-red-700">Contato de emergência</p>
              <dl className="mt-2 grid gap-3 sm:grid-cols-2">
                {([{ chave: "nome", label: "Nome do contato" }, { chave: "parentesco", label: "Parentesco" }, { chave: "telefone", label: "Telefone de emergência" }] as const).map(({ chave, label }) => (
                  <CampoEditavel key={chave} label={label} exibicao={c.contatoEmergencia?.[chave] || "Não informado"} valor={c.contatoEmergencia?.[chave] ?? ""} editavel={editSens}
                    onSalvar={(v) => gravar({ contatoEmergencia: { nome: "", parentesco: "", telefone: "", ...c.contatoEmergencia, [chave]: v.trim() } })} />
                ))}
              </dl>
            </div>
          )}
          {!sens && (
            <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-400">
              <Lock className="h-3.5 w-3.5" /> Dados sensíveis ocultados (LGPD).
            </p>
          )}
      </SecaoColapsavel>

      <SecaoColapsavel className="lg:row-span-2" title="Dados profissionais" subtitle={edit ? "Clique em um valor para editar" : undefined} icon={<Briefcase className="h-[18px] w-[18px]" />}>
          {/* O par status × datas é o que decide de quais MESES a pessoa faz
              parte. A auditoria dos lançamentos de 07/09/2026 achou 11 fichas
              contraditórias, e enquanto elas não são corrigidas a ficha de custo
              da pessoa aparece vazia nos meses em que ela trabalhou. */}
          {c.statusId === "inativo" && !c.dataDesligamento && (
            <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <strong className="font-semibold">Falta a data de desligamento.</strong> Sem ela, esta pessoa não pertence ao
              quadro de mês nenhum: some das listas por mês e a ficha de custo dela fica vazia mesmo nos meses em que
              recebeu. Preencha em “Desligamento”, abaixo.
            </p>
          )}
          {c.statusId === "ativo" && c.dataDesligamento && (
            <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <strong className="font-semibold">Marcada como ativa, mas com data de desligamento</strong> ({formatDate(c.dataDesligamento)}).
              Ou apague a data, ou mude o status — do jeito que está, ela sai do quadro a partir do mês seguinte a essa data.
            </p>
          )}
          <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
            <CampoEditavel
              label="Cargo" exibicao={d.nomeCargo(c)} valor={c.cargoId ?? ""} tipo="select" editavel={edit}
              opcoes={[{ valor: "", rotulo: "—" }].concat(cargosDaArea.map((x) => ({ valor: x.id, rotulo: x.nome })))}
              // Só o cargoId é gravado: quem manda na exibição é o cargo real
              // (ver nomeCargo em lib/dominio), então o rótulo livre de quem não
              // tinha cargo cede a vez sozinho — e continua guardado para o caso
              // de o cargo ser removido depois.
              onSalvar={(v) => gravar({ cargoId: v || null })}
            />
            <CampoEditavel
              label="Área" exibicao={d.nomeArea(c.areaId)} valor={c.areaId ?? ""} tipo="select" editavel={edit}
              opcoes={d.areas.map((x) => ({ valor: x.id, rotulo: x.nome }))}
              onSalvar={(v) => {
                // Trocar de área invalida o cargo (cada cargo pertence a uma área);
                // manter o antigo deixaria "Atendente Comercial" dentro de Produção.
                // Mas sumir com ele calado é pior: sem cargo não há faixa, e sem
                // faixa o enquadramento vira "Dentro" — selo VERDE para quem
                // pode estar abaixo do piso. Por isso o aviso.
                const cargoContinuaValendo = c.cargoId && d.cargoById.get(c.cargoId)?.areaId === v;
                const erro = gravar({ areaId: v, cargoId: cargoContinuaValendo ? c.cargoId : null });
                if (erro) return erro;
                if (c.cargoId && !cargoContinuaValendo) {
                  toast(`Cargo "${d.cargoById.get(c.cargoId)?.nome ?? "—"}" não existe na nova área: escolha o cargo certo, senão a faixa e o enquadramento ficam sem base.`, "info");
                }
              }}
            />
            <CampoEditavel
              label="Subárea" exibicao={d.subareaDe(c)} valor={c.subarea ?? ""} editavel={edit}
              dica="Em branco, o sistema deduz pelo cargo"
              onSalvar={(v) => gravar({ subarea: v.trim() })}
            />
            <CampoEditavel
              label="Nível" exibicao={`${d.nomeNivel(c.nivelId)} · ${senioridade(c.nivelId)}`} valor={c.nivelId ?? ""} tipo="select" editavel={edit}
              opcoes={d.niveis.map((x) => ({ valor: x.id, rotulo: `${x.codigo} · ${senioridade(x.id)}` }))}
              onSalvar={(v) => gravar({ nivelId: v })}
            />
            <CampoEditavel
              label="Gestor" exibicao={d.nomeColab(c.gestorId)} valor={c.gestorId ?? ""} tipo="select" editavel={edit}
              opcoes={opcoesColab}
              onSalvar={(v) => {
                // Chefe de si mesmo ou ciclo A→B→A trava a árvore do organograma.
                if (v && criaCicloDeGestor(c.id, v, d.colabById)) return "Isso criaria um ciclo na hierarquia.";
                return gravar({ gestorId: v || null });
              }}
            />
            {/* AS DUAS DATAS FICAM AQUI, no grid, e não escondidas embaixo dos
                quadros de tempo (pedido do Leonardo, 07/09/2026: "não localizei
                onde coloca a data de contratação e a de desligamento").
                Elas mandam em muita coisa: a admissão comanda férias e
                experiência; o desligamento decide de que meses a pessoa faz
                parte do quadro — data errada esvazia a ficha de custo dela nos
                meses em que ela trabalhou. */}
            <CampoEditavel
              label="Admissão" exibicao={c.dataAdmissao ? formatDate(c.dataAdmissao) : "—"}
              valor={(c.dataAdmissao ?? "").slice(0, 10)} tipo="data" editavel={edit}
              dica="Comanda férias, experiência e o quadro do mês"
              onSalvar={(v) => {
                if (v && !anoOk(v)) return "Ano fora do razoável — confira a data.";
                if (v && v > diaLocalISO(HOJE)) return "Admissão no futuro.";
                if (v && c.dataDesligamento && v > c.dataDesligamento.slice(0, 10)) return "Depois do desligamento.";
                return gravar({ dataAdmissao: v });
              }}
            />
            <CampoEditavel
              label="Desligamento" exibicao={c.dataDesligamento ? formatDate(c.dataDesligamento) : (c.statusId === "inativo" ? "— falta preencher" : "—")}
              valor={(c.dataDesligamento ?? "").slice(0, 10)} tipo="data" editavel={edit}
              dica="Último mês em que a pessoa conta no quadro"
              onSalvar={(v) => {
                if (v && !anoOk(v)) return "Ano fora do razoável — confira a data.";
                if (v && c.dataAdmissao && v < c.dataAdmissao.slice(0, 10)) return "Anterior à admissão.";
                // Apagar a data de quem está inativo recria o defeito que a
                // auditoria acusa: sem data, a pessoa não pertence ao quadro de
                // MÊS NENHUM e a ficha de custo dela fica vazia em todos.
                if (!v && c.statusId === "inativo") {
                  return "Pessoa inativa precisa da data — sem ela, some do quadro de todos os meses. Se voltou, mude o status para ativo antes.";
                }
                const erro = gravar({ dataDesligamento: v || null });
                if (erro) return erro;
                if (v && c.statusId === "ativo") {
                  toast("Data gravada. O status ainda está ATIVO — se ela saiu mesmo, mude o status; senão a pessoa segue contando como do quadro.", "info");
                }
              }}
            />
            <CampoEditavel
              label="Salário" exibicao={sens ? formatBRL(c.salario) : "•••••"} valor={c.salario != null ? String(c.salario) : ""}
              tipo="numero" editavel={editSens} dica="Aceita 2.500,38 · o enquadramento é recalculado"
              onSalvar={(v) => {
                // Vazio NÃO apaga o salário. Apagar o número para redigitar e
                // ser interrompido (um clique em outro campo já basta) zerava a
                // remuneração da pessoa, sincronizava e ainda pintava o selo
                // verde "Dentro" — porque sem salário o cálculo devolve "Dentro".
                // Tirar salário de alguém é operação rara: fica no cadastro.
                const t = v.trim();
                if (t === "") return "Para deixar sem salário, use o botão Editar (cadastro completo).";
                if (dinheiroAmbiguo(t)) return "Formato ambíguo. Escreva assim: 2.500,38";
                const n = valorDigitado(v); // entende 2.500,38 e 2500.38
                if (!Number.isFinite(n) || n <= 0) return "Valor inválido. Ex.: 2.500,38";
                const cent = Math.round(n * 100) / 100; // sem fração de centavo
                if (c.salario && (cent > c.salario * 3 || cent < c.salario / 3)) {
                  return `Confirme: ${formatBRL(cent)} é muito diferente do atual (${formatBRL(c.salario)}). Se está certo, use o botão Editar.`;
                }
                return gravar({ salario: cent });
              }}
            />
            <Field label="Faixa do nível" value={faixa ? formatBRL(faixa) : "—"} />
            <CampoEditavel
              label="Matrícula eSocial" exibicao={sens ? (c.matriculaEsocial || "—") : "•••"} valor={c.matriculaEsocial ?? ""}
              editavel={editSens} onSalvar={(v) => gravar({ matriculaEsocial: v.trim() })}
            />
            <CampoEditavel
              label="Vale-transporte" exibicao={c.valeTransporte == null ? "Não informado" : c.valeTransporte ? "Sim" : "Não"} valor={c.valeTransporte == null ? "" : c.valeTransporte ? "sim" : "nao"}
              tipo="chips" editavel={edit} opcoes={[{ valor: "sim", rotulo: "Sim" }, { valor: "nao", rotulo: "Não" }]}
              onSalvar={(v) => gravar({ valeTransporte: v === "sim" })}
            />
            {/* Enquadramento e Faixa do nível são CALCULADOS (salário × faixa do
                cargo). Deixar editar aqui seria deixar mentir sobre o cálculo. */}
            <Field label="Enquadramento" value={<Badge variant={enqVar(d.enquadrarColab(c))}>{d.enquadrarColab(c)}</Badge>} />
            {verGestao && (
            <CampoEditavel
              // Ausência de avaliação permanece explícita, como no painel.
              label="Risco de saída" exibicao={c.riscoSaida || "Não informado"} valor={c.riscoSaida || ""} tipo="chips" editavel={edit}
              opcoes={lista(NIVEIS_RISCO, "Não informado")} onSalvar={(v) => gravar({ riscoSaida: v })}
            />
            )}
            <CampoEditavel
              label="Categoria CNH" exibicao={c.cnh ? c.cnh : "Não informado"} valor={c.cnh ?? ""} tipo="select" editavel={edit}
              opcoes={lista(CATEGORIAS_CNH, "Não informado")} onSalvar={(v) => gravar({ cnh: v })}
            />
          </dl>
          {/* ONDE SE CADASTRA A OPÇÃO QUE FALTA (pedido do Léo, 28/09/2026: "ou
              saber no local onde eu posso fazer isso"). Aqui a edição é campo a
              campo, sem lugar para um "+"; o "+" mora no Editar (cadastro
              completo). Abre em outra aba para não perder a ficha. */}
          {edit && (
            <p className="mt-2 flex flex-wrap items-center gap-x-1 text-xs text-slate-500">
              Falta uma opção na lista?
              <Link to="/painel-controle?aba=estrutura" target="_blank" rel="noopener"
                className="inline-flex min-h-10 items-center px-1 font-medium text-brand hover:underline">
                Áreas, níveis e status
              </Link>
              ·
              <Link to="/painel-controle?aba=cargos" target="_blank" rel="noopener"
                className="inline-flex min-h-10 items-center px-1 font-medium text-brand hover:underline">
                Cargos e faixas
              </Link>
              <span>(Configurações do RH) ou o "+" no Editar.</span>
            </p>
          )}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {/* Estas duas datas movem prazos legais: a admissão comanda férias e
                contrato de experiência; o início no cargo, o tempo de casa no
                cargo. Corrigir uma delas era motivo de abrir o cadastro inteiro. */}
            <div className="rounded-lg border border-brand-100 bg-brand-50/40 px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Tempo no cargo atual</p>
              <p className="mt-1 text-lg font-semibold text-brand-ink">{tempoDeCasa(c.dataInicioCargo)}</p>
              <dl>
                <CampoEditavel
                  label="Desde" exibicao={c.dataInicioCargo ? formatDate(c.dataInicioCargo) : "—"}
                  valor={(c.dataInicioCargo ?? "").slice(0, 10)} tipo="data" editavel={edit}
                  onSalvar={(v) => {
                    if (v && !anoOk(v)) return "Ano fora do razoável — confira a data.";
                    if (v && v > diaLocalISO(HOJE)) return "Data no futuro.";
                    if (v && c.dataAdmissao && v < c.dataAdmissao.slice(0, 10)) return "Anterior à admissão.";
                    return gravar({ dataInicioCargo: v });
                  }}
                />
              </dl>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50/60 px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Tempo de casa</p>
              <p className="mt-1 text-lg font-semibold text-brand-ink">{tempoDeCasa(c.dataAdmissao)}</p>
              <p className="mt-1 text-xs text-slate-500">
                {c.dataAdmissao ? `Admitido(a) em ${formatDate(c.dataAdmissao)}` : "Sem data de admissão"}
                {c.dataDesligamento ? ` · saída em ${formatDate(c.dataDesligamento)}` : ""}
                {" — as duas datas se editam acima."}
              </p>
            </div>
          </div>
          {cargo && (
            <div className="mt-3 rounded-lg bg-slate-50 px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Faixa salarial do cargo</p>
              <div className="mt-2 flex items-end justify-between gap-1">
                {cargo.faixas.map((v, i) => (
                  <div key={i} className="flex-1 text-center">
                    <div className="text-[10px] text-slate-400">N{i + 1}</div>
                    <div className={`mt-0.5 rounded px-1 py-1 text-xs font-medium ${c.nivelId === `N${i + 1}` ? "bg-brand text-white" : "bg-white text-slate-600"}`}>
                      {formatBRL(v).replace("R$", "").trim()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
      </SecaoColapsavel>

      <SecaoColapsavel title="Clima & estilo" subtitle={edit ? "Clique em um valor para editar" : "Engajamento, estilo de aprendizagem e enquadramento na empresa"} icon={<Smile className="h-[18px] w-[18px]" />}>
          <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
            {verGestao && <>
            <CampoEditavel
              label="Humor / engajamento" exibicao={<HumorIndicador humor={c.humor} tamanho="lg" />} valor={c.humor ?? ""}
              tipo="chips" editavel={edit} opcoes={lista(HUMORES)} onSalvar={(v) => gravar({ humor: v })}
            />
            <CampoEditavel
              label="Estilo de aprendizagem" exibicao={c.estiloAprendizagem || "—"} valor={c.estiloAprendizagem ?? ""}
              tipo="chips" editavel={edit} opcoes={lista(ESTILOS_APRENDIZAGEM)} onSalvar={(v) => gravar({ estiloAprendizagem: v })}
            />
            </>}
            <CampoEditavel
              label="Empresa" exibicao={c.empresa || "—"} valor={c.empresa ?? ""} tipo="chips" editavel={edit}
              opcoes={lista(EMPRESAS)} onSalvar={(v) => gravar({ empresa: v })}
            />
            <CampoEditavel
              label="Sexo" exibicao={c.sexo || "—"} valor={c.sexo ?? ""} tipo="chips" editavel={edit}
              opcoes={lista(["Masculino", "Feminino"])} onSalvar={(v) => gravar({ sexo: v })}
            />
          </dl>
      </SecaoColapsavel>
      <SecaoColapsavel title="Outros dados do cadastro" subtitle="Vínculos e informações complementares" icon={<IdCard className="h-[18px] w-[18px]" />}>
        <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <CampoEditavel label="Setor" exibicao={c.setor || "Não informado"} valor={c.setor ?? ""} editavel={edit} onSalvar={(v) => gravar({ setor: v.trim() })} />
          <CampoEditavel label="Padrinho (mentor)" exibicao={d.nomeColab(c.padrinhoId)} valor={c.padrinhoId ?? ""} tipo="select" editavel={edit}
            opcoes={[{ valor: "", rotulo: "Sem padrinho" }, ...d.colaboradores.filter(x => x.id !== c.id && (noQuadro(x) || x.id === c.padrinhoId)).map(x => ({ valor: x.id, rotulo: x.nome }))]}
            onSalvar={(v) => gravar({ padrinhoId: v || null })} />
          <Field label="Função de origem" value={c.funcao || "Não informado"} />
          <Field label="Cargo livre" value={c.cargoLivre || "Não informado"} />
          <Field label="Status" value={d.nomeStatus(c.statusId)} />
          <Field label="Registro de ponto" value={c.naoBatePonto ? "Dispensado" : "Registra ponto"} />
          {sens && <Field label="Adicionais" value={c.adicionais == null ? "Não informado" : formatBRL(c.adicionais)} />}
          {verGestao && <Field label="Observação de enquadramento" value={c.observacaoEnquadramento || "Não informado"} />}
        </dl>
        {edit && onEditarCompleto && <button type="button" className="btn-outline mt-3" onClick={onEditarCompleto}><Pencil className="h-4 w-4" /> Abrir cadastro completo</button>}
        <p className="mt-2 text-xs text-slate-500">Nome, status e familiares podem ser ajustados no cadastro completo. Pontos fortes e de melhoria ficam na aba Comportamental.</p>
      </SecaoColapsavel>
    </div>
  );
}

function AbaComportamental({ c }: { c: import("@/data/types").Colaborador }) {
  const score = c.motivacao;
  const tem = score != null;
  const delta = tem && c.motivacaoAnterior != null ? score! - c.motivacaoAnterior : null;
  const tendTexto =
    delta == null ? "Sem registro anterior para comparar."
    : delta > 2 ? `Em alta · ${delta} pontos acima da medição anterior.`
    : delta < -2 ? `Em queda · ${Math.abs(delta)} pontos abaixo da medição anterior.`
    : "Estável em relação à medição anterior.";
  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <SecaoColapsavel
        className="lg:col-span-2"
        title="Perfil comportamental"
        subtitle="Mapeamento de temperamento e guia prático de gestão (uso interno)"
        icon={<Brain className="h-[18px] w-[18px]" />}
        action={c.perfilComportamental ? <PerfilComportamentalBadge perfil={c.perfilComportamental} /> : undefined}
      >
          <PerfilComportamentalGuia perfil={c.perfilComportamental} />
          {c.perfilComportamental && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <Link
                to={`/comportamental?perfil=${encodeURIComponent(c.perfilComportamental)}`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
              >
                <Brain className="h-4 w-4" /> Como lidar com este perfil — abrir no Guia de gestão de pessoas
              </Link>
            </div>
          )}
      </SecaoColapsavel>

      <SecaoColapsavel title="Motivação" subtitle="Indicador de engajamento (0 a 100)" icon={<Activity className="h-[18px] w-[18px]" />}>
          {tem ? (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-4 py-5">
                <MotivacaoRosto score={score} anterior={c.motivacaoAnterior} tamanho="lg" />
                <p className="text-xs text-slate-500">Medição atual</p>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
                  <span>Nível de motivação</span>
                  <span className="font-medium text-slate-600">{score ?? 0}/100</span>
                </div>
                <Progress value={score ?? 0} />
              </div>
              <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
                {tendTexto}
                {c.humor && <p className="mt-2 flex items-center gap-2 text-xs text-slate-400">Clima atual: <HumorIndicador humor={c.humor} tamanho="sm" /></p>}
              </div>
            </div>
          ) : (
            <div className="text-sm text-slate-500"><p className="font-medium text-slate-500">Motivação não informada</p><p className="mt-0.5 text-xs">Ainda não há medição de motivação para este colaborador.</p></div>
          )}
      </SecaoColapsavel>

      {c.perfilComportamental && (
        <Card className="lg:col-span-3">
          <CardBody>
            <p className="flex items-start gap-2 text-xs text-slate-400">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Informação restrita à gestão. Perfil comportamental e motivação destinam-se ao RH e ao gestor da área para apoiar a liderança, e não são exibidos ao próprio colaborador. {DESC_PERFIL_COMPORTAMENTAL[c.perfilComportamental]}
            </p>
          </CardBody>
        </Card>
      )}
    </div>
  );
}

export function AbaFinanceiro({ c, sens }: { c: import("@/data/types").Colaborador; sens: boolean }) {
  const { items: pagamentos } = useColecao("pagamentos");
  const { items: viagens } = useColecao("viagens");
  const d = useDominio();
  const toast = useToast();
  // FGTS e INSS existem por pessoa (o import e o Mubi criam um título para
  // cada), mas são ENCARGO DA EMPRESA — a pessoa nunca viu esse dinheiro.
  // Somados aqui, o "total recebido" do mês de uma rescisão inflava milhares de
  // reais e o demonstrativo do colaborador ficava errado. Ficam de fora da
  // conta e aparecem à parte, rotulados.
  const todos = useMemo(() => pagamentos.filter((p) => p.colaboradorId === c.id && tituloPago(p.statusErp)), [pagamentos, c.id]);
  const meus = useMemo(() => todos.filter((p) => !TIPOS_ENCARGO.includes(p.tipo)), [todos]);
  const encargos = useMemo(() => todos.filter((p) => TIPOS_ENCARGO.includes(p.tipo)), [todos]);
  // Competências disponíveis, da mais recente para a mais antiga.
  const comps = useMemo(() => competenciasDisponiveis(meus).slice().reverse(), [meus]);
  const [comp, setComp] = useState<string>("");
  // Ao navegar entre colaboradores, a competência escolhida pode não existir para
  // o próximo — então cai para a mais recente dele.
  const compSel = (comp && comps.includes(comp)) ? comp : (comps[0] || "");
  // Navegação por mês (setas ◀ ▶). `comps` vem do mais novo para o mais antigo, e
  // só inclui meses com lançamento — então pular para o anterior/próximo cruza o
  // ano naturalmente (ex.: de Jan/2026 volta para Dez/2025).
  const idxComp = Math.max(0, comps.indexOf(compSel));
  const irMes = (delta: number) => { const i = idxComp + delta; if (i >= 0 && i < comps.length) setComp(comps[i]); };

  // Resumo anual — TODOS os hooks ficam ANTES de qualquer `return` condicional
  // (Rules of Hooks): a contagem de hooks não pode mudar ao navegar entre
  // colaboradores com/sem pagamentos, senão o React quebra a aba.
  const anos = useMemo(() => {
    const s = new Set<string>();
    for (const p of meus) s.add(p.competencia.slice(0, 4));
    return [...s].sort((a, b) => b.localeCompare(a));
  }, [meus]);
  const [ano, setAno] = useState<string>("");
  const anoSel = ano || anos[0] || String(HOJE.getFullYear());
  const doAno = useMemo(() => meus.filter((p) => p.competencia.startsWith(anoSel)), [meus, anoSel]);
  const porTipoAno = useMemo(() => somaPorTipo(doAno), [doAno]);
  // Diárias de viagem do ano — só as JÁ REALIZADAS. Excluir apenas as
  // canceladas fazia uma viagem "Planejada" para dezembro entrar hoje no total
  // recebido: dinheiro que ainda não saiu aparecia como pago.
  const diariasAno = useMemo(
    () => viagens
      .filter((v) => v.colaboradorId === c.id && (v.status === "Concluída" || v.status === "Em andamento") && parseData(v.dataInicio)?.getFullYear() === Number(anoSel))
      .reduce((a, v) => a + (v.valorTotal ?? 0), 0),
    [viagens, c.id, anoSel],
  );

  if (!sens) {
    return <EmptyState title="Informação restrita" description="Os dados financeiros do colaborador são visíveis apenas para o RH e para o próprio colaborador (LGPD)." icon={<Lock className="h-8 w-8" />} />;
  }

  const salarioRef = c.salario ?? null; // sem "?? 0": não preenchido vira "—", não R$ 0,00
  if (meus.length === 0) {
    return (
      <div className="space-y-4">
        <EmptyState title="Sem pagamentos registrados" description="Ainda não há extrato de folha real para este colaborador. O salário de referência do cadastro é exibido abaixo." icon={<Wallet className="h-8 w-8" />} />
        <Card className="max-w-xs"><CardBody><p className="text-xs uppercase tracking-wide text-slate-400">Salário de referência (cadastro)</p><p className="mt-1 text-2xl font-semibold text-brand-ink">{formatBRL(salarioRef)}</p></CardBody></Card>
      </div>
    );
  }

  const doMes = meus.filter((p) => p.competencia === compSel).slice().sort((a, b) => a.dataPagamento.localeCompare(b.dataPagamento));
  const porTipo = somaPorTipo(doMes);
  const totalMes = totalDe(doMes);
  const serie = serieMensal(meus); // total recebido por competência
  // A competência corrente costuma ter só o adiantamento (o saldo vence no mês
  // seguinte): incluí-la puxava as médias para baixo todo começo de mês. Ela
  // sai da conta quando há outros meses para comparar.
  // A competência corrente é a da RÉGUA 16→15, não o mês do calendário: em
  // 07/09 o salário de agosto (vence dia 5) pode não ter chegado, e 2026-08
  // é que está pela metade — chamar setembro de corrente jogava agosto na
  // média como mês fechado (auditoria de 07/09/2026).
  const compCorrente = competenciaPagto(diaLocalISO(HOJE));
  const compsFechadas = comps.filter((k) => k !== compCorrente);
  const baseMedia = compsFechadas.length ? compsFechadas : comps;
  const pagsBaseMedia = meus.filter((p) => baseMedia.includes(p.competencia));
  const mediaMensal = baseMedia.length ? totalDe(pagsBaseMedia) / baseMedia.length : 0;
  // "Salário médio" = só salário + adiantamento (o pagamento recorrente, próximo do
  // salário do cadastro), separado do ganho total — que inclui comissão, férias e
  // extras e por isso fica bem acima do salário (era o que confundia: "salário alto").
  const mediaSalario = baseMedia.length
    ? pagsBaseMedia.filter((p) => p.tipo === "Salário" || p.tipo === "Adiantamento").reduce((s, p) => s + p.valor, 0) / baseMedia.length
    : 0;
  const tiposMes = new Set(doMes.map((p) => p.tipo));
  // "Competência em andamento" só vale para o mês CORRENTE. Marcar qualquer mês
  // sem Salário+Adiantamento como parcial acusava meses fechados há muito tempo
  // de quem é pago por Estágio, Empreita ou Prestação de Serviços — pessoas que
  // nunca terão nenhum dos dois tipos.
  const competenciaCorrente = compSel === compCorrente;
  const parcial = competenciaCorrente && (!tiposMes.has("Salário") || !tiposMes.has("Adiantamento"));

  // Resumo anual — derivados (não-hooks; os hooks já foram calculados acima).
  const totalAno = totalDe(doAno);
  const mesesNoAno = new Set(doAno.map((p) => p.competencia)).size;
  const mediaMesAno = mesesNoAno ? totalAno / mesesNoAno : 0;
  const serieAno = serie.filter((s) => s.competencia.startsWith(anoSel));
  const totalComDiarias = totalAno + diariasAno;
  const encargosAno = encargos.filter((p) => p.competencia.startsWith(anoSel)).reduce((a, p) => a + p.valor, 0);

  const cargoNome = d.nomeCargo(c);
  const areaNome = d.nomeArea(c.areaId);

  // Gera um demonstrativo anual limpo e imprime/salva em PDF (abre nova aba).
  const gerarRelatorio = () => {
    const esc = (s: string) => s.replace(/[&<>]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[x] ?? x));
    const linhasTipo = porTipoAno
      .map((t) => `<tr><td>${esc(t.tipo)}</td><td class="r">${formatBRL(t.valor)}</td><td class="r">${totalAno ? Math.round((t.valor / totalAno) * 100) : 0}%</td></tr>`)
      .join("");
    const linhasMes = serieAno
      .map((m) => `<tr><td>${esc(m.nome)}</td><td class="r">${formatBRL(m.valor)}</td></tr>`)
      .join("");
    const hoje = new Date().toLocaleDateString("pt-BR");
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>Demonstrativo de ganhos — ${esc(c.nome)} — ${anoSel}</title>
<style>
  *{box-sizing:border-box} body{font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1e293b;margin:0;padding:40px;max-width:820px;margin:0 auto}
  h1{font-size:18px;margin:0;color:#16334f} .sub{color:#64748b;font-size:12px;margin:2px 0 0}
  .cab{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #16334f;padding-bottom:14px;margin-bottom:18px}
  .pessoa{margin:14px 0 6px} .pessoa b{font-size:15px}
  .total{background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:16px 18px;margin:16px 0}
  .total .lab{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#15803d}
  .total .val{font-size:30px;font-weight:700;color:#15803d;margin-top:2px}
  .total .meta{font-size:12px;color:#64748b;margin-top:4px}
  h2{font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:#16334f;margin:22px 0 8px}
  table{width:100%;border-collapse:collapse;font-size:13px} th,td{padding:8px 10px;text-align:left;border-bottom:1px solid #e2e8f0}
  th{font-size:11px;text-transform:uppercase;color:#64748b;background:#f8fafc} td.r,th.r{text-align:right}
  tfoot td{font-weight:700;border-top:2px solid #cbd5e1;border-bottom:none}
  .rodape{margin-top:26px;color:#94a3b8;font-size:11px;border-top:1px solid #e2e8f0;padding-top:10px}
  @media print{body{padding:0}}
</style></head><body>
  <div class="cab">
    <div><h1>Impresilk Soluções Visuais</h1><p class="sub">Demonstrativo de ganhos · ${anoSel}</p></div>
    <div class="sub" style="text-align:right">Emitido em ${hoje}</div>
  </div>
  <div class="pessoa"><b>${esc(c.nome)}</b><p class="sub">${esc(cargoNome)} · ${esc(areaNome)}</p></div>
  <div class="total"><div class="lab">Total recebido em ${anoSel}</div><div class="val">${formatBRL(totalAno)}</div>
    <div class="meta">Média de ${formatBRL(mediaMesAno)} por mês · ${mesesNoAno} mês(es) com pagamento</div></div>
  <h2>Ganhos por tipo</h2>
  <table><thead><tr><th>Tipo</th><th class="r">Valor no ano</th><th class="r">%</th></tr></thead>
    <tbody>${linhasTipo}</tbody>
    <tfoot><tr><td>Total</td><td class="r">${formatBRL(totalAno)}</td><td class="r">100%</td></tr></tfoot></table>
  <h2>Ganhos mês a mês</h2>
  <table><thead><tr><th>Mês</th><th class="r">Recebido</th></tr></thead><tbody>${linhasMes}</tbody></table>
  <p class="rodape">Valores reais efetivamente pagos (folha), incluindo salário, adiantamento, horas extras, comissão, incentivos e benefícios. Documento informativo gerado pelo sistema de RH da Impresilk.</p>
  <script>window.onload=function(){window.print()}</script>
</body></html>`;
    const w = window.open("", "_blank");
    if (!w) { toast("Permita pop-ups para gerar o relatório.", "info"); return; }
    w.document.write(html);
    w.document.close();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-400">Remuneração real · extrato de folha</p>
          <p className="text-sm text-slate-500">Salário + adiantamento + extras + benefícios efetivamente pagos. Use para dar feedback.</p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-slate-500">Competência</span>
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => irMes(1)}
              disabled={idxComp >= comps.length - 1}
              title="Mês anterior"
              aria-label="Mês anterior"
              className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <Select value={compSel} onChange={(e) => setComp(e.target.value)} className="w-36 sm:w-44">
              {comps.map((k) => <option key={k} value={k}>{competenciaLabelLongo(k)}</option>)}
            </Select>
            <button
              type="button"
              onClick={() => irMes(-1)}
              disabled={idxComp <= 0}
              title="Próximo mês"
              aria-label="Próximo mês"
              className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Resumo do mês selecionado — composição da competência (vem antes do ano) */}
      <div className="grid gap-4 lg:grid-cols-3">
        <SecaoColapsavel className="lg:col-span-2" title={`O que recebeu em ${competenciaLabelLongo(compSel)}`} subtitle={parcial ? "Competência em andamento (uma das parcelas ainda não foi paga)" : "Composição do pagamento da competência"} icon={<Wallet className="h-[18px] w-[18px]" />}>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-slate-100"><tr><th className="th">Tipo</th><th className="th text-right">Valor</th><th className="th text-right">% do mês</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {porTipo.map((t) => (
                    <tr key={t.tipo}>
                      <td className="td font-medium text-slate-700"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: corDoTipo(t.tipo) }} />{t.tipo}</td>
                      <td className="td text-right tabular-nums">{formatBRL(t.valor)}</td>
                      <td className="td text-right text-slate-500">{totalMes ? `${Math.round((t.valor / totalMes) * 100)}%` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr className="border-t-2 border-slate-200"><td className="td font-semibold text-brand-ink">Total recebido no mês</td><td className="td text-right text-base font-semibold text-green-700 tabular-nums">{formatBRL(totalMes)}</td><td className="td" /></tr></tfoot>
              </table>
            </div>
        </SecaoColapsavel>
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-1">
          <Card><CardBody><p className="text-xs uppercase tracking-wide text-slate-400">Total em {competenciaLabelLongo(compSel)}</p><p className="mt-1 text-2xl font-semibold text-green-700">{formatBRL(totalMes)}</p></CardBody></Card>
          <Card><CardBody>
            <p className="text-xs uppercase tracking-wide text-slate-400">Ganho médio por mês</p>
            <p className="mt-1 text-2xl font-semibold text-brand-ink">{formatBRL(mediaMensal)}</p>
            {/* Dizia comps.length, mas a média divide por baseMedia — que tira o
                mês corrente ainda em curso. O número exibido não era o divisor. */}
            <p className="mt-1 text-xs text-slate-400">Tudo: salário, comissão, férias e extras · {baseMedia.length} mês(es) fechado(s)</p>
            <p className="mt-2 border-t border-slate-100 pt-2 text-xs text-slate-500">Só salário + adiantamento: <span className="font-semibold text-slate-700">{formatBRL(mediaSalario)}</span>/mês</p>
          </CardBody></Card>
          <Card><CardBody><p className="text-xs uppercase tracking-wide text-slate-400">Salário de referência (cadastro)</p><p className="mt-1 text-2xl font-semibold text-gold-700">{formatBRL(salarioRef)}</p></CardBody></Card>
        </div>
      </div>

      {/* Resumo anual — quanto ganhou no ano, com todos os tipos de ganho */}
      <SecaoColapsavel
        title={`Ganhos em ${anoSel}`}
        subtitle="Tudo que recebeu no ano — salário, adiantamento, horas extras, comissão, incentivos e benefícios."
        icon={<Wallet className="h-[18px] w-[18px]" />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {anos.length > 1 && (
              <Select value={anoSel} onChange={(e) => setAno(e.target.value)} className="w-24">
                {anos.map((a) => <option key={a} value={a}>{a}</option>)}
              </Select>
            )}
            <button className="btn-outline" onClick={gerarRelatorio} title="Abre um demonstrativo limpo para imprimir ou salvar em PDF">
              <FileText className="h-4 w-4" /> Gerar relatório (PDF)
            </button>
          </div>
        }
      >
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-100"><tr><th className="th">Tipo de ganho</th><th className="th text-right">Valor no ano</th><th className="th text-right">% do total</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {porTipoAno.map((t) => (
                    <tr key={t.tipo}>
                      <td className="td font-medium text-slate-700"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: corDoTipo(t.tipo) }} />{t.tipo}</td>
                      <td className="td text-right tabular-nums">{formatBRL(t.valor)}</td>
                      <td className="td text-right text-slate-500">{totalAno ? `${Math.round((t.valor / totalAno) * 100)}%` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr className="border-t-2 border-slate-200"><td className="td font-semibold text-brand-ink">Total no ano</td><td className="td text-right text-base font-semibold text-green-700 tabular-nums">{formatBRL(totalAno)}</td><td className="td" /></tr></tfoot>
              </table>
            </div>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1">
              <div className="rounded-xl border border-green-100 bg-green-50/50 px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-green-700">Total recebido em {anoSel}</p>
                <p className="mt-0.5 text-2xl font-bold text-green-700">{formatBRL(totalAno)}</p>
                <p className="mt-1 text-xs text-slate-500">{mesesNoAno} mês(es) com pagamento</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-slate-400">Média por mês</p>
                <p className="mt-0.5 text-2xl font-semibold text-brand-ink">{formatBRL(mediaMesAno)}</p>
              </div>
              {diariasAno > 0 && (
                <>
                  <div className="flex items-center gap-3 rounded-xl border border-gold-100 bg-gold-50/40 px-4 py-3">
                    <Plane className="h-5 w-5 shrink-0 text-gold-600" />
                    <div>
                      <p className="text-xs uppercase tracking-wide text-gold-700">Diárias de viagem</p>
                      <p className="mt-0.5 text-2xl font-semibold text-gold-700">{formatBRL(diariasAno)}</p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-brand-100 bg-brand-50/50 px-4 py-3">
                    <p className="text-xs uppercase tracking-wide text-brand">Total com diárias ({anoSel})</p>
                    <p className="mt-0.5 text-2xl font-bold text-brand-ink">{formatBRL(totalComDiarias)}</p>
                    <p className="mt-1 text-xs text-slate-500">Folha + diárias de viagem</p>
                  </div>
                </>
              )}
            </div>
            {/* Encargo aparece, mas FORA do total: é custo da empresa com esta
                pessoa, não dinheiro que ela recebeu. Somado junto, o "recebido"
                de um mês de rescisão inflava milhares de reais. */}
            {encargosAno > 0 && (
              <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500 lg:col-span-3">
                <strong className="text-slate-700">{formatBRL(encargosAno)}</strong> em FGTS/INSS no ano — encargo da empresa, <strong>não</strong> entra no que a pessoa recebeu.
              </p>
            )}
          </div>
      </SecaoColapsavel>

      <SecaoColapsavel title="Lançamentos da competência" subtitle="Cada pagamento com a data efetiva (vencimento)" icon={<History className="h-[18px] w-[18px]" />}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100"><tr><th className="th">Data</th><th className="th">Tipo</th><th className="th">Descrição</th><th className="th text-right">Valor</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {doMes.map((p) => (
                  <tr key={p.id}>
                    <td className="td whitespace-nowrap text-slate-600">{formatDate(p.dataPagamento)}</td>
                    <td className="td"><span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: corDoTipo(p.tipo) }} />{p.tipo}</td>
                    <td className="td text-slate-500">{p.descricao ?? "—"}</td>
                    <td className="td text-right tabular-nums">{formatBRL(p.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SecaoColapsavel>

      <SecaoColapsavel title="Histórico mês a mês" subtitle="Total recebido por competência (para acompanhar a evolução e dar feedback)" icon={<Wallet className="h-[18px] w-[18px]" />}>
          <BarrasVerticais data={serie.map((s) => ({ nome: s.nome, valor: s.valor }))} moeda cor="#16334f" altura={220} />
      </SecaoColapsavel>
    </div>
  );
}

function enqVar(e: string): "danger" | "warning" | "success" | "info" | "neutral" {
  if (e === "Sem dados") return "neutral";
  return e === "Crítico" ? "danger" : e === "Abaixo" ? "warning" : e === "Acima" ? "info" : "success";
}

function AbaDocumentos({ colaboradorId, podeEditar, sens, nome, pedido, onConsumir }: { colaboradorId: string; podeEditar: boolean; sens: boolean; nome: string; pedido?: { id: string } | null; onConsumir?: () => void }) {
  const toast = useToast();
  const sessao = useSessao();
  const d = useDominio();
  const { items, criar, atualizar, remover } = useColecao("documentos");
  const docs = items.filter((doc) => doc.colaboradorId === colaboradorId);
  const [novo, setNovo] = useState(false);
  const [editar, setEditar] = useState<import("@/data/types").Documento | null>(null);
  const [excluir, setExcluir] = useState<import("@/data/types").Documento | null>(null);

  // Chegou pelo aviso de "documento vencido": abre direto a edição daquele
  // documento, sem obrigar a procurar a linha na lista.
  useEffect(() => {
    if (!pedido || !podeEditar) return;
    const alvo = items.find((doc) => doc.id === pedido.id);
    if (alvo) setEditar(alvo);
    onConsumir?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedido?.id]);

  // Anexa: metadados no localStorage, conteúdo do arquivo no IndexedDB (cota maior)
  // E na nuvem (mesmo canal dos currículos) — assim o anexo abre em qualquer PC.
  // Retorna true se o anexo foi gravado (ou não havia anexo); false se o arquivo não coube.
  const adicionar = async (meta: Partial<import("@/data/types").Documento>, dataUrl: string | null): Promise<boolean> => {
    const rec = criar({ ...meta, arquivoDataUrl: null, arquivoEmBlob: false });
    if (!dataUrl) return true;
    const ok = await putBlob(`doc:${rec.id}`, dataUrl);
    if (ok) {
      // Marca o blob JÁ — antes do envio à nuvem, que pode demorar ou morrer no
      // meio (PDF de 8 MB em conexão ruim). Marcando só depois, fechar a aba no
      // meio do upload deixava o arquivo no IndexedDB e o registro dizendo que
      // não tinha anexo: blob órfão de um lado, documento mudo do outro.
      atualizar(rec.id, { arquivoEmBlob: true, arquivoNaNuvem: false });
      const subiu = await enviarArquivoNuvem(`doc:${rec.id}`, dataUrl);
      if (dataUrl === await getBlob(`doc:${rec.id}`)) atualizar(rec.id, { arquivoNaNuvem: subiu });
      if (!subiu) toast("Anexo salvo neste computador; sem internet ele ainda não subiu para a nuvem. Abra o documento quando estiver online que ele sobe sozinho.", "info");
      return true;
    }
    if (dataUrl.length < 1_200_000) {
      atualizar(rec.id, { arquivoDataUrl: dataUrl }); // fallback só p/ arquivos pequenos
      return true;
    }
    toast("Não foi possível guardar o arquivo (armazenamento indisponível). O registro foi salvo sem anexo.", "erro");
    return false;
  };

  const abrir = async (doc: import("@/data/types").Documento) => {
    // Abrir o anexo de OUTRA pessoa é acesso a dado sensível: fica na trilha.
    if (sessao && sessao.colaboradorId !== colaboradorId) {
      registrarAcesso(sessao, d.colabById.get(sessao.colaboradorId)?.nome ?? "Usuário", {
        acao: "VISUALIZAR_DADOS_SENSIVEIS", recurso: `Colaborador:Documento:${doc.nome}`,
        colaboradorId, detalhe: nome,
      });
    }
    let dataUrl = doc.arquivoEmBlob ? await getBlob(`doc:${doc.id}`) : doc.arquivoDataUrl;
    if (doc.arquivoEmBlob) {
      if (!dataUrl) {
        // Anexado em outro computador: baixa da nuvem e guarda cópia local.
        dataUrl = await buscarArquivoNuvem(`doc:${doc.id}`);
        if (dataUrl) void putBlob(`doc:${doc.id}`, dataUrl);
      } else if (!doc.arquivoNaNuvem) {
        // Anexo antigo (de antes da nuvem de arquivos): aproveita a abertura para subir.
        void enviarArquivoNuvem(`doc:${doc.id}`, dataUrl, true).then(async (subiu) => {
          if (subiu && dataUrl === await getBlob(`doc:${doc.id}`)) atualizar(doc.id, { arquivoNaNuvem: true });
        });
      }
    }
    if (!dataUrl) {
      toast(
        doc.arquivoEmBlob
          ? "Arquivo não encontrado neste computador nem na nuvem (pode ter sido anexado offline em outro PC)."
          : "Este registro não possui arquivo anexado.",
        "info",
      );
      return;
    }
    // Aqui o dataUrl já está em mãos, mas o clique pode ter expirado durante o
    // download da nuvem — a janela é aberta pelo mesmo caminho dos outros.
    await abrirAnexoEmNovaAba(async () => dataUrl, (m) => toast(m, "erro"), doc.nome);
  };
  const excluirDoc = async (doc: import("@/data/types").Documento) => {
    await delBlob(`doc:${doc.id}`); // sempre (é idempotente): a flag pode ter ficado para trás
    remover(doc.id);
  };

  // MESMA REGRA DO FINANCEIRO. A aba era montada sem nenhuma condição, e o
  // conteúdo dos anexos é justamente o que o resto da ficha esconde: o contrato
  // traz salário e CPF, o ASO traz dado de saúde. Um gestor via o CPF mascarado
  // na aba Dados e, dois cliques ao lado, abria o PDF com tudo — sem passar por
  // permissão nenhuma e sem deixar rastro na trilha da LGPD.
  if (!sens) {
    return (
      <EmptyState
        title="Informação restrita"
        description="Os documentos do colaborador (contrato, ASO, exames) são visíveis apenas para o RH e para o próprio colaborador (LGPD). Prazos e vencimentos continuam no Resumo 360º."
        icon={<Lock className="h-8 w-8" />}
      />
    );
  }

  return (
    <>
      <SecaoColapsavel
        title="Documentos do colaborador"
        subtitle="Contratos, ASO, exames e certificados. Clique para abrir em nova aba."
        action={podeEditar ? <button className="btn-outline" onClick={() => setNovo(true)}><Plus className="h-4 w-4" /> Anexar</button> : undefined}
      >
        {docs.length === 0 ? (
          <EmptyState title="Nenhum documento" description="Anexe contratos, ASO e exames." icon={<FileText className="h-8 w-8" />} />
        ) : (
          <div className="divide-y divide-slate-100">
            {docs.map((doc) => {
              const dd = diasAte(doc.dataVencimento);
              return (
                <div key={doc.id} className="flex items-center justify-between gap-3 py-3">
                  <button onClick={() => abrir(doc)} className="flex min-w-0 items-center gap-3 text-left">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand"><FileText className="h-4 w-4" /></span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 truncate text-sm font-medium text-slate-800">
                        {doc.nome} {(doc.arquivoEmBlob || doc.arquivoDataUrl) && <ExternalLink className="h-3 w-3 text-slate-400" />}
                      </span>
                      <span className="text-xs text-slate-400">{doc.categoria} · emitido {formatDate(doc.dataEmissao)}</span>
                      {doc.arquivoEmBlob && doc.arquivoNaNuvem === false && <span className="block text-xs text-amber-700">Arquivo pendente na nuvem</span>}
                    </span>
                  </button>
                  <div className="flex items-center gap-2">
                    {doc.dataVencimento && (
                      <Badge variant={dd < 0 ? "danger" : dd <= JANELA_ALERTA_DIAS ? "warning" : "neutral"}>
                        {dd < 0 ? `Vencido` : `Vence ${formatDate(doc.dataVencimento)}`}
                      </Badge>
                    )}
                    {podeEditar && (
                      <>
                        <button className="btn-ghost p-1.5 text-slate-400 hover:text-brand" onClick={() => setEditar(doc)} aria-label={`Editar ${doc.nome}`} title="Corrigir dados / renovar vencimento"><Pencil className="h-4 w-4" /></button>
                        <button className="btn-ghost p-1.5 text-slate-400 hover:text-red-600" onClick={() => setExcluir(doc)} aria-label={`Excluir ${doc.nome}`}><Trash2 className="h-4 w-4" /></button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SecaoColapsavel>
      {novo && <NovoDocumentoModal aberto={novo} onFechar={() => setNovo(false)} colaboradorId={colaboradorId} onCriar={adicionar} />}
      {editar && (
        <EditarDocumentoModal
          doc={editar}
          onFechar={() => setEditar(null)}
          onSalvar={(patch) => { atualizar(editar.id, patch); toast(`"${patch.nome || editar.nome}" atualizado.`); setEditar(null); }}
        />
      )}
      {/* Exclusão de documento é irreversível (apaga o anexo da nuvem também):
          nunca no clique seco da lixeira — sempre confirmando o que vai sumir. */}
      <ConfirmDialog
        aberto={!!excluir}
        onFechar={() => setExcluir(null)}
        onConfirmar={async () => {
          if (excluir) {
            const nome = excluir.nome;
            await excluirDoc(excluir);
            toast(`"${nome}" removido.`);
          }
          setExcluir(null);
        }}
        titulo="Excluir documento"
        textoConfirmar="Excluir"
        mensagem={
          excluir ? (
            <>
              Excluir <strong>{excluir.nome}</strong>{excluir.categoria ? ` (${excluir.categoria})` : ""}? O arquivo anexado
              também é apagado da nuvem e <strong>não há como desfazer</strong>.
            </>
          ) : ""
        }
      />
    </>
  );
}

function NovoDocumentoModal({ aberto, onFechar, colaboradorId, onCriar }: { aberto: boolean; onFechar: () => void; colaboradorId: string; onCriar: (x: Record<string, unknown>, dataUrl: string | null) => Promise<boolean> }) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState<string>("Contrato");
  const [emissao, setEmissao] = useState("");
  const [vencimento, setVencimento] = useState("");
  const [arquivo, setArquivo] = useState<{ nome: string; dataUrl: string; tamanho: number } | null>(null);
  const [lendo, setLendo] = useState(false);

  const onFile = (f: File) => {
    if (f.size > 10 * 1024 * 1024) {
      toast("Arquivo acima de 10 MB. Escolha um arquivo menor.", "erro");
      return;
    }
    setLendo(true);
    const reader = new FileReader();
    reader.onload = () => { setArquivo({ nome: f.name, dataUrl: String(reader.result), tamanho: f.size }); setLendo(false); };
    reader.onerror = () => { setLendo(false); toast("Não foi possível ler o arquivo. Tente novamente.", "erro"); };
    reader.readAsDataURL(f);
  };

  const [salvando, setSalvando] = useState(false);
  const salvar = async () => {
    if (!nome.trim()) return toast("Informe o nome do documento.", "erro");
    // Mesma trava da edição: vencimento antes da emissão cria um documento que
    // já nasce vencido e passa a gritar no Resumo 360º para sempre.
    if (emissao && vencimento && vencimento < emissao) return toast("O vencimento não pode ser anterior à emissão.", "erro");
    if (lendo) return toast("Aguarde o anexo terminar de carregar.", "info");
    setSalvando(true);
    try {
      const ok = await onCriar(
        {
          colaboradorId, categoria, nome,
          arquivoNome: arquivo?.nome ?? null, tamanhoBytes: arquivo?.tamanho ?? null,
          dataEmissao: emissao || null, dataVencimento: vencimento || null, enviadoPor: "RH", criadoEm: new Date().toISOString(),
        },
        arquivo?.dataUrl ?? null,
      );
      if (ok) toast("Documento anexado."); // se falhou, o erro já foi sinalizado
      onFechar();
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Anexar documento"
      descricao="O arquivo é guardado no navegador (até 10 MB) e abre em nova aba."
      rodape={<><button className="btn-outline" onClick={onFechar} disabled={salvando}>Cancelar</button><button className="btn-primary" onClick={salvar} disabled={salvando || lendo}>{salvando ? "Anexando…" : "Anexar"}</button></>}>
      <div className="space-y-3">
        <Campo label="Nome do documento" obrigatorio><Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Contrato de Trabalho (CLT)" /></Campo>
        <Campo label="Categoria">
          <Select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {CATEGORIAS_DOCUMENTO.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
          </Select>
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Emissão"><Input type="date" value={emissao} onChange={(e) => setEmissao(e.target.value)} /></Campo>
          <Campo label="Vencimento"><Input type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} /></Campo>
        </div>
        <div>
          <input ref={fileRef} type="file" className="hidden" onChange={(e) => { if (e.target.files?.[0]) onFile(e.target.files[0]); e.target.value = ""; }} />
          <button className="btn-outline w-full" onClick={() => fileRef.current?.click()} disabled={lendo}><Upload className="h-4 w-4" /> {lendo ? "Lendo arquivo…" : arquivo ? arquivo.nome : "Selecionar arquivo (≤ 10 MB)"}</button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Corrigir um documento já anexado (inclusive RENOVAR o vencimento).
 *
 * A lista só sabia anexar e excluir: para dar um novo prazo a um ASO vencido a
 * única saída era apagar e anexar de novo — perdendo o histórico e o arquivo.
 * O anexo não é tocado aqui; para trocar o arquivo, anexe um novo documento.
 */
function EditarDocumentoModal({ doc, onFechar, onSalvar }: { doc: import("@/data/types").Documento; onFechar: () => void; onSalvar: (patch: Partial<import("@/data/types").Documento>) => void }) {
  const toast = useToast();
  const [nome, setNome] = useState(doc.nome ?? "");
  const [categoria, setCategoria] = useState(doc.categoria || "Contrato");
  // .slice(0,10): registro antigo guarda "2026-09-12T13:45:31.123Z" e o
  // <input type="date"> só entende AAAA-MM-DD — sem cortar, o campo abria VAZIO
  // e salvar apagava a data que estava lá.
  const [emissao, setEmissao] = useState((doc.dataEmissao ?? "").slice(0, 10));
  const [vencimento, setVencimento] = useState((doc.dataVencimento ?? "").slice(0, 10));
  const [observacao, setObservacao] = useState(doc.observacao ?? "");
  const dd = diasAte(vencimento || null);

  const salvar = () => {
    if (!nome.trim()) return toast("Informe o nome do documento.", "erro");
    if (emissao && vencimento && vencimento < emissao) return toast("O vencimento não pode ser anterior à emissão.", "erro");
    onSalvar({
      nome: nome.trim(), categoria,
      dataEmissao: emissao || null, dataVencimento: vencimento || null,
      observacao: observacao.trim() || null,
    });
  };

  return (
    <Modal aberto onFechar={onFechar} titulo="Corrigir documento"
      descricao="Renove o vencimento ou ajuste os dados. O arquivo anexado não muda."
      rodape={<><button className="btn-outline" onClick={onFechar}>Cancelar</button><button className="btn-primary" onClick={salvar}>Salvar</button></>}>
      <div className="space-y-3">
        <Campo label="Nome do documento" obrigatorio><Input value={nome} onChange={(e) => setNome(e.target.value)} /></Campo>
        <Campo label="Categoria">
          <Select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {CATEGORIAS_DOCUMENTO.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
          </Select>
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Emissão"><Input type="date" value={emissao} onChange={(e) => setEmissao(e.target.value)} /></Campo>
          <Campo label="Vencimento" hint={!isNaN(dd) ? (dd < 0 ? `Vencido há ${Math.abs(dd)} dia(s)` : `Vence em ${dd} dia(s)`) : undefined}>
            <Input type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} />
          </Campo>
        </div>
        <Campo label="Observação"><Input value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="Ex.: ASO renovado na clínica X" /></Campo>
        {doc.arquivoNome && <p className="text-xs text-slate-400">Anexo atual: {doc.arquivoNome}</p>}
      </div>
    </Modal>
  );
}

function AbaFerias({ colaboradorId, podeEditar, pedido, onConsumir }: { colaboradorId: string; podeEditar: boolean; pedido?: { aquisitivoInicio: string; aquisitivoFim: string } | null; onConsumir?: () => void }) {
  const hojeFerias=useHoje();
  const toast = useToast();
  const d = useDominio();
  const { items, criar, atualizar, remover } = useColecao("ferias");
  const lista = items.filter((f) => f.colaboradorId === colaboradorId);
  const [edit, setEdit] = useState<import("@/data/types").Ferias | null>(null);
  const [novoPeriodo, setNovoPeriodo] = useState<{ inicio: string; fim: string } | null>(null);
  const [excluir, setExcluir] = useState<import("@/data/types").Ferias | null>(null);

  // Período aquisitivo em aberto, calculado da data de admissão. Antes o botão
  // "Novo período" gravava 2025-06-01 → 2026-05-31 CHUMBADO no código: todo
  // mundo recebia o mesmo período, errado para quase todos.
  const colab = d.colabById.get(colaboradorId);
  /* O corte de histórico sai de `items` (a base INTEIRA), não de `lista` (só
     esta pessoa) — é o mesmo que o Resumo 360º, a tela /ferias e o sino usam.
     Com `lista`, quem não tem nenhum registro caía em corte `null`: nenhum
     período virava "desconhecido" e o botão "Novo período" propunha o aquisitivo
     mais antigo da vida da pessoa. Medido: 20 das 92 pessoas divergiam, e numa
     delas o modal sugeria um período de 2021 enquanto o alerta da MESMA ficha
     mandava conceder o de 2024. Quem gravasse pelo modal criava um período que
     o alerta não reconhece, e o aviso ficava na tela pedindo de novo. */
  const sit = colab ? situacaoFerias(colab, lista, hojeFerias, inicioDoHistorico(items)) : null;
  const sugestao = (() => {
    if (sit) return { inicio: diaLocalISO(sit.aquisitivoInicio), fim: diaLocalISO(new Date(sit.direitoDesde.getTime() - 86400000)) };
    // Menos de 12 meses de casa: o primeiro aquisitivo é o ano a partir da admissão.
    const adm = parseData(colab?.dataAdmissao);
    if (!adm) return { inicio: "", fim: "" };
    const fim = new Date(adm.getTime());
    fim.setFullYear(fim.getFullYear() + 1);
    fim.setDate(fim.getDate() - 1); // véspera do aniversário de admissão
    return { inicio: diaLocalISO(adm), fim: diaLocalISO(fim) };
  })();

  // Chegou pelo aviso de férias vencendo: se já existe o registro daquele
  // período aquisitivo, abre a edição dele; senão, abre um novo já preenchido.
  useEffect(() => {
    if (!pedido || !podeEditar) return;
    const existente = lista.find((f) => (f.periodoAquisitivoFim ?? "") === pedido.aquisitivoFim);
    if (existente) setEdit(existente);
    else setNovoPeriodo({ inicio: pedido.aquisitivoInicio, fim: pedido.aquisitivoFim });
    onConsumir?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedido?.aquisitivoFim]);

  return (
    <>
      <SecaoColapsavel
        title="Férias"
        subtitle="Períodos aquisitivos, saldo e status — clique para editar ou agendar o gozo"
        action={podeEditar ? <button className="btn-outline" onClick={() => setNovoPeriodo(sugestao)}><Plus className="h-4 w-4" /> Novo período</button> : undefined}
      >
        <ResumoFerias registros={lista} />
        {lista.length === 0 ? <EmptyState title="Sem registros de férias" description={podeEditar ? "Use 'Novo período' para lançar o período aquisitivo e agendar o gozo." : undefined} /> : (
          <div className="space-y-3">
            {lista.map((f) => {
              const linha = (
                <>
                  <div className="min-w-0 text-left">
                    <p className="text-sm font-medium text-slate-700">Período {formatDate(f.periodoAquisitivoInicio)} – {formatDate(f.periodoAquisitivoFim)}</p>
                    <p className="text-xs text-slate-400">{f.dataInicio ? `Gozo: ${formatDate(f.dataInicio)} → ${formatDate(f.dataRetorno)}` : "Sem gozo agendado"}</p>
                  </div>
                  <Badge variant={estadoFerias(f,hojeFerias) === "Concluída" ? "neutral" : estadoFerias(f,hojeFerias) === "Em andamento" ? "success" : estadoFerias(f,hojeFerias) === "Agendada" ? "info" : f.status === "Cancelada" ? "neutral" : "warning"}>{estadoFerias(f,hojeFerias)}</Badge>
                </>
              );
              if (!podeEditar) {
                return <div key={f.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-4 py-3">{linha}</div>;
              }
              return (
                <div key={f.id} className="flex items-center gap-2">
                  <button type="button" onClick={() => setEdit(f)} title="Editar este período / agendar o gozo"
                    className="flex flex-1 items-center justify-between gap-3 rounded-lg border border-slate-100 px-4 py-3 text-left transition hover:border-brand-200 hover:bg-brand-50/40">
                    {linha}
                  </button>
                  <button className="btn-ghost p-1.5 text-slate-400 hover:text-red-600" onClick={() => setExcluir(f)} aria-label="Excluir período de férias"><Trash2 className="h-4 w-4" /></button>
                </div>
              );
            })}
          </div>
        )}
      </SecaoColapsavel>

      {colab && (edit || novoPeriodo) && (
        <FormularioFerias
          colaborador={colab}
          registros={lista}
          registro={edit}
          inicial={novoPeriodo}
          onFechar={() => { setEdit(null); setNovoPeriodo(null); }}
          onSalvar={(dados,ajustes) => {
            ajustes.forEach(a=>atualizar(a.id,{direitoDias:a.direitoDias}));
            if (edit) { const patch=Object.fromEntries(Object.entries(dados).filter(([k,v])=>v!==edit[k as keyof typeof edit])); atualizar(edit.id, patch); toast("Período de férias atualizado."); }
            else { criar(dados); toast("Período de férias lançado."); }
            setEdit(null); setNovoPeriodo(null);
          }}
        />
      )}

      <ConfirmDialog
        aberto={!!excluir}
        onFechar={() => setExcluir(null)}
        onConfirmar={() => { if (excluir) { remover(excluir.id); toast("Período de férias removido."); } setExcluir(null); }}
        titulo="Excluir período de férias"
        textoConfirmar="Excluir"
        mensagem={excluir ? <>Excluir o período {formatDate(excluir.periodoAquisitivoInicio)} – {formatDate(excluir.periodoAquisitivoFim)}? Isso muda o cálculo de férias vencidas desta pessoa.</> : ""}
      />
    </>
  );
}

/** "N3" → 3, para saber se a promoção já aconteceu. */
const grauNivel = (id?: string | null) => Number(String(id ?? "").replace(/\D/g, "")) || 0;

function AbaDesenvolvimento({ colaboradorId }: { colaboradorId: string }) {
  const d = useDominio();
  const nivelAtual = d.colabById.get(colaboradorId)?.nivelId ?? null;
  const cicloNome = useCicloAtivo();
  const { items: metas } = useColecao("metas");
  const { items: pdis } = useColecao("pdis");
  const { items: feedbacks } = useColecao("feedbacks");
  const { items: avaliacoes } = useColecao("avaliacoes");
  const aval = avaliacoes.find((a) => a.colaboradorId === colaboradorId && a.tipo === "GESTOR");
  const minhasMetas = metas.filter((m) => m.colaboradorId === colaboradorId);
  const meusPdis = pdis.filter((p) => p.colaboradorId === colaboradorId);
  // Mais recente primeiro: a ordem crua misturava o que foi criado nesta
  // máquina (entra no topo) com o que veio do servidor, e o card não mostrava
  // data nenhuma — não dava para saber se o feedback era de ontem ou de 2023.
  const meusFb = feedbacks.filter((f) => f.colaboradorId === colaboradorId)
    .slice().sort((a, b) => (parseData(b.criadoEm)?.getTime() ?? 0) - (parseData(a.criadoEm)?.getTime() ?? 0));

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <SecaoColapsavel title="Avaliação de desempenho" subtitle={cicloNome}>
          {aval ? (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Técnico</span><span className="font-medium">{aval.notaTecnico}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Comportamental</span><span className="font-medium">{aval.notaComportamental}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Resultado</span><span className="font-medium">{aval.notaResultado}</span></div>
              <div className="flex justify-between border-t border-slate-100 pt-2"><span className="font-medium text-slate-700">Nota final</span><Badge variant={aval.statusDesempenho === "Apto" ? "success" : aval.statusDesempenho === "Não apto" ? "danger" : "warning"}>{aval.notaFinal} · {aval.statusDesempenho}</Badge></div>
              {/* A elegibilidade é congelada quando a nota é lançada e ninguém
                  a recalcula: depois de promovido, o selo continuava dizendo
                  "Elegível → N3" para quem JÁ é N3. Compara com o nível atual. */}
              {aval.elegivelPromocao && (
                grauNivel(aval.proximoNivel) > grauNivel(nivelAtual)
                  ? <div className="rounded bg-green-50 px-3 py-2 text-xs text-green-700">Elegível → {aval.proximoNivel}</div>
                  : <div className="rounded bg-slate-50 px-3 py-2 text-xs text-slate-500">Promoção para {aval.proximoNivel} já efetivada.</div>
              )}
            </div>
          ) : <p className="text-sm text-slate-500">Sem avaliação</p>}
      </SecaoColapsavel>
      <SecaoColapsavel title="PDI" subtitle="Plano de Desenvolvimento Individual" bodyClassName="space-y-3">
          {meusPdis.length === 0 ? <p className="text-sm text-slate-500">Sem PDI</p> : meusPdis.map((p) => (
            <div key={p.id}>
              <div className="mb-1 flex justify-between text-sm"><span className="font-medium text-slate-700">{p.competencia}</span><span className="text-slate-400">{p.progresso}%</span></div>
              <Progress value={p.progresso} />
              <p className="mt-1 text-xs text-slate-500">{p.acao} → {p.resultadoEsperado}</p>
            </div>
          ))}
      </SecaoColapsavel>
      <SecaoColapsavel title="Metas" bodyClassName="space-y-2">
          {minhasMetas.length === 0 ? <p className="text-sm text-slate-500">Sem metas individuais</p> : minhasMetas.map((m) => (
            <div key={m.id} className="flex items-center justify-between text-sm"><span className="text-slate-700">{m.titulo}</span><span className="text-slate-400">{m.valorAtual}/{m.valorAlvo}{m.unidade}</span></div>
          ))}
      </SecaoColapsavel>
      <SecaoColapsavel title="Feedbacks" bodyClassName="space-y-3">
          {meusFb.length === 0 ? <p className="text-sm text-slate-500">Sem feedbacks</p> : meusFb.map((f) => (
            <div key={f.id} className="rounded-lg border border-slate-100 px-3 py-2">
              <div className="mb-1 flex items-center justify-between gap-2"><Badge variant={f.tipo === "Positivo" ? "success" : f.tipo === "Desenvolvimento" ? "warning" : "info"}>{f.tipo}</Badge><span className="truncate text-xs text-slate-400">{d.nomeColab(f.autorId)}{f.criadoEm ? ` · ${formatDate(f.criadoEm)}` : ""}</span></div>
              <p className="text-sm text-slate-600">{f.conteudo}</p>
            </div>
          ))}
      </SecaoColapsavel>
    </div>
  );
}

function AbaHistorico({ colaboradorId }: { colaboradorId: string }) {
  const { items } = useColecao("movimentacoes");
  const sessao = useSessao();
  // A descrição da movimentação guarda o salário EM TEXTO
  // ("salário R$ 2.500,00 → R$ 2.800,00", ver lib/movimentacoes.ts). A ficha
  // esconde o campo salário de quem não pode ver — e esta linha do tempo
  // entregava o mesmo número pela porta dos fundos, inclusive o histórico de
  // reajustes. A regra escrita no próprio RBAC é que gestor NÃO vê salário de
  // subordinado; aqui ela passa a valer também.
  const podeVerValor = podeVerDadosSensiveis(sessao, colaboradorId);
  const semDinheiro = (t: string) =>
    podeVerValor ? t : t.replace(/R\$\s*-?[\d.]+(?:,\d{2})?/g, "R$ •••");
  // Ordena por data saneada: `new Date("")` dá NaN, e comparador que devolve NaN
  // faz o sort virar ordem indefinida — a linha do tempo inteira embaralhava por
  // causa de um único registro sem data. Sem data vai para o fim.
  const quando = (m: { data?: string | null }) => parseData(m.data)?.getTime() ?? -Infinity;
  const lista = items.filter((m) => m.colaboradorId === colaboradorId).sort((a, b) => quando(b) - quando(a));
  return (
    <SecaoColapsavel title="Histórico de movimentações" icon={<History className="h-[18px] w-[18px]" />}>
        {lista.length === 0 ? <EmptyState title="Sem movimentações" /> : (
          <ol className="relative space-y-5 border-l border-slate-200 pl-6">
            {lista.map((m) => (
              <li key={m.id}>
                <span className="absolute -left-[7px] mt-1 h-3 w-3 rounded-full border-2 border-white bg-brand" />
                <div className="flex items-center gap-2">
                  <Badge variant={m.tipo === "Promoção" ? "success" : m.tipo === "Admissão" ? "info" : "neutral"}>{m.tipo}</Badge>
                  <span className="text-xs text-slate-400">{formatDate(m.data)}</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{semDinheiro(String(m.descricao ?? ""))}</p>
              </li>
            ))}
          </ol>
        )}
      </SecaoColapsavel>
  );
}

/**
 * Decidir o contrato de experiência (CLT art. 445) direto do aviso.
 *
 * O aviso dizia "decidir efetivação" e parava aí. A decisão tem três saídas
 * reais — efetivar, desligar antes do prazo, ou corrigir a data de admissão —
 * e todas ficam a um clique daqui. Efetivar troca o status e deixa registro no
 * histórico: sem a movimentação, ninguém sabe depois quando a decisão foi tomada.
 */
function DecidirExperienciaModal({ aberto, onFechar, c, onDesligar, onAbrirCadastro }: {
  aberto: boolean; onFechar: () => void; c: import("@/data/types").Colaborador;
  onDesligar: () => void; onAbrirCadastro: () => void;
}) {
  const toast = useToast();
  const { atualizar } = useColecao("colaboradores");
  const { criar: criarMov } = useColecao("movimentacoes");
  const s = situacaoExperiencia(c);

  const jaEfetivado = c.statusId === "ativo" && !!c.experienciaDecididaEm;
  const podeRegistrarProrrogacao = !!s && s.diasParaFim >= 0 && !c.experienciaProrrogadaEm;
  const prorrogar = () => {
    if (!podeRegistrarProrrogacao) return;
    const data = diaLocalISO();
    atualizar(c.id, { experienciaProrrogadaEm: data });
    criarMov({
      colaboradorId: c.id, tipo: "Prorrogação da experiência", data,
      descricao: "Prorrogação de 45 + 45 dias registrada pelo RH.", registradoPor: "RH",
    });
    toast("Prorrogação registrada. A decisão final segue pendente.");
    onFechar();
  };
  const efetivar = () => {
    if (jaEfetivado) { toast("Esta pessoa já foi efetivada.", "info"); return; }
    // dataDesligamento: null — efetivar alguém marcado como desligado deixava
    // o registro contraditório (ativo COM data de saída).
    atualizar(c.id, { statusId: "ativo", experienciaDecididaEm: diaLocalISO(HOJE), dataDesligamento: null });
    criarMov({
      colaboradorId: c.id, tipo: "Efetivação", data: diaLocalISO(HOJE),
      descricao: `Contrato de experiência encerrado; efetivado(a) por prazo indeterminado.`, registradoPor: "RH",
    });
    toast(`${c.nome} efetivado(a).`);
    onFechar();
  };

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Contrato de experiência" descricao={c.nome} largura="max-w-lg"
      rodape={<button className="btn-outline" onClick={onFechar}>Fechar</button>}>
      <div className="space-y-3">
        {s && (
          <div className={`rounded-lg border p-3 text-sm ${s.situacao === "expirou" ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
            {s.situacao === "expirou"
              ? <>Os 90 dias acabaram em <strong>{s.fim.toLocaleDateString("pt-BR")}</strong>. Sem decisão, o contrato já é por prazo <strong>indeterminado</strong> — desligar agora custa aviso prévio e multa do FGTS.</>
              : <>{s.diasDeCasa} dia(s) de casa. O prazo termina em <strong>{s.fim.toLocaleDateString("pt-BR")}</strong> ({s.diasParaFim} dia(s)).</>}
          </div>
        )}
        {c.experienciaProrrogadaEm && (
          <p className="text-sm text-slate-600">Prorrogação de 45 + 45 dias registrada em {formatDate(c.experienciaProrrogadaEm)}.</p>
        )}
        <p className="text-sm text-slate-600">Status atual: <strong>{c.statusId === "experiencia" ? "Em experiência" : c.statusId}</strong>. Escolha o que fazer:</p>
        <div className="grid gap-2">
          <button className="btn-primary justify-start" onClick={efetivar} disabled={jaEfetivado}>
            {jaEfetivado ? "Já efetivado(a)" : "Efetivar — passa para Ativo e registra no histórico"}
          </button>
          {podeRegistrarProrrogacao && (
            <button type="button" className="btn-outline justify-start" onClick={prorrogar}>
              Registrar prorrogação de 45 + 45 dias
            </button>
          )}
          <button className="btn-outline justify-start" onClick={onAbrirCadastro}><Pencil className="h-4 w-4" /> Abrir cadastro (corrigir admissão ou status)</button>
          {!c.dataDesligamento && !c.ehDirecao && (
            <button className="btn-ghost justify-start text-red-600" onClick={onDesligar}><UserMinus className="h-4 w-4" /> Desligar antes de efetivar</button>
          )}
        </div>
      </div>
    </Modal>
  );
}

function DesligarModal({ aberto, onFechar, c }: { aberto: boolean; onFechar: () => void; c: import("@/data/types").Colaborador }) {
  const toast = useToast();
  const { atualizar } = useColecao("colaboradores");
  const { criar: criarMov } = useColecao("movimentacoes");
  const { items: usuarios, atualizar: atualizarUsuario } = useColecao("usuarios");
  const [data, setData] = useState(diaLocalISO(HOJE));
  // O modal fica montado junto com a ficha; sem isto ele guardava a data (e o
  // rascunho) da PESSOA ANTERIOR ao navegar pelas setas ◀ ▶.
  useEffect(() => { if (aberto) setData(diaLocalISO(HOJE)); }, [aberto, c.id]);

  const conta = usuarios.find((u) => u.colaboradorId === c.id && u.ativo);

  const confirmar = async () => {
    // Data em branco (o input date devolve "" enquanto a digitação está pela
    // metade) gravava desligamento SEM data: a pessoa sumia do turnover e a
    // linha do tempo ganhava um evento sem quando.
    if (!data) { toast("Informe a data do desligamento.", "erro"); return; }
    if (data > diaLocalISO(HOJE)) { toast("A data do desligamento não pode ser no futuro.", "erro"); return; }
    atualizar(c.id, { statusId: "inativo", dataDesligamento: data });
    criarMov({ colaboradorId: c.id, tipo: "Afastamento", data, descricao: "Desligamento registrado.", registradoPor: "RH" });
    // TIRA O ACESSO. Desligar mexia só no cadastro: quem saiu continuava com
    // login válido, entrando no sistema e vendo a folha e o cadastro de todos
    // no dia seguinte à saída. Agora a conta é desativada junto, e a senha do
    // servidor é removida (se a remoção falhar — sem internet — o desligamento
    // vale assim mesmo e o aviso diz o que fazer).
    if (conta) {
      atualizarUsuario(conta.id, { ativo: false });
      // Pelo COLABORADOR, que é o que o servidor guarda: mandar o e-mail não
      // achava a conta e a tela dizia "revogado" sem revogar (auditoria de
      // 07/09/2026). E só afirma o que o servidor confirmou.
      try {
        const r = await removerSenhaUsuario({ colaboradorId: c.id });
        if (!r.removido) toast("Cadastro desligado. Não havia conta no servidor para este colaborador — nada a revogar.", "info");
      } catch {
        toast("Cadastro desligado, mas não deu para remover a senha no servidor agora. Refaça em Configurações do RH quando estiver online.", "erro");
      }
    }
    toast(conta ? `${c.nome} foi desligado(a) e o acesso ao sistema foi revogado.` : `${c.nome} foi desligado(a).`);
    onFechar();
  };
  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Desligar colaborador" largura="max-w-md"
      rodape={<><button className="btn-outline" onClick={onFechar}>Cancelar</button><button className="btn-danger" onClick={confirmar}>Confirmar desligamento</button></>}>
      <p className="mb-3 text-sm text-slate-600">Registrar o desligamento de <strong>{c.nome}</strong>. O status passará para Inativo e sairá do headcount.</p>
      {conta && (
        <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Esta pessoa tem acesso ao sistema (<strong>{conta.email || conta.nome}</strong>). O login será <strong>revogado</strong> junto com o desligamento.
        </p>
      )}
      <Campo label="Data do desligamento"><Input type="date" value={data} onChange={(e) => setData(e.target.value)} /></Campo>
    </Modal>
  );
}
