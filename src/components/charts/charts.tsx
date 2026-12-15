import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";

/* GRÁFICO SEM DADO VIRA UMA LINHA (26/09/2026).
 * Medição das 45 telas do RH: "Clima por setor" e "Risco de saída" com 405px
 * cada, "Média de desempenho por setor" com 247px -- eixos vazios da altura
 * de um gráfico cheio, para dizer que não há nada. Pedido do Léo: "olha o
 * tanto de espaço pra quase nada de informação, vamos compactar".
 * Quando a lista vem vazia ou TODOS os valores são zero, o gráfico não tem o
 * que desenhar: mostra uma linha curta. Valor negativo conta como dado. */
export function temAlgumValor(valores: unknown[]): boolean {
  return valores.some((v) => {
    const n = Number(v);
    return Number.isFinite(n) && n !== 0;
  });
}

/* Lista vazia e "tudo zero" NÃO são a mesma coisa: num mês sem admissão nem
   desligamento, zero É a resposta. A frase padrão diz qual dos dois é. */
export const textoVazio = (qtd: number, texto?: string) =>
  texto ?? (qtd === 0 ? "Sem dados para mostrar." : "Todos os valores estão zerados.");

export function GraficoVazio({ texto = "Sem dados para mostrar." }: { texto?: string }) {
  return (
    <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-3 text-center text-sm text-slate-500">
      {texto}
    </p>
  );
}

type Biblioteca = typeof import("./desenhos");
type Simples = ComponentProps<Biblioteca["BarrasVerticais"]>;
type Duplas = ComponentProps<Biblioteca["BarrasDuplas"]>;

const numero = new Intl.NumberFormat("pt-BR");
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
function valor(n: number, moeda = false) {
  return Number.isFinite(n) ? (moeda ? brl : numero).format(n) : "sem valor";
}

// A ficha abre no resumo, sem importar o Recharts da aba financeira.
// No painel, cards fechados e gráficos fora da tela também podem esperar.
function Grafico({ dados, desenhar }: {
  dados: Simples | Duplas;
  desenhar: (graficos: Biblioteca) => ReactNode;
}) {
  const local = useRef<HTMLDivElement>(null);
  const [graficos, setGraficos] = useState<Biblioteca | null>(null);
  const [erro, setErro] = useState(false);
  const temDados = "serieA" in dados
    ? temAlgumValor(dados.data.flatMap(d => [d.a, d.b]))
    : temAlgumValor(dados.data.map(d => d.valor));

  useEffect(() => {
    if (!temDados || graficos || !local.current) return;
    let ativo = true;
    const carregar = () => {
      import("./desenhos").then(m => { if (ativo) setGraficos(m); })
        .catch(() => { if (ativo) setErro(true); });
    };
    const observador = typeof IntersectionObserver === "undefined" ? null :
      new IntersectionObserver(entradas => {
        if (!entradas.some(e => e.isIntersecting)) return;
        observador?.disconnect();
        carregar();
      }, { rootMargin: "240px 0px" });
    if (observador) observador.observe(local.current);
    else carregar();
    return () => { ativo = false; observador?.disconnect(); };
  }, [temDados, graficos]);

  if (!temDados) return <GraficoVazio texto={textoVazio(dados.data.length, dados.vazio)} />;
  if (graficos) return desenhar(graficos);

  // Impressão antes de rolar e queda da rede ainda permitem consultar os valores.
  const valores = "serieA" in dados
    ? dados.data.map(d => d.nome + ": " + dados.serieA.nome + " " + valor(d.a) + ", " + dados.serieB.nome + " " + valor(d.b))
    : dados.data.map(d => d.nome + ": " + valor(d.valor, dados.moeda));
  // O navegador pode conservar a falha de um módulo até a página ser reaberta.
  // Não recarregar automaticamente e arriscar perder uma edição em andamento.
  if (erro) return (
    <div className="space-y-2 text-sm">
      <p role="status" className="text-slate-600 print:hidden">O gráfico não carregou. Consulte os valores abaixo.</p>
      <ul className="divide-y divide-slate-100">
        {valores.map((linha, i) => (
          <li key={i} className="py-1">
            {dados.onItemClick
              ? <button type="button" className="min-h-10 text-left text-brand underline" onClick={() => dados.onItemClick?.(dados.data[i].nome)}>{linha}</button>
              : linha}
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div ref={local} className="text-sm text-slate-600">
      <div role="status" className="grid place-items-center print:hidden" style={{height: dados.altura ?? 260}}>Carregando gráfico…</div>
      <p className="sr-only print:not-sr-only">{valores.join(" · ")}</p>
    </div>
  );
}

export function BarrasVerticais(props: Simples) {
  return <Grafico dados={props} desenhar={g => <g.BarrasVerticais {...props} />} />;
}
export function BarrasDuplas(props: Duplas) {
  return <Grafico dados={props} desenhar={g => <g.BarrasDuplas {...props} />} />;
}
export function BarrasColoridas(props: ComponentProps<Biblioteca["BarrasColoridas"]>) {
  return <Grafico dados={props} desenhar={g => <g.BarrasColoridas {...props} />} />;
}
export function Rosca(props: ComponentProps<Biblioteca["Rosca"]>) {
  return <Grafico dados={props} desenhar={g => <g.Rosca {...props} />} />;
}
