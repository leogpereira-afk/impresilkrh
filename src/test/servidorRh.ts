import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
// O harness apaga os `import` do arquivo do servidor e injeta os símbolos aqui:
// a régua compartilhada do apontamento ao sócio entra pela mesma porta.
import { contaApontadaAoSocio, lerVinculosSocioConta } from "../../supabase/functions/_shared/socioConta";
import { contratoNaPorta } from "../../supabase/functions/_shared/freelancerContrato";
import * as reguaIdPessoa from "../../supabase/functions/_shared/idPessoa";

export function servidorRh({ perfil = "COLABORADOR", pessoa = "ana", rows = [], erroConsulta = false, rpcResposta, meta }: { perfil?: string; pessoa?: string; rows?: any[]; erroConsulta?: boolean | string[]; rpcResposta?: (nome: string, args: any) => any; meta?: () => Record<string, unknown> } = {}) {
  let handler: (req: Request) => Promise<Response>;
  const escritas: any[] = [];
  const arquivos: any[] = [];
  const conteudoArquivos = new Map<string, string>();
  const rpcs: any[] = [];
  const admin = {
    /* O `rpc` IMITA O BANCO onde a resposta importa.
       Ele devolvia `{ok:true,versao:2}` fixo — e por isso um teste podia
       afirmar "o dinheiro do sócio não sai" enquanto o `setCfg` real devolvia
       a config inteira: `rh_mesclar_config` faz `returning config`. Controle
       que não pode falhar não é controle. */
    rpc: async (nome: string, args: any) => {
      rpcs.push({ nome, args });
      if (nome === "rh_mesclar_config") {
        const atual = (rows.find((r: any) => r.id === true)?.config ?? {}) as Record<string, unknown>;
        return { data: { ...atual, ...(args?.p_patch ?? {}) }, error: null };
      }
      const propria = await rpcResposta?.(nome, args);
      if (propria !== undefined) return { data: propria, error: null };
      return { data: { ok: true, versao: 2 }, error: null };
    },
    auth: { getUser: async () => ({ data: { user: { id: "auth-ficticio" } }, error: null }) },
    storage: { from: () => ({
      upload: async (...args: any[]) => {
        arquivos.push({ acao: "upload", args });
        const [id, blob, opcoes] = args;
        if (!opcoes?.upsert && conteudoArquivos.has(id)) return { error: { message: "Arquivo já existe", status: 409 } };
        // A reserva simula a inserção atômica do Storage quando não há upsert.
        if (!opcoes?.upsert) conteudoArquivos.set(id, "");
        const conteudo = await new Promise<string>((resolve, reject) => {
          const leitor = new FileReader();
          leitor.onload = () => resolve(String(leitor.result));
          leitor.onerror = () => reject(leitor.error);
          leitor.readAsText(blob);
        });
        conteudoArquivos.set(id, conteudo);
        return { error: null };
      },
      remove: async (...args: any[]) => { arquivos.push({ acao: "remove", args }); return { error: null }; },
      download: async (id: string) => ({ data: { text: async () => conteudoArquivos.get(id) ?? "data:application/pdf;base64,ZmFrZQ==" }, error: null }),
    }) },
    from(table: string) {
      const filtros: ((r: any) => boolean)[] = [];
      let single = false, inicio = 0, fim = Infinity, limit = Infinity, mutation = false;
      const chain: any = {
        select() { return chain; },
        eq(k: string, v: any) { filtros.push(r => r[k] === v); return chain; },
        in(k: string, v: any[]) { filtros.push(r => v.includes(r[k])); return chain; },
        order() { return chain; },
        limit(n: number) { limit = n; return chain; },
        range(a: number, b: number) { inicio = a; fim = b + 1; return chain; },
        maybeSingle() { single = true; return chain; },
        upsert(value: any) { mutation = true; escritas.push({ table, value }); return chain; },
        delete() { mutation = true; escritas.push({ table, apagar: true }); return chain; },
        then(resolve: any, reject: any) {
          const data = table === "perfis" ? [{ user_id: "auth-ficticio", colaborador_id: pessoa, perfil, ativo: true }]
            : table === "meta" ? [{ chave: "rev", valor: meta?.() ?? { rev: 1, porColecao: {} } }] : rows;
          const filtrados = data.filter(r => filtros.every(f => f(r))).slice(inicio, fim).slice(0, limit);
          const falha = Array.isArray(erroConsulta) ? erroConsulta.includes(table) : erroConsulta;
          return Promise.resolve(falha && table !== "perfis" && !mutation
            ? { data: null, error: { message: "Falha fictícia de consulta" } }
            : { data: single ? filtrados[0] ?? null : filtrados, count: filtrados.length, error: null }).then(resolve, reject);
        },
      };
      return chain;
    },
  };
  const source = fs.readFileSync("supabase/functions/sync/index.ts", "utf8")
    .replace(/^import .*$/mg, "");
  const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  vm.runInNewContext(code, {
    createClient: () => admin,
    // As chaves do Supabase existem; o id do master NÃO — para o padrão do
    // código ("leonardo-goncalves") valer no teste como vale em produção.
    Deno: { env: { get: (k: string) => (k === "RH_MASTER_COLAB_ID" ? undefined : "ficticio") }, serve: (fn: any) => { handler = fn; } },
    json: (_req: unknown, data: any, status = 200) => new Response(JSON.stringify(data), { status }), preflight: () => null,
    Response, Request, Blob, console, Date, crypto,
    contaApontadaAoSocio, lerVinculosSocioConta, contratoNaPorta,
    ...reguaIdPessoa,
  });
  return { escritas, arquivos, rpcs, async call(body: any) {
    const r = await handler(new Request("http://rh-teste.local", { method: "POST", headers: { authorization: "Bearer ficticio" }, body: JSON.stringify(body) }));
    return { status: r.status, body: await r.json() };
  } };
}
