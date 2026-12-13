// Apenas a empresa pagadora. A origem, descrição, fornecedor e centro de custo
// nunca comprovam a pessoa jurídica. Não enviar razões sociais ao navegador.
type Registro = Record<string, unknown>;
const texto = (v: unknown) => typeof v === "string" || typeof v === "number" ? String(v).trim() : "";
const nome = (v: unknown) => texto(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/ (ltda|limitada)$/, "")
  .replace(/ (c v|cv)$/, " comunicacao visual");
export type EscopoEmpresa = "propria" | "outra" | "ausente" | "numero" | "conflito";
export function empresaDoTitulo(item: Registro, empresa: string, codigo = ""): EscopoEmpresa {
  const obj = item.empresa && typeof item.empresa === "object" ? item.empresa as Registro : {};
  const simples = texto(item.empresa);
  const nomes = [item.empresa_nome, item.nome_empresa, item.empresa_razao_social,
    item.razao_social_empresa, obj.razao_social, obj.nome, /^\d+$/.test(simples) ? "" : simples]
    .map(nome).filter(Boolean);
  const ids = [item.empresa_id, item.id_empresa, obj.id, /^\d+$/.test(simples) ? simples : ""].map(texto).filter(Boolean);
  const alvo = nome(empresa);
  if (!alvo || new Set(ids).size > 1 || new Set(nomes).size > 1) return "conflito";
  const porId = codigo && ids.length ? ids[0] === codigo : null;
  if (nomes.length) {
    if (porId !== null && porId !== (nomes[0] === alvo)) return "conflito";
    return nomes[0] === alvo ? "propria" : "outra";
  }
  if (porId !== null) return porId ? "propria" : "outra";
  return ids.length ? "numero" : "ausente";
}

// Não transformar uma resposta sem a dimensão de empresa em uma prévia
// vazia. A mesclagem de um plano vazio descartaria o plano anterior.
export function filtrarEmpresa(itens: Registro[], empresa: string, codigo = "") {
  return itens.filter(i => {
    const escopo = empresaDoTitulo(i, empresa, codigo);
    if (escopo === "propria") return true;
    if (escopo === "outra") return false;
    throw new Error("O Mubi não confirmou a empresa de todos os títulos. Os dados anteriores foram preservados.");
  });
}
