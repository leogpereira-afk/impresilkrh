/** Recorte de leitura já autorizado, montado pela tela. Sem consulta nem persistência. */
export type RelatorioSilk = {
  titulo: string;
  periodo: string;
  filtros: string;
  origem: string;
  ressalvas: string[];
  colunas: string[];
  linhas: (string | number | null)[][];
  resumo?: [string, string][];
};

type Formato = "pdf" | "xlsx";
type Valor = RelatorioSilk["linhas"][number][number];
const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const unidadeInteira = (coluna: string) =>
  /^(qtd\.?|quantidade|pessoas|pagos|quadro|colaboradores|dias|meses|títulos|registros|lançamentos|admissões|desligamentos)$/i.test(
    coluna.trim(),
  );
const dataLocal = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  }).format(d) + " (Brasília)";

function contexto(doc: RelatorioSilk, agora: Date): [string, string][] {
  return [
    ["Período", doc.periodo],
    ["Filtros", doc.filtros || "Todos"],
    ["Origem", doc.origem],
    ["Gerado em", dataLocal(agora)],
    ["Registros", inteiro.format(doc.linhas.length)],
    ...(doc.resumo || []),
    ...doc.ressalvas.map((s): [string, string] => ["Atenção", s]),
    ["Leitura", "Traço ou célula vazia indica dado indisponível. Zero indica valor registrado."],
  ];
}

function validar(doc: RelatorioSilk) {
  if (!doc.colunas.length || doc.colunas.some((h) => !h.trim()))
    throw new Error("Informe os cabeçalhos da tabela.");
  if (doc.linhas.some((l) => l.length !== doc.colunas.length))
    throw new Error("Há linhas com quantidade de colunas diferente do cabeçalho.");
  if (doc.linhas.some((l) => l.some((v) => v !== null && typeof v !== "string" && !Number.isFinite(v))))
    throw new Error("O relatório contém um valor inválido.");
}
function textoPdf(s: string) {
  // Helvetica do PDF trabalha com WinAnsi. Mantém os acentos do português.
  return s
    .replace(/[\u202f\u00a0]/g, " ")
    .replace(/[→➜]/gu, ">")
    .replace(/[−–—]/gu, "-")
    .replace(/…/g, "...")
    .replace(/•/g, "·")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\n\r\x20-\x7e\xa0-\xff]/gu, " ");
}
function mostrar(v: Valor, h: string) {
  return v === null
    ? "-"
    : typeof v === "number"
      ? (unidadeInteira(h) && Number.isInteger(v) ? inteiro : decimal).format(v)
      : textoPdf(v);
}

async function pdf(doc: RelatorioSilk, dados: [string, string][]) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const grande = doc.colunas.length > 5;
  const p = new jsPDF({
    unit: "pt",
    format: doc.colunas.length > 10 ? "a3" : "a4",
    orientation: grande ? "landscape" : "portrait",
    compress: true,
  });
  const l = p.internal.pageSize.getWidth(),
    h = p.internal.pageSize.getHeight();
  const margem = { top: 88, left: 30, right: 30, bottom: 46 };
  const marinho = "#15324a",
    verde = "#087c78";
  p.setProperties({ title: textoPdf(doc.titulo), author: "Impresilk", subject: "Financeiro do RH" });
  p.setFont("helvetica", "bold").setFontSize(17);
  const titulo = textoPdf(doc.titulo);
  const longo = p.getTextWidth(titulo) > l - 64;
  const cabecalho = longo ? [["Relatório", titulo], ...dados] : dados;
  autoTable(p, {
    margin: margem,
    startY: margem.top,
    theme: "plain",
    body: cabecalho.map(([k, v]) => [textoPdf(k), textoPdf(v)]),
    styles: {
      textColor: marinho,
      fontSize: 9,
      cellPadding: { vertical: 4, horizontal: 7 },
      overflow: "linebreak",
    },
    columnStyles: { 0: { cellWidth: 155, fontStyle: "bold", textColor: verde } },
    alternateRowStyles: { fillColor: "#f1f6fa" },
    didParseCell({ row, cell }) {
      if (cabecalho[row.index][0] === "Atenção") {
        cell.styles.textColor = "#854c0b";
        cell.styles.fillColor = "#fff5e4";
      }
    },
  });
  const numericas = doc.colunas.map((_, j) => doc.linhas.some((linha) => typeof linha[j] === "number"));
  autoTable(p, {
    margin: margem,
    theme: "plain",
    showHead: "everyPage",
    rowPageBreak: "avoid",
    head: [doc.colunas.map(textoPdf)],
    body: doc.linhas.length
      ? doc.linhas.map((linha) => linha.map((v, i) => mostrar(v, doc.colunas[i])))
      : [[{ content: "Sem registros no período.", colSpan: doc.colunas.length }]],
    styles: {
      fontSize: grande ? 8.5 : 9,
      textColor: marinho,
      cellPadding: 5,
      valign: "middle",
      overflow: "linebreak",
      minCellWidth: 42,
    },
    headStyles: { fillColor: marinho, textColor: "#ffffff", fontStyle: "bold", cellPadding: 6 },
    alternateRowStyles: { fillColor: "#f1f6fa" },
    horizontalPageBreak: doc.colunas.length > 14,
    didParseCell({ column, cell }) {
      if (numericas[column.index]) {
        cell.styles.halign = "right";
        cell.styles.minCellWidth = 66;
      }
    },
  });
  const total = p.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    p.setPage(i);
    p.setFillColor(marinho).rect(0, 0, l, 70, "F");
    p.setFillColor("#44c5bb").rect(30, 17, 3, 37, "F");
    p.setFont("helvetica", "bold")
      .setFontSize(9)
      .setTextColor("#a4e7df")
      .text("IMPRESILK     /     FINANCEIRO DO RH", 43, 25);
    p.setFontSize(17)
      .setTextColor("#ffffff")
      .text(longo ? "Relatório de pessoal" : titulo, 43, 49);
    p.setDrawColor("#dce5ee").line(30, h - 36, l - 30, h - 36);
    p.setFont("helvetica", "normal")
      .setFontSize(8.5)
      .setTextColor("#4d6377")
      .text("Uso interno   ·   Dados de acesso restrito", 30, h - 21)
      .text("Página " + i + " de " + total, l - 30, h - 21, { align: "right" });
  }
  return new Uint8Array(p.output("arraybuffer"));
}

const ss = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const pacote = "http://schemas.openxmlformats.org/package/2006/relationships";
function letra(i: number): string {
  let s = "";
  for (let n = i + 1; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
function escapar(s: string) {
  if (s.length > 32767) throw new Error("Uma célula ultrapassa o limite do Excel. Use PDF para este recorte.");
  return s
    .replace(/_(?=x[\da-f]{4}_)/gi, "_x005F_")
    .replace(/[^\t\n\r\x20-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\r/g, "&#13;");
}

const estilos = `<styleSheet xmlns="${ss}">
  <fonts count="2">
    <font><sz val="11"/><color rgb="FF15324A"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF15324A"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF087C78"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="5">
    ${[
      [0, 0, 0],
      [1, 2, 0],
      [1, 3, 0],
      [0, 0, 4],
      [0, 0, 3],
    ]
      .map(
        ([fonte, fundo, n]) =>
          `<xf fontId="${fonte}" fillId="${fundo}" numFmtId="${n}" borderId="0" xfId="0" applyFill="1" applyFont="1" applyAlignment="1" applyNumberFormat="1"><alignment vertical="center" wrapText="1"/></xf>`,
      )
      .join("")}
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function folha(cab: string[], linhas: Valor[][], principal: boolean) {
  if (linhas.length > 1048575 || cab.length > 16384)
    throw new Error("Recorte maior que o limite de uma planilha do Excel.");
  const fim = letra(cab.length - 1) + (linhas.length + 1);
  const cols = cab.map((h, j) => {
    const largura = principal
      ? Math.min(
          48,
          linhas.reduce((w, r) => Math.max(w, String(r[j] ?? "").length + 3), Math.max(18, h.length + 6)),
        )
      : j
        ? 85
        : 33;
    return `<col min="${j + 1}" max="${j + 1}" width="${largura}" customWidth="1"/>`;
  });
  function linha(r: Valor[], n: number) {
    const celulas = r.map((v, i) => {
      const ref = letra(i) + n;
      if (v == null) return `<c r="${ref}"/>`;
      if (typeof v === "number")
        return `<c r="${ref}" s="${unidadeInteira(cab[i]) && Number.isInteger(v) ? 4 : 3}"><v>${v}</v></c>`;
      // Texto literal, inclusive se vier do ERP e começar por '=', '+', '-' ou '@'.
      const estilo = n === 1 ? 1 : !principal && i === 0 ? 2 : 0;
      return `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${escapar(v)}</t></is></c>`;
    });
    return `<row r="${n}"${n === 1 ? ' ht="32" customHeight="1"' : ""}>${celulas.join("")}</row>`;
  }
  return `<worksheet xmlns="${ss}">
    <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
    <dimension ref="A1:${fim}"/>
    <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
    <cols>${cols.join("")}</cols>
    <sheetData>${linha(cab, 1)}${linhas.map((l, i) => linha(l, i + 2)).join("")}</sheetData>
    ${principal ? `<autoFilter ref="A1:${fim}"/>` : ""}
    <pageSetup orientation="${cab.length > 5 ? "landscape" : "portrait"}" fitToWidth="1" fitToHeight="0" paperSize="9"/>
    <headerFooter><oddFooter>&amp;LImpresilk | Financeiro do RH&amp;RPágina &amp;P de &amp;N</oddFooter></headerFooter>
  </worksheet>`;
}

async function xlsx(doc: RelatorioSilk, dados: [string, string][]) {
  const { strToU8, zipSync } = await import("fflate");
  const documento = (s: string) => strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s);
  const tipo = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const vinculos = (pares: [string, string][]) =>
    documento(
      `<Relationships xmlns="${pacote}">${pares
        .map(([t, destino], i) => `<Relationship Id="rId${i + 1}" Type="${rel}/${t}" Target="${destino}"/>`)
        .join("")}</Relationships>`,
    );
  return zipSync(
    {
      "[Content_Types].xml":
        documento(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="${tipo}sheet.main+xml"/>
      <Override PartName="/xl/styles.xml" ContentType="${tipo}styles+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipo}worksheet+xml"/>
      <Override PartName="/xl/worksheets/sheet2.xml" ContentType="${tipo}worksheet+xml"/>
    </Types>`),
      "_rels/.rels": vinculos([["officeDocument", "xl/workbook.xml"]]),
      "xl/workbook.xml": documento(`<workbook xmlns="${ss}" xmlns:r="${rel}"><sheets>
      <sheet name="Dados" sheetId="1" r:id="rId1"/><sheet name="Contexto" sheetId="2" r:id="rId2"/>
    </sheets></workbook>`),
      "xl/_rels/workbook.xml.rels": vinculos([
        ["worksheet", "worksheets/sheet1.xml"],
        ["worksheet", "worksheets/sheet2.xml"],
        ["styles", "styles.xml"],
      ]),
      "xl/styles.xml": documento(estilos),
      "xl/worksheets/sheet1.xml": documento(folha(doc.colunas, doc.linhas, true)),
      "xl/worksheets/sheet2.xml": documento(
        folha(["Impresilk", "Financeiro do RH"], [["Relatório", doc.titulo], ...dados], false),
      ),
    },
    { level: 4 },
  );
}

export async function gerarSilk(doc: RelatorioSilk, formato: Formato): Promise<Uint8Array> {
  validar(doc);
  const dados = contexto(doc, new Date());
  return formato === "pdf" ? pdf(doc, dados) : xlsx(doc, dados);
}

export async function exportarSilk(doc: RelatorioSilk, formato: Formato): Promise<void> {
  const bruto = await gerarSilk(doc, formato);
  const type =
    formato === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const url = URL.createObjectURL(new Blob([new Uint8Array(bruto)], { type }));
  const a = document.createElement("a");
  a.href = url;
  // Não levar nomes, IDs de pessoas ou valores para o histórico de arquivos.
  const data = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  a.download = "Impresilk-RH-" + data + "." + formato;
  try {
    document.body.appendChild(a);
    a.click();
  } finally {
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}
