import { somar, type Linha, type porVerba } from "@/lib/analisesSilk";
import { competenciaLabel } from "@/lib/folha";
import { mesValido, type Base } from "@/lib/painelIndividual";
import { Distribuicao, moeda, Painel, titulos, type Tabela } from "./Pecas";

type Props = {
  base: Base;
  dia: boolean;
  periodo: string;
  linhas: Linha[];
  verbas: ReturnType<typeof porVerba>;
  parcial: boolean;
  trocar: (base: Base) => void;
  abrirVerba: (verba: string) => void;
  abrir: (tabela: Tabela) => void;
  verCaixa?: () => void;
};

// As duas leituras usam as mesmas linhas já filtradas dos cartões e dos relatórios.
// A coluna complementar explica a origem do total sem acrescentar nenhum pagamento.
export function ComposicaoFolha({
  base, dia, periodo, linhas, verbas, parcial, trocar, abrirVerba, abrir, verCaixa,
}: Props) {
  const porData = base === "baixa";
  const origem = (p: Linha["itens"][number]["p"]) =>
    (porData ? p.competencia : p.pagoEm?.slice(0, 7)) || "";
  const porMes = new Map<string, number[]>();
  for (const l of linhas) {
    for (const { p, valor } of l.itens) {
      const chave = origem(p);
      if (!porMes.has(chave)) porMes.set(chave, []);
      porMes.get(chave)!.push(valor);
    }
  }
  const quantidade = linhas.reduce((n, l) => n + l.itens.length, 0);
  const total = somar(verbas.map((v) => v.valor));
  const criterio = porData ? "Competência de origem" : "Mês do pagamento";
  return (
    <Painel titulo="Composição da folha">
      <div className="sf-composicao">
        <div className="sf-origem">
          <div className="sf-escolher-base" role="group" aria-label="Base da equipe no painel">
            <button type="button" aria-pressed={porData} onClick={() => trocar("baixa")}>Por pagamento</button>
            <button type="button" aria-pressed={!porData} onClick={() => trocar("competencia")}>Por competência</button>
          </div>
          <div>
            <small>{periodo} · {porData ? "Baixas nas fichas" : "Lançamentos da competência"}{parcial && " · Parcial"}</small>
            <strong>{moeda(total)}</strong>
            <p>{quantidade} {quantidade === 1 ? "lançamento" : "lançamentos"} · {verbas.length} {verbas.length === 1 ? "verba" : "verbas"}</p>
          </div>
          <p className="sf-note">
            {porData ? "Pela data da baixa, inclusive de outras competências." :
              "Pelo vencimento, do dia 16 ao dia 15 seguinte. Para ver o que saiu no mês, escolha Por pagamento."}
            {dia && " Por competência considera o mês inteiro."}
          </p>
          {quantidade > 0 && (
            <div className="sf-cruzamento">
              <h4>{criterio}</h4>
              {Array.from(porMes).sort(([a], [b]) => b.localeCompare(a)).map(([mes, valores]) => {
                const rotulo = mesValido(mes) ? competenciaLabel(mes) : "Sem data";
                return (
                  <button type="button" key={mes} onClick={() => abrir(titulos(
                    linhas.map((l) => ({ ...l, itens: l.itens.filter(({ p }) => origem(p) === mes) })),
                    criterio + " · " + rotulo,
                  ))}>
                    <span>{rotulo} · {valores.length}</span>
                    <b>{moeda(somar(valores))}</b>
                  </button>
                );
              })}
            </div>
          )}
          <p className="sf-note">Inclui encargos lançados em ficha. Reservas estimadas e rateios ficam fora.</p>
          {verCaixa && <button type="button" onClick={verCaixa}>Ver caixa por conta, inclusive despesas coletivas</button>}
        </div>
        <div className="sf-distribuicao">
          <Distribuicao itens={verbas} abrir={abrirVerba} />
        </div>
      </div>
    </Painel>
  );
}
