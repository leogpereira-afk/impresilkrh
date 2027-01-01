import { useMemo, useState } from "react";
import { compLabel } from "@/lib/custos";
import { formatBRL, formatDate } from "@/lib/format";
import { exportarSilk } from "@/lib/saidaSilk";
import type { MesCaixa } from "@/lib/totalEmpresa";
import { abrirAno, type ParcelaCaixa } from "./adicionaisCaixa";

const brl = (n: number) => formatBRL(n / 100);

export function VerbasDoAno({ meses, ano }: { meses: MesCaixa[]; ano: string }) {
  const [erro, avisar] = useState(false);
  const [selecao, escolher] = useState("");
  const { lidos, linhas, grupos, total, pendente, diferenca, comPlano } = useMemo(() => abrirAno(meses), [meses]);
  const atual = grupos.find((g) => g.chave === selecao);
  if (!grupos.length) return null;
  const recorte = linhas.filter((l) => !atual || l.chave === atual.chave);
  const nota = comPlano
    ? "As categorias do plano por pagamento já compõem o total. Os títulos servem para conferência. Meses sem a abertura do plano usam as verbas disponíveis."
    : "O ano reúne as baixas da conta 2.1.14 e separa a diferença para o plano. Os valores já fazem parte do caixa.";
  const baixar = async (formato: "pdf" | "xlsx") => {
    avisar(false);
    try {
      await exportarSilk(
        {
          titulo: "Adicionais por verba",
          periodo: ano + " · " + lidos + " de 12 meses com composição",
          filtros: atual?.nome ?? "Todas as verbas",
          origem: "Caixa do Mubisys e fichas do RH · conta 2.1.14",
          ressalvas: [
            nota,
            "Diferenças do plano não são novos pagamentos. Valores a conferir mantêm a classificação de origem.",
          ],
          colunas: ["Mês", "Verba", "Corte", "Baixas", "Valor (R$)", "Situação"],
          linhas: recorte.map((l) => [
            compLabel(l.mes),
            l.nome,
            formatDate(l.ate),
            String(l.baixas.length),
            l.centavos / 100,
            situacao(l),
          ]),
          resumo: [["Total da seleção", brl(atual?.centavos ?? total)]],
        },
        formato,
      );
    } catch {
      avisar(true);
    }
  };
  return (
    <details className="gc-ano-verbas">
      <summary>
        Adicionais de {ano} por verba · 2.1.14 em revisão · {brl(total)} · {lidos} de 12 meses com composição
      </summary>
      <p>
        {nota} A ficha só detalha uma baixa com título único, datas e valor coincidentes. O número da subconta
        pode mudar de significado. Nas baixas sem ficha, o nome do plano de vencimentos é uma pista quando mês,
        subconta e soma coincidem. O vínculo continua pendente.
      </p>
      <div className="gc-row gc-between">
        <strong>
          {comPlano ? "Total do ano · " + brl(total) + " · Em revisão" : <>{brl(total - pendente - diferenca)} identificados · {brl(pendente)} a conferir · {brl(diferenca)} de
          diferença líquida</>}
        </strong>
        <div className="gc-row">
          <button className="gc-link" type="button" onClick={() => void baixar("pdf")}>
            Salvar PDF
          </button>
          <button className="gc-link" type="button" onClick={() => void baixar("xlsx")}>
            Excel
          </button>
        </div>
      </div>
      {erro && <p role="alert">Não foi possível exportar. Tente novamente.</p>}
      <div className="gc-linhas-caixa">
        {grupos.map((g) => (
          <button
            key={g.chave}
            type="button"
            aria-pressed={atual === g}
            data-revisao={g.revisar}
            onClick={() => escolher(atual === g ? "" : g.chave)}
          >
            <span>{g.nome}</span>
            <b>{brl(g.centavos)}</b>
            <small>
              {g.chave.startsWith("2.1.14.") ? g.chave + " · " + situacao(g) : g.chave === "saldo"
                ? "Sem baixa atribuída"
                : g.baixas.length === 1
                  ? "1 baixa"
                  : g.baixas.length + " baixas"}
            </small>
          </button>
        ))}
      </div>
      <div className="gc-row gc-between">
        <strong>
          {atual?.nome ?? "Todas as verbas"} · {brl(atual?.centavos ?? total)}
        </strong>
        {atual && (
          <button type="button" className="gc-link" onClick={() => escolher("")}>
            Mostrar todas
          </button>
        )}
      </div>
      <div className="gc-over gc-titulos">
        <table className="gc-table">
          <thead>
            <tr>
              <th>Mês</th>
              <th>Verba e títulos</th>
              <th>Corte</th>
              <th>Baixas</th>
              <th>Valor</th>
            </tr>
          </thead>
          <tbody>
            {recorte.map((g) => (
              <tr key={g.mes + g.chave}>
                <td>{compLabel(g.mes)}</td>
                <td>
                  {g.baixas.length ? (
                    <details>
                      <summary>
                        {g.nome} · {situacao(g)}
                      </summary>
                      {g.baixas.map((l) => (
                        <p key={l.id + ":" + l.dia}>
                          Título {l.id} · {l.codigo} · {formatDate(l.dia)} · {brl(l.centavos)} · {l.situacao}
                          {l.tipoFicha ? " · RH · " + l.tipoFicha : ""}
                        </p>
                      ))}
                    </details>
                  ) : (
                    g.nome + " · " + situacao(g)
                  )}
                </td>
                <td>{formatDate(g.ate)}</td>
                <td>{g.baixas.length}</td>
                <td>{brl(g.centavos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
function situacao(g: ParcelaCaixa) {
  if (g.chave === "saldo") return "Diferença";
  if (g.diferenca === null) return "Sem leitura no corte";
  if (g.diferenca) return "Plano menos baixas " + brl(g.diferenca);
  if (g.chave === "posterior") return "Após o corte";
  if (g.chave.startsWith("2.1.14.")) return g.revisar ? "Revisar vínculo ou verba" : "Plano do Mubi";
  if (g.revisar) return "A conferir";
  const n = g.baixas.filter((l) => l.tipoFicha).length;
  return n === 0 ? "Mubi" : n === g.baixas.length ? "Ficha do RH" : "Mubi e RH";
}
