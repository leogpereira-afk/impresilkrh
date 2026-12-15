import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { BarrasDuplas } from "./charts";

vi.mock("./desenhos", () => { throw Error("Falha fictícia ao baixar o módulo"); });

it("permite consultar os valores e abrir detalhes mesmo sem baixar o gráfico", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const abrir = vi.fn();
  try {
    await act(async () => {
      root.render(<BarrasDuplas data={[{nome:"Grupo fictício", a:-2, b:3}]} serieA={{nome:"A", cor:"#000"}} serieB={{nome:"B", cor:"#777"}} onItemClick={abrir}/>);
    });
    await act(async () => { await vi.dynamicImportSettled(); });
    expect(host.textContent).toContain("O gráfico não carregou");
    expect(host.textContent).toContain("Grupo fictício: A -2, B 3");
    host.querySelector("button")!.click();
    expect(abrir).toHaveBeenCalledWith("Grupo fictício");
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
