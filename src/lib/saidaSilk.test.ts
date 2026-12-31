// Dados fictícios. Sem armazenamento local, autenticação, rede ou coleção do RH.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { exportarSilk, gerarSilk, type RelatorioSilk } from "./saidaSilk";

const doc: RelatorioSilk = {
  titulo: "Custos de teste",
  periodo: "Mês simulado",
  filtros: "Setor A",
  origem: "Base fictícia",
  ressalvas: ["Período parcial"],
  resumo: [["Verbas", "R$ 35,00"]],
  colunas: ["Conta", "Pessoa", "Valor (R$)", "Quantidade"],
  linhas: [
    ["Texto & <A>", "Exemplo", 35, 2],
    ["=1+2", null, 0, 0],
    ["@exemplo", "X", -12.45, null],
  ],
};

function texto(bytes: Uint8Array) {
  return new TextDecoder("latin1").decode(bytes);
}
function analisar(bytes: Uint8Array) {
  const zip = unzipSync(bytes);
  function ler(path: string) {
    const xml = new DOMParser().parseFromString(strFromU8(zip[path]), "application/xml");
    expect(xml.querySelector("parsererror")).toBeNull();
    return xml;
  }
  return { zip, ler, dados: ler("xl/worksheets/sheet1.xml"), contexto: ler("xl/worksheets/sheet2.xml") };
}

describe("Consulta financeira · planilha", () => {
  let x: ReturnType<typeof analisar>;
  beforeAll(async () => {
    x = analisar(await gerarSilk(doc, "xlsx"));
  });
  it("abre os componentes XML de uma pasta de trabalho sem macros", () => {
    for (const arquivo of Object.keys(x.zip)) x.ler(arquivo);
    expect(x.ler("xl/workbook.xml").querySelectorAll("sheet")).toHaveLength(2);
    expect(x.ler("xl/_rels/workbook.xml.rels").querySelectorAll("Relationship")).toHaveLength(3);
    expect(x.ler("[Content_Types].xml").querySelectorAll("Override")).toHaveLength(4);
  });
  it("preserva os caracteres e a acentuação", () => {
    expect(x.dados.querySelector('[r="A2"] t')?.textContent).toBe("Texto & <A>");
    expect(x.contexto.documentElement.textContent).toContain("Base fictícia");
  });
  it("diferencia campo ausente de valor zero", () => {
    expect(x.dados.querySelector('[r="B3"]')?.childElementCount).toBe(0);
    expect(x.dados.querySelector('[r="C3"] v')?.textContent).toBe("0");
  });
  it("exporta número negativo e quantidade como valores calculáveis", () => {
    expect(x.dados.querySelector('[r="C4"] v')?.textContent).toBe("-12.45");
    expect(x.dados.querySelector('[r="D2"] v')?.textContent).toBe("2");
  });
  it("mantém os filtros, a origem, o resumo e a ressalva fora da tabela de dados", () => {
    for (const v of ["Setor A", "Mês simulado", "Base fictícia", "Período parcial", "R$ 35,00", "Brasília"]) {
      expect(x.contexto.documentElement.textContent).toContain(v);
      expect(x.dados.documentElement.textContent).not.toContain(v);
    }
  });
  it("congela o cabeçalho e habilita o filtro até a última linha", () => {
    expect(x.dados.querySelector("pane")?.getAttribute("state")).toBe("frozen");
    expect(x.dados.querySelector("autoFilter")?.getAttribute("ref")).toBe("A1:D4");
  });
  it("mantém fórmulas potenciais e IDs com zeros iniciais como texto literal", async () => {
    const linhas = [
      ["=1+1", "+2", "-3", "@a"],
      ["  =2", "004", "conta", "_x0001_"],
    ];
    const { dados } = analisar(await gerarSilk({ ...doc, linhas }, "xlsx"));
    expect(dados.querySelector("f")).toBeNull();
    expect(dados.querySelectorAll('c[t="inlineStr"]')).toHaveLength(12);
    expect(dados.querySelector('[r="B3"] t')?.textContent).toBe("004");
    expect(dados.querySelector('[r="D3"] t')?.textContent).toBe("_x005F_x0001_");
  });
  it("suporta tabelas após a coluna Z", async () => {
    const colunas = Array.from({ length: 28 }, (_, i) => "Coluna " + (i + 1));
    const { dados } = analisar(await gerarSilk({ ...doc, colunas, linhas: [colunas] }, "xlsx"));
    expect(dados.querySelector('[r="AB2"] t')?.textContent).toBe("Coluna 28");
  });
  it("não inventa registros em um recorte vazio", async () => {
    const { dados } = analisar(await gerarSilk({ ...doc, linhas: [] }, "xlsx"));
    expect(dados.querySelectorAll("row")).toHaveLength(1);
  });
  it("avisa no limite de caracteres do Excel em vez de truncar silenciosamente", async () => {
    await expect(gerarSilk({ ...doc, titulo: "a".repeat(32768) }, "xlsx")).rejects.toThrow("limite");
  });
});

describe("Consulta financeira · proteção do relatório", () => {
  it("não dispõe valores sem cabeçalho", async () => {
    await expect(gerarSilk({ ...doc, colunas: [] }, "pdf")).rejects.toThrow("cabeçalhos");
  });
  it("recusa coluna perdida", async () => {
    await expect(gerarSilk({ ...doc, linhas: [[1]] }, "xlsx")).rejects.toThrow("colunas");
  });
  it("impede exportação de NaN", async () => {
    await expect(gerarSilk({ ...doc, linhas: [[1, 2, NaN, null]] }, "pdf")).rejects.toThrow("inválido");
  });
  it("gera o PDF vazio com metadados e final válido", async () => {
    const original = HTMLCanvasElement.prototype.getContext;
    try {
      // jsPDF detecta suporte a canvas no carregamento. Estes relatórios usam só texto e vetores.
      HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as typeof original;
      const p = texto(await gerarSilk({ ...doc, linhas: [] }, "pdf"));
      expect(p.startsWith("%PDF")).toBe(true);
      expect(p.trim().endsWith("%%EOF")).toBe(true);
      expect(p).toContain("Custos de teste");
    } finally {
      HTMLCanvasElement.prototype.getContext = original;
    }
  });
  it("pagina a tabela com 12 colunas e preserva a entrada", async () => {
    const colunas = Array.from({ length: 12 }, (_, i) => "Dado " + i);
    const linhas = Array.from({ length: 100 }, (_, i) => colunas.map((c, j) => (j === 0 ? c : i + j)));
    const antes = JSON.stringify(linhas);
    const p = texto(await gerarSilk({ ...doc, colunas, linhas }, "pdf"));
    expect(p.match(/\/Type\s*\/Page\b/g)?.length).toBeGreaterThan(1);
    expect(JSON.stringify(linhas)).toBe(antes);
  });
  it("o arquivo baixado não expõe a identificação do recorte e libera a URL temporária", async () => {
    const criar = vi.fn(() => "blob:ficticio");
    const revogar = vi.fn();
    const clique = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    vi.stubGlobal("URL", { createObjectURL: criar, revokeObjectURL: revogar });
    vi.useFakeTimers();
    try {
      await exportarSilk(doc, "xlsx");
      expect(clique).toHaveBeenCalledOnce();
      expect((clique.mock.contexts[0] as HTMLAnchorElement).download).toMatch(
        /^Impresilk-RH-\d{4}-\d{2}-\d{2}\.xlsx$/,
      );
      expect(document.querySelector("a[download]")).toBeNull();
      vi.advanceTimersByTime(31_000);
      expect(revogar).toHaveBeenCalledWith("blob:ficticio");
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
      clique.mockRestore();
    }
  });
});
