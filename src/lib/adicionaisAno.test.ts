import { apurarAdicionais, detalharParaConsulta, filtrarAdicionais, type CaixaMes } from "./adicionaisAno";
import type { Pagamento } from "@/data/types";
// Todas as contas, parcelas e identificadores dos exemplos são fictícios.
import { describe, expect, it } from "vitest";
import { baixasDoTitulo, grupoAdicional, periodoAdicionais } from "../../supabase/functions/_shared/adicionais";
import { tipoDoPlanoErp } from "./tipoDoPlano";
import { tipoDoPlanoErp as noServidor } from "../../supabase/functions/_shared/folhaTipos";

describe("caixa dos adicionais", () => {
  it("distingue conta antiga, conta direta e subconta renumerada", () => {
    for (const nome of ["2.1.14-Honorários adicionais", "2.1.11-Penduricalhos"]) {
      expect(noServidor(nome)).toBe("Honorários adicionais");
      expect(tipoDoPlanoErp(nome)).toBe(noServidor(nome));
    }
    expect(grupoAdicional("2.1.14-Alimentação")).toBeNull();
    expect(grupoAdicional("2.1.11-Uniforme")).toBeNull();
    expect(grupoAdicional("2.1.11.1-Diária")).toBe("diaria");
    expect(grupoAdicional("2.1.11.1-Comissão interna")).toBe("comissao");
    expect(grupoAdicional("2.1.14.5-Comissão interna")).toBe("comissao");
    expect(grupoAdicional("2.1.14.8-A definir")).toBe("outra");
    expect(noServidor("2.1.14.8-A definir")).toBe("Outros");
    expect(grupoAdicional("2.1.140.1-Hora extra")).toBeNull();
    expect(grupoAdicional("2.14.1-Hora extra")).toBeNull();
    expect(grupoAdicional("2.2.7.1-Material de limpeza")).toBeNull();
  });
  it("compara caixa em mês civil, limita o mês em curso e não acessa meses anteriores", () => {
    expect(periodoAdicionais("2028-02", "2028-03-01")).toEqual({ inicio: "2028-02-01", fim: "2028-02-29" });
    expect(periodoAdicionais("2026-12", "2026-12-10").fim).toBe("2026-12-10");
    expect(() => periodoAdicionais("2025-12", "2026-01-01")).toThrow();
    expect(() => periodoAdicionais("2027-01", "2026-12-10")).toThrow();
  });
  it("respeita as baixas parciais, inclusive fora da DRE, sem copiar a origem ou o texto", () => {
    const titulo = {
      id: 7,
      plano_contas: "2.1.14.6-Bônus",
      origem: "Pessoal",
      descricao: "privada",
      compoe_dre: "Não",
      pagamentos: [
        { data_pagamento: "2026-01-10", valor: "1,11" },
        { data_credito: "2026-01-10", valor: "2.02" },
        { data_pagamento: "2026-02-07", valor: 4 },
      ],
      valor_pagamento: 0,
    };
    const extrair = (t: Record<string, unknown>) => baixasDoTitulo(t, "2026-01-01", "2026-01-31");
    expect(extrair(titulo)).toEqual([{
      id: "7",
      verba: "bonus",
      codigo: "2.1.14.6",
      dre: false,
      dia: "2026-01-10",
      centavos: 313,
      vencimento: null,
    }]);
    expect(() => extrair({ ...titulo, pagamentos: [{}] })).toThrow();
    expect(() => extrair({ ...titulo, pagamentos: [], data_pagamento: "2026-01-01", valor_pagamento: "a" }))
      .toThrow();
  });
});

describe("ano de caixa comparado pelo título", () => {
  const pago = {
    id: "mubi-71",
    idMubi: "71",
    colaboradorId: "ficticia",
    competencia: "2026-01",
    tipo: "Bônus",
    valor: 15,
    statusErp: "PAGO",
    dataPagamento: "2026-02-05",
    pagoEm: "2026-02-04",
    descricao: "2.1.11.2-Bônus",
  } as Pagamento;
  const linha = {
    id: "71",
    dia: "2026-02-04",
    centavos: 1500,
    dre: true,
    verba: "bonus" as const,
    codigo: "2.1.14.6",
    vencimento: "2026-02-05",
  };
  const caixa: CaixaMes = {
    mes: "2026-02",
    estado: "concluida",
    rodada: "2026-03-01",
    caixa: false,
    dados: { ate: "2026-02-28", em: "2026-03-01T08:00:00Z", linhas: [linha, { ...linha, id: "72", dre: false }] },
  };
  const conferir = (ps: Pagamento[], dre = false) => apurarAdicionais(2026, "2026-03-01", [caixa], ps, dre);
  it("liga subconta renomeada apenas se a baixa do título e o tipo conferem", () => {
    const c = {...caixa,dados:{...caixa.dados!,linhas:[{...linha,verba:"outra" as const,codigo:"2.1.14.3"}]}};
    const p = {...pago, tipo:"Limpeza/Faxina",descricao:"2.1.11.3-Limpeza"};
    const ver = (baixa: Pagamento) => apurarAdicionais(2026,"2026-03-01",[c],[baixa],false).linhas[0];
    expect(ver(p)).toMatchObject({verba:"limpeza",motivo:""});
    expect(ver({...p,valor:25}).verba).toBe("outra");
    expect(ver({...p,tipo:"Outros"}).verba).toBe("outra");
  });
  const generico = { ...pago, tipo: "Honorários adicionais", descricao: "2.1.14-Honorários adicionais" };
  it("detalha a conta genérica já paga uma única vez, só na consulta", () => {
    const p = Object.freeze({ ...generico, id: "legado", descricao: "Teste · 2.1.11-Penduricalhos" });
    const a = conferir([p]);
    expect(a).toMatchObject({ detalhados: 1, valorDetalhado: 1500, mubi: 3000, conferido: 1500, revisar: 1500, pendentes: 1 });
    const visao = detalharParaConsulta(2026, "2026-03-01", [caixa], [p]);
    expect(visao).toEqual([{ ...p, tipo: "Bônus", detalhadoPeloMubi: true }]);
    expect(p.tipo).toBe("Honorários adicionais");
    expect(filtrarAdicionais(a.linhas, { motivo: "verba" }).linhas).toHaveLength(0);
  });
  it("mantém divergências de baixa, valor, conta, vínculo e lançamentos protegidos", () => {
    for (const f of [{ tipoTravado: true }, { manual: true }, { id: "pg_man_teste" }, { id: "mubi-99" },
      { statusErp: "PENDENTE" }, { valor: 1 }, { idMubi: null }, { descricao: "" },
      { descricao: "2.1.14.6-Hora extra" }, { pagoEm: "2026-02-05" }, { colaboradorId: "" }]) {
      expect(conferir([{ ...generico, ...f }]).detalhados).toBe(0);
    }
    for (const origem of [
      { ...caixa, estado: "falha" }, { ...caixa, dados: { ...caixa.dados!, conflitos: ["71"] } },
      { ...caixa, dados: { ...caixa.dados!, linhas: [linha, linha] } },
      { ...caixa, dados: { ...caixa.dados!, linhas: [{ ...linha, codigo: "2.14.11" }] } },
    ]) {
      expect(apurarAdicionais(2026, "2026-03-01", [origem], [generico], false).detalhados).toBe(0);
    }
    expect(conferir([generico, generico]).detalhados).toBe(0);
  });
  it("mostra doze meses e não apresenta ausência de leitura como zero ou atraso futuro", () => {
    const a = conferir([pago]);
    expect(a.meses).toHaveLength(12);
    expect(a.meses[0]).toMatchObject({ lido: false, rotulo: "Sem leitura" });
    expect(a.meses[1]).toMatchObject({ lido: true, conferido: 1500, mubi: 3000, revisar: 1500 });
    expect(a.meses[11]).toMatchObject({ lido: false, futuro: true });
    expect(a).toMatchObject({ lidos: 1, previstos: 3, quantidade: 2, pendentes: 1 });
    expect(conferir([pago], true)).toMatchObject({ mubi: 1500, revisar: 0 });
    expect(a.linhas[0].competencia).toBe("2026-01");
  });
  it("isola os motivos por mês e verba, sem perder outros motivos ou alterar o total do ano", () => {
    const ids = ["71", "72", "73", "74", "75", "76", "77", "78"];
    const dados = { ...caixa.dados!, conflitos: ["75"], linhas: ids.map(id => ({ ...linha, id })) };
    const ficha = (idMubi: string, campos: Partial<Pagamento> = {}) => ({ ...pago, id: "mubi-" + idMubi, idMubi, ...campos });
    const pagos = [
      pago, ficha("73", { tipo: "Diária" }), ficha("74", { pagoEm: null }), ficha("75"),
      ficha("76", { valor: 17 }), ficha("77", { colaboradorId: "fora", tipo: "Diária" }),
      ficha("78", { colaboradorId: "fora" }),
    ];
    const a = apurarAdicionais(2026, "2026-03-01", [{ ...caixa, dados }], pagos, false, new Set(["fora"]));
    expect(a).toMatchObject({ pendentes: 6, revisar: 9000, conferido: 3000 });
    const esperado = { semTitulo: ["72"], verba: ["73"], semBaixa: ["74"], vinculo: ["75", "77"], outros: ["76"] };
    const filtro = filtrarAdicionais(a.linhas, { pendentes: true });
    expect(filtro.total.revisar).toBe(9000);
    for (const grupo of filtro.porMotivo) {
      const res = filtrarAdicionais(a.linhas, { motivo: grupo.chave, mes: "2026-02", verba: "bonus" });
      expect(res.linhas.map(l => l.id)).toEqual(esperado[grupo.chave]);
      expect(res.total.revisar).toBe(grupo.pendentes * 1500);
      expect(res.total.conferido).toBe(0);
    }
    expect(filtrarAdicionais(a.linhas, { motivo: "verba", mes: "2026-01" }).linhas).toHaveLength(0);
    expect(filtrarAdicionais(a.linhas, { motivo: "semTitulo", verba: "extra" }).linhas).toHaveLength(0);
    expect(filtrarAdicionais(a.linhas, {}).total).toMatchObject({ quantidade: 8, mubi: 12000 });
  });
  it("conta um título com duas baixas uma vez e conserva os dois valores para revisão", () => {
    const dados = { ...caixa.dados!, linhas: [linha, { ...linha, dia: "2026-02-08" }] };
    const a = apurarAdicionais(2026, "2026-03-01", [{ ...caixa, dados }], [pago], false);
    expect(filtrarAdicionais(a.linhas, { motivo: "outros" }).total).toMatchObject({ quantidade: 1, revisar: 3000 });
  });
  it("não concilia título repetido, divergente ou sem baixa", () => {
    for (
      const f of [{ valor: 16 }, { statusErp: "PENDENTE" }, { tipo: "Diária" }, { competencia: "2026-02" }, {
        pagoEm: "2026-02-05",
      }]
    ) {
      expect(conferir([{ ...pago, ...f }]).conferido).toBe(0);
    }
    expect(conferir([pago, pago]).conferido).toBe(0);
  });
});
