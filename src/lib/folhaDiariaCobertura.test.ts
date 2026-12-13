// Cenários fictícios.
import { describe, expect, it } from "vitest";
import type { Colaborador, Pagamento } from "@/data/types";
import { competenciasParciais, coberturaFolha, historicoRecebido, pagoNaFolha, baixaIndefinida } from "./folhaDiariaCobertura";

const mes = "2026-11";
const item = (p: Partial<Pagamento> = {}): Pagamento => ({
  id: "mubi-a", colaboradorId: "a", idMubi: "a", valor: 12.20, competencia: mes,
  dataPagamento: "2026-12-04", pagoEm: "2026-12-04", tipo: "Salário", statusErp: "PAGO", ...p,
});
const pessoa = (id: string, dados = {}) => ({ id, nome: "Ficha " + id, statusId: "ativo",
  dataAdmissao: "2026-03-01", ...dados } as Colaborador);
describe("cobertura da folha e histórico da ficha", () => {
  it("preserva a planilha, o manual e a regra anterior a janeiro de 2026", () => {
    const legado = item({ statusErp: undefined, pagoEm: null });
    expect(pagoNaFolha(legado)).toBe(false);
    expect(pagoNaFolha({ ...legado, id: "planilha", idMubi: null })).toBe(true);
    expect(pagoNaFolha({ ...legado, manual: true })).toBe(true);
    expect(pagoNaFolha({ ...legado, competencia: "2026-01" })).toBe(false);
    expect(pagoNaFolha({ ...legado, competencia: "2026-07" })).toBe(false);
    expect(pagoNaFolha({ ...legado, competencia: "2025-12" })).toBe(true);
    expect(baixaIndefinida(item({ pagoEm: "2026-11-31" }))).toBe(true);
    expect(baixaIndefinida(item({ pagoEm: null }))).toBe(true);
  });
  it("o histórico e a ficha somam as parcelas pagas na competência, sem provisão ou pendência", () => {
    const ps = [item(), item({ tipo: "Adiantamento", valor: 2.30 }), item({ tipo: "Adiantamento", valor: 3.10 }),
      item({ statusErp: "PENDENTE" }), item({ statusErp: "PARCIAL" }), item({ statusErp: "CANCELADO" }),
      item({ statusErp: "" }), item({ colaboradorId: "b" }), item({ tipo: "FGTS" }), item({ tipo: "INSS" })];
    expect(historicoRecebido(ps, "a")).toEqual([{ competencia: mes, valor: 17.60 }]);
    expect(historicoRecebido([item({ statusErp: "ABERTO" })], "a")).toEqual([]);
  });
  it("separa quadro, desligados, novatos, sócios e títulos. Um acerto não cobre uma admissão", () => {
    const cs = [pessoa("a"), pessoa("b", { dataAdmissao: "2026-11-25" }), pessoa("c", { dataDesligamento: "2026-10-15" }),
      pessoa("d", { ehDirecao: true }), pessoa("e", { dataAdmissao: "2026-12-01" })];
    const ps = [item(), item({ colaboradorId: "b", statusErp: "ABERTO" }), item({ colaboradorId: "b", pagoEm: null }),
      item({ colaboradorId: "c" }), item({ colaboradorId: "d" })];
    const c = coberturaFolha(mes, cs, ps);
    expect(c).toMatchObject({ quadro: 2, cobertas: 1, pagos: 2, pendentes: 1, parcial: true });
    expect(c.semBaixa.map(p => p.id)).toEqual(["b"]);
    expect(c.indefinidos).toHaveLength(1);
  });
  it("compara somente meses completos, com quadro coberto, leitura atual e janela fechada", () => {
    const hoje = "2026-12-16";
    const mesOk = { competencia: mes, estado: "concluida" as const, rodada: hoje, concluidaEm: hoje + "T09:00:00Z", resumo: {} };
    const pessoas = [pessoa("a")];
    const testar = (dia: string, ps = pessoas, ok = true) =>
      competenciasParciais(dia, hoje, ps, [item()], [mesOk], ok);
    expect(testar(hoje).has(mes)).toBe(false);
    expect(competenciasParciais(hoje, hoje, pessoas, [item({ tipo: "Adiantamento" })], [mesOk], true).has(mes)).toBe(true);
    expect(testar(hoje).has("2026-10")).toBe(true);
    expect(testar("2026-12-15").has(mes)).toBe(true);
    expect(testar(hoje, [...pessoas, pessoa("b")]).has(mes)).toBe(true);
    expect(testar(hoje, pessoas, false).has(mes)).toBe(true);
    expect(competenciasParciais(hoje, hoje, pessoas, [item()], null, true).has(mes)).toBe(true);
    expect(competenciasParciais(hoje, hoje, pessoas, [item()], [{ ...mesOk, rodada: "2026-12-15" }], true).has(mes)).toBe(true);
    expect(competenciasParciais(hoje, hoje, pessoas, [item()], [{ ...mesOk, resumo: { revisar: 1 } }], true).has(mes)).toBe(true);
  });
  it("uma consulta finalizada com títulos a conferir não representa fechamento", () => {
    const cs = [pessoa("a")];
    expect(coberturaFolha(mes, cs, [item()]).parcial).toBe(false);
    expect(coberturaFolha(mes, cs, [item()], { competencia: mes, estado: "concluida",
      rodada: "2026-12-11", concluidaEm: null, resumo: { revisar: 2, gravados: 0 } })).toMatchObject({ parcial: true, pagos: 1 });
  });
});
