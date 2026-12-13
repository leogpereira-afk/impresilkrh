export type MesDiario = {
  competencia: string;
  rodada: string;
  estado: "aguardando" | "enviada" | "processando" | "concluida" | "falha";
  concluidaEm: string | null;
  resumo: Partial<Record<"gravados" | "novos" | "atualizados" | "vincular" | "codigosSemVinculo" | "abertos" | "revisar" | "iguais" | "duplicados" | "divergencias", number>> & { motivos?: Record<string, number> };
};

export function diaDaRodada(agora = Date.now()) {
  return new Date(agora - 5 * 3600000).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

export function leituraDoDia(m: MesDiario | undefined, esperada: string) {
  if (m?.estado !== "concluida" || m.rodada !== esperada || !m.concluidaEm) return false;
  const fim = new Date(m.concluidaEm);
  return Number.isFinite(fim.getTime()) &&
    fim.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }) >= esperada;
}

const rotulos: Record<string, string> = {
  semVinculo: "sem vínculo seguro", generico: "origem genérica", cnpj: "conferir CNPJ",
  identificador: "identificador", conta: "conta a conferir", valor: "valor a conferir", data: "data a conferir",
  estado: "situação da baixa", conflito: "vínculo conflitante",
};
export function motivosDaConsulta(m?: MesDiario) {
  if (m?.estado !== "concluida" || !m.resumo.revisar) return [];
  const motivos = Object.entries(m.resumo.motivos ?? {})
    .filter(([k, n]) => Object.prototype.hasOwnProperty.call(rotulos, k) && Number.isInteger(n) && n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${n} ${rotulos[k]}`);
  if (m.resumo.duplicados) motivos.push(`${m.resumo.duplicados} duplicidades`);
  if (m.resumo.divergencias) motivos.push(`${m.resumo.divergencias} divergências`);
  return motivos;
}

export const emAndamento = (m: MesDiario) => m.estado !== "concluida" && m.estado !== "falha";
export function situacaoDiaria(meses: MesDiario[], agora = Date.now()) {
  const finalizados = meses.filter(m => m.estado === "concluida");
  const horario = finalizados.map(m => Date.parse(m.concluidaEm ?? "")).filter(Number.isFinite);
  const ultima = horario.length ? Math.max(...horario) : null;
  const fuso = "America/Sao_Paulo";
  const esperada = diaDaRodada(agora);
  const atrasada = meses.some(m => m.rodada !== esperada || (m.estado === "concluida" && !leituraDoDia(m, esperada)));
  const falha = meses.some(m => m.estado === "falha");
  const emCurso = meses.some(emAndamento);
  const revisar = finalizados.reduce((n, m) => n + (m.resumo.revisar ?? 0), 0);
  const gravados = finalizados.reduce((n, m) => n + (m.resumo.gravados ?? 0), 0);
  const quando = ultima ? new Date(ultima).toLocaleString("pt-BR", {
    timeZone: fuso, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
  }) : "";
  const estado = !meses.length ? "Status indisponível" : falha ? "Falha na atualização"
    : atrasada ? "Atualização atrasada" : emCurso ? "Atualizando" : "Consulta concluída";
  const abertos = finalizados.reduce((n, m) => n + (m.resumo.abertos ?? 0), 0);
  return { estado, quando, gravados, revisar, abertos, concluidas: finalizados.length, atrasada,
    alerta: !meses.length || falha || atrasada || revisar > 0 || abertos > 0 };
}
