import { movimentacaoPeriodo } from "@/lib/movimentacaoPeriodo";
import { cicloVigente as escolherCiclo } from "@/lib/cicloVigente";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  Wallet,
  Coins,
  TrendingDown,
  TrendingUp,
  Minus,
  Gauge,
  BarChart3,
  Building2,
  CalendarRange,
  PieChart,
  Clock,
  Lock,
  HeartPulse,
  DoorOpen,
  Info,
  Plane,
  Download,
  Printer,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { Select } from "@/components/ui/form";
import { useColecao } from "@/lib/store";
import { useDrill, DrillModal } from "@/components/ui/drilldown";
import {
  BarrasVerticais,
  BarrasDuplas,
  BarrasColoridas,
  Rosca,
} from "@/components/charts/charts";
import { cn } from "@/lib/cn";
import { useDominio, noQuadro } from "@/lib/dominio";
import { useSessao } from "@/lib/session";
import { ehRH } from "@/lib/rbac";
import { formatBRL, formatPercent, mesesDeCasa, parseData, MESES_PT } from "@/lib/format";

// Datas "YYYY-MM-DD" devem ser lidas como locais (parseData) para não escorregar
// de mês por fuso. Retorna true se a data existe e é >= ref.
const aposOuIgual = (s: string | null | undefined, ref: Date) => {
  const d = parseData(s);
  return !!d && d.getTime() >= ref.getTime() && d.getTime() <= HOJE.getTime();
};
import { COR_POSICAO_FAIXA, COR_HUMOR, COR_RISCO } from "@/lib/constants";
import { HOJE } from "@/data/_gen";
import type { Colaborador } from "@/data/types";
import { TIPOS_ENCARGO } from "@/lib/folha";
import { ehSocio } from "@/lib/societario";
import { pagamentoNaFolhaReal } from "@/lib/folhaRelatorio";
import { tituloEmAberto } from "@/lib/mubiPagamentos";

// Cor da nota/média de desempenho (verde ≥80, âmbar ≥60, vermelho abaixo).
const corNota = (n: number) => (n >= 80 ? "#16a34a" : n >= 60 ? "#d97706" : "#dc2626");

// Variação (pts) com seta e cor — usado nas comparações de desempenho por setor.
function Delta({ v }: { v: number | null }) {
  if (v == null) return <span className="text-xs text-slate-300">—</span>;
  const up = v > 0.05, down = v < -0.05;
  const cor = up ? "#16a34a" : down ? "#dc2626" : "#94a3b8";
  const Icon = up ? TrendingUp : down ? TrendingDown : Minus;
  return (
    <span className="inline-flex items-center justify-end gap-1 text-sm font-medium tabular-nums" style={{ color: cor }}>
      <Icon className="h-3.5 w-3.5" />{v > 0 ? "+" : ""}{v.toFixed(1)}
    </span>
  );
}

// Linha de "distribuição por setor" com barra empilhada (clima / risco).
function LinhaSetorDistrib({
  nome, foco, total, segs, onClick,
}: {
  nome: string;
  foco: boolean;
  total: number;
  segs: { label: string; valor: number; cor: string }[];
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="block w-full rounded-lg p-2 text-left transition hover:bg-slate-50">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
          {nome}
          {foco && <Badge variant="warning">Atue aqui</Badge>}
        </span>
        <span className="flex items-center gap-2.5 text-xs tabular-nums text-slate-500">
          {segs.filter((s) => s.valor > 0).map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1" title={s.label}>
              <span className="h-2 w-2 rounded-full" style={{ background: s.cor }} />{s.valor}
            </span>
          ))}
        </span>
      </div>
      <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        {segs.map((s, i) => (s.valor > 0 ? <div key={i} style={{ width: `${(s.valor / (total || 1)) * 100}%`, background: s.cor }} /> : null))}
      </div>
    </button>
  );
}

// Faixas de tempo de casa (em meses)
const FAIXAS_TEMPO: { nome: string; cor: string; teste: (m: number) => boolean }[] = [
  { nome: "< 1 ano", cor: "#94a3b8", teste: (m) => m < 12 },
  { nome: "1–3 anos", cor: "#60a5fa", teste: (m) => m >= 12 && m < 36 },
  { nome: "3–5 anos", cor: "#3b82f6", teste: (m) => m >= 36 && m < 60 },
  { nome: "5–10 anos", cor: "#c2a14d", teste: (m) => m >= 60 && m < 120 },
  { nome: "10+ anos", cor: "#16334f", teste: (m) => m >= 120 },
];

export default function Relatorios() {
  const sessao = useSessao();
  const d = useDominio();
  const drill = useDrill();

  const ehRestrito = !ehRH(sessao);

  const ativos = d.ativos;
  const colaboradores = d.colaboradores;
  const { items: viagens } = useColecao("viagens");

  // -- Filtro de período (mês/ano), igual ao Painel. Controla a movimentação
  //    (admissões/desligamentos) e o turnover. mês 0 = "Ano inteiro".
  //    Padrão = ano inteiro do ano corrente (visão executiva anual). --
  const [grupoRelatorio, setGrupoRelatorio] = useState("todos");
  const [filtroMes, setFiltroMes] = useState<number>(0);
  const [filtroAno, setFiltroAno] = useState<number>(HOJE.getFullYear());
  const anosDisponiveis = useMemo(() => {
    const s = new Set<number>([HOJE.getFullYear()]);
    for (const c of colaboradores) {
      const a = parseData(c.dataAdmissao); if (a) s.add(a.getFullYear());
      const dd = parseData(c.dataDesligamento); if (dd) s.add(dd.getFullYear());
    }
    return [...s].sort((a, b) => b - a);
  }, [colaboradores]);
  const noPeriodo = (iso?: string | null) => {
    const dt = parseData(iso);
    if (!dt || dt.getFullYear() !== filtroAno) return false;
    return filtroMes === 0 ? true : dt.getMonth() + 1 === filtroMes;
  };
  const rotuloPeriodo = filtroMes === 0 ? `${filtroAno}` : `${MESES_PT[filtroMes - 1]}/${filtroAno}`;

  // Dashboard de Viagens e Diárias (exclui canceladas), no período selecionado.
  const dashViagens = useMemo(() => {
    const validas = viagens.filter((v) => v.status !== "Cancelada" && noPeriodo(v.dataInicio));
    const total = validas.reduce((a, v) => a + (v.valorTotal ?? 0), 0);
    const dias = validas.reduce((a, v) => a + (v.dias ?? 0), 0);
    const porColab = new Map<string, number>();
    validas.forEach((v) => porColab.set(v.colaboradorId, (porColab.get(v.colaboradorId) ?? 0) + (v.valorTotal ?? 0)));
    const colabChart = [...porColab.entries()]
      .map(([id, valor]) => ({ nome: d.nomeColab(id).split(" ")[0], valor, id }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 10);
    const porMes = new Array(12).fill(0);
    validas.forEach((v) => { const dt = parseData(v.dataInicio); if (dt && dt.getFullYear() === filtroAno) porMes[dt.getMonth()] += (v.valorTotal ?? 0); });
    const mesChart = porMes.map((valor, i) => ({ nome: MESES_PT[i].slice(0, 3), valor }));
    return { total, dias, count: validas.length, colabChart, mesChart };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viagens, filtroAno, filtroMes, d]);

  // Movimentação e turnover do período selecionado.
  const periodo = useMemo(() => movimentacaoPeriodo(colaboradores, filtroAno, filtroMes, HOJE), [colaboradores, filtroMes, filtroAno]);

  // -- Folha real (pagamentos enviados), de quem está no quadro. Duas bases:
  //    "caixa" = pelo dia em que o pagamento saiu (dataPagamento);
  //    "competencia" = pelo mês de referência (competencia). Respeita o período. --
  const { items: pagamentos } = useColecao("pagamentos");
  // A folha REAL é dinheiro que saiu do caixa: entra TODO mundo que não é
  // sócio — ativo, afastado, e quem já saiu. Filtrar pelo quadro de HOJE
  // apagava do passado os pagamentos de quem foi desligado depois, inclusive
  // toda Rescisão (auditoria de 07/09/2026); antes disso, o filtro por "ativo"
  // já tinha sumido com R$ 49 mil de afastados. A mesma régua de Custos.
  const idsFolha = useMemo(
    () => new Set(colaboradores.filter((c) => !ehSocio(c)).map((c) => c.id)),
    [colaboradores],
  );
  // Um pagamento entra na folha real quando é dinheiro PAGO À PESSOA: FGTS e
  // INSS lançados por pessoa são custo da empresa (a pessoa nunca viu) e título
  // cancelado no ERP não é dinheiro. Títulos em aberto ficam fora das duas bases; continuam na conferência do ERP.
  const entraNaFolhaReal = useCallback(
    (p: { colaboradorId: string; tipo: string; statusErp?: string }) =>
      pagamentoNaFolhaReal(p, idsFolha),
    [idsFolha],
  );
  const mesDoCaixa = (p: { competencia: string; dataPagamento?: string | null; pagoEm?: string | null }) => {
    const dt = parseData(p.pagoEm ?? p.dataPagamento);
    return dt ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}` : p.competencia;
  };
  const [baseFolha, setBaseFolha] = useState<"caixa" | "competencia">("caixa");
  const folhaReal = useMemo(() => {
    const porCaixa = new Map<string, number>();
    const porComp = new Map<string, number>();
    for (const p of pagamentos) {
      if (!entraNaFolhaReal(p)) continue;
      porComp.set(p.competencia, (porComp.get(p.competencia) ?? 0) + p.valor);
      if (tituloEmAberto(p.statusErp)) continue; // ainda não saiu do caixa
      const ck = mesDoCaixa(p);
      porCaixa.set(ck, (porCaixa.get(ck) ?? 0) + p.valor);
    }
    const compDe = (mes: number) => `${filtroAno}-${String(mes).padStart(2, "0")}`;
    const resumo = (m: Map<string, number>) => {
      let total = 0;
      if (filtroMes === 0) { for (const [k, v] of m) if (k.startsWith(`${filtroAno}-`)) total += v; }
      else total = m.get(compDe(filtroMes)) ?? 0;
      const serie = MESES_PT.map((nome, i) => ({ nome: nome.slice(0, 3), valor: m.get(compDe(i + 1)) ?? 0 }));
      return { total, serie, mapa: m };
    };
    return { caixa: resumo(porCaixa), competencia: resumo(porComp), temDados: porCaixa.size > 0 || porComp.size > 0 };
  }, [pagamentos, entraNaFolhaReal, filtroMes, filtroAno]);
  const folhaAtual = folhaReal[baseFolha];
  const pendentesErp = pagamentos.filter(p => idsFolha.has(p.colaboradorId) && !TIPOS_ENCARGO.includes(p.tipo) && tituloEmAberto(p.statusErp)).length;

  const drillFolhaReal = useCallback(
    (nomeMes: string) => {
      const i = MESES_PT.findIndex((m) => m.slice(0, 3) === nomeMes);
      if (i < 0) return;
      const key = `${filtroAno}-${String(i + 1).padStart(2, "0")}`;
      const noMes = (p: { competencia: string; dataPagamento?: string | null; pagoEm?: string | null; statusErp?: string }) => {
        if (baseFolha === "competencia") return p.competencia === key;
        if (tituloEmAberto(p.statusErp)) return false;
        return mesDoCaixa(p) === key;
      };
      const ids = new Set(pagamentos.filter((p) => entraNaFolhaReal(p) && noMes(p)).map((p) => p.colaboradorId));
      // Lista a partir de TODO o quadro, não só dos ativos: a folha soma quem
      // está afastado (o dinheiro saiu), mas `d.ativos` exclui esse pessoal. O
      // resultado era um total cheio ao lado de uma lista curta — o afastado
      // pago sumia da conferência, e foi assim que R$ 49 mil já "sumiram" antes.
      const lista = d.colaboradores.filter((c) => ids.has(c.id));
      drill.abrir(`Folha real (${baseFolha}) — ${nomeMes}/${filtroAno}`, lista, `${formatBRL(folhaReal[baseFolha].mapa.get(key) ?? 0)} · ${lista.length} colaborador(es)`);
    },
    [pagamentos, entraNaFolhaReal, d.colaboradores, filtroAno, baseFolha, folhaReal, drill],
  );

  // -- Indicadores de cabeçalho --
  const indicadores = useMemo(() => {
    const comSalario = ativos.filter(
      (c): c is Colaborador & { salario: number } =>
        typeof c.salario === "number",
    );
    const folha = comSalario.reduce((acc, c) => acc + c.salario, 0);
    const custoMedio = comSalario.length > 0 ? folha / comSalario.length : 0;

    const limite12m = new Date(HOJE);
    limite12m.setMonth(limite12m.getMonth() - 12);

    const desligamentos12m = colaboradores.filter(
      (c) => aposOuIgual(c.dataDesligamento, limite12m),
    ).length;
    const admissoes12m = colaboradores.filter(
      (c) => aposOuIgual(c.dataAdmissao, limite12m),
    ).length;

    // Headcount médio aproximado: (atual + (atual + desligados)) / 2
    const headcountFim = ativos.length;
    const headcountInicio = ativos.length + desligamentos12m - admissoes12m;
    const headcountMedio = (headcountFim + Math.max(0, headcountInicio)) / 2;
    const turnover =
      headcountMedio > 0 ? desligamentos12m / headcountMedio : 0;

    return {
      headcount: ativos.length,
      folha,
      custoMedio,
      desligamentos12m,
      turnover,
    };
  }, [ativos, colaboradores]);

  // -- Folha e custo médio por área --
  const porArea = useMemo(() => {
    return d.areas
      .filter((a) => a.id !== "direcao")
      .map((a) => {
        const doArea = ativos.filter((c) => c.areaId === a.id);
        const folha = doArea.reduce(
          (acc, c) => acc + (typeof c.salario === "number" ? c.salario : 0),
          0,
        );
        return {
          id: a.id,
          nome: a.nome,
          nomeCurto: a.nome.split(" ")[0],
          headcount: doArea.length,
          folha,
          custoMedio: doArea.length > 0 ? folha / doArea.length : 0,
        };
      })
      .filter((x) => x.headcount > 0)
      .sort((a, b) => b.folha - a.folha);
  }, [d.areas, ativos]);

  // Exporta o que está na tela para planilha. Duas seções no mesmo arquivo:
  // os indicadores gerais e a quebra por área. Separador ";" e BOM para o Excel
  // em português abrir certo, com acento e sem embolar as colunas.
  const exportarRelatorioCsv = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const num = (v: number) => esc(v.toFixed(2).replace(".", ","));
    const linhas: string[] = [
      esc(`Relatórios do RH · Impresilk · período: ${rotuloPeriodo}`),
      esc(`Gerado em ${new Date().toLocaleString("pt-BR")}`),
      "",
      ["Indicador", "Valor"].map(esc).join(";"),
      ["Pessoas na empresa", equipeAtual.length].map(esc).join(";"),
      ["Com status considerado ativo", indicadores.headcount].map(esc).join(";"),
      `${esc("Salários cadastrados hoje (R$)")};${num(indicadores.folha)}`,
      `${esc("Salário cadastral médio (R$)")};${num(indicadores.custoMedio)}`,
      ["Desligamentos (12 meses)", indicadores.desligamentos12m].map(esc).join(";"),
      `${esc("Turnover (%)")};${num(indicadores.turnover * 100)}`,
      "",
      ["Área", "Pessoas com status considerado ativo", "Salários cadastrados (R$)", "Salário cadastral médio (R$)"].map(esc).join(";"),
      ...porArea.map((a) => `${esc(a.nome)};${esc(a.headcount)};${num(a.folha)};${num(a.custoMedio)}`),
      "",
      ["Movimentação no período", "Quantidade"].map(esc).join(";"),
      ["Admissões", periodo.admit.length].map(esc).join(";"),
      ["Desligamentos", periodo.deslig.length].map(esc).join(";"),
      ["Saldo", periodo.saldo].map(esc).join(";"),
    ];
    const blob = new Blob(["﻿" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `impresilk-relatorio-${filtroAno}${filtroMes ? `-${String(filtroMes).padStart(2, "0")}` : ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const folhaPorAreaChart = useMemo(
    () => porArea.map((a) => ({ nome: a.nomeCurto, valor: a.folha })),
    [porArea],
  );

  // -- Movimentação (admissões vs desligamentos), ancorada no período --
  // "Ano inteiro" => Jan–Dez do ano; mês específico => 12 meses terminando nele.
  const movimentacao = useMemo(() => {
    const meses: {
      ano: number;
      mes: number;
      nome: string;
      a: number;
      b: number;
    }[] = [];
    if (filtroMes === 0) {
      for (let m = 0; m < 12; m++) {
        meses.push({ ano: filtroAno, mes: m, nome: MESES_PT[m].slice(0, 3), a: 0, b: 0 });
      }
    } else {
      for (let i = 11; i >= 0; i--) {
        const ref = new Date(filtroAno, filtroMes - 1 - i, 1);
        meses.push({ ano: ref.getFullYear(), mes: ref.getMonth(), nome: MESES_PT[ref.getMonth()].slice(0, 3), a: 0, b: 0 });
      }
    }
    const idx = new Map(meses.map((m, i) => [`${m.ano}-${m.mes}`, i]));
    for (const c of colaboradores) {
      const dtA = parseData(c.dataAdmissao);
      if (dtA) {
        const i = idx.get(`${dtA.getFullYear()}-${dtA.getMonth()}`);
        if (i !== undefined) meses[i].a += 1;
      }
      const dtD = parseData(c.dataDesligamento);
      if (dtD) {
        const i = idx.get(`${dtD.getFullYear()}-${dtD.getMonth()}`);
        if (i !== undefined) meses[i].b += 1;
      }
    }
    // O rótulo do mês pode se repetir em 12 meses; resolvemos pelo índice da
    // primeira ocorrência para mapear o clique de volta ao ano/mês corretos.
    const porNome = new Map<string, { ano: number; mes: number }>();
    for (const m of meses) {
      if (!porNome.has(m.nome)) porNome.set(m.nome, { ano: m.ano, mes: m.mes });
    }
    return {
      chart: meses.map((m) => ({ nome: m.nome, a: m.a, b: m.b })),
      porNome,
    };
  }, [colaboradores, filtroMes, filtroAno]);

  // -- Enquadramento salarial --
  const enquadramento = useMemo(() => {
    const cont: Record<string, number> = {
      Crítico: 0,
      Abaixo: 0,
      Dentro: 0,
      Acima: 0,
    };
    for (const c of ativos) {
      const e = d.enquadrarColab(c);
      cont[e] = (cont[e] ?? 0) + 1;
    }
    return Object.entries(cont)
      .filter(([, v]) => v > 0)
      .map(([nome, valor]) => ({
        nome,
        valor,
        cor: COR_POSICAO_FAIXA[nome] ?? "#64748b",
      }));
  }, [ativos, d]);

  // -- Tempo de casa --
  const tempoDeCasa = useMemo(() => {
    return FAIXAS_TEMPO.map((f) => ({
      nome: f.nome,
      cor: f.cor,
      valor: ativos.filter((c) => f.teste(mesesDeCasa(c.dataAdmissao))).length,
    }));
  }, [ativos]);

  // -- Desempenho por setor (média das notas do ciclo) + comparação --
  const { items: avaliacoes } = useColecao("avaliacoes");
  const { items: ciclos } = useColecao("ciclos");
  const cicloAtual = useMemo(
    () => escolherCiclo(ciclos),
    [ciclos],
  );
  const cicloAnterior = useMemo(() => {
    if (!cicloAtual) return undefined;
    return [...ciclos]
      .filter((c) => c.id !== cicloAtual.id && c.dataInicio < cicloAtual.dataInicio)
      .sort((a, b) => (a.dataInicio < b.dataInicio ? 1 : -1))[0];
  }, [ciclos, cicloAtual]);

  // Mesma população do módulo Desempenho (não-inativos, fora da direção),
  // para a média por setor bater exatamente entre as duas telas.
  const equipeAtual = useMemo(
    () => d.colaboradores.filter((c) => !c.ehDirecao && noQuadro(c)),
    [d.colaboradores],
  );

  const desempenhoSetor = useMemo(() => {
    // notaFinal (avaliação do gestor) por colaborador, para um dado ciclo
    const notasDoCiclo = (cicloId?: string) => {
      const m = new Map<string, number>();
      if (!cicloId) return m;
      for (const a of avaliacoes) {
        if (a.tipo === "GESTOR" && a.cicloId === cicloId && a.notaFinal != null) m.set(a.colaboradorId, a.notaFinal);
      }
      return m;
    };
    const atual = notasDoCiclo(cicloAtual?.id);
    const anterior = cicloAnterior ? notasDoCiclo(cicloAnterior.id) : null;
    const media = (ns: number[]) => (ns.length ? ns.reduce((s, n) => s + n, 0) / ns.length : null);

    const linhas = d.areas
      .filter((a) => a.id !== "direcao")
      .map((a) => {
        const colabs = equipeAtual.filter((c) => c.areaId === a.id);
        const notasA = colabs.map((c) => atual.get(c.id)).filter((n): n is number => n != null);
        const notasP = anterior ? colabs.map((c) => anterior.get(c.id)).filter((n): n is number => n != null) : [];
        return {
          id: a.id, nome: a.nome,
          total: colabs.length, avaliados: notasA.length,
          media: media(notasA), mediaAnterior: anterior ? media(notasP) : null,
        };
      })
      .filter((x) => x.total > 0)
      .sort((a, b) => {
        if (a.media == null) return b.media == null ? 0 : 1;
        if (b.media == null) return -1;
        return a.media - b.media; // menor média primeiro = onde atuar
      });

    const todas = [...atual.values()];
    const mediaGeral = media(todas);
    const focoId = linhas.find((l) => l.media != null)?.id;
    return { linhas, mediaGeral, temAnterior: !!cicloAnterior, focoId };
  }, [avaliacoes, equipeAtual, d.areas, cicloAtual, cicloAnterior]);

  const drillDesempSetor = useCallback(
    (areaId: string, nome: string, media: number | null) => {
      const lista = equipeAtual.filter((c) => c.areaId === areaId);
      drill.abrir(`Desempenho — ${nome}`, lista, media != null ? `Média ${media.toFixed(1)} · ${lista.length} colaborador(es)` : `${lista.length} colaborador(es) · sem notas`);
    },
    [equipeAtual, drill],
  );

  // -- Clima (humor) por setor: setores com mais gente desmotivada no topo --
  const climaPorSetor = useMemo(() => {
    const linhas = d.areas
      .filter((a) => a.id !== "direcao")
      .map((a) => {
        const colabs = ativos.filter((c) => c.areaId === a.id);
        const mot = colabs.filter((c) => c.humor === "Motivado").length;
        const est = colabs.filter((c) => c.humor === "Estável").length;
        const desm = colabs.filter((c) => c.humor === "Desmotivado").length;
        return { id: a.id, nome: a.nome, total: colabs.length, mot, est, desm, pctDesm: colabs.length ? desm / colabs.length : 0 };
      })
      .filter((x) => x.total > 0)
      .sort((a, b) => b.pctDesm - a.pctDesm || b.desm - a.desm); // pior clima primeiro
    return { linhas, focoId: linhas.find((l) => l.desm > 0)?.id };
  }, [d.areas, ativos]);

  // -- Risco de saída por setor: setores com mais gente em risco alto no topo --
  const riscoPorSetor = useMemo(() => {
    const linhas = d.areas
      .filter((a) => a.id !== "direcao")
      .map((a) => {
        const colabs = ativos.filter((c) => c.areaId === a.id);
        const baixo = colabs.filter((c) => c.riscoSaida === "Baixo").length;
        const medio = colabs.filter((c) => c.riscoSaida === "Médio").length;
        const alto = colabs.filter((c) => c.riscoSaida === "Alto").length;
        return { id: a.id, nome: a.nome, total: colabs.length, baixo, medio, alto, semInformacao: colabs.length - baixo - medio - alto, score: alto * 2 + medio };
      })
      .filter((x) => x.total > 0)
      .sort((a, b) => b.score - a.score || b.alto - a.alto); // mais risco primeiro
    return { linhas, focoId: linhas.find((l) => l.alto > 0)?.id };
  }, [d.areas, ativos]);

  const drillSetorPred = useCallback(
    (areaId: string, nome: string, label: string, pred: (c: Colaborador) => boolean) => {
      const foco = ativos.filter((c) => c.areaId === areaId && pred(c));
      const lista = foco.length ? foco : ativos.filter((c) => c.areaId === areaId);
      drill.abrir(`${nome} — ${label}`, lista, `${lista.length} colaborador(es)`);
    },
    [ativos, drill],
  );

  // -- Drill-down: mapeia o item clicado de volta para os colaboradores --
  const drillFolhaArea = useCallback(
    (nomeCurto: string) => {
      const area = porArea.find((a) => a.nomeCurto === nomeCurto);
      if (!area) return;
      const lista = ativos.filter((c) => c.areaId === area.id);
      drill.abrir(
        `Folha — ${area.nome}`,
        lista,
        `${formatBRL(area.folha)} em folha · ${lista.length} colaborador(es)`,
      );
    },
    [porArea, ativos, drill],
  );

  const drillArea = useCallback(
    (areaId: string, areaNome: string) => {
      const lista = ativos.filter((c) => c.areaId === areaId);
      drill.abrir(`Área — ${areaNome}`, lista, `${lista.length} colaborador(es) ativo(s)`);
    },
    [ativos, drill],
  );

  const drillMovimentacao = useCallback(
    (nomeMes: string) => {
      const ref = movimentacao.porNome.get(nomeMes);
      if (!ref) return;
      const noMes = (dt?: string | null) => {
        const data = parseData(dt); // "YYYY-MM-DD" como data local (evita off-by-one no dia 1)
        if (!data) return false;
        return data.getFullYear() === ref.ano && data.getMonth() === ref.mes;
      };
      const lista = colaboradores.filter(
        (c) => noMes(c.dataAdmissao) || noMes(c.dataDesligamento),
      );
      drill.abrir(
        `Movimentação — ${nomeMes}/${ref.ano}`,
        lista,
        `Admissões e desligamentos em ${MESES_PT[ref.mes]} de ${ref.ano}`,
      );
    },
    [movimentacao, colaboradores, drill],
  );

  const drillEnquadramento = useCallback(
    (label: string) => {
      const lista = ativos.filter((c) => d.enquadrarColab(c) === label);
      drill.abrir(
        `Enquadramento — ${label}`,
        lista,
        `${lista.length} colaborador(es) na posição "${label}"`,
      );
    },
    [ativos, d, drill],
  );

  const drillTempoCasa = useCallback(
    (label: string) => {
      const faixa = FAIXAS_TEMPO.find((f) => f.nome === label);
      if (!faixa) return;
      const lista = ativos.filter((c) => faixa.teste(mesesDeCasa(c.dataAdmissao)));
      drill.abrir(
        `Tempo de casa — ${label}`,
        lista,
        `${lista.length} colaborador(es) com ${label} de empresa`,
      );
    },
    [ativos, drill],
  );

  /* "Entenda as diferenças" fica fechado na tela (26/09/2026, compactação),
     mas esta tela tem "Imprimir / PDF" e <details> fechado não sai no papel:
     o PDF perderia justamente a explicação de por que caixa e competência
     diferem. Na hora de imprimir ele abre sozinho e depois volta como estava. */
  const refEntenda = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    let estavaAberto = false;
    const antes = () => { const el = refEntenda.current; if (el) { estavaAberto = el.open; el.open = true; } };
    const depois = () => { const el = refEntenda.current; if (el) el.open = estavaAberto; };
    window.addEventListener("beforeprint", antes);
    window.addEventListener("afterprint", depois);
    return () => { window.removeEventListener("beforeprint", antes); window.removeEventListener("afterprint", depois); };
  }, []);

  if (ehRestrito) {
    return (
      <div>
        <PageHeader
          title="Relatórios do RH"
          description="Indicadores executivos do quadro de colaboradores."
        />
        <EmptyState
          title="Acesso restrito"
          description="Os relatórios gerenciais estão disponíveis apenas para o RH."
          icon={<Lock className="h-8 w-8" />}
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Relatórios do RH"
        description="Quadro atual, salários cadastrados e movimentação no período selecionado."
      >
        {/* Filtro de período no cabeçalho, como no Painel (25/09/2026): controla movimentação e turnover. */}
        <Select value={filtroMes} onChange={(e) => setFiltroMes(Number(e.target.value))} className="w-36" aria-label="Mês">
          <option value={0}>Ano inteiro</option>
          {MESES_PT.map((nome, i) => (
            <option key={i} value={i + 1}>{nome}</option>
          ))}
        </Select>
        <Select value={filtroAno} onChange={(e) => setFiltroAno(Number(e.target.value))} className="w-24" aria-label="Ano">
          {anosDisponiveis.map((ano) => (
            <option key={ano} value={ano}>{ano}</option>
          ))}
        </Select>
        {/* Levar o relatório para fora: planilha ou papel/PDF. Antes o número só
            existia na tela — para mostrar numa reunião, era anotar na mão. */}
        <button className="btn-outline" onClick={exportarRelatorioCsv} title="Baixar os indicadores em planilha (.csv)">
          <Download className="h-4 w-4" /> Exportar CSV
        </button>
        <button className="btn-outline" onClick={() => window.print()} title="Imprimir ou salvar em PDF">
          <Printer className="h-4 w-4" /> Imprimir / PDF
        </button>
      </PageHeader>
      <p className="-mt-1 mb-3 hidden text-xs text-slate-400 sm:block">
        Movimentação e turnover: {rotuloPeriodo} · folha e quadro mostram a posição atual
      </p>

      {/* Cards do topo: não há uma lista única nesta tela para filtrar, então
          cada número abre o detalhe de QUEM o compõe (drill-down). O onClick vai
          direto no StatCard — o <button> que embrulhava virava botão dentro de
          botão agora que o próprio card é um <button>. */}
      <div className="mb-3 flex flex-wrap gap-2" aria-label="Grupos de relatórios">
        {[["todos", "Todos"], ["pessoas", "Pessoas"], ["financeiro", "Financeiro"], ["desenvolvimento", "Desenvolvimento"]].map(([id, label]) => <button key={id} className={grupoRelatorio === id ? "btn-primary" : "btn-outline"} aria-pressed={grupoRelatorio === id} onClick={() => setGrupoRelatorio(id)}>{label}</button>)}
      </div>
      <div className="rh-stats">
        <StatCard
          label="Pessoas na empresa"
          value={equipeAtual.length}
          icon={<Users className="h-5 w-5" />}
          accent="brand"
          hint={`${ativos.length} com status considerado ativo`}
          title="Ver quem está no quadro"
          onClick={() =>
            drill.abrir(
              "Pessoas na empresa",
              equipeAtual,
              "Quadro atual, incluindo afastados e pessoas em aviso prévio",
            )
          }
        />
        <StatCard
          label="Salários cadastrados hoje"
          value={formatBRL(indicadores.folha)}
          icon={<Wallet className="h-5 w-5" />}
          accent="gold"
          hint="Soma dos salários ativos"
          title="Ver os salários cadastrados que compõem a soma"
          onClick={() =>
            drill.abrir(
              "Salários cadastrados hoje",
              ativos.filter((c) => typeof c.salario === "number"),
              `${formatBRL(indicadores.folha)} em salários cadastrados`,
            )
          }
        />
        <StatCard
          label="Salário cadastral médio"
          value={formatBRL(indicadores.custoMedio)}
          icon={<Coins className="h-5 w-5" />}
          accent="blue"
          hint="Salário médio por colaborador"
          title="Ver os colaboradores que entram na média"
          onClick={() =>
            drill.abrir(
              "Salário cadastral médio",
              ativos.filter((c) => typeof c.salario === "number"),
              `${formatBRL(indicadores.custoMedio)} por colaborador`,
            )
          }
        />
        <StatCard
          label={`Turnover · ${rotuloPeriodo}`}
          value={periodo.turnover == null ? "—" : formatPercent(periodo.turnover)}
          icon={<TrendingDown className="h-5 w-5" />}
          accent="amber"
          hint={periodo.incompletos ? `${periodo.incompletos} cadastro(s) com datas a conferir` : `${periodo.deslig.length} deslig. · quadro ${periodo.abertura} → ${periodo.fechamento}`}
          title="Ver quem foi desligado no período"
          onClick={() =>
            drill.abrir(
              `Desligamentos · ${rotuloPeriodo}`,
              periodo.deslig,
              `${periodo.deslig.length} desligamento(s) · ${periodo.admit.length} admissão(ões) no período`,
            )
          }
        />
      </div>

      <div className="mt-4">
        <Card className={grupoRelatorio !== "todos" && grupoRelatorio !== "financeiro" ? "hidden" : ""}>
          <CardHeader
            title="Folha real (pagamentos)"
            subtitle={`Pagamentos confirmados, inclusive de quem já saiu · ${rotuloPeriodo}. Clique numa barra para ver as pessoas.`}
            icon={<Wallet className="h-[18px] w-[18px]" />}
            action={
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {(["caixa", "competencia"] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBaseFolha(b)}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-xs font-medium capitalize transition",
                      baseFolha === b ? "bg-white text-brand shadow-sm" : "text-slate-500 hover:text-slate-700",
                    )}
                  >
                    {b === "caixa" ? "Caixa" : "Competência"}
                  </button>
                ))}
              </div>
            }
          />
          <CardBody className="space-y-4">
            {/* Em cima: salário de carteira (contrato) × folha real paga no período */}
            <div className="grid gap-3 sm:grid-cols-2">
              {/* As duas maiores cifras da tela e nenhuma abria quem as compõe. */}
              <button type="button" className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5 text-left transition hover:border-brand-200 hover:bg-brand-50/40" title="Ver os ativos que somam este salário de carteira" onClick={() => drill.abrir("Salário de carteira · ativos", ativos, `${formatBRL(indicadores.folha)} · ${ativos.length} ativo(s)`)}>
                <p className="text-xs text-slate-400">Salário de carteira (contrato) · atual</p>
                <p className="mt-0.5 text-2xl font-semibold text-gold-700">{formatBRL(indicadores.folha)}</p>
                <p className="text-xs text-slate-400">Soma dos salários registrados dos ativos</p>
              </button>
              <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5">
                <p className="text-xs text-slate-400">
                  Folha real · {baseFolha === "caixa" ? "caixa" : "competência"} · {rotuloPeriodo}
                </p>
                <p className="mt-0.5 text-2xl font-semibold text-brand-ink">{formatBRL(folhaAtual.total)}</p>
                <p className="text-xs text-slate-400">
                  {baseFolha === "caixa" ? "Pelo dia em que o pagamento saiu (caixa)" : "Pelo mês de competência (referência)"}
                </p>
              </div>
            </div>

            {/* Explicação das diferenças */}
            <details ref={refEntenda} className="rounded-lg border border-blue-100 bg-blue-50/40 px-4 text-xs leading-relaxed text-slate-600">
              <summary className="min-h-10 cursor-pointer py-2.5 font-semibold text-slate-700">
                <Info className="mr-1 inline h-3.5 w-3.5 align-[-2px] text-blue-500" />Entenda as diferenças
              </summary>
              <ul className="space-y-1 pb-3">
                <li><strong className="text-slate-700">Salário de carteira</strong> — o salário do contrato (CTPS). É a base fixa, sem adiantamento, extras ou encargos.</li>
                <li><strong className="text-slate-700">Folha real</strong> — o que de fato foi pago (salário + adiantamento + extras), a partir dos pagamentos que você sobe.</li>
                <li><strong className="text-slate-700">Caixa</strong> — soma pelo <em>dia em que o dinheiro saiu</em>. É o desembolso real do mês: o adiantamento pago no dia 20 entra no caixa <em>deste</em> mês.</li>
                <li><strong className="text-slate-700">Competência</strong> — soma pelo <em>mês a que o pagamento se refere</em>. O mesmo adiantamento do dia 20 vai para a competência do <em>mês seguinte</em> — por isso os totais diferem.</li>
              </ul>
            </details>

            {pendentesErp > 0 && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{pendentesErp} título(s) em aberto no ERP, fora dos totais pagos. <Link className="underline" to="/custos?aba=sync">Conferir pendências</Link></p>}
            {folhaReal.temDados ? (
              <BarrasVerticais
                data={folhaAtual.serie}
                moeda
                cor="#16334f"
                onItemClick={drillFolhaReal}
              />
            ) : (
              <EmptyState
                title="Sem pagamentos enviados"
                description="Consulte Importação e conferência no Financeiro do RH para revisar e importar os pagamentos."
                icon={<Wallet className="h-8 w-8" />}
              />
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <Card className={grupoRelatorio !== "todos" && grupoRelatorio !== "financeiro" ? "hidden" : ""}>
          <CardHeader
            title="Folha por área"
            subtitle="Custo mensal de pessoal por área (R$)"
            icon={<BarChart3 className="h-[18px] w-[18px]" />}
          />
          <CardBody>
            {folhaPorAreaChart.length ? (
              <BarrasVerticais
                data={folhaPorAreaChart}
                moeda
                cor="#c2a14d"
                onItemClick={drillFolhaArea}
              />
            ) : (
              <EmptyState title="Sem dados de folha" />
            )}
          </CardBody>
        </Card>

        <Card className={grupoRelatorio !== "todos" && grupoRelatorio !== "financeiro" ? "hidden" : ""}>
          <CardHeader
            title="Salários cadastrados por área"
            subtitle="Pessoas com status considerado ativo e salários do cadastro atual"
            icon={<Building2 className="h-[18px] w-[18px]" />}
          />
          <CardBody className="p-0">
            {porArea.length ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="border-b border-slate-100 bg-slate-50/50">
                    <tr>
                      <th className="th">Área</th>
                      <th className="th text-right">Pessoas</th>
                      <th className="th text-right">Salários</th>
                      <th className="th text-right">Salário médio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {porArea.map((a) => (
                      <tr
                        key={a.id}
                        className="cursor-pointer transition hover:bg-slate-50/60"
                        onClick={() => drillArea(a.id, a.nome)}
                        title={`Ver colaboradores de ${a.nome}`}
                      >
                        <td className="td font-medium text-slate-700">
                          {a.nome}
                        </td>
                        <td className="td text-right text-slate-600">
                          {a.headcount}
                        </td>
                        <td className="td text-right text-slate-600">
                          {formatBRL(a.folha)}
                        </td>
                        <td className="td text-right text-slate-600">
                          {formatBRL(a.custoMedio)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-slate-200 bg-slate-50/60">
                    <tr>
                      <td className="td font-semibold text-slate-700">Total</td>
                      <td className="td text-right font-semibold text-slate-700">
                        {indicadores.headcount}
                      </td>
                      <td className="td text-right font-semibold text-slate-700">
                        {formatBRL(indicadores.folha)}
                      </td>
                      <td className="td text-right font-semibold text-slate-700">
                        {formatBRL(indicadores.custoMedio)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="p-4">
                <EmptyState title="Sem dados por área" />
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-4">
        <Card className={grupoRelatorio !== "todos" && grupoRelatorio !== "desenvolvimento" ? "hidden" : ""}>
          <CardHeader
            title="Desempenho por setor"
            subtitle={
              cicloAtual
                ? `Média das notas — ${cicloAtual.nome}${desempenhoSetor.temAnterior && cicloAnterior ? ` · comparado a ${cicloAnterior.nome}` : ""}. Do menor para o maior — comece a atuar pelo topo.`
                : "Média das notas de desempenho por setor"
            }
            icon={<Gauge className="h-[18px] w-[18px]" />}
          />
          <CardBody className="p-0">
            {desempenhoSetor.mediaGeral == null ? (
              <p className="p-4 text-sm text-slate-500">
                <span className="font-medium text-slate-600">Sem notas lançadas.</span> Lance avaliações no módulo Desempenho para ver a média por setor.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="border-b border-slate-100 bg-slate-50/50">
                    <tr>
                      <th className="th">Setor</th>
                      <th className="th text-right">Avaliados</th>
                      <th className="th text-right">Média</th>
                      <th className="th text-right">vs. média geral</th>
                      {desempenhoSetor.temAnterior && <th className="th text-right">vs. ciclo anterior</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {desempenhoSetor.linhas.map((l) => {
                      const cor = l.media == null ? "#94a3b8" : corNota(l.media);
                      const foco = l.media != null && l.id === desempenhoSetor.focoId;
                      const dGeral = l.media != null && desempenhoSetor.mediaGeral != null ? l.media - desempenhoSetor.mediaGeral : null;
                      const dAnt = l.media != null && l.mediaAnterior != null ? l.media - l.mediaAnterior : null;
                      return (
                        <tr
                          key={l.id}
                          className="cursor-pointer transition hover:bg-slate-50/60"
                          onClick={() => drillDesempSetor(l.id, l.nome, l.media)}
                          title={`Ver colaboradores de ${l.nome}`}
                        >
                          <td className="td">
                            <span className="flex items-center gap-2 font-medium text-slate-700">
                              {l.nome}
                              {foco && <Badge variant="warning">Atue aqui</Badge>}
                            </span>
                          </td>
                          <td className="td text-right text-slate-500 tabular-nums">{l.avaliados}/{l.total}</td>
                          <td className="td text-right">
                            <span className="font-semibold tabular-nums" style={{ color: cor }}>
                              {l.media != null ? l.media.toFixed(1) : "—"}
                            </span>
                          </td>
                          <td className="td text-right"><Delta v={dGeral} /></td>
                          {desempenhoSetor.temAnterior && <td className="td text-right"><Delta v={dAnt} /></td>}
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t border-slate-200 bg-slate-50/60">
                    <tr>
                      <td className="td font-semibold text-slate-700">Média geral</td>
                      <td className="td" />
                      <td className="td text-right font-semibold tabular-nums" style={{ color: desempenhoSetor.mediaGeral != null ? corNota(desempenhoSetor.mediaGeral) : undefined }}>
                        {desempenhoSetor.mediaGeral != null ? desempenhoSetor.mediaGeral.toFixed(1) : "—"}
                      </td>
                      <td className="td" />
                      {desempenhoSetor.temAnterior && <td className="td" />}
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className={grupoRelatorio !== "todos" && grupoRelatorio !== "desenvolvimento" ? "hidden" : ""}>
          <CardHeader
            title="Clima por setor"
            subtitle="Motivados, estáveis e desmotivados — setor com mais desmotivados no topo."
            icon={<HeartPulse className="h-[18px] w-[18px]" />}
          />
          <CardBody>
            {climaPorSetor.linhas.length === 0 ? (
              <EmptyState title="Sem dados de clima" />
            ) : (
              <div className="space-y-2">
                {climaPorSetor.linhas.map((l) => (
                  <LinhaSetorDistrib
                    key={l.id}
                    nome={l.nome}
                    foco={l.desm > 0 && l.id === climaPorSetor.focoId}
                    total={l.mot + l.est + l.desm}
                    segs={[
                      { label: "Motivados", valor: l.mot, cor: COR_HUMOR.Motivado },
                      { label: "Estáveis", valor: l.est, cor: COR_HUMOR.Estável },
                      { label: "Desmotivados", valor: l.desm, cor: COR_HUMOR.Desmotivado },
                    ]}
                    onClick={() => drillSetorPred(l.id, l.nome, "desmotivados", (c) => c.humor === "Desmotivado")}
                  />
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <Card className={grupoRelatorio !== "todos" && grupoRelatorio !== "desenvolvimento" ? "hidden" : ""}>
          <CardHeader
            title="Risco de saída por setor"
            subtitle="Baixo, médio e alto risco — setor com mais risco alto no topo."
            icon={<DoorOpen className="h-[18px] w-[18px]" />}
          />
          <CardBody>
            {riscoPorSetor.linhas.length === 0 ? (
              <EmptyState title="Sem dados de risco" />
            ) : (
              <div className="space-y-2">
                {riscoPorSetor.linhas.map((l) => (
                  <LinhaSetorDistrib
                    key={l.id}
                    nome={l.nome}
                    foco={l.alto > 0 && l.id === riscoPorSetor.focoId}
                    total={l.total}
                    segs={[
                      { label: "Baixo", valor: l.baixo, cor: COR_RISCO.Baixo },
                      { label: "Médio", valor: l.medio, cor: COR_RISCO.Médio },
                      { label: "Alto", valor: l.alto, cor: COR_RISCO.Alto },
                      { label: "Não informado", valor: l.semInformacao, cor: "#94a3b8" },
                    ]}
                    onClick={() => drillSetorPred(l.id, l.nome, "risco alto", (c) => c.riscoSaida === "Alto")}
                  />
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
        <Card className={grupoRelatorio !== "todos" && grupoRelatorio !== "pessoas" ? "hidden" : "lg:col-span-2"}>
          <CardHeader
            title="Movimentação"
            subtitle={filtroMes === 0 ? `Admissões e desligamentos · ${filtroAno}` : `Admissões e desligamentos · 12 meses até ${rotuloPeriodo}`}
            icon={<CalendarRange className="h-[18px] w-[18px]" />}
          />
          <CardBody>
            <div className="mb-3 grid grid-cols-3 gap-3">
              {/* Eram três <div> mortos. Ler "5 Admissões" e não ter os 5 nomes
                  para conferir integração, documentos e exame admissional era o
                  buraco: só o cartão de turnover abria os desligados. */}
              <button type="button" className="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-center transition hover:border-brand-200 hover:bg-brand-50/40" title="Ver quem foi admitido no período" onClick={() => drill.abrir(`Admissões · ${rotuloPeriodo}`, periodo.admit, `${periodo.admit.length} admissão(ões)`)}>
                <p className="text-lg font-semibold text-green-700">{periodo.admit.length}</p>
                <p className="text-xs text-slate-500">Admissões · {rotuloPeriodo}</p>
              </button>
              <button type="button" className="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-center transition hover:border-brand-200 hover:bg-brand-50/40" title="Ver quem saiu no período" onClick={() => drill.abrir(`Desligamentos · ${rotuloPeriodo}`, periodo.deslig, `${periodo.deslig.length} desligamento(s)`)}>
                <p className="text-lg font-semibold text-red-600">{periodo.deslig.length}</p>
                <p className="text-xs text-slate-500">Desligamentos · {rotuloPeriodo}</p>
              </button>
              <button type="button" className="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-center transition hover:border-brand-200 hover:bg-brand-50/40" title="Ver as entradas e saídas do período" onClick={() => drill.abrir(`Movimentação · ${rotuloPeriodo}`, periodo.admit.concat(periodo.deslig), `${periodo.admit.length} entrada(s) e ${periodo.deslig.length} saída(s)`)}>
                <p className={`text-lg font-semibold ${periodo.saldo >= 0 ? "text-green-700" : "text-red-600"}`}>{periodo.saldo >= 0 ? "+" : ""}{periodo.saldo}</p>
                <p className="text-xs text-slate-500">Saldo no período</p>
              </button>
            </div>
            <BarrasDuplas
              data={movimentacao.chart}
              serieA={{ nome: "Admissões", cor: "#16a34a" }}
              serieB={{ nome: "Desligamentos", cor: "#dc2626" }}
              onItemClick={drillMovimentacao}
              vazio="Nenhuma admissão nem desligamento no período."
            />
          </CardBody>
        </Card>

        <Card className={grupoRelatorio !== "todos" && grupoRelatorio !== "financeiro" ? "hidden" : ""}>
          <CardHeader
            title="Enquadramento salarial"
            subtitle="Posição frente à faixa do cargo"
            icon={<PieChart className="h-[18px] w-[18px]" />}
          />
          <CardBody>
            {enquadramento.length ? (
              <Rosca data={enquadramento} onItemClick={drillEnquadramento} />
            ) : (
              <EmptyState title="Sem dados" />
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-4">
        <Card className={grupoRelatorio !== "todos" && grupoRelatorio !== "pessoas" ? "hidden" : ""}>
          <CardHeader
            title="Tempo de casa"
            subtitle="Distribuição do quadro ativo por tempo de empresa"
            icon={<Clock className="h-[18px] w-[18px]" />}
          />
          <CardBody>
            <BarrasColoridas data={tempoDeCasa} altura={200} onItemClick={drillTempoCasa} />
          </CardBody>
        </Card>
      </div>

      <div className="mt-4">
        <Card className={grupoRelatorio !== "todos" && grupoRelatorio !== "financeiro" ? "hidden" : ""}>
          <CardHeader
            title="Viagens e diárias"
            subtitle={`Custos de deslocamento — ${rotuloPeriodo}. As diárias também compõem os ganhos do colaborador (aba Financeiro).`}
            icon={<Plane className="h-[18px] w-[18px]" />}
          />
          <CardBody>
            {dashViagens.count === 0 ? (
              <p className="text-sm text-slate-500"><span className="font-medium text-slate-600">Sem viagens no período.</span> Nenhuma diária registrada em {rotuloPeriodo}.</p>
            ) : (
              <>
                <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: "Total em diárias", valor: formatBRL(dashViagens.total) },
                    { label: "Viagens", valor: dashViagens.count },
                    { label: "Dias em campo", valor: dashViagens.dias },
                    { label: "Custo médio/viagem", valor: formatBRL(dashViagens.count ? dashViagens.total / dashViagens.count : 0) },
                  ].map((m) => (
                    <Link key={m.label} to="/custos?aba=viagens" title="Abrir Viagens e diárias" className="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2.5 text-center transition hover:border-brand-200 hover:bg-brand-50/40">
                      <p className="text-lg font-semibold text-slate-800 tabular-nums">{m.valor}</p>
                      <p className="text-xs text-slate-500">{m.label}</p>
                    </Link>
                  ))}
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  <div>
                    <p className="mb-2 text-xs font-medium text-slate-500">Gasto por colaborador (top 10)</p>
                    <BarrasVerticais
                      data={dashViagens.colabChart}
                      cor="#c2a14d"
                      moeda
                      onItemClick={(nome) => {
                        const alvo = dashViagens.colabChart.find((x) => x.nome === nome);
                        const c = alvo ? d.colabById.get(alvo.id) : undefined;
                        if (c) drill.abrir(`Diárias de ${c.nome}`, [c], "Custos de viagem no período");
                      }}
                    />
                  </div>
                  {filtroMes === 0 && (
                    <div>
                      <p className="mb-2 text-xs font-medium text-slate-500">Gasto por mês ({filtroAno})</p>
                      {/* Era o único gráfico da tela sem clique. */}
                      <BarrasVerticais
                        data={dashViagens.mesChart}
                        cor="#16334f"
                        moeda
                        onItemClick={(nome) => {
                          const i = MESES_PT.findIndex((mm) => mm.slice(0, 3).toLowerCase() === nome.slice(0, 3).toLowerCase());
                          if (i >= 0) setFiltroMes(i + 1);
                        }}
                      />
                    </div>
                  )}
                </div>
              </>
            )}
          </CardBody>
        </Card>
      </div>

      <DrillModal {...drill.props} />
    </div>
  );
}
