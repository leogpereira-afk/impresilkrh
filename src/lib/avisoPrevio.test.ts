import { describe, expect, it } from "vitest";
import type { Colaborador, Movimentacao } from "@/data/types";
import { quemEstaEmAviso } from "./avisoPrevio";

const hoje = new Date(2030, 11, 30, 22);
const pessoa = (id: string, dados: Partial<Colaborador> = {}) =>
  ({ id, nome: id, statusId: "aviso", ...dados }) as Colaborador;
const aviso = (colaboradorId: string, fim: string, data = "2030-12-18"): Movimentacao => ({
  id: colaboradorId + data, colaboradorId, data, tipo: "Aviso prévio",
  descricao: "Aviso datado de 18/12/2030. Término previsto do aviso: " + fim + ".",
});

describe("Avisos prévios do quadro", () => {
  it("usa a previsão explícita sem exigir desligamento e ordena por prazo, inclusive na virada do ano", () => {
    const fichas = [pessoa("B"), pessoa("A"), pessoa("C")];
    const lista = quemEstaEmAviso(fichas, [aviso("B", "02/01/2031"), aviso("A", "31/12/2030")], hoje);
    expect(lista.map(({ c, fim, dias }) => [c.id, fim, dias])).toEqual([
      ["A", "2030-12-31", 1], ["B", "2031-01-02", 3], ["C", null, null],
    ]);
    expect(fichas[0].dataDesligamento).toBeUndefined();
  });
  it("respeita escopo, status e desligamento passado", () => {
    expect(quemEstaEmAviso([pessoa("A", { statusId: "ativo" }), pessoa("B", { dataDesligamento: "2030-12-29" })],
      [aviso("A", "01/01/2031"), aviso("fora", "02/01/2031")], hoje)).toEqual([]);
  });
  it("não reaproveita uma movimentação de outro tipo ou anterior à readmissão", () => {
    expect(quemEstaEmAviso([pessoa("A", { dataAdmissao: "2030-12-20" })], [
      aviso("A", "02/01/2031"), { ...aviso("A", "03/01/2031", "2030-12-22"), tipo: "Promoção" },
    ], hoje)[0].fim).toBeNull();
  });
  it("usa o último aviso, sem escolher entre datas conflitantes", () => {
    const recente = aviso("A", "05/01/2031", "2030-12-20");
    const anterior = aviso("A", "02/01/2031");
    expect(quemEstaEmAviso([pessoa("A")], [recente, anterior], hoje)[0].dias).toBe(6);
    expect(quemEstaEmAviso([pessoa("A")], [recente, aviso("A", "06/01/2031", recente.data)], hoje)[0].fim).toBeNull();
  });
  it.each(["", "31/02/2031", "01/12/2030", "03/01/2031. Fim do aviso: 04/01/2031"])("não inventa término para %s", (fim) => {
    expect(quemEstaEmAviso([pessoa("A")], [aviso("A", fim, "2030-12-19"), aviso("A", "01/01/2031")], hoje)[0].fim).toBeNull();
  });
  it("mantém em conferência o prazo vencido enquanto a ficha continua em aviso", () => {
    expect(quemEstaEmAviso([pessoa("A")], [aviso("A", "29/12/2030")], hoje)[0].dias).toBe(-1);
  });
  it("mantém saídas já datadas e sinaliza conflito com a previsão", () => {
    const c = pessoa("A", { dataDesligamento: "2030-12-30" });
    expect(quemEstaEmAviso([c], [], hoje)[0].dias).toBe(0);
    expect(quemEstaEmAviso([c], [aviso("A", "02/01/2031")], hoje)[0].fim).toBeNull();
  });
});
