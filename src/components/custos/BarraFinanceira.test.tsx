import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { Tabs } from "@/components/ui/tabs";
import { BarraFinanceira } from "./BarraFinanceira";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it("agrupa só o resumo e as abas, preservando os controles, as âncoras e a navegação", () => {
  const el = document.createElement("main");
  el.id = "conteudo-rh";
  document.body.append(el);
  const root = createRoot(el);
  try {
    act(() => root.render(<Tabs
      envolverAbas={(lista) => <BarraFinanceira aba="a"><section>Resumo do mês</section>{lista}</BarraFinanceira>}
      antesDoPainel={<div>Seletor de mês</div>}
      abas={[{ id: "a", label: "Folha", conteudo: "Detalhes" }, { id: "b", label: "Relatórios", conteudo: "Lista" }]}
    />));
    const barra = el.querySelector(".rh-barra-financeira")!;
    expect(barra.textContent).toContain("Resumo do mês");
    expect(barra.textContent).not.toMatch(/Seletor|Detalhes/);
    expect(el.textContent).toContain("Seletor de mês");
    expect(el.style.getPropertyValue("--rh-altura-financeiro")).toMatch(/px$/);
    const tabs = barra.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    act(() => tabs[0].dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true })));
    expect(document.activeElement).toBe(tabs[1]);
    expect(el.querySelector('[role="tabpanel"]')?.textContent).toBe("Lista");
    expect(el.querySelectorAll(".rh-barra-financeira")).toHaveLength(1);
  } finally {
    act(() => root.unmount());
    el.remove();
  }
  expect(el.style.getPropertyValue("--rh-altura-financeiro")).toBe("");
});
