import { useLayoutEffect, useRef, type ReactNode } from "react";
import "./BarraFinanceira.css";

export function BarraFinanceira({ aba, children }: { aba: string; children: ReactNode }) {
  const barra = useRef<HTMLDivElement>(null);

  // A altura muda quando chegam os dados ou o teclado diminui a tela.
  useLayoutEffect(() => {
    const el = barra.current;
    const pagina = el?.closest<HTMLElement>("#conteudo-rh");
    if (!el || !pagina) return;
    const medir = () => pagina.style.setProperty("--rh-altura-financeiro", el.offsetHeight + "px");
    medir();
    const observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(medir);
    observador?.observe(el);
    return () => {
      observador?.disconnect();
      pagina.style.removeProperty("--rh-altura-financeiro");
    };
  }, []);

  useLayoutEffect(() => {
    const lista = barra.current?.querySelector<HTMLElement>('[role="tablist"]');
    const ativa = lista?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!lista || !ativa) return;
    // Deslocar só a lista horizontal. A página pode estar abrindo uma âncora.
    const limite = lista.getBoundingClientRect();
    const alvo = ativa.getBoundingClientRect();
    if (alvo.left < limite.left || alvo.right > limite.right) {
      lista.scrollLeft += alvo.left - limite.left - (limite.width - alvo.width) / 2;
    }
  }, [aba]);

  return <div className="rh-barra-financeira" ref={barra}>{children}</div>;
}
