// O acesso aos dados e o registro de consulta continuam na ficha montada.
// Aqui só entra o código da tela. A lista e a rota usam o mesmo import.
const baixar = () => import("./ColaboradorFicha");
let adiantado: ReturnType<typeof baixar> | null = null;

export function adiantarCodigoFicha() {
  if (adiantado) return;
  adiantado = baixar();
  // Se a conexão cair antes do clique, a rota segue o caminho normal.
  void adiantado.catch(() => { adiantado = null; });
}

export function carregarFicha() {
  // A falha também pode chegar DEPOIS do clique. Nesse caso, a navegação
  // ainda tem direito à sua tentativa de baixar o módulo.
  return adiantado?.catch(baixar) ?? baixar();
}
