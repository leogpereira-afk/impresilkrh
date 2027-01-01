// Plano, títulos e pagamentos inteiramente fictícios. Sem conexão com o ERP ou o RH.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CaixaMes } from "@/lib/adicionaisAno";
import { CaixaEmpresa } from "./CaixaEmpresa";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const { rpc, atualizar } = vi.hoisted(() => ({ rpc: vi.fn(), atualizar: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { rpc } }));
vi.mock("@/lib/useConsultaFolha", () => ({
  useCaixaAno: () => ({ dados, atualizar, erro: false, lendo: false }),
}));

const hoje = "2026-02-28";
const ate = "2026-01-31";
const categorias = {
  "2.1.14.1": 101, "2.1.14.2": 202, "2.1.14.3": 303, "2.1.14.4": 404,
  "2.1.14.5": 505, "2.1.14.6": 606, "2.1.14.7": 707,
};
const verbas = ["diaria", "empreita", "limpeza", "extra", "comissao", "bonus", "viagem"] as const;
const referencia: CaixaMes = {
  mes: "2026-01", rodada: hoje, estado: "concluida", caixa: true,
  controle: {
    ate, pessoal: 12828, salario: 10000, adiantamento: 0, adicionais: 2828, categorias,
    contas: { "2.1.4": 10000, "2.1.5": 0, "2.1.14": 2828 },
  },
  dados: {
    em: hoje, ate, empresas: { propria: 8, outra: 0, ausente: 0, numero: 0, conflito: 0 },
    linhas: verbas.map((verba, i) => ({
      id: "teste-" + verba, verba, codigo: "2.1.14." + (i + 1), dre: true, dia: ate, vencimento: ate,
      // O título de horas extras é menor que o valor do plano.
      centavos: verba === "extra" ? 304 : (i + 1) * 101,
    })),
    outras: [{ id: "teste-base", codigo: "2.1.4", verba: "salario", centavos: 10000, dia: ate, vencimento: ate, dre: true }],
  },
};

let div: HTMLDivElement, root: Root, dados: CaixaMes[];
const texto = (el: Element) => el.textContent!.replace(/\s+/g, " ").trim();
const secao = () => div.querySelector('section[aria-label="Categorias de adicionais"]');
const cartao = (titulo: string) => [...div.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="dialog"]')]
  .find(b => texto(b).startsWith(titulo))!;
function mostrar() {
  act(() => root.render(<CaixaEmpresa sessao="teste" hoje={hoje} esperada={hoje} mes="2026-01" pagamentos={[]} />));
}

beforeEach(() => {
  vi.clearAllMocks();
  dados = [structuredClone(referencia)];
  div = document.createElement("div");
  document.body.append(div);
  root = createRoot(div);
});
afterEach(() => {
  act(() => root.unmount());
  div.remove();
  expect(rpc).not.toHaveBeenCalled();
  expect(atualizar).not.toHaveBeenCalled();
  expect(dados).toEqual([referencia]);
});

it("mostra as sete categorias do plano em revisão sem somá-las novamente ao caixa", () => {
  mostrar();
  const painel = secao()!;
  expect(texto(painel)).toContain("Em revisão");
  expect(texto(painel.querySelector("strong")!)).toBe("R$ 28,28");
  const grupos = [...painel.querySelectorAll("summary")];
  expect(grupos).toHaveLength(7);
  ["Diárias", "Empreitas", "Limpeza", "Horas extras", "Comissão interna", "Bônus", "Incentivo de viagens"]
    .forEach((nome, i) => {
      const grupo = grupos.find(g => texto(g).includes("2.1.14." + (i + 1)))!;
      expect(texto(grupo)).toContain(nome);
      expect(texto(grupo.querySelector("strong")!)).toBe("R$ " + (i + 1) + ",0" + (i + 1));
    });
  expect(texto(cartao("Adicionais"))).toContain("R$ 28,28");
  expect(texto(cartao("Adicionais"))).toContain("Em revisão");
  expect(texto(cartao("Total pago no mês"))).toContain("R$ 128,28");
});

it("abre apenas as baixas da categoria escolhida e preserva a diferença sem atribuição", () => {
  mostrar();
  const extra = [...secao()!.querySelectorAll("details")].find(d => texto(d).includes("Horas extras"))!;
  expect(extra.open).toBe(false);
  act(() => extra.querySelector("summary")!.click());
  expect(extra.open).toBe(true);
  expect(texto(extra)).toContain("Plano menos baixas · R$ 1,00");
  expect(texto(extra)).toContain("Título teste-extra · 31/01/2026 · Sem ficha");
  expect(texto(extra)).toContain("R$ 3,04");
  expect(texto(extra)).not.toContain("teste-bonus");
});

it("abre o cartão com sete linhas de plano e consulta os títulos do corte separadamente", () => {
  mostrar();
  act(() => cartao("Adicionais").click());
  const modal = document.querySelector('[role="dialog"]')!;
  expect(texto(modal)).toContain("Em revisão");
  expect(modal.querySelectorAll("dl dt")).toHaveLength(7);
  expect(texto(modal)).toContain("Conta menos baixas no corte · R$ 1,00");
  expect(texto(modal.querySelector("summary")!)).toContain("R$ 27,28");
  expect(modal.querySelectorAll("tbody tr")).toHaveLength(7);
  expect(texto(modal)).not.toContain("teste-base");
});

it("ao trocar para um mês sem dados não reutiliza as categorias nem atribui zero", () => {
  mostrar();
  expect(secao()).not.toBeNull();
  const campo = div.querySelector<HTMLSelectElement>('select[aria-label="Mês do pagamento"]')!;
  act(() => {
    campo.value = "2026-02";
    campo.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(secao()).toBeNull();
  expect(texto(cartao("Adicionais").querySelector("strong")!)).toBe("—");
  expect(texto(div.querySelector('[role="status"]')!)).toContain("Aguardando as baixas");
});
