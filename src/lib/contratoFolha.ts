import type { Colaborador } from "@/data/types";

export const tiposContrato = ["CLT", "Freelancer", "PJ/MEI", "Estágio", "Autônomo", "Pró-labore"] as const;
export type TipoContrato = typeof tiposContrato[number] | "A confirmar";
type Ficha = Pick<Colaborador, "tipoContrato" | "statusId">;

function reconhecer(valor?: string | null): TipoContrato | undefined {
  const chave = valor?.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  switch (chave) {
    case "clt": return "CLT";
    case "freelancer": case "freelance": return "Freelancer";
    case "pj": case "mei": case "pj/mei": return "PJ/MEI";
    case "estagio": case "estagiario": case "estagiaria": return "Estágio";
    case "autonomo": case "autonoma": return "Autônomo";
    case "pro-labore": case "pro labore": return "Pró-labore";
  }
}

// Não inferir CLT de matrícula, salário, cargo ou situação funcional.
// Um cadastro com vínculos contraditórios também precisa de revisão.
export function contratoDaFicha(ficha?: Partial<Ficha>, situacao?: string): TipoContrato {
  const informados = new Set([reconhecer(ficha?.tipoContrato), reconhecer(ficha?.statusId), reconhecer(situacao)]);
  informados.delete(undefined);
  return informados.size === 1 ? [...informados][0]! : "A confirmar";
}
