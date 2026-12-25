// CORS: o app roda em origens próprias (GitHub Pages e os domínios oficiais),
// diferentes do domínio da Edge Function (*.supabase.co). Sem estes cabeçalhos
// o navegador bloqueia a chamada antes mesmo dela chegar aqui.
// A autorização de verdade continua sendo o JWT no header Authorization.
// A origem só decide se o navegador pode LER a resposta.

export const ORIGENS_PERMITIDAS = [
  "https://leogpereira-afk.github.io",
  "https://www.minaslab.online",
  "https://minaslab.online",
  "https://domoconstrutora.com.br",
  "https://www.domoconstrutora.com.br",
  "https://impresilk.com.br",
  "https://www.impresilk.com.br",
] as const;

const ALLOW_HEADERS = "authorization, x-client-info, apikey, content-type";
const ALLOW_METHODS = "POST, OPTIONS";

const conjuntoPermitido = new Set<string>(ORIGENS_PERMITIDAS);

/** Cabeçalhos CORS desta requisição. Nunca concatena origens nem devolve "*". */
export function cabecalhosCors(req: Request): Record<string, string> {
  const origem = req.headers.get("Origin");
  const headers: Record<string, string> = {
    "access-control-allow-headers": ALLOW_HEADERS,
    "access-control-allow-methods": ALLOW_METHODS,
    // A resposta muda conforme a origem: caches intermediários não podem
    // reaproveitar o Allow-Origin de outro site.
    "vary": "Origin",
  };
  if (origem && conjuntoPermitido.has(origem)) {
    headers["access-control-allow-origin"] = origem;
  }
  // Sem Origin: chamada servidor-servidor ou script. Segue sem Allow-Origin.
  // Origin fora da lista: não refletimos essa origem.
  return headers;
}

export function json(req: Request, corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "content-type": "application/json", ...cabecalhosCors(req) },
  });
}

export function preflight(req: Request): Response | null {
  return req.method === "OPTIONS" ? new Response(null, { status: 204, headers: cabecalhosCors(req) }) : null;
}
