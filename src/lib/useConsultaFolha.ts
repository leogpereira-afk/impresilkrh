import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import type { CaixaMes } from "./adicionaisAno";
import type { MesDiario } from "./folhaDiaria";

type Lista = MesDiario[] | CaixaMes[];
type Consulta<T extends Lista> = {
  chave: string;
  dados: T | null;
  erro: boolean;
  lendo: boolean;
};
type Servidor = NonNullable<typeof supabase>;

// Só lê as consultas já preparadas pela rotina diária. Uma indisponibilidade
// não pode esvaziar a tela, disparar importação ou cruzar contas e exercícios.
function useConsulta<T extends Lista>(
  chave: string, ano: number, carregar: (db: Servidor, ano: number, signal: AbortSignal) => Promise<T>,
) {
  const [ultima, guardar] = useState<Consulta<T>>();
  const [tentativa, atualizar] = useState(0);
  useEffect(() => {
    if (!chave) { guardar(undefined); return; }
    let saiu = false;
    let timer: number;
    let controle: AbortController | undefined;
    async function consultar() {
      if (saiu || controle) return;
      window.clearTimeout(timer);
      controle = new AbortController();
      const atual = controle;
      const limite = window.setTimeout(() => atual.abort(), 15000);
      guardar(ant => ({ chave, dados: ant?.chave === chave ? ant.dados : null, erro: ant?.chave === chave && ant.erro, lendo: true }));
      let intervalo = 30000;
      try {
        if (!supabase) throw new Error("Conexão indisponível");
        // O cliente HTTP pode ficar preso durante a renovação da sessão, antes
        // de a requisição observar o AbortSignal. Descartar também a resposta tardia.
        const cancelada = new Promise<never>((_, rejeitar) => atual.signal.addEventListener("abort",
          () => rejeitar(new Error("Tempo esgotado")), { once: true }));
        const dados = await Promise.race([carregar(supabase, ano, atual.signal), cancelada]);
        if (saiu) return;
        if (atual.signal.aborted) throw new Error("Tempo esgotado");
        guardar({ chave, dados, erro: false, lendo: false });
        if (dados.length && dados.every(m => m.estado === "concluida")) intervalo = 300000;
      } catch {
        if (!saiu) guardar(ant => ({ chave, dados: ant?.chave === chave ? ant.dados : null, erro: true, lendo: false }));
      } finally {
        window.clearTimeout(limite);
        controle = undefined;
        if (!saiu) timer = window.setTimeout(consultar, intervalo);
      }
    }
    const voltou = () => { if (document.visibilityState !== "hidden") void consultar(); };
    void consultar();
    window.addEventListener("online", voltou);
    document.addEventListener("visibilitychange", voltou);
    return () => {
      saiu = true;
      controle?.abort();
      window.clearTimeout(timer);
      window.removeEventListener("online", voltou);
      document.removeEventListener("visibilitychange", voltou);
    };
  }, [chave, ano, tentativa, carregar]);
  const atual = chave && ultima?.chave === chave ? ultima : null;
  return {
    dados: atual?.dados ?? null, erro: atual?.erro ?? false, lendo: atual?.lendo ?? !!chave,
    atualizar: () => atualizar(n => n + 1),
  };
}

async function lerRodadas(db: Servidor, _ano: number, signal: AbortSignal): Promise<MesDiario[]> {
  const { data, error } = await db.rpc("rh_folha_situacao").abortSignal(signal);
  if (error || !Array.isArray(data) || !data.length ||
    data.some(m => !m || typeof m.competencia !== "string" || typeof m.rodada !== "string" ||
      !["aguardando", "enviada", "processando", "concluida", "falha"].includes(m.estado) ||
      (m.estado === "concluida" && !m.resumo)) ||
    new Set(data.map(m => m.competencia)).size !== data.length) throw new Error("Situação indisponível");
  return data;
}

async function lerAdicionais(db: Servidor, ano: number, signal: AbortSignal): Promise<CaixaMes[]> {
  const { data, error } = await db.rpc("rh_adicionais_ano", { p_ano: ano }).abortSignal(signal);
  if (error || !Array.isArray(data) || data.some(m => !m || typeof m.mes !== "string" ||
    !m.mes.startsWith(ano + "-") || (m.dados && !Array.isArray(m.dados.linhas)))) {
    throw new Error("Leitura indisponível");
  }
  return data;
}

export const useFolhaDiaria = (sessao: string) => useConsulta(sessao, 0, lerRodadas);
export const useCaixaAno = (ano: number, sessao: string) =>
  useConsulta(sessao && ano >= 2026 ? sessao + ":" + ano : "", ano, lerAdicionais);
