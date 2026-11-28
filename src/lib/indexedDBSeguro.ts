// Um navegador pode deixar uma abertura ou transação bloqueada sem emitir erro.
// Encerre a espera e preserve o que ainda não foi confirmado no disco.
const PRAZO_MS = 8_000;

export class TempoEsgotadoIndexedDB extends Error {
  constructor() { super("O armazenamento deste aparelho não respondeu."); }
}

export function abrirBanco(nome: string, versao: number, atualizar: (db: IDBDatabase) => void): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let encerrado = false;
    const timer = setTimeout(() => falhar(), PRAZO_MS);
    const falhar = () => {
      if (encerrado) return;
      encerrado = true;
      clearTimeout(timer);
      reject(new Error("O armazenamento deste aparelho não respondeu. Feche outras abas do RH e tente novamente."));
    };
    try {
      const req = indexedDB.open(nome, versao);
      req.onupgradeneeded = () => {
        if (encerrado) { req.transaction?.abort(); return; }
        atualizar(req.result);
      };
      req.onblocked = falhar;
      req.onerror = falhar;
      req.onsuccess = () => {
        if (encerrado) { req.result.close(); return; }
        encerrado = true;
        clearTimeout(timer);
        resolve(req.result);
      };
    } catch {
      falhar();
    }
  });
}

export function concluirTransacao(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      try { tx.abort(); } catch { /* já encerrada */ }
      reject(new TempoEsgotadoIndexedDB());
    }, PRAZO_MS);
    tx.oncomplete = () => { clearTimeout(timer); resolve(); };
    tx.onerror = tx.onabort = () => {
      clearTimeout(timer);
      reject(tx.error ?? new Error("A gravação local não foi concluída."));
    };
  });
}
