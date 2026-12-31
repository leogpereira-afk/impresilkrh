# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-31T23:22:44.910Z
ramo: codex/rh-vinculos-individuais-3112
tarefa: Controles de identidade, duplicidade, admissão e revisão de custos do RH
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-31T23:48:52.987Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 197e190. Deploy 53056398787, Verificar 53056398782 e Pages 53056874560 verdes. Conferi por HTTPS impresilk-rh-v46, index-2DMIFaTB e Custos-DiSqvwNi, e abri o painel autenticado. Supabase list_edge_functions ativas, sync 117, admin-users 87, backup-registros 83, mubi-pagamentos 106, rh-performance 34, rh-programacao 33, rh-folha-mubi 18.
ramos: codex/rh-vinculos-individuais-3112 integrado +0/-0. Contagem git antes da passagem, claude/lucid-clarke-pquyij +1/-641, codex/rh-adicionais-anuais +2/-93, codex/rh-automatico-abertura +1/-81, codex/rh-caixa-publicacao-20261213 +1/-76, codex/rh-financeiro-topo-3112 +2/-8, codex/rh-importacao-competencia +1/-87, codex/rh-painel-individual +1/-90, codex/rh-revisao-pessoa +1/-84, cursor/cors-allowlist-c111 +1/-59, publicar +2/-523, rh-fluxos-auditoria-20261016 +1/-211. Financeiro-topo já incorporado por cópia, não juntar de novo. Demais ramos conforme docs/RAMOS.md, dono decide.
feito: 197e190. Painel de divergências, bloqueios na prévia, conferência de identidade e revisão com histórico. Consulte docs/2026-12-31-controles-financeiros.md.
pela_metade: Nenhuma implementação pendente. Casos de favorecido, competência ou duplicidade sem documento seguem em análise do RH.
decisoes: D-037 em docs/DECISOES.md. Mantida D-005. Publicação e lote delimitado autorizados expressamente pelo dono.
perguntas_ao_dono: Nenhuma nova para esta entrega. Demais pendências em docs/DECISOES.md.
nao_fazer: Não vincular por coincidência de valor. Não mover baixas anteriores à admissão sem recibo. Compra de fornecedor não implica rateio.
testes: Node 20, npm run verificar com 2915 testes do app, 22 do protocolo e 7 verificações de ID. Build, diff --check e vez.cjs conferir passaram. Validei o histórico, a sincronização e os registros por leitura.
dados: Pelo app com autorização específica, oito reclassificações com trava e três vínculos pessoais de fornecedor arquivados em um lote reversível. Restante e fichas conferidos sem alteração. Nenhuma migração, mudança no ERP, permissão ou função.