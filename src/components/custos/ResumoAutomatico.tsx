import { ChevronRight } from "lucide-react";
import { compLabel } from "@/lib/custos";
import { formatBRL } from "@/lib/format";
import { emAndamento, leituraDoDia, type MesDiario } from "@/lib/folhaDiaria";
import type { coberturaFolha } from "@/lib/folhaDiariaCobertura";

type Props = {
  mes: string;
  pago: number;
  cobertura: ReturnType<typeof coberturaFolha>;
  rodada?: MesDiario;
  esperada: string;
  inicial: boolean;
  parcial: boolean;
  falha: boolean;
  antesDaJanela: boolean;
  onAbrirTotal?: () => void;
};

export function ResumoAutomatico({ mes, pago, cobertura, rodada, esperada, inicial, parcial, falha, antesDaJanela, onAbrirTotal }: Props) {
  const fim = rodada?.concluidaEm ? new Date(rodada.concluidaEm) : null;
  const hora = fim && Number.isFinite(fim.getTime()) ? fim.toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
  }) : "";
  const atual = !falha && leituraDoDia(rodada, esperada);
  const estado = falha || rodada?.estado === "falha" ? "Atualização indisponível"
    : inicial || (rodada && emAndamento(rodada)) ? "Atualizando"
    : atual ? "Leitura do Mubi" : "Aguardando atualização";
  const comPago = cobertura.pagos > 0;
  const titulo = antesDaJanela ? "Período ainda não iniciado" : !comPago ? "Sem baixa confirmada"
    : parcial ? "Total parcial" : "Pago à equipe";
  const conteudoTotal = <>
    <span className="block text-xs text-slate-600">{compLabel(mes)} · {titulo}</span>
    <strong className="mt-0.5 block text-xl font-semibold tabular-nums">{comPago ? formatBRL(pago) : "—"}</strong>
  </>;
  return (
    <section aria-label="Folha automática" role="status"
      className="grid gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-brand-ink sm:grid-cols-3">
      {comPago && onAbrirTotal ? <button type="button" aria-haspopup="dialog" onClick={onAbrirTotal}
        className="flex items-center justify-between gap-2 rounded-lg text-left hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
        <span>{conteudoTotal}</span><ChevronRight size={15} className="mr-2 shrink-0" aria-hidden="true" />
      </button> : <div>{conteudoTotal}</div>}
      <div>
        <p className="font-semibold">{antesDaJanela ? "Início no dia 16" :
          cobertura.cobertas + " de " + cobertura.quadro + " pessoas com baixa"}</p>
        <p className="mt-1 text-xs text-slate-600">{antesDaJanela ? "Vencimentos até o dia 15 seguinte"
          : cobertura.semBaixa.length ? cobertura.semBaixa.length + " sem pagamento identificado"
          : parcial ? "Dados parciais. A comparação aguarda o fechamento." : "Pagamentos confirmados no RH"}</p>
      </div>
      <div>
        <p className="font-semibold">{estado}</p>
        <p className="mt-1 text-xs text-slate-600">{hora && rodada?.estado === "concluida"
          ? (atual ? "" : "Última leitura em ") + hora + " (Brasília)" : "Rotina diária às 5h de Brasília"}</p>
      </div>
    </section>
  );
}
