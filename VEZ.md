# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-31T20:42:36.044Z
ramo: codex/rh-comprovantes-3112
tarefa: Conferência de vínculos individuais por decisão da direção
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-31T20:59:16.286Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: 038458f, Deploy 53036258925, Pages conferido no JavaScript servido e na tela. Cache v44. Functions sem alteração, verificadas no Supabase, sync 117, admin-users 87, backup-registros 83, mubi-pagamentos 106, rh-performance 34, rh-programacao 33.
ramos: codex/rh-respostas-3112 integrado à main (+0/-0). gh-pages gerado. Outros ramos com commits próprios aguardam decisão do dono, sem integração nesta vez. codex/cartoes-custo-realizado +1/-14, claude/lucid-clarke-pquyij +1/-631, codex/rh-adicionais-anuais +2/-83, codex/rh-automatico-abertura +1/-71, codex/rh-caixa-publicacao-20261213 +1/-66, codex/rh-importacao-competencia +1/-77, codex/rh-painel-individual +1/-80, codex/rh-revisao-pessoa +1/-74, cursor/cors-allowlist-c111 +1/-49, publicar +2/-513, rh-fluxos-auditoria-20261016 +1/-201.
feito: 038458f. Conferência por decisão individual com revisão por título e comprovante, substituição de número, data de baixa e competência. Protege contra repetição e mantém as chaves dos registros. Registro em docs/2026-12-31-conferencia-individual.md.
pela_metade: Nenhuma alteração de código em andamento.
decisoes: D-034. Aplicação individual das decisões confirmadas pela direção na tela. D-005 preservada.
perguntas_ao_dono: Documentos e data pendentes com a direção no questionário particular, fora do lote. Nenhuma nova pergunta técnica.
nao_fazer: Não persistir referência bancária ou nome genérico, reaplicar lotes, somar fichas ao caixa ou corrigir o banco diretamente. O comprovante é conferido pelo responsável fora do aplicativo.
testes: Node 20, npm ci, npm run verificar (2897 testes, 22 do protocolo e 7 conferências de ID), npm run build, diff --check, conferência da vez, verificação do build publicado e conferência pós-sincronização.
dados: Sem migrations ou alteração de permissões. Lote autorizado de vínculos aplicado pela tela e conferido após a sincronização. Correções em registros existentes e inclusões nas fichas, sem exclusão ou escrita no ERP.