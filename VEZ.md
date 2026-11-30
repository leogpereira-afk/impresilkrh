# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-11-30T01:43:28.693Z
ramo: codex/rh-publicar-v29
tarefa: Publicar correcoes aprovadas do repositorio de documentos, restauracao e treinamento
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-11-30T01:54:09.251Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main a55c5f2, Deploy 46336939877 e Verificar 46336939890 verdes. Pages 46337280625 verde. Pelo atalho do RH, cache rh-v29 e arquivos de entrada, Documentos e Treinamento identicos ao build. Nenhuma function alterada; ultimo registro: sync v104, admin-users v74, backup-registros v70, mubi-pagamentos v92, rh-performance v21 e rh-programacao v20.
ramos: codex/rh-publicar-v29 integrado, zero a frente ou atras no commit de publicacao. O conteudo do commit local 793b9d5 esta em a55c5f2. Demais ramos em docs/RAMOS.md.
feito: Publicadas as correcoes aprovadas de anexos, restauracao e prazo de treinamento. Registro no commit a55c5f2 e no Deploy 46336939877.
pela_metade: Confirmacao no computador afetado depende do uso pela equipe nesse aparelho.
decisoes: Nenhuma nova.
perguntas_ao_dono: Nenhuma para esta publicacao.
nao_fazer: Preservar a copia do navegador enquanto houver arquivos locais pendentes.
testes: npm run verificar com 2495 testes, 22 de protocolo e sete conferencias de ID. Build e verificacao do commit aprovados. Conferidos os hashes dos arquivos servidos em producao.
dados: Nenhuma migration e nenhum dado real alterado.