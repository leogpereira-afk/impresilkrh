import { abrirAnexoEmNovaAba } from "@/lib/abrirArquivo";
import { useAbaNaUrl } from "@/lib/useAbaNaUrl";
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FileText, ShieldCheck, FolderOpen, Upload, ExternalLink, Download, Plus, Trash2, Pencil, Search, ListChecks } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { Tabs } from "@/components/ui/tabs";
import Pops from "./Pops";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { Campo, Input, Select } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/misc";
import { RichContent } from "@/components/ui/rich";
import { useToast } from "@/components/ui/toast";
import { obter, useColecao } from "@/lib/store";
import { putBlob, getBlob, delBlob } from "@/lib/blobstore";
import { enviarArquivoComResultado, buscarArquivoNuvem } from "@/lib/sync";
import { chaveAnexoLocal, versaoAnexo } from "@/lib/versaoAnexo";
import { executarEdicaoLocal } from "@/lib/armazemLocal";
import { contextoDoUsuario } from "@/lib/armazenamentoUsuario";
import { useSessao } from "@/lib/session";
import { ehRH } from "@/lib/rbac";
import { formatDate } from "@/lib/format";
import type { DocumentoInstitucional, ArquivoRepositorio } from "@/data/types";
import { AvisoIdentidadeVelha } from "@/components/documentos/aviso-identidade";

export default function Documentos() {
  const [aba, mudarAba] = useAbaNaUrl("documentos:aba", ["institucionais", "repositorio", "pops"], "institucionais");
  return (
    <div>
      <PageHeader
        title="Documentos e procedimentos"
        description="Políticas, código de ética, materiais oficiais e repositório institucional."
      />

      <Tabs ativa={aba} aoMudar={mudarAba}
        abas={[
          {
            id: "institucionais",
            label: "Documentos Institucionais",
            icon: <FileText className="h-4 w-4" />,
            conteudo: <DocumentosInstitucionais />,
          },
          {
            id: "repositorio",
            label: "Repositório",
            icon: <FolderOpen className="h-4 w-4" />,
            conteudo: <Repositorio />,
          },
          {
            // Os POPs tinham tela pronta, com conteúdo, e NENHUM link no
            // sistema chegava até ela — só digitando o endereço.
            id: "pops",
            label: "Procedimentos (POPs)",
            icon: <ListChecks className="h-4 w-4" />,
            conteudo: <Pops comoAba />,
          },
        ]}
      />
    </div>
  );
}

/* ============================ Documentos Institucionais ============================ */
/* Conteúdo institucional original — preservado integralmente.                        */

function DocumentosInstitucionais() {
  const { items } = useColecao("institucionais");

  // Documentos institucionais (SST tem página própria — excluído aqui).
  const grupos = useMemo(() => {
    const visiveis = items.filter((d) => d.categoria !== "SST");
    const mapa = new Map<string, DocumentoInstitucional[]>();
    for (const d of visiveis) {
      const arr = mapa.get(d.categoria) ?? [];
      arr.push(d);
      mapa.set(d.categoria, arr);
    }
    return [...mapa.entries()]
      .map(([categoria, docs]) => ({
        categoria,
        docs: [...docs].sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR")),
      }))
      .sort((a, b) => a.categoria.localeCompare(b.categoria, "pt-BR"));
  }, [items]);

  if (grupos.length === 0) {
    return (
      <EmptyState
        title="Nenhum documento institucional cadastrado"
        description="Os documentos oficiais da empresa aparecerão aqui."
        icon={<FileText className="h-8 w-8" />}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Missão, visão e valores de 23/09 no Código de Ética: aviso + botão (só RH). */}
      <AvisoIdentidadeVelha />
      {grupos.map((grupo) => (
        <section key={grupo.categoria}>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand">
            <span className="h-3 w-0.5 rounded-full bg-gold" />
            {grupo.categoria}
          </h2>
          <div className="space-y-3">
            {grupo.docs.map((doc) => (
              <DocumentoCard key={doc.id} doc={doc} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function DocumentoCard({ doc }: { doc: DocumentoInstitucional }) {
  const ehEtica = doc.categoria === "Código de Ética";
  return (
    <Card idPersistencia={`doc-inst:${doc.id}`}>
      <CardHeader
        title={doc.titulo}
        subtitle={doc.descricao}
        icon={
          ehEtica ? (
            <ShieldCheck className="h-[18px] w-[18px]" />
          ) : (
            <FileText className="h-[18px] w-[18px]" />
          )
        }
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Badge variant="info">{doc.categoria}</Badge>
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

        {ehEtica && (
          <div className="mt-3 border-t border-slate-100 pt-3">
            <Link to="/aceites" className="btn-outline">
              <ShieldCheck className="h-4 w-4" /> Ir para aceite eletrônico
            </Link>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

/* ============================ Repositório (Módulo G) ============================ */

const CATEGORIAS_REPOSITORIO = [
  "Política",
  "Manual",
  "Formulário",
  "Comunicado",
  "Outro",
] as const;

const VARIANTE_CATEGORIA: Record<string, "info" | "gold" | "success" | "warning" | "neutral"> = {
  Política: "info",
  Manual: "gold",
  Formulário: "success",
  Comunicado: "warning",
  Outro: "neutral",
};

function formatarBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Há arquivo anexado? (novo no IndexedDB ou legado inline)
function temAnexo(arq: { arquivoEmBlob?: boolean; arquivoDataUrl?: string | null }): boolean {
  return !!arq.arquivoEmBlob || !!arq.arquivoDataUrl;
}

// Filtro que os cartões de resumo aplicam à listagem (null = tudo).
type FocoRepositorio = { tipo: "anexo" } | { tipo: "categoria"; nome: string } | null;

// Dispara o download de um arquivo (data URL) criando um <a> temporário.
function baixar(dataUrl: string, nome: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function Repositorio() {
  const sessao = useSessao();
  const toast = useToast();
  const podeGerir = ehRH(sessao);
  const { items, criar, atualizar, remover } = useColecao("repositorio");
  const [busca, setBusca] = useState("");
  const [novo, setNovo] = useState(false);
  const [editar, setEditar] = useState<ArquivoRepositorio | null>(null);
  const [excluir, setExcluir] = useState<ArquivoRepositorio | null>(null);
  // Filtro acionado pelos cartões do topo — soma-se à busca.
  const [foco, setFoco] = useState<FocoRepositorio>(null);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return items.filter((a) => {
      if (q && !a.nome.toLowerCase().includes(q) && !a.categoria.toLowerCase().includes(q)) return false;
      if (foco?.tipo === "anexo") return temAnexo(a);
      if (foco?.tipo === "categoria") return a.categoria === foco.nome;
      return true;
    });
  }, [items, busca, foco]);

  // Agrupa por categoria, preservando a ordem das 5 categorias conhecidas e
  // anexando ao final eventuais categorias fora da lista.
  const grupos = useMemo(() => {
    const mapa = new Map<string, ArquivoRepositorio[]>();
    for (const a of filtrados) {
      const arr = mapa.get(a.categoria) ?? [];
      arr.push(a);
      mapa.set(a.categoria, arr);
    }
    const ordem = [
      ...CATEGORIAS_REPOSITORIO,
      // Categorias que nao estao na lista padrao entram depois, em ordem de chegada.
      ...[...mapa.keys()].filter((k) => !(CATEGORIAS_REPOSITORIO as readonly string[]).includes(k)),
    ];
    return ordem
      .filter((cat) => mapa.has(cat))
      .map((categoria) => ({
        categoria,
        arquivos: [...(mapa.get(categoria) ?? [])].sort((a, b) =>
          a.nome.localeCompare(b.nome, "pt-BR"),
        ),
      }));
  }, [filtrados]);

  const porCategoria = useMemo(() => {
    const c = new Map<string, number>();
    for (const a of items) c.set(a.categoria, (c.get(a.categoria) ?? 0) + 1);
    return c;
  }, [items]);

  const totalCategorias = porCategoria.size;
  const comArquivo = items.filter((a) => temAnexo(a)).length;
  // Categoria mais numerosa — alimenta o cartão e o filtro que ele aciona.
  const maiorCategoria = useMemo(
    () => [...porCategoria.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? null,
    [porCategoria],
  );

  const resolver = async (arq: ArquivoRepositorio): Promise<string | null> => {
    if (!arq.arquivoEmBlob) return arq.arquivoDataUrl ?? null;
    const contexto = contextoDoUsuario();
    const chave = chaveAnexoLocal(arq.id, arq.arquivoVersao);
    const local = await getBlob(chave);
    if (contexto !== contextoDoUsuario()) return null;
    // Um anexo pendente pertence ao computador em que foi gravado.
    if (arq.arquivoNaNuvem === false || (arq.arquivoNaNuvem == null && local)) return local;
    if (arq.arquivoVersao && local) return local;
    if (!navigator.onLine) return local;
    const remoto = await buscarArquivoNuvem(`doc:${arq.id}`);
    if (contexto !== contextoDoUsuario()) return null;
    if (!remoto) {
      if (local) toast("A nuvem está indisponível. Abrindo a cópia deste computador.", "info");
      return local;
    }
    if (arq.arquivoVersao && await versaoAnexo(remoto) !== arq.arquivoVersao) return null;
    if (contexto !== contextoDoUsuario()) return null;
    await putBlob(chave, remoto);
    return contexto === contextoDoUsuario() ? remoto : null;
  };

  const gravarArquivo = async (meta: Partial<ArquivoRepositorio>, dataUrl: string | null, existente?: string) => {
    const contexto = contextoDoUsuario();
    const gravar = (operacao: () => void) => executarEdicaoLocal(() => {
      if (contexto !== contextoDoUsuario()) throw new Error("A sessão mudou. Abra o documento novamente.");
      operacao();
    });
    if (!dataUrl) {
      await gravar(() => {
        if (existente) atualizar(existente, meta);
        else criar({ ...meta, arquivoDataUrl: null, arquivoEmBlob: false });
      });
      return true;
    }
    const id = existente ?? `repositorio-${crypto.randomUUID()}`;
    const versao = await versaoAnexo(dataUrl);
    if (contexto !== contextoDoUsuario()) return false;
    const chave = chaveAnexoLocal(id, versao);
    const anterior = obter("repositorio").find(item => item.id === id);
    const ok = await putBlob(chave, dataUrl);
    if (contexto !== contextoDoUsuario()) return false;
    if (!ok) {
      if (!existente && dataUrl.length < 1_200_000) {
        await gravar(() => criar({ ...meta, id, arquivoDataUrl: dataUrl, arquivoEmBlob: false }));
        return true;
      }
      toast("Não foi possível guardar o arquivo (armazenamento indisponível).", "erro");
      return false;
    }
    const dados = { ...meta, arquivoVersao: versao, arquivoDataUrl: null, arquivoEmBlob: true, arquivoNaNuvem: false, arquivoPendencia: null };
    await gravar(() => {
      if (existente) {
        const atual = obter("repositorio").find(item => item.id === id);
        if (!atual || atual.arquivoVersao !== anterior?.arquivoVersao) throw new Error("O documento mudou. Abra a versão atual antes de substituir o arquivo.");
        atualizar(id, dados);
      } else criar({ ...dados, id });
    });
    if (contexto !== contextoDoUsuario()) return false;
    if (anterior?.arquivoEmBlob && anterior.arquivoVersao !== versao) {
      void delBlob(chaveAnexoLocal(id, anterior.arquivoVersao));
    }
    const resultado = await enviarArquivoComResultado(`doc:${id}`, dataUrl);
    if (contexto !== contextoDoUsuario()) return false;
    if (resultado !== "pendente") await gravar(() => {
      const atual = obter("repositorio").find(item => item.id === id);
      if (atual?.arquivoVersao !== versao || atual.arquivoNaNuvem) return;
      if (resultado === "enviado") atualizar(id, { arquivoNaNuvem: true, arquivoPendencia: null });
      else atualizar(id, { arquivoPendencia: resultado });
    });
    return true;
  };

  const abrir = async (arq: ArquivoRepositorio) => {
    await abrirAnexoEmNovaAba(() => resolver(arq), mensagem => toast(mensagem, "erro"), arq.nome);
  };

  const baixarArquivo = async (arq: ArquivoRepositorio) => {
    const dataUrl = await resolver(arq);
    if (!dataUrl) {
      toast("Arquivo indisponível neste computador. Confira a sincronização no computador de origem.", "info");
      return;
    }
    baixar(dataUrl, arq.arquivoNome ?? arq.nome);
  };

  const confirmarExclusao = async () => {
    if (!excluir) return;
    if (excluir.arquivoEmBlob) await delBlob(chaveAnexoLocal(excluir.id, excluir.arquivoVersao)); // remove o blob antes do metadado (evita órfão)
    remover(excluir.id);
    toast("Documento removido do repositório.");
    setExcluir(null);
  };

  return (
    <div className="space-y-4">
      {/* Resumo */}
      <div className="rh-stats">
        <StatCard
          label="Total de documentos"
          value={items.length}
          icon={<FolderOpen className="h-5 w-5" />}
          accent="brand"
          onClick={() => setFoco(null)}
          ativo={foco === null}
          title="Mostrar todos os documentos"
        />
        {/* Sem clique: "Categorias" conta tipos, não documentos — não há
            subconjunto único da listagem para filtrar por esse número. */}
        <StatCard
          label="Categorias"
          value={totalCategorias}
          hint="Tipos de documento ativos"
          icon={<FileText className="h-5 w-5" />}
          accent="gold"
        />
        <StatCard
          label="Com arquivo anexado"
          value={comArquivo}
          hint={`${items.length - comArquivo} sem anexo`}
          icon={<Upload className="h-5 w-5" />}
          accent="green"
          onClick={() => setFoco((atual) => (atual?.tipo === "anexo" ? null : { tipo: "anexo" }))}
          ativo={foco?.tipo === "anexo"}
          title="Ver só os documentos que têm arquivo anexado"
        />
        <StatCard
          label="Maior categoria"
          value={maiorCategoria ? maiorCategoria[0] : "—"}
          hint={maiorCategoria ? `${maiorCategoria[1]} documento(s)` : undefined}
          icon={<FileText className="h-5 w-5" />}
          accent="blue"
          onClick={
            maiorCategoria
              ? () =>
                  setFoco((atual) =>
                    atual?.tipo === "categoria" && atual.nome === maiorCategoria[0]
                      ? null
                      : { tipo: "categoria", nome: maiorCategoria[0] },
                  )
              : undefined
          }
          ativo={foco?.tipo === "categoria" && foco.nome === maiorCategoria?.[0]}
          title={maiorCategoria ? `Ver só os documentos de ${maiorCategoria[0]}` : undefined}
        />
      </div>

      {/* Barra de ações */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome ou categoria…"
            className="pl-9"
          />
        </div>
        {podeGerir && (
          <button className="btn-primary shrink-0" onClick={() => setNovo(true)}>
            <Plus className="h-4 w-4" /> Adicionar documento
          </button>
        )}
      </div>

      {/* Listagem por categoria */}
      {grupos.length === 0 ? (
        <EmptyState
          title={busca || foco ? "Nenhum documento encontrado" : "Repositório vazio"}
          description={
            busca
              ? "Tente ajustar os termos da busca."
              : foco
                ? "Clique de novo no cartão para ver todos os documentos."
                : "Os documentos institucionais aparecerão aqui."
          }
          icon={<FolderOpen className="h-8 w-8" />}
        />
      ) : (
        <div className="space-y-4">
          {grupos.map((grupo) => (
            <section key={grupo.categoria}>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand">
                <span className="h-3 w-0.5 rounded-full bg-gold" />
                {grupo.categoria}
                <Badge variant="neutral">{grupo.arquivos.length}</Badge>
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {grupo.arquivos.map((arq) => (
                  <ArquivoCard
                    key={arq.id}
                    arq={arq}
                    podeGerir={podeGerir}
                    onAbrir={() => abrir(arq)}
                    onBaixar={() => baixarArquivo(arq)}
                    onExcluir={() => setExcluir(arq)}
                    onEditar={() => setEditar(arq)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Era `{novo && ...}`: com `editar` preenchido e `novo` falso, o modal nem
          era montado — o lápis e o "Anexar arquivo" não abriam nada, sem erro. */}
      {(novo || !!editar) && (
        <NovoArquivoModal
          aberto={novo || !!editar}
          registro={editar}
          onFechar={() => { setNovo(false); setEditar(null); }}
          onCriar={gravarArquivo}
          onSalvar={(id, meta, dataUrl) => gravarArquivo(meta, dataUrl, id)}
        />
      )}
      <ConfirmDialog
        aberto={!!excluir}
        onFechar={() => setExcluir(null)}
        onConfirmar={confirmarExclusao}
        titulo="Remover documento"
        mensagem={
          <>
            Tem certeza que deseja remover{" "}
            <strong>{excluir?.nome}</strong> do repositório? Esta ação não pode ser
            desfeita.
          </>
        }
      />
    </div>
  );
}

function ArquivoCard({
  arq,
  podeGerir,
  onAbrir,
  onBaixar,
  onExcluir,
  onEditar,
}: {
  arq: ArquivoRepositorio;
  podeGerir: boolean;
  onAbrir: () => void;
  onBaixar: () => void;
  onExcluir: () => void;
  onEditar: () => void;
}) {
  const temArquivo = temAnexo(arq);
  return (
    <Card>
      <CardBody className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand">
          <FileText className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-slate-800">{arq.nome}</h3>
            <Badge variant={VARIANTE_CATEGORIA[arq.categoria] ?? "neutral"}>
              {arq.categoria}
            </Badge>
          </div>
          {arq.descricao && (
            <p className="mt-1 text-xs text-slate-500">{arq.descricao}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
            <span>Adicionado em {formatDate(arq.criadoEm)}</span>
            {arq.arquivoEmBlob && arq.arquivoNaNuvem === false && <span className="text-amber-700">{arq.arquivoPendencia === "conflito"
              ? "Há outra versão na nuvem. Confira a cópia no computador de origem antes de substituir o anexo."
              : arq.arquivoPendencia === "recusado"
                ? "Envio recusado. Confira o formato do arquivo e a permissão de envio."
                : "Arquivo pendente na nuvem. O envio será tentado pelo computador de origem."}</span>}
            {temArquivo && arq.arquivoNome && (
              <span className="truncate">
                {arq.arquivoNome} · {formatarBytes(arq.tamanhoBytes)}
              </span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {temArquivo ? (
              <>
                <button className="btn-outline" onClick={onAbrir}>
                  <ExternalLink className="h-4 w-4" /> Abrir arquivo
                </button>
                <button className="btn-outline" onClick={onBaixar}>
                  <Download className="h-4 w-4" /> Baixar
                </button>
              </>
            ) : podeGerir ? (
              /* Era o único estado da tela sem saída: cadastrar sem o PDF (ainda
                 não assinado) e nunca poder anexá-lo depois. */
              <button className="btn-outline" onClick={onEditar} title="Anexar o arquivo a este registro">
                <Upload className="h-4 w-4" /> Anexar arquivo
              </button>
            ) : (
              <span className="text-xs italic text-slate-400">Sem arquivo anexado</span>
            )}
          </div>
        </div>
        {podeGerir && (
          <div className="flex shrink-0 items-center">
            {/* Corrigir a categoria obrigava a apagar o registro (perdendo o
                anexo, o blob e a data) e refazer tudo. */}
            <button className="btn-ghost p-1.5 text-slate-400 hover:text-brand" onClick={onEditar} aria-label="Corrigir documento" title="Corrigir nome, categoria ou descrição">
              <Pencil className="h-4 w-4" />
            </button>
            <button className="btn-ghost p-1.5 text-slate-400 hover:text-red-600" onClick={onExcluir} aria-label="Remover documento">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

const MIME_POR_EXTENSAO: Record<string, string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  doc: "application/msword", xls: "application/vnd.ms-excel", ppt: "application/vnd.ms-powerpoint",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

function NovoArquivoModal({
  aberto,
  registro,
  onFechar,
  onCriar,
  onSalvar,
}: {
  aberto: boolean;
  /** Preenchido = correção do registro existente; nulo = documento novo. */
  registro?: ArquivoRepositorio | null;
  onFechar: () => void;
  onCriar: (item: Partial<ArquivoRepositorio>, dataUrl: string | null) => Promise<boolean>;
  onSalvar?: (id: string, item: Partial<ArquivoRepositorio>, dataUrl: string | null) => Promise<boolean>;
}) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [nome, setNome] = useState(registro?.nome ?? "");
  const [categoria, setCategoria] = useState<string>(registro?.categoria ?? CATEGORIAS_REPOSITORIO[0]);
  const [descricao, setDescricao] = useState(registro?.descricao ?? "");
  const [arquivo, setArquivo] = useState<{ nome: string; dataUrl: string; tamanho: number } | null>(
    null,
  );
  const [lendo, setLendo] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const onFile = (f: File) => {
    if (f.size > 10 * 1024 * 1024) {
      toast("Arquivo acima de 10 MB. Escolha um arquivo menor.", "erro");
      return;
    }
    const tipo = f.type || MIME_POR_EXTENSAO[f.name.split(".").pop()?.toLowerCase() ?? ""];
    if (!f.size || !/^(application\/(pdf|msword|vnd\.[a-zA-Z0-9.+-]+)|image\/(jpeg|png|webp))$/.test(tipo ?? "")) {
      toast("Selecione um PDF, documento do Office ou imagem JPG, PNG ou WebP com conteúdo.", "erro");
      return;
    }
    setLendo(true);
    const reader = new FileReader();
    reader.onload = () => {
      setArquivo({ nome: f.name, dataUrl: String(reader.result), tamanho: f.size });
      setLendo(false);
    };
    reader.onerror = () => {
      setLendo(false);
      toast("Não foi possível ler o arquivo. Tente novamente.", "erro");
    };
    reader.readAsDataURL(f.type ? f : f.slice(0, f.size, tipo));
  };

  const salvar = async () => {
    if (!nome.trim()) return toast("Informe o nome do documento.", "erro");
    if (lendo) return toast("Aguarde o anexo terminar de carregar.", "info");
    setSalvando(true);
    try {
      const dados: Partial<ArquivoRepositorio> = {
        nome: nome.trim(),
        categoria,
        descricao: descricao.trim() || undefined,
      };
      // Só mexe no anexo quando um arquivo novo foi escolhido — corrigir a
      // categoria não pode apagar o PDF que já estava lá.
      if (arquivo) { dados.arquivoNome = arquivo.nome; dados.tamanhoBytes = arquivo.tamanho; }
      const ok = registro && onSalvar
        ? await onSalvar(registro.id, dados, arquivo?.dataUrl ?? null)
        : await onCriar({ ...dados, arquivoNome: arquivo?.nome ?? null, tamanhoBytes: arquivo?.tamanho ?? null, criadoEm: new Date().toISOString() }, arquivo?.dataUrl ?? null);
      if (!ok) return;
      toast(registro ? "Documento atualizado." : "Documento adicionado ao repositório.");
      onFechar();
    } catch (erro) {
      toast(erro instanceof Error ? erro.message : "Não foi possível salvar o documento.", "erro");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Modal
      aberto={aberto}
      onFechar={onFechar}
      titulo={registro ? "Corrigir documento" : "Adicionar documento"}
      descricao="O arquivo é guardado no navegador (até 10 MB) e abre em nova aba."
      rodape={
        <>
          <button className="btn-outline" onClick={onFechar} disabled={salvando}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={salvar} disabled={salvando || lendo}>
            {salvando ? "Salvando…" : registro ? "Salvar alterações" : "Adicionar"}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <Campo label="Nome do documento" obrigatorio>
          <Input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: Política de Home Office"
          />
        </Campo>
        <Campo label="Categoria">
          <Select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {CATEGORIAS_REPOSITORIO.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </Select>
        </Campo>
        <Campo label="Descrição">
          <Input
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Breve descrição do conteúdo (opcional)"
          />
        </Campo>
        <div>
          <input
            ref={fileRef}
            type="file"
            accept={Object.keys(MIME_POR_EXTENSAO).map(ext => "." + ext).join(",")}
            className="hidden"
            onChange={(e) => { if (e.target.files?.[0]) onFile(e.target.files[0]); e.target.value = ""; }}
          />
          <button className="btn-outline w-full" onClick={() => fileRef.current?.click()} disabled={lendo}>
            <Upload className="h-4 w-4" />{" "}
            {lendo ? "Lendo arquivo…" : arquivo ? arquivo.nome : "Selecionar arquivo (≤ 10 MB)"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
