// Respostas de ERP exclusivamente fictícias.
import { afterEach, expect, it, vi } from "vitest";
import { buscarPlanoCompleto } from "./mubiPlano";
vi.mock("./supabase", () => ({
  FN_MUBI_PAGAMENTOS: "https://erp.invalid/plano",
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "teste" } } }) } },
}));
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const pagina = { competencia: "2031-02", pagina: 1, paginas: 1, temMais: false, truncado: false, totalTitulosNoMes: 1,
  contas: [{ codigo: "2.1", nome: "Teste", valor: 1, quantos: 1 }] };
function simular(...respostas: object[]) {
  const f = vi.fn(async () => new Response(JSON.stringify(respostas.shift())));
  vi.stubGlobal("fetch", f);
  return f;
}
it.each([{ competencia: "2031-03" }, { pagina: 2 }, { truncado: true }, { paginas: 2 }, { contas: [{ valor: null }] }])(
  "recusa plano mensal incompleto ou incompatível %j", async dados => {
    simular({ ...pagina, ...dados });
    await expect(buscarPlanoCompleto(pagina.competencia)).rejects.toThrow();
  });
it("recusa página repetida antes de somar o plano duas vezes", async () => {
  simular({ ...pagina, paginas: 2, temMais: true }, pagina);
  await expect(buscarPlanoCompleto(pagina.competencia)).rejects.toThrow();
});
it("soma páginas válidas e preserva a paginação inferida pelo ERP", async () => {
  const f = simular({ ...pagina, paginas: 2, temMais: true, paginacaoInferida: true },
    { ...pagina, pagina: 2, paginas: 3, temMais: true, paginacaoInferida: true },
    { ...pagina, pagina: 3, paginas: 3, totalTitulosNoMes: 0, contas: [], paginacaoInferida: true });
  const plano = await buscarPlanoCompleto(pagina.competencia);
  expect(plano.contas[0].valor).toBe(2);
  expect(plano.incompleta).toBe(false);
  expect(f).toHaveBeenCalledTimes(3);
});

it("sinaliza total alterado entre páginas e desiste sem concluir o plano", async () => {
  simular({ ...pagina, paginas: 3, temMais: true }, { ...pagina, pagina: 2, paginas: 2 });
  await expect(buscarPlanoCompleto(pagina.competencia)).rejects.toThrow("número de páginas");
});

it("encerra a consulta que não responde, sem repetir o pedido", async () => {
  vi.useFakeTimers();
  const f = vi.fn((_url, init) => new Promise((_resolver,rejeitar) =>
    init.signal.addEventListener("abort", () => rejeitar(new Error("tempo")))));
  vi.stubGlobal("fetch", f);
  const resultado = expect(buscarPlanoCompleto(pagina.competencia)).rejects.toThrow("conexão");
  await vi.advanceTimersByTimeAsync(90001);
  await resultado;
  expect(f).toHaveBeenCalledTimes(1);
});
