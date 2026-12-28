/* A BARRA LATERAL NÃO PODE SER REFEITA A CADA DESENHO.
 *
 * `NavConteudo` e `Rodape` eram declarados DENTRO do AppShell. Componente
 * escrito dentro de outro nasce com identidade nova a cada desenho, e o React
 * decide o que reaproveitar comparando o TIPO do elemento: tipo diferente = joga
 * fora e monta de novo. O <nav> é justamente o container que ROLA, com 24 itens
 * em 6 grupos no perfil do RH.
 *
 * O que a pessoa via: rolava a barra até "Custos de Colaboradores" lá embaixo,
 * clicava, e o menu pulava de volta ao topo — com outro item embaixo do cursor.
 * Recolher um grupo, que existe para encurtar o menu, fazia o mesmo. E quem anda
 * pelo teclado perdia o foco a cada clique, com o Tab recomeçando do topo da
 * página.
 *
 * O teste mede o que importa e é objetivo: o <nav> continua sendo o MESMO nó do
 * DOM depois de um redesenho. Marca-se o nó, força-se o redesenho e confere-se
 * se a marca sobreviveu — se o React o tivesse remontado, a marca teria ido
 * embora junto com o nó antigo.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { AppShell } from "./app-shell";
import { ToastProvider } from "@/components/ui/toast";
import { entrar, sair } from "@/lib/session";
import { gravarArmazem } from "@/lib/armazemLocal";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Marca gravada no nó do DOM: some junto com ele se houver remontagem. */
type NoMarcado = HTMLElement & { __marca?: string };

describe("AppShell — a barra lateral sobrevive ao redesenho", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    // Usa o mesmo evento da entrada real: a sessão e os caches por usuário
    // já foram importados antes deste teste montar a tela.
    entrar("ADMIN_RH", "1");
    container = document.createElement("div");
    document.body.appendChild(container);
    act(() => {
      root = createRoot(container);
      root.render(
        <MemoryRouter initialEntries={["/painel"]}>
          <ToastProvider>
            <AppShell />
          </ToastProvider>
        </MemoryRouter>,
      );
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    act(() => root.unmount());
    container.remove();
    sair();
    window.localStorage.clear();
  });

  it("só oferece atalhos que estão no menu do perfil atual", () => {
    const caminhos = (seletor: string) => [...container.querySelectorAll(seletor)].map(a => a.getAttribute("href"));
    const atalhos = () => caminhos(".imp-atalhos a");
    expect(atalhos()).toEqual(["/painel", "/colaboradores", "/calendario", "/ponto"]);
    act(() => entrar("COLABORADOR", "2"));
    expect(atalhos()).toContain("/meu-perfil");
    expect(atalhos()).not.toContain("/colaboradores");
    for (const url of atalhos()) expect(caminhos("#menu-rh a")).toContain(url);
  });

  it("Mais abre o menu, Escape devolve o foco e o conteúdo volta a responder", () => {
    const mais = container.querySelector<HTMLButtonElement>(".imp-atalhos button")!;
    const corpo = container.querySelector<HTMLElement>("#rh-corpo")!;
    mais.focus();
    act(() => mais.click());
    expect(mais.getAttribute("aria-expanded")).toBe("true");
    expect(corpo.inert).toBe(true);
    expect(document.activeElement).toBe(container.querySelector('[aria-label="Fechar menu"]'));
    act(() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(mais.getAttribute("aria-expanded")).toBe("false");
    expect(corpo.inert).toBe(false);
    expect(document.activeElement).toBe(mais);
  });

  it("monta e mostra o menu", () => {
    // Se o AppShell tivesse quebrado no refactor, o app inteiro seria uma tela
    // branca — este caso é o alarme para isso.
    const nav = container.querySelector("nav");
    expect(nav).toBeTruthy();
    expect(nav!.querySelectorAll("a").length).toBeGreaterThan(10);
  });

  it("permite pular a navegação e focar o conteúdo", () => {
    const atalho = container.querySelector<HTMLAnchorElement>('a[href="#conteudo-rh"]')!;
    act(() => atalho.click());
    expect(document.activeElement).toBe(container.querySelector("main"));
  });

  it("guarda a redução de movimentos sem mudar os destinos permitidos", () => {
    const destinos = [...container.querySelectorAll("nav a")].map(a => a.getAttribute("href"));
    act(() => container.querySelector<HTMLButtonElement>('[aria-label="Mais opções"]')!.click());
    const controle = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(b => b.textContent === "Movimentos: suaves")!;
    expect(controle.getAttribute("aria-pressed")).toBe("true");
    act(() => controle.click());
    expect(document.documentElement.dataset.movimentoRh).toBe("reduzido");
    expect(localStorage.getItem("rh:visual:movimentos")).toBe("false");
    expect([...container.querySelectorAll("nav a")].map(a => a.getAttribute("href"))).toEqual(destinos);
  });

  it("mantém aviso visível quando uma gravação local é recusada", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Quota fictícia"); });
    act(() => { gravarArmazem("impresilk.rh.v1:col:tarefas:conta:ficticia:ADMIN_RH", "[]"); });
    const aviso = container.querySelector('[data-persistencia-local][role="alert"]');
    expect(aviso).toBeTruthy();
    expect(aviso?.textContent).toMatch(/gravação.*aparelho/i);
  });

  it("o <nav> continua sendo o mesmo nó depois de recolher um grupo", () => {
    const nav = container.querySelector("nav") as NoMarcado;
    nav.__marca = "antes";
    // Recolher um grupo é o gesto que mais doía: existe para encurtar o menu
    // longo, e era justamente ele que jogava a rolagem de volta ao topo.
    const grupo = Array.from(container.querySelectorAll("button")).find(
      (b) => b.getAttribute("aria-expanded") !== null,
    );
    expect(grupo).toBeTruthy();
    act(() => grupo!.click());

    const depois = container.querySelector("nav") as NoMarcado;
    expect(depois.__marca).toBe("antes");
  });

  it("o foco não cai fora do menu ao recolher um grupo", () => {
    const grupo = Array.from(container.querySelectorAll("button")).find(
      (b) => b.getAttribute("aria-expanded") !== null,
    )!;
    act(() => grupo.focus());
    act(() => grupo.click());
    // O botão apertado continua existindo e com o foco: sem isso, o Tab
    // recomeçaria do topo da página a cada clique no menu.
    expect(document.activeElement).toBe(grupo);
  });
});
