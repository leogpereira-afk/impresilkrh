// Dados inteiramente fictícios. Exercita a comparação com os cálculos comuns do RH.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mesGestao, type MesGestao } from "@/lib/gestaoCustos";
import { CompararGestao } from "./CompararGestao";
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function exemplo(comp: string, parcial = false, primeiro = 10, comVerbas = false) {
  const colaboradores = ["A", "B", "C", "D"].map((id, i) => ({
    id, nome: "Exemplo " + id, idPessoa: String(i+1).padStart(6, "0"), salario: 70 + i,
    areaId: i < 2 ? "Oficina" : "Escritório", setor: i === 0 ? "" : "Equipe " + id,
    tipoContrato: i === 0 ? "CLT" : "Freelancer", dataAdmissao: "2023-01-01",
  }));
  const pagamentos = colaboradores.flatMap(({ id }, i) =>
    ["Salário", "Horas Extras", "Comissão"].map((tipo, j) => ({
      tipo, id: id + j, competencia: comp, colaboradorId: id,
      dataPagamento: comp + "-20", valor: j ? (i + 1) * j : i === 0 ? primeiro : 20 * i, reservaClt: i === 0,
    })));
  if (comVerbas) {
    for (const [tipo, valor] of [["13º Salário", 11], ["Honorários adicionais", 7], ["Bônus", 4], ["FGTS", 2]] as const) {
      pagamentos.push({ ...pagamentos[0], id: "ficticio-" + tipo, tipo, valor });
    }
  }
  return mesGestao({ colaboradores, pagamentos, todos: pagamentos, nomeCargo: () => "Cargo fictício",
    nomeArea: id => id, nomeStatus: () => "", rateio: () => 100, parcial: () => parcial }, comp);
}
const mes = exemplo("2025-04");
const anterior = exemplo("2025-03", false, 5);
let div: HTMLDivElement, root: Root;
const abrirPessoa = vi.fn();
const render = (atual = mes, ocultar = false, serie: MesGestao[] = [anterior, atual]) => act(() =>
  root.render(<CompararGestao mes={atual} serie={serie} ocultar={ocultar} abrirPessoa={abrirPessoa}/>));
beforeEach(() => {
  abrirPessoa.mockClear();
  div = document.createElement("div");
  document.body.append(div);
  root = createRoot(div);
  render();
});
afterEach(() => {
  act(() => root.unmount());
  div.remove();
});
const texto = (alvo: Element = div) => alvo.textContent?.replace(/\s+/g, " ");
function selecionar(label: string, valor: string) {
  const select = div.querySelector<HTMLSelectElement>('select[aria-label="' + label + '"]')!;
  act(() => { select.value = valor; select.dispatchEvent(new Event("change", { bubbles: true })); });
}
function clicar(nome: string) {
  const alvo = Array.from(div.querySelectorAll("button")).find(b => b.textContent?.includes(nome));
  expect(alvo).toBeDefined();
  act(() => alvo!.click());
}
const linha = (nome: string) => Array.from(div.querySelectorAll("tbody tr")).find(r => r.querySelector("th")?.textContent === nome)!;

it("identifica as fichas, compara até quatro colunas, troca a referência e abre a ficha pelo id", () => {
  expect(texto()).toContain("Exemplo A · " + "1".padStart(6, "0"));
  expect(texto()).toContain("Os vínculos são diferentes");
  expect(texto(linha("Total pago"))).toContain("+R$ 13,00 (+100,0%)");
  expect(texto(linha("Horas extras"))).toContain("R$ 1,00");
  expect(texto(linha("Comissão"))).toContain("R$ 2,00");
  expect(texto(linha("Salário contratual atual"))).toContain("R$ 70,00");
  clicar("Usar como referência");
  expect(texto(linha("Total pago"))).toContain("-R$ 13,00 (-50,0%)");
  clicar("Adicionar"); clicar("Adicionar");
  expect(linha("Total pago").querySelectorAll("td")).toHaveLength(4);
  expect(texto()).not.toContain("Adicionar");
  clicar("Exemplo C");
  expect(abrirPessoa).toHaveBeenCalledWith("C");
  clicar("Áreas");
  expect(texto()).toContain("Oficina");
  expect(texto()).not.toContain("Salário contratual");
  clicar("Setores");
  expect(texto()).toContain("Sem setor");
  clicar("Pessoas");
  expect(linha("Total pago").querySelectorAll("td")).toHaveLength(4);
});

it("protege a apresentação, inclusive barras, percentuais, atalhos e valores em atributos", () => {
  render(mes, true);
  expect(div.innerHTML).not.toMatch(/R\$|13,00|70,00|%|width:/);
  expect(div.querySelectorAll(".rhcg-trilho")).toHaveLength(0);
  clicar("Exemplo A");
  expect(abrirPessoa).not.toHaveBeenCalled();
});

it("não calcula variação com cobertura parcial ou percentual sobre referência zero", () => {
  render(exemplo("2025-04", true));
  expect(texto()).toContain("Base parcial");
  expect(texto()).not.toContain("%");
  expect(texto(linha("Total pago"))).toContain("R$ 13,00");
  render(exemplo("2025-04", false, 0));
  expect(texto(linha("Salários pagos"))).toContain("+R$ 20,00");
  expect(texto(linha("Salários pagos"))).not.toContain("%");
});

it("usa calendário contínuo e suspende a diferença se o mês de referência ficar parcial", () => {
  selecionar("Janela de análise", "12");
  expect(div.querySelectorAll("table:last-child")[1].querySelectorAll("tbody tr")).toHaveLength(12);
  const select = div.querySelector<HTMLSelectElement>(".rhcg-datas select")!;
  act(() => { select.value = anterior.comp; select.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(texto()).toContain("+R$ 5,00 (+62,5%)");
  render(mes, false, [{ ...anterior, parcial: true }, mes]);
  expect(texto()).not.toContain("62,5%");
  expect(texto()).toContain("Base parcial");
});

it("remove as fichas que saem do filtro sem substituí-las silenciosamente", () => {
  selecionar("Comparação 1", "D");
  expect(texto(linha("Total pago"))).toContain("R$ 72,00");
  render({ ...mes, linhas: mes.linhas.filter(x => x.pessoa.id !== "D") });
  expect(texto()).toContain("fora do recorte");
  expect(texto()).not.toContain("Exemplo D");
  expect(div.querySelector("table")).toBeNull();
  clicar("Selecionar dois");
  expect(div.querySelector("table")).not.toBeNull();
});

it("separa 13º, honorários, encargos e rateio do realizado sem somar provisões", () => {
  const atual = exemplo("2025-04", false, 10, true);
  render(atual);
  const valor = (titulo: string) => texto(linha(titulo).querySelector("td")!);
  expect(valor("13º salário")).toBe("R$ 11,00");
  expect(valor("Honorários e adicionais")).toBe("R$ 14,00");
  expect(valor("Honorários adicionais")).toBe("R$ 7,00");
  expect(valor("Bônus")).toBe("R$ 4,00");
  expect(valor("Total pago")).toBe("R$ 35,00");
  expect(valor("Encargos lançados")).toBe("R$ 2,00");
  expect(valor("Rateio coletivo")).toBe("R$ 25,00");
  expect(texto()).toContain("divididos por 4 pessoas do quadro do mês");
  expect(valor("Custo realizado")).toBe("R$ 62,00");
  expect(valor("Custo estimado")).toBe("R$ 39,74");
  const acumulado = linha("Realizado em 2025Até Abr/2025").querySelector("td")!;
  expect(texto(acumulado)).toContain("R$ 95,00");
  expect(texto(acumulado)).toContain("2 de 4 meses · parcial");
  expect(texto(acumulado)).not.toContain("%");
  clicar("Áreas");
  expect(texto(linha("Custo realizado"))).toContain("R$ 113,00");
  expect(texto(linha("13º salário"))).toContain("R$ 11,00");
  clicar("Setores");
  expect(linha("Custo realizado").querySelectorAll("td")).toHaveLength(2);
});

it("muda a série mensal e protege também os novos valores e a existência de rubricas individuais", () => {
  const atual = exemplo("2025-04", false, 10, true);
  render(atual);
  const historico = div.querySelector('[aria-label="Valores históricos"]')!;
  for (const [metrica, valor] of [["realizado", "62,00"], ["decimo", "11,00"], ["adicionais", "14,00"], ["rateio", "25,00"]]) {
    selecionar("Indicador histórico", metrica);
    expect(texto(historico)).toContain("R$ " + valor);
    render(atual, true);
    expect(div.innerHTML).not.toMatch(/R\$|62,00|11,00|14,00|25,00|%|width:|Bônus/);
    render(atual);
  }
});

it("respeita o recorte por data da baixa e sinaliza despesas gerais ainda em conferência", () => {
  const colaboradores = ["X", "Y"].map(id => ({ id, nome: "Pessoa " + id, dataAdmissao: "2024-01-02", tipoContrato: "CLT" }));
  const pagamentos = colaboradores.map(({ id }) => ({
    id: "teste-" + id, colaboradorId: id, tipo: "13º Salário", valor: 8, reservaClt: true,
    competencia: "2025-03", dataPagamento: "2025-04-02", statusErp: "PAGO", pagoEm: "2025-04-02",
  }));
  const atual = mesGestao({ colaboradores, pagamentos, todos: pagamentos, baseData: "baixa", parcial: () => false,
    nomeArea: id => id, nomeCargo: () => "", nomeStatus: () => "", rateio: () => null }, "2025-04");
  render({ ...atual, parcial: true, pendentesRateio: 1 });
  expect(texto(linha("13º salário"))).toContain("R$ 8,00");
  expect(texto(linha("Custo realizado"))).toContain("R$ 8,00");
  expect(texto(linha("Custo realizado"))).not.toContain("%");
  expect(texto()).toContain("Só o rateio confirmado entra no custo realizado");
  expect(texto()).not.toContain("Mesma competência");
});
