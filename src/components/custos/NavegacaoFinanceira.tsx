import { useLayoutEffect, useRef } from "react";
import { ChartNoAxesCombined, LayoutDashboard } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import "./NavegacaoFinanceira.css";

type CabecalhoProps = {
  aba: string;
  dashboards: boolean;
  master: boolean;
  reuniao: boolean;
  abrir: (aba: string) => void;
};

export function CabecalhoFinanceiro({ aba, dashboards, master, reuniao, abrir }: CabecalhoProps) {
  return (
    <PageHeader title="Financeiro do RH" className="gc-head">
      {dashboards && !reuniao && (
        <div className="fin-atalhos">
          {aba !== "gestao" && <button type="button" onClick={() => abrir("gestao")}>
            <LayoutDashboard size={16} />Painel de gestão
          </button>}
          {aba !== "dashboards" && <button type="button" onClick={() => abrir("dashboards")}>
            <ChartNoAxesCombined size={16} />Dashboards
          </button>}
        </div>
      )}
      <label>Área financeira
        <select value={aba} disabled={(aba === "gestao" || aba === "dashboards") && reuniao}
          onChange={e => abrir(e.target.value)}>
          <optgroup label="Análise">
            <option value="gestao">Painel de gestão</option>
            {dashboards && <option value="dashboards">Dashboards</option>}
          </optgroup>
          <optgroup label="Pagamentos e custos">
            <option value="global">Caixa e folha</option>
            <option value="custos">Por pessoa</option>
            <option value="adicionais">Adicionais do ano</option>
            <option value="encargos">Reservas estimadas</option>
            {master && <option value="societarias">Pagamentos societários</option>}
          </optgroup>
          <optgroup label="Relatórios e conferência">
            <option value="relatorios">Relatórios financeiros</option>
            <option value="sync">Importação e conferência</option>
          </optgroup>
          <optgroup label="Deslocamentos">
            <option value="viagens">Viagens e diárias</option>
          </optgroup>
        </select>
      </label>
    </PageHeader>
  );
}

// A rolagem é interna ao RH. Uma troca de visão não deve deixar o usuário
// no meio da nova tabela. Atualizações de dados e filtros não movem a tela.
export function useInicioFinanceiro(visao: string | number, individual: boolean) {
  const painel = useRef<HTMLDivElement>(null);
  const anterior = useRef(visao);
  useLayoutEffect(() => {
    const mudou = anterior.current !== visao;
    anterior.current = visao;
    const el = painel.current;
    if (!mudou || individual || !el) return;
    if (el.classList.contains("sf-focus")) {
      el.scrollTop = 0;
      return;
    }
    const pagina = el.closest("#conteudo-rh");
    if (pagina && el.getBoundingClientRect().top < pagina.getBoundingClientRect().top) {
      pagina.scrollTop = 0;
    }
  }, [visao, individual]);
  return painel;
}
