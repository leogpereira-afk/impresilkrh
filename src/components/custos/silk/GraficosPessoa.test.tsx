// Somente dados fictícios. Exercita também a tabela acessível de cada gráfico.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { GraficosPessoa, type PontoPessoa } from "./GraficosPessoa";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("recharts", async (orig) => ({
  ...(await orig<typeof import("recharts")>()),
  ResponsiveContainer: () => null,
}));

const abrir = vi.fn();
let root: Root;
const linha = (mes: string, pago: number | null, parcial = false): PontoPessoa => ({
  mes,
  parcial,
  pago,
  salarios: pago,
  adiantamentos: null,
  adicionais: null,
  realizado: pago,
  estimado: pago,
  recorrente: pago,
  encargos: null,
  rateio: null,
  reservas: null,
  verbas: pago == null ? {} : { Salário: pago },
  extras: {},
});
const extra: PontoPessoa = {
  ...linha("2028-02", 120),
  salarios: 90,
  adicionais: 30,
  verbas: { Salário: 90, "Hora extra 50%": 30 },
  extras: { "Hora extra 50%": 30 },
};
const dados = [linha("2028-01", 100), extra, linha("2028-05", null, true), linha("2029-02", 50)];
const montar = (meses = dados) => act(() => root.render(<GraficosPessoa meses={meses} abrir={abrir} />));
const tela = () => document.body.textContent?.replace(/\s+/g, " ");
const acionar = (seletor: string, texto = "") =>
  act(() => {
    const botao = [...document.querySelectorAll<HTMLButtonElement>(seletor)].find((b) =>
      b.textContent?.includes(texto),
    );
    expect(botao).toBeTruthy();
    botao!.click();
  });
const analisar = (nome: string) => acionar(".gip-card:last-child .gip-legenda button", nome);
const coluna = (i: number) =>
  document.querySelector(".gip-card:last-child tbody tr:nth-child(" + i + ")")?.textContent;

beforeEach(() => {
  abrir.mockClear();
  document.body.innerHTML = "<main></main>";
  root = createRoot(document.querySelector("main")!);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
});

it("orienta a escolher o período vazio sem fabricar uma série", () => {
  montar([]);
  expect(tela()).toContain("Selecione ao menos um mês");
  expect(tela()).not.toContain("R$");
});
it("distingue um mês sem valores do zero registrado", () => {
  montar([linha("2028-04", 0), linha("2028-05", null, true)]);
  const linhas = document.querySelectorAll(".gip-card:first-child tbody tr");
  expect(linhas[0].textContent).toContain("0,00");
  expect(linhas[1].textContent).not.toContain("R$");
  expect(tela()).toContain("Base parcial");
});
it("permite deixar apenas a série de custo recorrente", () => {
  montar();
  acionar(".gip-card:first-child .gip-legenda button", "Recebido");
  acionar(".gip-card:first-child .gip-legenda button", "Custo realizado");
  expect(document.querySelector(".gip-card:first-child button[disabled]")?.textContent).toBe(
    "Custo recorrente",
  );
  acionar(".gip-card:first-child tbody button");
  expect(abrir).toHaveBeenCalledWith("2028-01", undefined);
});
it("abre uma verba de adicionais no mês de origem", () => {
  montar();
  acionar(".gip-card:last-child tbody button");
  expect(abrir).toHaveBeenCalledWith("2028-02", "Hora extra 50%");
});
it("abre a composição consolidada sem restringir a um mês", () => {
  montar();
  acionar(".gip-distribuicao button", "Salário");
  expect(abrir).toHaveBeenCalledWith("", "Salário");
  expect(document.querySelector(".gip-distribuicao")?.textContent).toContain("240,00");
});
it("abre do mapa de calor para o mês e a verba escolhidos", () => {
  montar();
  analisar("Mapa de calor");
  acionar(".gip-mapa tbody button", "30,00");
  expect(abrir).toHaveBeenCalledWith("2028-02", "Hora extra 50%");
});
it("não apresenta um encargo inexistente como pago", () => {
  montar();
  analisar("Recebido × custo");
  expect(document.querySelector(".gip-card:last-child tbody td:nth-child(3)")?.textContent).toBe("—");
});
it("sobrepõe os meses corretos de anos distintos e preserva lacunas", () => {
  montar();
  analisar("Comparativo anual");
  expect(coluna(2)).toMatch(/120,00.*50,00/);
  expect(coluna(3)).not.toContain("R$");
  acionar(".gip-card:last-child tbody button", "50,00");
  expect(abrir).toHaveBeenCalledWith("2029-02", undefined);
});
it("acumula em centavos, respeita meses não consecutivos e reinicia em janeiro", () => {
  montar([linha("2028-01", 1.01), linha("2028-03", 2.02), linha("2029-03", 1.12)]);
  analisar("Acumulado anual");
  expect(coluna(2)).not.toContain("R$");
  expect(coluna(3)).toMatch(/3,03.*1,12/);
});
it("amplia a composição e fecha o modal ao abrir o extrato", () => {
  montar();
  acionar('button[aria-label="Ampliar Composição dos ganhos"]');
  acionar('[role="dialog"] .gip-distribuicao button', "Hora extra");
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(abrir).toHaveBeenCalledWith("", "Hora extra 50%");
});
