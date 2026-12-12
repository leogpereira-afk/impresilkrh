// @vitest-environment node
// Exemplos inteiramente fictícios.
import { describe, expect, it } from "vitest";
import { avaliarTitulo, fichasPorTitulo, importacoesDoMes, validarPagina, referenciaIndividual, type TituloDiario } from "../../supabase/functions/_shared/folhaDiaria";
import { tipoDoPlanoErp } from "./tipoDoPlano";
import { tipoDoPlanoErp as tipoDoServidor } from "../../supabase/functions/_shared/folhaTipos";

const pessoas = [
  { id: "uma", nome: "Pessoa Alfa", ids: ["7".repeat(6)], cpf: "12345" + "678901", impedida: false },
  { id: "outra", nome: "Pessoa Beta", ids: ["8".repeat(6)], cpf: "", impedida: false },
];
const titulo = {
  idMubi: "teste", nome: "Pessoa Alfa", cpfCnpj: pessoas[0].cpf, descricao: "Salário",
  planoContas: "2.1.1-Salário", contaFolha: true, tipo: "Salário", valorTitulo: 24.95, valorBaixado: 24.95,
  dataVencimento: "2026-10-15", dataPagamento: "2026-10-01", status: "PAGO",
};
const janela = { competencia: "2026-09", inicio: "2026-09-16", fim: "2026-10-15", hoje: "2026-10-10" };
const ler = (mudancas: Partial<TituloDiario>, cfg = {}) => avaliarTitulo({ ...titulo, ...mudancas }, pessoas, cfg, janela);
describe("lançamento diário da folha", () => {
  it("separa competência de vencimento e data da baixa", () => {
    expect(ler({})).toMatchObject({ motivo: "seguro", pagamento: {
      id: "mubi-teste", colaboradorId: "uma", competencia: "2026-09", pagoEm: "2026-10-01", dataPagamento: "2026-10-15",
    } });
    expect(ler({ cpfCnpj: null, descricao: "ID " + pessoas[0].ids[0] }).motivo).toBe("seguro");
    expect(ler({ cpfCnpj: null }, { vinculosMubiTitulo: { teste: "uma" } }).motivo).toBe("seguro");
    expect(ler({}, { titulosForaRh: ["teste"] }).motivo).toBe("excluido");
    expect(ler({ status: "PENDENTE", valorBaixado: 0, dataPagamento: null }).motivo).toBe("aberto");
  });
  it("não associa por nome, documento conflitante, nome genérico ou conta sigilosa", () => {
    expect(ler({ cpfCnpj: null }).motivo).toBe("revisar");
    expect(ler({ nome: "Colaboradores", cpfCnpj: null }, { vinculosMubi: { COLABORADORES: "uma" } }).motivo).toBe("revisar");
    expect(ler({}, { vinculosMubiTitulo: { teste: "outra" } }).motivo).toBe("revisar");
    expect(ler({ descricao: "ID " + pessoas[1].ids[0] }).motivo).toBe("revisar");
    expect(avaliarTitulo(titulo, [...pessoas, pessoas[0]], {}, janela).motivo).toBe("revisar");
    expect(avaliarTitulo(titulo, [{ ...pessoas[0], impedida: true }], {}, janela).motivo).toBe("revisar");
  });
  it("retém estorno, dúvida, parcial, falta de baixa e datas inválidas", () => {
    for (const status of ["", "PARCIAL", "NÃO PAGO", "CANCELADO", "ESTORNADO", "PAGO PARCIAL"]) expect(ler({ status }).motivo).toBe("revisar");
    for (const caso of [{ dataPagamento: null }, { dataPagamento: "2026-10-11" }, { dataVencimento: "2026-10-16" },
      { dataVencimento: "2026-09-31" }, { valorBaixado: 0 }, { valorBaixado: 14 }, { idMubi: "" },
      { tipo: "Outros" }, { contaFolha: false }]) expect(ler(caso).motivo).toBe("revisar");
  });
  it("identifica só a chave original de uma importação do semestre, sem autorizar por ela", () => {
    const mes = "2026-03";
    const l = { id: "pg_mig_2", idMubi: "41", colaboradorId: "uma", competencia: mes };
    expect(importacoesDoMes([l], mes).get("41")).toEqual({ id: l.id, ficha: "uma" });
    expect(importacoesDoMes([{...l,id:"pg_up_teste_2"}], mes).size).toBe(1);
    expect(importacoesDoMes([l,l], mes).size).toBe(0);
    expect(importacoesDoMes([{...l,competencia:"2026-07"}],"2026-07").size).toBe(0);
    for (const incerto of [{id:"pg_man_1"}, {id:"outra"}, {manual:true}, {tipoTravado:true}, {_apagado:true}, {competencia:"2025-12"}])
      expect(importacoesDoMes([{...l,...incerto}], mes).size).toBe(0);
    expect(ler({ cpfCnpj:null, fichaDoTitulo:fichasPorTitulo([l],mes).get("41") })).toMatchObject({ motivo:"revisar" });
    expect(ler({ cpfCnpj:null, fichaPorCodigo:"outra", fichaDoTitulo:l.colaboradorId })).toMatchObject({ motivo:"revisar" });
  });

  it("conserva a ligação do próprio título sem usar nomes ou outras competências", () => {
    const legado = { id: "mubi-teste", idMubi: "teste", colaboradorId: "uma", competencia: "2026-08" };
    const mapear = (itens: Record<string, unknown>[]) => fichasPorTitulo(itens, "2026-08").get("teste");
    expect(mapear([legado])).toBe("uma");
    expect(mapear([{ ...legado, competencia: "2026-07" }])).toBeUndefined();
    for (const bloqueio of [{ manual: true }, { tipoTravado: true }, { _apagado: true }, { id: "outra" }])
      expect(mapear([{ ...legado, ...bloqueio }])).toBe("");
    expect(mapear([legado, legado])).toBe("");
    expect(ler({ cpfCnpj: null, fichaDoTitulo: "uma" })).toMatchObject({ motivo: "seguro", pagamento: { casadoPor: "existente" } });
    expect(ler({ fichaDoTitulo: "outra" })).toMatchObject({ motivo: "revisar", detalhe: "conflito" });
    expect(ler({ cpfCnpj: null, nome: pessoas[1].ids[0], origemIndividual: true })).toMatchObject({ motivo: "seguro", pagamento: { colaboradorId: "outra" } });
    expect(ler({ cpfCnpj: null, nome: pessoas[1].ids[0] }).motivo).toBe("revisar");
    expect(ler({ cpfCnpj: null })).toMatchObject({ detalhe: "semVinculo" });
    expect(ler({ cpfCnpj: null, nome: "Colaboradores" })).toMatchObject({ detalhe: "generico" });
    expect(ler({ conflitoDocumento: true })).toMatchObject({ detalhe: "conflito" });
    expect(ler({ valorBaixado: 1 })).toMatchObject({ detalhe: "valor" });
    expect(ler({ contaFolha: false })).toMatchObject({ detalhe: "conta" });
  });
  it("usa um código numérico validado, bloqueia troca de rótulo, documentos divergentes e origens coletivas", async () => {
    const origem = { origem_tipo: "Colaborador", origem_id: 33 };
    const ref = await referenciaIndividual(origem, "Ficha Modelo", {});
    expect(ref?.codigo).toHaveLength(64);
    expect(ref?.ficha).toBeUndefined();
    const mapa = { [ref!.codigo]: { ficha: "uma", rotulo: ref!.rotulo } };
    expect(await referenciaIndividual(origem, "Ficha Modelo", mapa)).toMatchObject({ ficha: "uma", mudou: false });
    expect(await referenciaIndividual(origem, "Outra Ficha", mapa)).toMatchObject({ mudou: true });
    expect(await referenciaIndividual({ ...origem, origem_codigo: 34 }, "Ficha Modelo", mapa)).toBeUndefined();
    expect(await referenciaIndividual({ ...origem, origem_tipo: "Fornecedor" }, "Ficha Modelo", mapa)).toBeUndefined();
    expect(await referenciaIndividual(origem, "Sem Credor", mapa)).toBeUndefined();
    expect(await referenciaIndividual(origem, "Colaboradores", mapa)).toBeUndefined();
    expect(ler({ fichaPorCodigo: "uma", cpfCnpj: null })).toMatchObject({ motivo: "seguro", pagamento: { colaboradorId: "uma" } });
    expect(ler({ fichaPorCodigo: "outra" })).toMatchObject({ motivo: "revisar", detalhe: "conflito" });
    expect(ler({ fichaPorCodigo: "uma", rotuloDivergente: true }).motivo).toBe("revisar");
  });
  it("protege a paginação e a classificação da tela", () => {
    expect(() => validarPagina([], 1, 1, 2, true)).toThrow();
    expect(() => validarPagina([{}], 2, 1, 2, false)).toThrow();
    expect(() => validarPagina([{}], 40, 40, 41, true)).toThrow();
    expect(() => validarPagina([], 3, null, 3, false)).not.toThrow();
    for (const nome of ["2.1.11.3-Diária", "2.1.1-Salário", "2.1.11.1-Comissão", "2.1.2", "2.1.20-Plano de saúde"])
      expect(tipoDoServidor(nome)).toBe(tipoDoPlanoErp(nome));
  });
});
