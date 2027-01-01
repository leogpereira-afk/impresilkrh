import { categoriasAdicionais, categoriasValidas } from "@/lib/categoriasAdicionais";
import type { ContaPlano, Pagamento } from "@/data/types";
import { adicionais } from "@/lib/adicionaisAno";
import { idMubiDe } from "@/lib/custos";
import { composicaoEmpresa, resumoEmpresa, contaPrincipal, type MesCaixa } from "@/lib/totalEmpresa";
import { tipoPorVerba } from "../../../supabase/functions/_shared/adicionais";

type Baixa = MesCaixa["baixas"][number] & { tipoFicha?: string; pista?: string };
const adicionaisRH = new Set([...Object.values(tipoPorVerba), "Incentivo de Produtividade"]);
adicionaisRH.delete(tipoPorVerba.outra);
const nomesCaixa = {
  ...adicionais,
  salario: "Salários",
  adiantamento: "Adiantamentos",
  decimo: "13º salário",
  ferias: "Férias",
  rescisao: "Rescisões",
  seguranca: "Segurança, EPI e exames",
  fgts: "Grupo FGTS",
  inss: "INSS",
  pessoal: "Outras despesas de pessoal",
  externo: "Serviços e comissões fora de pessoal",
};

// O plano de vencimentos é uma pista para a consulta, nunca um vínculo de
// pagamento. Exigir mês completo e a mesma soma na subconta, sem misturar anos.
const nomesDoPlano = new Map([
  ["diárias de trabalho", "Diárias"],
  ["empreitas da equipe interna", "Empreitas"],
  ["limpeza pela equipe", "Limpeza"],
  ["incentivo por viagem a serviço", "Incentivo de viagens"],
]);
function pistasDoPlano(m: MesCaixa, plano: ContaPlano[]) {
  const referencias = new Map<string, string>();
  const fim = new Date(Date.UTC(Number(m.mes.slice(0, 4)), Number(m.mes.slice(5)), 0))
    .toISOString()
    .slice(0, 10);
  if (!plano.length || !m.oficial || m.controle?.ate !== fim || m.api?.ate !== fim) return referencias;
  const contas = plano.filter(
    (p) => p.competencia === m.mes && p.origem === "erp" && p.codigo?.startsWith("2.1.14."),
  );
  for (const p of contas) {
    if (!p.folha || p.equivaleA || p.valor <= 0 || contas.filter((c) => c.codigo === p.codigo).length !== 1)
      continue;
    const nome = nomesDoPlano.get((p.nome || "").trim().toLocaleLowerCase("pt-BR"));
    const baixas = m.baixas.filter((l) => l.codigo === p.codigo);
    if (!nome || baixas.some((l) => l.verba === "externo" || !l.vencimento?.startsWith(m.mes + "-"))) continue;
    if (baixas.reduce((s, l) => s + l.centavos, 0) === Math.round(p.valor * 100))
      referencias.set(p.codigo, nome);
  }
  return referencias;
}

// O nome contábil pode mudar sem o código mudar. Uma ficha confirmada pode
// explicar uma subconta genérica, sem alterar a verba recebida ou o vínculo.
export function comVerbasDasFichas(meses: MesCaixa[], pagamentos: Pagamento[], plano: ContaPlano[] = []) {
  const unicos = new Map<string, Pagamento | null>();
  for (const p of pagamentos) {
    const id = idMubiDe(p);
    if (id) unicos.set(id, unicos.has(id) ? null : p);
  }
  return meses.map((m) => {
    const pistas = pistasDoPlano(m, plano);
    return {
      ...m,
      baixas: m.baixas.map((l): Baixa => {
        if (l.situacao === "Sem ficha" && l.verba === "outra" && pistas.has(l.codigo))
          return { ...l, pista: pistas.get(l.codigo) };
        if (l.situacao !== "Conferida" || (l.verba !== "outra" && l.verba !== "direto")) return l;
        const p = unicos.get(l.id);
        if (
          !p ||
          (!adicionaisRH.has(p.tipo) && p.tipo !== "Salário") ||
          !l.vencimento ||
          p.dataPagamento !== l.vencimento ||
          p.pagoEm !== l.dia ||
          Math.round(p.valor * 100) !== l.centavos
        )
          return l;
        return { ...l, tipoFicha: p.tipo };
      }),
    };
  });
}

export function nomeBaixa(l: Baixa) {
  return l.tipoFicha ? l.tipoFicha + " (RH)" : (nomesCaixa[l.verba] ?? "Verba a identificar");
}

export function baixasDaConta(m: MesCaixa, codigo: string) {
  const ate = m.base?.ate;
  return m.baixas.filter(
    (l) => ate && l.dia <= ate && l.verba !== "externo" && contaPrincipal(l.codigo) === codigo,
  );
}

// Em relatórios com plano, o valor da conta é a referência. Os títulos
// explicam o valor até o mesmo corte e nunca aumentam o total.
export function detalhesAdicionais(baixas: Baixa[], valorConta: number) {
  const grupos = new Map<string, { nome: string; centavos: number; baixas: Baixa[] }>();
  let total = 0;
  for (const l of baixas) {
    const nome = l.codigo + " · " + nomeBaixa(l);
    const g = grupos.get(nome) ?? { nome, centavos: 0, baixas: [] };
    g.centavos += l.centavos;
    total += l.centavos;
    g.baixas.push(l);
    grupos.set(nome, g);
  }
  return {
    verbas: Array.from(grupos.values()).sort((a, b) => b.centavos - a.centavos || a.nome.localeCompare(b.nome)),
    diferenca: baixas.length ? valorConta - total : null,
  };
}

export type ParcelaCaixa = { chave: string; nome: string; centavos: number; baixas: Baixa[]; revisar: boolean; diferenca?: number | null };
const rotulosFicha = new Map<string, string>(
  Object.entries(tipoPorVerba).map(([k, v]) => [v, adicionais[k as keyof typeof adicionais]]),
);
rotulosFicha.set("Incentivo de Produtividade", "Incentivo de produtividade");
// Comissão na ficha é menos específica que a comissão interna do plano.
rotulosFicha.set("Comissão", "Comissão na ficha");

function verbaDoCaixa(l: Baixa): [string, boolean] {
  if (l.verba === "outra" || l.verba === "direto") {
    if (l.tipoFicha === "Salário") return ["Salário na ficha · conferir", true];
    if (l.tipoFicha === tipoPorVerba.direto || (!l.tipoFicha && l.verba === "direto"))
      return ["Honorários sem detalhamento", true];
    const rotulo = l.tipoFicha && rotulosFicha.get(l.tipoFicha);
    if (rotulo) return [rotulo, false];
    if (l.pista) return ["Sem ficha · " + l.pista + " no plano", true];
    return [l.situacao === "Sem ficha" ? "Sem ficha do RH" : "Verba a identificar", true];
  }
  if (Object.prototype.hasOwnProperty.call(adicionais, l.verba)) return [nomeBaixa(l), false];
  return ["Verba a identificar", true];
}

function agrupar(parcelas: ParcelaCaixa[]) {
  const grupos = new Map<string, ParcelaCaixa>();
  for (const p of parcelas) {
    const g = grupos.get(p.chave) ?? { ...p, centavos: 0, baixas: [] };
    g.centavos += p.centavos;
    g.revisar ||= p.revisar;
    if (p.diferenca !== undefined) g.diferenca = g.diferenca === null || p.diferenca === null
      ? null : (grupos.has(p.chave) ? g.diferenca ?? 0 : 0) + p.diferenca;
    g.baixas.push(...p.baixas);
    grupos.set(p.chave, g);
  }
  return Array.from(grupos.values()).sort(
    (a, b) =>
      Number(a.revisar) - Number(b.revisar) || b.centavos - a.centavos || a.nome.localeCompare(b.nome, "pt-BR"),
  );
}

// O comparativo por pagamento fornece o valor da categoria. A ficha e os
// títulos explicam o lançamento, sem redistribuir o caixa nem alterar o RH.
export function categoriasDoPlano(m: MesCaixa, valor: number, ate: string): ParcelaCaixa[] | null {
  const c = m.controle;
  const valores = c?.categorias;
  if (!m.oficial || !c || !valores || c.ate > ate || !categoriasValidas(valores, c.adicionais)) return null;
  const baixas = baixasDaConta(m, "2.1.14").filter(l => l.dia <= ate);
  const parcelas = categoriasAdicionais.map(([codigo, , nome]): ParcelaCaixa => {
    const grupo = baixas.filter(l => l.codigo === codigo && l.dia <= c.ate);
    const centavos = valores[codigo];
    const diferenca = m.noCorte ? centavos - grupo.reduce((s,l)=>s+l.centavos,0) : null;
    return { chave: codigo, nome, centavos, baixas: grupo, diferenca,
      revisar: diferenca !== 0 || grupo.some(l => l.situacao !== "Conferida" || verbaDoCaixa(l)[1]) };
  });
  const fora = baixas.filter(l => l.dia <= c.ate && !Object.prototype.hasOwnProperty.call(valores, l.codigo));
  if (fora.length) parcelas.push({
    chave: "origem", nome: "Baixas sem subconta do plano", centavos: 0, baixas: fora,
    revisar: true, diferenca: m.noCorte ? -fora.reduce((s,l)=>s+l.centavos,0) : null,
  });
  const depois = baixas.filter(l=>l.dia > c.ate);
  const posterior = depois.reduce((s,l)=>s+l.centavos,0);
  if (c.adicionais + posterior !== valor) return null;
  if (depois.length) parcelas.push({chave: "posterior", nome: "Após o corte do plano",
    centavos: posterior, baixas: depois, revisar: true });
  return parcelas;
}

export function abrirConta(m: MesCaixa, valor: number, ate: string) {
  const oficiais = categoriasDoPlano(m,valor,ate);
  if (oficiais) return oficiais;
  const linhas = m.baixas.filter(
    (l) => l.dia <= ate && l.verba !== "externo" && contaPrincipal(l.codigo) === "2.1.14",
  );
  const partes = agrupar(
    linhas.map((l) => {
      const [nome, revisar] = verbaDoCaixa(l);
      return { chave: "verba:" + nome, nome, revisar, centavos: l.centavos, baixas: [l] };
    }),
  );
  const saldo = valor - partes.reduce((s, p) => s + p.centavos, 0);
  if (saldo)
    partes.push({
      chave: "saldo",
      nome: linhas.length ? "Diferença do plano" : "Plano sem baixas detalhadas",
      revisar: true,
      centavos: saldo,
      baixas: [],
    });
  return partes;
}

export function abrirAno(meses: MesCaixa[]) {
  let lidos = 0;
  const linhas = meses
    .flatMap((m) => {
      const total = resumoEmpresa(m).total;
      if (!total || (!m.oficial && !m.api)) return [];
      const codigos = composicaoEmpresa(m).flatMap((t) => t.contas);
      if (!codigos.length && total.pessoal !== 0) return [];
      lidos++;
      const valor = codigos.find(([k]) => k === "2.1.14")?.[1] ?? 0;
      return abrirConta(m, valor, total.ate).map((g) => ({ ...g, mes: m.mes, ate: total.ate }));
    })
    .sort((a, b) => b.mes.localeCompare(a.mes));
  const grupos = agrupar(linhas).map((g) => (g.chave === "saldo" ? { ...g, nome: "Diferença do plano" } : g));
  return {
    lidos,
    linhas,
    grupos,
    total: grupos.reduce((n, g) => n + g.centavos, 0),
    pendente: grupos.reduce((n, g) => n + (g.revisar && g.chave !== "saldo" ? g.centavos : 0), 0),
    diferenca: grupos.reduce((s,g)=>s+(g.chave === "saldo" ? g.centavos : g.diferenca ?? 0),0),
    comPlano: linhas.some(l=>l.chave.startsWith("2.1.14.")),
  };
}
