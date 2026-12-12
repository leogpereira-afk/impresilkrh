# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-12T10:34:03.195Z
ramo: codex/rh-adicionais-anuais
tarefa: Atualização anual dos adicionais e conferência automática da folha
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-12T11:09:37.171Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 4043144. Deploy 48966594907 aprovado. Cache rh-v30, Custos-hQVYKFJx.js e index conferidos no Pages. Versões consultadas no Supabase sync 104, admin-users 74, backup-registros 70, mubi-pagamentos 92, rh-performance 21, rh-programacao 20 e rh-folha-mubi 5. Corpo desta última conferido.
ramos: Atrás/à frente de 4043144. codex/rh-adicionais-anuais 1/2 integrado por squash na PR #10. Decisão do dono mantida para claude/lucid-clarke-pquyij 549/1, publicar 431/2 e rh-fluxos-auditoria-20261016 119/1. Sem commits à frente, conservar os demais conforme docs/RAMOS.md. gh-pages é do Deploy.
feito: PR #10 integrada em 4043144. Aba anual no Financeiro e atualização da integração do RH. Código nos commits 8a4f446 e ebffaa0.
pela_metade: Nenhuma alteração de código pendente nesta entrega.
decisoes: D-024 em docs/DECISOES.md.
perguntas_ao_dono: Nenhuma sobre esta publicação.
nao_fazer: Preservar a separação entre as consultas por data de pagamento e por competência, os controles de vínculo e as regras de privacidade de AGENTS.md.
testes: npm run verificar, npm run build, deno check e Verificar 48966594919 aprovados. Arquivos públicos comparados com a compilação.
dados: Migrações da PR #10 aplicadas no Supabase. Rotina da D-024 executada pelo servidor. Resultados de produção reservados ao usuário.