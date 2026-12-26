import { cicloVigente as escolherCiclo } from "@/lib/cicloVigente";
import { useHoje } from '@/lib/useHoje';
import { periodosFerias, resumoFeriasPessoa } from '@/lib/feriasPeriodos';
import { riscoInformado } from "@/lib/qualidadeIndicadores";
import { recebidoNaFolha, coberturaFolha } from "@/lib/folhaDiariaCobertura";
import { semCopiasDeBaixas } from "@/lib/painelIndividual";
import { useFolhaAutomatica } from "@/lib/useFolhaAutomatica";
import { ehSocio } from "@/lib/societario";
import { CaixaEmpresa } from "@/components/custos/CaixaEmpresa";
import { ResumoAutomatico } from "@/components/custos/ResumoAutomatico";
import { quemEstaEmAviso } from "@/lib/avisoPrevio";
import { quemEstaEmExperiencia } from "@/lib/emExperiencia";
import { CATEGORIAS_EXAME, semExameOcupacional } from "@/lib/exameDuplicado";
import { separarVigentes } from "@/lib/nrVigente";
import { situacaoValidade } from "@/lib/validadeDocumento";
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Users, TrendingDown, TrendingUp, FileWarning, ClipboardCheck, Palmtree,
  AlertTriangle, CalendarClock, Award, Target, Laugh, Brain,
  Wallet, ShieldAlert, GraduationCap, UserX, Trophy,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { Badge, DotBadge } from "@/components/ui/badge";
import { EmptyState, Progress } from "@/components/ui/misc";
import { Select } from "@/components/ui/form";
import { BarrasColoridas, BarrasVerticais, Rosca } from "@/components/charts/charts";
import { useDrill, DrillModal } from "@/components/ui/drilldown";
import { HumorIndicador, PerfilComportamentalBadge } from "@/components/ui/indicadores";
import { useColecao } from "@/lib/store";
import { useCicloAtivo } from "@/lib/ciclo";
import { useDominio, contaHeadcount, noQuadro } from "@/lib/dominio";
import { useSessao } from "@/lib/session";
import { colaboradoresVisiveis } from "@/lib/rbac";
import { formatBRL, formatPercent, formatDate, parseData, MESES_PT, diasDeCalendario } from "@/lib/format";
import { somaPorTipo, serieMensal, corDoTipo, totalDe } from "@/lib/folha";
import { feriasEmCurso } from "@/lib/ferias";
import { ARQUETIPOS, COR_POSICAO_FAIXA, COR_RISCO, JANELA_ALERTA_DIAS, COR_HUMOR, COR_PERFIL_COMPORTAMENTAL, HUMORES, PERFIS_COMPORTAMENTAIS } from "@/lib/constants";
import { HOJE } from "@/data/_gen";

// Conta ANCORADA no início do dia (diasDeCalendario). A conta crua de
// milissegundos comparava a meia-noite do alvo com a HORA ATUAL: o mesmo
// documento dizia "vence hoje" de manhã e "vencido há 1 dia" depois das 12h.
const dias = (d?: string | null) => diasDeCalendario(d, HOJE);
const mesesAtras = (d?: string | null) => { const dt = parseData(d); return dt ? (HOJE.getTime() - dt.getTime()) / (86400000 * 30.44) : Infinity; };

export default function Painel() {
  const hojeFerias=useHoje();
  const navegar = useNavigate();
  const sessao = useSessao();
  const d = useDominio();
  const drill = useDrill();
  const cicloNome = useCicloAtivo();
  const { items: movimentos } = useColecao("movimentacoes");
  const { items: documentos } = useColecao("documentos");
  const { items: ferias } = useColecao("ferias");
  const { items: avaliacoes } = useColecao("avaliacoes");
  const { items: ciclos } = useColecao("ciclos");
  const { items: advertencias } = useColecao("advertencias");
  const { items: treinamentos } = useColecao("treinamentos");
  const { items: pagamentos } = useColecao("pagamentos");
  const { items: certificacoesNr } = useColecao("certificacoesNr");

  // ---------- Filtro por mês e ano (v3) ----------
  // mes === 0 => "Ano inteiro". Padrão = mês/ano de HOJE.
  const [filtroMes, setFiltroMes] = useState<number>(HOJE.getMonth() + 1);
  const [filtroAno, setFiltroAno] = useState<number>(HOJE.getFullYear());
  // Inativos só aparecem quando explicitamente marcado (padrão DESLIGADO).
  const [incluirInativos, setIncluirInativos] = useState<boolean>(false);
  const [lembreteNr, setLembreteNr] = useState(true); // lembrete automático de NR

  // Foco do card "Alertas e pendências": os indicadores de documentos, NRs e
  // avaliações filtram essa lista em vez de abrir modal — é a mesma informação,
  // só que completa (sem o corte de 4/6/3 itens) e com data de vencimento.
  const [foco, setFoco] = useState<"docs" | "nrs" | "avaliacoes" | null>(null);
  const refAlertas = useRef<HTMLDivElement>(null);
  const alternarFoco = (alvo: "docs" | "nrs" | "avaliacoes") => {
    const proximo = foco === alvo ? null : alvo;
    setFoco(proximo);
    // O card de alertas fica bem abaixo dos indicadores: sem rolar até ele o
    // clique pareceria não ter feito nada.
    if (proximo) refAlertas.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const escopoBruto = useMemo(
    () => colaboradoresVisiveis(sessao, d.colaboradores),
    [sessao, d.colaboradores],
  );

  const hojeFolha = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const semCopias = useMemo(() => semCopiasDeBaixas(pagamentos, hojeFolha), [pagamentos, hojeFolha]);
  const { incompletas, leitura, diaria, esperada, semSituacao, sessaoFinanceira } =
    useFolhaAutomatica(sessao?.perfil === "ADMIN_RH" ? sessao : null, hojeFolha, escopoBruto, semCopias);
  const lendo = leitura.estado === "inicial" || leitura.estado === "lendo";

  if (sessao?.perfil === "COLABORADOR") {
    return <PainelPessoal />;
  }

  // Anos disponíveis para o seletor (admissões/desligamentos do escopo + ano corrente).
  const anosSet = new Set<number>([HOJE.getFullYear()]);
  escopoBruto.forEach((c) => {
    const adm = parseData(c.dataAdmissao);
    if (adm) anosSet.add(adm.getFullYear());
    const des = parseData(c.dataDesligamento);
    if (des) anosSet.add(des.getFullYear());
  });
  const anosDisponiveis = [...anosSet].filter((a) => !isNaN(a)).sort((a, b) => b - a);

  // Período selecionado: testa se uma data cai no mês/ano do filtro (ou no ano inteiro).
  // parseData trata "YYYY-MM-DD" como data local (evita admissão dia 1 cair no mês anterior).
  const noPeriodo = (iso?: string | null) => {
    const dt = parseData(iso);
    if (!dt) return false;
    if (dt.getFullYear() !== filtroAno) return false;
    return filtroMes === 0 ? true : dt.getMonth() + 1 === filtroMes;
  };
  const rotuloPeriodo = filtroMes === 0 ? `Ano inteiro · ${filtroAno}` : `${MESES_PT[filtroMes - 1]}/${filtroAno}`;

  // Escopo visível: por padrão NENHUM inativo aparece. Só inclui quando o toggle está ligado.
  const escopo = incluirInativos ? escopoBruto : escopoBruto.filter(noQuadro);
  const inativos = escopoBruto.filter((c) => c.statusId === "inativo");

  const ids = new Set(escopo.map((c) => c.id));
  // Para o histórico mês a mês, inclui TODOS (até ex-colaboradores), senão os
  // pagamentos passados de quem saiu somem e os meses antigos ficam subestimados.
  const idsBruto = new Set(escopoBruto.filter(c => !ehSocio(c)).map(c => c.id));
  const ativos = escopo.filter((c) => contaHeadcount(c, d.statusById));

  // ---------- Métricas de PERÍODO (respeitam o filtro de mês/ano) ----------
  // Admissões/desligamentos saem do escopo BRUTO: quem foi desligado é inativo e,
  // do contrário, ficaria de fora (só inativos têm dataDesligamento) — zerando o turnover.
  const admitidosPeriodo = escopoBruto.filter((c) => noPeriodo(c.dataAdmissao));
  const desligadosPeriodo = escopoBruto.filter((c) => noPeriodo(c.dataDesligamento));
  const admissoesPeriodo = admitidosPeriodo.length;
  const desligamentosPeriodo = desligadosPeriodo.length;

  const desligados12m = escopoBruto.filter((c) => c.dataDesligamento && mesesAtras(c.dataDesligamento) >= 0 && mesesAtras(c.dataDesligamento) <= 12);
  const desligamentos12m = desligados12m.length;
  const admissoes12m = escopoBruto.filter((c) => c.dataAdmissao && mesesAtras(c.dataAdmissao) >= 0 && mesesAtras(c.dataAdmissao) <= 12).length;
  // Turnover = desligados / headcount médio (início reconstruído = fim + desligados − admitidos).
  const headcountInicio = Math.max(0, ativos.length + desligamentos12m - admissoes12m);
  const headcountMedio = (ativos.length + headcountInicio) / 2;
  const turnover = headcountMedio > 0 ? desligamentos12m / headcountMedio : 0;

  const docsAlerta = documentos.filter((doc) => ids.has(doc.colaboradorId) && doc.dataVencimento && dias(doc.dataVencimento) <= JANELA_ALERTA_DIAS);
  const docsVencidos = docsAlerta.filter((doc) => dias(doc.dataVencimento) < 0);
  const equipeAtual = escopoBruto.filter((c) => !c.ehDirecao && noQuadro(c));
  const idsDaEquipe = new Set(equipeAtual.map((c) => c.id));
  const { vigentes: nrsRecentes } = separarVigentes(certificacoesNr.filter((c) => idsDaEquipe.has(c.colaboradorId)));
  const nrSituacao = (data?: string | null) => situacaoValidade(data, hojeFerias, JANELA_ALERTA_DIAS);
  const nrsAlerta = nrsRecentes.filter((c) => ["Vencido", "A vencer"].includes(nrSituacao(c.dataValidade)));
  const nrsVencidas = nrsAlerta.filter((c) => nrSituacao(c.dataValidade) === "Vencido");
  const nrsSemValidade = nrsRecentes.filter((c) => nrSituacao(c.dataValidade) === "Sem validade informada");
  const semRegistroNr = equipeAtual.length > 0 && nrsRecentes.length === 0;

  const emAte30Dias = (data?: string | Date | null) => {
    const faltam = diasDeCalendario(data, hojeFerias);
    return faltam >= 0 && faltam <= 30;
  };
  const experienciaProxima = quemEstaEmExperiencia(equipeAtual, hojeFerias).filter(({ c, sit }) => {
    const ate45 = 45 - sit.diasDeCasa;
    return emAte30Dias(sit.fim) || (!c.experienciaProrrogadaEm && ate45 >= 0 && ate45 <= 30);
  }).length;
  // Uma pessoa com data de saída já fica fora de noQuadro, mesmo se estiver
  // em aviso. A previsão de saída precisa olhar o escopo autorizado inteiro.
  const avisos = quemEstaEmAviso(escopoBruto, movimentos, hojeFerias);
  const saidasEmAviso = avisos.filter(a => emAte30Dias(a.fim)).length;
  const avisosSemData = avisos.filter(a => !a.fim).length;
  const avisosVencidos = avisos.filter(a => a.dias !== null && a.dias < 0).length;
  const desligamentosPendentes = escopoBruto.filter((c) => (c.statusId === "aviso" || c.statusId === "experiencia")
    && diasDeCalendario(c.dataDesligamento, hojeFerias) < 0).length;
  const examesProximos = new Set(documentos
    .filter((doc) => idsDaEquipe.has(doc.colaboradorId) && CATEGORIAS_EXAME.some((categoria) => categoria === doc.categoria) && emAte30Dias(doc.dataVencimento))
    .map((doc) => doc.colaboradorId)).size;
  const semExame = semExameOcupacional(equipeAtual, documentos).length;
  const periodosFeriasPendentes = periodosFerias(ferias.filter((f) => idsDaEquipe.has(f.colaboradorId)), hojeFerias)
    .filter((p) => p.aConceder > 0);
  const feriasNoLimite = new Set(periodosFeriasPendentes.filter((p) => emAte30Dias(p.limite))
    .map((p) => p.registros[0].colaboradorId)).size;
  const feriasComPrazoEncerrado = new Set(periodosFeriasPendentes.filter((p) => diasDeCalendario(p.limite, hojeFerias) < 0)
    .map((p) => p.registros[0].colaboradorId)).size;

  // Quem está de férias HOJE sai das datas do período (lib/ferias), não do texto
  // "Em andamento" — ninguém volta na tela para avançar esse texto, então ele
  // contava quem já retornou e ignorava quem está fora agora.
  const feriasAtivas = ferias.filter((f) => ids.has(f.colaboradorId) && feriasEmCurso(f,hojeFerias));
  const proximosRetornos = ferias
    .filter((f) => ids.has(f.colaboradorId) && feriasEmCurso(f) && f.dataRetorno && dias(f.dataRetorno) >= 0)
    .sort((a, b) => dias(a.dataRetorno) - dias(b.dataRetorno));

  // Sem filtrar o ciclo, a capa dizia "0 pendente · tudo em dia" no dia seguinte
  // à abertura de um ciclo novo, porque todo mundo tinha avaliação do ciclo
  // ANTERIOR — enquanto a tela de Desempenho listava as 40 pessoas pendentes.
  // Mesma régua da outra tela: vale a avaliação do ciclo vigente.
  const cicloVigente = escolherCiclo(ciclos);
  const cicloAvaliados = new Set(
    avaliacoes
      .filter((a) => a.tipo === "GESTOR" && (!cicloVigente || a.cicloId === cicloVigente.id))
      .map((a) => a.colaboradorId),
  );
  const avaliacoesPendentes = ativos.filter((c) => !cicloAvaliados.has(c.id));
  const elegiveis = avaliacoes.filter((a) => a.elegivelPromocao && ids.has(a.colaboradorId));

  // Itens exibidos em "Alertas e pendências". Sem foco, uma amostra de cada tipo;
  // com foco, a lista inteira do tipo escolhido (é para isso que se filtra).
  const nrsVisiveis = foco === "nrs" ? nrsAlerta : foco ? [] : nrsAlerta.slice(0, 4);
  const docsVisiveis = foco === "docs" ? docsAlerta : foco ? [] : docsAlerta.slice(0, 6);
  const avaliacoesVisiveis = foco === "avaliacoes" ? avaliacoesPendentes : foco ? [] : avaliacoesPendentes.slice(0, 3);
  const semAlertas = nrsVisiveis.length === 0 && docsVisiveis.length === 0 && avaliacoesVisiveis.length === 0;

  const risco = { Alto: 0, Médio: 0, Baixo: 0 } as Record<string, number>;
  ativos.forEach((c) => (risco[riscoInformado(c.riscoSaida)] = (risco[riscoInformado(c.riscoSaida)] ?? 0) + 1));

  // Advertências no escopo — colaboradores que possuem ao menos uma advertência
  const advertenciasEscopo = advertencias.filter((a) => ids.has(a.colaboradorId));
  const idsComAdvertencia = new Set(advertenciasEscopo.map((a) => a.colaboradorId));
  const colabsComAdvertencia = escopo.filter((c) => idsComAdvertencia.has(c.id));

  // ---------- Folha de pagamento real (extrato de Contas a Pagar) ----------
  // Competência = mês de referência do filtro. "Ano inteiro" soma o ano todo.
  // Regra: pagto até o dia 15 fecha o mês anterior; do dia 16 conta no mês corrente.
  const compFiltro = filtroMes === 0 ? null : `${filtroAno}-${String(filtroMes).padStart(2, "0")}`;
  // FGTS e INSS existem como pagamento POR PESSOA (o importador só manda a guia
  // para "coletivas" quando ela vem sem CPF, e a importação de planilha grava
  // "FGTS Fulano" com colaboradorId). Somar isso em "Folha paga" e em "Total
  // recebido por pessoa" transforma encargo da EMPRESA em dinheiro que a pessoa
  // teria recebido — e ela nunca viu esse dinheiro. A ficha, a tela de Custos e
  // a lente de custo em Colaboradores já descontavam; só a capa não descontava,
  // então a mesma competência mostrava um número aqui e outro na ficha.
  // UMA base para o card e para a barra mês a mês: pagamento passado não
  // depende do status de hoje (quem saiu em junho recebeu em março), e FGTS/INSS
  // ficam fora dos dois — antes o card e a barra da MESMA competência diziam
  // números diferentes (auditoria de 07/09/2026).
  const pagsFolha = semCopias.filter(p => idsBruto.has(p.colaboradorId) && recebidoNaFolha(p));
  const pagsEscopo = pagsFolha;
  const pagsPeriodo = compFiltro
    ? pagsEscopo.filter((p) => p.competencia === compFiltro)
    : pagsEscopo.filter((p) => p.competencia.startsWith(`${filtroAno}-`));
  const folhaTotal = totalDe(pagsPeriodo);
  const competenciaImportada = pagsFolha.reduce((ultima, p) =>
    /^\d{4}-(0[1-9]|1[0-2])$/.test(p.competencia) && p.competencia > ultima ? p.competencia : ultima, "");
  const importadosNaUltima = pagsFolha.filter(p => p.competencia === competenciaImportada);
  const rodada = diaria?.find(m => m.competencia === competenciaImportada);
  const cobertura = coberturaFolha(competenciaImportada, escopoBruto, semCopias, rodada);

  // Competência anterior (para a tendência) — apenas no modo "mês".
  const compAnterior = (() => {
    if (filtroMes === 0) return null;
    let m = filtroMes - 1, y = filtroAno;
    if (m === 0) { m = 12; y -= 1; }
    return `${y}-${String(m).padStart(2, "0")}`;
  })();
  const folhaMesAnterior = compAnterior ? totalDe(pagsEscopo.filter((p) => p.competencia === compAnterior)) : 0;
  const folhaVariacao = folhaTotal - folhaMesAnterior;
  const folhaVariacaoPct = folhaMesAnterior !== 0 ? folhaVariacao / folhaMesAnterior : 0;
  const folhaSubiu = folhaVariacao >= 0;
  const temAnterior = folhaMesAnterior > 0;
  // Ciclo "em andamento": competência sem uma das pontas (adiantamento OU saldo de salário).
  const tiposNoPeriodo = new Set(pagsPeriodo.map((p) => p.tipo));
  const cicloIncompleto = compFiltro
    ? incompletas.has(compFiltro) || !tiposNoPeriodo.has("Salário") || !tiposNoPeriodo.has("Adiantamento")
    : [...incompletas].some(m => m.startsWith(filtroAno + "-"));
  // Mês anterior parcial (só uma ponta do ciclo) distorce a variação % — então
  // só mostramos a tendência quando ambas as competências estão fechadas.
  const tiposAnterior = new Set(pagsEscopo.filter((p) => p.competencia === compAnterior).map((p) => p.tipo));
  const anteriorIncompleto = (!!compAnterior && incompletas.has(compAnterior)) || !tiposAnterior.has("Salário") || !tiposAnterior.has("Adiantamento");

  // Composição da folha por TIPO (salário, adiantamento, horas extras, benefícios…).
  const folhaPorTipo = somaPorTipo(pagsPeriodo);
  const folhaTipoBarras = folhaPorTipo.map((t) => ({ nome: t.tipo, valor: t.valor, cor: corDoTipo(t.tipo) }));

  // Folha por setor (área) a partir dos pagamentos reais.
  const areaDeColab = new Map(escopoBruto.map((c) => [c.id, c.areaId]));
  const nomeDeColab = new Map(escopoBruto.map((c) => [c.id, c.nome]));
  const folhaAreaMap = new Map<string, number>();
  const pessoasAreaMap = new Map<string, Set<string>>();
  for (const p of pagsPeriodo) {
    const aid = areaDeColab.get(p.colaboradorId);
    if (!aid) continue;
    folhaAreaMap.set(aid, (folhaAreaMap.get(aid) ?? 0) + p.valor);
    if (!pessoasAreaMap.has(aid)) pessoasAreaMap.set(aid, new Set());
    pessoasAreaMap.get(aid)!.add(p.colaboradorId);
  }
  const folhaPorArea = d.areas
    .filter((a) => a.id !== "direcao")
    .map((a) => ({ id: a.id, nome: a.nome.split(" ")[0], nomeCompleto: a.nome, folha: folhaAreaMap.get(a.id) ?? 0, pessoas: pessoasAreaMap.get(a.id)?.size ?? 0 }))
    .filter((x) => x.folha > 0)
    .sort((a, b) => b.folha - a.folha);
  const folhaBarras = folhaPorArea.map((x) => ({ nome: x.nome, valor: x.folha }));
  const totalPessoasFolha = new Set(pagsPeriodo.map((p) => p.colaboradorId)).size;
  // Usar exatamente as pessoas com pagamento que compõem a barra.
  const abrirFolhaArea = (id: string, nomeCompleto: string) => {
    const pagos = pessoasAreaMap.get(id) ?? new Set<string>();
    const gente = d.colaboradores.filter((c) => pagos.has(c.id));
    drill.abrir(`Folha · ${nomeCompleto}`, gente, "Quem teve pagamento nesta competência");
  };
  const abrirFolhaPorRotulo = (nome: string) => {
    const area = folhaPorArea.find((x) => x.nome === nome);
    if (area) abrirFolhaArea(area.id, area.nomeCompleto);
  };
  // Abrir o mesmo detalhamento por tipo de pagamento.
  const abrirFolhaTipo = (tipo: string) => {
    const doTipo = pagsPeriodo.filter((p) => p.tipo === tipo);
    const ids = new Set(doTipo.map((p) => p.colaboradorId));
    drill.abrir(
      `${tipo} · ${rotuloPeriodo}`,
      d.colaboradores.filter((c) => ids.has(c.id)),
      `${formatBRL(totalDe(doTipo))} · ${ids.size} colaborador(es)`,
    );
  };

  // Pagamentos por colaborador no período (tabela para feedback — link para a ficha).
  const porColabMap = new Map<string, number>();
  for (const p of pagsPeriodo) porColabMap.set(p.colaboradorId, (porColabMap.get(p.colaboradorId) ?? 0) + p.valor);
  const folhaPorColaborador = [...porColabMap.entries()]
    .map(([id, valor]) => ({ id, nome: nomeDeColab.get(id) ?? id, valor }))
    .sort((a, b) => b.valor - a.valor);

  // ---------- Folha comparativa mês a mês (valores reais) ----------
  const serieFolha = serieMensal(pagsFolha);
  const folhaComparativa = serieFolha.map(s => ({ nome: s.nome + (incompletas.has(s.competencia) ? "*" : ""), valor: s.valor }));
  // Clicar na barra de um mês leva o Painel inteiro para aquela competência —
  // o rótulo do gráfico ("Mar/2026") volta a virar ano+mês do filtro.
  const irParaCompetencia = (rotulo: string) => {
    const achou = serieFolha.find((x) => x.nome === rotulo.replace(/\*$/, ""));
    if (!achou) return;
    const [ano, mes] = achou.competencia.split("-").map(Number);
    if (ano && mes) { setFiltroAno(ano); setFiltroMes(mes); }
  };

  // ---------- Treinamento (v3) ----------
  // Considera apenas treinamentos de colaboradores ATIVOS (no escopo de headcount).
  const idsAtivos = new Set(ativos.map((c) => c.id));
  const treinosEscopo = treinamentos.filter((t) => idsAtivos.has(t.colaboradorId));
  const treinosAbertos = treinosEscopo.filter((t) => t.status !== "Concluído");
  const idsEmTreinamento = new Set(treinosAbertos.map((t) => t.colaboradorId));
  const emTreinamento = ativos.filter((c) => idsEmTreinamento.has(c.id));
  /* "O que precisa treinar" — só os PENDENTES, que é o que o subtítulo deste
     card promete e é a régua do card de mesmo nome na tela de Treinamento.
     Contando "tudo que não está concluído", os dois cards com o mesmo título
     mostravam números diferentes: aqui entrava também quem já começou.
     (`treinosAbertos` continua valendo para o indicador "Em treinamento", que
     é outra pergunta: quem tem treinamento em curso.) */
  const treinoPorTitulo = new Map<string, number>();
  treinosEscopo
    .filter((t) => t.status === "Pendente")
    .forEach((t) => treinoPorTitulo.set(t.titulo, (treinoPorTitulo.get(t.titulo) ?? 0) + 1));
  const topTreinos = [...treinoPorTitulo.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);

  const porArea = d.areas
    .filter((a) => a.id !== "direcao")
    .map((a) => ({ nome: a.nome.split(" ")[0], valor: ativos.filter((c) => c.areaId === a.id).length }))
    .filter((x) => x.valor > 0);
  const porNivel = d.niveis.map((n) => ({ nome: n.codigo, valor: ativos.filter((c) => c.nivelId === n.id).length }));
  const enquadCont: Record<string, number> = { Crítico: 0, Abaixo: 0, Dentro: 0, Acima: 0, "Sem dados": 0 };
  ativos.forEach((c) => {
    const e = d.enquadrarColab(c);
    enquadCont[e] = (enquadCont[e] ?? 0) + 1;
  });
  const enquadData = Object.entries(enquadCont).filter(([, v]) => v > 0).map(([nome, valor]) => ({ nome, valor, cor: COR_POSICAO_FAIXA[nome] }));

  // Clima / engajamento — distribuição de humor entre os ativos
  const humorCont: Record<string, number> = { Motivado: 0, Estável: 0, Desmotivado: 0, "Não informado": 0 };
  ativos.forEach((c) => {
    const h = c.humor && HUMORES.includes(c.humor as (typeof HUMORES)[number]) ? c.humor : "Não informado";
    humorCont[h] = (humorCont[h] ?? 0) + 1;
  });
  const humorData = Object.entries(humorCont)
    .filter(([, v]) => v > 0)
    .map(([nome, valor]) => ({ nome, valor, cor: COR_HUMOR[nome] ?? "#94a3b8" }));
  const humorInformado = ativos.length - humorCont["Não informado"];
  const pctMotivado = humorInformado ? Math.round(((humorCont.Motivado ?? 0) / humorInformado) * 100) : null;

  // Perfil comportamental — distribuição dos 4 temperamentos entre os ativos.
  // Exibimos o ARQUÉTIPO correspondente (ex.: "O Executor") no lugar do temperamento.
  const perfilCont: Record<string, number> = {};
  PERFIS_COMPORTAMENTAIS.forEach((p) => (perfilCont[p] = 0));
  ativos.forEach((c) => {
    const p = c.perfilComportamental && PERFIS_COMPORTAMENTAIS.includes(c.perfilComportamental as (typeof PERFIS_COMPORTAMENTAIS)[number]) ? c.perfilComportamental : "Não informado";
    perfilCont[p] = (perfilCont[p] ?? 0) + 1;
  });
  // Rótulo exibido = arquétipo (quando houver); guarda o mapa rótulo -> temperamento para o drill.
  const rotuloArquetipo = (temp: string) => ARQUETIPOS[temp]?.arquetipo ?? temp;
  const arquetipoParaTemp = new Map<string, string>();
  const perfilData = Object.entries(perfilCont)
    .filter(([, v]) => v > 0)
    .map(([temp, valor]) => {
      const nome = rotuloArquetipo(temp);
      arquetipoParaTemp.set(nome, temp);
      return { nome, valor, cor: COR_PERFIL_COMPORTAMENTAL[temp] ?? "#94a3b8" };
    });

  // Mapeia o rótulo clicado de volta para os colaboradores ativos correspondentes
  const colabsPorArea = (nome: string) => {
    const area = d.areas.find((a) => a.id !== "direcao" && a.nome.split(" ")[0] === nome);
    return area ? ativos.filter((c) => c.areaId === area.id) : [];
  };
  const colabsPorNivel = (codigo: string) => {
    const nivel = d.niveis.find((n) => n.codigo === codigo);
    return nivel ? ativos.filter((c) => c.nivelId === nivel.id) : [];
  };
  const colabsPorEnquadramento = (nome: string) => ativos.filter((c) => d.enquadrarColab(c) === nome);
  const colabsPorRisco = (rotulo: string) => {
    const chave = rotulo.replace("Risco ", "").replace(/^./, (s) => s.toUpperCase()); // "Risco alto" -> "Alto"
    return ativos.filter((c) => (riscoInformado(c.riscoSaida)) === chave);
  };
  const colabsPorHumor = (nome: string) =>
    ativos.filter((c) => (c.humor && HUMORES.includes(c.humor as (typeof HUMORES)[number]) ? c.humor : "Não informado") === nome);
  // O rótulo clicado é o arquétipo; converte de volta para o temperamento antes de filtrar.
  const colabsPorPerfil = (rotulo: string) => {
    const temp = arquetipoParaTemp.get(rotulo) ?? rotulo;
    return ativos.filter((c) => (c.perfilComportamental && PERFIS_COMPORTAMENTAIS.includes(c.perfilComportamental as (typeof PERFIS_COMPORTAMENTAIS)[number]) ? c.perfilComportamental : "Não informado") === temp);
  };

  return (
    <div>
      {/* O filtro de período mora no cabeçalho (25/09/2026). Antes era um cartão
          inteiro, com rótulo "PERÍODO" em caixa alta, só para dois selects e uma
          caixinha: ~80px de altura para quase nada. Os selects se explicam
          sozinhos ("Setembro", "2026") e têm aria-label. */}
      <PageHeader
        title={`Painel de RH`}
        description={sessao?.perfil === "GESTOR" ? "Visão da sua equipe (hierarquia recursiva)." : "Visão geral do quadro de colaboradores da Impresilk."}
      >
        <Select value={filtroMes} onChange={(e) => setFiltroMes(Number(e.target.value))} className="w-36" aria-label="Mês">
          <option value={0}>Ano inteiro</option>
          {MESES_PT.map((nome, i) => (
            <option key={i} value={i + 1}>{nome}</option>
          ))}
        </Select>
        <Select value={filtroAno} onChange={(e) => setFiltroAno(Number(e.target.value))} className="w-24" aria-label="Ano">
          {anosDisponiveis.map((ano) => (
            <option key={ano} value={ano}>{ano}</option>
          ))}
        </Select>
        <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={incluirInativos}
            onChange={(e) => setIncluirInativos(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
          />
          Incluir inativos
          {inativos.length > 0 && <span className="text-xs text-slate-400">({inativos.length})</span>}
        </label>
      </PageHeader>

      {sessao?.perfil === "ADMIN_RH" && (
        <Link to="/custos?aba=global" className="mb-4 block rounded-2xl hover:shadow-sm">
          {sessaoFinanceira && leitura.estado === "pronta" && (
            <CaixaEmpresa key={sessaoFinanceira} compacto sessao={sessaoFinanceira} hoje={hojeFolha}
              esperada={esperada} mes={competenciaImportada} pagamentos={pagsFolha} />
          )}
          {lendo || leitura.semCopia || !competenciaImportada ? (
            <p role="status" className="rounded-xl border bg-white p-3 text-sm">
              {lendo ? "Sincronizando dados do RH..." : leitura.estado === "erro"
                ? "A folha está indisponível. O RH tentará novamente." : "Ainda não há baixas confirmadas na folha."}
            </p>
          ) : (
            <ResumoAutomatico mes={competenciaImportada} cobertura={cobertura} pago={totalDe(importadosNaUltima)}
              rodada={rodada} esperada={esperada} inicial={!diaria} falha={semSituacao || leitura.estado === "erro"}
              parcial={incompletas.has(competenciaImportada) || cobertura.parcial} antesDaJanela={false} />
          )}
        </Link>
      )}

      <Card className="mb-4">
        <CardHeader title="Próximos 30 dias" icon={<CalendarClock className="h-[18px] w-[18px]" />} />
        <CardBody className="flex flex-wrap gap-2">
          <Link className="rh-pendencia" to="/integracao?aba=teste"><strong>{experienciaProxima}</strong> experiência (45 ou 90 dias)</Link>
          <Link className="rh-pendencia" to="/colaboradores"><strong>{saidasEmAviso}</strong> saída(s) em aviso prévio</Link>
          <Link className="rh-pendencia" to="/sst?aba=exames"><strong>{examesProximos}</strong> pessoa(s) com exame vencendo</Link>
          <Link className="rh-pendencia" to="/ferias"><strong>{feriasNoLimite}</strong> pessoa(s) no limite de férias</Link>
        </CardBody>
      </Card>

      {lembreteNr && (semRegistroNr || nrsAlerta.length > 0) && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-amber-800">
              {semRegistroNr
                ? "Nenhuma certificação de NR registrada para o quadro."
                : nrsVencidas.length > 0
                ? `Atenção: ${nrsVencidas.length} certificação(ões) de NR vencida(s) na equipe.`
                : `${nrsAlerta.length} certificação(ões) de NR a vencer em breve.`}
            </p>
            <p className="mt-0.5 text-xs text-amber-700">
              Confira os registros e as validades.{" "}
              <Link to="/sst?aba=certificacoes" className="font-medium underline hover:text-amber-900">Abrir Saúde e Segurança</Link>
            </p>
          </div>
          <button onClick={() => setLembreteNr(false)} className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-amber-600 hover:bg-amber-100" aria-label="Dispensar lembrete">Dispensar</button>
        </div>
      )}


      {/* PENDÊNCIAS NUMA FAIXA (25/09/2026). Era um bloco de ~200px: título, a
          frase com os três números, três botões que levavam às mesmas telas e
          uma nota. Agora cada número É o link para onde ele se resolve. A nota
          fica -- "ausência de registro não comprova regularidade" é o que
          impede ler um zero como "está tudo em dia". Links com 40px de altura,
          a régua de toque da casa. */}
      <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-xl border border-amber-200 bg-amber-50/50 px-3 py-2">
        <span className="mr-1 text-sm font-semibold text-amber-900">Pendências</span>
        <Link className="rh-pendencia" to="/desempenho"><strong>{avaliacoesPendentes.length}</strong> sem avaliação</Link>
        <Link className="rh-pendencia" to="/sst"><strong>{docsAlerta.length}</strong> documento(s) com prazo</Link>
        <Link className="rh-pendencia" to="/sst?aba=exames"><strong>{semExame}</strong> sem exame ocupacional</Link>
        {feriasComPrazoEncerrado > 0 && <Link className="rh-pendencia" to="/ferias"><strong>{feriasComPrazoEncerrado}</strong> com prazo de férias encerrado a conferir</Link>}
        {avisosSemData > 0 && <Link className="rh-pendencia" to="/colaboradores?status=aviso"><strong>{avisosSemData}</strong> aviso(s) com data a confirmar</Link>}
        {avisosVencidos > 0 && <Link className="rh-pendencia" to="/colaboradores?status=aviso"><strong>{avisosVencidos}</strong> aviso(s) com prazo vencido</Link>}
        {desligamentosPendentes > 0 && <Link className="rh-pendencia" to="/integracao?aba=desligamento"><strong>{desligamentosPendentes}</strong> desligamento(s) a conferir</Link>}
        <Link className="rh-pendencia" to="/sst?aba=certificacoes">
          {semRegistroNr ? "NRs sem registro" : <><strong>{nrsAlerta.length}</strong> NR(s) com prazo</>}
        </Link>
        <span className="basis-full text-[11px] text-slate-500 sm:ml-auto sm:basis-auto">Quadro atual. Ausência de registro não comprova regularidade.</span>
      </div>
      {sessao?.perfil === "ADMIN_RH" && !lendo && !leitura.semCopia && (
        <details className="group mb-4 rounded-xl border border-slate-200 bg-white px-4 open:pb-3">
          <summary className="cursor-pointer py-3 text-sm font-semibold text-slate-800 group-open:mb-1">Pagamentos da equipe · {rotuloPeriodo}</summary>
          {pagsPeriodo.length === 0 ? (
            <p className="text-sm text-slate-500"><span className="font-medium text-slate-600">Sem baixa confirmada neste período.</span> Os valores aparecerão automaticamente.</p>
          ) : (
          <>
          <div className="grid items-start gap-4 lg:grid-cols-3">
            <StatCard
              label={`Folha paga · ${rotuloPeriodo}`}
              value={formatBRL(folhaTotal)}
              icon={<Wallet className="h-5 w-5" />}
              accent="gold"
              hint={`${totalPessoasFolha} colaborador(es)${cicloIncompleto ? " · valor parcial" : ""}`}
              trend={temAnterior && !anteriorIncompleto && !cicloIncompleto ? { value: `${folhaSubiu ? "+" : "−"}${formatBRL(Math.abs(folhaVariacao))} (${formatPercent(Math.abs(folhaVariacaoPct))}) vs. mês anterior`, positivo: folhaSubiu } : undefined}
              title="Ver quem recebeu nesta competência"
              onClick={() => drill.abrir(
                `Folha paga · ${rotuloPeriodo}`,
                escopo.filter((c) => porColabMap.has(c.id)),
                `${totalPessoasFolha} colaborador(es) · ${formatBRL(folhaTotal)}`,
              )}
            />
            <Card className="lg:col-span-2">
              <CardHeader title="Composição da folha" subtitle="Tudo que foi pago: salário, adiantamento, extras e benefícios" icon={<Wallet className="h-[18px] w-[18px]" />} />
              <CardBody>
                <div className="grid gap-4 lg:grid-cols-2">
                  <BarrasColoridas data={folhaTipoBarras} altura={240} onItemClick={abrirFolhaTipo} />
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="border-b border-slate-100">
                        <tr><th className="th">Tipo</th><th className="th text-right">Valor</th><th className="th text-right">%</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {folhaPorTipo.map((t) => (
                          <tr key={t.tipo} className="cursor-pointer hover:bg-slate-50/60" onClick={() => abrirFolhaTipo(t.tipo)} title={`Ver quem recebeu ${t.tipo}`}>
                            <td className="td font-medium text-slate-700"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: corDoTipo(t.tipo) }} />{t.tipo}</td>
                            <td className="td text-right text-slate-700">{formatBRL(t.valor)}</td>
                            <td className="td text-right text-slate-500">{formatPercent(folhaTotal ? t.valor / folhaTotal : 0)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="border-t border-slate-200">
                        <tr><td className="td font-semibold text-brand-ink">Total</td><td className="td text-right font-semibold text-brand-ink">{formatBRL(folhaTotal)}</td><td className="td text-right font-semibold text-brand-ink">100%</td></tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </CardBody>
            </Card>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Folha por setor" subtitle="Composição da folha por setor" icon={<Wallet className="h-[18px] w-[18px]" />} />
              <CardBody>
                {folhaPorArea.length === 0 ? <EmptyState title="Sem dados de folha" /> : (
                  <>
                    <BarrasVerticais data={folhaBarras} moeda cor="#c2a14d" altura={200} onItemClick={abrirFolhaPorRotulo} />
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="border-b border-slate-100"><tr><th className="th">Setor</th><th className="th text-right">Pessoas</th><th className="th text-right">Folha</th><th className="th text-right">%</th></tr></thead>
                        <tbody className="divide-y divide-slate-100">
                          {folhaPorArea.map((x) => (
                            <tr key={x.id} className="cursor-pointer hover:bg-slate-50/60" onClick={() => abrirFolhaArea(x.id, x.nomeCompleto)}>
                              <td className="td font-medium text-slate-700">{x.nomeCompleto}</td>
                              <td className="td text-right text-slate-500">{x.pessoas}</td>
                              <td className="td text-right text-slate-700">{formatBRL(x.folha)}</td>
                              <td className="td text-right text-slate-500">{formatPercent(folhaTotal ? x.folha / folhaTotal : 0)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Pagamentos registrados por mês" subtitle="* indica valor parcial. A cobertura pode mudar com as próximas baixas." icon={<Wallet className="h-[18px] w-[18px]" />} />
              <CardBody>
                {/* O único gráfico do Painel sem clique — e o mesmo gráfico
                    abre em Relatórios. Clicar na barra joga o painel inteiro
                    para aquela competência. */}
                <BarrasVerticais data={folhaComparativa} moeda cor="#16334f" altura={240} onItemClick={irParaCompetencia} />
              </CardBody>
            </Card>
          </div>

          <div className="mt-4">
            <Card>
              <CardHeader title={`Pagamentos por colaborador · ${rotuloPeriodo}`} subtitle="Total recebido por pessoa (salário + extras + benefícios). Abra a ficha para o detalhe e dar feedback." icon={<Users className="h-[18px] w-[18px]" />} />
              <CardBody>
                <div className="max-h-[420px] overflow-y-auto rounded-lg border border-slate-100">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 border-b border-slate-100 bg-white"><tr><th className="th">Colaborador</th><th className="th text-right">Total recebido</th><th className="th text-right">% da folha</th><th className="th" /></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {folhaPorColaborador.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/60">
                          <td className="td font-medium text-slate-700">{c.nome}</td>
                          <td className="td text-right text-slate-700">{formatBRL(c.valor)}</td>
                          <td className="td text-right text-slate-500">{formatPercent(folhaTotal ? c.valor / folhaTotal : 0)}</td>
                          <td className="td text-right"><Link to={`/colaboradores/${c.id}`} className="text-brand hover:underline">Ver ficha</Link></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardBody>
            </Card>
          </div>
          </>
          )}
        </details>
      )}

      <section aria-label="Pessoas"><h2 className="mb-2 text-sm font-semibold">Pessoas</h2><div className="rh-stats">
        <StatCard
          label="Pessoas na empresa" value={equipeAtual.length} icon={<Users className="h-5 w-5" />} accent="brand" hint={`${ativos.length} com status considerado ativo`}
          title="Ver quem está no quadro"
          onClick={() => drill.abrir("Pessoas na empresa", equipeAtual, "Quadro atual, incluindo afastados e pessoas em aviso prévio")}
        />
        <StatCard
          label="Admissões no período" value={admissoesPeriodo} icon={<TrendingUp className="h-5 w-5" />} accent="green" hint={rotuloPeriodo}
          title="Ver quem foi admitido no período"
          onClick={() => drill.abrir(`Admissões · ${rotuloPeriodo}`, admitidosPeriodo, `Admitidos em ${rotuloPeriodo}`)}
        />
        <StatCard
          label="Desligamentos no período" value={desligamentosPeriodo} icon={<TrendingDown className="h-5 w-5" />} accent="red" hint={rotuloPeriodo}
          title="Ver quem foi desligado no período"
          onClick={() => drill.abrir(`Desligamentos · ${rotuloPeriodo}`, desligadosPeriodo, `Desligados em ${rotuloPeriodo}`)}
        />
        <StatCard
          label="Turnover 12m" value={`${(turnover * 100).toFixed(1)}%`} icon={<TrendingDown className="h-5 w-5" />} accent="amber" hint="Índice móvel · 12 meses"
          title="Ver os desligamentos que formam o índice"
          onClick={() => drill.abrir("Turnover 12m", desligados12m, "Desligamentos que compõem o índice")}
        />
        <StatCard
          label="Em treinamento" value={emTreinamento.length} hint={`${treinosAbertos.length} treinamento(s) em aberto`} icon={<GraduationCap className="h-5 w-5" />} accent="blue"
          title="Ver quem está em capacitação"
          onClick={() => drill.abrir("Em treinamento", emTreinamento, "Colaboradores com treinamento em aberto")}
        />
</div></section><section aria-label="Pendências" className="mt-3"><h2 className="mb-2 text-sm font-semibold">Pendências e desenvolvimento</h2><div className="rh-stats">
        <StatCard
          label="Documentos a vencer" value={docsAlerta.length} hint={`${docsVencidos.length} vencido(s)`} icon={<FileWarning className="h-5 w-5" />} accent={docsVencidos.length ? "red" : "amber"}
          title="Filtrar alertas por documentos (clique de novo para limpar)"
          ativo={foco === "docs"}
          onClick={() => alternarFoco("docs")}
        />
        <StatCard
          label={semRegistroNr ? "Certificações de NR" : "NRs com prazo"}
          value={semRegistroNr ? "Sem registro" : nrsAlerta.length}
          hint={semRegistroNr ? "Confira os registros em SST" : [nrsVencidas.length + " vencida(s)", nrsSemValidade.length + " com validade não informada"].join(" · ")}
          icon={<Award className="h-5 w-5" />}
          accent={nrsVencidas.length ? "red" : semRegistroNr || nrsAlerta.length || nrsSemValidade.length ? "amber" : "brand"}
          title={semRegistroNr ? "Abrir certificações de NR" : "Filtrar alertas por NRs (clique de novo para limpar)"}
          ativo={foco === "nrs"}
          onClick={() => semRegistroNr ? navegar("/sst?aba=certificacoes") : alternarFoco("nrs")}
        />
        <StatCard
          label="Avaliações pendentes" value={avaliacoesPendentes.length} icon={<ClipboardCheck className="h-5 w-5" />} accent="blue"
          title="Filtrar alertas por avaliações (clique de novo para limpar)"
          ativo={foco === "avaliacoes"}
          onClick={() => alternarFoco("avaliacoes")}
        />
        <StatCard
          label="De férias agora" value={new Set(feriasAtivas.map(f=>f.colaboradorId)).size} icon={<Palmtree className="h-5 w-5" />} accent="green"
          title="Ver quem está de férias"
          onClick={() => drill.abrir("De férias agora", escopo.filter((c) => feriasAtivas.some((f) => f.colaboradorId === c.id)), "Colaboradores em período de férias")}
        />
        <StatCard
          label="Advertências" value={advertenciasEscopo.length} hint={`${colabsComAdvertencia.length} colaborador(es)`} icon={<ShieldAlert className="h-5 w-5" />} accent="amber"
          title="Ver quem tem advertência registrada"
          onClick={() => drill.abrir("Com advertência", colabsComAdvertencia, `${advertenciasEscopo.length} advertência(s) registrada(s)`)}
        />
        <StatCard
          label="Risco de saída alto" value={risco.Alto ?? 0} icon={<AlertTriangle className="h-5 w-5" />} accent="red"
          title="Ver quem está com risco alto"
          onClick={() => drill.abrir("Risco de saída alto", colabsPorRisco("Risco alto"), "Atenção à retenção de talentos")}
        />
        {incluirInativos && (
          <StatCard
            label="Inativos" value={inativos.length} hint="Exibidos por inclusão manual" icon={<UserX className="h-5 w-5" />} accent="amber"
            title="Ver os colaboradores inativos"
            onClick={() => drill.abrir("Inativos", inativos, "Colaboradores inativos (fora das contagens por padrão)")}
          />
        )}
      </div></section>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3" ref={refAlertas}>
        <Card className="lg:col-span-2">
          <CardHeader title="O que exige atenção" subtitle="Conformidade de documentos, NRs e avaliações" icon={<AlertTriangle className="h-[18px] w-[18px]" />} />
          <CardBody className="space-y-2">
            {semAlertas ? (
              <EmptyState title="Sem alertas neste filtro" description="Confira os cadastros e documentos: ausência de registros não confirma regularidade." icon={<ClipboardCheck className="h-8 w-8" />} />
            ) : (
              <>
                {nrsVisiveis.map((c) => {
                  const dd = dias(c.dataValidade!);
                  const vencido = dd < 0;
                  return (
                    /* O aviso agora leva à renovação — antes era beco sem
                       saída: lia-se "NR-35 vencida há 12d" e era preciso ir na
                       mão até SST e caçar o nome na lista. */
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => navegar("/sst", { state: { renovarNr: c.id } })}
                      title="Abrir em SST para renovar esta NR"
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-left transition hover:border-brand-200 hover:bg-brand-50/40"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-slate-700">{c.nr} · {d.nomeColab(c.colaboradorId)}</span>
                        <span className="block text-xs text-slate-400">Treinamento de NR · clique para renovar</span>
                      </span>
                      <Badge variant={vencido ? "danger" : "warning"}>
                        {vencido ? `Vencida há ${Math.abs(dd)}d` : `Vence em ${dd}d`}
                      </Badge>
                    </button>
                  );
                })}
                {docsVisiveis.map((doc) => {
                  const dd = dias(doc.dataVencimento);
                  const vencido = dd < 0;
                  return (
                    <Link
                      key={doc.id}
                      to={`/colaboradores/${doc.colaboradorId}`}
                      title="Abrir a ficha para renovar o documento"
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 transition hover:border-brand-200 hover:bg-brand-50/40"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-slate-700">{doc.nome} · {d.nomeColab(doc.colaboradorId)}</span>
                        <span className="block text-xs text-slate-400">{doc.categoria} · clique para abrir a ficha</span>
                      </span>
                      <Badge variant={vencido ? "danger" : "warning"}>
                        {vencido ? `Vencido há ${Math.abs(dd)}d` : `Vence em ${dd}d`}
                      </Badge>
                    </Link>
                  );
                })}
                {avaliacoesVisiveis.map((c) => (
                  <Link
                    key={c.id}
                    to={`/colaboradores/${c.id}`}
                    title="Abrir a pessoa para conferir antes de avaliar"
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 transition hover:border-brand-200 hover:bg-brand-50/40"
                  >
                    <span className="truncate text-sm font-medium text-slate-700">Avaliação pendente · {c.nome}</span>
                    <Badge variant="info">{cicloNome}</Badge>
                  </Link>
                ))}
                {!foco && avaliacoesPendentes.length > avaliacoesVisiveis.length && <button className="btn-ghost text-brand" onClick={() => alternarFoco("avaliacoes")}>Ver as {avaliacoesPendentes.length} avaliações pendentes</button>}
              </>
            )}
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Link to="/endomarketing" className="block rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-brand">💜 Aniversários, comemorações e ações no Endomarketing →</Link>
          <Card>
            <CardHeader title="Próximos retornos de férias" icon={<CalendarClock className="h-[18px] w-[18px]" />} />
            <CardBody className="space-y-2">
              {proximosRetornos.length === 0 ? (
                <p className="text-sm text-slate-400">Ninguém de férias no momento.</p>
              ) : (
                proximosRetornos.slice(0, 4).map((f) => (
                  <div key={f.id} className="flex items-center justify-between text-sm">
                    <Link to={`/colaboradores/${f.colaboradorId}`} className="truncate text-slate-700 hover:text-brand hover:underline" title="Abrir a ficha para preparar o retorno">{d.nomeColab(f.colaboradorId)}</Link>
                    <span className="shrink-0 text-slate-400">{formatDate(f.dataRetorno)}</span>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card abertoInicial={false} idPersistencia="painel:analise-0">
          <CardHeader title="Colaboradores por área" subtitle="Distribuição do quadro por área" icon={<Users className="h-[18px] w-[18px]" />} />
          <CardBody><BarrasVerticais data={porArea} onItemClick={(nome) => drill.abrir(`Área · ${nome}`, colabsPorArea(nome))} /></CardBody>
        </Card>
        <Card abertoInicial={false} idPersistencia="painel:analise-1">
          <CardHeader title="Distribuição por nível" subtitle="Régua de senioridade N1–N5" />
          <CardBody><BarrasVerticais data={porNivel} cor="#c2a14d" onItemClick={(nome) => drill.abrir(`Nível ${nome}`, colabsPorNivel(nome))} /></CardBody>
        </Card>
        <Card abertoInicial={false} idPersistencia="painel:analise-2">
          <CardHeader title="Enquadramento salarial" subtitle="Posição frente à faixa do cargo" />
          <CardBody>{enquadData.length ? <Rosca data={enquadData} onItemClick={(nome) => drill.abrir(`Enquadramento · ${nome}`, colabsPorEnquadramento(nome))} /> : <EmptyState title="Sem dados" />}</CardBody>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card abertoInicial={false} idPersistencia="painel:analise-3">
          <CardHeader title="Clima / Engajamento" subtitle="Humor declarado da equipe" icon={<Laugh className="h-[18px] w-[18px]" />} />
          <CardBody>
            {humorData.length ? (
              <>
                <Rosca data={humorData} onItemClick={(nome) => drill.abrir(`Clima · ${nome}`, colabsPorHumor(nome))} />
                <p className="mt-1 text-center text-xs text-slate-500"><span className="font-semibold text-green-600">{pctMotivado == null ? "—" : `${pctMotivado}%`}</span> {pctMotivado == null ? "Sem humor informado" : `motivados entre ${humorInformado} com informação`}</p>
              </>
            ) : (
              <EmptyState title="Sem dados de clima" />
            )}
          </CardBody>
        </Card>
        <Card className="lg:col-span-2" abertoInicial={false} idPersistencia="painel:analise-4">
          <CardHeader title="Perfil comportamental" subtitle="Distribuição por arquétipo (4 temperamentos)" icon={<Brain className="h-[18px] w-[18px]" />} />
          <CardBody>
            {perfilData.length ? (
              <BarrasColoridas data={perfilData} onItemClick={(nome) => drill.abrir(`Perfil · ${nome}`, colabsPorPerfil(nome))} />
            ) : (
              <EmptyState title="Sem dados de perfil" />
            )}
          </CardBody>
        </Card>
      </div>

      {/* ---------- Treinamento (v3) ---------- */}
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader
            title="Treinamento"
            subtitle="Quem está em capacitação agora"
            icon={<GraduationCap className="h-[18px] w-[18px]" />}
            action={<Link to="/treinamento" className="text-xs font-medium text-brand hover:underline">Ver treinamentos →</Link>}
          />
          <CardBody className="space-y-3">
            <button
              type="button"
              className="w-full rounded-lg border border-slate-100 px-3 py-2 text-left transition-colors hover:bg-slate-50/60"
              onClick={() => drill.abrir("Em treinamento", emTreinamento, "Colaboradores com treinamento em aberto")}
            >
              <div className="flex items-end justify-between">
                <span className="text-xl font-semibold tracking-tight text-brand-ink">{emTreinamento.length}</span>
                <span className="mb-1 text-xs text-slate-400">colaborador(es)</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Em treinamento</p>
            </button>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{treinosAbertos.length} treinamento(s) em aberto</span>
              <span>{treinosEscopo.length - treinosAbertos.length} concluído(s)</span>
            </div>
          </CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="O que precisa treinar" subtitle="Treinamentos pendentes por título" icon={<GraduationCap className="h-[18px] w-[18px]" />} />
          <CardBody className="space-y-2">
            {topTreinos.length === 0 ? (
              <p className="text-sm text-slate-500"><span className="font-medium text-slate-600">{treinosEscopo.length ? "Sem pendências registradas." : "Sem dados de treinamento."}</span>{" "}{treinosEscopo.length ? "Não há pendências entre os treinamentos registrados. Confira se todos os cursos necessários foram cadastrados." : "Não há treinamentos registrados para conferir a capacitação da equipe."}</p>
            ) : (
              /* "Integração de Segurança — 7 pendente(s)" e nenhum jeito de
                 saber quem são os 7 para montar a turma. */
              topTreinos.map(([titulo, qtd]) => (
                <button
                  key={titulo}
                  type="button"
                  title={`Ver quem falta fazer "${titulo}"`}
                  onClick={() => {
                    const ids = new Set(treinosAbertos.filter((x) => x.titulo === titulo).map((x) => x.colaboradorId));
                    drill.abrir(titulo, ativos.filter((c) => ids.has(c.id)), `${qtd} pendente(s)`);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2 transition hover:border-brand-200 hover:bg-brand-50/40"
                >
                  <span className="truncate text-sm font-medium text-slate-700">{titulo}</span>
                  <Badge variant="warning">{qtd} pendente(s)</Badge>
                </button>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" abertoInicial={false} idPersistencia="painel:analise-5">
          <CardHeader title="Risco de saída informado" subtitle="Cadastro atual · ausência de informação aparece separadamente" icon={<AlertTriangle className="h-[18px] w-[18px]" />} action={<Link to="/desempenho" className="text-xs font-medium text-brand hover:underline">Ver 9-Box →</Link>} />
          <CardBody>
            <BarrasColoridas
              altura={200}
              onItemClick={(nome) => drill.abrir(nome, colabsPorRisco(nome), "Atenção à retenção de talentos")}
              data={[
                { nome: "Risco alto", valor: risco.Alto ?? 0, cor: COR_RISCO.Alto },
                { nome: "Risco médio", valor: risco.Médio ?? 0, cor: COR_RISCO.Médio },
                { nome: "Risco baixo", valor: risco.Baixo ?? 0, cor: COR_RISCO.Baixo },
                { nome: "Não informado", valor: risco["Não informado"] ?? 0, cor: "#94a3b8" },
              ]}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader
            title="Elegíveis a promoção"
            subtitle={cicloNome}
            icon={<Award className="h-[18px] w-[18px]" />}
            action={elegiveis.length > 6 ? <Link to="/desempenho" className="text-xs font-medium text-brand hover:underline">Ver todos ({elegiveis.length}) →</Link> : undefined}
          />
          <CardBody className="space-y-2">
            {elegiveis.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhum elegível no momento.</p>
            ) : (
              elegiveis.slice(0, 6).map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 text-sm">
                  <Link to={`/colaboradores/${a.colaboradorId}`} className="truncate text-slate-700 hover:text-brand hover:underline" title="Abrir a ficha para tocar a promoção">{d.nomeColab(a.colaboradorId)}</Link>
                  <DotBadge label={`→ ${a.proximoNivel}`} cor="#16a34a" />
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      <DrillModal
        {...drill.props}
        colunaExtra={
          // Na folha paga o que importa é o valor REAL da competência, não o salário de cadastro.
          drill.props.titulo.startsWith("Folha paga · ")
            ? { titulo: "Recebido", render: (c) => formatBRL(porColabMap.get(c.id) ?? 0) }
            : drill.props.titulo.startsWith("Folha · ")
              ? { titulo: "Folha", render: (c) => formatBRL((c.salario ?? 0) + (c.adicionais ?? 0)) }
              : undefined
        }
      />
    </div>
  );
}

// ---------- Visão do colaborador (autoatendimento) ----------
function PainelPessoal() {
  const hojeFerias=useHoje();
  const sessao = useSessao();
  const d = useDominio();
  const navigate = useNavigate();
  const cicloNome = useCicloAtivo();
  const { items: vagas } = useColecao("vagas");
  const { items: documentos } = useColecao("documentos");
  const { items: ferias } = useColecao("ferias");
  const { items: avaliacoes } = useColecao("avaliacoes");
  const { items: pdis } = useColecao("pdis");
  const { items: pagamentos } = useColecao("pagamentos");

  const c = d.colabById.get(sessao!.colaboradorId);
  if (!c) return null;

  const minhasFerias = ferias.filter((f) => f.colaboradorId === c.id);
  const resumoFerias = resumoFeriasPessoa(minhasFerias,hojeFerias);
  const saldoFerias = resumoFerias.disponivel;
  const minhaAval = avaliacoes.find((a) => a.colaboradorId === c.id && a.tipo === "GESTOR");
  const meusPdis = pdis.filter((p) => p.colaboradorId === c.id);
  const meusDocsAlerta = documentos.filter((doc) => doc.colaboradorId === c.id && doc.dataVencimento && dias(doc.dataVencimento) <= JANELA_ALERTA_DIAS);
  const anoAtual = String(HOJE.getFullYear());
  // Mesmo motivo: "Meus ganhos no ano" é o que a PESSOA recebeu, e o botão ao
  // lado gera comprovante — encargo da empresa não entra.
  const meusPagamentos = semCopiasDeBaixas(pagamentos,
    new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }))
    .filter(p => p.colaboradorId === c.id && recebidoNaFolha(p));
  const ganhoAno = meusPagamentos.filter((p) => p.competencia.startsWith(anoAtual)).reduce((s, p) => s + p.valor, 0);

  return (
    <div>
      <PageHeader title={`Olá, ${c.nome.split(" ")[0]}`} description="Seu painel de autoatendimento na Impresilk." />

      {(() => {
        const emDisputa = vagas.filter((v) => v.divulgacaoInterna && (v.status === "Aberta" || v.status === "Em triagem")).length;
        if (emDisputa === 0) return null;
        return (
          <Link to="/mural-vagas" className="mb-4 block">
            <Card className="border-amber-200/70 bg-amber-50/40 transition hover:-translate-y-0.5 hover:shadow-md">
              <CardBody className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><Trophy className="h-5 w-5" /></span>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{emDisputa} vaga(s) em disputa interna</p>
                    <p className="text-xs text-slate-500">Oportunidade de crescer dentro da Impresilk — veja o mural e candidate-se.</p>
                  </div>
                </div>
                <span className="text-sm font-medium text-amber-700">Ver Vagas internas →</span>
              </CardBody>
            </Card>
          </Link>
        );
      })()}

      {/* Os 3 primeiros ficam sem clique de propósito: são dados do próprio usuário — não há
          lista nesta tela para filtrar nem outras pessoas por trás do número. Já "Documentos a
          vencer" é uma CONTAGEM de itens, então leva direto à aba onde eles estão listados. */}
      <div className="rh-stats">
        <StatCard label="Cargo" value={<span className="text-base">{d.nomeCargo(c)}</span>} icon={<Users className="h-5 w-5" />} accent="brand" hint={`Nível ${d.nomeNivel(c.nivelId)}`} />
        {/* Há lista por trás deste número, sim: os períodos na aba Férias. */}
        <StatCard label="Dias livres de férias" value={saldoFerias===null ? "Conferir histórico" : `${saldoFerias} dias`} icon={<Palmtree className="h-5 w-5" />} accent="green" hint={resumoFerias.referencia ? "Direito a confirmar; reservas descontadas" : "Nos aquisitivos registrados; reservas descontadas"}
          title="Ver meus períodos de férias" onClick={() => navigate("/meu-perfil?tab=ferias")} />
        <StatCard label="Nota da avaliação" value={minhaAval?.notaFinal ?? "—"} icon={<Award className="h-5 w-5" />} accent="gold" hint={minhaAval?.statusDesempenho ?? "Sem avaliação"} />
        <StatCard
          label="Documentos a vencer" value={meusDocsAlerta.length} icon={<FileWarning className="h-5 w-5" />} accent={meusDocsAlerta.length ? "amber" : "green"}
          title="Ver meus documentos e vencimentos"
          onClick={() => navigate("/meu-perfil?tab=docs")}
        />
      </div>

      {meusPagamentos.length > 0 && (
        <div className="mt-4">
          <Link to="/meu-perfil?tab=ganhos" className="block">
            <Card className="transition hover:-translate-y-0.5 hover:shadow-md">
              <CardBody className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-green-700"><Wallet className="h-6 w-6" /></span>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">Meus ganhos em {anoAtual}</p>
                    <p className="text-2xl font-bold text-green-700">{formatBRL(ganhoAno)}</p>
                    <p className="text-xs text-slate-400">Salário, adiantamento, horas extras, comissão, incentivos e benefícios pagos.</p>
                  </div>
                </div>
                <span className="text-sm font-medium text-brand">Ver extrato e gerar comprovante →</span>
              </CardBody>
            </Card>
          </Link>
        </div>
      )}

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Meu desempenho" subtitle={cicloNome} icon={<TrendingUp className="h-[18px] w-[18px]" />} />
          <CardBody>
            {minhaAval ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">Nota final</span>
                  <Badge variant={minhaAval.statusDesempenho === "Apto" ? "success" : minhaAval.statusDesempenho === "Não apto" ? "danger" : "warning"}>
                    {minhaAval.notaFinal} · {minhaAval.statusDesempenho}
                  </Badge>
                </div>
                {minhaAval.elegivelPromocao && (
                  <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
                    Elegível para promoção → {minhaAval.proximoNivel}
                  </div>
                )}
                {minhaAval.planoAcao && <p className="text-sm text-slate-500">{minhaAval.planoAcao}</p>}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Sem avaliação registrada.</p>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Meu PDI" subtitle="Plano de Desenvolvimento Individual" icon={<Target className="h-[18px] w-[18px]" />} />
          <CardBody className="space-y-3">
            {meusPdis.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhum PDI ativo.</p>
            ) : (
              meusPdis.map((p) => (
                <div key={p.id}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700">{p.competencia}</span>
                    <span className="text-slate-400">{p.progresso}%</span>
                  </div>
                  <Progress value={p.progresso} />
                  <p className="mt-1 text-xs text-slate-500">{p.acao}</p>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-4">
        <Link to="/meu-perfil" className="btn-outline">Ver meu perfil completo</Link>
      </div>
    </div>
  );
}
