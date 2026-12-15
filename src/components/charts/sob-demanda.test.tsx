import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { BarrasVerticais } from "./charts";

const carregado = vi.hoisted(() => vi.fn());
vi.mock("./desenhos", () => {
  carregado();
  return { BarrasVerticais: ({ data, onItemClick }: { data: { nome: string }[]; onItemClick: (nome: string) => void }) =>
    <button onClick={() => onItemClick(data[0].nome)}>Desenho de {data[0].nome}</button> };
});

afterEach(() => vi.unstubAllGlobals());

it("baixa o gráfico só perto da tela e desenha os dados do último filtro", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  let aproximar: () => void = () => { throw Error("Faltou observar a área do gráfico."); };
  const desconectar = vi.fn();
  vi.stubGlobal("IntersectionObserver", class {
    constructor(fn: (entradas: {isIntersecting:boolean}[]) => void) { aproximar = () => fn([{isIntersecting:true}]); }
    observe() {}
    disconnect = desconectar;
  });
  const host = document.createElement("div");
  const root = createRoot(host);
  const abrir = vi.fn();
  try {
    act(() => root.render(<BarrasVerticais data={[]} />));
    expect(host.textContent).toContain("Sem dados");
    act(() => root.render(<BarrasVerticais data={[{nome:"Primeiro", valor:1}]} />));
    act(() => root.render(<BarrasVerticais data={[{nome:"Último", valor:-3}]} onItemClick={abrir} />));
    expect(carregado).not.toHaveBeenCalled();
    expect(host.textContent).toContain("Último");
    await act(async () => { aproximar(); await vi.dynamicImportSettled(); });
    expect(carregado).toHaveBeenCalledOnce();
    expect(desconectar).toHaveBeenCalled();
    expect(host.textContent).toContain("Desenho de Último");
    host.querySelector("button")!.click();
    expect(abrir).toHaveBeenCalledWith("Último");
  } finally { act(() => root.unmount()); }
});
