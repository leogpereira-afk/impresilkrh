import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { it, expect, vi } from "vitest";
import type { Colaborador, Pagamento } from "@/data/types";
import * as mubi from "@/lib/mubiPagamentos";
import * as revisao from "@/lib/revisarDivergencias";
import { DivergenciasFinanceiras } from "./DivergenciasFinanceiras";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
it("exige consulta completa, escolha e confirmação separadas. Cancelar não grava", async () => {
  const el = document.createElement("div");
  document.body.append(el);
  const root = createRoot(el);
  const c = { id: "a", nome: "Pessoa Teste", cpf: "123" + "456" + "78901" } as Colaborador;
  const p: Pagamento = {
    id: "x",
    colaboradorId: "a",
    competencia: "2026-03",
    dataPagamento: "2026-03-24",
    pagoEm: "2026-03-24",
    tipo: "Outros",
    valor: 37,
    idMubi: "25",
    statusErp: "PAGO",
    descricao: "Hora extra · Honorários Adicionais",
  };
  const l: mubi.LinhaMubi = {
    idMubi: "25",
    nome: c.nome,
    ehColaborador: true,
    cpfCnpj: null,
    planoContas: "Adicionais e serviços",
    tipo: "Outros",
    descricao: "Hora extra",
    valor: 37,
    dataVencimento: p.dataPagamento,
    dataPagamento: p.pagoEm!,
    status: "Pago",
    formaPagamento: "",
    centroCusto: "",
  };
  const consulta = {
    linhas: [l],
    buscadoEm: "",
    competenciasLidas: [p.competencia],
    truncado: false,
    falhas: [],
    contasForaDaFolha: [],
    contasForaOmitidas: 0,
    idsForaDaFolha: [],
    naoPagas: [],
  };
  const buscar = vi
    .spyOn(mubi, "buscarHistoricoMubi")
    .mockResolvedValueOnce({ ...consulta, truncado: true })
    .mockResolvedValue(consulta);
  const aplicar = vi.spyOn(revisao, "aplicarRevisao").mockResolvedValue(1);
  const clicar = async (t: string) =>
    await act(async () => {
      Array.from(document.querySelectorAll("button"))
        .find((b) => b.textContent === t)!
        .click();
    });
  const escolha = () => el.querySelector<HTMLInputElement>('[aria-label="Revisar título 25"]');
  try {
    act(() =>
      root.render(
        <MemoryRouter>
          <DivergenciasFinanceiras
            fonte={{
              colaboradores: [c],
              pagamentos: [],
              todos: [p],
              nomeArea: () => "",
              nomeCargo: () => "",
              nomeStatus: () => "",
              parcial: () => true,
            }}
            comp={p.competencia}
            regras={{}}
            historico={[]}
            ocupado={false}
          />
        </MemoryRouter>,
      ),
    );
    expect(escolha()).toBeNull();
    await clicar("Comparar com o Mubisys");
    expect(escolha()).toBeNull();
    expect(el.textContent).toContain("Leitura incompleta");
    await clicar("Comparar com o Mubisys");
    expect(escolha()?.checked).toBe(false);
    act(() => escolha()!.click());
    await clicar("Revisar 1 alteração");
    await clicar("Voltar");
    expect(aplicar).not.toHaveBeenCalled();
    await clicar("Revisar 1 alteração");
    await clicar("Confirmar 1 alteração");
    expect(aplicar).toHaveBeenCalledTimes(1);
    expect(aplicar.mock.calls[0][1]).toEqual([
      { p, destino: "Horas Extras", arquivar: false, conta: l.planoContas },
    ]);
    expect(buscar).toHaveBeenCalledTimes(2);
  } finally {
    act(() => root.unmount());
    el.remove();
    vi.restoreAllMocks();
  }
});
