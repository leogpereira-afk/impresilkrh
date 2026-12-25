/* CORS das Edge Functions: allowlist dinâmica, sem "*".
   Os handlers de teste compilam o código do servidor e injetam json/preflight;
   este arquivo exercita o módulo real em supabase/functions/_shared/cors.ts. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ORIGENS_PERMITIDAS,
  cabecalhosCors,
  json,
  preflight,
} from "../../supabase/functions/_shared/cors";

const FUNCOES_COM_CORS = [
  "admin-users",
  "backup-registros",
  "mubi-pagamentos",
  "rh-performance",
  "rh-programacao",
  "sync",
] as const;

const ALLOW_HEADERS = "authorization, x-client-info, apikey, content-type";
const ALLOW_METHODS = "POST, OPTIONS";

function pedido(origem?: string, method = "POST") {
  const headers = new Headers();
  if (origem !== undefined) headers.set("Origin", origem);
  return new Request("https://exemplo.supabase.co/functions/v1/sync", { method, headers });
}

function conferirCabecalhosFixos(headers: Headers) {
  expect(headers.get("access-control-allow-headers")).toBe(ALLOW_HEADERS);
  expect(headers.get("access-control-allow-methods")).toBe(ALLOW_METHODS);
  expect(headers.get("vary")).toBe("Origin");
}

describe("allowlist de CORS das Edge Functions", () => {
  it("lista exatamente as 7 origens oficiais", () => {
    expect([...ORIGENS_PERMITIDAS]).toEqual([
      "https://leogpereira-afk.github.io",
      "https://www.minaslab.online",
      "https://minaslab.online",
      "https://domoconstrutora.com.br",
      "https://www.domoconstrutora.com.br",
      "https://impresilk.com.br",
      "https://www.impresilk.com.br",
    ]);
  });

  it.each([...ORIGENS_PERMITIDAS])("reflete a origem permitida %s e marca Vary: Origin", (origem) => {
    const headers = cabecalhosCors(pedido(origem));
    expect(headers["access-control-allow-origin"]).toBe(origem);
    expect(headers["access-control-allow-origin"]).not.toContain(",");
    expect(headers["access-control-allow-origin"]).not.toBe("*");
    expect(headers["vary"]).toBe("Origin");
    expect(headers["access-control-allow-headers"]).toBe(ALLOW_HEADERS);
    expect(headers["access-control-allow-methods"]).toBe(ALLOW_METHODS);
  });

  it("sem header Origin a chamada segue sem Allow-Origin", async () => {
    const req = pedido();
    expect(req.headers.get("Origin")).toBeNull();
    const headers = cabecalhosCors(req);
    expect(headers["access-control-allow-origin"]).toBeUndefined();
    expect(headers["vary"]).toBe("Origin");

    const resposta = json(req, { ok: true, origem: "servidor" }, 200);
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ ok: true, origem: "servidor" });
    expect(resposta.headers.get("access-control-allow-origin")).toBeNull();
    conferirCabecalhosFixos(resposta.headers);
  });

  it("origem fora da lista não é refletida e mantém Vary: Origin", async () => {
    const req = pedido("https://site-estranho.example");
    const headers = cabecalhosCors(req);
    expect(headers["access-control-allow-origin"]).toBeUndefined();
    expect(headers["vary"]).toBe("Origin");

    const resposta = json(req, { ok: true }, 200);
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ ok: true });
    expect(resposta.headers.get("access-control-allow-origin")).toBeNull();
    conferirCabecalhosFixos(resposta.headers);
  });

  it("não aceita origem parecida, com caminho ou com barra no fim", () => {
    for (const origem of [
      "https://leogpereira-afk.github.io/",
      "https://leogpereira-afk.github.io/impresilkrh",
      "http://impresilk.com.br",
      "https://evil.impresilk.com.br",
      "https://impresilk.com.br.evil.example",
    ]) {
      expect(cabecalhosCors(pedido(origem))["access-control-allow-origin"]).toBeUndefined();
    }
  });

  it("preflight OPTIONS devolve 204 com a origem permitida", () => {
    const req = pedido("https://www.impresilk.com.br", "OPTIONS");
    const resposta = preflight(req);
    expect(resposta).not.toBeNull();
    expect(resposta!.status).toBe(204);
    expect(resposta!.headers.get("access-control-allow-origin")).toBe("https://www.impresilk.com.br");
    conferirCabecalhosFixos(resposta!.headers);
  });

  it("preflight de origem estranha não reflete a origem", () => {
    const resposta = preflight(pedido("https://site-estranho.example", "OPTIONS"));
    expect(resposta!.status).toBe(204);
    expect(resposta!.headers.get("access-control-allow-origin")).toBeNull();
    conferirCabecalhosFixos(resposta!.headers);
  });

  it("preflight sem Origin continua respondendo 204", () => {
    const resposta = preflight(pedido(undefined, "OPTIONS"));
    expect(resposta!.status).toBe(204);
    expect(resposta!.headers.get("access-control-allow-origin")).toBeNull();
    conferirCabecalhosFixos(resposta!.headers);
  });

  it("pedido que não é OPTIONS não vira preflight", () => {
    expect(preflight(pedido("https://impresilk.com.br", "POST"))).toBeNull();
  });

  it("json de origem permitida leva o corpo e o Allow-Origin daquela origem", async () => {
    const origem = "https://minaslab.online";
    const resposta = json(pedido(origem), { erro: "Não autorizado." }, 401);
    expect(resposta.status).toBe(401);
    expect(await resposta.json()).toEqual({ erro: "Não autorizado." });
    expect(resposta.headers.get("content-type")).toBe("application/json");
    expect(resposta.headers.get("access-control-allow-origin")).toBe(origem);
    conferirCabecalhosFixos(resposta.headers);
  });
});

describe("funções que importam _shared/cors.ts", () => {
  it.each([...FUNCOES_COM_CORS])("%s importa json/preflight e passa req", (nome) => {
    const fonte = readFileSync(`supabase/functions/${nome}/index.ts`, "utf8");
    expect(fonte).toMatch(/import \{ json, preflight \} from ["']\.\.\/_shared\/cors\.ts["']/);
    expect(fonte).not.toMatch(/access-control-allow-origin["']?\s*[:=]\s*["']\*/i);
    expect(fonte).not.toMatch(/["']Access-Control-Allow-Origin["']\s*,\s*["']\*/);
    const chamadas = fonte.match(/(?<![.\w])json\(/g) ?? [];
    const comReq = fonte.match(/(?<![.\w])json\(req,/g) ?? [];
    expect(chamadas.length).toBeGreaterThan(0);
    expect(comReq.length).toBe(chamadas.length);
    expect(fonte).toMatch(/preflight\(req\)/);
  });

  it("cors.ts não devolve * e rh-folha-mubi continua sem CORS", () => {
    const cors = readFileSync("supabase/functions/_shared/cors.ts", "utf8");
    expect(cors).not.toMatch(/allow-origin["']:\s*["']\*/);
    expect(cors).toContain("ORIGENS_PERMITIDAS");
    const folha = readFileSync("supabase/functions/rh-folha-mubi/index.ts", "utf8");
    expect(folha).not.toMatch(/_shared\/cors\.ts/);
  });
});
