import { categoriasAdicionais, categoriasValidas } from "./categoriasAdicionais";
import type { CaixaMes } from "./adicionaisAno";

const meses = "JAN FEV MAR ABR MAI JUN JUL AGO SET OUT NOV DEZ".split(" ");
const somar = (a: number[]) => a.reduce((s, n) => s + n, 0);
const valor = /^(?:\d{1,3}(?:\.\d{3})*|\d+),\d{2}$/;
const centavos = (v: string) => {
  const c = Number(v.replace(/[.,]/g, ""));
  if (!valor.test(v) || !Number.isSafeInteger(c) || c > 9999999999999) throw Error("Valor inválido no relatório.");
  return c;
};

// O comparativo apresenta os filhos abaixo de cada subtotal. Só as contas
// diretamente abaixo de 2.1 entram na soma, inclusive os lançamentos no pai.
export function prepararRelatorio(texto: string, ate: string, hoje: string, ano: number, atuais: CaixaMes[]) {
  if (!/^\d{4}-\d\d-\d\d$/.test(ate) || !ate.startsWith(ano+"-") || ate>hoje ||
      !Number.isFinite(Date.parse(ate)) || new Date(ate).toISOString().slice(0,10)!==ate || ano<2026)
    throw Error("Confira o ano e a data final do relatório.");
  const n = Number(ate.slice(5,7));
  if (texto.length > 500000) throw Error("Cole apenas o comparativo, sem o detalhamento dos títulos.");
  const [cabecalho,...blocos] = texto.replace(/\r/g,"").split(/•\s*/);
  const h = cabecalho.toUpperCase().replace(/\s+/g," ").trim();
  const padrao = meses.slice(0,n).map(m => m+" "+ano).join(" ");
  if (!h.endsWith(padrao+" TOTAL ACUMULADO"))
    throw Error("Inclua o cabeçalho mensal de janeiro até o mês selecionado e a coluna Total acumulado.");
  const filhos = new Map<string, number[]>();
  const normal = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const tabela = new Map<string,number[]>();
  for (const bloco of blocos) {
    const cab = /^([\d. ]+?)\s*-\s*/.exec(bloco);
    const codigo = cab?.[1].replace(/\s+/g,"");
    if (!codigo) continue;
    const filha = codigo.startsWith("2.1.14.");
    if (!filha && !/^2\.1(?:\.[1-9]\d{0,2})?$/.test(codigo)) continue;
    if (tabela.has(codigo) || filhos.has(codigo)) throw Error("Conta repetida no relatório.");
    const partes = bloco.slice(cab![0].length).trim().replace(/R\$\s*/g,"").split(/\s+/);
    const inicio = partes.findIndex(s=>valor.test(s));
    const nome = partes.slice(0,inicio).join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    if (inicio<1 || (codigo==="2.1" && !nome.includes("pessoal")) ||
        (codigo==="2.1.4" && !/^salarios?\b/.test(nome)) ||
        (codigo==="2.1.5" && !/^adiantamento/.test(nome)) ||
        (codigo==="2.1.14" && !nome.includes("adicionais")))
      throw Error("Confira os códigos e nomes das contas de pessoal.");
    const valores = partes.slice(inicio).map(centavos);
    const total = valores.pop();
    if (valores.length!==n || somar(valores)!==total) throw Error("O total da conta "+codigo+" não fecha com os meses.");
    if (filha) {
      const categoria = categoriasAdicionais.find(([k]) => k === codigo);
      if (!categoria || !categoria.slice(1).some(t => normal(t) === nome))
        throw Error("Confira o nome e o código da subconta " + codigo + " antes de importar.");
      filhos.set(codigo,valores);
    } else tabela.set(codigo,valores);
  }
  const pessoal = tabela.get("2.1");
  if (!pessoal || !["2.1.4","2.1.5","2.1.14"].every(c=>tabela.has(c)) || !somar(pessoal))
    throw Error("Faltam o grupo de pessoal ou suas contas de salário, adiantamento e adicionais.");
  tabela.delete("2.1");
  const linhas = pessoal.map((v,i) => {
    const mes = ano+"-"+String(i+1).padStart(2,"0");
    const corte = i===n-1 ? ate : new Date(Date.UTC(ano,i+1,0)).toISOString().slice(0,10);
    const atual = atuais.find(m=>m.mes===mes);
    if (!atual?.dados?.empresas || (atual.controle && atual.controle.ate>corte))
      throw Error("Confira a empresa e a última data já registrada em "+mes+".");
    const contas = Object.fromEntries([...tabela].map(([codigo,vs])=>[codigo,vs[i]]));
    if (somar(Object.values(contas))!==v) throw Error("O grupo 2.1 não fecha com as contas de "+mes+".");
    const categorias = Object.fromEntries([...filhos].map(([k,vs]) => [k,vs[i]]));
    const completo = filhos.size === categoriasAdicionais.length;
    if (completo && !categoriasValidas(categorias,contas["2.1.14"]))
      throw Error("As sete categorias não fecham com o total de adicionais de " + mes + ".");
    if (!completo && atual.controle?.categorias)
      throw Error("Inclua as sete categorias para preservar o detalhamento de " + mes + ".");
    return {mes, ate:corte, pessoal:v, contas, anterior:atual.controle ?? null,
      ...(completo ? { categorias } : {})};
  });
  return {linhas, total:somar(pessoal)};
}
