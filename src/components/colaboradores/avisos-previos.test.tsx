import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import type { Colaborador } from "@/data/types";
import { quemEstaEmAviso, type PessoaEmAviso } from "@/lib/avisoPrevio";
import { AvisosPrevios } from "./avisos-previos";

const id = String(41).padStart(6, "0");
const c = { id: "exemplo", nome: "Pessoa Exemplo", statusId: "aviso", fotoDataUrl: "/foto.png", idPessoa: id } as Colaborador;
function renderizar(avisos: PessoaEmAviso[]) {
  const tela = document.createElement("div");
  tela.innerHTML = renderToStaticMarkup(<StaticRouter location="/colaboradores">
    <AvisosPrevios avisos={avisos} nomeCargo={() => "Cargo de teste"} />
  </StaticRouter>);
  return tela;
}

describe("Cartões de aviso prévio", () => {
  it("mostra foto, ID, cargo, previsão e link sem expor a descrição da movimentação", () => {
    const tela = renderizar(quemEstaEmAviso([c], [{
      id: "evento", tipo: "Aviso prévio", colaboradorId: c.id, data: "2030-12-11",
      descricao: "Nota interna. Término previsto do aviso: 03/01/2031.",
    }], new Date(2030, 11, 31)));
    expect(tela.querySelector("img")?.getAttribute("src")).toBe(c.fotoDataUrl);
    expect(tela.querySelector("a")?.getAttribute("href")).toBe("/colaboradores/exemplo");
    expect(tela.querySelector("time")?.textContent).toBe("Até 03/01/2031");
    for (const texto of ["1 pessoa está em aviso prévio", c.nome, "ID " + id, "Cargo de teste", "Faltam 3 dias"]) {
      expect(tela.textContent).toContain(texto);
    }
    expect(tela.textContent).not.toContain("Nota interna");
  });
  it.each([[1, "Termina amanhã"], [0, "Termina hoje"], [-1, "Prazo vencido"]] as const)("mostra prazo relativo de %i dia(s)", (dias, texto) => {
    expect(renderizar([{ c, fim: "2030-12-31", dias }]).textContent).toContain(texto);
  });
  it("mostra iniciais e a pendência sem inventar data e oculta a seção vazia", () => {
    const tela = renderizar([{ c: { ...c, fotoDataUrl: undefined }, fim: null, dias: null }]);
    expect(tela.textContent).toContain("Data a confirmar");
    expect(tela.textContent).toContain("PE");
    expect(tela.querySelector("time")).toBeNull();
    expect(renderizar([]).innerHTML).toBe("");
  });
});
