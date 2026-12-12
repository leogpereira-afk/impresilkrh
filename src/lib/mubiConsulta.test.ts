import { afterEach, expect, it, vi } from "vitest";
import { buscarHistoricoMubi, buscarPagamentosMubi } from "./mubiPagamentos";

vi.mock("./supabase", () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "teste" } } }) } },
  FN_MUBI_PAGAMENTOS: "https://exemplo.invalid",
}));
const linha = { idMubi: "teste", status: "Pago", valor: 10, dataPagamento: "2026-03-01", planoContas: "2.1.1-Salário" };
const ok = (dados: unknown) => ({ ok: true, json: async () => dados });
afterEach(() => { vi.unstubAllGlobals(); });

it("uma interrupção repete apenas a página em falta", async () => {
  const ler = vi.fn().mockResolvedValueOnce(ok({ pagina: 1, paginas: 2, linhas: [], temMais: true }))
    .mockResolvedValueOnce({ ok: false, status: 503 })
    .mockResolvedValueOnce(ok({ pagina: 2, paginas: 2, linhas: [linha], temMais: false }));
  vi.stubGlobal("fetch", ler);
  const r = await buscarPagamentosMubi("2026-02");
  expect(ler.mock.calls.map(([, init]) => JSON.parse(init.body).page)).toEqual([1, 2, 2]);
  expect(r.linhas).toHaveLength(1);
});
it("isola o mês truncado e o que falhou sem contaminar os demais nem simular zero", async () => {
  const ler = vi.fn().mockResolvedValueOnce(ok({ linhas: [linha], truncado: true }))
    .mockResolvedValueOnce(ok({ linhas: [linha], temMais: true }))
    .mockResolvedValueOnce(ok({ erro: "falha" }))
    .mockResolvedValueOnce(ok({ linhas: [{ ...linha, idMubi: "inteiro" }] }));
  vi.stubGlobal("fetch", ler);
  const r = await buscarHistoricoMubi(["2026-03", "2026-02", "2026-01"]);
  expect(r.competenciasLidas).toEqual(["2026-01"]);
  expect(r.linhas.map(l => l.idMubi)).toEqual(["inteiro"]);
  expect(r.falhas.map(f => f.competencia)).toEqual(["2026-03", "2026-02"]);
  expect(r.truncado).toBe(true);
});
it("recusa uma resposta de outro mês, títulos repetidos e páginas sem identificação", async () => {
  const ler = vi.fn().mockResolvedValueOnce(ok({ competencia: "2026-01", linhas: [] }))
    .mockResolvedValueOnce(ok({ linhas: [linha, linha] }))
    .mockResolvedValueOnce(ok({ linhas: [{ ...linha, idMubi: "" }] }));
  vi.stubGlobal("fetch", ler);
  for (let i = 0; i < 3; i++) await expect(buscarPagamentosMubi("2026-02")).rejects.toThrow();
});
it("não trata ausência de status, data inválida ou valor ausente em uma resposta nova como baixa", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok({ linhas: [
    { ...linha, status: "" }, { ...linha, idMubi: "b", dataPagamento: "2026-02-31" },
    { ...linha, idMubi: "c", valor: 0 },
  ] })));
  const r = await buscarPagamentosMubi("2026-02");
  expect(r.linhas).toHaveLength(0);
  expect(r.naoPagas).toHaveLength(3);
});
