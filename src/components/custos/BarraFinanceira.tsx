import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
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

// As setas deslocam só a faixa, sem trocar de área nem disparar uma consulta.
export function AbasFinanceiras({ children }: { children: ReactNode }) {
  const faixa = useRef<HTMLDivElement>(null);
  const [extremos, definir] = useState({ antes: false, depois: false });
  useLayoutEffect(() => {
    const el = faixa.current;
    const lista = el?.querySelector<HTMLElement>('[role="tablist"]');
    if (!el || !lista) return;
    const medir = () => {
      // Comparar com a largura sem as setas evita que elas causem a própria rolagem.
      const excede = lista.scrollWidth > el.clientWidth + 1;
      const antes = excede && lista.scrollLeft > 1;
      const depois = excede && lista.scrollLeft + lista.clientWidth < lista.scrollWidth - 1;
      definir(ant => ant.antes === antes && ant.depois === depois ? ant : { antes, depois });
    };
    medir();
    const observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(medir);
    observador?.observe(el);
    observador?.observe(lista);
    for (const aba of lista.children) observador?.observe(aba);
    lista.addEventListener("scroll", medir, { passive: true });
    return () => {
      observador?.disconnect();
      lista.removeEventListener("scroll", medir);
    };
  }, []);
  const mover = (sentido: number) => {
    const lista = faixa.current?.querySelector<HTMLElement>('[role="tablist"]');
    if (lista) lista.scrollLeft += sentido * Math.max(1, lista.clientWidth - 40);
  };
  const mostrar = extremos.antes || extremos.depois;
  return <div ref={faixa} className="fin-abas">
    {mostrar && <button type="button" className="no-print" disabled={!extremos.antes}
      aria-label="Mostrar abas à esquerda" onClick={() => mover(-1)}><ChevronLeft size={18}/></button>}
    {children}
    {mostrar && <button type="button" className="no-print" disabled={!extremos.depois}
      aria-label="Mostrar abas à direita" onClick={() => mover(1)}><ChevronRight size={18}/></button>}
  </div>;
}
