import { describe, expect, it } from "vitest";
import { sinaisDaCompetencia, type EntradaSinais } from "./custosResumo";
import { motivosDaConsulta, situacaoDiaria, type MesDiario } from "./folhaDiaria";
import { coberturaFolha } from "./folhaDiariaCobertura";
import type { Colaborador } from "@/data/types";

const comp = "2026-03";
const rodada: MesDiario = {
  competencia: comp, rodada: "2026-04-01", estado: "concluida", concluidaEm: "2026-04-01T10:30:00Z",
  resumo: { revisar: 7, abertos: 3, iguais: 4, gravados: 1, motivos: { valor: 2, semVinculo: 5 } },
};
const base: EntradaSinais = {
  comp, origemPlano: "erp", contasNoPlano: 4, gravados: 5, manuais: 0, rodada,
  cobertura: coberturaFolha(comp, [{ id: "teste", dataAdmissao: "2025-12-01", statusId: "ativo" } as Colaborador], [], rodada),
  conferencia: { estado: "completa", semSalario: [] }, ultimaBusca: null, ultimaConciliacao: null,
};
describe("Conferência por competência", () => {
  it("separa a consulta mensal, o ano, os registros do RH, as pessoas e o plano do ERP", () => {
    const [folha, plano, pendencias, consulta] = sinaisDaCompetencia(base);
    expect(folha.tom).toBe("atencao");
    expect(plano.detalhe).toContain("Mubisys");
    expect(pendencias.valor).toBe("7 títulos para conferir");
    expect(pendencias.detalhe).toContain("3 em aberto");
    expect(pendencias.detalhe).toContain("1 pessoa sem baixa");
    expect(consulta.valor).toContain("07:30");
    expect(consulta.detalhe).toContain("4 já registrados");
    expect(motivosDaConsulta(rodada)).toEqual(["5 sem vínculo seguro", "2 valor a conferir"]);
    const conjunto = situacaoDiaria([rodada, { ...rodada, competencia: "2026-02" }]);
    expect(conjunto).toMatchObject({ revisar: 14, abertos: 6, concluidas: 2 });
  });
  it("não reaproveita números de outra competência ou de uma execução interrompida", () => {
    for (const outra of [undefined, { ...rodada, competencia: "2026-02" }, { ...rodada, estado: "falha" as const }]) {
      const cobertura = coberturaFolha(comp, [], [], outra);
      expect(cobertura.revisar).toBe(0);
      const sinais = sinaisDaCompetencia({ ...base, rodada: outra, cobertura });
      expect(sinais[2].valor).toBe("A confirmar");
      expect(sinais[2].tom).not.toBe("ok");
      expect(sinais[3].detalhe).not.toContain("4 já registrados");
    }
  });
});
