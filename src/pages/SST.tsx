import { useAbaNaUrl } from "@/lib/useAbaNaUrl";
import { situacaoValidade, type SituacaoValidade } from "@/lib/validadeDocumento";
import { useHoje } from "@/lib/useHoje";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { HardHat, ShieldCheck, FileText, Stethoscope, CheckCircle2, Clock, AlertTriangle, Award, Plus, Trash2, Pencil, MessageCircle, CalendarClock, ChevronDown, ChevronRight, UserX,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Badge } from "@/components/ui/badge";
import { Avatar, EmptyState } from "@/components/ui/misc";
import { LinkFicha } from "@/components/ui/link-ficha";
import { Tabs } from "@/components/ui/tabs";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { Campo, Input, Select } from "@/components/ui/form";
import { RichContent } from "@/components/ui/rich";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { exameDuplicado, semExameOcupacional } from "@/lib/exameDuplicado";
import { useColecao, useConfig } from "@/lib/store";
import { useDominio, noQuadro } from "@/lib/dominio";
import { useSessao } from "@/lib/session";
import { colaboradoresVisiveis, podeGerir } from "@/lib/rbac";
import { formatDate, parseData, diasDeCalendario, diaLocalISO } from "@/lib/format";
import { CATEGORIAS_SST, JANELA_ALERTA_DIAS } from "@/lib/constants";
import { mensagemAgendamento, telefoneWhatsApp, linkWhatsApp, quandoLegivel } from "@/lib/agendamentoExame";
import { CATALOGO_NR, nomeNR, calcularValidadeNR } from "@/data/nrs";
import { separarVigentes } from "@/lib/nrVigente";

// Conta ANCORADA no início do dia (diasDeCalendario). A conta crua de
// milissegundos comparava a meia-noite do alvo com a HORA ATUAL: o mesmo
// documento dizia "vence hoje" de manhã e "vencido há 1 dia" depois das 12h.
const dias = (d?: string | null) => diasDeCalendario(d, new Date());

type Situacao = SituacaoValidade;
const situacaoDoc = (data?: string | null, hoje = new Date()) => situacaoValidade(data, hoje, JANELA_ALERTA_DIAS);

const VARIANTE_SITUACAO: Record<Situacao, "danger" | "warning" | "success" | "neutral"> = {
  "Sem validade informada": "neutral",
  Vencido: "danger",
  "A vencer": "warning",
  Válido: "success",
};

export default function SST() {
  const hoje = useHoje();
  const [abaAtual, mudarAbaAtual] = useAbaNaUrl("sst", ["exames", "certificacoes", "programas"], "exames");
  const sessao = useSessao();
  const d = useDominio();
  const toast = useToast();
  const config = useConfig();
  const gere = podeGerir(sessao);
  const { items: institucionais } = useColecao("institucionais");
  const { items: documentos, atualizar: atualizarDoc, remover: removerDoc } = useColecao("documentos");
  // Corrigir/apagar exame: um ASO com data errada ficava para sempre na lista.
  const [editarExame, setEditarExame] = useState<(typeof documentos)[number] | null>(null);
  const [apagarExame, setApagarExame] = useState<(typeof documentos)[number] | null>(null);

  const programas = useMemo(
    () => institucionais.filter((doc) => doc.categoria === "SST"),
    [institucionais],
  );

  // Quem SAIU não é cobrado por exame. `colaboradoresVisiveis` é permissão
  // ("quem eu posso ver"), não status — as duas eram confundidas aqui, e a
  // lista pedia ASO de gente que não trabalha mais na empresa, inflando o
  // contador de vencidos. O seletor deixa reabrir para conferência/auditoria.
  const [buscaExame, setBuscaExame] = useState("");
  const [incluirSaiu, setIncluirSaiu] = useState(false);
  const exames = useMemo(() => {
    // `!ehDirecao` é o mesmo recorte de Aceites, Férias, Desempenho e
    // Colaboradores: a direção não entra em lista de colaborador. Esta tela era
    // a única que ainda os cobrava por ASO e NR.
    const escopo = colaboradoresVisiveis(sessao, d.colaboradores)
      .filter((c) => !c.ehDirecao && (incluirSaiu || noQuadro(c)));
    const idsVisiveis = new Set(escopo.map((c) => c.id));
    const cats = new Set<string>(CATEGORIAS_SST);
    return documentos
      .filter((doc) => cats.has(doc.categoria) && idsVisiveis.has(doc.colaboradorId))
      .sort((a, b) => {
        const da = diasDeCalendario(a.dataVencimento, hoje);
        const db = diasDeCalendario(b.dataVencimento, hoje);
        if (isNaN(da)) return 1;
        if (isNaN(db)) return -1;
        return da - db;
      });
  }, [documentos, sessao, d.colaboradores, incluirSaiu, hoje]);

  // Quantos exames ficaram de fora: um filtro que esconde sem dizer quanto
  // escondeu vira "o sistema perdeu exames".
  const deQuemSaiu = useMemo(() => {
    // Mesmo recorte da lista: a direção não conta como "escondido", ela nunca
    // esteve nesta cobrança — senão o aviso diria que há exames guardados que
    // não existem.
    const saiu = new Set(
      colaboradoresVisiveis(sessao, d.colaboradores)
        .filter((c) => !c.ehDirecao && !noQuadro(c))
        .map((c) => c.id),
    );
    const cats = new Set<string>(CATEGORIAS_SST);
    return documentos.filter((doc) => cats.has(doc.categoria) && saiu.has(doc.colaboradorId)).length;
  }, [documentos, sessao, d.colaboradores]);

  /* QUEM NÃO TEM EXAME NENHUM.
     Os quatro números acima contam EXAMES. Quem não tem exame não tem linha, e
     por isso não aparecia em nenhum deles — ficava invisível justamente por
     estar no pior estado possível. Medido na base real em 18/08/2026: 9 das 33
     pessoas do quadro. Nada na tela dizia isso.
     Mesmo escopo da lista (sem direção, e respeitando "incluir quem saiu"),
     senão o número aqui e a tabela abaixo contariam gente diferente. */
  const semExame = useMemo(() => {
    const escopo = colaboradoresVisiveis(sessao, d.colaboradores)
      .filter((c) => !c.ehDirecao && (incluirSaiu || noQuadro(c)));
    return semExameOcupacional(escopo, documentos)
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [sessao, d.colaboradores, documentos, incluirSaiu]);

  const total = exames.length;
  const vencidos = exames.filter((doc) => situacaoDoc(doc.dataVencimento, hoje) === "Vencido").length;
  const aVencer = exames.filter((doc) => situacaoDoc(doc.dataVencimento, hoje) === "A vencer").length;
  const validos = exames.filter(doc => situacaoDoc(doc.dataVencimento, hoje) === "Válido").length;
  const semValidade = total - vencidos - aVencer - validos;

  // Os 4 números saem da mesma tabela abaixo, então clicar filtra em vez de abrir outra tela.
  const [focoExame, setFocoExame] = useState<Situacao | null>(null);
  /* Foco separado: "sem exame" não é uma situação de exame, é a AUSÊNCIA dele.
     Enfiar na mesma variável faria a tabela de exames filtrar por um estado que
     nenhum exame tem, e a lista sairia vazia sem explicar por quê. */
  const [verSemExame, setVerSemExame] = useState(false);
  const alternarFoco = (s: Situacao) => {
    setVerSemExame(false);
    setFocoExame((atual) => (atual === s ? null : s));
  };
  const examesVisiveis = useMemo(
    () => (focoExame ? exames.filter((doc) => situacaoDoc(doc.dataVencimento, hoje) === focoExame) : exames).filter(doc => `${d.nomeColab(doc.colaboradorId)} ${doc.nome} ${doc.categoria}`.toLocaleLowerCase("pt-BR").includes(buscaExame.trim().toLocaleLowerCase("pt-BR"))),
    [exames, focoExame, hoje, buscaExame, d],
  );

  /* UMA LINHA POR PESSOA. A tabela repetia o nome a cada exame: quem tem ASO e
     periódico aparecia duas vezes, e os três "Exame Periódico" iguais do mesmo
     colaborador viravam três linhas soltas com o mesmo nome — impossível
     distinguir "esta pessoa tem dois exames" de "há duas linhas duplicadas".
     Agrupado, a repetição do nome some e o que sobra na tela é a pessoa.

     A lista fica em ORDEM ALFABÉTICA e numerada: esta tela é usada para
     conferir a casa inteira, pessoa por pessoa, e para isso o que importa é
     achar um nome e saber quantos já passaram. A urgência não se perde — ela
     está no selo de situação de cada linha, e os cards em cima filtram por
     vencido / a vencer. DENTRO de cada pessoa os exames seguem por
     vencimento, do que vence antes para o que vence depois. */
  const grupos = useMemo(() => {
    const m = new Map<string, typeof examesVisiveis>();
    for (const doc of examesVisiveis) {
      const atual = m.get(doc.colaboradorId);
      if (atual) atual.push(doc);
      else m.set(doc.colaboradorId, [doc]);
    }
    return [...m.entries()]
      .map(([colaboradorId, docs]) => ({ colaboradorId, nome: d.nomeColab(colaboradorId), docs }))
      // localeCompare com pt-BR: sem isso "Ângela" cai depois de "Zuleica",
      // porque a comparação crua ordena por código do caractere.
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [examesVisiveis, d]);
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set());
  const alternarPessoa = (id: string) =>
    setAbertos((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const abaProgramas = (
    <div className="space-y-4">
      {programas.length === 0 ? (
        <EmptyState
          title="Nenhum programa cadastrado"
          description="PGR, PCMSO e demais programas de NR aparecerão aqui."
          icon={<ShieldCheck className="h-8 w-8" />}
        />
      ) : (
        programas.map((doc) => (
          <Card key={doc.id}>
            <CardHeader
              title={doc.titulo}
              subtitle={doc.descricao}
              icon={<ShieldCheck className="h-[18px] w-[18px]" />}
              action={
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {doc.versao && <Badge variant="neutral">v{doc.versao}</Badge>}
                  <span className="text-xs text-slate-400">
                    Atualizado em {formatDate(doc.atualizadoEm)}
                  </span>
                </div>
              }
            />
            <CardBody>
              {doc.blocos?.length ? (
                <RichContent blocos={doc.blocos} />
              ) : (
                <p className="text-sm text-slate-600 whitespace-pre-line">{doc.conteudo}</p>
              )}
            </CardBody>
          </Card>
        ))
      )}
    </div>
  );

  const abaExames = (
    <div>
      <div className="mb-4 rh-stats">
        <StatCard label="Total de exames" value={total} icon={<FileText className="h-5 w-5" />} accent="brand" onClick={() => { setFocoExame(null); setVerSemExame(false); }} ativo={focoExame === null && !verSemExame} title="Mostrar todos os exames" />
        <StatCard label="Sem validade informada" value={semValidade} hint="Exames com prazo a conferir" icon={<FileText className="h-5 w-5" />} onClick={() => alternarFoco("Sem validade informada")} ativo={focoExame === "Sem validade informada"} />
        <StatCard label="Válidos" value={validos} icon={<CheckCircle2 className="h-5 w-5" />} accent="green" onClick={() => alternarFoco("Válido")} ativo={focoExame === "Válido"} title="Ver só os exames válidos" />
        <StatCard label="A vencer" value={aVencer} hint={`em até ${JANELA_ALERTA_DIAS} dias`} icon={<Clock className="h-5 w-5" />} accent="amber" onClick={() => alternarFoco("A vencer")} ativo={focoExame === "A vencer"} title="Ver só os exames a vencer" />
        <StatCard label="Vencidos" value={vencidos} icon={<AlertTriangle className="h-5 w-5" />} accent={vencidos ? "red" : "green"} onClick={() => alternarFoco("Vencido")} ativo={focoExame === "Vencido"} title="Ver só os exames vencidos" />
        <StatCard
          label="Sem exame nenhum"
          value={semExame.length}
          hint="pessoas, não exames"
          icon={<UserX className="h-5 w-5" />}
          accent={semExame.length ? "red" : "green"}
          onClick={() => { setFocoExame(null); setVerSemExame((v) => !v); }}
          ativo={verSemExame}
          title="Ver quem do quadro não tem ASO nem exame periódico"
        />
      </div>

        <div className="my-3 flex flex-wrap items-center gap-2">
          <Input aria-label="Buscar exame ou colaborador" placeholder="Buscar exame ou colaborador" value={buscaExame} onChange={e => setBuscaExame(e.target.value)} className="min-w-0 flex-1" />
          <span className="text-xs text-slate-500">{verSemExame ? "Pessoas sem exame" : `${examesVisiveis.length} de ${total} exames`} {focoExame && `· ${focoExame}`}</span>
          {(buscaExame || focoExame || verSemExame) && <button className="btn-ghost min-h-10" onClick={() => { setBuscaExame(""); setFocoExame(null); setVerSemExame(false); }}>Limpar filtros</button>}
        </div>
      {/* A lista de quem não tem nada aparece ACIMA da tabela de exames: é o
          estado mais grave e o único que a tabela, por natureza, não mostra. */}
      {verSemExame && (
        <Card className="mb-4 border-red-100">
          <CardHeader
            title={`${semExame.length} ${semExame.length === 1 ? "pessoa" : "pessoas"} sem exame ocupacional`}
            subtitle="Sem ASO e sem exame periódico registrados — nem vencido"
            icon={<UserX className="h-[18px] w-[18px]" />}
          />
          <CardBody>
            {semExame.length === 0 ? (
              <p className="text-sm text-slate-500">Todo mundo do quadro tem pelo menos um exame registrado.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {semExame.filter(c => c.nome.toLocaleLowerCase("pt-BR").includes(buscaExame.trim().toLocaleLowerCase("pt-BR"))).map((c) => (
                  <li key={c.id} className="flex items-center gap-3 py-2">
                    <Avatar nome={c.nome} foto={c.fotoDataUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <LinkFicha id={c.id} className="truncate text-sm font-medium text-slate-800 hover:text-brand">
                        {c.nome}
                      </LinkFicha>
                      <p className="truncate text-xs text-slate-400">
                        {d.nomeCargo(c)}{c.dataAdmissao ? ` · na casa desde ${formatDate(c.dataAdmissao)}` : ""}
                      </p>
                    </div>
                    {gere && (
                      /* Leva para a ficha, que é onde o exame é lançado de
                         verdade — esta tela só lê. Botão que promete o que a
                         tela não faz é pior que botão nenhum. */
                      <LinkFicha
                        id={c.id}
                        className="btn-outline shrink-0 px-2.5 py-1.5 text-xs"
                        titulo={`Abrir a ficha de ${c.nome} para lançar o exame`}
                      >
                        Lançar na ficha
                      </LinkFicha>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      )}

      <Card className="overflow-hidden">
        <CardHeader
          title="Exames ocupacionais"
          subtitle="ASO e exames periódicos por colaborador"
          icon={<Stethoscope className="h-[18px] w-[18px]" />}
          action={
            deQuemSaiu > 0 ? (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-500">
                <input type="checkbox" checked={incluirSaiu} onChange={(e) => setIncluirSaiu(e.target.checked)} className="h-3.5 w-3.5 rounded border-slate-300" />
                Incluir quem saiu <span className="text-slate-400">({deQuemSaiu})</span>
              </label>
            ) : undefined
          }
        />
        {examesVisiveis.length === 0 ? (
          <CardBody>
            {/* Card de valor zero também é clicável: sem avisar que o vazio é do filtro,
                a tela afirmaria que não há exame nenhum com a tabela cheia por trás. */}
            <EmptyState
              title={focoExame ? "Nenhum exame neste filtro" : "Nenhum exame ocupacional encontrado"}
              description={focoExame ? "Clique de novo no cartão para ver todos os exames." : "ASO e exames periódicos dos colaboradores aparecerão aqui."}
              icon={<Stethoscope className="h-8 w-8" />}
            />
          </CardBody>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-y border-slate-100 bg-slate-50/50">
                <tr>
                  <th className="th">Colaborador</th>
                  <th className="th">Tipo</th>
                  <th className="th">Emissão</th>
                  <th className="th">Vencimento</th>
                  <th className="th">Agendamento</th>
                  <th className="th text-right">Situação</th>
                  {gere && <th className="th" />}
                </tr>
              </thead>
              <tbody>
                {grupos.map(({ colaboradorId, nome, docs }, i) => {
                  /* O número é da PESSOA, não da linha: com os exames dentro do
                     grupo, contar linhas diria 40 onde há 26 colaboradores. É
                     ele que responde "quantos já conferi, quantos faltam". */
                  const numero = i + 1;
                  const varios = docs.length > 1;
                  const aberto = abertos.has(colaboradorId);
                  /* A situação do GRUPO é a pior das linhas dele: com o grupo
                     fechado, um selo "Válido" escondendo um exame vencido dentro
                     seria pior do que não ter grupo nenhum. */
                  const pior = docs
                    .map((x) => situacaoDoc(x.dataVencimento))
                    .reduce((a, b) => (["Vencido", "Sem validade informada", "A vencer", "Válido"].indexOf(a) <= ["Vencido", "Sem validade informada", "A vencer", "Válido"].indexOf(b) ? a : b));
                  /* Uma pessoa com dois exames do MESMO tipo e MESMO vencimento
                     é duplicata de digitação, não histórico. Dizer isso no grupo
                     é o que faz o RH abrir e resolver. */
                  const iguais = new Set(docs.map((x) => `${x.categoria}|${(x.dataVencimento ?? "").slice(0, 10)}`)).size < docs.length;
                  const linhaExame = (doc: typeof docs[number], dentro: boolean) => {
                    const situacao = situacaoDoc(doc.dataVencimento, hoje);
                    return (
                    <tr key={doc.id} className={cn("border-b border-slate-50 hover:bg-slate-50/50", dentro && "bg-slate-50/40")}>
                      <td className={cn("td", dentro ? "pl-10 text-xs text-slate-400" : "font-medium text-slate-700")}>
                        {dentro ? "—" : (
                          <span className="flex items-center gap-2">
                            {/* `tabular-nums` para os números ficarem alinhados
                                em coluna; sem isso o 1 é mais estreito que o 8
                                e a lista fica serrilhada. */}
                            <span className="w-6 shrink-0 text-right text-xs tabular-nums text-slate-400">{numero}</span>
                            <LinkFicha id={doc.colaboradorId} titulo="Abrir a ficha para ver documentos e avisar o gestor">{nome}</LinkFicha>
                          </span>
                        )}
                      </td>
                      <td className="td text-slate-600">{doc.categoria}</td>
                      <td className="td tabular-nums text-slate-600">{formatDate(doc.dataEmissao)}</td>
                      <td className="td tabular-nums text-slate-600">{formatDate(doc.dataVencimento)}</td>
                      {/* O agendamento fica NA LINHA: era a informação que o RH
                          combinava por telefone e não tinha onde guardar — quando
                          o colaborador ligava perguntando onde comparecer,
                          ninguém sabia responder. */}
                      <td className="td text-xs text-slate-600">
                        {doc.agendadoPara ? (
                          <span className="flex flex-col">
                            <span className="flex items-center gap-1.5 font-medium text-slate-700">
                              <CalendarClock className="h-3.5 w-3.5 text-brand" />
                              {quandoLegivel(doc.agendadoPara)}
                              {doc.avisadoEm && (
                                <span className="rounded-full bg-green-50 px-1.5 py-0.5 text-[10px] font-medium text-green-700 ring-1 ring-green-200" title={`Avisado em ${formatDate(doc.avisadoEm)}`}>
                                  avisado
                                </span>
                              )}
                            </span>
                            {(doc.clinica || doc.localExame) && (
                              <span className="text-[11px] text-slate-400">
                                {[doc.clinica, doc.localExame].filter(Boolean).join(" · ")}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="td text-right">
                        <Badge variant={VARIANTE_SITUACAO[situacao]}>{situacao}</Badge>
                      </td>
                      {/* Antes só dava para ADICIONAR exame (pela ficha do
                          colaborador): um ASO lançado com data errada ficava para
                          sempre na tela, e vencido ainda por cima. */}
                      {gere && (
                        <td className="td text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              className="btn-ghost p-1.5 text-slate-400 hover:text-brand"
                              title="Corrigir datas deste exame"
                              onClick={() => setEditarExame(doc)}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              className="btn-ghost p-1.5 text-slate-400 hover:text-red-600"
                              title="Apagar este exame"
                              onClick={() => setApagarExame(doc)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                  };

                  // Uma pessoa, um exame: a linha de sempre, sem sanfona.
                  if (!varios) return linhaExame(docs[0], false);

                  return (
                    <Fragment key={colaboradorId}>
                      <tr className="border-b border-slate-100 bg-white hover:bg-slate-50/50">
                        <td className="td">
                          {/* Contêiner, não <button>: o nome é um link para a
                              ficha, e link dentro de botão é HTML inválido. */}
                          <span className="flex items-center gap-2">
                            <span className="w-6 shrink-0 text-right text-xs tabular-nums text-slate-400">{numero}</span>
                            <button
                              type="button"
                              onClick={() => alternarPessoa(colaboradorId)}
                              aria-expanded={aberto}
                              title={aberto ? "Recolher os exames desta pessoa" : `Ver os ${docs.length} exames desta pessoa`}
                              className="-ml-1 rounded p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-brand"
                            >
                              {aberto ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            </button>
                            <LinkFicha id={colaboradorId} titulo="Abrir a ficha para ver documentos e avisar o gestor">
                              <span className="font-medium text-slate-700">{nome}</span>
                            </LinkFicha>
                          </span>
                        </td>
                        <td className="td text-sm text-slate-500">
                          {docs.length} exames
                          {iguais && (
                            <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200"
                              title="Há mais de um exame do mesmo tipo com o mesmo vencimento — provavelmente duplicado.">
                              repetido
                            </span>
                          )}
                        </td>
                        <td className="td" colSpan={3} />
                        <td className="td text-right"><Badge variant={VARIANTE_SITUACAO[pior]}>{pior}</Badge></td>
                        {gere && <td className="td" />}
                      </tr>
                      {aberto && docs.map((doc) => linhaExame(doc, true))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Saúde e segurança"
        description="Saúde e segurança do trabalho (SST): atestados de saúde ocupacional (ASO), exames e programas de prevenção."
      />

      {/* Exames ocupacionais é a PRIMEIRA aba e a que abre: é o trabalho diário
          desta tela (ASO e periódico vencem o tempo todo e cobram ação), enquanto
          Programas é consulta e Certificações NR se mexe de vez em quando. Abrir
          em Certificações fazia quem entrava precisar de um clique só para chegar
          onde ia de fato trabalhar. */}
      <Tabs ativa={abaAtual} aoMudar={mudarAbaAtual}
        abas={[
          { id: "exames", label: "Exames ocupacionais", icon: <HardHat className="h-4 w-4" />, conteudo: abaExames },
          { id: "certificacoes", label: "Certificações NR", icon: <Award className="h-4 w-4" />, conteudo: <AbaCertificacoesNR /> },
          { id: "programas", label: "Programas (NR)", icon: <ShieldCheck className="h-4 w-4" />, conteudo: abaProgramas },
        ]}
        inicial="exames"
      />

      {editarExame && (
        <ModalEditarExame
          doc={editarExame}
          nome={d.nomeColab(editarExame.colaboradorId)}
          telefone={d.colabById.get(editarExame.colaboradorId)?.telefone}
          empresa={config.empresaNome}
          /* A coleção INTEIRA, não a lista filtrada da tela: um exame escondido
             pelo filtro continua sendo uma linha igual no cadastro. */
          outrosExames={documentos}
          onFechar={() => setEditarExame(null)}
          onSalvar={(patch) => {
            atualizarDoc(editarExame.id, patch);
            toast("Exame atualizado.");
          }}
          onAvisou={() => {
            // Carimbo de quando o aviso saiu: a lista mostra "avisado" e ninguém
            // manda a mesma convocação duas vezes para a mesma pessoa.
            atualizarDoc(editarExame.id, { avisadoEm: new Date().toISOString() });
            toast("Agendamento salvo. Abrindo o WhatsApp…");
          }}
        />
      )}

      {/* Apagar exame pede confirmação: some da ficha do colaborador também. */}
      <ConfirmDialog
        aberto={!!apagarExame}
        onFechar={() => setApagarExame(null)}
        onConfirmar={() => {
          if (apagarExame) {
            removerDoc(apagarExame.id);
            toast("Exame apagado.");
          }
          setApagarExame(null);
        }}
        titulo="Apagar exame?"
        mensagem={
          apagarExame
            ? `${apagarExame.categoria} de ${d.nomeColab(apagarExame.colaboradorId)}${apagarExame.dataVencimento ? ` (vence ${formatDate(apagarExame.dataVencimento)})` : ""} será removido daqui e da ficha do colaborador. Não dá para desfazer.`
            : ""
        }
      />
    </div>
  );
}

// Corrigir um exame já lançado: tipo e datas. O anexo (quando existe) não é
// tocado aqui — para trocar o arquivo, use a ficha do colaborador.
function ModalEditarExame({
  doc, nome, telefone, empresa, outrosExames, onSalvar, onAvisou, onFechar,
}: {
  doc: { id: string; colaboradorId?: string | null; categoria: string; dataEmissao?: string | null; dataVencimento?: string | null; agendadoPara?: string | null; clinica?: string | null; localExame?: string | null };
  nome: string;
  telefone?: string | null;
  empresa?: string | null;
  /** Todos os exames da base — para avisar quando a edição criar uma linha igual. */
  outrosExames: readonly { id: string; colaboradorId?: string | null; categoria?: string | null; dataVencimento?: string | null }[];
  onSalvar: (patch: { categoria: string; dataEmissao: string | null; dataVencimento: string | null; agendadoPara: string | null; clinica: string | null; localExame: string | null }) => void;
  onAvisou: () => void;
  onFechar: () => void;
}) {
  const toast = useToast();
  const [categoria, setCategoria] = useState(doc.categoria);
  const [emissao, setEmissao] = useState((doc.dataEmissao ?? "").slice(0, 10));
  const [vencimento, setVencimento] = useState((doc.dataVencimento ?? "").slice(0, 10));
  const [agendado, setAgendado] = useState((doc.agendadoPara ?? "").slice(0, 16));
  const [clinica, setClinica] = useState(doc.clinica ?? "");
  const [local, setLocal] = useState(doc.localExame ?? "");
  const [obsAviso, setObsAviso] = useState("");

  const tel = telefoneWhatsApp(telefone);
  const mensagem = mensagemAgendamento({
    nome, tipo: categoria, quando: agendado, clinica, local, observacao: obsAviso, empresa,
  });

  /* Esta edição vai deixar a pessoa com duas linhas idênticas? Foi assim que
     nasceu a triplicata de 10/08: um ASO virou "Exame Periódico" e outro
     registro teve a data movida para a mesma — cada edição, sozinha, parecia
     inofensiva. O aviso é da hora de salvar, porque é onde dá para desistir. */
  const jaExiste = exameDuplicado(outrosExames, {
    id: doc.id, colaboradorId: doc.colaboradorId, categoria, dataVencimento: vencimento,
  });
  /* Guarda QUAL conflito foi confirmado, não um simples "já confirmei". Com um
     booleano, depois do primeiro aviso a pessoa podia trocar a data para OUTRA
     que também colide e gravar sem aviso nenhum — a trava valia uma vez só por
     abertura do modal. */
  const [duplicataConfirmada, setDuplicataConfirmada] = useState<string | null>(null);
  const chaveDuplicata = `${categoria}|${vencimento}`;
  const precisaConfirmar = !!jaExiste && duplicataConfirmada !== chaveDuplicata;

  const salvar = () => {
    // Vencimento antes da emissão quase sempre é dedo trocado — e deixaria o
    // exame nascer "vencido" na lista.
    if (emissao && vencimento && vencimento < emissao) {
      toast("O vencimento não pode ser antes da emissão.", "erro");
      return;
    }
    /* Avisa, não impede: 2ª via e exame refeito são motivos legítimos. O
       primeiro clique explica, o segundo grava — sem tirar a decisão de quem
       está olhando a ficha. */
    if (precisaConfirmar) {
      setDuplicataConfirmada(chaveDuplicata);
      toast(`${nome} já tem outro “${categoria}” vencendo neste mesmo dia. Clique em Salvar de novo para gravar assim mesmo.`, "erro");
      return;
    }
    try {
    onSalvar({
      categoria, dataEmissao: emissao || null, dataVencimento: vencimento || null,
      agendadoPara: agendado || null, clinica: clinica.trim() || null, localExame: local.trim() || null,
    });
    onFechar();
    } catch { toast("Não foi possível salvar o exame. Revise a conexão e tente novamente; os campos foram mantidos.", "erro"); }
  };

  // Grava ANTES de abrir o WhatsApp: se a pessoa mandar a mensagem e o
  // agendamento não estiver salvo, o combinado existe só na conversa dela.
  const avisar = () => {
    if (emissao && vencimento && vencimento < emissao) return toast("O vencimento não pode ser antes da emissão.", "erro");
    if (!tel) return toast("Este colaborador não tem um telefone válido no cadastro.", "erro");
    if (!agendado) return toast("Informe a data e a hora antes de avisar.", "erro");
    /* Este botão TAMBÉM grava. Sem a mesma trava, bastava usar "Salvar e avisar"
       em vez de "Salvar" para criar a linha duplicada sem nenhum aviso — uma
       trava que só cobre um dos dois caminhos de gravação não trava nada. */
    if (precisaConfirmar) {
      setDuplicataConfirmada(chaveDuplicata);
      toast(`${nome} já tem outro “${categoria}” vencendo neste mesmo dia. Clique de novo para gravar assim mesmo.`, "erro");
      return;
    }
    try {
    onSalvar({
      categoria, dataEmissao: emissao || null, dataVencimento: vencimento || null,
      agendadoPara: agendado || null, clinica: clinica.trim() || null, localExame: local.trim() || null,
    });
    onAvisou();
    window.open(linkWhatsApp(tel, mensagem), "_blank", "noopener,noreferrer");
    onFechar();
    } catch { toast("Não foi possível salvar o exame. Os campos foram mantidos para tentar novamente.", "erro"); }
  };

  return (
    <Modal
      aberto
      onFechar={onFechar}
      titulo="Exame e agendamento"
      descricao={nome}
      largura="max-w-md"
      rodape={
        <>
          <button className="btn-outline" onClick={onFechar}>Cancelar</button>
          <button
            className="btn-outline text-green-700"
            onClick={avisar}
            disabled={!tel || !agendado}
            title={!tel ? "Sem telefone válido no cadastro" : !agendado ? "Informe a data e a hora" : "Salva e abre a conversa com o texto pronto"}
          >
            <MessageCircle className="h-4 w-4" /> Salvar e avisar no WhatsApp
          </button>
          <button className="btn-primary" onClick={salvar}><CheckCircle2 className="h-4 w-4" /> Salvar</button>
        </>
      }
    >
      <div className="space-y-3">
        <Campo label="Tipo">
          <Select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {CATEGORIAS_SST.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Emissão"><Input type="date" value={emissao} onChange={(e) => setEmissao(e.target.value)} /></Campo>
          <Campo label="Vencimento"><Input type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} /></Campo>
        </div>

        {/* Agendamento: onde e quando a pessoa deve comparecer. Combinado por
            telefone com a clínica, isso vivia só na cabeça de quem marcou —
            quando o colaborador ligava perguntando, ninguém sabia responder. */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <CalendarClock className="h-3.5 w-3.5" /> Agendamento
          </p>
          <div className="space-y-3">
            <Campo label="Data e hora">
              <Input type="datetime-local" value={agendado} onChange={(e) => setAgendado(e.target.value)} />
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo label="Clínica / empresa">
                <Input value={clinica} onChange={(e) => setClinica(e.target.value)} placeholder="Ex.: Clínica Vida" />
              </Campo>
              <Campo label="Local">
                <Input value={local} onChange={(e) => setLocal(e.target.value)} placeholder="Ex.: Av. Brasil, 100 — Centro" />
              </Campo>
            </div>
            <Campo label="Observação para o colaborador (opcional)">
              <Input value={obsAviso} onChange={(e) => setObsAviso(e.target.value)} placeholder="Ex.: comparecer em jejum de 8h" />
            </Campo>
          </div>

          {/* A mensagem aparece ANTES de enviar. Botão que abre o WhatsApp com
              um texto que ninguém leu é como assinar sem ler. */}
          {agendado && (
            <div className="mt-3 rounded-lg border border-slate-200 bg-white p-2.5">
              <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">Mensagem que será enviada</p>
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-600">{mensagem}</pre>
              {!tel && (
                <p className="mt-2 text-[11px] text-red-600">
                  Sem telefone válido no cadastro de {nome} — preencha o telefone na ficha para poder avisar.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ---------- Certificações de NR por colaborador (quem tem o quê + validade) ----------
function AbaCertificacoesNR() {
  const hoje = useHoje();
  const sessao = useSessao();
  const d = useDominio();
  const toast = useToast();
  const { items, criar, atualizar, remover } = useColecao("certificacoesNr");
  const gere = podeGerir(sessao);
  const FORM_VAZIO = { colaboradorId: "", nr: CATALOGO_NR[0].codigo, dataTreinamento: "", cargaHoraria: "", instituicao: "" };
  const [novo, setNovo] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(FORM_VAZIO);
  const [excluindoCert, setExcluindoCert] = useState<(typeof items)[number] | null>(null);

  const escopo = useMemo(
    // Mesma régua da aba de Exames: `noQuadro` (antes filtrava só por
    // `statusId` e deixava passar quem tinha data de desligamento) e sem a
    // direção, que não entra em lista de colaborador.
    () => colaboradoresVisiveis(sessao, d.colaboradores).filter((c) => !c.ehDirecao && noQuadro(c)),
    [sessao, d.colaboradores],
  );
  const idsVisiveis = useMemo(() => new Set(escopo.map((c) => c.id)), [escopo]);
  const certs = useMemo(() => items.filter((c) => idsVisiveis.has(c.colaboradorId)), [items, idsVisiveis]);

  /* Os NÚMEROS olham só o que vale hoje. Renovar um treinamento não apaga o
     anterior (o histórico é a prova de que a pessoa fez o curso na época), mas
     o contador olhava TODAS as linhas — então o certificado velho seguia sendo
     cobrado para sempre e o painel dizia que havia risco onde a pessoa está em
     dia. Ver lib/nrVigente. */
  const { vigentes, substituidas } = useMemo(() => separarVigentes(certs), [certs]);
  const idsSubstituidas = useMemo(() => new Set(substituidas.map((c) => c.id)), [substituidas]);

  const total = vigentes.length;
  const vencidas = vigentes.filter((c) => situacaoDoc(c.dataValidade, hoje) === "Vencido").length;
  const aVencer = vigentes.filter((c) => situacaoDoc(c.dataValidade, hoje) === "A vencer").length;
  const validas = vigentes.filter(c => situacaoDoc(c.dataValidade, hoje) === "Válido").length;
  const semValidade = vigentes.filter(c => situacaoDoc(c.dataValidade, hoje) === "Sem validade informada").length;

  // Os números vêm da mesma listagem de NRs logo abaixo, então clicar filtra a listagem.
  const [foco, setFoco] = useState<Situacao | null>(null);
  const alternarFoco = (s: Situacao) => setFoco((atual) => (atual === s ? null : s));
  const certsVisiveis = useMemo(
    () => (foco ? vigentes.filter((c) => situacaoDoc(c.dataValidade, hoje) === foco) : certs),
    [certs, vigentes, foco, hoje],
  );

  // Agrupa por NR (na ordem do catálogo), do vencimento mais próximo ao mais distante.
  const porNR = useMemo(() => {
    const m = new Map<string, typeof certs>();
    for (const c of certsVisiveis) { const arr = m.get(c.nr) ?? []; arr.push(c); m.set(c.nr, arr); }
    const ord = (s?: string | null) => { const dd = dias(s); return isNaN(dd) ? Number.POSITIVE_INFINITY : dd; };
    return CATALOGO_NR.filter((nr) => m.has(nr.codigo)).map((nr) => ({
      nr,
      itens: (m.get(nr.codigo) ?? []).slice().sort((a, b) => ord(a.dataValidade) - ord(b.dataValidade)),
    }));
  }, [certsVisiveis]);

  const abrirNovo = () => {
    setEditId(null);
    setForm(FORM_VAZIO);
    setNovo(true);
  };

  const abrirEdicao = (c: (typeof items)[number]) => {
    setEditId(c.id);
    setForm({
      colaboradorId: c.colaboradorId,
      nr: c.nr,
      dataTreinamento: c.dataTreinamento ?? "",
      cargaHoraria: c.cargaHoraria != null ? String(c.cargaHoraria) : "",
      instituicao: c.instituicao ?? "",
    });
    setNovo(true);
  };

  const fecharModal = () => {
    setNovo(false);
    setEditId(null);
    setForm(FORM_VAZIO);
  };

  const salvar = () => {
    if (!form.colaboradorId || !form.dataTreinamento) { toast("Selecione o colaborador e a data do treinamento.", "erro"); return; }
    if (!parseData(form.dataTreinamento)) { toast("Informe uma data de treinamento válida.", "erro"); return; }
    /* Treinamento no FUTURO não existe: a validade é contada a partir dele, e
       uma data adiante deixaria o certificado "válido" por anos sem ninguém ter
       feito o curso. O modal de exame já barra data incoerente; este não
       barrava nada. */
    if (form.dataTreinamento > diaLocalISO(new Date())) {
      toast("A data do treinamento não pode ser no futuro.", "erro");
      return;
    }
    const cargaHoraria = form.cargaHoraria.trim() ? Number(form.cargaHoraria) : undefined;
    if (cargaHoraria !== undefined && (!Number.isFinite(cargaHoraria) || cargaHoraria < 0)) {
      toast("Informe uma carga horária válida, maior ou igual a zero.", "erro");
      return;
    }
    const payload = {
      colaboradorId: form.colaboradorId,
      nr: form.nr,
      dataTreinamento: form.dataTreinamento,
      dataValidade: calcularValidadeNR(form.dataTreinamento, form.nr),
      cargaHoraria,
      instituicao: form.instituicao.trim() || undefined,
    };
    if (editId) {
      atualizar(editId, payload);
      toast(`Certificação ${form.nr} atualizada para ${d.nomeColab(form.colaboradorId)}.`);
    } else {
      criar(payload);
      toast(`Certificação ${form.nr} registrada para ${d.nomeColab(form.colaboradorId)}.`);
    }
    fecharModal();
  };

  const validadePrevista = form.dataTreinamento ? calcularValidadeNR(form.dataTreinamento, form.nr) : null;

  // Veio do aviso "NR vencida" na ficha do colaborador (navigate com state):
  // abre direto a renovação daquela certificação em vez de largar o usuário na
  // lista para procurar a linha.
  const { state } = useLocation() as { state?: { renovarNr?: string } };
  const pedidoNr = state?.renovarNr;
  useEffect(() => {
    if (!pedidoNr || !gere) return;
    const alvo = items.find((x) => x.id === pedidoNr);
    if (alvo) abrirEdicao(alvo);
    // Limpa o state para um F5 não reabrir o modal.
    window.history.replaceState({}, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidoNr]);

  return (
    <div>
      <div className="mb-4 rh-stats">
        <StatCard label="Sem validade" value={semValidade} icon={<Clock className="h-5 w-5" />} onClick={() => alternarFoco("Sem validade informada")} ativo={foco === "Sem validade informada"} />
        <StatCard label="Certificações" value={total ? total : "Sem registro"} icon={<Award className="h-5 w-5" />} accent={total ? "brand" : "amber"} onClick={() => setFoco(null)} ativo={foco === null} title="Mostrar todas as certificações" />
        <StatCard label="Válidas" value={validas} icon={<CheckCircle2 className="h-5 w-5" />} accent={validas ? "green" : "amber"} onClick={() => alternarFoco("Válido")} ativo={foco === "Válido"} title="Ver só as certificações válidas" />
        <StatCard label="A vencer" value={aVencer} hint={`em até ${JANELA_ALERTA_DIAS} dias`} icon={<Clock className="h-5 w-5" />} accent="amber" onClick={() => alternarFoco("A vencer")} ativo={foco === "A vencer"} title="Ver só as certificações a vencer" />
        <StatCard label="Vencidas" value={vencidas} icon={<AlertTriangle className="h-5 w-5" />} accent={vencidas ? "red" : "brand"} onClick={() => alternarFoco("Vencido")} ativo={foco === "Vencido"} title="Ver só as certificações vencidas" />
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="NRs por colaborador"
          subtitle="Certificações registradas e vencimentos · histórico preservado"
          icon={<Award className="h-[18px] w-[18px]" />}
          action={gere ? <button className="btn-outline h-8 px-3 py-0 text-xs" onClick={abrirNovo}><Plus className="h-4 w-4" /> Registrar NR</button> : undefined}
        />
        <CardBody className="space-y-3">
          {porNR.length === 0 ? (
            /* Clicar no card "A vencer" com 0 esvazia a listagem: sem este aviso a tela
               dizia que não havia NR cadastrada e escondia as certificações vencidas. */
            <EmptyState
              title={foco ? "Nenhuma certificação neste filtro" : "Nenhuma certificação registrada"}
              description={foco ? "Clique de novo no cartão para ver todas as certificações." : "Cadastre quais colaboradores fizeram cada NR e a validade."}
              icon={<Award className="h-8 w-8" />}
            />
          ) : (
            porNR.map(({ nr, itens }) => (
              <div key={nr.codigo} className="rounded-xl border border-slate-200">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-2.5">
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-brand-ink">{nr.codigo}</span>
                    <span className="ml-2 text-xs text-slate-500">{nr.nome}</span>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">
                    {itens.length} registro(s){nr.validadeMeses ? ` · validade ${nr.validadeMeses} meses` : " · sem validade fixa"}
                  </span>
                </div>
                <ul className="divide-y divide-slate-50">
                  {itens.map((c) => {
                    const sit = situacaoDoc(c.dataValidade, hoje);
                    return (
                      <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                        <LinkFicha id={c.colaboradorId} className="flex min-w-0 items-center gap-3">
                          <Avatar nome={d.nomeColab(c.colaboradorId)} foto={d.fotoColab(c.colaboradorId)} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-700">{d.nomeColab(c.colaboradorId)}</p>
                            <p className="text-xs text-slate-400">
                              Treinado em {formatDate(c.dataTreinamento)}
                              {c.dataValidade ? ` · vence ${formatDate(c.dataValidade)}` : " · sem validade fixa"}
                              {c.instituicao ? ` · ${c.instituicao}` : ""}
                            </p>
                          </div>
                        </LinkFicha>
                        <div className="flex shrink-0 items-center gap-2">
                          {/* Substituída = há um treinamento MAIS NOVO da mesma
                              NR para esta pessoa. Fica na lista porque é
                              histórico, mas não pode aparecer como "Vencido" —
                              senão parece cobrança de algo já resolvido. */}
                          {idsSubstituidas.has(c.id) ? (
                            <Badge variant="neutral">Substituída</Badge>
                          ) : (
                            <Badge variant={VARIANTE_SITUACAO[sit]}>{sit}</Badge>
                          )}
                          {gere && (
                            <>
                              <button className="btn-ghost p-1.5 text-slate-400 hover:text-brand" onClick={() => abrirEdicao(c)} aria-label="Editar">
                                <Pencil className="h-4 w-4" />
                              </button>
                              {/* Pergunta antes: a lixeira fica colada no lápis
                                  e apagar certificação de NR é irreversível —
                                  é a prova de que a pessoa pode operar. */}
                              <button className="btn-ghost p-1.5 text-slate-400 hover:text-red-600"
                                onClick={() => setExcluindoCert(c)}
                                aria-label={`Remover a ${c.nr} de ${d.nomeColab(c.colaboradorId)}`}>
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </CardBody>
      </Card>

      {gere && (
        <Modal
          aberto={novo}
          onFechar={fecharModal}
          titulo={editId ? "Editar certificação de NR" : "Registrar certificação de NR"}
          descricao="Vincula uma NR a um colaborador; a validade é calculada automaticamente."
          rodape={
            <>
              <button className="btn-outline" onClick={fecharModal}>Cancelar</button>
              <button className="btn-primary" onClick={salvar}>{editId ? <><Pencil className="h-4 w-4" /> Salvar</> : <><Plus className="h-4 w-4" /> Salvar</>}</button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Colaborador" obrigatorio className="sm:col-span-2">
              <Select value={form.colaboradorId} onChange={(e) => setForm((f) => ({ ...f, colaboradorId: e.target.value }))}>
                <option value="">Selecione…</option>
                {escopo.slice().sort((a, b) => a.nome.localeCompare(b.nome)).map((c) => (
                  <option key={c.id} value={c.id}>{c.nome} · {d.nomeCargo(c)}</option>
                ))}
              </Select>
            </Campo>
            <Campo label="Norma (NR)" obrigatorio>
              <Select value={form.nr} onChange={(e) => setForm((f) => ({ ...f, nr: e.target.value }))}>
                {CATALOGO_NR.map((nr) => <option key={nr.codigo} value={nr.codigo}>{nr.codigo} — {nr.nome}</option>)}
              </Select>
            </Campo>
            <Campo label="Data do treinamento" obrigatorio>
              <Input type="date" value={form.dataTreinamento} onChange={(e) => setForm((f) => ({ ...f, dataTreinamento: e.target.value }))} />
            </Campo>
            <Campo label="Carga horária (h)">
              <Input type="number" min={0} value={form.cargaHoraria} onChange={(e) => setForm((f) => ({ ...f, cargaHoraria: e.target.value }))} placeholder="Ex.: 8" />
            </Campo>
            <Campo label="Instituição">
              <Input value={form.instituicao} onChange={(e) => setForm((f) => ({ ...f, instituicao: e.target.value }))} placeholder="Ex.: SENAI" />
            </Campo>
            <p className="text-xs text-slate-500 sm:col-span-2">
              {validadePrevista ? <>Validade prevista: <span className="font-medium text-slate-700">{formatDate(validadePrevista)}</span> ({nomeNR(form.nr)}).</> : "Esta NR não tem validade fixa (reciclagem conforme necessidade)."}
            </p>
          </div>
        </Modal>
      )}

      <ConfirmDialog
        aberto={!!excluindoCert}
        onFechar={() => setExcluindoCert(null)}
        onConfirmar={() => {
          if (!excluindoCert) return;
          remover(excluindoCert.id);
          toast("Certificação removida.");
          setExcluindoCert(null);
        }}
        titulo="Remover certificação de NR"
        mensagem={
          excluindoCert ? (
            <>
              Remover a <span className="font-medium text-slate-700">{excluindoCert.nr}</span> de{" "}
              <span className="font-medium text-slate-700">{d.nomeColab(excluindoCert.colaboradorId)}</span>?
              {" "}É a prova de que ela pode operar — se for renovação, lance o treinamento novo em vez de
              apagar este. Esta ação não pode ser desfeita.
            </>
          ) : (
            ""
          )
        }
      />
    </div>
  );
}
