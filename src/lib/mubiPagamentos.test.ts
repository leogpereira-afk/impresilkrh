// Casamento dos pagamentos do ERP com o cadastro. Errar aqui joga salário na
// pessoa errada (ou some do custo dela), então os casos são os REAIS que
// apareceram na conferência de julho/2026 contra o Mubisys.
import { describe, it, expect, vi } from "vitest";
import { buscarPagamentosMubi, casarColaborador, casarPelaDescricao, separarNaoPagos, tituloPago, montarPagamento, competenciaDe, montarPrevia, sugerirSalarios, sugerirVinculo, paraRegistros, type LinhaMubi, normalizarLinhas, tituloEmAberto, tituloCancelado, ehOrigemGenerica } from "./mubiPagamentos";
import { conciliarPagamentos } from "./custos";
import type { Pagamento } from "@/data/types";
import type { Colaborador } from "@/data/types";

vi.mock("./supabase", () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "teste" } } }) } },
  FN_MUBI_PAGAMENTOS: "https://exemplo.test/pagamentos",
}));

const c = (id: string, nome: string) => ({ id, nome }) as Colaborador;

const CADASTRO = [
  c("c1", "Adriano Pinheiro Lima"),
  c("c2", "Adriano Nunes Araújo"),          // xará do c1 no primeiro nome
  c("c3", "Barbara Patrícia F. Vasconcelos"), // cadastro ABREVIADO
  c("c4", "Pedro Henrique Golçalves Pereira"), // cadastro com erro de digitação
  c("c5", "Candida Eliza David Barros"),
  c("c6", "Vinicius Silva Lins de Oliveira"),
  c("c7", "Jessica Fernanda Souza Sampaio"), // cadastro sem o "de" que o ERP usa
];

const linha = (nome: string, extra: Partial<LinhaMubi> = {}): LinhaMubi => ({
  idMubi: "1", nome, ehColaborador: true, cpfCnpj: null,
  planoContas: "2.1.1-Salário", tipo: "Salário", descricao: "",
  valor: 100, dataVencimento: "2026-07-05", dataPagamento: "2026-07-05",
  status: "Pago", formaPagamento: "PIX", centroCusto: "", ...extra,
});

describe("buscarPagamentosMubi", () => {
  it("busca além da quarta página e preserva os títulos em aberto na prévia", async () => {
    const paginasLidas: number[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      const { page } = JSON.parse(init.body);
      paginasLidas.push(page);
      const linhas = page === 1 ? [linha("Pessoa fictícia", { idMubi: "aberto", status: "PENDENTE" })]
        : page === 5 ? [linha("Pessoa fictícia", { idMubi: "pago" })] : [];
      return { ok: true, json: async () => ({ totalTitulosNoMes: linhas.length, paginas: 5, temMais: page < 5, linhas }) };
    });

    try {
      const resposta = await buscarPagamentosMubi("2026-11");
      expect(paginasLidas).toEqual([1, 2, 3, 4, 5]);
      expect(resposta).toMatchObject({ competencia: "2026-11", truncado: false, totalTitulosNoMes: 2 });
      expect(resposta.linhas.map((l) => l.idMubi)).toEqual(["pago"]);
      expect(resposta.naoPagas?.map((l) => l.idMubi)).toEqual(["aberto"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("casarColaborador", () => {
  it("casa nome idêntico", () => {
    expect(casarColaborador("Adriano Pinheiro Lima", CADASTRO, {})?.id).toBe("c1");
  });

  it("ignora acento e caixa (o ERP escreve tudo em maiúscula, sem acento)", () => {
    expect(casarColaborador("ADRIANO NUNES ARAUJO", CADASTRO, {})?.id).toBe("c2");
  });

  it('resolve o cadastro ABREVIADO: "Barbara Patrícia F." x nome por extenso no ERP', () => {
    expect(casarColaborador("BARBARA PATRICIA FERREIRA VASCONCELOS", CADASTRO, {})?.id).toBe("c3");
  });

  // O Mubisys corta o nome em 30 caracteres — casos REAIS de julho/2026.
  it("casa nome CORTADO em 30 caracteres pelo ERP", () => {
    expect(casarColaborador("BARBARA PATRICIA FERREIRA VASC", CADASTRO, {})?.id).toBe("c3");
    expect(casarColaborador("VINICIUS SILVA LINS DE OLIVEIR", CADASTRO, {})?.id).toBe("c6");
    expect(casarColaborador("JESSICA FERNANDA DE SOUZA SAMP", CADASTRO, {})?.id).toBe("c7");
  });

  it('conectivo a mais no ERP ("DE SOUZA" x "Souza") não atrapalha', () => {
    expect(casarColaborador("JESSICA FERNANDA DE SOUZA SAMPAIO", CADASTRO, {})?.id).toBe("c7");
  });

  // Caso real: o cadastro tem "Golçalves" e o ERP "GONCALVES". Nenhuma regra
  // automática deve adivinhar isso — é para cair no vínculo manual.
  it("NÃO adivinha quando o cadastro tem erro de digitação", () => {
    expect(casarColaborador("PEDRO HENRIQUE GONCALVES PEREIRA", CADASTRO, {})).toBeNull();
  });

  // Só o primeiro nome é perigoso: "KELLY" e "REINALDO" aparecem assim no ERP.
  it("um nome só nunca casa sozinho", () => {
    expect(casarColaborador("KELLY", CADASTRO, {})).toBeNull();
    expect(casarColaborador("REINALDO", [...CADASTRO, c("c9", "Reinaldo Tadeu Campos")], {})).toBeNull();
  });

  it("o vínculo salvo pelo RH resolve o caso do erro de digitação", () => {
    const vinculos = { "PEDRO HENRIQUE GONCALVES PEREIRA": "c4" };
    expect(casarColaborador("PEDRO HENRIQUE GONCALVES PEREIRA", CADASTRO, vinculos)?.id).toBe("c4");
  });

  it("nome de fornecedor não vira colaborador", () => {
    expect(casarColaborador("DROGARIA MINAS BRASIL - CENTRO", CADASTRO, {})).toBeNull();
    expect(casarColaborador("SUPER TRIGO", CADASTRO, {})).toBeNull();
  });

  it('"COLABORADORES" (genérico) não casa com ninguém', () => {
    expect(casarColaborador("COLABORADORES", CADASTRO, {})).toBeNull();
  });

  it("nome vazio não casa", () => {
    expect(casarColaborador("", CADASTRO, {})).toBeNull();
    expect(casarColaborador("   ", CADASTRO, {})).toBeNull();
  });

  // Se dois do cadastro cabem no mesmo nome, quem decide é o RH — não o palpite.
  it("na dúvida entre dois candidatos, não escolhe", () => {
    const dois = [c("x1", "Ana Silva"), c("x2", "Ana Silva Souza")];
    expect(casarColaborador("ANA SILVA SOUZA", dois, {})?.id).toBe("x2");
    // "ANA SILVA" sozinho só cabe em x1 (x2 exige o token SOUZA)
    expect(casarColaborador("ANA SILVA", dois, {})?.id).toBe("x1");
  });

  it("vínculo salvo apontando para alguém que saiu do cadastro é ignorado", () => {
    expect(casarColaborador("FULANO SUMIU", CADASTRO, { "FULANO SUMIU": "cX" })).toBeNull();
  });
});

describe("montarPagamento", () => {
  it("usa o id do título do ERP (reimportar atualiza, não duplica)", () => {
    const p = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "53063" }), "c1");
    expect(p.id).toBe("mubi-53063");
    expect(p.colaboradorId).toBe("c1");
    expect(p.competencia).toBe("2026-06"); // vence 05/07 → competência de junho
    expect(p.valor).toBe(100);
  });

  // A competência tem de sair pela MESMA regra da planilha (vencimento até o dia
  // 15 = mês anterior). Se este teste voltar a esperar o mês cru do vencimento, a
  // importação do ERP duplica a folha inteira em cima do que já está gravado.
  it("a competência segue a regra da planilha: vencimento até o dia 15 é do mês anterior", () => {
    expect(competenciaDe(linha("x", { dataVencimento: "2026-07-05" }))).toBe("2026-06");
    expect(competenciaDe(linha("x", { dataVencimento: "2026-07-31" }))).toBe("2026-07");
    expect(competenciaDe(linha("x", { dataVencimento: "2026-08-01" }))).toBe("2026-07");
  });

  it("a virada é entre os dias 15 e 16, e o mês 01 volta para dezembro do ano anterior", () => {
    expect(competenciaDe(linha("x", { dataVencimento: "2026-07-15" }))).toBe("2026-06");
    expect(competenciaDe(linha("x", { dataVencimento: "2026-07-16" }))).toBe("2026-07");
    expect(competenciaDe(linha("x", { dataVencimento: "2026-01-10" }))).toBe("2025-12");
  });

  it("título sem vencimento não inventa competência", () => {
    expect(competenciaDe(linha("x", { dataVencimento: "" }))).toBe("");
  });
});

describe("montarPagamento guarda o estado do título", () => {
  it("status e data real de pagamento vêm do ERP; sem eles, os campos nem existem", () => {
    const com = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "1", status: "Pago", dataPagamento: "2026-08-22" }), "c1");
    expect(com.statusErp).toBe("PAGO");
    expect(com.pagoEm).toBe("2026-08-22");
    const sem = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "2", status: "", dataPagamento: null }), "c1");
    expect("statusErp" in sem).toBe(false);
    expect("pagoEm" in sem).toBe(false);
  });
});

describe("montarPrevia", () => {
  it("separa vinculado, sem vínculo e despesa coletiva (sem nome)", () => {
    const linhas = [
      linha("Adriano Pinheiro Lima", { valor: 2000 }),
      linha("PEDRO HENRIQUE GONCALVES PEREIRA", { valor: 1500 }),
      linha("", { valor: 90, descricao: "bolo de aniversário" }),
    ];
    const r = montarPrevia(linhas, CADASTRO, {});
    expect(r.vinculadas).toHaveLength(1);
    expect(r.semVinculo).toHaveLength(1);
    expect(r.semNome).toHaveLength(1);
    expect(r.totalVinculado).toBe(2000);
    expect(r.totalSemVinculo).toBe(1500);
    expect(r.totalSemNome).toBe(90);
  });

  // O total das três partes tem que fechar com o que veio do ERP: dinheiro não
  // pode sumir silenciosamente entre a busca e a tela.
  it("nada se perde: a soma das partes é o total recebido", () => {
    const linhas = [linha("Adriano Pinheiro Lima", { valor: 10 }), linha("XPTO LTDA", { valor: 20 }), linha("", { valor: 30 })];
    const r = montarPrevia(linhas, CADASTRO, {});
    expect(r.totalVinculado + r.totalSemVinculo + r.totalSemNome).toBe(60);
  });
});

// ---------------------------------------------------------------------------
// Não lançar duas vezes + salário sugerido pelo ERP.
// ---------------------------------------------------------------------------
describe("ERP: o mesmo título nunca vira dois lançamentos", () => {
  const colab = [{ id: "c1", nome: "Adriano Pinheiro Lima" } as Colaborador];

  it("mudar a data de vencimento ATUALIZA, não duplica", () => {
    const antes = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "900", dataVencimento: "2026-07-20" }), "c1");
    const depois = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "900", dataVencimento: "2026-07-22" }), "c1");
    const d = conciliarPagamentos([antes], [depois]);
    expect(d.novos).toHaveLength(0);
    expect(d.alterados).toHaveLength(1);
    expect(d.alterados[0].antigo.id).toBe("mubi-900");
  });

  it("mudar o valor ATUALIZA, não duplica", () => {
    const antes = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "901", valor: 1000 }), "c1");
    const depois = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "901", valor: 1200 }), "c1");
    const d = conciliarPagamentos([antes], [depois]);
    expect(d.novos).toHaveLength(0);
    expect(d.alterados).toHaveLength(1);
    expect(d.alterados[0].novo.valor).toBe(1200);
  });

  it("correção que ATRAVESSA o dia 15 muda a competência e ainda assim não duplica", () => {
    // A janela da competência vai do dia 16 ao 15: 15/07 é junho, 16/07 é julho.
    const antes = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "902", dataVencimento: "2026-07-15" }), "c1");
    const depois = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "902", dataVencimento: "2026-07-16" }), "c1");
    expect(antes.competencia).not.toBe(depois.competencia); // o cenário do bug
    const d = conciliarPagamentos([antes], [depois]);
    expect(d.novos).toHaveLength(0);
    expect(d.alterados).toHaveLength(1);
  });

  it("buscar o mesmo mês de novo, sem nenhuma mudança, não mexe em nada", () => {
    const p = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "903" }), "c1");
    const d = conciliarPagamentos([p], [montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "903" }), "c1")]);
    expect(d.novos).toHaveLength(0);
    expect(d.alterados).toHaveLength(0);
    expect(d.iguais).toHaveLength(1);
  });

  it("título novo de verdade continua entrando", () => {
    const existente = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "904" }), "c1");
    const novo = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "905" }), "c1");
    const d = conciliarPagamentos([existente], [existente, novo]);
    expect(d.novos.map((x) => x.id)).toEqual(["mubi-905"]);
  });

  it("lançamento manual (sem id do ERP) não é apagado nem confundido", () => {
    const manual = { id: "pag-manual", colaboradorId: "c1", competencia: "2026-07", tipo: "Bônus", valor: 500, dataPagamento: "2026-07-20" } as Pagamento;
    const doErp = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "906" }), "c1");
    const d = conciliarPagamentos([manual, doErp], [doErp]);
    expect(d.novos).toHaveLength(0);
    expect(d.ausentes.map((x) => x.id)).toEqual(["pag-manual"]); // some da busca, mas é mantido por padrão
  });
  void colab;
});

describe("sugerirSalarios — só para quem está SEM salário", () => {
  const comSalario = { id: "c1", nome: "Adriano Pinheiro Lima", salario: 2000 } as Colaborador;
  const semSalario = { id: "c2", nome: "Karen Luiza Rodrigues Duarte" } as Colaborador;
  const direcao = { id: "c3", nome: "Maria Inês", ehDirecao: true } as Colaborador;
  const colabs = [comSalario, semSalario, direcao];
  const HOJE = new Date(2026, 7, 15); // 15/08/2026 — competência corrente é 2026-08

  const mes = (nome: string, comp: { adiantamento?: number; saldo?: number }, venc = "2026-07-20") => {
    const out: LinhaMubi[] = [];
    if (comp.adiantamento) out.push(linha(nome, { idMubi: `a-${nome}`, tipo: "Adiantamento", valor: comp.adiantamento, dataVencimento: venc }));
    if (comp.saldo) out.push(linha(nome, { idMubi: `s-${nome}`, tipo: "Salário", valor: comp.saldo, dataVencimento: venc }));
    return out;
  };

  it("NÃO sugere para quem já tem salário — o pago é líquido e rebaixaria o cadastro", () => {
    const s = sugerirSalarios(mes("Adriano Pinheiro Lima", { adiantamento: 700, saldo: 1100 }), colabs, {}, HOJE);
    expect(s).toHaveLength(0);
  });

  it("sugere para quem está sem salário, somando adiantamento + saldo", () => {
    const s = sugerirSalarios(mes("Karen Luiza Rodrigues Duarte", { adiantamento: 600, saldo: 1000 }), colabs, {}, HOJE);
    expect(s).toHaveLength(1);
    expect(s[0].sugerido).toBe(1600);
    expect(s[0].completo).toBe(true);
  });

  it("mês com só uma das pernas é marcado como INCOMPLETO (metade do salário)", () => {
    const s = sugerirSalarios(mes("Karen Luiza Rodrigues Duarte", { adiantamento: 600 }), colabs, {}, HOJE);
    expect(s[0].completo).toBe(false);
  });

  it("prefere o mês completo ao mês pela metade, mesmo sendo mais antigo", () => {
    const s = sugerirSalarios([
      ...mes("Karen Luiza Rodrigues Duarte", { adiantamento: 600, saldo: 1000 }, "2026-06-20"),
      linha("Karen Luiza Rodrigues Duarte", { idMubi: "x", tipo: "Adiantamento", valor: 600, dataVencimento: "2026-07-20" }),
    ], colabs, {}, HOJE);
    expect(s[0].completo).toBe(true);
    expect(s[0].sugerido).toBe(1600);
  });

  it("ignora a competência corrente, que ainda não fechou", () => {
    // 20/08 cai na competência 2026-08, a corrente em 15/08.
    const s = sugerirSalarios(mes("Karen Luiza Rodrigues Duarte", { adiantamento: 600, saldo: 1000 }, "2026-08-20"), colabs, {}, HOJE);
    expect(s).toHaveLength(0);
  });

  it("ignora direção", () => {
    const s = sugerirSalarios(mes("Maria Inês", { adiantamento: 5000, saldo: 5000 }), colabs, {}, HOJE);
    expect(s).toHaveLength(0);
  });

  it("ignora férias, 13º e rescisão — não são salário mensal", () => {
    const s = sugerirSalarios([
      linha("Karen Luiza Rodrigues Duarte", { idMubi: "1", tipo: "Férias", valor: 3000, dataVencimento: "2026-07-20" }),
      linha("Karen Luiza Rodrigues Duarte", { idMubi: "2", tipo: "13º Salário", valor: 2000, dataVencimento: "2026-07-20" }),
      linha("Karen Luiza Rodrigues Duarte", { idMubi: "3", tipo: "Rescisão", valor: 5000, dataVencimento: "2026-07-20" }),
    ], colabs, {}, HOJE);
    expect(s).toHaveLength(0);
  });

  it("nome que não casa com ninguém não vira sugestão", () => {
    const s = sugerirSalarios(mes("Fulano Que Nao Existe", { adiantamento: 600, saldo: 1000 }), colabs, {}, HOJE);
    expect(s).toHaveLength(0);
  });
});

describe("adoção do id do ERP pelos lançamentos que já existem", () => {
  const colab = [{ id: "c1", nome: "Adriano Pinheiro Lima" } as Colaborador];
  void colab;

  it("linha de PLANILHA adota o idMubi no primeiro encontro — e a 2ª busca não duplica", () => {
    // A base real: 593 pagamentos de planilha, nenhum com id do ERP.
    const daPlanilha = {
      id: "pg_up_abc", colaboradorId: "c1", competencia: "2026-07", tipo: "Salário",
      valor: 1000, dataPagamento: "2026-07-20",
    } as Pagamento;
    const doErp = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "500", valor: 1000, dataVencimento: "2026-07-20" }), "c1");

    // 1ª busca: casa por assinatura e ADOTA o id (mantendo a chave do registro).
    const d1 = conciliarPagamentos([daPlanilha], [doErp], new Set(["2026-07"]));
    expect(d1.novos).toHaveLength(0);
    expect(d1.alterados).toHaveLength(1);
    expect(d1.alterados[0].antigo.id).toBe("pg_up_abc");
    expect(d1.alterados[0].novo.idMubi).toBe("500");

    // Depois de aplicar, o registro carrega o idMubi.
    const adotado = { ...daPlanilha, idMubi: "500" } as Pagamento;

    // 2ª busca com o vencimento CORRIGIDO: antes isso duplicava.
    const corrigido = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "500", valor: 1000, dataVencimento: "2026-07-22" }), "c1");
    const d2 = conciliarPagamentos([adotado], [corrigido], new Set(["2026-07"]));
    expect(d2.novos).toHaveLength(0);
    expect(d2.alterados).toHaveLength(1);
  });

  it("a adoção ignora o TIPO: planilha e ERP classificam diferente", () => {
    const daPlanilha = {
      id: "pg_up_x", colaboradorId: "c1", competencia: "2026-07", tipo: "Salário",
      valor: 800, dataPagamento: "2026-07-20",
    } as Pagamento;
    // O ERP classifica o mesmo título como "Adiantamento".
    const doErp = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "600", tipo: "Adiantamento", valor: 800, dataVencimento: "2026-07-20" }), "c1");
    const d = conciliarPagamentos([daPlanilha], [doErp], new Set(["2026-07"]));
    expect(d.novos).toHaveLength(0);
    expect(d.alterados).toHaveLength(1);
  });

  it("importar AGOSTO não marca a folha de julho como ausente", () => {
    const julho = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "700", dataVencimento: "2026-07-20" }), "c1");
    const agosto = montarPagamento(linha("Adriano Pinheiro Lima", { idMubi: "800", dataVencimento: "2026-08-20" }), "c1");
    const d = conciliarPagamentos([julho], [agosto], new Set([agosto.competencia]));
    expect(d.novos).toHaveLength(1);
    expect(d.ausentes).toHaveLength(0); // julho está fora da janela buscada
  });
});

// ---------------------------------------------------------------------------
// Casamento por CPF. O ERP manda o documento em cada título e nós usávamos só
// o nome — por isso Limpeza/Faxina (0 de 10) e Freelancer (1 de 28) nunca
// casavam: são os pagamentos em que o nome varia.
// ---------------------------------------------------------------------------
describe("casarColaborador — CPF é a chave forte", () => {
  const colabs = [
    { id: "c1", nome: "Maria das Graças Silva Santos", cpf: "111.444.777-35" } as Colaborador,
    { id: "c2", nome: "Joana Pereira Lima", cpf: "529.982.247-25" } as Colaborador,
  ];

  it("casa pelo CPF mesmo com o nome escrito de outro jeito", () => {
    // O ERP escreve abreviado/sem acento; o nome sozinho não casaria.
    const c = casarColaborador("M DAS GRACAS S SANTOS", colabs, {}, "11144477735");
    expect(c?.id).toBe("c1");
  });

  it("aceita CPF com pontuação (o ERP manda dos dois jeitos)", () => {
    expect(casarColaborador("QUALQUER NOME", colabs, {}, "111.444.777-35")?.id).toBe("c1");
  });

  it("CNPJ (14 dígitos) NÃO casa com pessoa — é fornecedor", () => {
    expect(casarColaborador("EMPRESA DE LIMPEZA LTDA", colabs, {}, "11222333000181")).toBeNull();
  });

  it("CPF que não está em ninguém não inventa vínculo", () => {
    expect(casarColaborador("FULANO DESCONHECIDO", colabs, {}, "39053344705")).toBeNull();
  });

  it("sem CPF, continua valendo a regra de nome de antes", () => {
    expect(casarColaborador("Joana Pereira Lima", colabs, {}, null)?.id).toBe("c2");
    expect(casarColaborador("Joana", colabs, {}, null)).toBeNull(); // um pedaço só nunca casa
  });

  it("o vínculo salvo pelo RH continua tendo força", () => {
    // A chave do vínculo é o nome normalizado (norm) — que trabalha em CAIXA ALTA.
    const c = casarColaborador("FAXINA DA JOANA", colabs, { "FAXINA DA JOANA": "c2" }, null);
    expect(c?.id).toBe("c2");
  });
});

describe("paraRegistros — o que não casa vira aviso com valor", () => {
  const colabs = [{ id: "c1", nome: "Adriano Pinheiro Lima" } as Colaborador];

  it("agrupa por nome e soma o que está ficando de fora", () => {
    const r = paraRegistros([
      linha("PRESTADOR DESCONHECIDO", { idMubi: "1", tipo: "Limpeza/Faxina", valor: 150 }),
      linha("PRESTADOR DESCONHECIDO", { idMubi: "2", tipo: "Limpeza/Faxina", valor: 200 }),
      linha("OUTRO QUALQUER", { idMubi: "3", tipo: "Freelancer (Empreita)", valor: 900 }),
    ], colabs, {});
    expect(r.registros).toHaveLength(0);
    expect(r.naoCasados).toHaveLength(2);
    // Ordenado pelo maior valor: o que mais dói aparece primeiro.
    expect(r.naoCasados[0].nome).toBe("OUTRO QUALQUER");
    expect(r.naoCasados[0].total).toBe(900);
    const limpeza = r.naoCasados.find((x) => x.nome === "PRESTADOR DESCONHECIDO")!;
    expect(limpeza.linhas).toBe(2);
    expect(limpeza.total).toBe(350);
    expect([...limpeza.tipos]).toEqual(["Limpeza/Faxina"]);
  });

  it("aprende o CPF de quem casou pelo nome e está sem CPF no cadastro", () => {
    const r = paraRegistros(
      [linha("Adriano Pinheiro Lima", { idMubi: "1", cpfCnpj: "529.982.247-25" })],
      colabs, {},
    );
    expect(r.cpfsAprendidos).toEqual([{ colaboradorId: "c1", cpf: "52998224725" }]);
  });

  it("não sobrescreve CPF que já existe no cadastro", () => {
    const comCpf = [{ id: "c1", nome: "Adriano Pinheiro Lima", cpf: "111.444.777-35" } as Colaborador];
    const r = paraRegistros(
      [linha("Adriano Pinheiro Lima", { idMubi: "1", cpfCnpj: "529.982.247-25" })],
      comCpf, {},
    );
    expect(r.cpfsAprendidos).toHaveLength(0);
  });
});

// A sugestão que PERGUNTA em vez de deixar em aberto. 57 dos 88 do cadastro
// são inativos com lançamento — o que ela sugerir de errado o RH grava com um
// clique, então os casos de NÃO sugerir importam mais que os de sugerir.
describe("sugerirVinculo", () => {
  it("acha pedaços fora de ordem/posição — o caso que o automático não pega", () => {
    // Automático exige casar na ordem a partir do começo; "JESSICA SAMPAIO"
    // pula os nomes do meio e ficava sem par.
    expect(sugerirVinculo("JESSICA SAMPAIO", CADASTRO)?.id).toBe("c7");
  });

  it("sugere inativo normalmente — é para isso que existe", () => {
    const inativo = c("x1", "Waldeir Antunes da Silveira");
    expect(sugerirVinculo("WALDEIR SILVEIRA", [...CADASTRO, inativo])?.id).toBe("x1");
  });

  it("dois candidatos possíveis: NÃO sugere (decisão é do RH)", () => {
    // "ADRIANO LIMA" até casaria o c1, mas "ADRIANO" sozinho abre para o c2 —
    // com dois Adrianos plausíveis o sistema não chuta.
    const dois = [...CADASTRO, c("x2", "Adriano Pinheiro de Lima Souza")];
    expect(sugerirVinculo("ADRIANO LIMA", dois)).toBeNull();
  });

  it("um pedaço só nunca sugere ninguém", () => {
    expect(sugerirVinculo("BARBARA", CADASTRO)).toBeNull();
  });

  it("erro de digitação não é aproximado (Gonçalves × Golçalves)", () => {
    // Semelhança de letras em folha troca pessoa; esse caso vai para o seletor
    // manual — que agora mostra os inativos.
    expect(sugerirVinculo("PEDRO HENRIQUE GONCALVES PEREIRA", CADASTRO)).toBeNull();
  });

  it("nome truncado pelo ERP continua achando (pedaço como começo do outro)", () => {
    expect(sugerirVinculo("BARBARA PATRICIA FERREIRA VASC", CADASTRO)?.id).toBe("c3");
  });

  it("conectivos não atrapalham nem ajudam", () => {
    expect(sugerirVinculo("JESSICA DE SAMPAIO", CADASTRO)?.id).toBe("c7");
  });
});

// O caso real de 01/08/2026: o ERP lançou uma leva de 44 títulos com a ORIGEM
// "Colaboradores" (R$ 70 mil) e o nome de cada pessoa foi parar na DESCRIÇÃO.
// Também: SUPER TRIGO (CNPJ, padaria) e a guia de FGTS apareciam como "não
// encontrado" pedindo vínculo — que seria sempre errado.
describe("casarPelaDescricao", () => {
  it("acha a pessoa no meio do texto da descrição", () => {
    expect(casarPelaDescricao("ADIANTAMENTO SALARIAL ADRIANO PINHEIRO LIMA REF 06/2026", CADASTRO)?.id).toBe("c1");
  });

  it("descrição com DUAS pessoas não é de ninguém", () => {
    expect(casarPelaDescricao("RATEIO ADRIANO PINHEIRO LIMA E CANDIDA ELIZA DAVID BARROS", CADASTRO)).toBeNull();
  });

  it("exige o nome na ORDEM — sobrenome solto não basta", () => {
    expect(casarPelaDescricao("PAGAMENTO PEREIRA DIVERSOS", CADASTRO)).toBeNull();
  });

  it("aceita truncamento no texto, como na origem", () => {
    expect(casarPelaDescricao("SALARIO BARBARA PATRICIA F VASCONCELOS", CADASTRO)?.id).toBe("c3");
  });

  it("descrição vazia ou curta não casa", () => {
    expect(casarPelaDescricao("", CADASTRO)).toBeNull();
    expect(casarPelaDescricao("SALARIO", CADASTRO)).toBeNull();
  });
});

describe("paraRegistros — origem genérica, CNPJ e guias", () => {
  it("leva 'Colaboradores' se resolve pela descrição, título a título", () => {
    const linhas = [
      linha("Colaboradores", { idMubi: "t1", descricao: "SALARIO ADRIANO PINHEIRO LIMA 06/2026" }),
      linha("Colaboradores", { idMubi: "t2", descricao: "SALARIO CANDIDA ELIZA DAVID BARROS 06/2026" }),
      linha("Colaboradores", { idMubi: "t3", descricao: "PAGTO DIVERSOS" }), // sem nome: fica para o RH
    ];
    const r = paraRegistros(linhas, CADASTRO, {});
    expect(r.registros.map((x) => x.colaboradorId).sort()).toEqual(["c1", "c5"]);
    expect(r.naoCasados).toHaveLength(1);
    expect(r.naoCasados[0].titulos.map((t) => t.idMubi)).toEqual(["t3"]);
  });

  it("vínculo POR TÍTULO resolve o que a descrição não disse", () => {
    const linhas = [linha("Colaboradores", { idMubi: "t9", descricao: "PAGTO DIVERSOS" })];
    const r = paraRegistros(linhas, CADASTRO, {}, { t9: "c5" });
    expect(r.registros[0].colaboradorId).toBe("c5");
    expect(r.naoCasados).toHaveLength(0);
  });

  it("CNPJ (fornecedor) vira despesa coletiva, nunca pessoa", () => {
    const r = paraRegistros([linha("SUPER TRIGO", { idMubi: "t4", cpfCnpj: "44.333.231/0001-92", tipo: "Alimentação" })], CADASTRO, {});
    expect(r.registros).toHaveLength(0);
    expect(r.naoCasados).toHaveLength(0);
    expect(r.coletivas.map((c) => c.idMubi)).toEqual(["t4"]);
  });

  it("guia de FGTS/INSS (origem é o imposto) vai para as coletivas", () => {
    const r = paraRegistros([linha("FGTS", { idMubi: "t5", tipo: "FGTS" }), linha("INSS", { idMubi: "t6", tipo: "INSS" })], CADASTRO, {});
    expect(r.naoCasados).toHaveLength(0);
    expect(r.coletivas).toHaveLength(2);
  });

  it("os títulos do não-encontrado vêm juntos, para conferir até a última linha", () => {
    const r = paraRegistros([
      linha("Fulano Desconhecido da Silva", { idMubi: "t7", valor: 100 }),
      linha("Fulano Desconhecido da Silva", { idMubi: "t8", valor: 200 }),
    ], CADASTRO, {});
    expect(r.naoCasados[0].titulos.map((t) => t.idMubi)).toEqual(["t7", "t8"]);
    expect(r.naoCasados[0].total).toBe(300);
  });
});

describe("estado do título no ERP", () => {
  /* SÓ O QUE FOI PAGO ENTRA (08/09/2026, ordem do Léo).
   *
   * Antes o título em aberto virava lançamento e só era descontado em algumas
   * telas. Agora a régua é na porta. O "4" (ABERTO) deixou de passar — este
   * teste guardava o comportamento antigo. */
  it("cancelado, estornado e NÃO PAGO não viram pagamento", () => {
    const linhas = [
      { idMubi: "1", nome: "A", planoContas: "2.1.1-Salário", valor: 100, status: "PAGO" },
      { idMubi: "2", nome: "B", planoContas: "2.1.1-Salário", valor: 100, status: "Cancelado" },
      { idMubi: "3", nome: "C", planoContas: "2.1.1-Salário", valor: 100, status: "ESTORNADO" },
      { idMubi: "4", nome: "D", planoContas: "2.1.1-Salário", valor: 100, status: "ABERTO" },
      { idMubi: "5", nome: "E", planoContas: "2.1.1-Salário", valor: 100, status: "PENDENTE" },
      { idMubi: "6", nome: "F", planoContas: "2.1.1-Salário", valor: 100 },
    ] as unknown as Parameters<typeof normalizarLinhas>[0];
    // "6" não tem status: legado da planilha, sempre contou e continua contando.
    expect(normalizarLinhas(linhas).map((l) => l.idMubi)).toEqual(["1", "6"]);
    // E o que ficou retido volta identificado — cancelado NÃO é "não pago".
    expect(separarNaoPagos(linhas).map((l) => l.idMubi)).toEqual(["4", "5"]);
  });

  it("O CASO RUIM: status que ninguém conhece não conta como pago", () => {
    // A régua antiga listava o que é "em aberto" e tratava TODO o resto como
    // pago. Com a ordem nova o ônus inverte: se o status não diz que pagou,
    // não pagou. Um "AGENDADO" novo no ERP não pode entrar de carona.
    expect(tituloPago("AGENDADO")).toBe(false);
    expect(tituloPago("EM PROCESSAMENTO")).toBe(false);
    expect(tituloPago("PARCIAL")).toBe(false);
  });

  it("as grafias de pago que o ERP pode usar", () => {
    expect(tituloPago("PAGO")).toBe(true);
    expect(tituloPago("pago")).toBe(true);
    expect(tituloPago("QUITADO")).toBe(true);
    expect(tituloPago("BAIXADO")).toBe(true);
    expect(tituloPago("LIQUIDADO")).toBe(true);
  });

  it("\"A PAGAR\" tem \"PAG\" dentro e NÃO é pago", () => {
    // A armadilha da régua por substring. Sem a segunda metade da condição,
    // todo título a pagar entraria como pago.
    expect(tituloPago("A PAGAR")).toBe(false);
    expect(tituloPago("A Pagar")).toBe(false);
  });

  it("sem status é legado da planilha e conta como pago", () => {
    expect(tituloPago("")).toBe(true);
    expect(tituloPago(null)).toBe(true);
    expect(tituloPago(undefined)).toBe(true);
  });
  it("em aberto é reconhecido nas grafias do ERP; ausente não é aberto", () => {
    expect(tituloEmAberto("ABERTO")).toBe(true);
    expect(tituloEmAberto("Vencido")).toBe(true);
    expect(tituloEmAberto("A PAGAR")).toBe(true);
    expect(tituloEmAberto("PAGO")).toBe(false);
    expect(tituloEmAberto(undefined)).toBe(false);
    expect(tituloCancelado("Estornado")).toBe(true);
  });
});

describe("casamento de nomes (07/09/2026)", () => {
  const pessoas = [
    { id: "pedro-henrique-golcalves-pereira-2", nome: "Pedro Henrique Golçalves Pereira" },
    { id: "pedro-ramos", nome: "Pedro Ramos", ehDirecao: true },
    { id: "vinicius-aguiar-rodrigues", nome: "Vinicius Aguiar Rodrigues" },
  ] as unknown as Parameters<typeof casarColaborador>[1];
  it("erro de digitação continua NÃO casando sozinho — é o vínculo que resolve (decisão mantida)", () => {
    expect(casarColaborador("PEDRO HENRIQUE GONCALVES PEREI", pessoas, {})).toBeNull();
    expect(casarColaborador("PEDRO HENRIQUE GONCALVES PEREI", pessoas, { "PEDRO HENRIQUE GONCALVES PEREI": "pedro-henrique-golcalves-pereira-2" })?.id).toBe("pedro-henrique-golcalves-pereira-2");
  });
  it("origem genérica nunca casa por vínculo nem por nome — nem com 'COLABORADORES → pedro-ramos' gravado", () => {
    expect(casarColaborador("COLABORADORES", pessoas, { COLABORADORES: "pedro-ramos" })).toBeNull();
    expect(casarColaborador("Funcionários", pessoas, { FUNCIONARIOS: "pedro-ramos" })).toBeNull();
    expect(sugerirVinculo("COLABORADORES", pessoas)).toBeNull();
    expect(ehOrigemGenerica("Colaboradores")).toBe(true);
    expect(ehOrigemGenerica("Pedro Ramos")).toBe(false);
  });
  it("um pedaço só nunca casa", () => {
    expect(casarColaborador("PEDRO", pessoas, {})).toBeNull();
  });
});

// O ID da pessoa (6 primeiros dígitos do CPF) é a chave; nome só exibe.
// Ordem do Leonardo (07/09/2026): puxar pelo ID, não pelo nome.
describe("paraRegistros casa pelo ID antes do nome e diz como casou", () => {
  const comId = [
    { id: "c1", nome: "Adriano Pinheiro Lima", cpf: "111.444.777-35" } as Colaborador,
    { id: "c4", nome: "Pedro Henrique Golçalves Pereira", cpf: "529.982.247-25" } as Colaborador,
  ];

  it("CPF no título é a chave mais forte: casa mesmo com o nome escrito diferente", () => {
    const r = paraRegistros([linha("PEDRO HENRIQUE SANTOS OLIVEIRA", { cpfCnpj: "529.982.247-25" })], comId, {});
    expect(r.registros[0].colaboradorId).toBe("c4");
    expect(r.registros[0].casadoPor).toBe("cpf");
  });

  it("origem genérica + ID na descrição casa pelo ID (a origem sozinha não casaria)", () => {
    const r = paraRegistros([linha("COLABORADORES", { descricao: "Limpeza ID 529982 julho" })], comId, {});
    expect(r.registros[0].colaboradorId).toBe("c4");
    expect(r.registros[0].casadoPor).toBe("id");
    expect(r.naoCasados).toHaveLength(0);
  });

  it("ID na descrição vence o nome da origem (nome pode ser xará; ID não)", () => {
    const r = paraRegistros([linha("ADRIANO PINHEIRO LIMA", { descricao: "Diária #529982" })], comId, {});
    expect(r.registros[0].colaboradorId).toBe("c4");
    expect(r.registros[0].casadoPor).toBe("id");
  });

  it("ID desconhecido não casa ninguém e o título fica em 'não encontrados'", () => {
    const r = paraRegistros([linha("COLABORADORES", { descricao: "Limpeza ID 999999" })], comId, {});
    expect(r.registros).toHaveLength(0);
    expect(r.naoCasados).toHaveLength(1);
  });

  it("quem casou só pelo nome leva a marca 'nome'; pela descrição, 'descricao'; por vínculo, 'vinculo'", () => {
    expect(paraRegistros([linha("ADRIANO PINHEIRO LIMA")], comId, {}).registros[0].casadoPor).toBe("nome");
    expect(paraRegistros([linha("DIVERSOS", { descricao: "Salário Pedro Henrique Golçalves Pereira" })], comId, {}).registros[0].casadoPor).toBe("descricao");
    expect(paraRegistros([linha("P H PEREIRA")], comId, { "P H PEREIRA": "c4" }).registros[0].casadoPor).toBe("vinculo");
  });

  it("competência escrita na descrição não vira ID", () => {
    const r = paraRegistros([linha("COLABORADORES", { descricao: "Salário 08/2026 venc 2026-09-05" })], comId, {});
    expect(r.registros).toHaveLength(0);
  });
});

/* ORIGEM VAZIA: A DESCRIÇÃO PRECISA SER LIDA (08/09/2026).
 *
 * O Léo achou no ERP o curso da Marcella lançado em 2.1.16.2-Cursos com a
 * despesa "Curso Marcela", e corrigiu lá: pôs o nome na descrição.
 *
 * Só que `paraRegistros` abria o laço com `if (!l.nome.trim()) { coletivas... }`
 * — a PRIMEIRA instrução, antes de casarPelaDescricao (que existe exatamente
 * para isso) e antes do casamento por ID no texto. Título sem fornecedor no ERP
 * ia para "Despesas de pessoal sem nome", que NÃO tem seletor de vínculo: nem
 * casava sozinho, nem dava para consertar na mão.
 *
 * Achado da auditoria adversarial de 07/09 (mubiPagamentos.ts:484).
 *
 * Começa pelo caso ruim: encher a lista de "não encontrados" com guia da
 * empresa que hoje sai quieta.
 */
describe("título sem origem: a descrição decide", () => {
  const equipe = [
    { id: "marcella-laiara-rocha-farias", nome: "Marcella Laiara Rocha Farias", cpf: "" },
    { id: "adriano-pinheiro-lima", nome: "Adriano Pinheiro Lima", cpf: "" },
  ] as unknown as Colaborador[];
  const linha = (descricao: string, extra: Record<string, unknown> = {}) => ({
    idMubi: "t1", nome: "", ehColaborador: false, cpfCnpj: null,
    planoContas: "2.1.16.2-Cursos", tipo: "Treinamentos", descricao,
    valor: 350, dataVencimento: "2026-08-05", dataPagamento: "2026-08-05",
    status: "PAGO", formaPagamento: "PIX", centroCusto: "2.02 Administrativo",
    ...extra,
  }) as unknown as LinhaMubi;

  it("O CASO RUIM: sem origem e sem nome na descrição continua saindo quieto", () => {
    // Guia de FGTS sem fornecedor: hoje vai para coletivas e tem de continuar
    // indo. Jogar isso na fila de "vincular a…" seria trocar um defeito por
    // outro — e essa fila é do RH, não um depósito.
    const r = paraRegistros([linha("FGTS")], equipe, {}, {});
    expect(r.registros).toHaveLength(0);
    expect(r.coletivas).toHaveLength(1);
    expect(r.naoCasados).toHaveLength(0);
  });

  it("despesa qualquer sem origem também continua em coletivas", () => {
    const r = paraRegistros([linha("Compra de material de escritório")], equipe, {}, {});
    expect(r.coletivas).toHaveLength(1);
    expect(r.naoCasados).toHaveLength(0);
  });

  it("O CONSERTO: nome completo na descrição chega na ficha da pessoa", () => {
    const r = paraRegistros([linha("Curso Marcella Laiara Rocha Farias")], equipe, {}, {});
    expect(r.coletivas).toHaveLength(0);
    expect(r.registros).toHaveLength(1);
    expect(r.registros[0].colaboradorId).toBe("marcella-laiara-rocha-farias");
  });

  it("o ID escrito no título também vale, sem origem nenhuma", () => {
    const comId = [{ ...equipe[0], cpf: "12345612345" }] as unknown as Colaborador[];
    // id = 6 primeiros dígitos do CPF; a régua da casa é o id, não o nome.
    const r = paraRegistros([linha("Curso 123456")], comId, {}, {});
    expect(r.registros).toHaveLength(1);
    expect(r.registros[0].colaboradorId).toBe("marcella-laiara-rocha-farias");
  });

  it("nome PARCIAL na descrição não inventa dono — volta para coletivas", () => {
    // "Marcela" sozinho não prova que é a Marcella Laiara. Atribuir dinheiro à
    // pessoa errada é pior que não atribuir.
    const r = paraRegistros([linha("Curso Marcela")], equipe, {}, {});
    expect(r.registros).toHaveLength(0);
    expect(r.coletivas).toHaveLength(1);
  });
});

describe("título sem credor não é pessoa", () => {
  it('"Sem credor" é origem genérica: não casa por nome nem aceita vínculo', () => {
    expect(ehOrigemGenerica("Sem credor")).toBe(true);
    expect(ehOrigemGenerica("SEM CREDOR")).toBe(true);
    expect(casarColaborador("Sem credor", CADASTRO, { "SEM CREDOR": "c1" })).toBeNull();
    expect(sugerirVinculo("Sem credor", CADASTRO)).toBeNull();
  });

  it("as duas faxinas sem credor ficam na lista para vincular título a título", () => {
    const faxina = (idMubi: string) => linha("Sem credor", { idMubi, valor: 375, planoContas: "2.2.7.2.1-Limpeza Escritório", tipo: "Limpeza/Faxina", descricao: "Limpeza escritorio", dataPagamento: "2026-09-04" });
    const r = paraRegistros([faxina("63607"), faxina("63608")], CADASTRO, {});
    expect(r.registros).toHaveLength(0);
    expect(r.naoCasados).toHaveLength(1);
    expect(r.naoCasados[0].titulos).toHaveLength(2);
    expect(r.naoCasados[0].total).toBe(750);
  });

  it("vínculo por TÍTULO continua funcionando para eles", () => {
    const faxina = (idMubi: string) => linha("Sem credor", { idMubi, valor: 375, planoContas: "2.2.7.2.1-Limpeza Escritório", tipo: "Limpeza/Faxina" });
    const r = paraRegistros([faxina("63607"), faxina("63608")], CADASTRO, {}, { "63607": "c1", "63608": "c3" });
    expect(r.registros.map((p) => p.colaboradorId).sort()).toEqual(["c1", "c3"]);
    expect(r.registros[0].casadoPor).toBe("titulo");
  });
});

describe("regressões de baixa e CPF sem origem", () => {
  it.each(["123", "---", "NAO PAGO", "NÃO PAGO", "NÃO QUITADO", "não   quitado", "PAGO CANCELADO", "PAGO ESTORNADO", "PAGO PARCIAL", "NAO LIQUIDADO"])("não considera %s como pago", (status) => {
    expect(tituloPago(status)).toBe(false);
    expect(normalizarLinhas([linha("Ana Silva", { status })])).toEqual([]);
  });

  it("CPF único casa mesmo sem origem e prevalece sobre descrição de outra pessoa", () => {
    const cadastro = [{ ...c("ana", "Ana Silva"), cpf: "123.456.789-01" }, c("bia", "Beatriz Souza")];
    const r = paraRegistros([linha("", { cpfCnpj: "12345678901", descricao: "Beatriz Souza" })], cadastro, {});
    expect(r.registros).toHaveLength(1);
    expect(r.registros[0]).toMatchObject({ colaboradorId: "ana", casadoPor: "cpf" });
    expect(r.coletivas).toEqual([]);
  });

  it("CPF ambíguo ou CNPJ sem origem não escolhe uma pessoa arbitrariamente", () => {
    const cadastro = [{ ...c("ana", "Ana Silva"), cpf: "12345678901" }, { ...c("bia", "Beatriz Souza"), cpf: "12345678901" }];
    for (const cpfCnpj of ["12345678901", "12345678000190"]) {
      expect(paraRegistros([linha("", { cpfCnpj })], cadastro, {}).registros).toEqual([]);
    }
  });
});
