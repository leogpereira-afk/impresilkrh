import type { Colaborador, Pagamento } from "@/data/types";
import { conferirCompetencia, ehDoMubi, ehManual } from "./custos";
import { TIPOS_ENCARGO } from "./folha";
import { tituloPago, tituloCancelado } from "./mubiPagamentos";
import { quadroDoMes } from "./quadroNoMes";
import { ehSocio } from "./societario";
import { leituraDoDia, type MesDiario } from "./folhaDiaria";

export const INICIO_FOLHA_DIARIA = "2026-01";

// Um título do ERP sem confirmação não é um lançamento legado de planilha.
// A coleção de origem permanece íntegra para a prévia, a edição e o desfazer.
export function baixaIndefinida(p: Pagamento) {
  if (p.competencia < INICIO_FOLHA_DIARIA || !ehDoMubi(p) || ehManual(p)) return false;
  if (!p.statusErp?.trim()) return true;
  if (!tituloPago(p.statusErp)) return false;
  const dia = p.pagoEm || "";
  return !/^\d{4}-\d{2}-\d{2}$/.test(dia) || !Number.isFinite(Date.parse(dia))
    || new Date(dia).toISOString().slice(0, 10) !== dia;
}
export function pagoNaFolha(p: Pagamento) {
  return !baixaIndefinida(p) && tituloPago(p.statusErp);
}
export function recebidoNaFolha(p: Pagamento) {
  return pagoNaFolha(p) && !TIPOS_ENCARGO.includes(p.tipo);
}

export function coberturaFolha(comp: string, pessoas: Colaborador[], pagamentos: Pagamento[], rodada?: MesDiario) {
  const equipe = pessoas.filter(c => !ehSocio(c));
  const ids = new Set(equipe.map(c => c.id));
  const doMes = pagamentos.filter(p => p.competencia === comp && ids.has(p.colaboradorId));
  const pagos = doMes.filter(recebidoNaFolha);
  const quadro = quadroDoMes(equipe, comp, pagos);
  const comBaixa = new Set(pagos.map(p => p.colaboradorId));
  const semBaixa = quadro.filter(c => !comBaixa.has(c.id));
  const indefinidos = doMes.filter(baixaIndefinida);
  const pendentes = doMes.filter(p => !tituloCancelado(p.statusErp) && !tituloPago(p.statusErp));
  const finalizada = rodada?.competencia === comp && rodada.estado === "concluida" ? rodada : undefined;
  const revisar = finalizada?.resumo.revisar ?? 0;
  const abertos = finalizada?.resumo.abertos ?? 0;
  const parcial = !!comp && (semBaixa.length > 0 || indefinidos.length > 0 || pendentes.length > 0
    || revisar > 0 || abertos > 0 || (!!rodada && !finalizada));
  return { quadro: quadro.length, cobertas: quadro.length - semBaixa.length, semBaixa, indefinidos,
    pagos: pagos.length, pendentes: pendentes.length, revisar, abertos, parcial };
}

// A ausência de um mês inteiro não deixa título pendente na lista. Por isso
// percorremos o calendário, inclusive os meses sem qualquer baixa ou resposta.
export function competenciasParciais(
  hoje: string, esperada: string, pessoas: Colaborador[], pagamentos: Pagamento[],
  rodadas: MesDiario[] | null, pronta: boolean,
) {
  const parciais = new Set<string>();
  const porMes = new Map(rodadas?.map(m => [m.competencia, m]));
  const lotes = new Map<string, Pagamento[]>();
  for (const p of pagamentos) {
    if (!lotes.has(p.competencia)) lotes.set(p.competencia, []);
    lotes.get(p.competencia)!.push(p);
  }
  const ano = Number(hoje.slice(0, 4));
  for (let a = Number(INICIO_FOLHA_DIARIA.slice(0, 4)); a <= ano; a++) {
    for (let i = 1; i <= 12; i++) {
      const mes = a + "-" + String(i).padStart(2, "0");
      const rodada = porMes.get(mes);
      const linhas = lotes.get(mes);
      // A janela de vencimentos vai de 16 ao dia 15 do mês seguinte.
      const fim = new Date(Date.UTC(a, i, 15)).toISOString().slice(0, 10);
      if (!pronta || hoje <= fim || !leituraDoDia(rodada, esperada) || !linhas?.length) {
        parciais.add(mes);
        continue;
      }
      const cob = coberturaFolha(mes, pessoas, linhas, rodada);
      if (!cob.pagos || cob.parcial || conferirCompetencia(mes,
        linhas.filter(recebidoNaFolha), pessoas, new Date(hoje + "T12:00:00-03:00")).estado !== "completa") {
        parciais.add(mes);
      }
    }
  }
  return parciais;
}

export function historicoRecebido(pagamentos: Pagamento[], pessoa: string) {
  const centavos = new Map<string, number>();
  for (const p of pagamentos) {
    if (p.colaboradorId !== pessoa || !recebidoNaFolha(p)) continue;
    centavos.set(p.competencia, (centavos.get(p.competencia) ?? 0) + Math.round(p.valor * 100));
  }
  return [...centavos.keys()].sort().map(competencia => ({ competencia, valor: centavos.get(competencia)! / 100 }));
}
