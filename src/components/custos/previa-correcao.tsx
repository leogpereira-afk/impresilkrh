import { useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { compLabel, ehManual } from "@/lib/custos";
import { pagoNaFolha } from "@/lib/folhaDiariaCobertura";
import type { Pagamento } from "@/data/types";
import type { CorrecaoFolha } from "@/lib/correcaoFolha";

type Troca = { p: Pagamento; ajuste: NonNullable<CorrecaoFolha["conserto"]>; bloqueio: string; chave: string };
type Proposta = { itens: CorrecaoFolha[]; antes: Pagamento[] };

function agrupar({ itens, antes }: Proposta) {
  const porId = new Map(antes.map(p => [p.id, p]));
  const grupos = new Map<string, Troca[]>();
  for (const { pagamentoIds, conserto: ajuste } of itens) {
    if (!ajuste) continue;
    for (const id of pagamentoIds) {
      const p = porId.get(id);
      if (!p) continue;
      const bloqueio = ehManual(p) ? "Manual" : !pagoNaFolha(p) ? "Baixa não confirmada"
        : ajuste.campo === "tipo" && p.tipoTravado ? "Tipo fixado" : "";
      const regra = ajuste.campo === "competencia" ? "Vencimento" : ajuste.travar ? "Descrição · fixa o tipo" : "Conta do ERP";
      const titulo = `${p[ajuste.campo]} → ${ajuste.para} · ${regra}`;
      const grupo = grupos.get(titulo) ?? [];
      grupo.push({ p, ajuste, bloqueio, chave: ajuste.campo + ":" + id });
      grupos.set(titulo, grupo);
    }
  }
  return [...grupos];
}

export function PreviaCorrecao({ proposta, nomeDe, anoInicial, onFechar, onCorrigir }: {
  proposta: Proposta;
  nomeDe: (id: string) => string;
  anoInicial?: string;
  onFechar: () => void;
  onCorrigir: (itens: CorrecaoFolha[], antes: Pagamento[]) => void;
}) {
  const grupos = useMemo(() => agrupar(proposta), [proposta]);
  const anos = [...new Set(grupos.flatMap(([, g]) => g.map(t => t.p.competencia.slice(0, 4))))].sort().reverse();
  const [ano, setAno] = useState(anoInicial || anos[0]);
  const [marcadas, marcar] = useState(new Set<string>());
  const visiveis = grupos.map(([titulo, g]) => ({ titulo, linhas: g.filter(t => t.p.competencia.slice(0, 4) === ano) })).filter(g => g.linhas.length);
  const todas = visiveis.flatMap(g => g.linhas);
  const selecionadas = todas.filter(t => !t.bloqueio && marcadas.has(t.chave));
  const total = new Set(selecionadas.map(t => t.p.id)).size;
  const protegidas = new Set(todas.filter(t => t.bloqueio).map(t => t.p.id)).size;
  function selecionar(linhas: Troca[], sim: boolean) {
    const novas = new Set(marcadas);
    for (const t of linhas) if (!t.bloqueio) { if (sim) novas.add(t.chave); else novas.delete(t.chave); }
    marcar(novas);
  }
  return <Modal aberto titulo="Revisar correções da folha" largura="max-w-3xl" onFechar={onFechar}
    descricao="Confira um ano de cada vez. Marque os grupos ou as linhas que deseja corrigir. Valores, pessoas e vínculos serão preservados."
    rodape={<>
      <button type="button" className="btn-outline" onClick={onFechar}>Cancelar</button>
      <button type="button" className="btn-primary" disabled={!total} onClick={() => {
        onFechar();
        onCorrigir(selecionadas.map(t => ({ pagamentoIds: [t.p.id], conserto: t.ajuste })), proposta.antes);
      }}>Corrigir {total} em {ano}</button>
    </>}>
    <label className="flex items-center gap-2 text-sm font-semibold">Ano da competência
      <select className="input w-auto" value={ano} onChange={e => { setAno(e.target.value); marcar(new Set()); }}>
        {[...new Set([ano, ...anos])].map(a => <option key={a}>{a}</option>)}
      </select>
    </label>
    {!todas.length && <p className="mt-2 text-sm">Sem sugestões neste ano.</p>}
    {!!protegidas && <p className="my-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-950">{protegidas} {protegidas === 1 ? "lançamento protegido" : "lançamentos protegidos"}. Confira os motivos nas linhas abaixo.</p>}
    {visiveis.map(({ titulo, linhas }) => {
      const livres = linhas.filter(t => !t.bloqueio);
      return <section key={titulo} className="mt-3 rounded-xl border border-slate-200 p-3">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={!!livres.length && livres.every(t => marcadas.has(t.chave))}
            disabled={!livres.length} onChange={e => selecionar(livres, e.target.checked)} />
          {titulo}
        </label>
        <details className="mt-1 pl-5 text-xs">
          <summary className="cursor-pointer font-medium">{livres.length} de {linhas.length} {livres.length === 1 ? "disponível" : "disponíveis"} · Ver lançamentos</summary>
          {linhas.map(t => <label key={t.chave} className="mt-1 flex items-start gap-2 border-t py-1.5">
            <input type="checkbox" checked={marcadas.has(t.chave)} disabled={!!t.bloqueio} onChange={e => selecionar([t], e.target.checked)} />
            <span className="min-w-0 break-words">
              <strong>{compLabel(t.p.competencia)} · {nomeDe(t.p.colaboradorId)}</strong>
              {t.bloqueio && <strong className="text-amber-800"> · {t.bloqueio}</strong>}
              <span className="block text-slate-600">{t.p.idMubi || t.p.id} · {t.p.descricao}</span>
            </span>
          </label>)}
        </details>
      </section>;
    })}
    <p className="mt-3 text-xs text-slate-600">O RH grava o lote inteiro no aparelho antes de enviar as alterações à nuvem. Um tipo fixado permanece nas importações seguintes.</p>
  </Modal>;
}
