// A chave remota permanece doc:<id> para os documentos de todas as versões do RH.
export function chaveAnexoLocal(id: string, versao?: unknown): string {
  return typeof versao === "string" && versao ? `doc:${id}:${versao}` : `doc:${id}`;
}

export async function versaoAnexo(dataUrl: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(dataUrl));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}
