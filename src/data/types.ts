// ===================== Tipos de domínio — Sistema de RH Impresilk =====================
// Modelo de dados da SPA (sem banco). Todas as coleções são arrays destes tipos,
// persistidos em localStorage pela camada src/lib/store.ts.

import type { IdAnterior } from "../../supabase/functions/_shared/idPessoa";

export type Perfil = "ADMIN_RH" | "GESTOR" | "COLABORADOR";

export interface Familiar {
  nome: string;
  nascimento?: string; // ISO; idade calculada quando informada
}

export interface ContatoEmergencia {
  nome: string;
  parentesco: string;
  telefone: string;
}

export interface Area {
  id: string;
  nome: string;
  descricao?: string;
  ordem: number;
}

export interface Nivel {
  id: string; // "N1".."N5"
  codigo: string;
  nome: string; // Júnior, Pleno, Sênior
  senioridade: string;
  ordem: number;
  descricao?: string;
}

export interface Cargo {
  id: string;
  nome: string;
  areaId: string;
  descricao?: string;
  competenciasTecnicas?: string;
  competenciasComportamentais?: string;
  indicadores?: string;
  requisitos?: string;
  trilha?: string;
  // Faixa salarial por nível N1..N5 (R$). Apêndice C — o PLANO de carreira.
  faixas: [number, number, number, number, number];
  /**
   * O que a empresa PAGA hoje neste cargo, informado à mão pelo RH.
   *
   * Não sai do ERP de propósito. A derivação automática (somar as rubricas de
   * salário da última competência fechada) foi construída e descartada: ela
   * carregava três armadilhas — o salário vem partido em adiantamento e saldo, o
   * mês corrente entra pela metade, e quem foi admitido no meio do mês aparece
   * com valor proporcional. O número que serve para montar proposta é o que o
   * RH sabe e digita, não o que a conta deduz.
   */
  salarioPraticado?: number | null;
  /** Quando esse valor foi conferido pela última vez — número de contratação
   *  envelhece, e sem a data ninguém sabe se ainda vale. */
  salarioPraticadoEm?: string | null;
}

export interface StatusColaborador {
  id: string;
  nome: string;
  cor: string;
  contaComoAtivo: boolean; // entra no headcount?
  ordem: number;
  /**
   * Quem está com este status NÃO está trabalhando hoje (licença, atestado,
   * afastamento). Ausente de tudo o que pergunta "com quem eu conto hoje" —
   * mas continua sendo gente da casa (é `contaComoAtivo` que decide isso).
   *
   * Opcional porque nasceu depois: os status de fábrica têm a resposta na
   * lista `STATUS_AUSENTE_HOJE` (lib/quadroPorSituacao) e não precisam do
   * campo. Um status criado pela tela precisa — sem ele, "Licença
   * maternidade" nasceria como presença, com card próprio, e só código
   * consertaria. A regra da casa é que a tela conserte.
   */
  ausenteHoje?: boolean;
}

export interface Colaborador {
  id: string;
  nome: string;
  /**
   * O LOGIN DA PESSOA EM TODOS OS SISTEMAS DA CASA. Nasce aqui, na ficha, e é a
   * mesma palavra que ela digita no Painel, no PCP, no Brief, no Compras e no
   * POPs — a entrada é única, então basta uma.
   *
   * Único entre as fichas vivas, e o banco recusa repetido: dois apelidos iguais
   * fariam duas pessoas disputarem a mesma porta. A regra que valeu ao gerar os
   * 88 foi "como a equipe já chama a pessoa" — por isso o José Adilando é
   * `adilando`, que é como o PCP escreve, e não `jose`.
   */
  apelido?: string;
  cpf?: string;
  /** O ID DA PESSOA GRAVADO (D-004): 6 dígitos, nasce no servidor quando o
   *  cadastro é criado e não muda quando o CPF é corrigido. Só o admin troca,
   *  com motivo (ver supabase/functions/_shared/idPessoa.ts). */
  idPessoa?: string;
  /** Carimbo do servidor de quando o ID foi gravado ou trocado. */
  idPessoaEm?: string;
  /** Quem gravou pelo botão do admin ou trocou (id da ficha do admin). */
  idPessoaPor?: string;
  /** Motivo da troca (ou do preenchimento das fichas antigas). */
  idPessoaMotivo?: string;
  /** IDs que a pessoa já teve (a troca guarda o que sai; o admin registra o
   *  de uma troca antiga). Não são dados a mais ninguém. Só o servidor escreve,
   *  e ficha e contrato do mesmo CPF dividem a lista. Segue a régua do CPF:
   *  só o RH e a própria pessoa recebem. */
  idPessoaAnteriores?: IdAnterior[];
  /** Cadastro sem ID porque o ID do CPF é (ou foi) de outra pessoa: o motivo
   *  ("id-de-outra-pessoa" ou "mesmo-cpf-com-ids-diferentes"), sem número.
   *  Quem calcula o ID pelo CPF (o PCP, a tela) não calcula para ele. Só o
   *  servidor escreve; some quando o cadastro ganha ID pelo admin. */
  idPessoaBloqueado?: string;
  email?: string;
  telefone?: string;
  dataNascimento?: string;
  dataAdmissao?: string;
  dataDesligamento?: string | null;

  enderecoRua?: string;
  enderecoNumero?: string;
  enderecoComplemento?: string | null;
  enderecoBairro?: string;
  enderecoCep?: string;

  conjugeNome?: string | null;
  conjugeTelefone?: string | null;
  qtdFilhos?: number;

  cargoId?: string | null;
  nivelId?: string | null;
  areaId?: string | null;
  gestorId?: string | null;

  salario?: number | null;
  matriculaEsocial?: string;
  /** Vínculo informado pelo RH. Ausência exige confirmação. */
  tipoContrato?: string | null;
  valeTransporte?: boolean;

  statusId?: string;

  // Enquadramento salarial (Apêndice C/F)
  refMin?: number | null;
  refMax?: number | null;
  enquadramento?: string | null; // Crítico, Abaixo, Dentro, Acima
  observacaoEnquadramento?: string | null;

  // Retenção / 9-box
  riscoSaida?: string; // Baixo, Médio, Alto
  potencial?: string; // Baixo, Médio, Alto

  // Dados da Base de Dados RH (planilha)
  empresa?: string; // Impresilk, Neon, Forte Mais
  funcao?: string; // função original da planilha (quando não mapeada a um cargo)
  sexo?: string; // Masculino, Feminino
  perfilComportamental?: string; // Colérico, Sanguíneo, Fleumático, Melancólico
  /* PONTOS FORTES E PONTOS DE MELHORIA — escritos pelo RH, não deduzidos.
   *
   * Moram na FICHA e não em cada feedback, de propósito: ponto forte é
   * característica que evolui, não evento de uma conversa. Na ficha existe uma
   * versão atual, que é o que serve na hora de falar com a pessoa, de montar
   * plano de carreira ou de decidir quem toca uma obra.
   *
   * A evolução não se perde: toda alteração de ficha entra no histórico de
   * `alteracoes`, com autor e data. Guardar por conversa daria histórico e
   * NENHUMA visão atual — a informação ficaria espalhada em dezenas de
   * registros e ninguém montaria a foto de hoje.
   *
   * Texto livre, e não lista fechada: o RH descreve com as palavras da casa
   * ("pega o corte no laser rápido"), que valem mais numa conversa do que uma
   * etiqueta genérica.
   */
  pontosFortes?: string | null;
  pontosMelhoria?: string | null;
  humor?: string; // Motivado, Estável, Desmotivado (engajamento/clima)
  estiloAprendizagem?: string; // Visual, Auditivo, Cinestésico
  adicionais?: number; // adicionais/benefícios (R$) — painel financeiro

  // v2 — gestão de pessoas
  setor?: string; // agrupamento intermediário (pode espelhar a área)
  subarea?: string; // subárea dentro do setor (Financeiro, RH, Compras...)
  dataInicioCargo?: string; // início no cargo atual (tempo no cargo)
  // Dia em que o RH encerrou a decisão sobre o contrato de experiência.
  // Sem isto o aviso dos 90 dias voltava depois de decidido — e cada clique em
  // "Efetivar" gravava outra movimentação de Efetivação no histórico.
  experienciaDecididaEm?: string | null;
  // Registro da prorrogação 45 + 45, anterior à decisão final.
  experienciaProrrogadaEm?: string | null;
  motivacao?: number; // 0-100 (indicador de motivação / rosto)
  motivacaoAnterior?: number; // registro anterior (tendência)
  cidade?: string;
  cnh?: string; // categoria da CNH: Não possui, A, B, AB, C, D, E, ACC
  /* TAMANHOS DE UNIFORME (pedido do Léo, 28/09/2026: "na ficha do RH eu
     preciso do tamanho da bota, calça e camisa, sendo masculina e baby look").
     Servem para comprar uniforme e EPI sem sair perguntando um por um.
     Texto, e não número: calça tem numeração (40, 42) e letra (M, G) nas duas
     grades, e bota "38" tem que continuar "38", não 38.0. As opções estão em
     lib/constants (MODELOS_CAMISA, TAMANHOS_CAMISA, TAMANHOS_CALCA, NUMEROS_BOTA). */
  camisaModelo?: string | null; // Masculina, Baby look
  camisaTamanho?: string | null; // PP a XGG
  calcaTamanho?: string | null; // 34 a 56, ou PP a XGG
  botaNumero?: string | null; // 33 a 46
  filhos?: Familiar[];
  contatoEmergencia?: ContatoEmergencia;

  // Acesso / hierarquia institucional
  perfil?: Perfil; // perfil de login (quando aplicável)
  ehDirecao?: boolean; // fundadores/diretor/assessorias — não contam como headcount
  naoBatePonto?: boolean; // não registra ponto (comissão/externo) — fica fora da conferência do ponto
  cargoLivre?: string; // rótulo de cargo p/ Direção (sem cargoId)
  padrinhoId?: string | null; // mentor/padrinho (onboarding)
  /* Carimbo de que a documentação de RH padrão já foi semeada para esta
     pessoa. É um FATO gravado, não um palpite pela presença dos itens:
     inferir pela presença fazia os 7 documentos ressuscitarem no instante em
     que o último era apagado. Ver o efeito de seed em pages/Integracao. */
  docsRhSemeadosEm?: string | null;
  /* Onboarding/offboarding ARQUIVADO: a jornada terminou (ou foi encerrada) e
     o cartão sai da tela de Integração. É só apresentação — nenhuma tarefa é
     apagada, e desarquivar traz tudo de volta como estava. Sem isto, quem
     concluiu a integração ficava ocupando a tela para sempre, competindo com
     quem ainda precisa de atenção. */
  onboardingArquivadoEm?: string | null;
  offboardingArquivadoEm?: string | null;
  fotoDataUrl?: string | null; // foto do colaborador (upload no navegador)
}

export interface Documento {
  id: string;
  colaboradorId: string;
  categoria: string;
  nome: string;
  arquivoNome?: string | null;
  arquivoDataUrl?: string | null; // legado: data URL inline. Novos uploads vão para IndexedDB.
  arquivoEmBlob?: boolean; // true => conteúdo guardado no IndexedDB sob a chave "doc:<id>"
  arquivoNaNuvem?: boolean; // true => cópia confirmada no blob da nuvem (disponível em todos os PCs)
  tamanhoBytes?: number | null;
  dataEmissao?: string | null;
  dataVencimento?: string | null;
  observacao?: string | null;
  enviadoPor?: string;
  criadoEm: string;
  // ---- Agendamento do exame (SST) ----
  // O RH marca por telefone com a clínica; sem guardar aqui, a informação de
  // ONDE a pessoa deve comparecer não ficava em lugar nenhum e ninguém sabia
  // responder quando ela ligava perguntando.
  /** Data e hora combinadas (ISO local: "2026-08-14T09:30"). */
  agendadoPara?: string | null;
  /** Clínica/empresa que faz o exame. */
  clinica?: string | null;
  /** Endereço ou ponto de referência. */
  localExame?: string | null;
  /** Carimbo de quando o aviso foi enviado ao colaborador. */
  avisadoEm?: string | null;
}

// Bloco de conteúdo rico (editável no Painel de Controle)
export type BlocoTipo = "titulo" | "subtitulo" | "paragrafo" | "lista" | "passos" | "destaque";
export interface Bloco {
  tipo: BlocoTipo;
  texto?: string;
  itens?: string[];
}

export interface DocumentoInstitucional {
  id: string;
  titulo: string;
  categoria: string; // Código de Ética, POP, Comunicação, Treinamento, SST
  descricao?: string;
  conteudo?: string; // texto simples (compatibilidade)
  blocos?: Bloco[];
  versao?: string;
  atualizadoEm: string;
}

// Guia de Comunicação interna (Apêndice D) — conteúdo rico em blocos
export interface GuiaComunicacao {
  id: string;
  titulo: string;
  descricao?: string;
  blocos: Bloco[];
  versao?: string;
  ordem: number;
  atualizadoEm: string;
}

// POP / Procedimento (Apêndice E) — conteúdo rico em blocos
export interface POP {
  id: string;
  titulo: string;
  descricao?: string;
  sla?: string;
  blocos: Bloco[];
  versao?: string;
  ordem: number;
  atualizadoEm: string;
}

export interface Ferias {
  /** Direito confirmado do aquisitivo; ausência mantém referência de 30 dias. */
  direitoDias?: number;
  /** Dias vendidos neste lançamento; nunca inferidos da observação. */
  abonoDias?: number;
  id: string;
  colaboradorId: string;
  periodoAquisitivoInicio?: string | null;
  periodoAquisitivoFim?: string | null;
  dataInicio?: string | null;
  dataRetorno?: string | null;
  diasGozados: number;
  saldoDias: number;
  status: string; // Em aberto, Agendada, Em andamento, Concluída
  observacao?: string | null;
}

export interface Movimentacao {
  id: string;
  colaboradorId: string;
  tipo: string;
  data: string;
  descricao?: string;
  cargoAnterior?: string | null;
  cargoNovo?: string | null;
  nivelAnterior?: string | null;
  nivelNovo?: string | null;
  salarioAnterior?: number | null;
  salarioNovo?: number | null;
  registradoPor?: string;
}

export interface CicloAvaliacao {
  id: string;
  nome: string;
  dataInicio: string;
  dataFim: string;
  status: string; // Aberto, Fechado
  pesoTecnico: number;
  pesoComportamental: number;
  pesoResultado: number;
  notaMinPromocao: number;
  mesesMinNivel: number;
}

export interface Calibracao9Box {
  desempenho: "Baixo" | "Médio" | "Alto";
  potencial: "Baixo" | "Médio" | "Alto";
  motivo: string;
  em: string;
  por: string | null;
}

export interface Avaliacao {
  calibracao9Box?: Calibracao9Box | null;
  historico9Box?: Calibracao9Box[];
  id: string;
  cicloId: string;
  colaboradorId: string;
  avaliadorId?: string | null;
  tipo: string; // AUTO, GESTOR
  notaTecnico?: number | null;
  notaComportamental?: number | null;
  notaResultado?: number | null;
  notaFinal?: number | null;
  statusDesempenho?: string | null;
  tempoNoNivelMeses?: number | null;
  advertencia?: boolean;
  liderancaAprovou?: boolean;
  elegivelPromocao?: boolean;
  proximoNivel?: string | null;
  planoAcao?: string | null;
  comentarios?: string | null;
  status: string;
  criadoEm: string;
}

export interface Meta {
  id: string;
  titulo: string;
  descricao?: string;
  tipo: string; // Individual, Área
  colaboradorId?: string | null;
  areaId?: string | null;
  indicador?: string;
  valorAlvo?: number;
  valorAtual?: number;
  unidade?: string;
  prazo?: string | null;
  status: string;
}

export interface PDI {
  id: string;
  colaboradorId: string;
  competencia: string;
  acao: string;
  resultadoEsperado?: string;
  prazo?: string | null;
  status: string;
  progresso: number;
}

export interface Feedback {
  id: string;
  colaboradorId: string;
  autorId?: string | null;   // opcional no tipo (registros legados), obrigatório ao escrever
  tipo: string;              // Reconhecimento | Ajuste (legado: Positivo/Desenvolvimento/Contínuo)
  /** DERIVADO dos campos abaixo — é o que as telas antigas leem e o que a pessoa vê. */
  conteudo: string;
  contexto?: string;
  criadoEm: string;

  /* ── Campos do registro estruturado ────────────────────────────────────────
     Desenho vindo de pesquisa (SBI do Center for Creative Leadership + a Ação
     Alternativa do STAR/AR + a data de revisão do CEDAR), revisado por dois
     céticos: um encarregado de produção e um parecer trabalhista. Todos
     OPCIONAIS no tipo porque os registros antigos não os têm; a tela exige o
     que precisa exigir. */

  /* ── AS TRÊS ETAPAS ────────────────────────────────────────────────────────
     A tela assumia que a conversa JÁ tinha acontecido: só havia "Registrar".
     Na prática o líder prepara antes (olhando faltas, ganhos, perfil), combina
     o dia, e só depois conversa. Sem isso, ou ele improvisa na hora ou anota
     num papel que ninguém mais vê.

     PREPARADO -> AGENDADO -> DADO. O que decide a etapa é qual data existe:
       preparadoEm  = escreveu o roteiro
       agendadaPara = marcou o dia de conversar
       ocorridoEm   = a conversa aconteceu (é ela que fecha o ciclo)

     REGRA QUE NÃO PODE QUEBRAR: feedback preparado NÃO conta como feedback
     dado. Se contasse, preparar tiraria a pessoa da fila sem ninguém ter
     falado com ela — o pior resultado possível para uma tela cuja função é
     lembrar de conversar. Ver `jaFoiDado` em lib/feedbackCadencia. */

  /** Quando o roteiro foi escrito. */
  preparadoEm?: string | null;
  /** O que o líder pretende dizer — escrito ANTES da conversa. */
  roteiro?: string | null;
  /** O dia combinado para conversar. */
  agendadaPara?: string | null;

  /** Quando a conversa aconteceu — diferente de quando foi digitada. */
  ocorridoEm?: string;
  /** Carimbo do SERVIDOR no momento da gravação. Nunca o relógio do aparelho. */
  registradoEm?: string;

  /** O fato, como quem viu contaria. Um campo, não dois: "soldou fora do
      esquadro" e "voltou para retrabalho" são a mesma frase na cabeça de quem
      estava lá, e separar produzia repetição ou metade vazia. */
  oQueAconteceu?: string;
  finalidade?: string;
  perspectivaRegistrada?: string; // Anotação do RH/gestor; não substitui a réplica enviada pela pessoa.
  apoioNecessario?: string;
  /** No que deu — lista FECHADA (EFEITOS_AJUSTE / EFEITOS_ELOGIO). */
  efeito?: string;
  /** O.S. do Mubisys, só quando a pessoa souber de cabeça. */
  os?: string;

  /** O que ficou combinado. Obrigatório em Ajuste; AUSENTE em Reconhecimento —
      emendar "mas da próxima vez" num elogio faz ouvir só o "mas". */
  combinado?: string;
  combinadoPrazo?: string | null;
  /** "proxima-peca": não vence por data, reaparece no próximo encontro. */
  combinadoGatilho?: string | null;

  /** Como terminou o combinado: resolveu | ainda-nao | mudou | nao-era-isso. */
  desfecho?: string | null;
  desfechoEm?: string | null;

  /** Ciência da própria pessoa. O líder NUNCA autocertifica isto. */
  cienciaEm?: string | null;
  cienciaMeio?: string | null;      // "app" | "papel"
  cienciaRegistradaPor?: string | null;
  /** A réplica do titular — contraditório, e art. 18, III da LGPD. */
  replica?: string | null;
  replicaEm?: string | null;

  /** Conversa com a equipe: mesmo texto em N pessoas, marcadas pelo grupo. */
  grupoId?: string | null;

  /**
   * DE ONDE veio este feedback. Ausente = conversa de trabalho, o caso comum.
   *
   * "treinamento" é outra coisa: fala do curso que a pessoa fez, não do serviço
   * dela no dia a dia. Misturar os dois faria o histórico dizer que houve
   * conversa sobre o trabalho quando o que houve foi um elogio no fim de um
   * treinamento — e o RH leria a ficha errado justamente na hora de decidir
   * efetivação ou promoção.
   */
  origem?: string | null;
  /** O que originou: id da turma, do ciclo, etc. */
  origemRef?: string | null;
  /** Rótulo legível da origem — ex.: o título do treinamento. */
  origemTitulo?: string | null;
}

export interface Viagem {
  id: string;
  colaboradorId: string;
  destino: string;
  dataInicio: string;
  dataFim: string;
  dias: number;
  valorDiaria: number;
  valorTotal: number;
  finalidade?: string;
  status: string;
}

export interface Tarefa {
  id: string;
  colaboradorId: string;
  tipo: string; // Admissão, Desligamento
  titulo: string;
  responsavel?: string;
  prazo?: string | null;
  concluida: boolean;
  concluidaEm?: string | null;
  ordem: number;
}

export interface Aceite {
  id: string;
  colaboradorId: string;
  tipo: string; // Código de Ética, PDI, Política
  referencia?: string | null;
  versao?: string;
  nomeConfirmado?: string;
  criadoEm: string;
}

export interface ConsentimentoLGPD {
  id: string;
  colaboradorId: string;
  finalidade: string;
  consentido: boolean;
  data: string;
}

export interface AccessLog {
  id: string;
  usuarioColaboradorId: string;
  usuarioNome: string;
  perfil: string;
  /** VISUALIZAR_DADOS_SENSIVEIS (LGPD), CRIOU, ALTEROU, REMOVEU ou LOTE. */
  acao: string;
  recurso: string;
  colaboradorId?: string | null;
  detalhe?: string;
  criadoEm: string;
}

/**
 * Histórico de alterações — quem mexeu no quê, quando.
 *
 * Coleção PRÓPRIA, e não um apêndice de `acessos`, por três motivos que a
 * revisão de 02/08/2026 tornou concretos: (1) `acessos` é a trilha de LGPD e
 * aparece inteira na tela de LGPD — misturar afogava a trilha de verdade;
 * (2) `acessos` conta como "dado da pessoa" e impedia excluir um cadastro
 * criado por engano; (3) as duas precisam de regras DIFERENTES no servidor.
 *
 * O que NUNCA entra aqui: valor de campo sensível. O histórico diz que o
 * salário mudou, não para quanto — quem precisa do número abre a ficha, que
 * tem controle de acesso. Guardar o valor aqui contornaria, por uma coleção
 * lateral, exatamente o que o servidor protege em `colaboradores`.
 */
export interface Alteracao {
  id: string;
  /** Quem fez. */
  usuarioColaboradorId: string;
  usuarioNome: string;
  perfil: string;
  /** CRIOU | ALTEROU | REMOVEU | LOTE */
  acao: string;
  /** "Colaborador: Ana Lima" — o que foi mexido, em português. */
  recurso: string;
  /** Pessoa a que o registro se refere, quando houver. */
  colaboradorId?: string | null;
  /** Texto de apoio (resumo do lote). */
  detalhe?: string;
  /** Nome CRU da coleção (o rótulo é aplicado só na exibição). */
  colecao?: string;
  registroId?: string;
  /** Campos que mudaram. Valor sensível vem como "•••". */
  mudancas?: { campo: string; de: string; para: string }[];
  /** Total de campos alterados — pode ser maior que `mudancas.length`. */
  totalCampos?: number;
  /** Quantas escritas o lote agrupou. */
  qtd?: number;
  criadoEm: string;
  atualizadoEm?: string;
}

// Modelos de checklist editáveis (Painel de Controle)
export interface ModeloChecklist {
  id: string;
  tipo: string; // Admissão, Desligamento
  itens: { titulo: string; responsavel: string }[];
}

export interface Config {
  empresaNome: string;
  empresaCidade: string;
  corPrimaria: string;
  corAcento: string;
  // Integração com o ERP Mubisys (contas a pagar → pagamentos):
  // vínculos que o RH fez à mão (nome no ERP → colaborador) para o mesmo nome
  // casar sozinho nos meses seguintes, e o registro da última busca.
  vinculosMubi?: Record<string, string>;
  /**
   * Vínculo POR TÍTULO (id do título no ERP → colaborador). Existe para as
   * levas com origem genérica ("Colaboradores", 44 títulos de gente diferente):
   * ali o vínculo por nome mandaria tudo para uma pessoa só, então o RH aponta
   * título a título e o apontamento fica guardado.
   */
  vinculosMubiTitulo?: Record<string, string>;
  /** Títulos explicitamente fora do RH. Somente IDs, sem dados financeiros. */
  titulosForaRh?: string[];
  /**
   * Conta do plano de contas → card confidencial do sócio, apontado À MÃO.
   *
   * O contador renumera o plano (as retiradas do Leonardo saíram de 2.14.2.2
   * para 2.11.2.2 em jul/2026) e a equivalência automática nem sempre resolve:
   * "Leonardo" aparece sob três pais diferentes, retirada num e antecipação de
   * recebíveis noutro. Adivinhar juntaria bolsos diferentes. Isto guarda a
   * resposta de quem sabe, e ela vale para todos os meses.
   */
  vinculosSocioConta?: Record<string, string>;
  /**
   * Lançamento que o Léo escreveu À MÃO na tela de Societárias.
   *
   * Existe porque nem tudo que sai para um sócio passa pelo ERP ou pelo plano
   * do contador — e quando não passa, hoje não há onde registrar. Soma SEMPRE,
   * seja qual for a fonte do mês, porque é o dono dizendo "isto também é meu".
   * Por isso aparece marcado na tela: quem lê precisa saber que aquela linha
   * não veio de sistema nenhum.
   */
  lancamentosSocio?: {
    id: string;
    socioId: string;
    competencia: string;
    rotulo: string;
    valor: number;
    criadoEm?: string;
  }[];
  /**
   * Vínculos que o RH OLHOU e disse "está certo" — chave do ERP → o
   * colaboradorId que foi conferido.
   *
   * Guarda o ID, e não um simples "true", de propósito: conferir vale para
   * AQUELE par nome→ficha. Se o vínculo for reapontado para outra pessoa
   * depois, o id não bate mais e o aviso volta sozinho — senão um "conferi"
   * de hoje calaria para sempre um vínculo que amanhã aponta para outro
   * lugar, que é justamente o defeito que este painel existe para pegar.
   */
  vinculosMubiConferidos?: Record<string, string>;
  ultimaBuscaMubi?: {
    competencia: string;
    em: string;
    /** Lançamentos que casaram com alguém do cadastro. */
    quantidade: number;
    /**
     * O que sobrou (06/09/2026): a tela dizia "140 vinculados" ao lado de 141
     * gravados e ninguém sabia explicar o 1. Com o que a busca trouxe e o que
     * ficou sem par, a diferença vira conta, não mistério.
     */
    consultados?: number;
    naoCasados?: number;
    truncado?: boolean;
  } | null;
  /**
   * O placar da última vez que a folha do ERP foi APLICADA. Antes só existia
   * no toast, que some — e a pergunta "o que essa sincronização mudou?" ficava
   * sem resposta um minuto depois. Valores em R$ ao lado das contagens.
   */
  /**
   * Última vez que o plano de contas de um mês foi puxado do Mubisys SOZINHO
   * (07/09/2026): ao abrir a tela num mês com folha e sem plano, o app traz o
   * coletivo do ERP sem ninguém clicar. O carimbo evita repetir a chamada
   * (~40s) a cada abertura.
   */
  ultimoPlanoMubi?: { competencia: string; em: string; contas: number } | null;
  ultimaConciliacaoMubi?: {
    em: string;
    competencias: string[];
    iguais: number;
    corrigidos: number;
    novos: number;
    /** Ausentes da busca que ficaram gravados (remoção desligada ou busca cortada). */
    mantidos: number;
    removidos: number;
    /* NÃO acrescentar valor em R$ aqui. A config inteira sobe para a nuvem e o
       `getCfg` da Edge Function não confere papel — qualquer pessoa logada lê.
       Contagem de linhas pode; soma de dinheiro, não. */
  } | null;
  // Padrões do gerador de anúncio de vaga. O que se repete em toda divulgação
  // (local, jornada, benefícios, como se candidatar) fica guardado para não ser
  // redigitado a cada vaga; o que muda vem do cadastro do cargo.
  /* Tipos de aviso do calendário criados pela empresa (nome + cor). Os cinco
     de fábrica moram no código; estes são os que o RH acrescenta — vistoria,
     alvará, o que fizer sentido. Ver lib/tiposEvento. */
  tiposEventoPersonalizados?: { nome: string; cor: string }[];
  anuncioLocal?: string;
  anuncioContratacao?: string;
  anuncioJornada?: string;
  anuncioBeneficios?: string;
  anuncioComoCandidatar?: string;
  // Ponto: nome como vem no PDF do Secullum → colaborador escolhido à mão.
  // Sem isso, quem não casa por diferença de grafia ("Golçalves"/"Gonçalves")
  // precisa ser vinculado toda vez — e a reimportação cria uma segunda ficha.
  vinculosPonto?: Record<string, string>;
}

// ===================== Frequência e Advertências (Módulo C) =====================
export interface Advertencia {
  id: string;
  colaboradorId: string;
  tipo: string; // Verbal, Escrita, Suspensão
  data: string;
  motivo: string;
  descricao?: string;
  arquivoNome?: string | null;
  arquivoDataUrl?: string | null;
  registradoPor?: string;
  criadoEm: string;
}

export interface Ausencia {
  id: string;
  colaboradorId: string;
  data: string;
  tipo: string; // Falta, Atraso, Atestado, Falta justificada, Saída antecipada
  horas?: number; // horas de atraso/saída
  justificada: boolean;
  observacao?: string;
}

// ===================== Comunicação em massa (Módulo G) =====================
export interface Contato {
  id: string;
  nome: string;
  telefone: string;
  colaboradorId?: string | null;
  grupo?: string; // ex.: Produção, Comercial, Liderança
}

export interface TemplateMensagem {
  endomarketing?: boolean;
  id: string;
  titulo: string;
  corpo: string; // pode conter {{nome}}
  criadoEm: string;
}

export interface Agendamento {
  id: string;
  templateId?: string | null;
  titulo: string;
  mensagem: string;
  grupoAlvo?: string; // grupo ou "Todos"
  quando: string; // data/hora do envio
  status: string; // Agendada, Enviada, Cancelada
  criadoEm: string;
}

// ===================== Repositório institucional (Módulo G) =====================
export interface ArquivoRepositorio {
  id: string;
  nome: string;
  categoria: string; // Política, Manual, Formulário, Comunicado, Outro
  descricao?: string;
  arquivoNome?: string | null;
  arquivoDataUrl?: string | null; // legado inline
  arquivoEmBlob?: boolean; // true => conteúdo no IndexedDB sob "doc:<id>"
  arquivoNaNuvem?: boolean; // true => cópia confirmada no blob da nuvem (disponível em todos os PCs)
  arquivoVersao?: string; // SHA-256 do conteúdo usado para identificar a cópia local
  arquivoPendencia?: "conflito" | "recusado" | null;
  tamanhoBytes?: number | null;
  criadoEm: string;
}

// ===================== Treinamento (v3) =====================
export interface Treinamento {
  id: string;
  colaboradorId: string;
  /**
   * TURMA: o mesmo treinamento lançado para várias pessoas de uma vez.
   *
   * O registro continua sendo POR PESSOA — cada uma tem o seu progresso, o seu
   * status e o seu prazo, porque quem faltou no dia não pode aparecer como
   * treinado. O `turmaId` é só o fio que diz "estes fizeram juntos", e é ele
   * que permite dar feedback a quem participou sem procurar nome por nome.
   */
  turmaId?: string | null;
  titulo: string;
  tipo: string; // Obrigatório, Reciclagem, Onboarding, Técnico, Segurança
  status: string; // Pendente, Em andamento, Concluído
  progresso: number; // 0-100
  prazo?: string | null;
  descricao?: string;
}

// ===================== Gamificação de evolução de cargo (v3) =====================
export interface EtapaEvolucao {
  id: string;
  colaboradorId: string;
  titulo: string;
  descricao?: string;
  concluida: boolean;
  ordem: number;
  cargoAlvo?: string; // cargo/nível pretendido
}

// ===================== Usuários e permissões (v3) =====================
export interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  colaboradorId?: string | null;
  permissoes: string[]; // chaves de módulos liberados, ou ["*"] para tudo
  /** @deprecated senha em TEXTO PURO (formato antigo). Migrada para `senhaHash`
   *  na abertura do app — não gravar mais neste campo. */
  senha?: string;
  /** Impressão digital da senha (PBKDF2). Não dá para voltar dela à senha. */
  senhaHash?: import("@/lib/senha").SenhaGuardada;
  ativo: boolean;
  criadoEm: string;
}

// ===================== Folha real / pagamentos (v3.1) =====================
// Cada linha é um pagamento efetivo (extrato de "Contas a Pagar").
// competencia = mês de referência (YYYY-MM). Regra: pagamento até o dia 15
// fecha o mês anterior (salário/saldo); do dia 16 em diante é o mês corrente
// (adiantamento). dataPagamento = vencimento real.
export interface Pagamento {
  id: string;
  colaboradorId: string;
  competencia: string; // "2026-01"
  tipo: string; // Salário, Adiantamento, Horas Extras, Comissão, Férias, Vale Transporte, Plano de Saúde, Incentivo de Produtividade, Incentivo de Viagens, Freelancer (Empreita), Rescisão, Limpeza/Faxina, Prestação de Serviços, Outros
  valor: number;
  dataPagamento: string; // ISO (vencimento)
  descricao?: string;
  /**
   * Id do título no ERP Mubisys. É a IDENTIDADE do lançamento: reimportar o
   * mesmo título atualiza em vez de criar outro, mesmo que o ERP corrija a
   * data, o valor ou a classificação.
   *
   * É campo, e não prefixo do `id`, de propósito: os 593 pagamentos que já
   * existem vieram de planilha e têm id próprio. Codificando a identidade no
   * id, eles nunca a adotariam — e a trava só protegeria o que nascesse do
   * ERP, deixando a base inteira sem proteção nenhuma.
   */
  idMubi?: string | null;
  /**
   * COMO este pagamento foi ligado à pessoa (só o que veio do ERP):
   * "cpf" e "id" são a chave forte (o ID da pessoa = 6 dígitos do CPF);
   * "titulo" e "vinculo" foram apontados pelo RH; "nome" e "descricao" são
   * palpite por texto — a auditoria avisa para conferir.
   */
  casadoPor?: "cpf" | "id" | "titulo" | "vinculo" | "nome" | "descricao";
  /**
   * O TIPO deste lançamento foi decidido AQUI, não pela conta do ERP.
   *
   * O ERP classifica pela conta contábil: um documento de veículo lançado em
   * "2.1.1-Salário" virava tipo Salário e entrava na base de FGTS/13º/férias.
   * Quando o dono corrige o tipo na tela, a importação seguinte proporia
   * desfazer — e a correção teria de ser refeita todo mês. Com esta marca, a
   * importação não mexe mais no tipo deste título (valor, data e o resto
   * continuam vindo do ERP).
   */
  tipoTravado?: boolean;
  /**
   * Lançado à mão pelo RH (ex.: pagamento em dinheiro que não passa pelo ERP).
   * A conciliação NUNCA lista um manual como "fora do ERP" — não existir no
   * Mubisys é a natureza dele, não um erro a corrigir. Se um dia o título
   * aparecer no ERP com a mesma pessoa+competência+data+valor, a adoção casa
   * normalmente e o registro ganha o idMubi.
   */
  manual?: boolean;
  /**
   * Estado do título no ERP na última leitura (PAGO, ABERTO, CANCELADO…) e a
   * data em que foi pago de fato. Nasceram em 07/09/2026: até então a busca
   * pedia status TODOS e gravava o vencimento como data de pagamento — título
   * em aberto entrava como pago. Opcionais: o que já estava gravado não os tem,
   * e não vira "alterado" por isso.
   */
  statusErp?: string;
  pagoEm?: string | null;
}

/**
 * Retrato de uma aplicação da folha do ERP: os registros TOCADOS, cada um com
 * antes e depois, para poder desfazer. Vive numa coleção própria (nível RH no
 * sync), não na config — a config sobe inteira e é lida por qualquer logado.
 */
export interface RetratoFolha {
  autorRevisao?: string;
  id: string;
  em: string;
  competencias: string[];
  tocados: { id: string; antes: Pagamento | null; depois: Pagamento | null }[];
  usado?: boolean;
  rotulo?: string;
}

// ===================== Custos de colaboradores (v4) =====================
// Plano de Contas mensal (árvore de despesas). folha=true => conta sem subcontas
// (some só as folhas para não duplicar pai+filho).
export interface ContaPlano {
  id: string; // = idConta(competencia, codigo) — estável, para sincronizar sem duplicar
  competencia: string; // "2026-05"
  codigo: string; // "2.1.15.4"
  nome: string;
  valor: number;
  folha: boolean;
  /**
   * De onde a conta veio. "erp" = somada do Contas a Pagar do Mubisys (mês civil
   * do vencimento); ausente/"planilha" = a planilha fechada do contador, que é a
   * verdade contábil e manda quando chega. Sem isto, um mês montado do ERP fica
   * indistinguível de um mês fechado — e ninguém sabe se pode confiar no rateio.
   */
  origem?: "erp" | "planilha";
  /**
   * O código desta conta NA NUMERAÇÃO DE REFERÊNCIA (o plano do contador),
   * quando o contador renumerou e o ERP já manda o código novo. É por ele que
   * a conta é classificada (rateio, encargo, confidencial…): código não é
   * significado — ver lib/renumeracao. Ausente = não renumerou.
   */
  equivaleA?: string;
}

// Classe de custo de cada conta (editável na tela de Custos):
//  individual = atribuível a uma pessoa (vai para a ficha/Pagamentos)
//  rateio     = custo coletivo, dividido entre todos os colaboradores ativos
//  encargo    = FGTS/INSS etc. (entra no "custo real", não no rateio)
//  confidencial = societárias (Pedro/Leonardo), só o gestor master vê
//  ignorar    = não é custo de colaborador
export type ClasseCusto = "individual" | "rateio" | "encargo" | "confidencial" | "ignorar";
export interface ClassificacaoConta {
  id: string;
  codigo: string; // "2.1.14"
  nome: string;
  classe: ClasseCusto;
}

// ===================== Calendário / datas comemorativas (v5) =====================
// Eventos fixos do calendário (feriados, datas comemorativas, dias mundiais do
// segmento, fundação e reuniões). Aniversários de pessoas e de empresa são
// derivados dos colaboradores — não ficam aqui.
/* Os cinco de fábrica, mais o que a empresa criar. O `(string & {})` mantém o
   autocompletar dos conhecidos sem fechar a porta para os personalizados —
   ver lib/tiposEvento. */
export type TipoEvento = "Feriado" | "Comemorativa" | "Reunião" | "Empresa" | "Outro" | (string & {});
export interface EventoCalendario {
  id: string;
  titulo: string;
  data: string; // "YYYY-MM-DD"
  tipo: TipoEvento;
  recorrenteAnual?: boolean; // repete todo ano (feriados fixos, datas comemorativas, fundação)
  hora?: string | null; // "HH:MM" (reuniões)
  descricao?: string | null;
}

// ===================== NRs / Certificações de segurança (v6) =====================
// Treinamentos de Normas Regulamentadoras por colaborador, com validade. Saber
// quem está apto a cada NR (ex.: NR-35 para trabalho em altura) e o vencimento.
export interface CertificacaoNR {
  id: string;
  colaboradorId: string;
  nr: string; // código da NR, ex.: "NR-35"
  dataTreinamento: string; // "YYYY-MM-DD"
  dataValidade?: string | null; // "YYYY-MM-DD" (vazio = sem validade fixa)
  cargaHoraria?: number; // horas do treinamento
  instituicao?: string;
  observacao?: string;
}

// ===================== Pesquisas e dinâmicas (v7) =====================
// Banco de pesquisas (clima, pulse, eNPS) e dinâmicas de equipe. Cada pesquisa
// tem perguntas; dinâmicas são atividades com roteiro (campo descrição).
export type TipoPesquisa = "Pesquisa" | "Dinâmica";
export type StatusPesquisa = "Rascunho" | "Ativa" | "Encerrada";
export type TipoPergunta = "Escala" | "Texto" | "SimNao" | "Multipla" | "Nps";
export interface PerguntaPesquisa {
  id: string;
  texto: string;
  tipo: TipoPergunta;
  opcoes?: string[]; // para "Multipla"
}
export interface Pesquisa {
  id: string;
  titulo: string;
  descricao?: string;
  tipo: TipoPesquisa;
  status: StatusPesquisa;
  anonima?: boolean;
  publico?: string; // a quem se destina (texto livre: "Todos", uma área, etc.)
  perguntas: PerguntaPesquisa[];
  criadoEm: string;
}
export interface RespostaPesquisa {
  id: string;
  pesquisaId: string;
  colaboradorId?: string | null; // null quando a pesquisa é anônima
  respostas: { perguntaId: string; valor: string | number }[];
  criadoEm: string;
}

// ===================== Recrutamento — Vagas em aberto (v8) =====================
// Vaga em aberto + candidatos com nota (0-10) para classificar/ranquear. O
// currículo (arquivo) fica no IndexedDB sob "cv:<id>" (não infla a sincronização);
// só os metadados e a nota sincronizam.
/* "Prevista" = vaga que ainda não abriu, mas já se sabe que vai abrir. Serve
   para começar a juntar currículo antes da necessidade virar urgência — que é
   quando a contratação sai ruim. */
export type StatusVaga = "Prevista" | "Aberta" | "Em triagem" | "Fechada" | "Cancelada";
export interface Vaga {
  id: string;
  titulo: string;
  areaId?: string | null;
  cargoId?: string | null;
  nivelId?: string | null;
  quantidade?: number; // nº de posições
  descricao?: string;
  requisitos?: string;
  status: StatusVaga;
  dataAbertura?: string | null; // ISO
  divulgacaoInterna?: boolean; // true => aparece no Mural de Vagas para os colaboradores disputarem
  criadoEm: string;
}

export type EtapaCandidato = "Triagem" | "Entrevista" | "Teste" | "Aprovado" | "Reprovado" | "Contratado";
export interface Candidato {
  id: string;
  /* Sem vaga = currículo do BANCO DE TALENTOS (chegou espontaneamente, ou
     sobrou de um processo). Era obrigatório, e por isso quem não era contratado
     simplesmente sumia: no mês seguinte a busca recomeçava do zero. */
  vagaId?: string | null;
  /** O RH guardou este candidato no banco depois de um processo. */
  noBanco?: boolean | null;
  /** Cargo/área de interesse — é por aqui que se procura no banco. */
  interesseCargoId?: string | null;
  interesseAreaId?: string | null;
  colaboradorId?: string | null; // candidatura INTERNA: colaborador disputando a vaga pelo mural
  nome: string;
  email?: string;
  telefone?: string;
  origem?: string; // LinkedIn, indicação, site...
  linkCurriculo?: string; // URL opcional do currículo
  curriculoNome?: string | null; // nome do arquivo anexado
  curriculoArquivo?: boolean; // tem arquivo: sobe para a nuvem ("cv:<id>") e cacheia local
  nota?: number | null; // 0-10 — usado para classificar
  etapa: EtapaCandidato;
  observacao?: string;

  /* DEVOLUTIVA a quem não seguiu. O sistema monta o texto e o RH manda pelo
     WhatsApp dele — não dispara sozinho: mensagem em nome da empresa para gente
     de fora, se sair para a pessoa errada, não tem volta. */
  devolutivaEm?: string | null;      // ISO — quando foi dada
  devolutivaMotivo?: string | null;  // chave de MOTIVOS_DEVOLUTIVA
  devolutivaTexto?: string | null;   // o que foi mandado, como foi mandado

  /* TESTE DE DIAS antes de contratar. A pessoa AINDA NÃO é colaborador, então o
     registro mora aqui, no candidato — pendurá-lo num cadastro de colaborador
     criaria funcionário que nunca existiu.
     `testePago` é campo de primeira classe de propósito: se um dia alguém
     questionar esses dias, o que protege a empresa é o registro mostrando que a
     pessoa esteve lá E foi paga. Ver o cabeçalho de lib/selecao.ts. */
  testeInicio?: string | null;       // 1º dia (AAAA-MM-DD)
  testeFim?: string | null;          // último dia
  testeAreaId?: string | null;       // setor onde ficou
  testeAvaliadorId?: string | null;  // colaborador que acompanhou
  testeResultado?: "Aprovado" | "Não aprovado" | null;
  testeParecer?: string | null;      // o que mostrou nos dias — e o porquê
  testePago?: boolean | null;
  testeValorPago?: number | null;

  criadoEm: string;
}

// Ponto mensal por colaborador, importado do Cartão Ponto (Secullum). Guarda os
// totais JÁ calculados pelo sistema de ponto (regido pela CLT) em MINUTOS, para
// somar na folha/custo do mês. `colaboradorId` nulo = página que não casou com
// o cadastro (o RH reconcilia). id sugerido: "<competencia>::<colaboradorId>".
// `dias` guarda o detalhe diário (para o relatório listar o dia exato de falta,
// atestado/abono e os dias com hora extra).
// "semRegistro" = dia do período que não veio no PDF (lacuna), para o extrato do
// mês inteiro mostrar o dia em vez de escondê-lo.
export type SituacaoDia = "normal" | "falta" | "atestado" | "abono" | "feriado" | "ferias" | "folga" | "semRegistro";
export interface PontoDia {
  data: string;                 // "YYYY-MM-DD"
  diaSemana?: string;           // "seg", "ter"… (como no PDF)
  situacao: SituacaoDia;
  marcacoes?: string[];         // ["07:24","11:30","13:10","18:00"] — batidas do dia
  normaisMin: number;
  extrasMin: number;
  faltasMin: number;
}
export interface Ponto {
  id: string;
  competencia: string;          // "YYYY-MM"
  colaboradorId: string | null;
  nomePdf: string;              // nome como veio no cabeçalho do PDF
  normaisMin: number;
  faltasMin: number;
  extrasMin: number;
  dias?: PontoDia[];
  periodoInicio?: string | null; // "YYYY-MM-DD"
  periodoFim?: string | null;
  importadoEm: string;          // ISO
  atualizadoEm: string;         // ISO (sincronização)
}

// Folha variável: verbas do mês lançadas por colaborador (a assistente lança; o
// contábil aprova no fim do mês → paga no 1º pagamento). Valores em R$. As horas
// extras/faltas em si vêm do ponto (acima) — aqui entram as verbas em dinheiro.
export type TipoLancamento = "hora_extra" | "empreita" | "diaria" | "bonus" | "bonus_viagem" | "comissao" | "limpeza";
export interface Lancamento {
  id: string;
  colaboradorId: string;
  competencia: string;          // "YYYY-MM"
  data?: string | null;         // "YYYY-MM-DD" (dia do lançamento, opcional)
  tipo: TipoLancamento;
  valor: number;                // R$ (sugerido pelo cálculo, mas sempre editável)
  descricao?: string;
  // Hora extra lançada por horário: guarda o relógio para conferência posterior
  // ("por que esse valor?") e para recalcular se o salário mudar.
  horaInicio?: string;          // "18:00"
  horaFim?: string;             // "21:30"
  minutos?: number;             // 210 (somado do intervalo)
  fatorHE?: number;             // 1.5 = +50% · 2 = +100%
  valorSugerido?: number;       // o que o cálculo propôs (para mostrar se foi ajustado)
  criadoPor?: string;
  criadoEm: string;
  atualizadoEm: string;
}

// Fechamento (aprovação) da folha variável de um colaborador num mês.
// id: "<competencia>::<colaboradorId>".
export interface FechamentoFolha {
  id: string;
  colaboradorId: string;
  competencia: string;
  aprovado: boolean;
  aprovadoPor?: string;
  aprovadoEm?: string | null;
  atualizadoEm: string;
}

/**
 * FREELANCER / PRESTADOR — quem trabalha para a casa SEM fazer parte do quadro.
 *
 * Existe porque essa gente estava num vão: entra nos sistemas (o Osmane fez 24
 * O.S. no PCP), mas não tem ficha de colaborador, então nada registrava quem é,
 * até quando o combinado vale, nem a quem perguntar. O efeito prático disso é
 * cruel dos dois lados — ou a pessoa é cortada numa limpeza "porque está
 * desligada no RH", ou o acesso dela fica aberto para sempre porque ninguém
 * lembra de encerrar.
 *
 * NÃO é colaborador e não deve virar um: sem carteira, sem folha, sem férias,
 * sem ponto. Por isso coleção própria, e não um `statusId` a mais na ficha —
 * misturar faria a folha, o eSocial e o organograma contarem gente que não é
 * do quadro.
 *
 * O `contratoFim` é o que fecha o acesso: ele vira `valido_ate` na conta da
 * Central, e a porta fecha sozinha no dia. Por isso é obrigatório na tela.
 */
export interface Freelancer {
  id: string;
  nome: string;
  /** Foto própria apenas quando não há ficha vinculada em Colaboradores. */
  fotoDataUrl?: string | null;
  /** O login dele nos sistemas — mesma regra do apelido do colaborador. */
  apelido?: string;
  cpf?: string;
  /** CPF que chegou pela fila sem conferir (verificador errado) e por isso não
   *  foi gravado em `cpf`: fica aqui, como foi digitado, para o RH conferir.
   *  Sai quando o contrato recebe um CPF válido ou é salvo pela tela. */
  cpfRecusado?: string;
  /** O ID DA PESSOA GRAVADO (D-004): 6 dígitos, nasce no servidor quando o
   *  cadastro é criado e não muda quando o CPF é corrigido. Só o admin troca,
   *  com motivo (ver supabase/functions/_shared/idPessoa.ts). */
  idPessoa?: string;
  /** Carimbo do servidor de quando o ID foi gravado ou trocado. */
  idPessoaEm?: string;
  /** Quem gravou pelo botão do admin ou trocou (id da ficha do admin). */
  idPessoaPor?: string;
  /** Motivo da troca (ou do preenchimento das fichas antigas). */
  idPessoaMotivo?: string;
  /** IDs que a pessoa já teve (a troca guarda o que sai; o admin registra o
   *  de uma troca antiga). Não são dados a mais ninguém. Só o servidor escreve,
   *  e ficha e contrato do mesmo CPF dividem a lista. Segue a régua do CPF:
   *  só o RH e a própria pessoa recebem. */
  idPessoaAnteriores?: IdAnterior[];
  /** Cadastro sem ID porque o ID do CPF é (ou foi) de outra pessoa: o motivo
   *  ("id-de-outra-pessoa" ou "mesmo-cpf-com-ids-diferentes"), sem número.
   *  Quem calcula o ID pelo CPF (o PCP, a tela) não calcula para ele. Só o
   *  servidor escreve; some quando o cadastro ganha ID pelo admin. */
  idPessoaBloqueado?: string;
  /** Quando presta como empresa. */
  cnpj?: string;
  telefone?: string;
  email?: string;
  /** O que ele faz: "Instalador", "Montador", "Designer". */
  funcao?: string;
  contratoInicio?: string;
  /** O dia em que o combinado acaba — e em que o acesso fecha sozinho. */
  contratoFim?: string;
  /** O que foi combinado (por serviço, por dia, por mês). */
  valor?: number;
  formaPagamento?: string;
  /** Id do colaborador que responde por ele aqui dentro. */
  responsavelId?: string;
  /** Se já foi do quadro, o id da ficha antiga — o caso do Osmane. */
  exColaboradorId?: string;
  situacao: "ativo" | "encerrado";
  observacoes?: string;
  criadoEm?: string;
  atualizadoEm?: string;
}
