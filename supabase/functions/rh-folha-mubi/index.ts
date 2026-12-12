// Trabalhador dedicado. Sem rota de consulta, sem CORS e sem entrada de
// dados financeiros por HTTP. Só uma reserva emitida pelo banco permite ler.
import { baixasDoTitulo, periodoAdicionais, type MovimentoAdicional } from "../_shared/adicionais.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { avaliarTitulo, fichasPorTitulo, importacoesDoMes, validarPagina, referenciaIndividual, type CodigoConfirmado, type PessoaFolha } from "../_shared/folhaDiaria.ts";
import { codigoDoPlano, nomeDoPlano, tipoDoPlanoErp } from "../_shared/folhaTipos.ts";
import { idGravado, idsAnteriores } from "../_shared/idPessoa.ts";
import { decidirPaginacao } from "../_shared/paginacao.ts";
import { contaApontadaAoSocio } from "../_shared/socioConta.ts";
import { incluirPagamentoNaConferencia, prepararReferenciasPessoas } from "../_shared/pagamentosPessoas.ts";
import { codigoDeReferencia, ehConfidencialEquivalente, equivalenciasDeContas } from "../_shared/renumeracao.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } });
type Registro = Record<string, unknown>;
type Reserva = { caixa?: boolean; competencia: string; page: number; execucao: string; hoje: string; codigos?: Record<string, CodigoConfirmado> };
const texto = (v: unknown) => String(v ?? "").trim();
function moeda(v: unknown) {
  const s = texto(v).replace(/R\$|\s/g, "");
  const n = /^(\d+|\d{1,3}(\.\d{3})+),\d+$/.test(s) ? s.replaceAll(".", "").replace(",", ".") : s;
  return /^\d+(\.\d+)?$/.test(n) ? Number(n) : NaN;
}
async function registros(colecao: string, competencia?: string): Promise<Registro[]> {
  const lista: Registro[] = [];
  for (let inicio = 0; ; inicio += 500) {
    const consulta = admin.from("registros").select("registro")
      .eq("colecao", colecao).eq("apagado", false).order("id").range(inicio, inicio + 499);
    if (competencia) consulta.eq("registro->>competencia", competencia);
    const { data, error } = await consulta;
    if (error || !data) throw new Error("Leitura incompleta");
    for (const r of data) lista.push(r.registro);
    if (data.length < 500) return lista;
  }
}
async function conferir(itens: Registro[], tarefa: Reserva, inicio: string, fim: string) {
  const [fichas, plano, cfg, gestores, pagamentos] = await Promise.all([
    registros("colaboradores"), registros("planoContas"),
    admin.from("config_global").select("config").eq("id", true).single(),
    admin.from("perfis").select("colaborador_id").eq("perfil", "ADMIN_RH"),
    registros("pagamentos", tarefa.competencia),
  ]);
  const importacoes = importacoesDoMes(pagamentos, tarefa.competencia);
  const fichasAnteriores = fichasPorTitulo(pagamentos, tarefa.competencia);
  if (!cfg.data?.config || cfg.error || !fichas.length || gestores.error) throw new Error("Cadastro indisponível");
  const config = cfg.data.config;
  const master = Deno.env.get("RH_MASTER_COLAB_ID");
  const pessoas: PessoaFolha[] = fichas.map(p => ({
    id: texto(p.id), cpf: texto(p.cpf), nome: texto(p.nome),
    ids: [idGravado(p), ...idsAnteriores(p)].filter(Boolean),
    impedida: !idGravado(p) || !!p.idPessoaBloqueado || p.ehDirecao === true || p.statusId === "direcao"
      || p.id === master || (!master && gestores.data?.some(g => g.colaborador_id === p.id)),
  }));
  const referencias = prepararReferenciasPessoas(pessoas, [...Object.keys(config.vinculosMubiTitulo ?? {}), ...fichasAnteriores.keys()]);
  const contador = plano.filter(p => p.origem !== "erp" && p.codigo && p.competencia);
  const mes = contador.map(p => texto(p.competencia)).sort().pop();
  if (!mes) throw new Error("Sem referência contábil");
  const contas = contador.filter(p => p.competencia === mes).map(p => ({ codigo: texto(p.codigo), nome: texto(p.nome) }));
  const atuais = new Map<string, { codigo: string; nome: string }>();
  for (const i of itens) {
    const plano = texto(i.plano_contas);
    const codigo = codigoDoPlano(plano);
    if (codigo) atuais.set(codigo, { codigo, nome: nomeDoPlano(plano) });
  }
  const eq = equivalenciasDeContas(contas, [...atuais.values()], { prefixosConfidenciais: ["2.14"] });
  const deFolha = (c: string) => /^2\.(1\.|3\.2\.[12](\.|$)|11\.1(\.|$))/.test(c);
  const contexto = { competencia: tarefa.competencia, hoje: tarefa.hoje, inicio, fim };
  const linhas = [];
  const baixas: MovimentoAdicional[] = [];
  for (const i of itens) {
    const planoContas = texto(i.plano_contas);
    const codigo = codigoDoPlano(planoContas);
    const nome = nomeDoPlano(planoContas);
    const equivaleA = codigoDeReferencia(codigo, eq.mapa);
    const sigilosa = ehConfidencialEquivalente({ codigo, nome }, ["2.14"], eq)
      || contaApontadaAoSocio({ codigo, nome, equivaleA }, config.vinculosSocioConta ?? {});
    const contaFolha = deFolha(codigo) || deFolha(equivaleA ?? "");
    if (tarefa.caixa) {
      if (!sigilosa) baixas.push(...baixasDoTitulo(i, inicio, fim));
      continue;
    }
    if (!incluirPagamentoNaConferencia(i, referencias, contaFolha, sigilosa)) continue;
    const documentos = [...new Set([i.origem_cnpj, i.origem_cpf, i.origem_cpf_cnpj]
      .map(texto).filter(Boolean).map(d => d.replace(/\D/g, "") || "invalido"))];
    const origemIndividual = texto(i.origem_tipo).toLowerCase() === "colaborador";
    const nomeOrigem = texto(i.origem).replace(/^colab\s*:\s*/i, "");
    const legado = importacoes.get(texto(i.id));
    const usaCodigo = !!legado || tarefa.competencia > "2026-08";
    const ref = await referenciaIndividual(i, nomeOrigem, usaCodigo ? tarefa.codigos ?? {} : {});
    const candidato = avaliarTitulo({
      idMubi: texto(i.id), nome: nomeOrigem, fichaPorCodigo: ref?.ficha, rotuloDivergente: ref?.mudou,
      cpfCnpj: documentos[0] || null, conflitoDocumento: documentos.length > 1, origemIndividual,
      fichaDoTitulo: legado && ref?.ficha ? legado.ficha : fichasAnteriores.get(texto(i.id)),
      planoContas, tipo: tipoDoPlanoErp(planoContas),
      descricao: [...new Set([texto(i.descricao), texto(i.despesa)].filter(Boolean))].join(" · "),
      dataVencimento: texto(i.data_vencimento).slice(0, 10),
      dataPagamento: texto(i.data_pagamento).slice(0, 10) || null, status: texto(i.status),
      valorBaixado: moeda(i.valor_pagamento), valorTitulo: moeda(i.valor_titulo), contaFolha,
    }, pessoas, config, contexto);
    // Diagnóstico apenas de presença de chaves. Não copia o documento ou o ID de origem.
    linhas.push({ ...candidato, legado: legado?.id, codigo: ref?.codigo, rotulo: ref?.rotulo, porCodigo: !!ref?.ficha,
      origemIndividual, temCodigo: origemIndividual && [i.origem_id, i.id_origem, i.origem_codigo]
      .some(v => /^[1-9]\d*$/.test(texto(v))), temCpf: documentos.some(d => d.length === 11) });
  }
  return tarefa.caixa ? baixas : linhas;
}

// Ignora sempre o corpo. O chamador nunca escolhe URL, página ou competência.
// Sem dados do ERP, identificadores ou mensagens de banco nas respostas.
export async function processar(req: Request) {
  const chamada = req.headers.get("x-rh-folha") ?? "";
  const responder = (status: number) => new Response(null, { status });
  if (req.method !== "POST" || !/^[a-f0-9-]{36}$/.test(chamada)) return responder(401);
  let fase = "erp";
  let tarefa: Reserva | null = null;
  try {
    const reserva = await admin.rpc("rh_folha_reservar", { p_chamada: chamada });
    if (reserva.error || !reserva.data?.execucao) return responder(401);
    tarefa = reserva.data as Reserva;
    const chave = Deno.env.get("MUBI_PUBLIC_KEY");
    const token = Deno.env.get("MUBI_TOKEN");
    const base = Deno.env.get("MUBI_BASE_URL") ?? "https://api.mubisys.com/api";
    if (!chave || !token || new URL(base).protocol !== "https:") throw new Error("Integração ausente");
    const [ano, mes] = tarefa.competencia.split("-").map(Number);
    const { inicio, fim } = tarefa.caixa ? periodoAdicionais(tarefa.competencia, tarefa.hoje) : {
      inicio: tarefa.competencia + "-16", fim: new Date(Date.UTC(ano, mes, 15)).toISOString().slice(0, 10),
    };
    const params = new URLSearchParams({ filtrodata: tarefa.caixa ? "PAGAMENTO" : "VENCIMENTO",
      datainicial: inicio, datafinal: fim, status: tarefa.caixa ? "PAGO" : "TODOS", page: String(tarefa.page), per_page: "500" });
    const resposta = await fetch(base.replace(/\/$/, "") + "/" + encodeURIComponent(chave) + "/contas-pagar?" + params, {
      method: "GET", headers: { Accept: "application/json", "Access-Token": token },
      redirect: "error", signal: AbortSignal.timeout(85000),
    });
    if (![200, 201].includes(resposta.status)) throw new Error("ERP indisponível");
    fase = "pagina";
    const corpo = await resposta.json();
    const itens: Registro[] = corpo?.data;
    const pag = corpo?.pagination ?? corpo?.meta ?? {};
    if (corpo?.error || corpo?.success === false || !Array.isArray(itens)) throw new Error("Resposta inválida");
    const total = Number(pag.last_page ?? pag.total_pages ?? 0);
    if (!Number.isInteger(total) || total < 0) throw new Error("Total inválido");
    const { totalPaginas, temMais } = decidirPaginacao({ itens: itens.length, totalDeclarado: total, pagina: tarefa.page });
    validarPagina(itens, tarefa.page, pag.current_page, totalPaginas, temMais);
    const ids = JSON.stringify(itens.map(i => texto(i.id)).sort());
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ids)));
    fase = "cadastros";
    const linhas = await conferir(itens, tarefa, inicio, fim);
    fase = "gravacao";
    const { data, error } = await admin.rpc(tarefa.caixa ? "rh_adicionais_entregar" : "rh_folha_entregar", {
      p_execucao: tarefa.execucao, p_linhas: linhas, p_mais: temMais,
      p_assinatura: Array.from(hash, b => b.toString(16).padStart(2, "0")).join(""),
    });
    if (error) throw new Error("Falha na página");
    return responder(data === true ? 204 : 409);
  } catch {
    if (tarefa) {
      try { await admin.rpc("rh_folha_falhou", { p_execucao: tarefa.execucao, p_fase: fase }); }
      catch { /* A reserva expira sozinha e a fila retoma a página. */ }
    }
    return responder(502);
  }
}
Deno.serve(processar);
