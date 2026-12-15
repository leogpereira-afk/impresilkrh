import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.doUnmock("./ColaboradorFicha");
  vi.resetModules();
});

describe("Código da ficha", () => {
  it("não importa a tela ao carregar a rota e compartilha a antecipação sem montar a ficha", async () => {
    const tela = vi.fn();
    const importar = vi.fn(() => ({ default: tela }));
    vi.doMock("./ColaboradorFicha", importar);
    const { adiantarCodigoFicha, carregarFicha } = await import("./carregarFicha");
    expect(importar).not.toHaveBeenCalled();
    adiantarCodigoFicha();
    adiantarCodigoFicha();
    expect((await carregarFicha()).default).toBe(tela);
    expect(importar).toHaveBeenCalledTimes(1);
    expect(tela).not.toHaveBeenCalled();
  });

  it("conserva a tentativa da navegação quando a antecipação falha depois do clique", async () => {
    let recusar!: (erro: Error) => void;
    let iniciou!: () => void;
    const carregando = new Promise<void>(ok => { iniciou = ok; });
    vi.doMock("./ColaboradorFicha", () => new Promise((_, erro) => { recusar = erro; iniciou(); }));
    const { adiantarCodigoFicha, carregarFicha } = await import("./carregarFicha");
    adiantarCodigoFicha();
    await carregando;
    const navegacao = carregarFicha();
    const tela = vi.fn();
    vi.doMock("./ColaboradorFicha", () => ({ default: tela }));
    recusar(new Error("Interrupção simulada"));
    expect((await navegacao).default).toBe(tela);
  });
});
