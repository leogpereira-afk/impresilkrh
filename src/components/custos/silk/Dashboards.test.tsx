// Cenário inteiramente fictício. Não usa a sessão real, o RH nem o ERP.
import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Dashboards from "./Dashboards";
import { exportarSilk } from "@/lib/saidaSilk";
import { useCaixaAno } from "@/lib/useConsultaFolha";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("@/lib/useConsultaFolha", () => ({
  useCaixaAno: vi.fn((ano: number) => ({
    dados: ano === 2027 ? [caixa] : [],
    atualizar: vi.fn(),
    erro: false,
    lendo: false,
  })),
}));
vi.mock("@/lib/store", () => ({ useColecao: () => ({ items: [] }) }));
vi.mock("@/lib/saidaSilk", () => ({ exportarSilk: vi.fn() }));
vi.mock("recharts", async (orig) => ({
  ...(await orig<typeof import("recharts")>()),
  ResponsiveContainer: () => null,
}));
const mes = "2027-02",
  hoje = "2027-03-20";
const caixa = {
  mes,
  rodada: hoje,
  estado: "concluida",
  caixa: true,
  controle: {
    ate: "2027-02-28",
    pessoal: 14000,
    salario: 10000,
    adiantamento: 2000,
    adicionais: 0,
    contas: { "2.1.4": 10000, "2.1.5": 2000, "2.1.8": 2000, "2.1.14": 0 },
  },
  dados: {
    em: hoje,
    ate: "2027-02-28",
    empresas: { propria: 1, outra: 0, numero: 0, ausente: 0, conflito: 0 },
    linhas: [],
    outras: [
      {
        id: "titulo-teste",
        codigo: "2.1.4",
        verba: "salario",
        dia: "2027-02-18",
        centavos: 10000,
        vencimento: "2027-02-18",
        dre: true,
      },
    ],
  },
};
const pagamentos = [
  {
    id: "p",
    reservaClt: false,
    colaboradorId: "b",
    competencia: mes,
    valor: 100,
    tipo: "Salário",
    dataPagamento: "2027-02-18",
    pagoEm: "2027-02-18",
  },
];
const fonte = {
  colaboradores: [
    { id: "b", nome: "Pessoa simulada", tipoContrato: "Freelancer" as const, statusId: "ativo", setor: "Teste" },
  ],
  pagamentos,
  todos: pagamentos,
  nomeCargo: () => "Operação",
  nomeArea: () => "Área A",
  nomeStatus: () => "Ativo",
  parcial: () => false,
};
const props: ComponentProps<typeof Dashboards> = {
  fonte,
  historico: pagamentos,
  comp: mes,
  competencias: ["2027-01", mes],
  hoje,
  esperada: hoje,
  sessao: "ADMIN_RH:simulado",
  master: true,
  oculto: false,
  ocultar: vi.fn(),
  leitura: "pronta",
  falha: false,
  nomeNivel: () => "Teste",
  abrirFicha: vi.fn(),
  abrirAba: vi.fn(),
  escolher: vi.fn(),
  diaria: [{ competencia: mes, rodada: hoje, estado: "concluida", concluidaEm: hoje + "T10:30:00Z", resumo: {} }],
};
let root: Root;
beforeEach(() => {
  vi.clearAllMocks();
  document.body.innerHTML = "<main></main>";
  root = createRoot(document.querySelector("main")!);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
});
function abrir(extras: Partial<typeof props> = {}) {
  act(() => root.render(<Dashboards {...props} {...extras} />));
}
const tela = () => document.body.textContent?.replace(/\s+/g, " ");
const acionar = (seletor: string, nome: string) =>
  act(() => {
    const el = Array.from(document.querySelectorAll<HTMLButtonElement>(seletor)).find((e) =>
      e.textContent?.includes(nome),
    );
    expect(el).toBeTruthy();
    el!.click();
  });
const aba = (n: string) => acionar(".sf-nav button", n);
it("não consulta nem oferece download a outra sessão", () => {
  abrir({ sessao: "GESTOR:simulado" });
  expect(useCaixaAno).not.toHaveBeenCalled();
  expect(tela()).not.toContain("R$");
});
it("oculta também o detalhamento aberto na reunião", () => {
  abrir();
  acionar(".sf-card", "Total pago");
  expect(document.querySelector("[role=dialog]")).toBeTruthy();
  abrir({ oculto: true });
  expect(tela()).not.toMatch(/R\$|Pessoa simulada/);
  expect(document.querySelector("[role=dialog]")).toBeNull();
});
it("mantém os totais de caixa e equipe separados", () => {
  abrir();
  expect(tela()).toContain("140,00");
  expect(tela()).toContain("100,00");
  expect(tela()).not.toContain("240,00");
  expect(tela()).toContain("40,00");
});
it("permite seguir do caixa até uma baixa sem criar pagamento", () => {
  abrir();
  acionar(".sf-card", "Total pago");
  acionar("[role=dialog] tbody button", "2027-02");
  expect(tela()).toContain("titulo-teste");
  expect(pagamentos).toHaveLength(1);
});
it("nunca aplica reserva CLT ao freelancer", () => {
  abrir();
  aba("Encargos");
  expect(tela()).toContain("Freelancer");
  expect(tela()).not.toContain("27,44");
});
it("sem permissão fiscal não abre seletor de receita", () => {
  abrir({ master: false });
  aba("V.O.F.");
  expect(document.querySelector('input[type="file"]')).toBeNull();
});
it("a permissão fiscal não sobrevive à troca de sessão", () => {
  abrir();
  aba("V.O.F.");
  expect(document.querySelector('input[type="file"]')).toBeTruthy();
  abrir({ master: false, sessao: "ADMIN_RH:outra" });
  expect(document.querySelector('input[type="file"]')).toBeNull();
});
it("oculta o caixa global ao filtrar a pessoa e recupera o valor ao limpar", () => {
  abrir();
  aba("Por pessoa");
  acionar("tbody button", "Pessoa simulada");
  aba("Executivo");
  expect(tela()).not.toContain("Total pago no caixa");
  acionar("button", "Limpar filtros");
  expect(tela()).toContain("Total pago no caixa");
});
it("o filtro de período chega à conciliação anual", () => {
  abrir();
  acionar("button", "Ver acumulado");
  expect(tela()).toContain("Caixa por mês");
  expect(tela()).toContain("2027-01");
  expect(tela()).toContain("2027-02");
});
it("mostra um aviso quando o sincronismo falha", () => {
  abrir({ falha: true });
  expect(tela()).toContain("Atualização pendente");
  expect(tela()).toContain("suspensa");
});
it("mantém os relatórios e exporta apenas após a ação do usuário", async () => {
  abrir();
  aba("Relatórios");
  expect(document.querySelectorAll(".sf-reports section")).toHaveLength(12);
  expect(exportarSilk).not.toHaveBeenCalled();
  await act(async () => {
    document.querySelectorAll<HTMLButtonElement>(".sf-reports section")[1].querySelectorAll("button")[2].click();
  });
  expect(exportarSilk).toHaveBeenCalledWith(
    expect.objectContaining({ titulo: "Folha mensal", periodo: mes }),
    "xlsx",
  );
});

it("inclui pagamentos de outra competência e mostra de onde vieram, sem repetir a baixa", () => {
  const anterior = {
    ...pagamentos[0], id: "outro", tipo: "Horas Extras", competencia: "2027-01",
    dataPagamento: "2027-02-10", pagoEm: "2027-02-11", valor: 10.03,
  };
  const ps = [...pagamentos, anterior, { ...anterior, id: "aberto", statusErp: "ABERTO", valor: 500 }];
  abrir({ fonte: { ...fonte, pagamentos: ps, todos: ps }, historico: ps });
  const leitura = () => document.querySelector(".sf-composicao")!.textContent?.replace(/\s+/g, " ");
  expect(leitura()).toContain("2 lançamentos · 2 verbas");
  expect(leitura()).toContain("110,03");
  expect(leitura()).toContain("Horas Extras");
  acionar(".sf-cruzamento button", "Jan/2027");
  expect(document.querySelectorAll('[role="dialog"] tbody tr')).toHaveLength(1);
  expect(document.querySelector('[role="dialog"] tbody')?.textContent).toContain("2027-01");
  act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  acionar(".sf-escolher-base button", "Por competência");
  expect(leitura()).toContain("1 lançamento · 1 verba");
  expect(leitura()).not.toContain("Horas Extras");
  expect(leitura()).toContain("100,00");
  acionar(".sf-escolher-base button", "Por pagamento");
  expect(leitura()).toContain("110,03");
});
it("mantém registros históricos sem data na competência e não inventa a data da baixa", () => {
  const ps = [{ ...pagamentos[0], pagoEm: undefined }];
  abrir({ fonte: { ...fonte, pagamentos: ps, todos: ps }, historico: ps });
  expect(document.querySelector(".sf-composicao")?.textContent).toContain("Sem data");
  acionar(".sf-escolher-base button", "Por pagamento");
  expect(document.querySelector(".sf-composicao")?.textContent).toContain("Sem base no período");
});
