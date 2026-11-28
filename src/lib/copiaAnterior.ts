// Preserva o cache sem autoria da versão anterior antes de liberar espaço para
// os retratos separados por conta. Nenhum registro é enviado ao servidor aqui.
import { abrirBanco, concluirTransacao } from "./indexedDBSeguro";

type Copia = { id: string; criadaEm: string; valores: Record<string, string> };
const DB = "impresilk.rh.recuperacao";
const STORE = "copias";
let preparando: Promise<void> | null = null;

function valoresLegados(): Record<string, string> {
  const valores: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.includes(":conta:")) continue;
    if (k.startsWith("impresilk.rh.v1:col:") || k === "impresilk.rh.v1:config" || ["impresilk.sync.fila", "impresilk.sync.falhas", "impresilk.sync.massa"].includes(k)) {
      const valor = localStorage.getItem(k);
      if (valor != null) valores[k] = valor;
    }
  }
  return valores;
}

function abrir(): Promise<IDBDatabase> {
  return abrirBanco(DB, 1, db => db.createObjectStore(STORE, { keyPath: "id" }))
    .catch(() => { throw new Error("Não foi possível guardar a cópia anterior deste aparelho. O conteúdo original foi preservado."); });
}

async function copiar(): Promise<void> {
  if (typeof localStorage === "undefined") return;
  const valores = valoresLegados();
  if (!Object.keys(valores).length) return;
  const db = await abrir();
  try {
    const id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const copia: Copia = { id, criadaEm: new Date().toISOString(), valores };
    const gravacao = db.transaction(STORE, "readwrite");
    gravacao.objectStore(STORE).put(copia);
    await concluirTransacao(gravacao);
    const leitura = db.transaction(STORE);
    const req = leitura.objectStore(STORE).get(id);
    await concluirTransacao(leitura);
    const conferida = req.result as Copia | undefined;
    if (JSON.stringify(conferida?.valores) !== JSON.stringify(valores)) throw new Error("A cópia anterior não passou na conferência. O original foi preservado.");
    // Uma aba antiga pode ter editado enquanto a cópia era feita: nesse caso,
    // a edição mais recente permanece no localStorage para a próxima conferência.
    for (const [chave, valor] of Object.entries(valores)) if (localStorage.getItem(chave) === valor) localStorage.removeItem(chave);
  } finally { db.close(); }
}

export function prepararCopiaAnterior(): Promise<void> {
  if (!preparando) preparando = copiar().finally(() => { preparando = null; });
  return preparando;
}

export async function lerCopiaAnterior(): Promise<Record<string, string>> {
  const db = await abrir();
  try {
    const leitura = db.transaction(STORE);
    const req = leitura.objectStore(STORE).getAll();
    await concluirTransacao(leitura);
    const copias = req.result as Copia[];
    const valores: Record<string, string> = {};
    for (const copia of copias.sort((a, b) => a.criadaEm.localeCompare(b.criadaEm))) Object.assign(valores, copia.valores);
    return { ...valores, ...valoresLegados() };
  } finally { db.close(); }
}
