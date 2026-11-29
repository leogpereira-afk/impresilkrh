# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-11-27T20:37:17.641Z
ramo: codex/rh-corrigir-20261127
tarefa: Corrigir fotos, anexos e sincronizacao com protecao entre aparelhos
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-11-29T17:25:08.399Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 0b38855, Deploy 46288119985 verde, site com cache rh-v28 e rotas conferidas. Supabase ativo: sync v104, admin-users v74, backup-registros v70, mubi-pagamentos v92, rh-performance v21 e rh-programacao v20.
ramos: codex/rh-corrigir-20261127 integrado, zero a frente e zero atras da main de publicacao. Demais ramos conforme docs/RAMOS.md.
feito: 46ae397 estabilizou a conferencia de Endomarketing. 0b38855 corrigiu selecao de fotos, espera no armazenamento e retomada de anexos. Funcao sync publicada individualmente antes da tela e corpo conferido.
pela_metade: A confirmacao do comportamento no computador afetado depende do uso naquele navegador.
decisoes: Nenhuma nova.
perguntas_ao_dono: Nenhuma para esta publicacao.
nao_fazer: Preservar os dados do navegador enquanto houver anexos locais pendentes.
testes: npm run verificar no deploy verde, build aprovado, escolha de foto no Chrome com dados ficticios, arquivos publicados das duas rotas iguais ao build.
dados: Nenhuma migration e nenhum dado real tocado.