import { it, expect } from "vitest";
import { contratoDaFicha } from "./contratoFolha";
import { mesDaEquipe, porPessoaNoMes, resumoDaEquipe } from "./provisaoEquipe";

it.each(["ativo", "experiencia", "aviso", "afastado", "inativo", "direcao"])(
  "exige confirmação para %s, mesmo com matrícula e salário", statusId => {
    const ficha = { statusId, salario: 999, matriculaEsocial: "teste" };
    expect(contratoDaFicha(ficha)).toBe("A confirmar");
    expect(contratoDaFicha({ ...ficha, tipoContrato: "CLT" })).toBe("CLT");
  },
);
it("reconhece situações explícitas, sem presumir CLT de vínculos conflitantes", () => {
  expect(contratoDaFicha({ statusId: "freelancer" })).toBe("Freelancer");
  expect(contratoDaFicha({ statusId: "freelancer", tipoContrato: "CLT" })).toBe("A confirmar");
  expect(contratoDaFicha({ tipoContrato: " pj " })).toBe("PJ/MEI");
  expect(contratoDaFicha({}, "Estagiário")).toBe("Estágio");
  expect(contratoDaFicha({ tipoContrato: "Autônomo" })).toBe("Autônomo");
});
it("soma o que foi pago a todos e só calcula a reserva das fichas CLT", () => {
  const mes = "2026-01";
  const linha = { competencia: mes, colaboradorId: "a", tipo: "Salário", valor: 900 };
  const equipe = [linha, { ...linha, colaboradorId: "b", reservaClt: false }, { ...linha, colaboradorId: "c", reservaClt: true }];
  expect(mesDaEquipe(equipe, mes)).toMatchObject({ base: 900, pago: 2700 });
  expect(resumoDaEquipe(equipe, mes).serie[0].provisoes).toBeCloseTo(247);
  expect(porPessoaNoMes(equipe, mes).filter(p => p.provisoes > 0).map(p => p.colaboradorId)).toEqual(["c"]);
});
