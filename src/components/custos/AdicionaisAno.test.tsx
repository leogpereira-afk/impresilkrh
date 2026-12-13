import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { AdicionaisAno } from "./AdicionaisAno";
import { supabase } from "@/lib/supabase";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: vi.fn(() => ({
      abortSignal: async () => ({
        data: [
          {
            mes: "2026-01",
            estado: "concluida",
            dados: {
              ate: "2026-01-31",
              em: "2026-02-01T08:00:00Z",
              linhas: [
                {
                  id: "81",
                  dia: "2026-01-30",
                  codigo: "2.1.14.4",
                  verba: "extra",
                  centavos: 1234,
                  dre: false,
                  vencimento: "2026-01-31",
                },
              ],
            },
          },
        ],
        error: null,
      }),
    })),
  },
}));

it("abre as baixas por mês e só dispara a conferência de folha por ação explícita", async () => {
  const el = document.createElement("div"), root = createRoot(el), conferir = vi.fn(), previa = vi.fn();
  try {
    await act(async () =>
      root.render(<AdicionaisAno sessao="teste" hoje="2026-12-03" pagamentos={[]} ocupado={false} conferir={conferir} previaDosMeses={previa} />)
    );
    expect(supabase?.rpc).toHaveBeenCalledWith("rh_adicionais_ano", { p_ano: 2026 });
    expect(el.textContent).toContain("12,34");
    expect(el.textContent).toContain("Sem título na equipe");
    expect(el.textContent).toContain("Dezembro");
    expect(el.textContent).toContain("Sem leitura");
    const botoes = () => Array.from(el.querySelectorAll("button"));
    const clicar = (nome: string) => act(async () => {
      botoes().find(b => b.textContent?.startsWith(nome))!.click();
    });
    await clicar("Verba diferente");
    expect(el.textContent).toContain("Nenhuma baixa com estes filtros");
    expect(previa).not.toHaveBeenCalled();
    await clicar("Sem título no RH");
    expect(el.querySelector('#titulos-adicionais [role="status"]')?.textContent).toContain("1 título no filtro");
    expect(el.textContent).toContain("meses inteiros");
    expect(previa).not.toHaveBeenCalled();
    await clicar("Abrir prévia de 1 competência");
    expect(previa).toHaveBeenCalledWith(["2026-01"]);
    await act(async () => botoes().find((b) => b.textContent === "Janeiro")!.click());
    expect(el.querySelector('#titulos-adicionais [aria-pressed="true"]')?.textContent).toBe("Todos os motivos");
    expect(conferir).not.toHaveBeenCalled();
    await act(async () => botoes().find((b) => b.textContent?.includes("Conferir Jan"))!.click());
    expect(conferir).toHaveBeenCalledWith("2026-01");
    const escopo = el.querySelector('[aria-label="Escopo dos adicionais"]') as HTMLSelectElement;
    await act(async () => {
      escopo.value = "dre";
      escopo.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(el.textContent).not.toContain("12,34");
  } finally {
    await act(async () => root.unmount());
  }
});
