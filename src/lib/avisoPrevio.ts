import type { Colaborador, Movimentacao } from "@/data/types";
import { diasDeCalendario, parseData } from "./format";

export interface PessoaEmAviso {
  c: Colaborador;
  fim: string | null;
  dias: number | null;
}

const normalizar = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const dataValida = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !!parseData(s);

// O aviso registra a comunicação e o término no mesmo texto. Só a data
// explicitamente identificada como término serve de previsão.
function termino(m: Movimentacao): string | null {
  const texto = normalizar(m.descricao ?? "");
  const rotulo = /\b(?:termino|fim)(?: previsto)? do aviso(?: previo)?\s*[:–-]?\s*/g;
  const partes = texto.split(rotulo);
  if (partes.length !== 2) return null;
  const data = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\b/.exec(partes[1]);
  if (!data) return null;
  const iso = [data[3], data[2].padStart(2, "0"), data[1].padStart(2, "0")].join("-");
  return dataValida(iso) && iso >= m.data ? iso : null;
}

// A previsão não é uma baixa. dataDesligamento já retira a ficha do quadro.
function preverFim(c: Colaborador, movimentos: Movimentacao[]): string | null {
  const saida = c.dataDesligamento;
  if (saida && !dataValida(saida)) return null;
  const avisos = movimentos.filter(m => m.colaboradorId === c.id && normalizar(m.tipo ?? "") === "aviso previo"
    && (!c.dataAdmissao || m.data >= c.dataAdmissao));
  if (!avisos.length) return saida || null;
  if (avisos.some(m => !dataValida(m.data))) return null;
  const ultimo = avisos.reduce((data, m) => m.data > data ? m.data : data, "");
  const datas = new Set(avisos.filter(m => m.data === ultimo).map(termino));
  if (saida) datas.add(saida);
  return datas.size === 1 ? [...datas][0] : null;
}

export function quemEstaEmAviso(escopo: Colaborador[], movimentos: Movimentacao[], hoje: Date): PessoaEmAviso[] {
  return escopo
    .filter(c => c.statusId === "aviso" && !(diasDeCalendario(c.dataDesligamento, hoje) < 0))
    .map(c => {
      const fim = preverFim(c, movimentos);
      return { c, fim, dias: fim ? diasDeCalendario(fim, hoje) : null };
    })
    .sort((a, b) => (a.dias ?? Infinity) - (b.dias ?? Infinity) || a.c.nome.localeCompare(b.c.nome, "pt-BR"));
}
