// O nome da conta mudou de posição duas vezes. Limitar também a árvore
// evita misturar, por exemplo, material de limpeza com serviços de faxina.
export const adicionais = {
  comissao: "Comissão interna",
  extra: "Horas extras",
  bonus: "Bônus",
  diaria: "Diárias",
  empreita: "Empreita",
  limpeza: "Limpeza",
  viagem: "Incentivo de viagens",
  direto: "Honorários sem detalhamento",
  outra: "Subconta a classificar",
};
export type Verba = keyof typeof adicionais;
export type MovimentoAdicional = {
  id: string;
  codigo: string;
  verba: Verba;
  centavos: number;
  dia: string;
  vencimento: string | null;
  dre: boolean;
};

export const tipoPorVerba: Record<Verba, string> = {
  comissao: "Comissão",
  extra: "Horas Extras",
  bonus: "Bônus",
  diaria: "Diária",
  empreita: "Freelancer (Empreita)",
  limpeza: "Limpeza/Faxina",
  viagem: "Incentivo de Viagens",
  direto: "Honorários adicionais",
  outra: "Outros",
};

const porNome: Record<string, Verba> = {
  "comissao interna": "comissao",
  comissao: "comissao",
  "hora extra": "extra",
  "horas extras": "extra",
  bonus: "bonus",
  diaria: "diaria",
  diarias: "diaria",
  empreita: "empreita",
  limpeza: "limpeza",
  faxina: "limpeza",
  "incentivo de viagem": "viagem",
  "incentivo de viagens": "viagem",
  "honorarios adicionais": "direto",
  penduricalhos: "direto",
};
export function grupoAdicional(plano: string): Verba | null {
  const m = /^2\.1\.(11|14)((?:\.\d+)*)\s*-\s*(.+)$/.exec(plano.trim());
  if (!m) return null;
  const nome = m[3].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  if (Object.prototype.hasOwnProperty.call(porNome, nome)) return porNome[nome];
  if (
    !m[2] ||
    /^(regular|uniforme|alimentacao|refeicao|rescisao|contribuicao sindical|material de limpeza)\b/.test(nome)
  ) return null;
  return "outra";
}

export function periodoAdicionais(mes: string, hoje: string) {
  const [ano, numero] = mes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(ano, numero, 0)).toISOString().slice(0, 10);
  if (mes < "2026-01" || mes > hoje.slice(0, 7)) throw new Error("Mês fora da consulta");
  return { inicio: mes + "-01", fim: ultimo < hoje ? ultimo : hoje };
}

const iso = (valor: unknown) => {
  const dia = String(valor ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(dia) && Number.isFinite(Date.parse(dia)) &&
      new Date(dia).toISOString().slice(0, 10) === dia
    ? dia
    : null;
};
function centavos(valor: unknown) {
  const s = String(valor ?? "").trim().replace(/^R\$\s*/, "");
  const convertido = /^-?(\d+|\d{1,3}(\.\d{3})+),\d+$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s;
  const n = Number(convertido);
  const cent = Math.sign(n) * Math.round(Math.abs(n) * 100);
  if (!/^-?\d+(\.\d+)?$/.test(convertido) || !Number.isSafeInteger(cent)) {
    throw new Error("Baixa sem valor válido");
  }
  return cent;
}

// O ERP pode mandar várias baixas no mesmo título e valor zero no cabeçalho.
// Ler as parcelas no intervalo apenas uma vez. Nenhum dado sobre a pessoa
// ou a descrição do título é necessário para a conferência de caixa.
export function baixasDoTitulo(t: Record<string, unknown>, inicio: string, fim: string): MovimentoAdicional[] {
  const plano = String(t.plano_contas ?? "");
  const verba = grupoAdicional(plano);
  if (!verba) return [];
  return movimentosDoTitulo(t, inicio, fim, verba);
}

export function movimentosDoTitulo<V extends string>(t: Record<string, unknown>, inicio: string, fim: string, verba: V) {
  const plano = String(t.plano_contas ?? "");
  const id = String(t.id ?? "").trim();
  if (!/^\d{1,18}$/.test(id)) throw new Error("Título sem identificação");
  const codigo = plano.split("-")[0].trim();
  const vencimento = iso(t.data_vencimento);
  const dre = String(t.compoe_dre ?? "").trim().toLowerCase() === "sim";
  const partes = Array.isArray(t.pagamentos) && t.pagamentos.length
    ? t.pagamentos
    : [{ data_pagamento: t.data_pagamento || t.data_credito, valor: t.valor_pagamento }];
  const porDia = new Map<string, number>();
  const parcelas = new Map<string, string>();
  for (const p of partes) {
    const dia = iso(p.data_pagamento || p.data_credito);
    if (!dia) throw new Error("Baixa sem data válida");
    if (dia < inicio || dia > fim) continue;
    const valor = centavos(p.valor);
    const chave = String(p.id_pagamento ?? p.pagamento_id ?? p.id ?? "").trim();
    if (chave) {
      const soma = dia + ":" + valor;
      const antes = parcelas.get(chave);
      if (antes && antes !== soma) throw new Error("Parcela divergente");
      if (antes) continue;
      parcelas.set(chave, soma);
    }
    porDia.set(dia, (porDia.get(dia) ?? 0) + valor);
  }
  return [...porDia].map(([dia, valor]) => ({ id, codigo, verba, centavos: valor, dia, vencimento, dre }));
}
