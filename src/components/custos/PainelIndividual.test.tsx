// Somente fichas e lançamentos fictícios.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Colaborador, Pagamento } from "@/data/types";
import { PainelIndividual } from "./PainelIndividual";
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ficha = { id: "teste", nome: "Ficha fictícia", tipoContrato: "CLT", idPessoa: "000001" } as Colaborador;
const outra = { id: "outra", nome: "Outra ficha", idPessoa: "000002" } as Colaborador;
const pagamentos: Pagamento[] = ["Salário", "Horas Extras", "Comissão", "INSS", "Alimentação"].map((
  tipo,
  i,
) => ({
  tipo,
  id: "p" + i,
  colaboradorId: ficha.id,
  competencia: "2026-01",
  valor: 1 + i,
  pagoEm: "2026-02-04",
  dataPagamento: "2026-02-03",
  statusErp: "PAGO",
}));
let el: HTMLDivElement, root: Root;
const selecionar = vi.fn(), abrirMes = vi.fn();
function render(pessoa = ficha, lista = pagamentos) {
  act(() =>
    root.render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <PainelIndividual
          pessoa={pessoa}
          pessoas={[ficha, outra]}
          pagamentos={lista}
          competencia="2026-01"
          hoje="2026-12-12"
          cargo=""
          area=""
          nivel=""
          incluirInativos={false}
          foraDoQuadro={false}
          incluir={vi.fn()}
          selecionar={selecionar}
          avancar={vi.fn()}
          abrirMes={abrirMes}
          pendentes={new Set()}
        />
      </MemoryRouter>,
    )
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  el = document.createElement("div");
  document.body.append(el);
  root = createRoot(el);
  render();
});
afterEach(() => {
  act(() => root.unmount());
  el.remove();
});
const texto = (s: string) => el.querySelector(s)?.textContent?.replace(/\s+/g, " ");
function clicar(s: string, label?: string) {
  const alvo = Array.from(el.querySelectorAll<HTMLButtonElement>(s)).find((b) =>
    !label || b.textContent === label
  );
  expect(alvo).toBeDefined();
  act(() => alvo!.click());
}
it("troca o recorte e confere o total de cada botão sem alterar os indicadores do período", () => {
  expect(texto(".pi-hero strong")).toBe("R$ 11,00");
  expect(el.querySelectorAll(".pi-slot")).toHaveLength(12);
  for (
    const [rotulo, valor] of [["Salário", "1"], ["Adicionais", "5"], ["Só horas extras", "2"], [
      "Salário + adicionais",
      "6",
    ]]
  ) {
    clicar(".pi-legend button", rotulo);
    expect(texto(".pi-legend strong")).toBe("R$ " + valor + ",00");
    expect(texto(".pi-hero strong")).toBe("R$ 11,00");
  }
  clicar(".pi-view button", "Custo + reservas");
  expect(texto(".pi-hero strong")).toBe("R$ 15,00");
  clicar(".pi-legend button", "Impostos e encargos");
  expect(texto(".pi-legend strong")).toBe("R$ 4,00");
  clicar(".pi-period button", "Semestral");
  expect(el.querySelectorAll(".pi-slot")).toHaveLength(0);
  expect(texto(".pi-empty")).toContain("Sem pagamentos");
  clicar('[aria-label="Período anterior"]');
  expect(el.querySelectorAll(".pi-slot")).toHaveLength(6);
  clicar(".pi-slot:not(:disabled)");
  expect(texto("dialog article")).toContain("INSS");
  expect(texto("dialog article")).toContain("Jan/2026");
  clicar("dialog article button");
  expect(abrirMes).toHaveBeenCalledWith("2026-01");
});
it("mostra o ID ao escolher e fecha os detalhes antigos na troca de pessoa ou de dados", () => {
  clicar(".pi-picker .pi-btn");
  expect(texto(".pi-person-menu")).toContain("ID 000002");
  clicar(".pi-person-menu button:last-child");
  expect(selecionar).toHaveBeenCalledWith("outra");
  clicar(".pi-slot:not(:disabled)");
  expect(el.querySelector("dialog")).toBeTruthy();
  render(ficha, [...pagamentos]);
  expect(el.querySelector("dialog")).toBeNull();
  clicar(".pi-slot:not(:disabled)");
  render(outra);
  expect(el.querySelector("dialog")).toBeNull();
  expect(texto(".pi-hero strong")).toBe("Sem registro");
  expect(texto(".pi-bio")).toContain("ID 000002");
});
it("exibe o vínculo, a composição do custo e as cópias ignoradas no período", () => {
  render({ ...ficha, tipoContrato: null, statusId: "freelancer" }, [...pagamentos, pagamentos[0]]);
  clicar(".pi-view button", "Custo + reservas");
  expect(texto(".pi-contract")).toContain("Freelancer");
  expect(texto(".pi-estimativa")).toContain("Custo registrado + Reservas estimadas (CLT)");
  expect(texto(".pi-estimativa")).toContain("INSS patronal, RAT/FAP e Terceiros não estão incluídos");
  expect(texto(".pi-estimativa dd")).toBe("R$ 15,00");
  expect(texto(".pi-estimativa div:nth-child(2) dd")).toBe("R$ 0,00");
  expect(texto(".pi-copias")).toContain("1 duplicata ignorada");
  render({ ...ficha, tipoContrato: undefined, statusId: "ativo" });
  expect(texto(".pi-contract")).toContain("A confirmar");
  expect(texto(".pi-estimativa")).toContain("Confirme o tipo");
  render(ficha);
  expect(texto(".pi-estimativa div:last-child dd")).toBe("R$ 15,27");
  expect(texto(".pi-contract")).toContain("CLT");
});

it("sinaliza falta de encargos e separa direção", () => {
  render(ficha, pagamentos.slice(0, 2));
  clicar(".pi-view button", "Custo + reservas");
  expect(texto(".pi-heading")).toContain("Custo parcial");
  expect(texto(".pi-hero strong")).toBe("R$ 3,00");
  expect(texto(".pi-reserve")).toContain("FGTS estimado");
  render({ ...ficha, ehDirecao: true });
  expect(el.querySelector(".pi-chart")).toBeNull();
  expect(texto(".pi-note")).toContain("Pagamentos societários");
});

it("discrimina o 13º pago por parcela, uma única vez no recebido e separado da estimativa CLT", () => {
  const parcela = { ...pagamentos[0], tipo: "13º Salário", id: "parcela-a", valor: 8.10 };
  render(ficha, [...pagamentos, parcela, { ...parcela },
    { ...parcela, id: "parcela-b", valor: 3.25, pagoEm: "2026-03-02" },
    { ...parcela, id: "pendente", statusErp: "ABERTO" },
    { ...parcela, id: "de-outra-ficha", colaboradorId: outra.id },
    { ...parcela, id: "outra-verba", tipo: "Outros", valor: 2 },
  ]);
  const decimo = '[aria-label="13º salário pago"]';
  expect(texto(decimo)).toContain("R$ 11,35");
  expect(texto(decimo)).toContain("04/02/2026");
  expect(texto(decimo)).toContain("R$ 8,10");
  expect(texto(decimo)).toContain("02/03/2026");
  expect(texto(decimo)).toContain("R$ 3,25");
  expect(texto(".pi-hero strong")).toBe("R$ 24,35");
  expect(texto(".pi-insights")).toContain("Outras verbas sem o 13ºR$ 2,00");
  clicar(decimo + " button");
  expect(el.querySelectorAll("dialog article")).toHaveLength(2);
  expect(texto("dialog h3")).toBe("R$ 11,35");
  clicar('[aria-label="Fechar lançamentos"]');
  clicar(".pi-view button", "Custo + reservas");
  expect(texto(".pi-hero strong")).toBe("R$ 28,35");
  expect(texto(".pi-estimativa div:nth-child(2) dd")).toBe("R$ 0,27");
  expect(texto(".pi-reserve")).toContain("13º estimado");
  clicar(".pi-period button", "Mensal");
  expect(el.querySelector(decimo)).toBeNull();
  const mes = el.querySelector<HTMLSelectElement>('[aria-label="Escolher período"]')!;
  act(() => { mes.value = "2026-01"; mes.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(el.querySelector(decimo)).toBeNull();
  const criterio = el.querySelector<HTMLSelectElement>('[aria-label="Critério do período"]')!;
  act(() => { criterio.value = "competencia"; criterio.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(texto(decimo)).toContain("R$ 11,35");
  render(outra);
  expect(el.querySelector(decimo)).toBeNull();
});
