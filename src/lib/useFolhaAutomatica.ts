import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Colaborador, Pagamento } from "@/data/types";
import type { Sessao } from "./session";
import { ehRH } from "./rbac";
import { assinarSync, leituraFinanceira, tentarSincronizarFinanceiro } from "./sync";
import { diaDaRodada } from "./folhaDiaria";
import { competenciasParciais } from "./folhaDiariaCobertura";
import { useFolhaDiaria } from "./useConsultaFolha";

// O Painel inicial e o Financeiro precisam esperar a mesma leitura e a mesma
// janela de competência. Só usa a RPC administrativa se a tela tem acesso.
export function useFolhaAutomatica(sessao: Sessao | null, hoje: string, pessoas: Colaborador[], pagamentos: Pagamento[]) {
  const leitura = useSyncExternalStore(assinarSync, leituraFinanceira, leituraFinanceira);
  useEffect(() => {
    if (sessao && leitura.estado === "inicial" && leituraFinanceira().estado === "inicial") {
      tentarSincronizarFinanceiro();
    }
  }, [sessao, leitura.estado]);
  const sessaoFinanceira = sessao && ehRH(sessao) ? sessao.perfil + ":" + sessao.colaboradorId : "";
  const { dados: diaria, erro: semSituacao } = useFolhaDiaria(sessaoFinanceira);
  const esperada = diaDaRodada();
  const pronta = !semSituacao && leitura.estado === "pronta";
  const incompletas = useMemo(() => sessao
    ? competenciasParciais(hoje, esperada, pessoas, pagamentos, diaria, pronta)
    : new Set<string>(), [sessao, hoje, esperada, pessoas, pagamentos, diaria, pronta]);
  return { leitura, diaria, esperada, semSituacao, incompletas, sessaoFinanceira };
}
