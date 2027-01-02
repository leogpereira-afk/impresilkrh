// Dados inteiramente fictícios. Sem rede, ERP ou arquivos de exportação reais.
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { FonteGestao } from "@/lib/gestaoCustos";
import { exportarSilk } from "@/lib/saidaSilk";
import { CentralPessoa } from "./CentralPessoa";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("./GraficosPessoa", () => ({ GraficosPessoa: () => null }));
vi.mock("@/lib/saidaSilk", () => ({ exportarSilk: vi.fn() }));
vi.mock("@/lib/useConsultaFolha", () => ({ useCaixaAno: () => ({ dados: null, lendo: false, erro: false }) }));

const atual = "2028-02",
  anterior = "2028-01";
const cadastro = (id: string, n: number) => ({
  id,
  nome: "Ficha fictícia " + id,
  idPessoa: String(n).padStart(6, "0"),
  tipoContrato: id === "a" ? "CLT" : "Freelancer",
  setor: "Recorte",
  areaId: "setor",
  statusId: "ativo",
  dataAdmissao: "2027-12-01",
  empresa: "Oficina fictícia",
});
const pg = (id: string, tipo: string, valor: number, competencia = atual, baixa = competencia) => ({
  id: [id, tipo, competencia].join("/"),
  colaboradorId: id,
  tipo,
  competencia,
  valor,
  dataPagamento: competencia + "-19",
  pagoEm: baixa + "-21",
  reservaClt: id === "a",
});
const pagamentos = [
  pg("a", "Salário", 100),
  pg("a", "Horas Extras", 20),
  pg("a", "Bônus", 5),
  pg("a", "13º Salário", 25),
  pg("a", "Salário", 75, anterior),
  pg("a", "Comissão", 10, atual, "2028-03"),
  pg("b", "Salário", 50),
];
const fonte: FonteGestao = {
  colaboradores: [cadastro("a", 1), cadastro("b", 2), { ...cadastro("c", 3), ehDirecao: true }],
  pagamentos,
  todos: pagamentos,
  rateio: () => 6,
  nomeStatus: () => "Ativo",
  nomeCargo: () => "Operação",
  nomeArea: () => "Oficina",
  parcial: () => false,
};
const consulta = { dados: [], lendo: false, erro: false };
const voltar = vi.fn();
type Opcao = { sessao?: string; id?: string; falha?: boolean; comparar?: boolean; fonte?: FonteGestao };
function Tela({ sessao = "ADMIN_RH:ficticio", id = "a", falha = false, comparar = false, fonte: dados = fonte }: Opcao) {
  const [oculto, ocultar] = useState(false);
  return (
    <CentralPessoa
      sessao={sessao}
      inicio={{ id, comparar }}
      voltar={voltar}
      fonte={dados}
      historico={dados.todos}
      base="baixa"
      comp={atual}
      primeiro={anterior}
      hoje="2028-05-01"
      atual={consulta}
      anterior={consulta}
      falha={falha}
      oculto={oculto}
      ocultar={ocultar}
    />
  );
}

let div: HTMLDivElement, root: Root;
beforeEach(() => {
  vi.clearAllMocks();
  div = document.createElement("div");
  document.body.append(div);
  root = createRoot(div);
});
afterEach(() => {
  act(() => root.unmount());
  div.remove();
});
const abrir = (dados: Opcao = {}) => act(() => root.render(<Tela {...dados} />));
const texto = (el: Element = document.body) => el.textContent!.replace(/\s+/g, " ").trim();
const botao = (nome: string) =>
  [...div.querySelectorAll("button")].find((b) => texto(b) === nome || b.getAttribute("aria-label") === nome)!;
const clicar = (nome: string) => act(() => botao(nome).click());
const indicador = (k: string) => texto(div.querySelector('[data-campo="' + k + '"] strong')!);
function selecionarOpcao(select: HTMLSelectElement, valor: string) {
  act(() => {
    select.value = valor;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(select.value).toBe(valor);
}
function escolher(campo: string, valor: string) {
  selecionarOpcao(div.querySelector<HTMLSelectElement>('select[aria-label="' + campo + '"]')!, valor);
}
const escolherMes = (mes: string) =>
  selecionarOpcao(div.querySelector<HTMLSelectElement>(".ip-tools label select")!, mes);
const recebidoComparado = () =>
  [...div.querySelectorAll("tbody tr")].find((tr) => texto(tr.querySelector("th")!) === "Total recebido")!;
const opcoesFuncionario = () =>
  Array.from(div.querySelectorAll<HTMLOptionElement>('select[aria-label="Funcionário"] option'), (o) => o.value);

const baixasDoFiltro = [
  pg("a", "Salário", 100),
  pg("b", "Salário", 80, anterior),
  pg("c", "Rescisão", 40),
  pg("d", "FGTS", 10),
  { ...pg("e", "Salário", 60), statusErp: "Em aberto" },
  pg("f", "EPI", 5),
  pg("g", "Salário", 0),
  pg("h", "Salário", -20),
  pg("i", "Comissão", 35, atual, "2028-03"),
];
const fonteDoFiltro: FonteGestao = {
  ...fonte,
  colaboradores: Array.from("abcdefghij", (id, i) =>
    id === "c"
      ? { ...cadastro(id, i + 1), statusId: "inativo", dataDesligamento: "2027-12-15" }
      : cadastro(id, i + 1),
  ),
  pagamentos: baixasDoFiltro,
  todos: baixasDoFiltro,
  nomeStatus: (id) => (id === "inativo" ? "Inativo" : "Ativo"),
};

it("lista e percorre só as fichas com recebimento no mês, inclusive após desligamento", () => {
  abrir({ id: "b", fonte: fonteDoFiltro });
  expect(opcoesFuncionario()).toEqual(["a", "c"]);
  expect(indicador("pago")).toBe("R$ 100,00");
  clicar("Próximo funcionário");
  expect(indicador("pago")).toBe("R$ 40,00");
  expect(texto(div.querySelector(".ip-profile")!)).toContain("Inativo");
  expect(botao("Próximo funcionário").disabled).toBe(true);
  clicar("Funcionário anterior");
  expect(indicador("pago")).toBe("R$ 100,00");
  escolherMes(anterior);
  expect(opcoesFuncionario()).toEqual(["b"]);
  expect(indicador("pago")).toBe("R$ 80,00");
});

it("refaz a lista pela base escolhida e inclui quem recebeu em um dos meses da seleção", () => {
  abrir({ fonte: fonteDoFiltro });
  escolher("Período da análise", "competencia");
  expect(opcoesFuncionario()).toEqual(["a", "c", "i"]);
  escolher("Período da análise", "baixa");
  clicar("Últimos 3 meses");
  expect(opcoesFuncionario()).toEqual(["a", "b", "c"]);
});

it("mantém o filtro de mês disponível quando o período não tem recebimentos", () => {
  abrir({ fonte: fonteDoFiltro });
  escolherMes("2028-04");
  expect(texto()).toContain("Nenhum pagamento individual identificado no período");
  expect(div.querySelector(".ip-profile,[data-campo]")).toBeNull();
  expect(botao("Funcionário anterior").disabled).toBe(true);
  expect(botao("Próximo funcionário").disabled).toBe(true);
  expect(botao("Salvar PDF").disabled).toBe(true);
  escolherMes(atual);
  expect(opcoesFuncionario()).toEqual(["a", "c"]);
  expect(indicador("pago")).toBe("R$ 100,00");
});

it("oferece para comparar apenas outra pessoa com recebimento no mesmo período", () => {
  abrir({ comparar: true, fonte: fonteDoFiltro });
  escolher("Comparar com", "pessoa");
  const par = div.querySelector<HTMLSelectElement>('select[aria-label="Segundo funcionário"]')!;
  expect(Array.from(par.options, (o) => o.value)).toEqual(["c"]);
  escolherMes(anterior);
  expect(div.querySelector('select[aria-label="Segundo funcionário"]')).toBeNull();
  expect(div.querySelector<HTMLSelectElement>('select[aria-label="Comparar com"]')!.value).toBe("anterior");
});

it.each(["", "COLABORADOR:teste", "ADMIN_RH_FALSO:teste"])(
  "recusa a sessão '%s' sem montar controles ou dados",
  (sessao) => {
    abrir({ sessao });
    expect(texto()).toContain("Acesso restrito");
    expect(texto()).not.toContain("Ficha fictícia");
    expect(div.querySelector("button,table,select")).toBeNull();
  },
);
it("não substitui uma ficha ausente ou societária pela primeira disponível", () => {
  abrir({ id: "c" });
  expect(texto()).toContain("Ficha indisponível");
  expect(div.querySelector("[data-campo]")).toBeNull();
  clicar("Equipe");
  expect(voltar).toHaveBeenCalledOnce();
});
it("troca de pessoa sem transferir dados ou reservas da CLT ao freelancer", () => {
  abrir();
  expect(indicador("pago")).toBe("R$ 150,00");
  expect(indicador("reservas")).toBe("R$ 27,44");
  clicar("Próximo funcionário");
  expect(indicador("pago")).toBe("R$ 50,00");
  expect(indicador("reservas")).not.toContain("R$");
  expect(botao("Próximo funcionário").disabled).toBe(true);
  clicar("Funcionário anterior");
  expect(indicador("pago")).toBe("R$ 150,00");
});
it("o cartão recorrente abre a memória e inclui variáveis apenas quando escolhidas", () => {
  abrir();
  expect(indicador("recorrente")).toBe("R$ 103,00");
  act(() => div.querySelector<HTMLButtonElement>('[data-campo="recorrente"]')!.click());
  const dialogo = document.querySelector<HTMLElement>('[role="dialog"]')!;
  expect(texto(dialogo)).toContain("Sazonal");
  expect(texto(dialogo)).toContain("Eventual");
  act(() => dialogo.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
  expect(texto(dialogo.querySelector(".ip-soma")!)).toContain("R$ 123,00");
  act(() => dialogo.querySelector<HTMLButtonElement>('button[aria-label="Fechar"]')!.click());
  expect(indicador("recorrente")).toBe("R$ 123,00");
  expect(indicador("realizado")).toBe("R$ 153,00");
  expect(indicador("pago")).toBe("R$ 150,00");
});
it("modo reunião remove identificação, valores, gráficos, extrato e exportações", () => {
  abrir();
  clicar("Ocultar valores");
  expect(texto()).not.toMatch(/Ficha fictícia|R\$|PDF|Excel|Extrato individual/);
  expect(div.querySelector("table,select,[data-campo]")).toBeNull();
  expect(exportarSilk).not.toHaveBeenCalled();
  clicar("Mostrar valores");
  expect(indicador("pago")).toBe("R$ 150,00");
});
it("as duas bases mudam a data usada, sem somar a comissão duas vezes", () => {
  abrir();
  escolher("Período da análise", "competencia");
  expect(indicador("pago")).toBe("R$ 160,00");
  const duplo = div.querySelector('[aria-label="Recebimentos por data e competência"]')!;
  expect([...duplo.querySelectorAll("td")].map(texto).slice(0,2)).toEqual(["R$ 150,00", "R$ 160,00"]);
  expect(texto(duplo)).toContain("21/03/2028");
  escolher("Período da análise", "baixa");
  expect(indicador("pago")).toBe("R$ 150,00");
  clicar("Trimestre");
  expect(indicador("pago")).toBe("R$ 235,00");
  expect(texto()).toContain("3 de 3 meses com baixa");
});
it("uma seleção vazia não exibe totais antigos nem permite salvar o PDF", () => {
  abrir();
  clicar("Escolher meses e anos");
  clicar("Limpar seleção");
  expect(texto()).toContain("Escolha pelo menos um mês");
  expect(div.querySelector("[data-campo]")).toBeNull();
  expect(botao("Salvar PDF").disabled).toBe(true);
});
it("compara o mês anterior e, em seguida, uma segunda pessoa e o setor", () => {
  abrir();
  clicar("Comparar");
  expect([...recebidoComparado().querySelectorAll("td")].map(texto)).toEqual([
    "R$ 75,00",
    "R$ 150,00",
    "+R$ 75,00",
    "+100%",
  ]);
  escolher("Comparar com", "pessoa");
  expect(texto(recebidoComparado())).toContain("+200%");
  expect(div.querySelectorAll('select[aria-label="Segundo funcionário"] option')).toHaveLength(1);
  escolher("Comparar com", "setor");
  expect(texto(recebidoComparado())).toContain("R$ 100,00");
  expect(texto(recebidoComparado())).toContain("+50%");
});
it("suspende variações quando há falha na leitura", () => {
  abrir({ comparar: true, falha: true });
  expect(texto()).toContain("Variação suspensa");
  expect(texto(recebidoComparado())).not.toContain("%");
  expect(indicador("pago")).toBe("R$ 150,00");
});
it("exporta somente os registros do extrato filtrado", () => {
  abrir();
  escolher("Verba do extrato", "Bonificações");
  expect(texto()).toContain("1 de 4 registros");
  clicar("Excel");
  expect(exportarSilk).toHaveBeenCalledOnce();
  const [rel, formato] = vi.mocked(exportarSilk).mock.calls[0];
  expect(formato).toBe("xlsx");
  expect(rel.linhas).toHaveLength(1);
  expect(rel.linhas[0]).toContain(5);
});

it("os atalhos abrem a seção sem perder a pessoa, os valores, o período ou a verba do extrato", () => {
  abrir();
  clicar("Ano completo");
  const total = indicador("realizado");
  escolher("Verba do extrato", "Bonificações");
  const nav = div.querySelector("nav.ip-atalhos")!;
  const ir = (alvo: string) => act(() => [...nav.querySelectorAll("button")].find(b => texto(b) === alvo)!.click());
  for (const nome of ["Verbas", "Gráficos", "Histórico", "Extrato"]) ir(nome);
  expect(div.querySelector("details.ip-more")?.hasAttribute("open")).toBe(true);
  expect(document.activeElement).toBe(div.querySelector(".ip-extrato"));
  expect(div.querySelector<HTMLSelectElement>('[aria-label="Verba do extrato"]')!.value).toBe("Bonificações");
  ir("Início");
  expect(document.activeElement).toBe(botao("Individual"));
  expect(indicador("realizado")).toBe(total);
  expect(botao("Ano completo").getAttribute("aria-pressed")).toBe("true");
  expect(div.querySelector<HTMLSelectElement>('select[aria-label="Funcionário"]')!.value).toBe("a");
  expect(exportarSilk).not.toHaveBeenCalled();
});

it("oferece comparativo só na visão correspondente e remove atalhos e posição ao ocultar", () => {
  abrir();
  expect(div.querySelector(".ip-atalhos")?.textContent).not.toContain("Comparativo");
  clicar("Comparar");
  const seletor = div.querySelector<HTMLSelectElement>(".ip-atalhos select")!;
  act(() => {
    seletor.value = "comparar";
    seletor.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(document.activeElement).toBe(div.querySelector('[data-secao-pessoa="comparar"]'));
  expect(seletor.value).toBe("");
  expect(texto(div.querySelector(".ip-posicao")!)).toBe("1 de 2");
  clicar("Próximo funcionário");
  expect(texto(div.querySelector(".ip-posicao")!)).toBe("2 de 2");
  clicar("Ocultar valores");
  expect(div.querySelector(".ip-atalhos, .ip-posicao, .ip-profile")).toBeNull();
});
