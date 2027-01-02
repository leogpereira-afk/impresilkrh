import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { Tabs } from "@/components/ui/tabs";
import { AbasFinanceiras, BarraFinanceira } from "./BarraFinanceira";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it("agrupa só o resumo e as abas, preservando os controles, as âncoras e a navegação", () => {
  const el = document.createElement("main");
  el.id = "conteudo-rh";
  document.body.append(el);
  const root = createRoot(el);
  try {
    act(() => root.render(<Tabs
      envolverAbas={(lista) => <BarraFinanceira aba="a"><section>Resumo do mês</section><AbasFinanceiras>{lista}</AbasFinanceiras></BarraFinanceira>}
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

it("rolar a faixa não muda a aba nem o conteúdo da consulta", () => {
  const el = document.createElement("div");
  const root = createRoot(el);
  try {
    act(() => root.render(<Tabs
      envolverAbas={lista => <AbasFinanceiras>{lista}</AbasFinanceiras>}
      abas={[{ id: "a", label: "Folha", conteudo: "Consulta" }, { id: "b", label: "Despesas", conteudo: "Lista" }]}
    />));
    const lista = el.querySelector<HTMLElement>('[role="tablist"]')!;
    const faixa = el.querySelector<HTMLElement>(".fin-abas")!;
    Object.defineProperty(faixa, "clientWidth", { value: 300 });
    Object.defineProperties(lista, { scrollWidth: { value: 530 }, clientWidth: { value: 200 } });
    const atualizar = () => act(() => { lista.dispatchEvent(new Event("scroll")); });
    atualizar();
    const esquerda = el.querySelector<HTMLButtonElement>('[aria-label="Mostrar abas à esquerda"]')!;
    const direita = el.querySelector<HTMLButtonElement>('[aria-label="Mostrar abas à direita"]')!;
    expect(esquerda.disabled).toBe(true);
    act(() => direita.click());
    atualizar();
    expect(lista.scrollLeft).toBeGreaterThan(0);
    expect(esquerda.disabled).toBe(false);
    act(() => esquerda.click());
    atualizar();
    expect(lista.scrollLeft).toBe(0);
    expect(el.querySelector('[role="tabpanel"]')?.textContent).toBe("Consulta");
  } finally {
    act(() => root.unmount());
  }
});
