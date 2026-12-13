// Só respostas fictícias. As leituras não chamam o ERP nem gravam folha.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useCaixaAno, useFolhaDiaria } from "./useConsultaFolha";
import { diaDaRodada, leituraDoDia, situacaoDiaria } from "./folhaDiaria";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const rpc = vi.hoisted(() => vi.fn());
vi.mock("./supabase", () => ({ supabase: { rpc } }));
const rodada = {
  competencia: "2026-02", rodada: "2026-04-04", estado: "concluida" as const,
  concluidaEm: "2026-04-04T09:00:00Z", resumo: { iguais: 2 },
};
const responder = (dados: unknown) => ({ abortSignal: async () => ({ data: dados }) });
let el: HTMLDivElement;
let root: Root;
function Ver({ sessao, ano }: { sessao: string; ano?: number }) {
  const folha = useFolhaDiaria(ano ? "" : sessao);
  const caixa = useCaixaAno(ano ?? 0, sessao);
  return <p>{JSON.stringify(ano ? caixa : folha)}</p>;
}
beforeEach(() => {
  rpc.mockReset();
  vi.useFakeTimers();
  el = document.createElement("div");
  root = createRoot(el);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
});
const ver = (sessao: string, ano?: number) => act(async () => root.render(<Ver sessao={sessao} ano={ano} />));
const estado = () => JSON.parse(el.textContent ?? "{}");
it("não aceita uma rodada recente como prova de que todos os meses foram atualizados", () => {
  const agora = Date.parse("2026-04-04T08:00:00Z");
  expect(diaDaRodada(agora - 1)).toBe("2026-04-03");
  expect(diaDaRodada(agora)).toBe("2026-04-04");
  expect(leituraDoDia(rodada, diaDaRodada(agora))).toBe(true);
  expect(situacaoDiaria([rodada, { ...rodada, competencia: "2026-01", rodada: "2026-04-03" }], agora).atrasada).toBe(true);
  for (const concluidaEm of [null, "2026-04-03T09:00:00Z", "inválido"]) {
    expect(leituraDoDia({ ...rodada, concluidaEm }, rodada.rodada)).toBe(false);
  }
});
it("preserva a última leitura diante de falha e volta sozinha após 30 segundos", async () => {
  rpc.mockReturnValueOnce(responder([rodada])).mockReturnValueOnce(responder(null))
    .mockReturnValueOnce(responder([{ ...rodada, resumo: { iguais: 3 } }]));
  await ver("a");
  expect(estado()).toMatchObject({ dados: [rodada], erro: false });
  await act(async () => { await vi.advanceTimersByTimeAsync(300000); });
  expect(estado()).toMatchObject({ dados: [rodada], erro: true });
  await act(async () => { await vi.advanceTimersByTimeAsync(30000); });
  expect(estado()).toMatchObject({ dados: [{ resumo: { iguais: 3 } }], erro: false });
  expect(rpc.mock.calls).toEqual(Array(3).fill(["rh_folha_situacao"]));
});
it("a volta da conexão repete a consulta sem clique e não cruza sessões nem perfis", async () => {
  rpc.mockReturnValue(responder([])).mockReturnValueOnce(responder([])).mockReturnValueOnce(responder([rodada]));
  await ver("");
  expect(rpc).not.toHaveBeenCalled();
  await ver("a");
  expect(estado()).toMatchObject({ dados: null, erro: true });
  await act(async () => { window.dispatchEvent(new Event("online")); });
  expect(estado().dados[0]).toEqual(rodada);
  await ver("b");
  expect(estado()).toMatchObject({ dados: null, erro: true });
  await ver("");
  await act(async () => { window.dispatchEvent(new Event("online")); await vi.advanceTimersByTimeAsync(60000); });
  expect(rpc).toHaveBeenCalledTimes(3);
});
it("não exibe caixa do ano anterior após troca de ano ou de usuário", async () => {
  const caixa = [{ mes: "2026-01", estado: "concluida", dados: { linhas: [] } }];
  rpc.mockReturnValue(responder(caixa));
  await ver("a", 2026);
  expect(estado().dados).toEqual(caixa);
  await ver("a", 2027);
  expect(estado()).toMatchObject({ dados: null, erro: true });
  await ver("b", 2025);
  expect(estado().dados).toBeNull();
  expect(rpc).toHaveBeenCalledTimes(2);
});
it("sai de um timeout mesmo quando o cliente ignora o cancelamento e repete a leitura sozinho", async () => {
  let liberar!: (valor: unknown) => void;
  const presa = new Promise(resolve => { liberar = resolve; });
  rpc.mockReturnValueOnce({ abortSignal: () => presa }).mockReturnValueOnce(responder([rodada]));
  await ver("a");
  expect(estado()).toMatchObject({ lendo: true, dados: null });
  await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
  expect(estado()).toMatchObject({ lendo: false, erro: true, dados: null });
  await act(async () => { await vi.advanceTimersByTimeAsync(30000); });
  expect(estado()).toMatchObject({ dados: [rodada], erro: false });
  await act(async () => { liberar({ data: null }); });
  expect(estado()).toMatchObject({ dados: [rodada], erro: false });
});
it("ignora uma resposta tardia da sessão anterior e evita duas requisições simultâneas", async () => {
  let liberar!: (valor: unknown) => void;
  const demorada = new Promise(resolve => { liberar = resolve; });
  rpc.mockReturnValueOnce({ abortSignal: () => demorada }).mockReturnValueOnce(responder([{ ...rodada, resumo: { iguais: 7 } }]));
  await ver("a");
  await act(async () => { window.dispatchEvent(new Event("online")); });
  expect(rpc).toHaveBeenCalledTimes(1);
  await ver("b");
  await act(async () => { liberar({ data: [rodada] }); });
  expect(estado().dados[0].resumo.iguais).toBe(7);
});
