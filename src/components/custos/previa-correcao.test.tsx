import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { Pagamento } from "@/data/types";
import { PreviaCorrecao } from "./previa-correcao";

it("inicia sem seleção, separa anos, troca de grupo e protege lançamentos manuais ou sem baixa", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = createRoot(document.createElement("div"));
  const pago: Pagamento = { id: "a", idMubi: "fonte-a", colaboradorId: "teste", competencia: "2026-03",
    tipo: "Outros", dataPagamento: "2026-03-20", pagoEm: "2026-03-20", statusErp: "PAGO", valor: 18 };
  const antes = [pago, { ...pago, id: "b", idMubi: "fonte-b", pagoEm: null },
    { ...pago, id: "c", idMubi: null, manual: true }, { ...pago, id: "d", idMubi: "fonte-d", competencia: "2025-03" }];
  const conserto = { campo: "tipo" as const, para: "Bônus" };
  const itens = [{ pagamentoIds: antes.map(p => p.id), conserto }];
  const onCorrigir = vi.fn();
  try {
    act(() => root.render(<PreviaCorrecao proposta={{ antes, itens }} nomeDe={() => "Pessoa de teste"} anoInicial="2026"
      onFechar={() => {}} onCorrigir={onCorrigir} />));
    const botao = () => [...document.querySelectorAll("button")].find(b => b.textContent?.startsWith("Corrigir"))!;
    const grupo = () => document.querySelector<HTMLInputElement>("section > label > input")!;
    const ano = document.querySelector("select")!;
    const trocar = (valor: string) => act(() => {
      ano.value = valor;
      ano.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(botao().disabled).toBe(true);
    expect(document.querySelectorAll("input:disabled")).toHaveLength(2);
    act(() => grupo().click());
    expect(botao().textContent).toBe("Corrigir 1 em 2026");
    trocar("2025");
    expect(botao().disabled).toBe(true);
    trocar("2026");
    expect(botao().disabled).toBe(true);
    act(() => grupo().click());
    act(() => botao().click());
    expect(onCorrigir).toHaveBeenCalledWith([{ pagamentoIds: ["a"], conserto }], antes);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
