import { ResumoAutomatico } from "./ResumoAutomatico";
import { coberturaFolha } from "@/lib/folhaDiariaCobertura";
// Pessoas, IDs, períodos e pagamentos fictícios. Nenhum acesso ao RH ou ao ERP.
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CaixaMes } from "@/lib/adicionaisAno";
import type { FonteGestao } from "@/lib/gestaoCustos";
import { compLabel, compLabelLongo } from "@/lib/custos";
import { GestaoCustos } from "./GestaoCustos";
import { CaixaEmpresa } from "./CaixaEmpresa";
import { TotalEmpresa } from "./TotalEmpresa";
import { caixaDaEmpresa } from "@/lib/caixaEmpresa";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("@/lib/useConsultaFolha", () => ({
  useCaixaAno: (ano: number) => ({ dados: ano === 2025 ? [caixa] : ano === 2026 ? [caixa2026] : [], erro: false }),
}));
vi.mock("@/lib/store", () => ({ useColecao: () => ({ items: [] }) }));

const [inicio, anterior, atual] = ["2024-11", "2024-12", "2025-01"];
const hoje = atual + "-31";
const caixa: CaixaMes = {
  mes: atual, rodada: hoje, estado: "concluida", caixa: false,
  controle: { ate: hoje, pessoal: 7500, salario: 7500, adiantamento: 0, adicionais: 0 },
  dados: {
    em: hoje, ate: hoje, empresas: { propria: 1, outra: 0, numero: 0, conflito: 0, ausente: 0 }, linhas: [],
    outras: [{ id: "simulado", codigo: "2.1.4", verba: "salario", centavos: 8000, dia: hoje, dre: true, vencimento: hoje }],
  },
};
const corte = "2026-01-10";
const leituraAtual = "2026-01-22";
const atualizado: CaixaMes = {
  mes: "2026-01", rodada: leituraAtual, estado: "concluida", caixa: false,
  controle: { ate: corte, pessoal: 7500, salario: 7500, adiantamento: 0, adicionais: 0 },
  dados: {
    em: leituraAtual, ate: leituraAtual, empresas: { propria: 2, outra: 0, numero: 0, conflito: 0, ausente: 0 }, linhas: [],
    outras: [
      { id: "teste-a", codigo: "2.1.4", verba: "salario", centavos: 8000, dia: corte, dre: true, vencimento: corte },
      { id: "teste-b", codigo: "2.1.5", verba: "adiantamento", centavos: 3000, dia: leituraAtual, dre: true, vencimento: leituraAtual },
    ],
  },
};
let caixa2026 = atualizado;
const ids = [1, 2, 3].map(n => String(n).padStart(6, "0"));
const colaboradores = ["a", "b", "c"].map((id, i) => ({
  id, nome: i < 2 ? "Ficha de exemplo" : "Ficha sem baixa", idPessoa: ids[i],
  areaId: i < 2 ? "Fábrica" : "Loja", setor: ["Corte", "Montagem", ""][i],
  salario: 86 + i, tipoContrato: "CLT", dataAdmissao: "2024-03-01",
}));
const pagamento = (competencia: string, colaboradorId: string, valor: number, tipo = "Salário") => ({
  id: competencia + colaboradorId + tipo, colaboradorId, competencia, valor, tipo,
  dataPagamento: competencia + "-05", pagoEm: competencia + "-06", reservaClt: true,
});
const pagamentos = [
  pagamento(inicio, "a", 10), pagamento(inicio, "b", 20), pagamento(inicio, "c", 10),
  pagamento(anterior, "a", 15), pagamento(anterior, "b", 25), pagamento(anterior, "c", 10),
  pagamento(atual, "a", 10), pagamento(atual, "a", 2, "Horas Extras"), pagamento(atual, "b", 20),
];
const fonte: FonteGestao = {
  colaboradores, pagamentos, todos: pagamentos, nomeArea: id => id, nomeCargo: () => "Função fictícia",
  nomeStatus: () => "", rateio: () => 90, parcial: comp => ![anterior, inicio].includes(comp),
};
const abrirAba = vi.fn(), abrirFicha = vi.fn();
function Painel() {
  const [comp, escolher] = useState(atual);
  return <GestaoCustos fonte={fonte} comp={comp} competencias={[inicio, anterior, atual]} escolher={escolher}
    sessao="" hoje={hoje} esperada={hoje} historico={pagamentos} leitura="pronta" falha={false} plano="erp"
    abrirAba={abrirAba} abrirFicha={abrirFicha}/>;
}

let div: HTMLDivElement, root: Root;
beforeEach(() => {
  vi.clearAllMocks();
  caixa2026 = atualizado;
  div = document.createElement("div");
  document.body.append(div);
  root = createRoot(div);
  act(() => root.render(<Painel/>));
});
afterEach(() => {
  act(() => root.unmount());
  div.remove();
});

const texto = (el: Element = div) => el.textContent!.replace(/\s+/g, " ").trim();
const dialogo = () => document.querySelector<HTMLElement>('[role="dialog"]')!;
function clicar(rotulo: string, el: Element = div) {
  const alvo = [...el.querySelectorAll("button")].find(b => texto(b) === rotulo);
  expect(alvo, rotulo).toBeDefined();
  act(() => alvo!.click());
}
function selecionar(rotulo: string, valor: string) {
  const campo = [...div.querySelectorAll("label")].find(l => l.firstChild?.textContent === rotulo)!.querySelector("select")!;
  act(() => { campo.value = valor; campo.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(campo.value).toBe(valor);
}
const linhas = (el: Element = div) => [...el.querySelectorAll("tbody tr")].map(texto);

it("leva do caixa de pessoal à lista de baixas e mantém a referência antiga para comparação", () => {
  expect(texto()).toContain("Caixa de pessoal · R$ 80,00");
  clicar("Detalhar baixas");
  expect(abrirAba).toHaveBeenCalledWith("global");
  act(() => root.render(<CaixaEmpresa sessao="teste" hoje={leituraAtual} esperada={leituraAtual}
    mes={atualizado.mes} pagamentos={[]}/>));
  expect(texto()).toContain("Baixas do Mubisys até 22/01/2026");
  expect(texto()).toContain("Total pago no mêsR$ 110,00");
  expect(texto()).toContain("Relatório da empresa R$ 75,00 · Mubisys R$ 80,00");
  expect(texto()).toContain("2 sem ficha");
  const detalhe = div.querySelector("details")!;
  expect(linhas(detalhe)).toHaveLength(2);
  const seletor = detalhe.querySelector("select")!;
  act(() => { seletor.value = "Conferida"; seletor.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(texto(detalhe)).toContain("Nenhuma baixa com esse filtro");
  act(() => { seletor.value = "Sem ficha"; seletor.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(linhas(detalhe)[0]).toContain("teste-b");
});

it("detalha cada total do caixa com o mesmo mês e separa o acumulado", () => {
  act(() => root.render(<CaixaEmpresa sessao="teste" hoje={leituraAtual} esperada={leituraAtual}
    mes={atualizado.mes} pagamentos={[]}/>));
  const cartoes = [...div.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="dialog"]')];
  expect(cartoes).toHaveLength(4);
  for (const [indice, trecho] of ["2.1.4 · Salários", "Adiantamentos", "Conta 2.1.14", "Janeiro"].entries()) {
    act(() => cartoes[indice].click());
    expect(texto(dialogo())).toContain(trecho);
    act(() => dialogo().querySelector<HTMLButtonElement>('button[aria-label="Fechar"]')!.click());
  }
});

it("discrimina o caixa misto pelo plano e somente pelas baixas posteriores", () => {
  caixa2026 = {
    ...atualizado,
    controle: { ...atualizado.controle!, contas: { "2.1.4": 7500, "2.1.5": 0, "2.1.14": 0 } },
  };
  act(() => root.render(<CaixaEmpresa sessao="teste" hoje={leituraAtual} esperada={leituraAtual}
    mes={atualizado.mes} pagamentos={[]}/>));
  clicar("Total pago no mêsR$ 105,00Grupo 2.1 do Mubi");
  const modal = dialogo();
  expect(texto(modal)).toContain("Plano até 10/01/2026 (R$ 75,00) + baixas posteriores (R$ 30,00)");
  expect([...modal.querySelectorAll("dl dd")].map(texto)).toEqual(["R$ 75,00", "R$ 30,00", "R$ 105,00"]);
});

it("encaminha o clique no total parcial da folha ao demonstrativo", () => {
  const abrir = vi.fn();
  const cobertura = { ...coberturaFolha(atual, [], []), pagos: 1, quadro: 2, cobertas: 1 };
  act(() => root.render(<ResumoAutomatico mes={atual} pago={32} cobertura={cobertura}
    esperada={hoje} inicial={false} parcial falha={false} antesDaJanela={false} onAbrirTotal={abrir}/>));
  const total = div.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!;
  expect(texto(total)).toContain("Total parcial");
  act(() => total.click());
  expect(abrir).toHaveBeenCalledOnce();
});

it("parte do setor, distingue homônimos pelo ID, retorna ao grupo e abre o demonstrativo correto", () => {
  expect(texto()).toContain("Base parcial · 2 de 3 com baixa no quadro");
  clicar("Por setor");
  expect(texto()).toContain("Setores informados");
  expect(linhas().some(l => l.startsWith("Sem setor"))).toBe(true);
  clicar("Corte");
  expect(texto(dialogo())).toContain("Pago R$ 12,00");
  expect(texto(dialogo())).not.toContain(ids[1]);
  const pessoa = "Ficha de exemplo · " + ids[0];
  clicar(pessoa, dialogo());
  expect(texto(dialogo())).toContain("Salário contratual atual R$ 86,00");
  expect(linhas(dialogo()).some(l => l.includes("Horas Extras") && l.includes("R$ 2,00"))).toBe(true);
  clicar("Voltar à lista", dialogo());
  expect(texto(dialogo().querySelector("h2")!)).toBe("Corte");
  clicar(pessoa, dialogo());
  clicar("Abrir demonstrativo completo", dialogo());
  expect(abrirFicha).toHaveBeenCalledWith("a");
});

it("abre cada rubrica do custo realizado e mantém o recorte ao voltar da ficha", () => {
  const total = [...div.querySelectorAll("button")].find(b => texto(b).startsWith("Custo realizado"))!;
  act(() => total.click());
  const modal = dialogo();
  const cartoes = [...modal.querySelectorAll<HTMLButtonElement>(".gc-composicao button")];
  expect(cartoes).toHaveLength(9);
  for (const cartao of cartoes) {
    act(() => cartao.click());
    expect(cartao.getAttribute("aria-pressed")).toBe("true");
    expect(texto(modal.querySelector("thead th:last-child")!)).toBe(cartao.querySelector("span")!.textContent);
  }

  clicar("Honorários e adicionaisR$ 2,00", modal);
  expect(linhas(modal)).toHaveLength(1);
  clicar("Ficha de exemplo · " + ids[0], modal);
  clicar("Voltar à lista", dialogo());
  expect(texto(dialogo().querySelector("thead th:last-child")!)).toBe("Honorários e adicionais");
  clicar("Encargos lançados—", dialogo());
  expect(texto(dialogo())).toContain("Sem valores registrados para esta rubrica.");
  clicar("Encargos lançados—", dialogo());
  expect(dialogo().querySelectorAll("thead th")).toHaveLength(9);
});

it("combina filtros, mantém a parcela individual e suspende estimado e rateio por verba", () => {
  clicar("Pessoas");
  selecionar("Área", "Fábrica");
  expect(linhas()).toHaveLength(2);
  selecionar("Setor", "Corte");
  expect(linhas()).toHaveLength(1);
  expect(linhas()[0]).toContain("R$ 30,00");
  clicar("Filtros (2)");
  selecionar("Verba", "Horas Extras");
  expect(texto()).toContain("Apenas Horas Extras");
  expect([...div.querySelectorAll("tbody td")].slice(-6).map(texto)).toEqual(["R$ 2,00", "—", "R$ 2,00", "—", "—", "—"]);
  selecionar("Colaborador", "b");
  expect(texto()).toContain("Sem pessoas para os filtros deste mês");
  clicar("Limpar filtros");
  expect(linhas()).toHaveLength(3);
  selecionar("Colaborador", "b");
  expect(linhas()).toHaveLength(1);
  expect(linhas()[0]).toContain(ids[1]);
});

it("audita o caixa da empresa sem somá-lo à folha filtrada e abre só pendências sem atribuir zero", () => {
  selecionar("Setor", "Corte");
  expect(texto()).toContain("Caixa com divergência");
  expect(texto()).toContain("1 de 1 com baixa no quadro");
  clicar("Conferir");
  expect(texto()).toContain("2 de 3 no quadro com baixa");
  expect(texto()).toContain("Relatório até 31/01/2025 · R$ 75,00");
  expect(texto()).toContain("API até 31/01/2025 · R$ 80,00");
  expect(texto()).toContain("Diferença no mesmo corte R$ 5,00");
  clicar("Ver equipe sem baixa");
  expect(linhas()).toHaveLength(1);
  expect(linhas()[0]).toContain("Sem baixa");
  expect(texto(div.querySelectorAll("tbody td")[2])).toBe("—");
  clicar("Ficha sem baixa · " + ids[2]);
  expect(texto(dialogo())).toContain("Pago —");
  expect(texto(dialogo())).toContain("Sem lançamento identificado");
});

it("oculta valores nos gráficos, no caixa, na ficha e nos atributos, inclusive em outras abas", () => {
  clicar("Ocultar valores");
  expect(texto()).toContain("••••");
  expect(div.innerHTML).not.toContain("R$");
  expect(div.querySelector(".gc-track, .gc-strip i")).toBeNull();
  clicar("Auditoria");
  expect(div.innerHTML).not.toContain("R$");
  expect(texto()).not.toContain("Abrir caixa e folha");
  clicar("Pessoas");
  clicar("Ficha de exemplo · " + ids[1]);
  expect(dialogo().innerHTML).not.toMatch(/R\$|87,00|20,00|Abrir demonstrativo completo/);
  act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
  expect(dialogo()).toBeNull();
  clicar("Mostrar valores");
  expect(texto()).toContain("R$ 20,00");
});

it("atravessa o ano, identifica mês parcial e só calcula variação entre meses conferidos", () => {
  clicar("Evolução");
  clicar("3 meses");
  const barras = () => div.querySelectorAll<HTMLButtonElement>(".gc-plot button");
  expect(barras()).toHaveLength(3);
  expect(barras()[2].getAttribute("aria-label")).toContain("Parcial");
  expect(texto()).toContain("Sem comparação fechada");
  expect(texto()).toContain("Soma conhecida · R$ 122,00 em 3 de 3 meses");
  act(() => barras()[1].click());
  expect(texto(dialogo())).toContain(compLabelLongo(anterior));
  expect(texto(dialogo())).toContain("Pago R$ 50,00");
  act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
  selecionar("Mês", anterior);
  expect(texto()).toContain("Base conferida");
  expect(texto()).toContain("+R$ 10,00 (25%)");
  expect(texto()).toContain(compLabel(anterior) + " em relação a " + compLabel(inicio));
});

it("não abre o demonstrativo em outra competência se faltar o mês do histórico", () => {
  const barras = div.querySelectorAll<HTMLButtonElement>(".gc-plot button");
  act(() => barras[barras.length-4].click());
  clicar("Ficha de exemplo · " + ids[0], dialogo());
  expect(texto(dialogo())).not.toContain("Abrir demonstrativo completo");
  expect(texto(dialogo())).toContain("Competência indisponível");
});

it("ao abrir o quadro o cabeçalho e a lista excluem juntos o acerto fora do quadro", () => {
  const comSaida = { ...fonte, colaboradores: colaboradores.map(c => c.id==="b" ? {...c,dataDesligamento:"2024-11-04"} : c) };
  act(() => root.render(<GestaoCustos fonte={comSaida} comp={atual} competencias={[atual]} escolher={vi.fn()}
    sessao="" hoje={hoje} esperada={hoje} historico={pagamentos} leitura="pronta" falha={false} plano="erp"
    abrirAba={abrirAba} abrirFicha={abrirFicha}/>));
  expect(texto()).toContain("R$ 32,00");
  act(() => div.querySelectorAll<HTMLButtonElement>(".gc-kpis button")[2].click());
  expect(texto(dialogo())).toContain("Pago R$ 12,00");
  expect(texto(dialogo())).not.toContain(ids[1]);
});

it("ocultar valores também oculta o sinal da comparação", () => {
  selecionar("Mês", anterior);
  expect(texto()).toContain("+R$ 10,00");
  clicar("Ocultar valores");
  expect(texto()).not.toContain("+••");
});

it("lista todas as áreas e setores, inclusive os sem baixa, e abre as fichas com foto", () => {
  const foto = "data:image/png;base64,AA==";
  const quadro = Array.from({length: 8}, (_,i) => ({
    ...colaboradores[0], id: "p"+i, idPessoa:String(101+i).padStart(6,"0"), nome:"Equipe "+i,
    areaId: i === 7 ? "" : "Área "+i, setor: i===7 ? "" : "Setor "+i,
    fotoDataUrl: i===7 ? foto : undefined,
  }));
  const pagos = quadro.slice(0,4).map(c => pagamento(atual,c.id,1));
  const fonteTeste = {...fonte,colaboradores:quadro,pagamentos:pagos,todos:pagos};
  act(() => root.render(<GestaoCustos fonte={fonteTeste} comp={atual} competencias={[atual]} escolher={vi.fn()}
    sessao="" hoje={hoje} esperada={hoje} historico={pagos} leitura="pronta" falha={false} plano="erp"
    abrirAba={abrirAba} abrirFicha={abrirFicha}/>));
  const grupos = () => [...div.querySelectorAll<HTMLButtonElement>(".gc-ranking button")];
  expect(grupos()).toHaveLength(8);
  expect(texto()).toContain("8 áreas · 8 no quadro");
  expect(grupos().filter(b=>texto(b).includes("1 sem baixa"))).toHaveLength(4);
  clicar("Setores");
  expect(texto()).toContain("8 setores · 8 no quadro");
  act(() => grupos().find(b=>texto(b).includes("Sem setor"))!.click());
  expect(dialogo().querySelectorAll("tbody .gc-colaborador")).toHaveLength(1);
  expect(dialogo().querySelector("img")?.getAttribute("src")).toBe(foto);
  act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
  clicar("4 sem baixa");
  expect(linhas(dialogo())).toHaveLength(4);
  expect(linhas(dialogo()).every(l=>l.includes("Sem baixa"))).toBe(true);
  expect(dialogo().querySelectorAll("img")).toHaveLength(1);
  clicar("Equipe 7 · "+quadro[7].idPessoa,dialogo());
  expect(dialogo().querySelector("img")?.getAttribute("src")).toBe(foto);
  clicar("Voltar à lista",dialogo());
  expect(linhas(dialogo())).toHaveLength(4);
  act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
  clicar("Áreas");
  selecionar("Área","Área 6");
  expect(texto()).toContain("1 área · 1 no quadro");
  expect(grupos()).toHaveLength(1);
});

it("separa as parcelas do 13º, os honorários e o rateio, mesmo mudando a régua",()=>{
  const extra=[
    {...pagamento(anterior,"a",30,"13º Salário"),pagoEm:atual+"-04"},
    {...pagamento(atual,"a",25,"13º Salário"),pagoEm:atual+"-20"},
    {...pagamento(anterior,"a",40,"Honorários adicionais"),pagoEm:atual+"-05"},
  ];
  const ps=[...pagamentos,...extra];
  act(()=>root.render(<GestaoCustos fonte={{...fonte,pagamentos:ps,todos:ps}} comp={atual} competencias={[anterior,atual]} escolher={vi.fn()}
    sessao="" hoje={hoje} esperada={hoje} historico={ps} leitura="pronta" falha={false} plano="erp"
    abrirAba={abrirAba} abrirFicha={abrirFicha}/>));
  expect(texto()).toContain("Pagamentos de 01/01/2025");
  expect(texto()).toContain("R$ 90,00 ÷ 3 pessoas");
  expect(texto()).toContain("R$ 217,00");
  clicar("Ver por pessoa");
  expect(linhas()[0]).toContain("R$ 55,00");
  expect(linhas()[0]).toContain("R$ 42,00");
  clicar("Ficha de exemplo · "+ids[0]);
  expect(texto(dialogo())).toContain("Custo realizado R$ 137,00");
  expect(texto(dialogo())).toContain("13º salário pago · R$ 55,00");
  expect(texto(dialogo())).toContain("04/01/2025 · R$ 30,00");
  expect(texto(dialogo())).toContain("20/01/2025 · R$ 25,00");
  act(()=>window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"})));
  selecionar("Período","competencia");
  expect(texto()).toContain("Vencimentos de 16/01/2025");
  expect(linhas()[0]).toContain("R$ 25,00");
  expect(linhas()[0]).not.toContain("R$ 55,00");
});

it("mantém o total ao navegar entre as quatro abas e protege os valores do histórico",()=>{
  for(const aba of ["Plano × baixas","Sem ficha","Histórico","Resumo"]){
    clicar(aba);
    expect(texto()).toContain("Caixa de pessoal · R$ 80,00");
    expect(texto()).toContain("Acumulado de 2025");
  }
  clicar("Histórico");
  clicar("Ocultar valores");
  expect(texto(div.querySelector(".gc-total")!)).not.toContain("R$");
});

it("destaca na entrada a composição por conta e permite conferir as baixas por natureza",()=>{
  caixa2026={
    ...atualizado,
    controle:{...atualizado.controle!,contas:{"2.1.4":7500,"2.1.5":0,"2.1.14":0}},
    dados:{...atualizado.dados!,outras:[...atualizado.dados!.outras!,
      {...atualizado.dados!.outras![0],id:"guia",codigo:"2.1.12.1",verba:"fgts",centavos:500,dia:leituraAtual},
      {...atualizado.dados!.outras![0],id:"refeicao",codigo:"2.1.15.1",verba:"pessoal",centavos:1000,dia:leituraAtual}
    ]}
  };
  act(()=>root.render(<GestaoCustos fonte={fonte} comp={atualizado.mes} competencias={[atualizado.mes]} escolher={vi.fn()}
    sessao="teste" hoje={leituraAtual} esperada={leituraAtual} historico={[]} leitura="pronta" falha={false} plano="erp"
    abrirAba={abrirAba} abrirFicha={abrirFicha}/>));
  const painel=div.querySelector(".gc-total")!;
  const indicadores=[...painel.querySelectorAll(".gc-caixa-kpis b")].map(texto);
  expect(indicadores).toEqual(["Caixa de pessoal · R$ 120,00","R$ 105,00","R$ 0,00","R$ 120,00"]);
  expect(painel.querySelectorAll(".gc-barra i")).toHaveLength(3);
  clicar("EncargosR$ 5,00",painel);
  expect(linhas(painel)).toHaveLength(1);
  expect(linhas(painel)[0]).toContain("guia");
  clicar("Sem ficha",painel);
  const select=painel.querySelector<HTMLSelectElement>('select[aria-label="Natureza das baixas"]')!;
  expect(linhas(painel)).toHaveLength(4);
  for(const [tipo,esperadas] of [["Possíveis coletivas",1],["Encargos",1],["Possíveis individuais",2],["",4]] as const){
    act(()=>{select.value=tipo;select.dispatchEvent(new Event("change",{bubbles:true}))});
    expect(linhas(painel)).toHaveLength(esperadas);
  }
  selecionar("Setor","Corte");
  expect(div.querySelector(".gc-total")).toBeNull();
  clicar("Limpar");
  selecionar("Período","competencia");
  expect(div.querySelector(".gc-total")).toBeNull();
});

it("separa o acumulado até o mês selecionado da soma anual e indica lacunas",()=>{
  const dia="2026-03-31";
  const marco:CaixaMes={...atualizado,mes:"2026-03",rodada:dia,
    controle:{ate:dia,salario:1500,adiantamento:0,adicionais:0,pessoal:1500,contas:{"2.1.4":1500,"2.1.5":0,"2.1.14":0}},
    dados:{...atualizado.dados!,em:dia,ate:dia,outras:[{...atualizado.dados!.outras![0],id:"teste-c",dia,centavos:1500}]}};
  const ano=caixaDaEmpresa(2026,dia,dia,[atualizado,marco],[]);
  act(()=>root.render(<TotalEmpresa ano={ano} mes={ano.meses[0]} ocultar={false} erro={false} lendo={false}
    abrir={abrirAba} escolher={vi.fn()} disponiveis={[atualizado.mes,marco.mes]}/>));
  expect(texto(div.querySelector(".gc-caixa-top")!)).toContain("Acumulado de 2026 · 2 de 12 meses com dadosR$ 125,00");
  expect(texto(div.querySelector(".gc-caixa-kpis button:last-child")!)).toContain("Acumulado até JaneiroR$ 110,00");
  clicar("Histórico");
  expect(linhas()[1]).toContain("Indisponível");
});

it("o atalho de busca foca a lista filtrada sem abrir ou alterar ficha", () => {
  clicar("Pessoas");
  selecionar("Setor", "Corte");
  const antes = linhas();
  clicar("Buscar por nome ou ID");
  expect(document.activeElement).toBe(div.querySelector('[aria-label="Buscar pessoa na lista"]'));
  expect(linhas()).toEqual(antes);
  expect(abrirFicha).not.toHaveBeenCalled();
});
