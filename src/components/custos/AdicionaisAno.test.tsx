import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { Colaborador, Pagamento } from "@/data/types";
import { AdicionaisAno } from "./AdicionaisAno";
import { supabase } from "@/lib/supabase";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: vi.fn(() => ({
      abortSignal: async () => ({
        data: [
          {
            mes: "2026-01",
            estado: "concluida",
            dados: {
              ate: "2026-01-31",
              em: "2026-02-01T08:00:00Z",
              linhas: [
                {
                  id: "81",
                  dia: "2026-01-30",
                  codigo: "2.1.14.4",
                  verba: "extra",
                  centavos: 1234,
                  dre: false,
                  vencimento: "2026-01-31",
                },
              ],
            },
          },
        ],
        error: null,
      }),
    })),
  },
}));

it("abre as baixas por mês e só dispara a conferência de folha por ação explícita", async () => {
  const el = document.createElement("div"), root = createRoot(el), conferir = vi.fn(), previa = vi.fn();
  try {
    await act(async () =>
      root.render(<AdicionaisAno sessao="teste" hoje="2026-12-03" pagamentos={[]} ocupado={false} conferir={conferir} previaDosMeses={previa} />)
    );
    expect(supabase?.rpc).toHaveBeenCalledWith("rh_adicionais_ano", { p_ano: 2026 });
    expect(el.textContent).toContain("12,34");
    expect(el.textContent).toContain("Sem título na equipe");
    expect(el.textContent).toContain("Dezembro");
    expect(el.textContent).toContain("Sem leitura");
    const botoes = () => Array.from(el.querySelectorAll("button"));
    const clicar = (nome: string) => act(async () => {
      botoes().find(b => b.textContent?.startsWith(nome))!.click();
    });
    await clicar("Verba diferente");
    expect(el.textContent).toContain("Nenhuma baixa com estes filtros");
    expect(previa).not.toHaveBeenCalled();
    await clicar("Sem título no RH");
    expect(el.querySelector('#titulos-adicionais [role="status"]')?.textContent).toContain("1 título no filtro");
    expect(el.textContent).toContain("meses inteiros");
    expect(previa).not.toHaveBeenCalled();
    await clicar("Abrir prévia de 1 competência");
    expect(previa).toHaveBeenCalledWith(["2026-01"]);
    await act(async () => botoes().find((b) => b.textContent === "Janeiro")!.click());
    expect(el.querySelector('#titulos-adicionais [aria-pressed="true"]')?.textContent).toBe("Todos os motivos");
    expect(conferir).not.toHaveBeenCalled();
    await act(async () => botoes().find((b) => b.textContent?.includes("Conferir Jan"))!.click());
    expect(conferir).toHaveBeenCalledWith("2026-01");
    const escopo = el.querySelector('[aria-label="Escopo dos adicionais"]') as HTMLSelectElement;
    await act(async () => {
      escopo.value = "dre";
      escopo.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(el.textContent).not.toContain("12,34");
  } finally {
    await act(async () => root.unmount());
  }
});

const ficha: Colaborador = {
  id: "ficticia-a", nome: "Pessoa Exemplo", idPessoa: String(41).padStart(6, "0"),
  fotoDataUrl: "data:image/png;base64,Zm90bw==",
};
const homonimo: Colaborador = {
  id: "ficticia-b", nome: ficha.nome, idPessoa: String(42).padStart(6, "0"),
};
const pago: Pagamento = {
  id: "mubi-81", idMubi: "81", colaboradorId: ficha.id, casadoPor: "id", tipo: "Horas Extras",
  competencia: "2026-01", statusErp: "PAGO", dataPagamento: "2026-01-31", pagoEm: "2026-01-30", valor: 12.34,
};

function consulta() {
  const el = document.createElement("div"), root = createRoot(el);
  return {
    async render(pagamentos: Pagamento[], colaboradores = [homonimo, ficha]) {
      await act(async () => root.render(
        <AdicionaisAno sessao="teste" hoje="2026-12-03" pagamentos={pagamentos} colaboradores={colaboradores}
          ocupado={false} conferir={vi.fn()} />
      ));
      return el.querySelector("#titulos-adicionais tbody tr")!;
    },
    fechar: () => act(async () => root.unmount()),
  };
}

it("mostra a foto e o ID da ficha vinculada ao título e mantém os honorários detalhados em uma só linha", async () => {
  const tela = consulta();
  try {
    const linha = await tela.render([{ ...pago, tipo: "Honorários adicionais", descricao: "2.1.14-Honorários adicionais" }]);
    expect(linha.textContent).toContain("Detalhado pelo Mubi");
    expect(linha.textContent).toContain(ficha.nome);
    expect(linha.textContent).toContain("ID " + ficha.idPessoa);
    expect(linha.textContent).not.toContain(homonimo.idPessoa);
    expect(linha.querySelector("img")?.getAttribute("src")).toBe(ficha.fotoDataUrl);
    expect(linha.parentElement?.children).toHaveLength(1);
    const semFoto = await tela.render([{ ...pago, colaboradorId: homonimo.id, casadoPor: "titulo" }]);
    expect(semFoto.textContent).toContain("ID " + homonimo.idPessoa);
    expect(semFoto.textContent).toContain("PE");
    expect(semFoto.querySelector("img")).toBeNull();
  } finally {
    await tela.fechar();
  }
});

it("preserva o valor sem revelar a ficha quando o título ou o vínculo não são seguros", async () => {
  const tela = consulta();
  try {
    await tela.render([pago]);
    const casos: [Pagamento[], Colaborador[]?][] = [
      [[{ ...pago, valor: 99 }]],
      [[pago, { ...pago, colaboradorId: homonimo.id }]],
      [[{ ...pago, casadoPor: "nome" }]],
      [[{ ...pago, casadoPor: "descricao" }]],
      [[{ ...pago, casadoPor: undefined }]],
      [[{ ...pago, id: "mubi-82" }]],
      [[{ ...pago, manual: true }]],
      [[pago], [homonimo]],
      [[pago], [{ ...ficha, ehDirecao: true }]],
      [[pago], [ficha, { ...homonimo, id: ficha.id }]],
    ];
    for (const [pagamentos, colaboradores] of casos) {
      const linha = await tela.render(pagamentos, colaboradores);
      expect(linha.textContent).toContain("Pessoa a conferir");
      expect(linha.textContent).toContain("12,34");
      expect(linha.textContent).not.toContain(ficha.nome);
      expect(linha.textContent).not.toContain(ficha.idPessoa);
      expect(linha.querySelector("img")).toBeNull();
    }
  } finally {
    await tela.fechar();
  }
});
