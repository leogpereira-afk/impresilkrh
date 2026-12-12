import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export type MesDiario = {
  competencia: string;
  rodada: string;
  estado: "aguardando" | "enviada" | "processando" | "concluida" | "falha";
  concluidaEm: string | null;
  resumo: Partial<Record<"gravados" | "novos" | "atualizados" | "vincular" | "codigosSemVinculo" | "abertos" | "revisar" | "iguais" | "duplicados" | "divergencias", number>>;
};

export function useFolhaDiaria(permitida: boolean) {
  const [meses, setMeses] = useState<MesDiario[] | null>(null);
  useEffect(() => {
    if (!permitida || !supabase) { setMeses([]); return; }
    const db = supabase;
    let saiu = false;
    let timer: number;
    async function consultar() {
      let lista: MesDiario[] = [];
      try {
        const { data, error } = await db.rpc("rh_folha_situacao").abortSignal(AbortSignal.timeout(12000));
        if (!error && Array.isArray(data)) lista = data;
      } catch { /* O histórico e a prévia manual continuam disponíveis. */ }
      if (saiu) return;
      setMeses(lista);
      timer = window.setTimeout(consultar, lista.some(emAndamento) ? 30000 : 300000);
    }
    void consultar();
    return () => { saiu = true; window.clearTimeout(timer); };
  }, [permitida]);
  return meses;
}

export const emAndamento = (m: MesDiario) => m.estado !== "concluida" && m.estado !== "falha";
export function situacaoDiaria(meses: MesDiario[], agora = Date.now()) {
  const finalizados = meses.filter(m => m.estado === "concluida");
  const horario = finalizados.map(m => Date.parse(m.concluidaEm ?? "")).filter(Number.isFinite);
  const ultima = horario.length ? Math.max(...horario) : null;
  const fuso = "America/Sao_Paulo";
  const esperada = new Date(agora - 5 * 3600000).toLocaleDateString("sv-SE", { timeZone: fuso });
  const atrasada = meses.length > 0 && meses.every(m => m.rodada < esperada);
  const falha = meses.some(m => m.estado === "falha");
  const emCurso = meses.some(emAndamento);
  const revisar = finalizados.reduce((n, m) => n + (m.resumo.revisar ?? 0), 0);
  const gravados = finalizados.reduce((n, m) => n + (m.resumo.gravados ?? 0), 0);
  const quando = ultima ? new Date(ultima).toLocaleString("pt-BR", {
    timeZone: fuso, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
  }) : "";
  const estado = !meses.length ? "Status indisponível" : falha ? "Falha na atualização"
    : atrasada ? "Atualização atrasada" : emCurso ? "Atualizando" : "Consulta concluída";
  return { estado, quando, gravados, revisar, alerta: !meses.length || falha || atrasada || revisar > 0 };
}
