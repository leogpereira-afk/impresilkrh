// Pessoas, valores e prazos fictícios.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ResumoAutomatico } from "./ResumoAutomatico";
import { coberturaFolha } from "@/lib/folhaDiariaCobertura";
import type { Colaborador } from "@/data/types";

const props = {
  mes: "2026-02", pago: 0, inicial: false, falha: false, parcial: true, antesDaJanela: false,
  esperada: "2026-03-22",
  rodada: { competencia: "2026-02", estado: "concluida" as const, rodada: "2026-03-22",
    concluidaEm: "2026-03-22T08:23:00Z", resumo: { revisar: 4 } },
  cobertura: coberturaFolha("2026-02", [], []),
};
it("mostra o valor parcial e a cobertura sem pedir conferência ou somar títulos pendentes", () => {
  const cobertura = { ...props.cobertura, quadro: 3, cobertas: 2, pagos: 5, semBaixa: [{} as Colaborador] };
  const html = renderToStaticMarkup(<ResumoAutomatico {...props} cobertura={cobertura} pago={15.5} />);
  for (const texto of ["Total parcial", "15,50", "2 de 3", "1 sem pagamento identificado", "05:23"]) {
    expect(html).toContain(texto);
  }
  expect(html).not.toMatch(/<button|conferir|corrigir/i);
});
it("não transforma ausência de baixa em zero nem cache em leitura atual", () => {
  const html = renderToStaticMarkup(<ResumoAutomatico {...props} falha />);
  expect(html).toContain("Sem baixa confirmada");
  expect(html).toContain("Última leitura em");
  expect(html).not.toMatch(/0,00|Leitura do Mubi/);
});
