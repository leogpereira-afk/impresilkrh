import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { CAMPOS_FICHA, completudeDaFicha, preenchido, type Completude } from "@/lib/completudeCadastro";
import { UserMinus, Trash2, AlertTriangle } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Campo, Input, Select, Textarea } from "@/components/ui/form";
import { useColecao, obter, obterDinamico, removerEm } from "@/lib/store";
import { executarEdicaoLocal } from "@/lib/armazemLocal";
import { contextoDoUsuario } from "@/lib/armazenamentoUsuario";
import { erroDatasCadastro, erroContatosCadastro, camposEmConflito } from "@/lib/edicaoCadastro";
import { patchDoQueMudou } from "@/lib/patchDoQueMudou";
import { useDominio, enquadrar, noQuadro, faixaDefinida } from "@/lib/dominio";
import { useToast } from "@/components/ui/toast";
import { NIVEIS_RISCO, PERFIS_COMPORTAMENTAIS, HUMORES, ESTILOS_APRENDIZAGEM, EMPRESAS, CATEGORIAS_CNH, MODELOS_CAMISA, TAMANHOS_CAMISA, TAMANHOS_CALCA, NUMEROS_BOTA } from "@/lib/constants";
import { OpcoesDaLista } from "./opcoes-da-lista";
import { areaParaCriar, cargoParaCriar } from "@/lib/novaOpcao";
import { useSessao, obterSessao } from "@/lib/session";
import { ehRH } from "@/lib/rbac";
import { valorDigitado, dinheiroAmbiguo } from "@/lib/pontoFolha";
import { registrarMovimentacaoDeCarreira } from "@/lib/movimentacoes";
import { desligamentoDeHoje, avisoDoDesligamento, podeDesligar } from "@/lib/desligamento";
import { inventarioDaPessoa, resumoDoQueSome, exigeDigitarProva, provaConfere, impedimentoParaApagar, COLECOES_DA_PESSOA } from "@/lib/apagarColaborador";
import { retratoDaPessoa } from "@/lib/retratoDaPessoa";
import { registrarAcaoManual, emLote } from "@/lib/auditoria";
import { tiposContrato } from "@/lib/contratoFolha";
import type { Colaborador, ContatoEmergencia } from "@/data/types";

const POTENCIAIS = ["Baixo", "Médio", "Alto"];

// Validações de integridade (só barram quando o campo está PREENCHIDO — todos
// continuam opcionais). CPF confere os dois dígitos verificadores; e-mail usa um
// formato simples; salário não pode ser negativo.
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
const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
// Comparação de identidade: CPF só pelos dígitos; nome sem acento, sem caixa e
// sem espaço sobrando (senão "José  Silva" e "Jose Silva" viram duas pessoas).
const soDigitos = (v?: string | null) => (v ?? "").replace(/\D/g, "");
const normalizarNome = (v?: string | null) =>
  (v ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export function ColaboradorForm({
  aberto,
  onFechar,
  editar,
}: {
  aberto: boolean;
  onFechar: () => void;
  editar?: Colaborador | null;
}) {
  const toast = useToast();
  const [salvando, setSalvando] = useState(false);
  const d = useDominio();
  const { criar, atualizar, remover: removerColaborador } = useColecao("colaboradores");
  const { criar: criarMov } = useColecao("movimentacoes");
  const { criar: criarArea, atualizar: atualizarArea } = useColecao("areas");
  const { criar: criarCargo, atualizar: atualizarCargo } = useColecao("cargos");
  const { atualizar: atualizarNivel } = useColecao("niveis");
  const rh = ehRH(useSessao());

  const vazio: Partial<Colaborador> = {
    nome: "", areaId: "producao", statusId: "ativo", nivelId: "N1", qtdFilhos: 0,
    perfil: "COLABORADOR", valeTransporte: true,
  };
  const [form, setForm] = useState<Partial<Colaborador>>(editar ?? vazio);
  /* RETRATO DE ABERTURA, congelado no primeiro render.
     `editar` chega VIVO da loja: ColaboradorFicha passa `d.colabById.get(id)`,
     que é o mesmo objeto que `obter("colaboradores")` devolve. Comparar um com
     o outro era comparar o valor com ele mesmo — a trava de versão nunca
     disparava, e o `patchDoQueMudou` passava a comparar contra o registro JÁ
     atualizado pelo pull de 20s, gravando por cima do que a outra pessoa tinha
     acabado de mudar. Pelo Organograma a trava funcionava, porque lá o objeto
     vem de um state; pela ficha, não. */
  const [retrato] = useState<(Colaborador & { _rhRev?: number }) | null>(
    () => (editar ? (structuredClone(editar) as Colaborador & { _rhRev?: number }) : null),
  );
  const set = (patch: Partial<Colaborador>) => setForm((f) => ({ ...f, ...patch }));
  // O salário é guardado como TEXTO enquanto se digita e só vira número ao
  // salvar: assim "2.500," no meio da digitação não é lido como valor nenhum.
  const [salarioTxt, setSalarioTxt] = useState(editar?.salario != null ? String(editar.salario) : "");

  const filhos = form.filhos ?? [];
  const addFilho = () => setForm((f) => ({ ...f, filhos: [...(f.filhos ?? []), { nome: "" }] }));
  const removeFilho = (i: number) => setForm((f) => ({ ...f, filhos: (f.filhos ?? []).filter((_, j) => j !== i) }));
  const setFilho = (i: number, patch: Partial<{ nome: string; nascimento: string }>) =>
    setForm((f) => {
      const arr = [...(f.filhos ?? [])];
      arr[i] = { ...arr[i], ...patch };
      return { ...f, filhos: arr };
    });
  const setEmergencia = (patch: Partial<ContatoEmergencia>) =>
    setForm((f) => ({
      ...f,
      contatoEmergencia: { nome: "", parentesco: "", telefone: "", ...f.contatoEmergencia, ...patch },
    }));

  const cargosArea = useMemo(
    () => d.cargos.filter((c) => c.areaId === form.areaId),
    [d.cargos, form.areaId],
  );
  /* Só quem está no quadro pode ser escolhido como gestor ou padrinho — a lista
     vinha com a base INTEIRA e oferecia gente desligada, que ninguém quer
     apontar como chefe ou mentor. A ficha (ColaboradorFicha) já usava esta
     régua; este formulário tinha ficado para trás. */
  const noQuadroMenosEu = useMemo(
    () => d.colaboradores.filter((c) => c.id !== editar?.id && noQuadro(c)),
    [d.colaboradores, editar],
  );

  /* Quem JÁ ESTÁ gravado no campo continua na lista mesmo tendo saído. Sem esta
     exceção o <select> não acharia a option e exibiria a PRIMEIRA da lista,
     enquanto o dado gravado continua o outro: a tela mostrando um chefe e o
     cadastro guardando outro — e quem salvasse qualquer campo trocaria o gestor
     sem perceber. Ele aparece para poder ser CORRIGIDO, não escondido.
     Cada campo tem o seu, porque gestor e padrinho não são a mesma pessoa. */
  const comOAtual = (atual?: string | null) => {
    if (!atual || noQuadroMenosEu.some((c) => c.id === atual)) return noQuadroMenosEu;
    const fora = d.colabById.get(atual);
    return fora ? [...noQuadroMenosEu, fora] : noQuadroMenosEu;
  };
  /* O "+" ao lado de Área e Cargo (components/colaboradores/opcoes-da-lista).
     Nome que já existe não vira outra opção: a que existe fica escolhida. */
  const novaArea = (nome: string) => {
    const r = areaParaCriar(nome, d.areas);
    if ("erro" in r) return r.erro;
    if ("nova" in r) {
      try { criarArea(r.nova); } catch (e) { return e instanceof Error ? e.message : "Não deu para criar a área."; }
      toast(`Área "${r.nova.nome}" criada. A descrição se completa em Configurações do RH, aba Estrutura.`);
    } else {
      toast(`A área "${r.existente.nome}" já existia e ficou escolhida.`, "info");
    }
    // O cargo só sai se a área MUDOU: digitar o nome da área que já está
    // escolhida (para conferir se ela existe) não pode apagar o cargo.
    const id = "nova" in r ? r.nova.id : r.existente.id;
    set(id === form.areaId ? { areaId: id } : { areaId: id, cargoId: null });
  };
  const novoCargo = (nome: string) => {
    const r = cargoParaCriar(nome, form.areaId, d.cargos, d.areas);
    if ("erro" in r) return r.erro;
    if ("nova" in r) {
      try { criarCargo(r.nova); } catch (e) { return e instanceof Error ? e.message : "Não deu para criar o cargo."; }
      toast(`Cargo "${r.nova.nome}" criado. As faixas salariais se preenchem em Configurações do RH, aba Cargos & Faixas.`);
    } else {
      toast(`O cargo "${r.existente.nome}" já existia nesta área e ficou escolhido.`, "info");
    }
    set({ cargoId: "nova" in r ? r.nova.id : r.existente.id });
  };

  const editarArea = (id: string, nome: string) => {
    if (!ehRH(obterSessao())) return "A edição das opções é restrita ao RH.";
    const areas = obter("areas");
    if (!areas.some((area) => area.id === id)) return "Essa área já não está na lista.";
    if (areas.some((area) => area.id !== id && normalizarNome(area.nome) === normalizarNome(nome))) {
      return "Já existe uma área com esse nome.";
    }
    atualizarArea(id, { nome });
    toast("Área atualizada.");
  };
  const editarCargo = (id: string, nome: string) => {
    if (!ehRH(obterSessao())) return "A edição das opções é restrita ao RH.";
    const cargos = obter("cargos");
    const cargo = cargos.find((opcao) => opcao.id === id);
    if (!cargo) return "Esse cargo já não está na lista.";
    if (cargos.some((opcao) => opcao.id !== id && opcao.areaId === cargo.areaId && normalizarNome(opcao.nome) === normalizarNome(nome))) {
      return "Já existe um cargo com esse nome nesta área.";
    }
    atualizarCargo(id, { nome });
    toast("Cargo atualizado.");
  };
  const editarNivel = (id: string, nome: string) => {
    if (!ehRH(obterSessao())) return "A edição das opções é restrita ao RH.";
    const niveis = obter("niveis");
    if (!niveis.some((nivel) => nivel.id === id)) return "Esse nível já não está na lista.";
    if (niveis.some((nivel) => nivel.id !== id && normalizarNome(nivel.nome) === normalizarNome(nome))) {
      return "Já existe um nível com esse nome.";
    }
    atualizarNivel(id, { nome, senioridade: nome });
    toast("Nível atualizado.");
  };

  const gestoresPossiveis = comOAtual(form.gestorId);
  const padrinhosPossiveis = comOAtual(form.padrinhoId);

  // ---- Apagar o cadastro e tudo que está pendurado nele ----
  const [confirmarApagar, setConfirmarApagar] = useState(false);
  const [apagando, setApagando] = useState(false);
  const [nomeDigitado, setNomeDigitado] = useState("");
  // Conta ANTES de perguntar: "tem certeza?" ninguém lê; "somem 73 lançamentos
  // de folha" faz parar. Só monta quando o diálogo abre — varrer 24 coleções a
  // cada tecla do formulário seria desperdício.
  const inventario = useMemo(
    () => (confirmarApagar && editar
      ? inventarioDaPessoa(
          editar.id,
          editar.nome,
          // O retrato COMPLETO (inclui usuarios e a trilha). Montar só com
          // COLECOES_DA_PESSOA fazia `contas` e `trilha` saírem sempre vazios
          // e o impedimento "esta ficha tem conta de acesso" nascer morto.
          retratoDaPessoa(),
          d.colaboradores,
        )
      : null),
    [confirmarApagar, editar, d.colaboradores],
  );
  // A prova é o ID: o NOME se repete (três fichas "José Adilando Pereira") e
  // por isso não distingue a ficha que se quer apagar da que se quer manter.
  const impedimento = inventario ? impedimentoParaApagar(inventario) : null;
  const podeConfirmarApagar = !!inventario && !impedimento
    && (!exigeDigitarProva(inventario) || provaConfere(nomeDigitado, inventario.colaboradorId));

  const apagarTudo = async () => {
    if (!rh || !editar || !inventario || !podeConfirmarApagar || apagando) return;
    setApagando(true);
    const contextoEdicao = contextoDoUsuario();
    try {
    await executarEdicaoLocal(() => {
    if (contextoEdicao !== contextoDoUsuario()) throw new Error("A sessão mudou.");
    // Uma linha só no histórico, com o tamanho do estrago: apagar 24 coleções
    // gerando uma linha por registro enterraria o resto do dia.
    emLote(`Apagou o cadastro de ${editar.nome} e ${inventario.total} registro(s)`, () => {
      for (const colecao of COLECOES_DA_PESSOA) {
        const itens = obterDinamico(colecao) as { id: string; colaboradorId?: string | null }[];
        const meus = itens.filter((r) => r?.colaboradorId === editar.id).map((r) => r.id);
        if (!meus.length) continue;
        // Cada exclusão guarda a revisão anterior e entra na fila durável.
        // Os outros registros da coleção não são enviados novamente.
        for (const id of meus) removerEm(colecao, id);
      }
      // Quem apontava para ela como chefe ou padrinho fica com um id morto: o
      // <select> passa a exibir a PRIMEIRA opção da lista enquanto o dado
      // gravado continua o id que não existe mais.
      for (const q of inventario.apontamPraEla) {
        atualizar(q.id, q.papel === "gestor" ? { gestorId: null } : { padrinhoId: null });
      }
      removerColaborador(editar.id);
    });
    registrarAcaoManual("Apagou cadastro e todos os dados", `${editar.nome} · ${inventario.total} registro(s)`, "colaboradores");
    });
    toast(`Cadastro de ${editar.nome} apagado com ${inventario.total} registro(s).`, "sucesso");
    setConfirmarApagar(false);
    onFechar();
    } catch { toast("Não foi possível confirmar a exclusão. O cadastro foi mantido; tente novamente.", "erro"); }
    finally { setApagando(false); }
  };

  /* A COMPLETUDE AO VIVO. A regra é a mesma da ficha e da lista
     (lib/completudeCadastro, com peso por campo) — aqui ela só é recalculada a
     cada tecla, sobre o formulário aberto, e não sobre o que está gravado. */
  const completude = useMemo(() => completudeDaFicha(form as unknown as Record<string, unknown>), [form]);
  const estadoDe = (chave: string): "ok" | "falta" | "neutro" => {
    const def = CAMPOS_FICHA.find((c) => c.chave === chave);
    if (!def || (def.soSe && !def.soSe(form as unknown as Record<string, unknown>))) return "neutro";
    if (preenchido((form as unknown as Record<string, unknown>)[chave])) return "ok";
    // Vermelho só no que TRAVA (essencial). Pintar de vermelho o que é
    // desejável faria a ficha inteira parecer errada, e a cor pararia de valer.
    return def.peso === "essencial" ? "falta" : "neutro";
  };

  const salvar = async () => {
    if (salvando) return;
    if (!rh) { toast("Seu acesso de edição foi retirado.", "erro"); return; }
    if (!form.nome?.trim()) {
      toast("Informe o nome do colaborador.", "erro");
      return;
    }
    const erroData = erroDatasCadastro(form, retrato) || erroContatosCadastro(form, retrato);
    if (erroData) { toast(erroData, "erro"); return; }
    if (form.cpf?.trim() && !cpfValido(form.cpf)) {
      toast("CPF inválido. Confira os números (11 dígitos).", "erro");
      return;
    }
    if (form.email?.trim() && !emailValido(form.email)) {
      toast("E-mail inválido. Use o formato nome@dominio.com.", "erro");
      return;
    }
    // Cadastro repetido: era assim que a mesma pessoa acabava com 2 ou 3 fichas
    // (e a folha dela dividida entre elas). O CPF é único por lei, então bloqueia
    // direto; quem saiu e voltou deve ser REATIVADO, não recadastrado.
    const cpfNovo = soDigitos(form.cpf);
    if (cpfNovo) {
      const dono = d.colaboradores.find((c) => c.id !== editar?.id && soDigitos(c.cpf) === cpfNovo);
      if (dono) {
        toast(
          `Este CPF já está no cadastro de "${dono.nome}". Se for a mesma pessoa voltando, abra a ficha dela e mude o status para ativo.`,
          "erro",
        );
        return;
      }
    }
    // Nome igual só passa quando dá para distinguir pelo CPF — senão vira ficha
    // duplicada. Xarás legítimos são aceitos assim que os dois têm CPF.
    const nomeNovo = normalizarNome(form.nome);
    const xara = d.colaboradores.find((c) => c.id !== editar?.id && normalizarNome(c.nome) === nomeNovo);
    if (xara && (!cpfNovo || !soDigitos(xara.cpf))) {
      toast(
        `Já existe "${xara.nome}" no cadastro. Se for outra pessoa, informe o CPF das duas para diferenciar; se for a mesma, edite a ficha existente.`,
        "erro",
      );
      return;
    }
    // Texto → número, aqui e não a cada tecla. Formato ambíguo ("2.500.38") é
    // recusado em vez de adivinhado: adivinhar errado dá 100× no salário.
    let salario: number | null = null;
    if (salarioTxt.trim() !== "") {
      if (dinheiroAmbiguo(salarioTxt)) {
        toast("Salário em formato ambíguo. Escreva assim: 2.500,38", "erro");
        return;
      }
      const n = valorDigitado(salarioTxt);
      if (!Number.isFinite(n) || n < 0) {
        toast("Salário inválido (não pode ser negativo). Ex.: 2.500,38", "erro");
        return;
      }
      salario = Math.round(n * 100) / 100;
    }
    const cargo = form.cargoId ? d.cargoById.get(form.cargoId) : undefined;
    // Recalcula sempre que há cargo+salário; senão limpa (deixa o cálculo dinâmico assumir),
    // em vez de manter um enquadramento antigo "grudado".
    // Cargo sem faixa (recém-criado pelo "+", ainda não precificado) não
    // grava "R$ 0 a R$ 0" nem enquadramento: grava vazio, que é o que é.
    const comFaixa = cargo && faixaDefinida(cargo.faixas) ? cargo : undefined;
    const enquadramento = comFaixa && salario != null ? enquadrar(salario, comFaixa.faixas) : null;
    const filhosLimpos = (form.filhos ?? []).filter((x) => x.nome?.trim());
    const ce = form.contatoEmergencia;
    const temContato = !!(ce && (ce.nome?.trim() || ce.telefone?.trim() || ce.parentesco?.trim()));
    const dados: Partial<Colaborador> = {
      ...form,
      salario,
      filhos: filhosLimpos,
      qtdFilhos: JSON.stringify(form.filhos ?? []) === JSON.stringify(retrato?.filhos ?? [])
        ? (form.qtdFilhos ?? filhosLimpos.length) : filhosLimpos.length,
      contatoEmergencia: temContato ? ce : undefined,
      refMin: cargo ? (comFaixa?.faixas[0] ?? null) : (form.refMin ?? null),
      refMax: cargo ? (comFaixa?.faixas[4] ?? null) : (form.refMax ?? null),
      enquadramento,
      // Reativar (status ativo) limpa a data de desligamento para o colaborador
      // voltar a contar no quadro e o botão "Desligar" reaparecer.
      dataDesligamento: (form.statusId === "ativo" && retrato?.statusId !== "ativo") ? null : (form.dataDesligamento ?? null),
    };

    setSalvando(true);
    const contextoEdicao = contextoDoUsuario();
    try {
      await executarEdicaoLocal(() => {
        if (contextoEdicao !== contextoDoUsuario() || !ehRH(obterSessao())) throw new Error("Seu acesso de edição mudou. Confira antes de continuar.");
        if (editar) {
          // O retrato de abertura pode estar velho: o recebimento remoto traz o que outra
          // pessoa mudou enquanto este formulário estava aberto. Se o registro
          // mudou de versão, não grava por cima — avisa e pede para reabrir. E o
          // que grava é só a diferença contra o retrato, nunca a cópia inteira.
          const atual = obter("colaboradores").find((c) => c.id === editar.id) as (Colaborador & { _rhRev?: number }) | undefined;
          const revAbriu = retrato?._rhRev;
          if (atual && revAbriu !== undefined && atual._rhRev !== undefined && atual._rhRev !== revAbriu) {
            throw new Error("Este cadastro foi alterado por outra pessoa enquanto você editava. Feche e reabra para continuar.");
          }
          if (!atual) throw new Error("Este cadastro deixou de existir. Feche e confira a lista antes de continuar.");
          const patch = patchDoQueMudou(retrato ?? editar, dados, {
            nunca: ["id"],
          });
          if (camposEmConflito(retrato ?? editar, atual, patch).length) {
            throw new Error("Um dos campos editados mudou em outro acesso. Feche e reabra a ficha para conferir antes de salvar.");
          }
          atualizar(editar.id, patch);
          // Mesmo registro que a edição no lugar faz: sem isto, promover pelo
          // formulário grande continuava invisível na linha do tempo.
          registrarMovimentacaoDeCarreira(retrato ?? editar, { ...(retrato ?? editar), ...dados } as Colaborador, d, criarMov);

        } else {
          const novo = criar(dados);
          if (form.dataAdmissao) {
            criarMov({
              colaboradorId: novo.id,
              tipo: "Admissão",
              data: form.dataAdmissao,
              descricao: `Admissão no cargo de ${cargo?.nome ?? "—"}.`,
              cargoNovo: cargo?.nome ?? null,
              nivelNovo: form.nivelId ?? null,
              salarioNovo: salario, // o do formulário; `form.salario` só é preenchido no `dados` acima
              registradoPor: "RH",
            });
          }

        }
      });
      toast(editar ? "Colaborador atualizado." : "Colaborador cadastrado.");
      onFechar();
    } catch (erro) {
      toast(erro instanceof Error ? erro.message : "Não foi possível confirmar a gravação. Seu rascunho foi mantido.", "erro");
    } finally { setSalvando(false); }
  };

  return (
    <Modal
      aberto={aberto}
      onFechar={onFechar}
      titulo={editar ? "Editar colaborador" : "Novo colaborador"}
      descricao="Dados pessoais e profissionais. O enquadramento é recalculado pela faixa do cargo."
      largura="max-w-2xl"
      rodape={
        <>
          {editar && (
            <button
              className="btn-outline mr-auto text-red-600"
              onClick={() => { setNomeDigitado(""); setConfirmarApagar(true); }}
              disabled={salvando}
              title="Apaga a ficha e todos os registros dela no sistema"
            >
              <Trash2 className="h-4 w-4" /> Apagar cadastro
            </button>
          )}
          <button className="btn-outline" onClick={onFechar} disabled={salvando}>Cancelar</button>
          <button className="btn-primary" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</button>
        </>
      }
    >
      {/* QUANTO FALTA, ENQUANTO SE DIGITA. A ficha e a lista já mostram a
          porcentagem (components/colaboradores/completude); aqui ela é ao vivo,
          e cada campo se pinta: verde claro quando preenchido, vermelho quando
          falta e o cadastro precisa. Pedido do Leonardo, 08/09/2026. */}
      <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-600">Cadastro preenchido</span>
          <span className={cn("text-sm font-semibold tabular-nums", completude.faltamEssenciais > 0 ? "text-red-700" : completude.pct >= 90 ? "text-emerald-700" : "text-amber-700")}>
            {completude.pct}%
          </span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200/70">
          <div
            className={cn("h-full rounded-full transition-all", completude.faltamEssenciais > 0 ? "bg-red-500" : completude.pct >= 90 ? "bg-emerald-500" : "bg-amber-500")}
            style={{ width: `${completude.pct}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
          {completude.faltam.length === 0
            ? "Nada falta nesta ficha."
            : <>
                {completude.faltamEssenciais > 0 && (
                  <span className="font-semibold text-red-700">
                    Falta o obrigatório: {completude.faltam.filter((f: Completude["faltam"][number]) => f.peso === "essencial").map((f) => f.rotulo).join(", ")}.{" "}
                  </span>
                )}
                <span>Falta ainda: {completude.faltam.filter((f: Completude["faltam"][number]) => f.peso !== "essencial").map((f) => f.rotulo).join(", ") || "nada"}.</span>
              </>}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Campo label="Nome completo" obrigatorio className="sm:col-span-2" estado={estadoDe("nome")}>
          <Input value={form.nome ?? ""} onChange={(e) => set({ nome: e.target.value })} />
        </Campo>
        <Campo label="CPF" estado={estadoDe("cpf")}><Input value={form.cpf ?? ""} onChange={(e) => set({ cpf: e.target.value })} placeholder="Somente números" /></Campo>
        <Campo label="E-mail" estado={estadoDe("email")}><Input value={form.email ?? ""} onChange={(e) => set({ email: e.target.value })} /></Campo>
        <Campo label="Telefone" estado={estadoDe("telefone")}><Input value={form.telefone ?? ""} onChange={(e) => set({ telefone: e.target.value })} /></Campo>
        <Campo label="Nascimento" estado={estadoDe("dataNascimento")}><Input type="date" value={(form.dataNascimento ?? "").slice(0, 10)} onChange={(e) => set({ dataNascimento: e.target.value })} /></Campo>

        <Campo label="Área" estado={estadoDe("areaId")}>
          <OpcoesDaLista nomeCampo="Área" podeEditar={rh} novoRotulo="Nova área" listaRotulo="áreas"
            ondeEditar="/painel-controle?aba=estrutura" onCriar={novaArea}
            opcaoSelecionada={d.areas.find((area) => area.id === form.areaId)} onEditar={editarArea}>
            <Select value={form.areaId ?? ""} onChange={(e) => set({ areaId: e.target.value, cargoId: null })}>
              <option value="">Não informada</option>
              {d.areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </Select>
          </OpcoesDaLista>
        </Campo>
        <Campo label="Cargo" estado={estadoDe("cargoId")}>
          <OpcoesDaLista nomeCampo="Cargo" podeEditar={rh} novoRotulo="Novo cargo" listaRotulo="cargos"
            ondeEditar="/painel-controle?aba=cargos" onCriar={novoCargo}
            opcaoSelecionada={d.cargos.find((cargo) => cargo.id === form.cargoId)} onEditar={editarCargo}>
            <Select value={form.cargoId ?? ""} onChange={(e) => set({ cargoId: e.target.value })}>
              <option value="">— selecione —</option>
              {cargosArea.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              {form.cargoId && !cargosArea.some(c => c.id === form.cargoId) && <option value={form.cargoId}>{d.cargoById.get(form.cargoId)?.nome ?? 'Cargo não localizado'} · conferir área</option>}
            </Select>
          </OpcoesDaLista>
        </Campo>
        <Campo label="Nível" estado={estadoDe("nivelId")}>
          <OpcoesDaLista nomeCampo="Nível" podeEditar={rh} listaRotulo="níveis" ondeEditar="/painel-controle?aba=estrutura"
            opcaoSelecionada={d.niveis.find((nivel) => nivel.id === form.nivelId)} onEditar={editarNivel}>
            <Select value={form.nivelId ?? ""} onChange={(e) => set({ nivelId: e.target.value })}>
              <option value="">Não informado</option>
              {d.niveis.map((n) => <option key={n.id} value={n.id}>{n.codigo} · {n.nome}</option>)}
            </Select>
          </OpcoesDaLista>
        </Campo>
        {/* Texto, não type="number": o campo numérico do navegador devolve VAZIO
            para qualquer coisa que ele não valide — inclusive "2.500,38", que é
            como se escreve aqui — e esse vazio virava salario: null sem aviso,
            com o selo de enquadramento voltando ao verde "Dentro". Como texto,
            o valor é lido no formato brasileiro (valorDigitado) e o que a pessoa
            digitou continua na tela. De quebra, a roda do mouse para de alterar
            o valor com o campo focado. */}
        <Campo label="Salário (R$)" hint="Ex.: 2.500,38" estado={estadoDe("salario")}>
          <Input inputMode="decimal" value={salarioTxt} onChange={(e) => setSalarioTxt(e.target.value)} placeholder="0,00" />
        </Campo>
        <Campo label="Admissão" estado={estadoDe("dataAdmissao")}><Input type="date" value={(form.dataAdmissao ?? "").slice(0, 10)} onChange={(e) => set({ dataAdmissao: e.target.value })} /></Campo>

        <Campo label="Gestor (reporta-se a)" estado={estadoDe("gestorId")}>
          <Select value={form.gestorId ?? ""} onChange={(e) => set({ gestorId: e.target.value || null })}>
            <option value="">— nenhum (topo) —</option>
            {gestoresPossiveis.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </Select>
        </Campo>
        <Campo label="Status">
          <OpcoesDaLista nomeCampo="Status" podeEditar={rh} listaRotulo="status" ondeEditar="/painel-controle?aba=estrutura">
            <Select value={form.statusId ?? ""} onChange={(e) => set({ statusId: e.target.value })}>
              {d.status.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </Select>
          </OpcoesDaLista>
        </Campo>

        {/* DESLIGAMENTO — o campo não existia, e mesmo assim o valor era gravado:
            quem precisava acertar a data (a causa nº 1 do achado "cadastro
            contradiz os pagamentos") não tinha onde. O botão põe a data de hoje
            e o campo continua editável, que foi o pedido. */}
        <Campo label="Data de desligamento">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              className="min-w-[9.5rem] flex-1"
              value={(form.dataDesligamento ?? "").slice(0, 10)}
              onChange={(e) => set({ dataDesligamento: e.target.value || null })}
            />
            {podeDesligar(form.statusId, form.dataDesligamento) ? (
              <button
                type="button"
                className="btn-outline h-[42px] shrink-0 whitespace-nowrap text-red-600"
                title="Marca como inativo e põe a data de hoje — dá para trocar a data depois, e só vale ao Salvar."
                onClick={() => set(desligamentoDeHoje())}
              >
                <UserMinus className="h-4 w-4" /> Desligar funcionário
              </button>
            ) : (
              <button
                type="button"
                className="btn-outline h-[42px] shrink-0 whitespace-nowrap"
                title="Tira a data e devolve a pessoa ao quadro"
                onClick={() => set({ dataDesligamento: null, statusId: form.statusId === "inativo" ? "ativo" : form.statusId })}
              >
                Desfazer
              </button>
            )}
          </div>
          {(() => {
            const a = avisoDoDesligamento(form.statusId, form.dataDesligamento, d.status);
            if (!a) return null;
            const cor = a.tom === "erro" ? "text-red-600" : a.tom === "atencao" ? "text-amber-700" : "text-slate-500";
            return <p className={`mt-1 text-xs ${cor}`}>{a.texto}</p>;
          })()}
        </Campo>
        <Campo label="Perfil de acesso">
          <Select value={form.perfil ?? "COLABORADOR"} onChange={(e) => set({ perfil: e.target.value as Colaborador["perfil"] })}>
            <option value="COLABORADOR">Colaborador</option>
            <option value="GESTOR">Gestor</option>
            <option value="ADMIN_RH">Administrador de RH</option>
          </Select>
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Risco de saída">
            <Select value={form.riscoSaida ?? ""} onChange={(e) => set({ riscoSaida: e.target.value })}>
              <option value="">Não informado</option>
              {NIVEIS_RISCO.map((r) => <option key={r} value={r}>{r}</option>)}
            </Select>
          </Campo>
          <Campo label="Potencial">
            <Select value={form.potencial ?? ""} onChange={(e) => set({ potencial: e.target.value })}>
              <option value="">Não informado</option>
              {POTENCIAIS.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </Campo>
        </div>

        <Campo label="Endereço (rua)" estado={estadoDe("enderecoRua")}><Input value={form.enderecoRua ?? ""} onChange={(e) => set({ enderecoRua: e.target.value })} /></Campo>
        <Campo label="Número"><Input value={form.enderecoNumero ?? ""} onChange={(e) => set({ enderecoNumero: e.target.value })} placeholder="nº" /></Campo>
        <Campo label="Complemento"><Input value={form.enderecoComplemento ?? ""} onChange={(e) => set({ enderecoComplemento: e.target.value })} placeholder="Apto, bloco…" /></Campo>
        <Campo label="Bairro" estado={estadoDe("enderecoBairro")}><Input value={form.enderecoBairro ?? ""} onChange={(e) => set({ enderecoBairro: e.target.value })} /></Campo>
        <Campo label="CEP" estado={estadoDe("enderecoCep")}><Input value={form.enderecoCep ?? ""} onChange={(e) => set({ enderecoCep: e.target.value })} /></Campo>
        <Campo label="Cidade"><Input value={form.cidade ?? ""} onChange={(e) => set({ cidade: e.target.value })} /></Campo>
        <Campo label="Cônjuge" estado={estadoDe("conjugeNome")}><Input value={form.conjugeNome ?? ""} onChange={(e) => set({ conjugeNome: e.target.value })} /></Campo>
        <Campo label="Telefone do cônjuge"><Input value={form.conjugeTelefone ?? ""} onChange={(e) => set({ conjugeTelefone: e.target.value })} placeholder="(00) 00000-0000" /></Campo>
        <Campo label="Tipo de contrato" hint="Só o vínculo CLT confirmado gera reservas estimadas.">
          <Select aria-label="Tipo de contrato" value={form.tipoContrato ?? ""} onChange={(e) => set({ tipoContrato: e.target.value || null })}>
            <option value="">A confirmar</option>
            {tiposContrato.map(tipo => <option key={tipo} value={tipo}>{tipo}</option>)}
          </Select>
        </Campo>
        <Campo label="Matrícula eSocial" estado={estadoDe("matriculaEsocial")}><Input value={form.matriculaEsocial ?? ""} onChange={(e) => set({ matriculaEsocial: e.target.value })} /></Campo>
        <Campo label="Vale-transporte">
          <label className="flex h-[42px] items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={form.valeTransporte ?? false} onChange={(e) => set({ valeTransporte: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand" />
            Optante pelo vale-transporte
          </label>
        </Campo>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Filhos</p>
          <button type="button" className="text-xs font-medium text-brand hover:underline" onClick={addFilho}>+ Adicionar filho</button>
        </div>
        {filhos.length === 0 ? (
          <p className="text-sm text-slate-400">{form.qtdFilhos ? `${form.qtdFilhos} filho(s) informado(s) no cadastro anterior, ainda sem nomes individuais.` : "Nenhum filho cadastrado."}</p>
        ) : (
          <div className="space-y-2">
            {filhos.map((f, i) => (
              <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_180px_auto] sm:items-end">
                <Campo label="Nome"><Input value={f.nome ?? ""} onChange={(e) => setFilho(i, { nome: e.target.value })} /></Campo>
                <Campo label="Nascimento"><Input type="date" value={(f.nascimento ?? "").slice(0, 10)} onChange={(e) => setFilho(i, { nascimento: e.target.value })} /></Campo>
                <button type="button" className="btn-outline h-[42px] text-red-600" onClick={() => removeFilho(i)}>Remover</button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 border-t border-slate-100 pt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Contato de emergência</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Campo label="Nome"><Input value={form.contatoEmergencia?.nome ?? ""} onChange={(e) => setEmergencia({ nome: e.target.value })} /></Campo>
          <Campo label="Parentesco"><Input value={form.contatoEmergencia?.parentesco ?? ""} onChange={(e) => setEmergencia({ parentesco: e.target.value })} placeholder="Cônjuge, Mãe…" /></Campo>
          <Campo label="Telefone"><Input value={form.contatoEmergencia?.telefone ?? ""} onChange={(e) => setEmergencia({ telefone: e.target.value })} placeholder="(00) 00000-0000" /></Campo>
        </div>
      </div>

      {/* UNIFORME (pedido do Léo, 28/09/2026): para comprar uniforme e EPI
          sem sair perguntando um por um. Camisa tem modelo, masculina ou baby
          look, porque o mesmo "M" veste diferente nos dois. */}
      <div className="mt-4 border-t border-slate-100 pt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Uniforme</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Campo label="Camisa (modelo)" estado={estadoDe("camisaModelo")}>
            <Select value={form.camisaModelo ?? ""} onChange={(e) => set({ camisaModelo: e.target.value || null })}>
              <option value="">—</option>
              {MODELOS_CAMISA.map((x) => <option key={x} value={x}>{x}</option>)}
            </Select>
          </Campo>
          <Campo label="Camisa (tamanho)" estado={estadoDe("camisaTamanho")}>
            <Select value={form.camisaTamanho ?? ""} onChange={(e) => set({ camisaTamanho: e.target.value || null })}>
              <option value="">—</option>
              {TAMANHOS_CAMISA.map((x) => <option key={x} value={x}>{x}</option>)}
            </Select>
          </Campo>
          <Campo label="Calça" estado={estadoDe("calcaTamanho")}>
            <Select value={form.calcaTamanho ?? ""} onChange={(e) => set({ calcaTamanho: e.target.value || null })}>
              <option value="">—</option>
              {TAMANHOS_CALCA.map((x) => <option key={x} value={x}>{x}</option>)}
            </Select>
          </Campo>
          <Campo label="Bota (número)" estado={estadoDe("botaNumero")}>
            <Select value={form.botaNumero ?? ""} onChange={(e) => set({ botaNumero: e.target.value || null })}>
              <option value="">—</option>
              {NUMEROS_BOTA.map((x) => <option key={x} value={x}>{x}</option>)}
            </Select>
          </Campo>
        </div>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Perfil comportamental & clima</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Campo label="Empresa">
            <Select value={form.empresa ?? "Impresilk"} onChange={(e) => set({ empresa: e.target.value })}>
              {EMPRESAS.map((x) => <option key={x} value={x}>{x}</option>)}
            </Select>
          </Campo>
          <Campo label="Sexo">
            <Select value={form.sexo ?? ""} onChange={(e) => set({ sexo: e.target.value })}>
              <option value="">—</option>
              <option value="Masculino">Masculino</option>
              <option value="Feminino">Feminino</option>
            </Select>
          </Campo>
          <Campo label="Perfil comportamental">
            <Select value={form.perfilComportamental ?? ""} onChange={(e) => set({ perfilComportamental: e.target.value })}>
              <option value="">—</option>
              {PERFIS_COMPORTAMENTAIS.map((x) => <option key={x} value={x}>{x}</option>)}
            </Select>
          </Campo>
          <Campo label="Humor / engajamento">
            <Select value={form.humor ?? ""} onChange={(e) => set({ humor: e.target.value })}>
              <option value="">—</option>
              {HUMORES.map((x) => <option key={x} value={x}>{x}</option>)}
            </Select>
          </Campo>
          <Campo label="Estilo de aprendizagem">
            <Select value={form.estiloAprendizagem ?? ""} onChange={(e) => set({ estiloAprendizagem: e.target.value })}>
              <option value="">—</option>
              {ESTILOS_APRENDIZAGEM.map((x) => <option key={x} value={x}>{x}</option>)}
            </Select>
          </Campo>
          {/* Ocupam a linha inteira: são texto corrido, e um campo estreito
              faria o RH resumir em duas palavras justamente onde o detalhe é
              o que serve na conversa. */}
          <Campo label="Pontos fortes" className="sm:col-span-2"
            hint="Com as palavras da casa — vale mais que etiqueta genérica.">
            <Textarea rows={2} value={form.pontosFortes ?? ""}
              onChange={(e) => set({ pontosFortes: e.target.value })}
              placeholder="Ex.: pega o corte no laser rápido; assume a frente quando falta gente" />
          </Campo>
          <Campo label="Pontos de melhoria" className="sm:col-span-2"
            hint="O que ajudaria essa pessoa a crescer — não é advertência.">
            <Textarea rows={2} value={form.pontosMelhoria ?? ""}
              onChange={(e) => set({ pontosMelhoria: e.target.value })}
              placeholder="Ex.: avisar quando o prazo vai estourar, em vez de deixar chegar no dia" />
          </Campo>
          <Campo label="Padrinho (mentor)">
            <Select value={form.padrinhoId ?? ""} onChange={(e) => set({ padrinhoId: e.target.value || null })}>
              <option value="">— nenhum —</option>
              {padrinhosPossiveis.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </Select>
          </Campo>
          <Campo label="Subárea" hint="Financeiro, RH, Compras…">
            <Input value={form.subarea ?? ""} onChange={(e) => set({ subarea: e.target.value })} />
          </Campo>
          <Campo label="Motivação (0–100)" hint="Indicador interno de gestão">
            <Input type="number" min={0} max={100} value={form.motivacao ?? ""} onChange={(e) => set({ motivacao: e.target.value === "" ? undefined : Number(e.target.value) })} />
          </Campo>
          <Campo label="Início no cargo atual">
            <Input type="date" value={(form.dataInicioCargo ?? "").slice(0, 10)} onChange={(e) => set({ dataInicioCargo: e.target.value })} />
          </Campo>
          <Campo label="Categoria de CNH">
            <Select value={form.cnh ?? ""} onChange={(e) => set({ cnh: e.target.value })}>
              <option value="">—</option>
              {CATEGORIAS_CNH.map((x) => <option key={x} value={x}>{x}</option>)}
            </Select>
          </Campo>
        </div>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Organização & financeiro</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Campo label="Setor" hint="Agrupamento (pode espelhar a área)">
            <Input value={form.setor ?? ""} onChange={(e) => set({ setor: e.target.value })} />
          </Campo>
          <Campo label="Função (planilha)" hint="Função original quando não há cargo">
            <Input value={form.funcao ?? ""} onChange={(e) => set({ funcao: e.target.value })} />
          </Campo>
          <Campo label="Cargo livre (Direção)" hint="Rótulo p/ Direção sem cargo">
            <Input value={form.cargoLivre ?? ""} onChange={(e) => set({ cargoLivre: e.target.value })} />
          </Campo>
          <Campo label="Adicionais (R$)" hint="Benefícios — painel financeiro">
            <Input type="number" step="0.01" value={form.adicionais ?? ""} onChange={(e) => set({ adicionais: e.target.value === "" ? undefined : Number(e.target.value) })} />
          </Campo>
          <Campo label="Motivação anterior (0–100)" hint="Registro anterior (tendência)">
            <Input type="number" min={0} max={100} value={form.motivacaoAnterior ?? ""} onChange={(e) => set({ motivacaoAnterior: e.target.value === "" ? undefined : Number(e.target.value) })} />
          </Campo>
          <Campo label="É Direção?" hint="Fundador/diretor — não conta no headcount">
            <label className="flex h-[42px] items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={form.ehDirecao ?? false} onChange={(e) => set({ ehDirecao: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand" />
              Não contar como headcount
            </label>
          </Campo>
          <Campo label="Observação de enquadramento" className="sm:col-span-2 lg:col-span-3">
            <Input value={form.observacaoEnquadramento ?? ""} onChange={(e) => set({ observacaoEnquadramento: e.target.value })} placeholder="Notas sobre o enquadramento salarial" />
          </Campo>
        </div>
      </div>

      {/* CERTO QUE VAI APAGAR? — com o tamanho do estrago na frente.
          Não é um ConfirmDialog: aquele embrulha a mensagem num <p> (lista
          dentro de parágrafo é HTML inválido) e não deixa travar o botão até a
          pessoa digitar o nome. */}
      {confirmarApagar && inventario && (
        <Modal
          aberto
          onFechar={() => setConfirmarApagar(false)}
          titulo={`Apagar o cadastro de ${inventario.nome}?`}
          descricao="Isto apaga a ficha e todos os registros dela no sistema. Não dá para desfazer."
          largura="max-w-lg"
          rodape={<>
            <button className="btn-outline" onClick={() => setConfirmarApagar(false)}>Cancelar</button>
            <button
              className="btn-danger disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!podeConfirmarApagar || apagando}
              onClick={apagarTudo}
            >
              <Trash2 className="h-4 w-4" /> {apagando ? "Apagando…" : "Apagar tudo"}
            </button>
          </>}
        >
          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <p className="text-red-800">{resumoDoQueSome(inventario)}</p>
            </div>

            {inventario.linhas.length > 0 && (
              <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-3 text-xs">
                {inventario.linhas.map((l) => (
                  <li key={l.colecao} className="flex items-baseline justify-between gap-3">
                    <span className={l.temDinheiro ? "font-medium text-red-700" : "text-slate-600"}>
                      {l.rotulo}{l.temDinheiro && " · tem valor em R$"}
                    </span>
                    <span className="tabular-nums text-slate-500">{l.quantidade}</span>
                  </li>
                ))}
              </ul>
            )}

            {inventario.apontamPraEla.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-medium">
                  {inventario.apontamPraEla.length} pessoa(s) apontam para {inventario.nome.split(" ")[0]}:
                </p>
                <p className="mt-1">
                  {inventario.apontamPraEla.map((q) => `${q.nome} (${q.papel})`).join(", ")}. Esses campos ficam vazios — sem isso, a ficha delas mostraria um chefe que não existe mais.
                </p>
              </div>
            )}

            {inventario.trilha.length > 0 && (
              <p className="text-xs text-slate-500">
                Fica onde está:{" "}
                {inventario.trilha.map((l) => `${l.quantidade} ${l.rotulo}`).join(", ")} — trilha é
                testemunho do que aconteceu e não se reescreve.
              </p>
            )}

            {impedimento && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <p className="font-semibold">Não dá para apagar ainda</p>
                <p className="mt-1">{impedimento}</p>
              </div>
            )}

            {!impedimento && exigeDigitarProva(inventario) && (
              <Campo label="Para confirmar, digite o id desta ficha">
                {/* O ID, e não o nome: há três fichas com o nome "José Adilando
                    Pereira" e três "Dermeval Vieira". Digitar o nome passaria
                    na conferência mesmo com a ficha ERRADA aberta — e apagaria
                    os 31 pagamentos da boa. */}
                <code className="mb-1.5 block select-all rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">
                  {inventario.colaboradorId}
                </code>
                <Input
                  value={nomeDigitado}
                  onChange={(e) => setNomeDigitado(e.target.value)}
                  placeholder={inventario.colaboradorId}
                  autoFocus
                />
              </Campo>
            )}
          </div>
        </Modal>
      )}
    </Modal>
  );
}
