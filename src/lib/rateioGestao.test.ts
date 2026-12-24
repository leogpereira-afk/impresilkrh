import { describe, expect, it } from "vitest";
import { CLASSIFICACAO_CONTAS } from "@/data/classificacaoContas";
import type { ContaPlano } from "@/data/types";
import { chaveContaSocio, classeMap } from "./custos";
import { rateioGestao } from "./rateioGestao";

const mes = "2026-12";
const classes = () => classeMap(CLASSIFICACAO_CONTAS);
const conta = (codigo: string, nome: string, valor: number, custom: Partial<ContaPlano> = {}): ContaPlano =>
  ({ id: codigo, competencia: mes, codigo, nome, valor, folha: true, ...custom });

describe("despesas coletivas no painel do RH", () => {
  it("preserva a alimentação do plano antigo e não reparte honorários sob o mesmo código", () => {
    const m = classes().set("2.1.14.6", "rateio").set("2.1.14.8", "rateio");
    const antigo = conta("2.1.14", "Alimentação", 80);
    expect(rateioGestao([antigo], m, mes)).toEqual([{ codigo: antigo.codigo, nome: antigo.nome, valor: 80 }]);
    const filhos = [conta("2.1.14.6", "Bônus", 30), conta("2.1.14.8", "A definir", 25)];
    for (const nome of ["Adicionais e serviços da equipe", "Honorários adicionais", "Penduricalhos"]) {
      expect(rateioGestao([conta("2.1.14", nome, 80, { folha: false }), ...filhos], m, mes)).toEqual([]);
      expect(rateioGestao([conta("2.1.14", nome, 80, { origem: "erp" })], m, mes)).toEqual([]);
    }
  });

  it("só reconhece as equivalências específicas de alimentação da equipe", () => {
    const plano = [
      conta("2.1.15.1", "Padaria e lanches da equipe", 30),
      conta("2.1.15.2", "REFEICOES  EXTERNAS DA EQUIPE", 40),
      conta("2.1.15.3", "Outras refeições", 80),
      conta("2.10.1.2", "Padaria e lanches da equipe", 90),
      conta("2.1.15.7", "Alimentação", 300),
    ];
    expect(rateioGestao(plano, classes(), mes)).toEqual([
      { codigo: "2.1.15.2", nome: plano[1].nome, valor: 40 },
      { codigo: "2.1.15.1", nome: plano[0].nome, valor: 30 },
    ]);
    for (const classe of ["individual", "encargo", "confidencial", "ignorar"] as const) {
      expect(rateioGestao(plano, classes().set("2.1.14", classe), mes)).toEqual([]);
      expect(rateioGestao([plano[0]], classes().set(plano[0].codigo, classe), mes)).toEqual([]);
      expect(rateioGestao([{ ...plano[0], equivaleA: "2.1.8" }], classes().set("2.1.8", classe), mes)).toEqual([]);
    }
  });

  it("preserva as classes manuais e exclui verbas e encargos com código reaproveitado", () => {
    const m = classes().set("2.9.1", "rateio").set("2.1.17", "ignorar");
    const plano = [
      conta("2.1.15", "FGTS regular", 99), conta("2.1.21", "Bônus", 10),
      conta("2.1.17", "Treinamentos", 150), conta("2.9.1", "Material de limpeza", 12),
      conta("2.1.27", "Contribuição sindical", 22, { equivaleA: "2.2.2" }),
    ];
    expect(rateioGestao(plano, m, mes).map(p => p.valor)).toEqual([22, 12]);
  });

  it("retira os vínculos de sócios e os códigos confidenciais antes de exibir nomes e valores", () => {
    const nome = "Refeições externas da equipe";
    const m = classes().set("2.14.1.7", "rateio").set("2.1.25", "confidencial");
    const plano = [
      conta("2.14.1.7", nome, 50), conta("2.1.17", nome, 40, { equivaleA: "2.14.2" }),
      conta("2.1.15", "Evento", 100), conta("2.1.15.2", nome, 40),
      conta("2.1.21", "Outros", 12, { equivaleA: "2.1.25" }),
    ];
    const socios = { [chaveContaSocio("2.1.15", "Evento")]: "s1", [chaveContaSocio("2.1.14", nome)]: "s2" };
    expect(rateioGestao(plano, m, mes, socios)).toEqual([]);
  });

  it("deduplica por mês e código, privilegia a planilha e reparte só o resíduo do pai", () => {
    const pai = conta("2.1.15", "Confraternização", 100, { folha: false });
    const filha = conta("2.1.15.4", "Aniversário do mês", 64.67, { origem: "planilha" });
    const restrita = conta("2.1.15.5", "Evento", 10);
    const plano = [pai, filha, filha, restrita, { ...filha, origem: "erp" as const },
      conta("2.1.17", "Treinamentos", 200, { origem: "erp" }),
      conta("2.2.2", "Contribuição sindical", 50, { competencia: "2026-11" })];
    expect(rateioGestao(plano, classes(), mes, { "2.1.15.5": "s1" }).map(p => p.valor)).toEqual([64.67, 25.33]);
  });

  it("no ERP o pai contém seus títulos próprios, independentes dos lançamentos das filhas", () => {
    const pai = conta("2.1.15", "Confraternização", 100, { origem: "erp" });
    const filha = conta("2.1.15.4", "Aniversário do mês", 40, { origem: "erp" });
    expect(rateioGestao([pai, filha, filha], classes(), mes).map(p => p.valor)).toEqual([100, 40]);
  });
});
