import { useState } from "react";
import { categoriasDoPlano, baixasDaConta, detalhesAdicionais, nomeBaixa } from "../adicionaisCaixa";
import { cent, brlCent, decompor, somar, type CaixaBI } from "@/lib/analisesSilk";
import { competenciaLabel } from "@/lib/folha";
import { formatDate } from "@/lib/format";
import { Grade, Painel, Evolucao, contaNome, moeda, type Tabela, type Baixar } from "./Pecas";

export const categoriasCaixa = ["Salários e adiantamentos", "Adicionais", "Demais despesas"];
export function contasCaixa(meses: CaixaBI[], categoria = "", abrir?: (t: Tabela) => void): Tabela {
  const contas = meses
    .flatMap((m) =>
      decompor(m).contas.map((a) => {
        const cat = categoriasCaixa[["2.1.4", "2.1.5"].includes(a.codigo) ? 0 : a.codigo === "2.1.14" ? 1 : 2];
        return { m, cat, codigo: a.codigo, valor: a.valor };
      }),
    )
    .filter((l) => !categoria || l.cat === categoria)
    .sort((a, b) => b.valor - a.valor);
  const linhas: Tabela["linhas"] = [];
  const destinos: (() => Tabela)[] = [];
  const detalhar = contas.some((a) => a.codigo === "2.1.14");
  for (const { m, codigo, cat, valor } of contas) {
    const corte = formatDate(m.base?.ate);
    const baixas = codigo === "2.1.14" ? baixasDaConta(m, codigo) : m.baixas;
    const detalhes = codigo === "2.1.14" ? detalhesAdicionais(baixas, cent(valor)) : null;
    const categorias = detalhes && m.base ? categoriasDoPlano(m, cent(valor), m.base.ate) : null;
    const saldo = detalhes?.diferenca;
    const aviso = !detalhes ? "" : saldo == null ? " · Sem baixas no corte"
      : saldo !== 0 ? " · Conta menos baixas " + moeda(saldo / 100) : " · " + baixas.length + (baixas.length === 1 ? " baixa" : " baixas");
    linhas.push([m.mes, contaNome(codigo), cat + (detalhes ? " · Em revisão" : "") + aviso, corte, valor, ...(detalhar ? [null] : [])]);
    destinos.push(() => verBaixas([{ ...m, baixas }], codigo));
    if (categorias) {
      for (const g of categorias) {
        const nome = g.chave.startsWith("2.1.14.") ? g.chave + " · " + g.nome : g.nome;
        linhas.push([m.mes, nome, g.revisar ? "Em revisão" : "Plano do Mubi", corte, null, g.centavos / 100]);
        destinos.push(() => ({ ...verBaixas([{ ...m, baixas: g.baixas }]), titulo: "Baixas · " + nome }));
      }
      continue;
    }
    for (const grupo of detalhes?.verbas ?? []) {
      const n = grupo.baixas.length;
      linhas.push([m.mes, grupo.nome, "Adicionais · " + n + (n === 1 ? " baixa" : " baixas"), corte, null, grupo.centavos / 100]);
      destinos.push(() => ({
        ...verBaixas([{ ...m, baixas: grupo.baixas }]),
        titulo: "Baixas · " + grupo.nome,
      }));
    }
  }
  return {
    titulo: categoria || "Composição do caixa",
    colunas: ["Mês", "Conta", "Grupo", "Corte", "Valor (R$)", ...(detalhar ? ["Detalhe (R$)"] : [])],
    linhas,
    selecionar: abrir ? (i) => abrir(destinos[i]()) : undefined,
    nota: "Total das contas " + moeda(somar(contas.map((l) => l.valor))) +
      ". O plano pode incluir itens agrupados sem título individual." +
      (detalhar ? " Some apenas a coluna Valor. Detalhe abre a conta 2.1.14 por categoria do plano ou pelas baixas disponíveis. (RH) indica a verba na ficha confirmada." : ""),
  };
}
export function verBaixas(meses: CaixaBI[], conta = "", situacao = ""): Tabela {
  const linhas = meses.flatMap((m) =>
    m.baixas
      .filter(
        (b) =>
          (!conta || b.codigo.split(".").slice(0, 3).join(".") === conta) &&
          (!situacao ? b.verba !== "externo" : b.situacao === situacao),
      )
      .map((b) => [
        b.id,
        m.mes,
        b.codigo,
        nomeBaixa(b),
        formatDate(b.vencimento),
        formatDate(b.dia),
        b.situacao,
        m.controle && b.dia > m.controle.ate ? "Após corte" : "No período",
        b.centavos / 100,
      ]),
  );
  return {
    titulo: situacao || "Baixas " + conta,
    colunas: ["Título Mubi", "Mês", "Conta", "Verba", "Vencimento", "Baixa", "Vínculo", "Corte", "Valor (R$)"],
    linhas,
    nota: "Consulta por pagamento. Os títulos posteriores ao corte são identificados e não explicam diferenças anteriores. Sem ficha pode indicar despesa coletiva.",
  };
}
export const conciliacao = (meses: CaixaBI[]): Tabela => ({
  titulo: "Plano e títulos no mesmo corte",
  colunas: [
    "Mês",
    "Até",
    "Plano (R$)",
    "Títulos (R$)",
    "Diferença (R$)",
    "Após corte (R$)",
    "Caixa (R$)",
    "Situação",
  ],
  linhas: meses.map((m) => [
    m.mes,
    formatDate(m.controle?.ate),
    brlCent(m.controle?.pessoal),
    brlCent(m.noCorte?.pessoal),
    decompor(m).diferenca,
    brlCent(m.posterior?.pessoal),
    brlCent(m.base?.pessoal),
    !m.base ? "Indisponível" : !m.noCorte ? "Sem par" : m.divergente ? "Divergente" : "Confere",
  ]),
});

export function Auditoria({
  meses,
  baixar,
  abrir,
}: {
  meses: CaixaBI[];
  baixar: Baixar;
  abrir: (t: Tabela) => void;
}) {
  const [alvo, mudar] = useState("");
  const m = meses.find((m) => m.mes === alvo) ?? meses[meses.length - 1];
  if (!m)
    return (
      <p className="sf-panel">
        A leitura do caixa da empresa começa em 2026. Consulte a folha para competências anteriores.
      </p>
    );
  const series = meses.map((item) => {
    const d = decompor(item);
    return {
      mes: item.mes,
      parcial: !item.base || item.anterior || !item.noCorte,
      caixa: d.caixa,
      plano: brlCent(item.controle?.pessoal),
      titulos: brlCent(item.noCorte?.pessoal),
      diferenca: d.diferenca,
      salarios: d.salariosCaixa,
      adicionais: d.adicionaisCaixa,
      outras: d.outras,
    };
  });
  const c = m.comparacao,
    comparavel = m.noCorte && m.controle;
  const pontos: { nome: string; inicio: number; fim: number; valor: number; codigo: string }[] = [];
  if (comparavel) {
    let pos = m.noCorte!.pessoal;
    pontos.push({ nome: "Títulos", inicio: 0, fim: pos, valor: pos, codigo: "" });
    for (const a of c)
      if (a.titulos != null && a.plano !== a.titulos) {
        const delta = a.plano - a.titulos;
        pontos.push({ nome: contaNome(a.codigo), inicio: pos, fim: pos + delta, valor: delta, codigo: a.codigo });
        pos += delta;
      }
    if (pos !== m.controle!.pessoal)
      pontos.push({
        nome: "Sem abertura",
        inicio: pos,
        fim: m.controle!.pessoal,
        valor: m.controle!.pessoal - pos,
        codigo: "",
      });
    pontos.push({ nome: "Plano", inicio: 0, fim: m.controle!.pessoal, valor: m.controle!.pessoal, codigo: "" });
  }
  const max = Math.max(1, ...pontos.map((p) => p.fim), ...pontos.map((p) => p.inicio)),
    min = Math.min(0, ...pontos.map((p) => p.fim));
  return (
    <>
      {meses.length > 1 && (
        <Evolucao
          titulo="Caixa por mês · Impresilk"
          pontos={series}
          variaveis={{
            plano: "Plano no corte",
            titulos: "Baixas no corte",
            diferenca: "Diferença",
            caixa: "Caixa",
            salarios: "Salários e adiantamentos",
            adicionais: "Adicionais",
            outras: "Demais despesas",
          }}
          iniciais={["plano", "titulos"]}
          abrir={(mes) => {
            mudar(mes);
            abrir(contasCaixa(meses.filter((x) => x.mes === mes), "", abrir));
          }}
        />
      )}
      <Grade dados={{ ...conciliacao(meses), selecionar: (i) => mudar(meses[i].mes) }} baixar={baixar} />
      <div className="sf-row">
        <h3>Detalhes da conciliação</h3>
        <select aria-label="Mês da conciliação" value={m.mes} onChange={(e) => mudar(e.target.value)}>
          {meses.map((d) => (
            <option key={d.mes} value={d.mes}>
              {competenciaLabel(d.mes)}
            </option>
          ))}
        </select>
      </div>
      <div className="sf-split">
        <Painel
          titulo="Dos títulos ao plano"
          nota="Diferença por conta. Clique para consultar as baixas, inclusive as posteriores ao corte."
        >
          {!comparavel ? (
            <p className="sf-empty">Faltam fontes comparáveis para este mês.</p>
          ) : (
            pontos.map((p, i) => (
              <button
                key={p.nome}
                className="sf-water"
                onClick={() => abrir(i === pontos.length - 1 ? contasCaixa([m], "", abrir) : verBaixas([m], p.codigo))}
              >
                <span>{p.nome}</span>
                <span>
                  <i
                    style={{
                      left: ((Math.min(p.inicio, p.fim) - min) / (max - min)) * 100 + "%",
                      width: (Math.abs(p.valor) / (max - min)) * 100 + "%",
                      background:
                        i === 0 || i === pontos.length - 1 ? "#2469b2" : p.valor < 0 ? "#b44752" : "#0a8579",
                    }}
                  />
                </span>
                <b>
                  {p.valor > 0 && i > 0 && i < pontos.length - 1 ? "+" : ""}
                  {moeda(p.valor / 100)}
                </b>
              </button>
            ))
          )}
          <p className="sf-notice">
            Plano menos títulos · {moeda(decompor(m).diferenca)}. O código mostra onde está a diferença. Faturas
            agrupadas, revisão do plano e reclassificação precisam de evidência para explicar a causa.
          </p>
        </Painel>
        <Painel
          titulo="Qualidade das baixas"
          nota={m.api ? "Mubisys até " + formatDate(m.api.ate) : "Aguardando leitura válida do Mubisys"}
        >
          {m.api &&
            ["Conferida", "Sem ficha", "A conferir", "Fora de pessoal"].map((s) => {
              const itens = m.baixas.filter((i) => i.situacao === s);
              return (
                <button key={s} className="sf-part" onClick={() => abrir(verBaixas([m], "", s))}>
                  <span>{s}</span>
                  <small>{itens.length} baixas</small>
                  <b>{moeda(itens.reduce((a, i) => a + i.centavos, 0) / 100)}</b>
                </button>
              );
            })}
          <p className="sf-note">
            {m.copias} cópias sinalizadas · {m.semEmpresa} com empresa incerta. Valores sem vínculo ficam fora das
            fichas. Serviços externos estão fora do grupo 2.1.
          </p>
        </Painel>
      </div>
      <Grade
        dados={{
          titulo: "Contas do plano no corte",
          colunas: ["Conta", "Plano (R$)", "Títulos (R$)", "Diferença (R$)"],
          linhas: c.map((a) => [
            contaNome(a.codigo),
            a.plano / 100,
            brlCent(a.titulos),
            a.titulos === null ? null : (a.plano - a.titulos) / 100,
          ]),
          selecionar: (i) => abrir(verBaixas([m], c[i].codigo)),
        }}
        baixar={baixar}
      />
      <Grade dados={verBaixas([m])} baixar={baixar} />
    </>
  );
}
