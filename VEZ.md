# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-12T17:55:17.208Z
ramo: codex/rh-importacao-competencia
tarefa: Correção da importação e conferência por competência do Financeiro
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-12T18:32:00.096Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 89ef2a3, Deploy 49009986143 aprovado, cache impresilk-rh-v32. Conferidos o HTML da rota de importação, sw.js, índice, Custos-DitU_K77.js e CSS do Financeiro servidos pelo Pages. Sem mudança de funções. Última conferência no Supabase em 0b52ff9, sync 104, admin-users 74, backup-registros 70, mubi-pagamentos 92, rh-performance 21, rh-programacao 20, rh-folha-mubi 5.
ramos: Atrás/à frente de 89ef2a3. claude/lucid-clarke-pquyij 555/1, codex/rh-adicionais-anuais 7/2, codex/rh-importacao-competencia 1/1, codex/rh-painel-individual 4/1, publicar 437/2, rh-fluxos-auditoria-20261016 125/1. Os ramos codex das PRs #10, #11 e #12 já entraram por squash. Outros ramos com commits à frente aguardam decisão do dono. Demais ramos conforme docs/RAMOS.md. A gh-pages fica com o Deploy.
feito: Gravação local em lote, prévia por ano e grupo, pendências por competência e tratamento das consultas incompletas na PR #12. fe810d2 integrado em 89ef2a3. Registro em docs/2026-12-12-gravacao-folha.md.
pela_metade: Sem mudanças de código pendentes nesta entrega. A análise e a confirmação das propostas de correção cabem ao RH no aplicativo.
decisoes: D-026 em docs/DECISOES.md. Mantidas D-005 e D-024.
perguntas_ao_dono: Nenhuma sobre esta publicação.
nao_fazer: Não aplicar lotes ou descartar dados do aparelho. Manter a revisão por item, o vínculo das baixas, as escolhas manuais e as permissões do RH.
testes: Node 20, npm run verificar, npm run build, conferência da vez, Verificar da PR 49009536807 e da main 49009986171 aprovados. Chromium isolado com dados sintéticos, cota do diário esgotada, reabertura, seleção por ano e falhas simuladas do ERP. Arquivos públicos comparados com a gh-pages.
dados: Somente leitura em produção. Sem aplicação de lote, migração ou mudança na rotina diária.