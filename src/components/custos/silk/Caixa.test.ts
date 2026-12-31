import { expect, it, vi } from "vitest";
import { caixaDaEmpresa } from "@/lib/caixaEmpresa";
import type { CaixaMes } from "@/lib/adicionaisAno";
import type { Pagamento } from "@/data/types";
import { comVerbasDasFichas } from "../adicionaisCaixa";
import { contasCaixa } from "./Caixa";
import type { Tabela } from "./Pecas";

const mes = "2027-02", corte = "2027-02-20", hoje = "2027-02-28";
const linha = { codigo: "2.1.14.4", id: "a", dia: corte, vencimento: corte, dre: true, verba: "extra" as const, centavos: 1055 };
const ficha: Pagamento = { id: "b", idMubi: "b", colaboradorId: "ficticio", dataPagamento: corte, pagoEm: corte,
  competencia: mes, statusErp: "PAGO", tipo: "Diária", valor: 5.01 };
function leitura(valor = 1556, atual = true, fichas = [ficha]) {
  const dados: CaixaMes = {
    mes, rodada: atual ? hoje : corte, estado: "concluida", caixa: true,
    controle: { ate: corte, pessoal: valor + 1200, salario: 1200, adiantamento: 0, adicionais: valor,
      contas: { "2.1.14": valor, "2.1.4": 1200, "2.1.5": 0 } },
    dados: { em: hoje, ate: hoje, empresas: { propria: 4, outra: 0, ausente: 0, numero: 0, conflito: 0 },
      linhas: [linha,
        { ...linha, id: "b", codigo: "2.1.14.1", verba: "outra", centavos: 501 },
        { ...linha, id: "c", codigo: "2.1.14.6", dia: hoje, verba: "bonus", centavos: 200 },
      ],
      outras: [{ ...linha, codigo: "2.1.4", id: "d", verba: "salario", centavos: 1200 }],
    },
  };
  const m = caixaDaEmpresa(2027, hoje, hoje, [dados], fichas).meses.filter(m => m.mes === mes);
  return comVerbasDasFichas(m, fichas);
}
it("exibe a composição no relatório sem contar pai e filhos na mesma coluna", () => {
  const abrir = vi.fn<(t: Tabela) => void>();
  const t = contasCaixa(leitura(), "", abrir);
  expect(t.linhas.reduce((s, l) => s + Math.round(Number(l[4]) * 100), 0)).toBe(2956);
  expect(t.linhas.reduce((s, l) => s + Math.round(Number(l[5]) * 100), 0)).toBe(1756);
  expect(t.linhas.flat()).toContain("2.1.14.1 · Diária (RH)");
  const i = t.linhas.findIndex(l => l[1] === "2.1.14.4 · Horas extras");
  expect(t.linhas[i].slice(4)).toEqual([null, 10.55]);
  t.selecionar!(i);
  expect(abrir.mock.calls[0][0].linhas.map(l => l[0])).toEqual(["a"]);
});
it("mantém o corte do plano se a API estiver antiga e explicita a diferença em centavos", () => {
  const t = contasCaixa(leitura(1557, false), "Adicionais");
  expect(t.linhas[0][4]).toBe(15.57);
  expect(t.linhas[0][2]).toContain("0,01");
  expect(t.linhas.flat().join(" ")).not.toMatch(/Bônus|Salários/);
});
it("não infere o tipo pelo código de uma subconta sem vínculo seguro", () => {
  for (const ps of [[], [ficha, ficha], [{ ...ficha, valor: 5 }], [{ ...ficha, dataPagamento: hoje }]]) {
    const t = contasCaixa(leitura(1556, true, ps));
    expect(t.linhas.flat()).toContain("2.1.14.1 · Subconta a classificar");
    expect(t.linhas.flat()).not.toContain("2.1.14.1 · Diária (RH)");
  }
});
it("conserva o valor sem detalhamento se só o plano está disponível", () => {
  const t = contasCaixa(leitura().map(m => ({ ...m, baixas: [], posterior: null })), "Adicionais");
  expect(t.linhas).toHaveLength(1);
  expect(t.linhas[0][2]).toContain("Sem baixas");
  expect(t.linhas[0].slice(4)).toEqual([15.56, null]);
});
