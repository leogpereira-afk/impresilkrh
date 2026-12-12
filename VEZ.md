# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-12T13:13:57.576Z
ramo: codex/rh-painel-individual
tarefa: Painel de remuneração e custos por pessoa
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-12T13:49:29.414Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 2144ef9, Deploy 48981434335 aprovado, cache impresilk-rh-v31. Conferidos o HTML, sw.js, Custos-Br3q3104.js e CSS do Financeiro servidos pelo Pages. Sem alteração de funções. Última conferência no Supabase em 0b52ff9, sync 104, admin-users 74, backup-registros 70, mubi-pagamentos 92, rh-performance 21, rh-programacao 20, rh-folha-mubi 5.
ramos: Atrás/à frente de 2144ef9. claude/lucid-clarke-pquyij 552/1, codex/rh-adicionais-anuais 4/2, codex/rh-painel-individual 1/1, publicar 434/2, rh-fluxos-auditoria-20261016 122/1. Já integrados por squash os ramos codex das PRs #10 e #11. Os outros com commits à frente seguem para decisão do dono. Demais ramos conforme docs/RAMOS.md, gh-pages fica com o Deploy.
feito: Painel de ganhos e custo por pessoa na PR #11, 616c3b2 integrado em 2144ef9. Registro em docs/2026-12-12-painel-individual.md.
pela_metade: Nenhuma alteração de código pendente nesta entrega.
decisoes: D-025 em docs/DECISOES.md.
perguntas_ao_dono: Nenhuma sobre esta publicação.
nao_fazer: Preservar os vínculos e tipos da ficha. Manter vencimento separado de baixa, guias coletivas fora da ficha e estimativas fora do custo registrado.
testes: npm run verificar, npm run build, verificação da vez e Verificar 48981434354 aprovados. Testes em Chromium com dados fictícios, telas largas e estreitas e temas claro e escuro. Publicação conferida pelos arquivos da rota.
dados: Nenhum dado de produção tocado. Nenhuma migração.