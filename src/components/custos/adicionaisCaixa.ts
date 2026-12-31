import type { Pagamento } from "@/data/types";
import { adicionais } from "@/lib/adicionaisAno";
import { idMubiDe } from "@/lib/custos";
import { contaPrincipal, type MesCaixa } from "@/lib/totalEmpresa";
import { tipoPorVerba } from "../../../supabase/functions/_shared/adicionais";

type Baixa = MesCaixa["baixas"][number] & { tipoFicha?: string };
const adicionaisRH = new Set([...Object.values(tipoPorVerba), "Incentivo de Produtividade"]);
adicionaisRH.delete(tipoPorVerba.outra);
const nomesCaixa = {
  ...adicionais, salario: "Salários", adiantamento: "Adiantamentos", decimo: "13º salário", ferias: "Férias",
  rescisao: "Rescisões", seguranca: "Segurança, EPI e exames", fgts: "Grupo FGTS", inss: "INSS",
  pessoal: "Outras despesas de pessoal", externo: "Serviços e comissões fora de pessoal",
};

// O nome contábil pode mudar sem o código mudar. Uma ficha confirmada pode
// explicar uma subconta genérica, sem alterar a verba recebida ou o vínculo.
export function comVerbasDasFichas(meses: MesCaixa[], pagamentos: Pagamento[]) {
  const unicos = new Map<string, Pagamento | null>();
  for (const p of pagamentos) {
    const id = idMubiDe(p);
    if (id) unicos.set(id, unicos.has(id) ? null : p);
  }
  return meses.map((m) => ({
    ...m,
    baixas: m.baixas.map((l): Baixa => {
      if (l.situacao !== "Conferida" || l.verba !== "outra") return l;
      const p = unicos.get(l.id);
      if (!p || !adicionaisRH.has(p.tipo) || !l.vencimento || p.dataPagamento !== l.vencimento ||
        p.pagoEm !== l.dia || Math.round(p.valor * 100) !== l.centavos) return l;
      return { ...l, tipoFicha: p.tipo };
    }),
  }));
}

export function nomeBaixa(l: Baixa) {
  return l.tipoFicha ? l.tipoFicha + " (RH)" : nomesCaixa[l.verba] ?? "Verba a identificar";
}

export function baixasDaConta(m: MesCaixa, codigo: string) {
  const ate = m.base?.ate;
  return m.baixas.filter((l) => ate && l.dia <= ate && l.verba !== "externo" && contaPrincipal(l.codigo) === codigo);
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
