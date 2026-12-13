// Perfis fictícios. A leitura de situação e dos adicionais pertence ao RH.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { it, expect, vi } from "vitest";
import type { Sessao } from "./session";
import { useFolhaAutomatica } from "./useFolhaAutomatica";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const rpc = vi.hoisted(() => vi.fn(() => ({ abortSignal: async () => ({ data: [] }) })));
vi.mock("./supabase", () => ({ supabase: { rpc } }));
vi.mock("./sync", () => {
  const pronta = { estado: "pronta" };
  return { assinarSync: () => () => {}, leituraFinanceira: () => pronta, tentarSincronizarFinanceiro: vi.fn() };
});

function Painel({ sessao }: { sessao: Sessao | null }) {
  const { sessaoFinanceira } = useFolhaAutomatica(sessao, "2026-04-01", [], []);
  return <p>{sessaoFinanceira || "sem consulta administrativa"}</p>;
}

it("consultas administrativas exigem o perfil de RH sem simulação de acesso", async () => {
  const el = document.createElement("div");
  const root = createRoot(el);
  const ver = (sessao: Sessao | null) => act(async () => root.render(<Painel sessao={sessao} />));
  try {
    await ver(null);
    await ver({ perfil: "GESTOR", colaboradorId: "ficticio" });
    await ver({ perfil: "ADMIN_RH", colaboradorId: "ficticio", conferindoAcesso: true });
    expect(el.textContent).toBe("sem consulta administrativa");
    expect(rpc).not.toHaveBeenCalled();
    await ver({ perfil: "ADMIN_RH", colaboradorId: "ficticio" });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("rh_folha_situacao");
    await ver(null);
    expect(el.textContent).toBe("sem consulta administrativa");
  } finally {
    await act(async () => root.unmount());
  }
});
