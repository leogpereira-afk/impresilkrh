/* CONTRATOS DE FREELANCER — quem trabalha para a casa sem fazer parte do quadro.
 *
 * POR QUE ESTA TELA EXISTE
 * Essa gente estava num vão. O Osmane é o caso que a revelou: desligado da folha
 * em 22/06/2026, trabalhando por fora desde então, com 24 O.S. no PCP até agosto.
 * Ele entra nos sistemas todo dia — e não havia lugar nenhum que dissesse quem
 * ele é, até quando o combinado vale, nem a quem perguntar.
 *
 * O efeito disso é cruel dos DOIS lados, e os dois já aconteceram aqui:
 *   · quem olha a ficha vê "inativo" e corta o acesso numa limpeza — foi o que
 *     quase fizemos com ele, e o que quase fizemos com o Adriano Nunes;
 *   · ou ninguém corta nunca, porque não existe data, e o acesso de um contrato
 *     encerrado fica aberto para sempre.
 *
 * NÃO É COLABORADOR, e a tela existe para não virar um. Sem carteira, sem folha,
 * sem férias, sem ponto. Por isso coleção própria em vez de mais um status na
 * ficha: misturado, ele entraria no headcount, no organograma e nos números da
 * folha — e a resposta para "quantos somos" sairia errada.
 *
 * O QUE FECHA O ACESSO É A DATA DAQUI. `contratoFim` vira `valido_ate` na conta
 * da Central, e a porta fecha sozinha no dia, nos oito sistemas, sem depender de
 * alguém lembrar. É por isso que a data é obrigatória: quem é do quadro tem o RH
 * para encerrá-lo; o freelancer não tem nada além deste campo.
 */

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, HardHat, Plus, Pencil, Trash2, AlertTriangle, Handshake, Camera } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Campo, Input, Select, Textarea } from "@/components/ui/form";
import { Avatar, EmptyState } from "@/components/ui/misc";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useColecao } from "@/lib/store";
import { useSessao } from "@/lib/session";
import { ehRH } from "@/lib/rbac";
import { useDominio } from "@/lib/dominio";
import { formatBRL, formatDate, diaLocalISO, parseBRL } from "@/lib/format";
import type { Freelancer } from "@/data/types";
import { cpfPendente, exigeCpf, idDoContrato, problemaCpfFreelancer } from "@/lib/freelancerContrato";
import { idDaPessoa, idGravado } from "@/lib/identidade";
import { SeloIdPessoa } from "@/components/colaboradores/id-pessoa";
import { contratoDaFicha, fichasSemContrato, mesmaPessoa } from "@/lib/freelancerNoQuadro";
import { Pessoa } from "@/components/ui/pessoa";

import { origemFotoFreelancer } from "@/lib/fotoFreelancer";
import { FotoFreelancer } from "@/components/foto-freelancer";

const HOJE = diaLocalISO(new Date());

/** Dias até o contrato acabar. Negativo = já venceu. */
function diasAte(fim?: string) {
  if (!fim) return null;
  const ms = new Date(`${fim}T12:00:00`).getTime() - new Date(`${HOJE}T12:00:00`).getTime();
  return Math.round(ms / 86400000);
}

/* O ESTADO DO CONTRATO EM UMA PALAVRA, e é ele que decide a cor.
   "Encerrado" é decisão de alguém; "vencido" é o relógio — e os dois precisam
   ser distinguíveis, porque um contrato que venceu sem ninguém encerrar é
   justamente o que fica esquecido com acesso aberto. */
function estado(f: Freelancer): { rotulo: string; variante: "success" | "warning" | "danger" | "neutral" } {
  if (f.situacao === "encerrado") return { rotulo: "encerrado", variante: "neutral" };
  const d = diasAte(f.contratoFim);
  if (d === null) return { rotulo: "sem prazo", variante: "danger" };
  if (d < 0) return { rotulo: `venceu há ${Math.abs(d)} dia${Math.abs(d) === 1 ? "" : "s"}`, variante: "danger" };
  if (d <= 15) return { rotulo: `vence em ${d} dia${d === 1 ? "" : "s"}`, variante: "warning" };
  return { rotulo: "ativo", variante: "success" };
}

const VAZIO: Partial<Freelancer> = {
  nome: "", apelido: "", cpf: "", cnpj: "", telefone: "", email: "",
  funcao: "", contratoInicio: HOJE, contratoFim: "", valor: undefined,
  formaPagamento: "", responsavelId: "", situacao: "ativo", observacoes: "",
};

export default function Freelancers() {
  const d = useDominio();
  const sessao = useSessao();
  const toast = useToast();
  const podeEditar = ehRH(sessao);
  /* `items` VEM DO PROPRIO HOOK, e nao de um atalho pelo dominio. A primeira
     versao lia `(d as unknown as {...}).freelancers ?? []` -- um cast para
     alcancar uma colecao que o `useDominio` nao expoe. Alem de feio, o `?? []`
     criava um ARRAY NOVO a cada render, e o `useMemo` da lista, que depende
     dele, nunca aproveitava o cache: refazia filtro e ordenacao a cada tecla
     digitada na busca. O lint pegou (react-hooks/exhaustive-deps) e a outra
     sessao avisou.
     `items` sai de `useSyncExternalStore`, entao a referencia so muda quando a
     colecao muda de verdade -- que e o que o memo precisa. */
  const { items: todos, criar, atualizar, remover } = useColecao("freelancers");

  const [fotoContrato, setFotoContrato] = useState<Freelancer | null>(null);
  const [busca, setBusca] = useState("");
  const [verEncerrados, setVerEncerrados] = useState(false);
  const [form, setForm] = useState<Partial<Freelancer> | null>(null);
  const [valorTexto, setValorTexto] = useState("");
  const abrirForm = (f: Partial<Freelancer>) => { setForm(f); setValorTexto(f.valor != null ? String(f.valor) : ""); };
  const [apagando, setApagando] = useState<Freelancer | null>(null);

  /* NO QUADRO COMO FREELANCER, SEM CONTRATO (decisão do Léo de 30/09/2026).
     A ficha na situação "freelancer" conta no quadro, mas o PCP junta ficha e
     contrato pelo CPF e, com contrato ativo do mesmo CPF, vale o contrato: é
     ele que tem o combinado e a data que fecha o acesso. Sem contrato, a
     pessoa trabalha sem data para acabar. O bloco lista essas fichas e o botão
     abre o formulário JÁ PREENCHIDO com o que a ficha tem; gravar continua
     sendo o Salvar, pela mesma régua de CPF. Criado o contrato (ativo ou
     não), a ficha sai daqui sozinha, porque a lista é recalculada da coleção. */
  const semContrato = useMemo(() => fichasSemContrato(d.colaboradores, todos), [d.colaboradores, todos]);

  /* Quem chega de Colaboradores tocando numa linha de contrato vem com
     ?contrato=<id>: a linha dele fica destacada e rola para a vista, para não
     ter de procurar o nome numa tabela que pode ser longa. */
  const [params] = useSearchParams();
  const destacado = params.get("contrato") ?? "";
  useEffect(() => {
    if (!destacado) return;
    document.getElementById(`contrato-${destacado}`)?.scrollIntoView?.({ block: "center" });
  }, [destacado, todos.length]);

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return todos
      .filter((f) => (verEncerrados ? true : f.situacao !== "encerrado"))
      .filter((f) => (termo
        ? `${f.nome} ${f.apelido ?? ""} ${f.funcao ?? ""}`.toLowerCase().includes(termo)
        : true))
      /* Quem vence primeiro aparece primeiro: a tela existe para avisar antes,
         não para listar em ordem alfabética. Sem prazo vai para o topo — é o
         pior caso, não o mais neutro. */
      .sort((a, b) => (a.contratoFim || "0000-00-00").localeCompare(b.contratoFim || "0000-00-00"));
  }, [todos, busca, verEncerrados]);

  /* CPF PENDENTE (F07 do PCP): contrato de instalador sem CPF não tem o ID
     de 6 dígitos, e o PCP não consegue dar o ponto a ele. O contrato antigo
     não é apagado: fica marcado aqui até alguém preencher. */
  const semCpf = todos.filter((f) => cpfPendente(f)).length;
  /* O MESMO ID EM FICHA E CONTRATO, com CPFs diferentes, faz o PCP travar os
     dois cadastros até alguém conferir. Mesmo CPF é a mesma pessoa (quem foi
     do quadro e voltou como freelancer), e aí não há nada a conferir. */
  /* O ID que vale (D-004): o gravado no cadastro; sem ele, o do CPF. */
  const idDoFreelancer = (f: Partial<Freelancer>) => idGravado(f) || idDoContrato(f);
  const idRepetidoCom = (f: Partial<Freelancer>) => {
    const id = idDoFreelancer(f);
    if (!id) return null;
    const cpf = String(f.cpf ?? "").replace(/\D/g, "");
    return d.colaboradores.find((c) => idDaPessoa(c) === id && String(c.cpf ?? "").replace(/\D/g, "") !== cpf) ?? null;
  };

  const vencendo = todos.filter((f) => {
    if (f.situacao === "encerrado") return false;
    const dd = diasAte(f.contratoFim);
    return dd === null || dd <= 15;
  }).length;

  const salvar = () => {
    if (!form) return;
    const nome = String(form.nome ?? "").trim();
    if (!nome) return toast("O freelancer precisa de um nome.", "erro");
    /* A DATA É OBRIGATÓRIA, e não é burocracia: é ela que fecha o acesso. Sem
       ela, o combinado dura para sempre por omissão — que é como acesso
       esquecido vira porta aberta. O banco recusa igual, do outro lado. */
    if (!form.contratoFim) return toast("Diga até quando o contrato vale: é essa data que fecha o acesso.", "erro");
    if (form.contratoInicio && form.contratoFim < form.contratoInicio) {
      return toast("O fim do contrato está antes do início.", "erro");
    }
    const apelido = String(form.apelido ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "")
      .toLowerCase().replace(/[^a-z0-9]/g, "");
    if (apelido) {
      /* Mesmo apelido que um colaborador é duas pessoas disputando a mesma
         porta — a entrada é única, e o login sai daqui igualzinho.
         A MESMA PESSOA NÃO DISPUTA COM ELA MESMA: o contrato criado a partir da
         ficha (botão "Criar contrato") vem com o apelido dela, e o PCP já trata
         ficha e contrato do mesmo CPF como uma pessoa só. Sem esta exceção, o
         formulário preenchido nunca salvaria sem trocar o login de quem já
         entra nos sistemas com ele. */
      const outro = d.colaboradores.find((c) => (c.apelido ?? "") === apelido && !mesmaPessoa(c, form))
        ?? todos.find((f) => f.id !== form.id && (f.apelido ?? "") === apelido);
      if (outro) return toast(`O apelido "${apelido}" já é de ${outro.nome}. Use outro.`, "erro");
    }
    /* A MESMA RÉGUA DA PORTA DE DADOS (sync): instalador sem CPF, ou CPF que
       não confere, não grava. Na edição pela tela o CPF que falta é pedido;
       encerrar o contrato continua possível, mesmo com o CPF antigo errado. */
    const gravado = form.id ? todos.find((f) => f.id === form.id) ?? null : null;
    const erroCpf = problemaCpfFreelancer(form, gravado, { edicaoManual: true });
    if (erroCpf) return toast(erroCpf, "erro");
    const valor = valorTexto.trim() ? parseBRL(valorTexto) : undefined;
    if (valorTexto.trim() && (valor == null || !Number.isFinite(valor) || /[-−]/.test(valorTexto))) return toast("Informe um valor válido, como 1.250,50.", "erro");
    /* O CPF RECUSADO (que chegou pela fila sem conferir) estava à vista no
       formulário: quem salva por aqui já o viu, e o campo CPF passou pela
       régua acima. O lembrete sai. */
    const dados = { ...form, cpfRecusado: undefined, valor: valor ?? undefined, nome, apelido, situacao: form.situacao ?? "ativo" };
    if (form.id) { atualizar(form.id, dados); toast("Contrato atualizado."); }
    else { criar(dados); toast("Freelancer cadastrado."); }
    const colide = idRepetidoCom(dados);
    if (colide) toast(`O ID ${idDoFreelancer(dados)} também é de ${colide.nome} em Colaboradores, com outro CPF. O PCP trava os dois até o CPF ser conferido.`, "info");
    setForm(null);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Contratos de freelancer"
        description="Gerencie os contratos de freelancer. A participação no quadro é conferida no cadastro da pessoa em Colaboradores."
      >
        {podeEditar && (
          <button className="btn-primary whitespace-nowrap" onClick={() => abrirForm({ ...VAZIO, contratoInicio: diaLocalISO() })}>
            <Plus className="h-4 w-4" /> Novo contrato
          </button>
        )}
      </PageHeader>

      {/* O AVISO VEM ANTES DA LISTA. Contrato vencido sem ninguém encerrar é
          exatamente o caso que esta tela existe para impedir — e ele não pode
          depender de alguém rolar a página até achar. */}
      {vencendo > 0 && (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <b>{vencendo} contrato{vencendo === 1 ? "" : "s"}</b> {vencendo === 1 ? "vence" : "vencem"} nos
            próximos 15 dias, já venceu ou está sem prazo. Vencido, o acesso fecha sozinho nos sistemas.
            Se a pessoa continua trabalhando, renove aqui.
          </span>
        </div>
      )}

      {semCpf > 0 && (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <b>{semCpf} contrato{semCpf === 1 ? "" : "s"} de instalador</b> sem CPF. Sem ele não há o ID de
            6 dígitos, e o PCP não consegue dar o ponto a essa pessoa. Abra o contrato e preencha o CPF.
          </span>
        </div>
      )}

      {semContrato.length > 0 && (
        <Card>
          <CardBody className="space-y-3">
            <div className="flex items-start gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                <Handshake className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-800">No quadro como Freelancer, sem contrato</h2>
                <p className="text-xs text-slate-500">
                  {semContrato.length === 1 ? "Esta ficha está" : `Estas ${semContrato.length} fichas estão`} na
                  situação Freelancer em Colaboradores, mas não há contrato com o mesmo CPF. Sem contrato, o PCP
                  não tem o combinado nem a data que fecha o acesso.
                </p>
              </div>
            </div>
            <ul className="divide-y divide-slate-100">
              {semContrato.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <Pessoa nome={c.nome} cpf={c.cpf} idGravado={c.idPessoa} bloqueado={c.idPessoaBloqueado} />
                    {/* nomeCargo devolve "—" quando a ficha não tem cargo: aqui vira frase. */}
                    <div className="text-xs text-slate-500">{d.nomeCargo(c) !== "—" ? d.nomeCargo(c) : "Sem cargo na ficha"}</div>
                  </div>
                  {podeEditar && (
                    <button
                      type="button"
                      className="btn-outline min-h-10 whitespace-nowrap"
                      onClick={() => abrirForm(contratoDaFicha(c, diaLocalISO()))}
                    >
                      <Plus className="h-4 w-4" /> Criar contrato
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[16rem] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="input pl-9" placeholder="Buscar por nome, apelido ou função"
                value={busca} onChange={(e) => setBusca(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={verEncerrados}
                onChange={(e) => setVerEncerrados(e.target.checked)} />
              Mostrar encerrados
            </label>
          </div>

          {lista.length === 0 ? (
            <EmptyState
              icon={<HardHat className="h-6 w-6" />}
              title="Nenhum contrato aqui"
              description="Quem presta serviço sem carteira entra por esta tela, e o acesso dele aos sistemas passa a ter data para acabar."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[46rem] border-collapse text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2">Nome</th>
                    <th className="px-3 py-2">Função</th>
                    <th className="px-3 py-2">Responsável</th>
                    <th className="px-3 py-2">Vale até</th>
                    <th className="px-3 py-2">Situação</th>
                    {podeEditar && <th className="px-3 py-2" />}
                  </tr>
                </thead>
                <tbody>
                  {lista.map((f) => {
                    const e = estado(f);
                    return (
                      <tr
                        key={f.id}
                        id={`contrato-${f.id}`}
                        className={`border-b last:border-0 ${f.id === destacado ? "bg-amber-50 ring-2 ring-inset ring-amber-300" : ""}`}
                      >
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-3">
                            <Avatar nome={f.nome} foto={origemFotoFreelancer(f, d.colaboradores).foto} />
                            <div>
                              <div className="font-medium text-slate-900">{f.nome}</div>
                              {f.apelido && <div className="font-mono text-xs text-slate-400">{f.apelido}</div>}
                              {(idDoFreelancer(f) || podeEditar) && <div className="text-xs"><SeloIdPessoa cadastro={f} colecao="freelancers" podeTrocar={podeEditar} compacto /></div>}
                              {cpfPendente(f) && <Badge variant="warning">CPF pendente</Badge>}
                              {f.cpfRecusado && <Badge variant="warning">CPF recusado</Badge>}
                              {idRepetidoCom(f) && <Badge variant="danger">ID repetido</Badge>}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-slate-600">{f.funcao || "não informada"}</td>
                        <td className="px-3 py-2 text-slate-600">
                          {f.responsavelId ? d.nomeColab(f.responsavelId) : "ninguém"}
                        </td>
                        <td className="px-3 py-2 tabular-nums text-slate-600">{f.contratoFim ? formatDate(f.contratoFim) : "sem data"}</td>
                        <td className="px-3 py-2"><Badge variant={e.variante}>{e.rotulo}</Badge></td>
                        {podeEditar && (
                          <td className="px-3 py-2 text-right">
                            <button className="btn-ghost h-8 px-2" aria-label={`Foto de ${f.nome}`} onClick={() => setFotoContrato(f)}>
                              <Camera className="h-3.5 w-3.5" /> Foto
                            </button>
                            <button className="btn-ghost h-8 px-2" onClick={() => abrirForm({ ...f })}>
                              <Pencil className="h-3.5 w-3.5" /> Editar
                            </button>
                            <button type="button" className="btn-ghost h-8 px-2 text-red-600" aria-label={`Excluir contrato de ${f.nome}`} title="Excluir contrato" onClick={() => setApagando(f)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      <Modal
        aberto={!!form}
        onFechar={() => setForm(null)}
        titulo={form?.id ? "Editar contrato" : "Novo freelancer"}
        descricao="Ele não entra no quadro, na folha nem no organograma. O que se registra aqui é o combinado e a data em que ele acaba."
        largura="max-w-2xl"
        rodape={
          <>
            <button className="btn-ghost" onClick={() => setForm(null)}>Cancelar</button>
            <button className="btn-primary" onClick={salvar}>Salvar</button>
          </>
        }
      >
        {form && (
          <div className="grid gap-3 sm:grid-cols-2">
            {/* Veio do botão "Criar contrato": diz de onde saíram os dados e o
                que falta decidir. Nada foi gravado ainda. */}
            {!form.id && form.exColaboradorId && (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 sm:col-span-2">
                Preenchido com a ficha de {d.nomeColab(form.exColaboradorId)} em Colaboradores. Escolha a função e
                a data de fim, confira o resto e salve. Nada foi gravado ainda.
              </p>
            )}
            <Campo label="Nome" obrigatorio className="sm:col-span-2">
              <Input value={form.nome ?? ""} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
            </Campo>
            <Campo label="Apelido (login nos sistemas)" hint="minúsculo, sem acento: é com ele que a pessoa entra">
              <Input value={form.apelido ?? ""} placeholder="ex.: osmane"
                onChange={(e) => setForm({ ...form, apelido: e.target.value })} />
            </Campo>
            <Campo label="Função" hint="o que ele faz: instalador, montador, designer">
              <Input value={form.funcao ?? ""} onChange={(e) => setForm({ ...form, funcao: e.target.value })} />
            </Campo>
            <Campo label="CPF" obrigatorio={exigeCpf(form)}
              hint={exigeCpf(form) ? "obrigatório para instalador: o ID de 6 dígitos do PCP sai daqui" : undefined}>
              <Input value={form.cpf ?? ""} inputMode="numeric" onChange={(e) => setForm({ ...form, cpf: e.target.value })} />
              {form.cpfRecusado && (
                <p className="mt-1 text-xs text-amber-700">
                  Chegou de um aparelho o CPF <b>{form.cpfRecusado}</b>, que não confere (os dois últimos dígitos não
                  batem) e por isso não foi gravado. Confira o número com a pessoa e digite o certo aqui.
                </p>
              )}
            </Campo>
            <Campo label="CNPJ" hint="quando presta como empresa">
              <Input value={form.cnpj ?? ""} onChange={(e) => setForm({ ...form, cnpj: e.target.value })} />
            </Campo>
            <Campo label="Telefone"><Input value={form.telefone ?? ""} onChange={(e) => setForm({ ...form, telefone: e.target.value })} /></Campo>
            <Campo label="E-mail"><Input value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Campo>
            <Campo label="Início do contrato">
              <Input type="date" value={form.contratoInicio ?? ""}
                onChange={(e) => setForm({ ...form, contratoInicio: e.target.value })} />
            </Campo>
            <Campo label="Vale até" obrigatorio hint="vencido, o acesso fecha sozinho nos sistemas">
              <Input type="date" value={form.contratoFim ?? ""}
                onChange={(e) => setForm({ ...form, contratoFim: e.target.value })} />
            </Campo>
            <Campo label="Valor combinado">
              <Input inputMode="decimal" value={valorTexto}
                onChange={(e) => setValorTexto(e.target.value)} placeholder="Ex.: 1.250,50" />
            </Campo>
            <Campo label="Forma de pagamento" hint="por serviço, por dia, mensal">
              <Input value={form.formaPagamento ?? ""}
                onChange={(e) => setForm({ ...form, formaPagamento: e.target.value })} />
            </Campo>
            <Campo label="Quem responde por ele aqui dentro" className="sm:col-span-2"
              hint="sem RH para encerrar o contrato, alguém tem de ter nome">
              <Select value={form.responsavelId ?? ""}
                onChange={(e) => setForm({ ...form, responsavelId: e.target.value })}>
                <option value="">—</option>
                {d.colaboradores
                  .slice()
                  .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
                  .map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </Select>
            </Campo>
            <Campo label="Situação">
              <Select value={form.situacao ?? "ativo"}
                onChange={(e) => setForm({ ...form, situacao: e.target.value as Freelancer["situacao"] })}>
                <option value="ativo">Ativo</option>
                <option value="encerrado">Encerrado</option>
              </Select>
            </Campo>
            <Campo label="Observações" className="sm:col-span-2">
              <Textarea rows={2} value={form.observacoes ?? ""}
                onChange={(e) => setForm({ ...form, observacoes: e.target.value })} />
            </Campo>
          </div>
        )}
      </Modal>

      {podeEditar && fotoContrato && <FotoFreelancer key={fotoContrato.id} contrato={fotoContrato} fechar={() => setFotoContrato(null)} />}

      <ConfirmDialog
        aberto={!!apagando}
        onFechar={() => setApagando(null)}
        onConfirmar={() => {
          if (apagando) { remover(apagando.id); toast("Contrato apagado."); }
          setApagando(null);
        }}
        titulo="Apagar este contrato?"
        mensagem={`O registro de ${apagando?.nome ?? ""} some daqui, e com ele a data que fecha o acesso dele nos sistemas. Se ele só parou de trabalhar, prefira marcar como "encerrado": a porta fecha na hora e o histórico do combinado fica.`}
      />
    </div>
  );
}
