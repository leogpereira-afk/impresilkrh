// Testes com dados fictícios.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { Freelancer, Pagamento } from "@/data/types";
import { supabase } from "@/lib/supabase";
import { caixaDaEmpresa } from "@/lib/caixaEmpresa";
import { apurarAdicionais, filtrarAdicionais, type CaixaMes } from "@/lib/adicionaisAno";
import { SincronizarCaixa, VincularFreelancer } from "./VincularFreelancer";

vi.mock("@/lib/supabase", () => ({ supabase: { rpc: vi.fn() } }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const dia = "2026-01-20";
const linha = {id:"91", codigo:"2.1.14.2", dia, vencimento:dia, centavos:1734, verba:"outra" as const, dre:true};
const referencia = {...linha,contrato:"teste",historico:true,valido:true};
const dados = {ate:dia,em:dia,empresas:{propria:1,outra:0,numero:0,ausente:0,conflito:0},outras:[],linhas:[linha]};
const mes: CaixaMes = {mes:"2026-01",estado:"concluida",caixa:true,rodada:dia,dados};
const com = {...mes,dados:{...dados,freelancers:{"91":referencia}}};
const ano = (m:CaixaMes, p:Pagamento[] = []) => apurarAdicionais(2026,dia,[m],p,false);
it("a referência é da baixa original e mantém os totais sem criar pagamento de folha", () => {
  const antes = caixaDaEmpresa(2026,dia,dia,[mes],[]);
  const depois = caixaDaEmpresa(2026,dia,dia,[com],[]);
  expect(antes.total).toBe(1734);
  expect(depois.total).toBe(antes.total);
  expect(depois.meses[0].cruzado).toBe(1734);
  expect(ano(com).linhas[0]).toMatchObject({prestador:referencia,motivo:"",verba:"empreita"});
  expect(filtrarAdicionais(ano(com).linhas,{titulo:"91"}).total).toMatchObject({quantidade:1,mubi:1734,revisar:0});
  expect(filtrarAdicionais(ano(com).linhas,{titulo:"9"}).linhas).toHaveLength(0);
});
it("divergências, conflito de folha e duplicidades devolvem o vínculo à revisão", () => {
  for (const alteracao of [{centavos:123},{valido:false},{dia:"2026-01-19"},{codigo:"2.1.14.1"}]) {
    const m = {...mes,dados:{...dados,freelancers:{"91":{...referencia,...alteracao}}}};
    expect(ano(m).linhas[0].motivo).toBe("Conferir vínculo");
  }
  expect(ano(com,[{id:"mubi-91",idMubi:"91"} as Pagamento]).linhas[0].motivo).toBe("Conferir vínculo");
  expect(ano({...com,dados:{...com.dados,linhas:[linha,linha]}}).linhas.every(l=>!!l.motivo)).toBe(true);
});
it("a prestação histórica exige confirmação e clique duplo envia um único pedido",async()=>{
  const el=document.createElement("div"), root=createRoot(el), atualizar=vi.fn();
  const contrato={id:"teste",nome:"Ficha teste",idPessoa:String(25).padStart(6,"0"),contratoInicio:"2026-04-01",contratoFim:"2026-05-01"} as Freelancer;
  const rpc=vi.mocked(supabase!.rpc);
  rpc.mockClear().mockResolvedValue({data:"gravado",error:null} as never);
  try {
    await act(async()=>root.render(<VincularFreelancer linha={linha} contratos={[contrato]} bloqueado={false} atualizar={atualizar} />));
    await act(async()=>el.querySelector("button")!.click());
    await act(async()=>{
      const s=el.querySelector("select")!;
      s.value="teste";
      s.dispatchEvent(new Event("change",{bubbles:true}));
    });
    expect(el.textContent).toContain("fora da vigência");
    await act(async()=>{
      const inp=el.querySelector("input")!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(inp,"PIXTESTE01");
      inp.dispatchEvent(new Event("input",{bubbles:true}));
    });
    const salvar=el.querySelector("button")!;
    expect(salvar.disabled).toBe(true);
    await act(async()=>el.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
    await act(async()=>{salvar.click();salvar.click();});
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("rh_vincular_freelancer",expect.objectContaining({p_historico:true,p_titulo:"91",p_centavos:1734}));
    expect(atualizar).toHaveBeenCalledTimes(1);
  } finally {await act(async()=>root.unmount());}
});
it("a releitura é explícita e só consulta o ano escolhido",async()=>{
  const el=document.createElement("div"), root=createRoot(el), atualizar=vi.fn();
  const rpc=vi.mocked(supabase!.rpc);
  rpc.mockClear().mockResolvedValue({data:null,error:null} as never);
  const conf=vi.spyOn(window,"confirm").mockReturnValueOnce(false).mockReturnValue(true);
  try{
    await act(async()=>root.render(<SincronizarCaixa ano={2026} bloqueado={false} atualizar={atualizar} />));
    await act(async()=>el.querySelector("button")!.click());
    expect(rpc).not.toHaveBeenCalled();
    await act(async()=>el.querySelector("button")!.click());
    expect(rpc).toHaveBeenCalledWith("rh_sincronizar_caixa",{p_ano:2026});
    expect(atualizar).toHaveBeenCalledTimes(1);
  } finally {conf.mockRestore();await act(async()=>root.unmount());}
});
