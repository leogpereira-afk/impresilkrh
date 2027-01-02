import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { CabecalhoFinanceiro } from "./NavegacaoFinanceira";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it("mantém os destinos e as restrições da seleção de área e dos atalhos", () => {
  const div = document.createElement("div");
  const root = createRoot(div);
  const abrir = vi.fn();
  const exibir = (aba: string, autorizado: boolean, reuniao = false) => act(() => root.render(
    <CabecalhoFinanceiro aba={aba} master={autorizado} dashboards={autorizado} reuniao={reuniao} abrir={abrir} />
  ));
  try {
    exibir("gestao", true);
    const seletor = div.querySelector("select")!;
    expect(Array.from(seletor.options, o => o.value)).toEqual([
      "gestao","dashboards","global","custos","adicionais","encargos","societarias","relatorios","sync","viagens",
    ]);
    act(() => div.querySelector("button")!.click());
    expect(abrir).toHaveBeenLastCalledWith("dashboards");
    exibir("dashboards", true);
    act(() => div.querySelector("button")!.click());
    expect(abrir).toHaveBeenLastCalledWith("gestao");
    exibir("dashboards", true, true);
    expect(seletor.disabled).toBe(true);
    expect(div.querySelector("button")).toBeNull();
    exibir("global", false);
    expect(div.querySelector("button,option[value=societarias],option[value=dashboards]")).toBeNull();
    expect(seletor.disabled).toBe(false);
    act(() => {
      seletor.value = "viagens";
      seletor.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(abrir).toHaveBeenLastCalledWith("viagens");
  } finally {
    act(() => root.unmount());
  }
});
