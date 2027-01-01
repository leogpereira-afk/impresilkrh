# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2027-01-01T00:08:39.687Z
ramo: HEAD
tarefa: Painel financeiro individual, comparações e custo recorrente
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2027-01-01T00:36:16.401Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 72a05c6e0f89602778f0ddeb4423c1200c81a317. Deploy 53062550311 e Verificar 53062550351 verde. Conferidos no Pages o sw.js com CACHE impresilk-rh-v47, o index e os módulos Custos e CentralPessoa. Funções por listagem do Supabase, backup-registros 83, rh-performance 34, rh-folha-mubi 18, rh-programacao 33, admin-users 87, sync 117, mubi-pagamentos 106.
ramos: codex/rh-pessoas-v47 integrado +0/-0. Demais ramos conforme docs/RAMOS.md, dono decide. Diferenças para origin/main antes da passagem, claude/lucid-clarke-pquyij +1/-644, codex/rh-acesso-20261116 +1/-131, codex/rh-adicionais-anuais +2/-96, codex/rh-auditoria-ajustes +1/-122, codex/rh-automatico-abertura +1/-84, codex/rh-caixa-publicacao-20261213 +1/-79, codex/rh-financeiro-topo-3112 +2/-11, codex/rh-importacao-competencia +1/-90, codex/rh-painel-individual +1/-93, codex/rh-revisao-pessoa +1/-87, cursor/cors-allowlist-c111 +1/-62, publicar +2/-526, rh-fluxos-auditoria-20261016 +1/-214.
feito: Commit 72a05c6. Painel individual com períodos, comparação, custo recorrente e extrato. Abertura de adicionais por verba e mês. Registro em docs/2026-12-31-individual.md.
pela_metade: Nenhuma alteração de código pendente. Navegação testada com dados fictícios. Pendências de vínculo continuam visíveis para o RH.
decisoes: D-038. Consulta individual, composição dos adicionais e publicação desta versão.
perguntas_ao_dono: Nenhuma nova. Permanecem as perguntas pendentes em docs/DECISOES.md.
nao_fazer: Não converter nome de subconta ou coincidência de somas em vínculo individual. Não somar títulos ao valor do plano nem abrir a ficha por nome.
testes: Node 20, npm ci, npm run verificar (3043 vitest, 22 da vez e 7 conferências de ID), npm run build e vez.cjs conferir verdes. Chrome com dados fictícios em seis larguras, PDF e Excel. Dependências sem alterações, alertas do npm a tratar separadamente.
dados: Somente leitura de agregados e versões. Nenhuma gravação, migração, função ou permissão alterada.