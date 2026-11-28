/** Sinal remoto invalida antes da consulta. Respostas antigas nunca reabrem acesso. */
export function criarVigiaAcesso<T>(d: {
  consultar: (id: string) => Promise<T | null>;
  suspender: () => void;
  aplicar: (perfil: T) => void;
  revogar: () => void;
  podeConferir: () => boolean;
  observar: (id: string, sinal: () => void, conectado: (ok: boolean) => void) => () => void;
}) {
  let usuario: string | null = null;
  let geracao = 0;
  let conectado = false;
  let limpar: (() => void) | undefined;
  const suspender = () => { geracao++; d.suspender(); };
  const consultarComPrazo = async (id: string): Promise<T | null> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        d.consultar(id),
        new Promise<never>((_, rejeitar) => {
          timer = setTimeout(() => rejeitar(new Error("A validação de acesso não respondeu.")), 12_000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  };
  const conferir = async (bloquear = true) => {
    if (bloquear) suspender();
    else geracao++;
    const id = usuario, vez = geracao;
    if (!id || !d.podeConferir()) return;
    try {
      const perfil = await consultarComPrazo(id);
      if (vez !== geracao || id !== usuario) return;
      if (!perfil) { if (!bloquear) suspender(); d.revogar(); return; }
      if (conectado && d.podeConferir()) d.aplicar(perfil);
    } catch {
      // Uma falha da consulta em segundo plano também protege o acesso.
      if (!bloquear && vez === geracao && id === usuario) suspender();
    }
  };
  return {
    conferir: () => conferir(),
    conferirEmSegundoPlano: () => conferir(false),
    suspender,
    desconectar() { conectado = false; suspender(); },
    usuario(id: string | null) {
      if (id === usuario) { void conferir(); return; }
      const antes = limpar;
      limpar = undefined; usuario = id; conectado = false; suspender(); antes?.();
      if (!id) return;
      limpar = d.observar(id, () => { if (usuario === id) void conferir(); }, ok => {
        if (usuario !== id) return;
        conectado = ok;
        if (ok) void conferir(); else suspender();
      });
      void conferir();
    },
    reconectar() { const id = usuario; this.usuario(null); if (id) this.usuario(id); },
    parar() { usuario = null; conectado = false; suspender(); limpar?.(); limpar = undefined; },
  };
}
