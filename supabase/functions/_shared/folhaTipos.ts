import { grupoAdicional, tipoPorVerba } from "./adicionais.ts";
// Espelho da classificação de src/lib/tipoDoPlano.ts. A equivalência é testada no RH.
export const codigoDoPlano = (plano: string): string => String(plano || "").trim().split("-")[0].trim();
export const nomeDoPlano = (plano: string): string => {
  const s = String(plano || "").trim();
  const i = s.indexOf("-");
  return i < 0 ? "" : s.slice(i + 1).trim();
};
const normalizar = (s: string) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const POR_NOME: [RegExp, string][] = [
  [/fgts/, "FGTS"],
  [/inss/, "INSS"],
  [/rescis/, "Rescisão"],
  [/(^|\D)13(\D|$)|decimo ?terceiro/, "13º Salário"],
  [/ferias/, "Férias"],
  [/adiantamento/, "Adiantamento"],
  [/comiss|comercial/, "Comissão"],
  [/bonus/, "Bônus"],
  [/diaria/, "Diária"],
  [/empreita|freela/, "Freelancer (Empreita)"],
  [/faxina|limpeza/, "Limpeza/Faxina"],
  [/horas? ?extras?|plantao/, "Horas Extras"],
  [/produtividade/, "Incentivo de Produtividade"],
  [/viage/, "Incentivo de Viagens"],
  [/vale ?transporte|\bvt\b/, "Vale Transporte"],
  [/estagio|bolsa/, "Estágio/Bolsa"],
  [/uniforme/, "Uniforme"],
  [/alimenta/, "Alimentação"],
  [/confraterniza|aniversario|festa/, "Confraternização"],
  [/prestacao/, "Prestação de Serviços"],
  [/treinamento|\bcursos?\b/, "Treinamentos"],
  [/farmacia|minas brasil|drogaria/, "Farmácia"],
  [/plano de saude|\bsaude\b|pro ?vida|unimed|\bamil\b|odonto/, "Plano de Saúde"],
  [/salario/, "Salário"],
];
const POR_CODIGO = new Map<string, string>([
  ["2.1.1", "Salário"],
  ["2.1.2", "Adiantamento"],
  ["2.1.3", "Férias"],
  ["2.1.4", "13º Salário"],
  ["2.1.5", "Vale Transporte"],
  ["2.1.6", "Rescisão"],
  ["2.1.7", "Estágio/Bolsa"],
  ["2.1.8", "Uniforme"],
  ["2.1.9", "FGTS"],
  ["2.1.10", "INSS"],
  ["2.1.12", "Comissão"],
  ["2.1.13", "Incentivo de Produtividade"],
  ["2.1.14", "Alimentação"],
  ["2.1.15", "Confraternização"],
  ["2.1.16", "Prestação de Serviços"],
  ["2.1.17", "Treinamentos"],
  ["2.1.18", "Farmácia"],
  ["2.1.19", "Incentivo de Viagens"],
  ["2.1.20", "Plano de Saúde"],
  ["2.3.2.1", "Limpeza/Faxina"],
  ["2.3.2.2", "Limpeza/Faxina"],
  ["2.11.1", "Freelancer (Empreita)"],
]);
export function tipoDoPlanoErp(plano: string, senao = "Outros"): string {
  const adicional = grupoAdicional(plano);
  if (adicional) return tipoPorVerba[adicional];
  const nome = normalizar(nomeDoPlano(plano));
  if (nome) {
    for (const [re, tipo] of POR_NOME) if (re.test(nome)) return tipo;
  }
  const codigo = codigoDoPlano(plano);
  if (codigo) {
    const partes = codigo.split(".");
    for (let n = partes.length; n >= 1; n--) {
      const t = POR_CODIGO.get(partes.slice(0, n).join("."));
      if (t) return t;
    }
  }
  return senao || "Outros";
}
