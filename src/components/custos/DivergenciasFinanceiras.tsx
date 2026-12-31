import { useMemo, useRef, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, History } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { contextoDoUsuario } from "@/lib/armazenamentoUsuario";
import { compararFinanceiro, natureza, type Proposta, type Regras } from "@/lib/controleFinanceiro";
import { aplicarRevisao, type ComparacaoERP } from "@/lib/revisarDivergencias";
import { compLabel, idMubiDe } from "@/lib/custos";
import { formatBRL, formatDate } from "@/lib/format";
import { idDaPessoa } from "@/lib/identidade";
import { buscarHistoricoMubi } from "@/lib/mubiPagamentos";
import { mesGestao, type FonteGestao } from "@/lib/gestaoCustos";
import { semCopiasDeBaixas } from "@/lib/painelIndividual";
import { pagoNaFolha } from "@/lib/folhaDiariaCobertura";
import type { RetratoFolha, Pagamento } from "@/data/types";

const quantidade = (n:number) => n===1?"1 alteração":n+" alterações";
const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export function DivergenciasFinanceiras({
  fonte,
  comp,
  regras,
  historico,
  ocupado,
}: {
  fonte: FonteGestao;
  comp: string;
  regras: Regras;
  historico: RetratoFolha[];
  ocupado: boolean;
}) {
  const [busca, setBusca] = useState(""),
    [motivo, setMotivo] = useState(""),
    [limite, setLimite] = useState(12);
  const [titulos, setTitulos] = useState(""),
    [mensagem, setMensagem] = useState(""),
    [lendo, setLendo] = useState(false);
  const [leitura, setLeitura] = useState<ComparacaoERP>(),
    [selecao, setSelecao] = useState<string[]>([]);
  const [previa, setPrevia] = useState<Proposta[]>([]);
  const vivo = useRef(true),
    travado = useRef(false);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);
  const pessoas = useMemo(() => new Map(fonte.colaboradores.map((c) => [c.id, c])), [fonte]);
  const nome = (id: string) => {
    const c = pessoas.get(id);
    return c ? c.nome + " · ID " + (idDaPessoa(c) || "a conferir") : "Ficha indisponível";
  };
  const alvo = [...new Set(titulos.split(/[,;\s]+/).filter(Boolean))];
  const compMes = useMemo(() => mesGestao(fonte, comp), [fonte, comp]);
  const somaSocios =
    semCopiasDeBaixas(fonte.todos, new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }))
      .filter(
        (p) =>
          p.competencia === comp && natureza(p, pessoas.get(p.colaboradorId)) === "Societário" && pagoNaFolha(p),
      )
      .reduce((s, p) => s + Math.round(p.valor * 100), 0) / 100;
  const alertas = useMemo(
    () => compararFinanceiro(fonte.todos, fonte.colaboradores, regras, leitura),
    [fonte, regras, leitura],
  );
  const consultaPorTitulo = useMemo(() => new Map(leitura?.linhas.map((l) => [l.idMubi, l])), [leitura]);
  const recorte = alertas.filter(({ p }) =>
    alvo.length ? alvo.includes(idMubiDe(p) || "") : p.competencia === comp,
  );
  const linhas = recorte.filter(
    (a) =>
      (!motivo || a.motivos.includes(motivo)) &&
      normal([nome(a.p.colaboradorId), idMubiDe(a.p), a.p.tipo, a.motivos.join(" ")].join(" ")).includes(
        normal(busca.trim()),
      ),
  );
  const mudar = () => {
    setLimite(12);
    setSelecao([]);
    setPrevia([]);
  };
  const reset = () => {
    mudar();
    setLeitura(undefined);
    setMensagem("");
    setBusca("");
    setMotivo("");
  };
  const selecionadas = linhas.flatMap((a) => (a.proposta && selecao.includes(a.p.id) ? [a.proposta] : []));
  const ocupadoAgora = ocupado || lendo;
  async function ler() {
    if (ocupadoAgora || travado.current) return;
    reset();
    if (alvo.length > 50 || alvo.some((t) => !/^\d{1,18}$/.test(t)))
      return setMensagem("Informe até 50 títulos numéricos separados por espaço.");
    const salvos = fonte.todos.filter((p) => alvo.includes(idMubiDe(p) || ""));
    const faltam = alvo.filter((t) => !salvos.some((p) => idMubiDe(p) === t));
    if (faltam.length)
      return setMensagem(
        "Sem vínculo gravado no RH para " +
          faltam.join(", ") +
          ". Use a conferência mensal para consultar novas baixas.",
      );
    const meses = alvo.length ? [...new Set(salvos.map((p) => p.competencia))] : [comp];
    const contexto = contextoDoUsuario();
    travado.current = true;
    setLendo(true);
    try {
      setMensagem("Consultando o Mubisys…");
      const r = await buscarHistoricoMubi(
        meses,
        (n, total) => {
          if (vivo.current) setMensagem("Conferindo " + n + " de " + total + " competências…");
        },
        () => !vivo.current,
      );
      if (!vivo.current || contexto !== contextoDoUsuario()) return;
      if (r.truncado || r.falhas.length || meses.some((m) => !r.competenciasLidas.includes(m))) throw Error();
      const trazidas = r.linhas.filter((l) => !alvo.length || alvo.includes(l.idMubi));
      setLeitura({ linhas: trazidas, meses, em: Date.now(), contexto });
      setMensagem(
        "Consulta concluída · " +
          trazidas.length +
          " títulos pagos retornados. Confira cada proposta antes de marcar.",
      );
    } catch {
      if (vivo.current)
        setMensagem("Leitura incompleta. Refaça a consulta ao Mubisys. Nenhuma proposta foi liberada.");
    } finally {
      travado.current = false;
      if (vivo.current) setLendo(false);
    }
  }
  async function salvar() {
    if (!leitura || travado.current || ocupadoAgora || !previa.length) return;
    travado.current = true;
    setLendo(true);
    try {
      const n = await aplicarRevisao(leitura, previa);
      reset();
      setMensagem(quantidade(n) + ". Confira a sincronização em Nuvem.");
    } catch {
      reset();
      setMensagem("Lote cancelado. Confira a conexão, a sessão e os dados antes de consultar novamente.");
    } finally {
      travado.current = false;
      setLendo(false);
    }
  }
  const recentes = historico.filter((h) => h.autorRevisao).sort((a, b) => b.em.localeCompare(a.em));
  const origem = (p: Pagamento) => {
    const l = consultaPorTitulo.get(idMubiDe(p) || "");
    if (!l) return null;
    return (
      <p className="text-xs text-slate-600">
        Mubisys · {l.nome.replace(/[0-9]/g, "•")} · {l.planoContas} · {formatBRL(l.valor)} · {l.status}{" "}
        {l.dataPagamento && formatDate(l.dataPagamento)}
      </p>
    );
  };
  const detalhe = (p: Pagamento) => (
    <>
      {compLabel(p.competencia)} · {p.tipo} · {formatBRL(p.valor)} · vence {formatDate(p.dataPagamento)}
      {p.pagoEm ? " · pago em " + formatDate(p.pagoEm) : ""}
    </>
  );
  return (
    <section
      aria-label="Divergências financeiras"
      className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <h2 className="flex items-center gap-2 font-semibold text-brand-ink">
        <ShieldCheck className="h-5 w-5 text-teal-700" />
        Divergências financeiras
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Custos de {compLabel(comp)} por competência · {compMes.parcial ? "base parcial" : "base do RH"}. O quadro
        abaixo separa as baixas e o rateio, sem provisões.
      </p>
      <div className="my-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {(
          [
            ["Pago à equipe", compMes.pago],
            ["Encargos individuais", compMes.encargos],
            ["Custos coletivos", compMes.coletivo],
            ["Societário", somaSocios],
          ] as const
        ).map(([label, v]) => (
          <div key={label} className="rounded-xl bg-slate-50 p-3">
            <div className="text-xs text-slate-600">{label}</div>
            <b className="tabular-nums">{v == null ? "Sem base" : formatBRL(v)}</b>
          </div>
        ))}
      </div>
      <details className="mb-3 text-sm">
        <summary className="cursor-pointer font-semibold">
          Composição do rateio · {compMes.divisor} pessoas
        </summary>
        {compMes.pendentesRateio > 0 && (
          <p>{compMes.pendentesRateio} contas sem baixa confirmada ficam fora do rateio.</p>
        )}
        {compMes.gerais.map((g) => (
          <p key={g.codigo}>
            {g.nome} · {formatBRL(g.valor)}
          </p>
        ))}
        {compMes.linhas
          .filter((l) => l.rateio != null)
          .map((l) => (
            <p key={l.pessoa.id}>
              {nome(l.pessoa.id)} · {formatBRL(l.rateio!)}
            </p>
          ))}
        {compMes.coletivo == null && <p>Sem base coletiva confirmada.</p>}
      </details>
      <div className="rounded-xl bg-slate-50 p-3 text-sm">
        <label className="font-medium">
          Títulos do Mubisys{" "}
          <span className="font-normal text-slate-600">· opcional, até 50 de qualquer competência</span>
          <input
            className="mt-1 block w-full rounded-lg border p-2"
            disabled={ocupadoAgora}
            value={titulos}
            onChange={(e) => {
              reset();
              setTitulos(e.target.value);
            }}
            placeholder="Deixe em branco para conferir o mês ou informe os números separados por espaço"
          />
        </label>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button className="btn-primary" disabled={ocupadoAgora} onClick={() => void ler()}>
            Comparar com o Mubisys
          </button>
          <span role="status">
            {mensagem ||
              (alvo.length
                ? alvo.length + " títulos em consulta local"
                : "Alertas dos registros locais. Compare para verificar a origem e a baixa.")}
          </span>
        </div>
      </div>
      <div className="my-3 flex flex-wrap items-center gap-2 text-sm">
        <input
          className="min-w-0 flex-1 rounded-lg border p-2"
          aria-label="Filtrar divergências"
          placeholder="Buscar pessoa, verba ou título"
          value={busca}
          onChange={(e) => {
            mudar();
            setBusca(e.target.value);
          }}
        />
        <select
          className="max-w-full rounded-lg border p-2"
          aria-label="Motivo da divergência"
          value={motivo}
          onChange={(e) => {
            mudar();
            setMotivo(e.target.value);
          }}
        >
          <option value="">Todos os motivos</option>
          {[...new Set(recorte.flatMap((a) => a.motivos))].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <strong>{linhas.length} com alerta</strong>
      </div>
      <ul className="divide-y text-sm">
        {linhas.slice(0, limite).map(({ p, motivos, sugestao, proposta }) => (
          <li className="grid gap-2 py-3 md:grid-cols-2" key={p.id}>
            <div>
              <Link
                className="font-semibold text-brand underline"
                to={"/colaboradores/" + encodeURIComponent(p.colaboradorId)}
              >
                {nome(p.colaboradorId)}
              </Link>
              <p>{detalhe(p)}</p>
              <span className="text-xs text-slate-600">
                Título {idMubiDe(p) || "sem número"} · {natureza(p, pessoas.get(p.colaboradorId))}
              </span>
              {origem(p)}
            </div>
            <div>
              <b className="text-amber-800">{motivos.join(" · ")}</b>
              <p>{sugestao}</p>
              {proposta && (
                <label className="mt-2 block rounded-lg bg-teal-50 p-2 text-teal-900">
                  <input
                    type="checkbox"
                    aria-label={"Revisar título " + idMubiDe(p)}
                    disabled={ocupadoAgora}
                    checked={selecao.includes(p.id)}
                    onChange={(e) =>
                      setSelecao(e.target.checked ? [...selecao, p.id] : selecao.filter((x) => x !== p.id))
                    }
                  />{" "}
                  {proposta.destino}
                </label>
              )}
            </div>
          </li>
        ))}
      </ul>
      {!linhas.length && <p className="py-2 text-sm">Sem alertas neste filtro.</p>}
      {linhas.length > limite && (
        <button className="btn-outline" onClick={() => setLimite(limite + 25)}>
          Mostrar mais alertas
        </button>
      )}
      {selecionadas.length > 0 && (
        <button className="btn-primary" disabled={ocupadoAgora} onClick={() => setPrevia(selecionadas)}>
          Revisar {quantidade(selecionadas.length)}
        </button>
      )}
      <details className="mt-3 border-t pt-3 text-sm">
        <summary className="cursor-pointer font-medium">
          <History className="mr-1 inline h-4 w-4" />
          Histórico das revisões
        </summary>
        {!recentes.length && <p>Nenhuma decisão registrada neste painel.</p>}
        {recentes.map((h) => (
          <details className="py-1" key={h.id}>
            <summary className="cursor-pointer">
              {new Date(h.em).toLocaleString("pt-BR")} · {nome(h.autorRevisao!)} · {quantidade(h.tocados.length)}{" "}
              {h.usado ? "· desfeita" : ""}
            </summary>
            {h.tocados.map((t) => (
              <p key={t.id}>
                Título {t.antes && idMubiDe(t.antes)} · {t.antes && nome(t.antes.colaboradorId)} · {t.antes?.tipo}{" "}
                → {t.depois?.tipo ?? "Vínculo arquivado"}
              </p>
            ))}
          </details>
        ))}
        <p className="mt-2 text-xs">A última aplicação pode ser desfeita na seção de pagamentos desta tela.</p>
      </details>
      <Modal
        aberto={!!previa.length}
        titulo="Confirmar revisão financeira"
        largura="max-w-2xl"
        onFechar={() => {
          if (!lendo) setPrevia([]);
        }}
        rodape={
          <>
            <button className="btn-outline" disabled={lendo} onClick={() => setPrevia([])}>
              Voltar
            </button>
            <button className="btn-primary" disabled={ocupadoAgora} onClick={() => void salvar()}>
              Confirmar {quantidade(previa.length)}
            </button>
          </>
        }
      >
        <p className="mb-2 text-sm">
          Somente os vínculos de fornecedor marcados saem da ficha. As reclassificações preservam o valor e ficam
          protegidas contra novas importações. O Mubisys permanece intacto.
        </p>
        {previa.map(({ p, destino }) => (
          <div className="border-t py-2 text-sm" key={p.id}>
            <b>
              Título {idMubiDe(p)} · {nome(p.colaboradorId)}
            </b>
            <p>{detalhe(p)}</p>
            {origem(p)}
            <strong>{destino}</strong>
          </div>
        ))}
      </Modal>
    </section>
  );
}
