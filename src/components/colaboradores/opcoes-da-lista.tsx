/* CADASTRAR A OPÇÃO SEM SAIR DO CADASTRO.
 *
 * Pedido do Léo (28/09/2026), olhando o formulário da pessoa: "nas áreas
 * selecionáveis preciso conseguir cadastrar opções, ou saber o local onde
 * posso fazer isso lá em configurações, ou então no próprio card ter uma aba
 * de edição". As opções de Área, Cargo, Nível e Status sempre foram editáveis,
 * mas em Configurações do RH, e nada no cadastro dizia isso: quem não achava a
 * área certa ficava sem ter o que escolher.
 *
 * Área e Cargo podem ser criados e renomeados na ficha. Nível permite
 * renomear a opção existente, mantendo os códigos fixos N1 a N5. As demais
 * configurações continuam acessíveis em outra aba.
 *
 * Só o RH vê os botões: Configurações do RH é tela só do RH, e criar área ou
 * cargo muda a estrutura da empresa para todo mundo.
 *
 * DENTRO DE UM <label>. O Campo (components/ui/form) embrulha tudo num label,
 * e isso cobra dois cuidados (achados da revisão de 28/09/2026):
 *  - o nome que o leitor de tela anuncia no select viria do label INTEIRO,
 *    botões e painel juntos; por isso o select recebe o nome do campo em
 *    aria-label, que tem precedência;
 *  - clique numa parte "vazia" do label (o vão entre os botões, o fundo do
 *    painel) manda o foco para o select e tira o cursor do nome que se está
 *    digitando; esses cliques são barrados.
 */
import { cloneElement, isValidElement, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Pencil, Plus, Settings2 } from "lucide-react";
import { Input } from "@/components/ui/form";

export function OpcoesDaLista({
  children,
  nomeCampo,
  podeEditar,
  novoRotulo,
  listaRotulo,
  ondeEditar,
  onCriar,
  opcaoSelecionada,
  onEditar,
}: {
  /** O <Select> de sempre. */
  children: React.ReactElement;
  /** "Área", "Cargo"... vira o nome acessível do select. */
  nomeCampo: string;
  /** Falso para quem não é do RH: a lista aparece sozinha, sem botões. */
  podeEditar: boolean;
  /** "Nova área", "Novo cargo". Sem ele (e sem onCriar), não há "+". */
  novoRotulo?: string;
  /** "áreas", "status"... para os textos da engrenagem. */
  listaRotulo: string;
  /** Rota da lista completa em Configurações do RH. */
  ondeEditar: string;
  /** Cria a opção. Devolva uma mensagem para RECUSAR; nada para aceitar. */
  onCriar?: (nome: string) => string | void;
  opcaoSelecionada?: { id: string; nome: string };
  onEditar?: (id: string, nome: string) => string | void;
}) {
  const [editor, setEditor] = useState<"criar" | { id: string; nome: string } | null>(null);
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const gatilhoRef = useRef<HTMLButtonElement | null>(null);
  if (!podeEditar) return children;

  const select = isValidElement(children)
    ? cloneElement(children as React.ReactElement<{ "aria-label"?: string }>, { "aria-label": nomeCampo })
    : children;

  const rotuloEditar = "Editar " + nomeCampo.toLocaleLowerCase("pt-BR");
  const fechar = () => {
    setEditor(null);
    setNome("");
    setErro(null);
    requestAnimationFrame(() => gatilhoRef.current?.focus());
  };
  const abrir = (alvo: NonNullable<typeof editor>, gatilho: HTMLButtonElement) => {
    gatilhoRef.current = gatilho;
    setEditor(alvo);
    setNome(alvo === "criar" ? "" : alvo.nome);
    setErro(null);
  };
  const salvar = () => {
    if (!editor) return;
    const n = nome.trim().replace(/\s+/g, " ");
    if (!n) { setErro("Escreva o nome."); return; }
    try {
      const recusa = editor === "criar" ? onCriar?.(n) : onEditar?.(editor.id, n);
      if (recusa) { setErro(recusa); return; }
      fechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível salvar a opção.");
    }
  };

  return (
    <div>
      <div
        className="flex items-center gap-1.5"
        onClick={(e) => { if (e.target === e.currentTarget) e.preventDefault(); }}
      >
        <div className="min-w-0 flex-1">{select}</div>
        {onCriar && novoRotulo && (
          <button
            type="button"
            className="btn-outline h-[42px] w-[42px] shrink-0 p-0"
            title={`${novoRotulo}: cadastrar aqui mesmo`}
            aria-label={`${novoRotulo}: cadastrar aqui mesmo`}
            aria-expanded={editor === "criar"}
            onClick={(e) => editor === "criar" ? fechar() : abrir("criar", e.currentTarget)}
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
        {onEditar ? (
          <button
            type="button"
            className="btn-outline h-[42px] w-[42px] shrink-0 p-0"
            disabled={!opcaoSelecionada}
            title={opcaoSelecionada ? rotuloEditar : "Escolha uma opção para editar"}
            aria-label={rotuloEditar}
            aria-expanded={editor !== null && editor !== "criar"}
            onClick={(e) => { if (opcaoSelecionada) abrir(opcaoSelecionada, e.currentTarget); }}
          >
            <Pencil className="h-4 w-4" />
          </button>
        ) : (
          <Link
            to={ondeEditar}
            target="_blank"
            rel="noopener"
            className="btn-ghost h-[42px] w-[42px] shrink-0 p-0 text-slate-500"
            title={`Editar a lista de ${listaRotulo} em Configurações do RH (abre em outra aba)`}
            aria-label={`Editar a lista de ${listaRotulo} em Configurações do RH (abre em outra aba)`}
          >
            <Settings2 className="h-4 w-4" />
          </Link>
        )}
      </div>
      {editor && (
        // Clique no fundo do painel não é clique no label: não rouba o foco.
        // (Os botões e o campo recebem o clique antes; aqui só se cancela o
        // efeito do label, que é o que vem depois.)
        <div className="mt-1.5 rounded-lg border border-brand-100 bg-brand-50/40 p-2" onClick={(e) => e.preventDefault()}>
          {editor !== "criar" && (
            <p className="mb-1.5 text-xs text-slate-600">Alterar “{editor.nome}” em todos os cadastros vinculados.</p>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            <Input
              autoFocus
              value={nome}
              onChange={(e) => { setNome(e.target.value); setErro(null); }}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); salvar(); }
                // Escape desiste do nome novo, não do cadastro inteiro.
                if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar(); }
              }}
              placeholder={editor === "criar" ? novoRotulo : "Nome"}
              aria-label={editor === "criar" ? novoRotulo : "Nome de " + nomeCampo.toLocaleLowerCase("pt-BR")}
              className="min-w-0 flex-[1_1_9rem]"
            />
            <button type="button" className="btn-primary h-[42px] px-3" onClick={salvar}>{editor === "criar" ? "Criar" : "Salvar opção"}</button>
            <button type="button" className="btn-ghost h-[42px] px-3" onClick={fechar}>Cancelar</button>
          </div>
          {onEditar && (
            <Link to={ondeEditar} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()}
              className="mt-2 inline-block text-xs font-medium text-brand underline">
              Abrir configurações de {listaRotulo}
            </Link>
          )}
          {erro && <p role="alert" className="mt-1 text-xs text-red-600">{erro}</p>}
        </div>
      )}
    </div>
  );
}
