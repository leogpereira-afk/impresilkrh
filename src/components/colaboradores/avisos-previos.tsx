import { CalendarClock } from "lucide-react";
import { Link } from "react-router-dom";
import { Avatar } from "@/components/ui/misc";
import type { Colaborador } from "@/data/types";
import type { PessoaEmAviso } from "@/lib/avisoPrevio";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { idDaPessoa } from "@/lib/identidade";

function prazo(dias: number) {
  if (dias < 0) return "Prazo vencido · conferir";
  if (dias === 0) return "Termina hoje";
  if (dias === 1) return "Termina amanhã";
  return `Faltam ${dias} dias`;
}

export function AvisosPrevios({ avisos, nomeCargo, aoPressionarFicha }: {
  avisos: PessoaEmAviso[];
  nomeCargo: (c: Colaborador) => string;
  aoPressionarFicha?: React.PointerEventHandler<HTMLAnchorElement>;
}) {
  if (!avisos.length) return null;
  return (
    <section aria-label="Aviso prévio" className="mb-4 rounded-2xl border-2 border-sky-200 bg-sky-50 p-3 sm:p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-800">
          <CalendarClock aria-hidden className="h-5 w-5" />
        </span>
        <div>
          <h3 className="font-bold text-slate-800">
            {avisos.length} {avisos.length === 1 ? "pessoa está" : "pessoas estão"} em aviso prévio
          </h3>
          <p className="text-xs text-slate-600">Término previsto do aviso. Selecione a pessoa para abrir a ficha.</p>
        </div>
      </div>
      <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))]">
        {avisos.map(({ c, fim, dias }) => {
          const id = idDaPessoa(c);
          const urgente = dias !== null && dias <= 7;
          return (
            <Link key={c.id} to={`/colaboradores/${c.id}`} onPointerDown={aoPressionarFicha}
              className={cn("flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-white p-3 transition hover:shadow-md",
                urgente ? "border-red-300" : dias === null ? "border-amber-300" : "border-sky-200")}>
              <div className="flex min-w-0 flex-[1_1_11rem] items-center gap-3">
                <Avatar nome={c.nome} foto={c.fotoDataUrl} size="sm" />
                <div className="min-w-0 break-words">
                  <p className="text-sm font-semibold text-slate-800">
                    {c.nome}
                    {id && <span className="ml-2 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-normal text-slate-600">ID {id}</span>}
                  </p>
                  <p className="text-xs text-slate-600">{nomeCargo(c)}</p>
                </div>
              </div>
              {fim && dias !== null ? (
                <div className="ml-auto text-right">
                  <time dateTime={fim} className={cn("text-sm font-bold tabular-nums", urgente ? "text-red-700" : "text-sky-800")}>
                    {dias < 0 ? "Previsto para" : "Até"} {formatDate(fim)}
                  </time>
                  <p className="text-xs text-slate-600">{prazo(dias)}</p>
                </div>
              ) : <span className="ml-auto text-sm font-semibold text-amber-800">Data a confirmar</span>}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
