import { useRef, useState } from "react";
import type { Freelancer } from "@/data/types";
import { formatBRL, formatDate } from "@/lib/format";
import { idDaPessoa } from "@/lib/identidade";
import { supabase } from "@/lib/supabase";
import type { MovimentoAdicional } from "../../../supabase/functions/_shared/adicionais";

type Props = {
  atualizar: () => void;
  bloqueado: boolean;
};

function falha(erro: unknown) {
  const msg = erro && typeof erro === "object" && "message" in erro ? String(erro.message) : "";
  if (/^(Confira |Aguarde |Aguardar |Ficha |Comprovante,|Já há |Acesso restrito|Confirme |Leitura desatualizada|Título fora|Este título)/.test(msg)) return msg;
  return "O servidor não confirmou. Atualize a leitura antes de tentar novamente.";
}

export function SincronizarCaixa({ ano, atualizar, bloqueado }: Props & { ano: number }) {
  const [mensagem, avisar] = useState("");
  const [enviando, enviar] = useState(false);
  const trava = useRef(false);
  async function solicitar() {
    if (bloqueado || trava.current || !supabase ||
        !window.confirm("Consultar as baixas de " + ano + " no Mubisys? A consulta não altera pagamentos, contratos ou o relatório de referência.")) return;
    trava.current = true;
    enviar(true);
    try {
      const { error } = await supabase.rpc("rh_sincronizar_caixa", { p_ano: ano });
      if (error) throw error;
      avisar("Consulta solicitada. Acompanhe o estado e a hora de cada mês abaixo.");
      atualizar();
    } catch (e) { avisar(falha(e)); }
    finally { trava.current = false; enviar(false); }
  }
  return <>
    <button className="btn-outline" type="button" disabled={bloqueado || enviando} onClick={solicitar}>
      {enviando ? "Solicitando…" : "Sincronizar com o Mubi"}
    </button>
    {mensagem && <span role="status" className="text-xs">{mensagem}</span>}
  </>;
}

export function VincularFreelancer({ linha, contratos, bloqueado, atualizar }: Props & {
  linha: MovimentoAdicional;
  contratos: Freelancer[];
}) {
  const [aberto, abrir] = useState(false);
  const [id, selecionar] = useState("");
  const [referencia, definir] = useState("");
  const [confirma, confirmar] = useState(false);
  const [mensagem, avisar] = useState("");
  const [gravando, gravar] = useState(false);
  const trava = useRef(false);
  const contrato = contratos.find(f => f.id === id);
  const historico = !contrato?.contratoInicio || !contrato.contratoFim ||
    linha.dia < contrato.contratoInicio || linha.dia > contrato.contratoFim;
  const pessoa = contrato?.idPessoa;
  const permitido = !bloqueado && !gravando && !!pessoa && !!linha.vencimento &&
    /^[a-z0-9_-]{8,80}$/i.test(referencia.trim()) && confirma;
  async function salvar() {
    if (!supabase || trava.current || !permitido || !contrato || !pessoa) return;
    trava.current = true;
    gravar(true);
    try {
      const {data, error} = await supabase.rpc("rh_vincular_freelancer", {
        p_titulo: linha.id, p_contrato: contrato.id, p_pessoa: pessoa, p_dia: linha.dia,
        p_vencimento: linha.vencimento, p_codigo: linha.codigo, p_centavos: linha.centavos,
        p_referencia: referencia.trim(), p_historico: historico,
      });
      if (error || !["existente", "gravado"].includes(data)) throw error;
      avisar(data === "existente" ? "Vínculo já registrado." : "Vínculo salvo. Aguardando a leitura.");
      definir(""); confirmar(false); abrir(false); atualizar();
    } catch (e) { avisar(falha(e)); confirmar(false); }
    finally { trava.current = false; gravar(false); }
  }
  const mudar = (id: string) => { selecionar(id); confirmar(false); definir(""); avisar(""); };
  return <div className="whitespace-normal text-left text-xs">
    {!aberto ? <button type="button" className="text-brand underline disabled:opacity-50"
      disabled={bloqueado} onClick={() => abrir(true)}>Vincular freelancer</button> :
      <div className="my-2 grid w-72 gap-2 rounded-xl bg-slate-50 p-3">
        <strong>Título {linha.id} · {formatDate(linha.dia)} · {formatBRL(linha.centavos / 100)}</strong>
        <label>Prestador
          <select className="mt-1 w-full rounded-lg border p-2" value={id} disabled={gravando} onChange={e => mudar(e.target.value)}>
            <option value="">Escolher por nome e ID…</option>
            {contratos.filter(f => f.idPessoa && !f.idPessoaBloqueado).map(f =>
              <option key={f.id} value={f.id}>{f.nome} · ID {idDaPessoa(f)} · {f.situacao}</option>)}
          </select>
        </label>
        {contrato && historico && <span className="text-amber-900">Pagamento fora da vigência confirmada. O vínculo histórico mantém as datas e o acesso originais.</span>}
        <label>Referência única do extrato (FITID)
          <input className="mt-1 w-full rounded-lg border p-2" autoComplete="off" value={referencia} maxLength={80} disabled={gravando}
            onChange={e => { definir(e.target.value); confirmar(false); }} />
        </label>
        <span>Use o identificador do movimento, sem CPF ou número de conta. A baixa já faz parte do caixa.</span>
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={confirma} disabled={gravando || !pessoa || !referencia.trim()}
            onChange={e => confirmar(e.target.checked)} />
          {historico ? "Conferi a prestação histórica, o favorecido e a saída única no extrato." : "Conferi o prestador e a saída única no extrato."}
        </label>
        <div className="flex gap-2">
          <button type="button" className="btn-primary" disabled={!permitido} onClick={salvar}>Confirmar vínculo</button>
          <button type="button" disabled={gravando} onClick={() => { mudar(""); abrir(false); }}>Cancelar</button>
        </div>
      </div>}
    {mensagem && <p role="status" className="max-w-64">{mensagem}</p>}
  </div>;
}
