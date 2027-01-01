// O código já mudou de significado. A referência por pagamento só recebe o
// desdobramento se o nome, a posição e a soma das sete linhas forem válidos.
export const categoriasAdicionais = [
  ["2.1.14.1", "Diárias de trabalho", "Diárias"],
  ["2.1.14.2", "Empreitas da equipe interna", "Empreitas"],
  ["2.1.14.3", "Limpeza pela equipe", "Limpeza"],
  ["2.1.14.4", "Horas extras", "Horas extras"],
  ["2.1.14.5", "Comissão interna", "Comissão interna"],
  ["2.1.14.6", "Bônus", "Bônus"],
  ["2.1.14.7", "Incentivo por viagem a serviço", "Incentivo de viagens"],
] as const;
export function categoriasValidas(c: Record<string, number> | null | undefined, total: number) {
  return !!c && Object.keys(c).length === categoriasAdicionais.length &&
    categoriasAdicionais.every(([k]) => Number.isSafeInteger(c[k]) && c[k] >= 0) &&
    Object.values(c).reduce((a,b) => a+b, 0) === total;
}
