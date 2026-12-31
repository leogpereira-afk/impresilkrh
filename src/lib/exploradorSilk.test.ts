import { act } from "react";
import { createRoot } from "react-dom/client";
import { webcrypto } from "node:crypto";
import { vi } from "vitest";
import { chaveBI } from "./exploradorSilk";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Explorador } from "@/components/custos/silk/Explorador";
import {
  aceitaGrafico,
  cascataBI,
  compativel,
  fatiasBI,
  graficosBI,
  moverSalva,
  pontosBI,
  preferenciasBI,
  somarBI,
  validarLinhas,
  type LinhaBI,
  type SalvaBI,
} from "./exploradorSilk";

// Fichas e lançamentos inteiramente fictícios.
const linha = (p: Partial<LinhaBI> = {}): LinhaBI => ({
  id: "a",
  mes: "2025-01",
  nome: "Pessoa A",
  area: "Oficina",
  setor: "Equipe Azul",
  cargo: "Função A",
  nivel: "Inicial",
  gestor: "Gestão A",
  empresa: "Companhia fictícia",
  bloco: "Produção",
  contrato: "CLT",
  pago: 52,
  salarios: 36,
  adiantamentos: 6,
  adicionais: 10,
  beneficios: null,
  encargos: 8,
  reservas: 20,
  realizado: 60,
  quadro: 1,
  itens: [
    { tipo: "Salário", conta: "X", valor: 36 },
    { tipo: "Adiantamento", conta: "X", valor: 6 },
    { tipo: "Prêmio", conta: "Y", valor: 10 },
    { tipo: "Encargos", conta: "Z", valor: 8 },
  ],
  ...p,
});
const a = linha();
const b = linha({
  id: "b",
  nome: "Pessoa B",
  quadro: 0,
  contrato: "Freelancer",
  reservas: 0,
  realizado: 40,
  pago: 40,
  itens: [
    { tipo: "Prêmio", conta: "Y", valor: 30 },
    { tipo: "Prêmio", conta: "Y", valor: 10 },
  ],
});
const c = linha({ mes: "2025-02", realizado: 90, contrato: "A confirmar", reservas: null });
const receitas = { "2025-01": 250, "2025-02": 550 };
const v: SalvaBI = { grupo: "mes", medida: "realizado", grafico: "colunas", tema: 0, escopo: 1, favorita: false };

describe("Explorador do Financeiro do RH", () => {
  it("conserva ausência de valor e distingue zero", () => {
    expect(somarBI([null, undefined, NaN, Infinity])).toBeNull();
    expect(somarBI([null, 0])).toBe(0);
  });
  it("soma centavos sem cauda de ponto flutuante", () => expect(somarBI([0.1, 0.2])).toBe(0.3));
  it("mantém meses em ordem cronológica", () =>
    expect(pontosBI([c, b, a], "mes", "realizado").map((p) => p.valor)).toEqual([100, 90]));
  it("mantém pessoas homônimas separadas pelo identificador", () => {
    expect(pontosBI([a, { ...b, nome: a.nome }], "pessoa", "pago")).toHaveLength(2);
  });
  it("interrompe soma de chave pessoa-mês repetida, mesmo com valores diferentes", () => {
    expect(pontosBI([a, { ...a, realizado: 18 }], "mes", "realizado")).toEqual([]);
    expect(validarLinhas([a, a])).toMatch(/mesma pessoa/);
  });
  it("recusa mês inválido e pessoa sem identificador", () => {
    expect(validarLinhas([linha({ mes: "2025-13" })])).toBeTruthy();
    expect(validarLinhas([linha({ id: "" })])).toBeTruthy();
  });
  it("conta o quadro sem duplicar meses nem incluir ex-colaboradores", () => {
    expect(pontosBI([a, b, c], "ano", "quadro")[0].valor).toBe(1);
  });
  it("custo por participação considera apenas quem estava no quadro", () => {
    expect(pontosBI([a, b, c], "ano", "media")[0].valor).toBe(75);
    expect(pontosBI([b], "ano", "media")[0].valor).toBeNull();
    expect(pontosBI([a, { ...c, realizado: null }], "ano", "media")[0].valor).toBeNull();
  });
  it("soma as reservas à base registrada só uma vez", () => {
    expect(pontosBI([a, b], "mes", "total")[0].valor).toBe(120);
    expect(pontosBI([b], "mes", "total")[0].valor).toBe(40);
    expect(pontosBI([c], "mes", "total")[0]).toMatchObject({ valor: null, parcial: true });
  });
  it("conta receitas uma vez por mês independentemente do número de fichas", () => {
    expect(pontosBI([a, b, c], "trimestre", "faturamento", receitas)[0].valor).toBe(800);
    expect(pontosBI([a, b, c], "ano", "percentual", receitas)[0].valor).toBe(23.75);
  });
  it("receita incompleta ou zerada bloqueia razão", () => {
    expect(pontosBI([a, b, c], "ano", "percentual", { "2025-02": 88 })[0].valor).toBeNull();
    expect(pontosBI([a], "mes", "percentual", { "2025-01": 0 })[0].valor).toBeNull();
    expect(pontosBI([linha({ parcial: true })], "mes", "percentual", receitas)[0].valor).toBeNull();
  });
  it("nunca rateia receita por empresa de cadastro ou por pessoa", () => {
    expect(pontosBI([a, b], "empresa", "faturamento", receitas)).toEqual([]);
    expect(compativel("pessoa", "percentual")).toBe(false);
  });
  it("distingue semestre e ano de períodos adjacentes", () => {
    const d = linha({ mes: "2025-07" }),
      e = linha({ mes: "2026-01" });
    expect(pontosBI([a, d, e], "semestre", "salarios")).toHaveLength(3);
    expect(pontosBI([a, d, e], "ano", "salarios").map((p) => p.valor)).toEqual([72, 36]);
  });
  it("mede participação com denominador do recorte", () => {
    expect(pontosBI([a, b], "pessoa", "peso").map((p) => p.valor)).toEqual([60, 40]);
  });
  it("variação mensal exige intervalo consecutivo e fechado", () => {
    expect(pontosBI([a, b, c], "mes", "variacao").map((p) => p.valor)).toEqual([null, -10]);
    expect(pontosBI([a, { ...c, mes: "2025-03" }], "mes", "variacao")[1].valor).toBeNull();
    expect(pontosBI([a, { ...c, parcial: true }], "mes", "variacao")[1].valor).toBeNull();
    expect(pontosBI([linha({ realizado: 0 }), c], "mes", "variacao")[1].valor).toBeNull();
  });
  it("compara janeiro a dezembro do ano anterior", () => {
    expect(pontosBI([linha({ mes: "2024-12", realizado: 30 }), a], "mes", "variacao")[1].valor).toBe(100);
  });
  it("não replica o total da pessoa por conta ou verba", () => {
    expect(pontosBI([a, b], "conta", "realizado")).toEqual([]);
    expect(pontosBI([a, b], "verba", "quadro")).toEqual([]);
    expect(pontosBI([a, b], "verba", "itens").reduce((s, p) => s + (p.valor ?? 0), 0)).toBe(100);
  });
  it("preserva parcelas de uma mesma conta no detalhamento", () => {
    const y = pontosBI([a, b], "conta", "itens").find((p) => p.chave === "Y")!;
    expect(y.valor).toBe(50);
    expect(y.linhas).toHaveLength(2);
    expect(y.linhas.flatMap((l) => l.itens)).toHaveLength(3);
    expect(y.linhas.every((l) => l.realizado === null && l.itens.every((i) => i.conta === "Y"))).toBe(true);
    expect(a.itens).toHaveLength(4);
  });
  it("não perde contas sem rótulo", () => {
    const x = linha({ itens: [{ tipo: "Teste", conta: " ", valor: 3 }] });
    expect(pontosBI([x], "conta", "itens")[0]).toMatchObject({ nome: "Sem identificação", valor: 3 });
  });
  it("separa o gráfico empilhado por contrato sem inferir CLT", () => {
    const p = pontosBI([a, b, c], "ano", "realizado")[0];
    expect(fatiasBI(p, "realizado")).toEqual({ clt: 60, demais: 40, pendente: 90 });
  });
  it("cascata subtrai estorno e conserva lacunas", () => {
    const serie = pontosBI(
      [a, { ...c, realizado: -20 }, linha({ mes: "2025-03", realizado: null })],
      "mes",
      "realizado",
    );
    expect(cascataBI(serie)).toEqual([[0, 60], [40, 60], null]);
  });
  it("limita as visualizações incompatíveis", () => {
    expect(aceitaGrafico({ ...v, medida: "quadro", grafico: "pilha" })).toBe(false);
    expect(aceitaGrafico({ ...v, medida: "variacao", grafico: "rosca" })).toBe(false);
    expect(aceitaGrafico({ ...v, grupo: "conta", medida: "itens", grafico: "duplo" })).toBe(false);
    expect(Object.keys(graficosBI)).toHaveLength(11);
  });
  it("aceita só preferências sem nomes de pessoas, títulos ou valores", () => {
    const itens = preferenciasBI(JSON.stringify([{ ...v, linhas: [a], nome: "Nome privado", valor: 88 }]));
    expect(itens).toEqual([v]);
  });
  it("rejeita combinações adulteradas e dados corrompidos", () => {
    expect(preferenciasBI("{!")).toEqual([]);
    expect(
      preferenciasBI(
        JSON.stringify([
          { ...v, grupo: "__proto__" },
          { ...v, tema: 999 },
          { ...v, grupo: "verba" },
        ]),
      ),
    ).toEqual([]);
  });
  it("favoritos e cópias mantêm ordem sem alterar o original", () => {
    const lista = preferenciasBI(JSON.stringify([v, { ...v, favorita: true }]));
    expect(moverSalva(lista, 1, -1)[0].favorita).toBe(true);
    expect(lista[0].favorita).toBe(false);
    expect(moverSalva(lista, 0, -1)).toBe(lista);
  });
  it("não renderiza valores sem sessão", () => {
    expect(
      renderToStaticMarkup(
        createElement(Explorador, { sessao: "", linhas: [a, b], receitas, abrir: () => {}, exportar: () => {} }),
      ),
    ).toBe("");
  });
  it("renderiza controles e tabela mesmo sem dados", () => {
    const html = renderToStaticMarkup(
      createElement(Explorador, {
        sessao: "teste",
        linhas: [],
        receitas: {},
        abrir: () => {},
        exportar: () => {},
      }),
    );
    expect(html).toContain("Nenhum registro");
    expect(html).toContain("Mapa de calor");
    expect(html).not.toContain("R$");
  });
});

describe("Interação do explorador", () => {
  it("isola favoritos entre sessões e dispensa identificadores no nome da chave", async () => {
    vi.stubGlobal("crypto", webcrypto);
    try {
      const key = await chaveBI("sessao-de-teste");
      expect(key).toMatch(/^rh-silk:v1:[a-f0-9]{64}$/);
      expect(key).not.toContain("sessao-de-teste");
      expect(await chaveBI("outra-sessao")).not.toBe(key);
      expect(await chaveBI("sessao-de-teste")).toBe(key);
      expect(await chaveBI("")).toBe("");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("confere valor e composição ao clicar, filtrar a verba e exportar", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const area = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(new DOMRect(0, 0, 760, 310));
    const host = document.createElement("div");
    const root = createRoot(host);
    const abrir = vi.fn(),
      exportar = vi.fn();
    const escolher = (i: number, valor: string) => {
      const el = host.querySelectorAll("select")[i];
      el.value = valor;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    };
    try {
      await act(async () => {
        root.render(createElement(Explorador, { linhas: [a, b], sessao: "teste", receitas, abrir, exportar }));
      });
      await act(async () => {
        escolher(2, "tabela");
      });
      await act(async () => {
        escolher(0, "verba");
      });
      const botoes = Array.from(host.querySelectorAll("button"));
      await act(async () => {
        botoes.find((b) => b.textContent === "Prêmio")!.click();
      });
      expect(abrir).toHaveBeenCalledOnce();
      expect(abrir.mock.calls[0][1].flatMap((l: LinhaBI) => l.itens)).toHaveLength(3);
      await act(async () => {
        botoes.find((b) => b.textContent === "Excel")!.click();
      });
      expect(exportar).toHaveBeenCalledOnce();
      expect(exportar.mock.calls[0][2][0]).toEqual(["Prêmio", 50, 50, "Com dados"]);
      expect(exportar.mock.calls[0][3]).toBe("xlsx");
    } finally {
      await act(async () => {
        root.unmount();
      });
      area.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
