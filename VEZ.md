# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2027-01-01T01:03:29.331Z
ramo: HEAD
tarefa: Caixa do RH, sete categorias de adicionais e total em revisão
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2027-01-01T01:23:54.766Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 03494b9b31b4f95c83e3ca178cfc5bb56d39e95a, Deploy 53067940916 e Verificar 53067940919 verdes. Pages 53068434896. Conferidos sw.js CACHE impresilk-rh-v48, index-DonhwKH4 e Custos-DUC-aEaQ com hash igual ao build local. Funções por listagem do Supabase, mubi-pagamentos 106, backup-registros 83, rh-performance 34, rh-folha-mubi 18, rh-programacao 33, admin-users 87, sync 117.
ramos: codex/rh-revisao-v48 integrado +0/-0. Nos demais ramos com alterações próprias, dono decide conforme docs/RAMOS.md. Diferenças contra a main antes da passagem, claude/lucid-clarke-pquyij +1/-647, codex/rh-acesso-20261116 +1/-134, codex/rh-adicionais-anuais +2/-99, codex/rh-auditoria-ajustes +1/-125, codex/rh-automatico-abertura +1/-87, codex/rh-caixa-publicacao-20261213 +1/-82, codex/rh-financeiro-topo-3112 +2/-14, codex/rh-importacao-competencia +1/-93, codex/rh-painel-individual +1/-96, codex/rh-revisao-pessoa +1/-90, cursor/cors-allowlist-c111 +1/-65, publicar +2/-529, rh-fluxos-auditoria-20261016 +1/-217.
feito: 03494b9. Caixa mensal, consulta executiva, composição anual, detalhes e relatórios separam as sete categorias, com total em revisão. Prévia por conta e preservação da composição anterior. Registro em docs/2026-12-31-categorias-caixa.md.
pela_metade: Nenhuma edição do código pendente. A consulta de títulos de dois meses precede reclassificações e aguarda a próxima leitura normal. Faturas agrupadas podem divergir dos títulos da API. A revisão não constitui vínculo individual.
decisoes: D-039. Manter o valor dos adicionais em revisão, com abertura pelo plano financeiro por pagamento conforme D-031.
perguntas_ao_dono: Nenhuma nova. Permanecem as perguntas em docs/DECISOES.md.
nao_fazer: Não importar por itens de nota fiscal no lugar do plano financeiro. O critério pode deslocar despesas de EPIs entre grupos. Não somar categorias ao total, criar fichas por nome ou baixar de novo os títulos. Não forçar a fila pelo banco.
testes: Node 20, npm ci, npm run verificar (3052 vitest em 230 arquivos, 22 da vez e 7 conferências de ID), npm run build e vez.cjs conferir passaram. Testes de interface, banco local e proteção de versões. Repetição dos 4 testes de CategoriasCaixa após limpeza de espaço final.
dados: Migração rh_categorias_caixa aplicada. Pela tela autorizada, comparativo financeiro por pagamento do exercício 2026 conferido e salvo com histórico em uma transação. As sete categorias dos doze meses conferidas na tela com o ERP. Registros de pagamentos, colaboradores, planoContas e leituras da fila idênticos antes e depois. Sem alteração de títulos no ERP nesta publicação.