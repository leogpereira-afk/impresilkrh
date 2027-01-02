import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUp, ChartColumn, GitCompareArrows, History, LayoutGrid, ListChecks, ReceiptText } from "lucide-react";

const secoes = [
  ["resumo", "Resumo", LayoutGrid],
  ["comparar", "Comparativo", GitCompareArrows],
  ["verbas", "Verbas", ListChecks],
  ["graficos", "Gráficos", ChartColumn],
  ["historico", "Histórico", History],
  ["extrato", "Extrato", ReceiptText],
] as const;

// Os atalhos apenas deslocam o foco. Entrar no extrato por aqui mantém os
// filtros, ao contrário da ação explícita de abrir o extrato completo.
export function AtalhosPessoa({ comparar }: { comparar: boolean }) {
  const nav = useRef<HTMLElement>(null);
  const [ativa, marcar] = useState<string>("resumo");
  const itens = secoes.filter(([id]) => comparar || id !== "comparar");

  useLayoutEffect(() => {
    const el = nav.current;
    const ficha = el?.closest<HTMLElement>(".ip-central");
    const pagina = el?.closest<HTMLElement>("#conteudo-rh");
    const filtros = ficha?.querySelector<HTMLElement>(".ip-tools");
    if (!el || !ficha || !pagina || !filtros) return;
    const destinos = Array.from(ficha.querySelectorAll<HTMLElement>("[data-secao-pessoa]"));
    let quadro = 0;
    const atualizar = () => {
      quadro = 0;
      const limite = Math.max(el.getBoundingClientRect().bottom, pagina.getBoundingClientRect().top) + 25;
      let atual = "resumo";
      for (const destino of destinos) {
        if (destino.getBoundingClientRect().top > limite) break;
        atual = destino.dataset.secaoPessoa!;
      }
      if (pagina.scrollTop > 0 && pagina.scrollTop + pagina.clientHeight >= pagina.scrollHeight - 2) atual = "extrato";
      marcar(atual);
    };
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(atualizar);
    };
    const medir = () => {
      const altura = (barra: HTMLElement) => getComputedStyle(barra).position === "sticky" ? barra.offsetHeight : 0;
      const topo = altura(filtros);
      ficha.style.setProperty("--ip-filtros", topo + "px");
      pagina.style.setProperty("--ip-recuo", topo + altura(el) + "px");
      atualizar();
    };
    medir();
    const observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(medir);
    for (const bloco of [el, filtros, ficha]) observador?.observe(bloco);
    pagina.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", medir);
    return () => {
      observador?.disconnect();
      pagina.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", medir);
      if (quadro) cancelAnimationFrame(quadro);
      pagina.style.removeProperty("--ip-recuo");
      ficha.style.removeProperty("--ip-filtros");
    };
  }, [comparar]);

  function ir(id: string) {
    const ficha = nav.current?.closest<HTMLElement>(".ip-central");
    const bloco = id === "inicio" ? ficha : ficha?.querySelector<HTMLElement>('[data-secao-pessoa="' + id + '"]');
    if (!bloco) return;
    if (bloco instanceof HTMLDetailsElement) bloco.open = true;
    const alvo = bloco.querySelector<HTMLElement>("summary, .ip-extrato") ?? bloco;
    const foco = id === "inicio" ? ficha?.querySelector<HTMLElement>(".ip-view [aria-pressed=true]") : alvo;
    foco?.focus({ preventScroll: true });
    bloco.scrollIntoView?.({ block: "start", behavior: "instant" });
  }

  return <nav className="ip-atalhos no-print" ref={nav} aria-label="Seções da ficha financeira">
    <button type="button" onClick={() => ir("inicio")}><ArrowUp size={15} />Início</button>
    <div className="ip-destinos">
      {itens.map(([id, label, Icone]) =>
        <button type="button" key={id} aria-current={ativa === id ? "location" : undefined}
          onClick={() => ir(id)}><Icone size={15} />{label}</button>)}
    </div>
    <select aria-label="Ir para uma seção da ficha" value="" onChange={e => ir(e.target.value)}>
      <option value="" disabled>Ir para uma seção</option>
      {itens.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select>
  </nav>;
}
