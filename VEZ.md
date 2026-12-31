# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-31T19:57:39.194Z
ramo: codex/rh-total-3112
tarefa: Conferência individual de pagamentos por comprovante no RH
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-31T20:12:54.605Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: 1392774, Deploy 53030032982, Pages conferido no JavaScript servido e na tela. Cache v43. Functions sem alteração, verificadas no Supabase, sync 117, admin-users 87, backup-registros 83, mubi-pagamentos 106, rh-performance 34, rh-programacao 33.
ramos: codex/rh-comprovantes-3112 integrado à main (+0/-0). gh-pages gerado. Outros ramos com commits próprios aguardam decisão do dono, sem integração nesta vez. codex/cartoes-custo-realizado +1/-8, claude/lucid-clarke-pquyij +1/-625, codex/rh-adicionais-anuais +2/-77, codex/rh-automatico-abertura +1/-65, codex/rh-caixa-publicacao-20261213 +1/-60, codex/rh-importacao-competencia +1/-71, codex/rh-painel-individual +1/-74, codex/rh-revisao-pessoa +1/-68, cursor/cors-allowlist-c111 +1/-43, publicar +2/-507, rh-fluxos-auditoria-20261016 +1/-195.
feito: 1392774. Conferência opcional por comprovante individual no Financeiro, restrita à direção com permissão de gestão. Compara ficha, titular, período, conta, rubrica e baixa e recusa referências repetidas na mesma lista. Testes em src/lib/vinculosCaixa.test.ts.
pela_metade: Sem código em andamento. A revisão das respostas do questionário privado ficou separada desta autorização.
decisoes: Sem regra permanente nova. D-005 preservada, com autorização expressa do dono para confirmar pela tela apenas a seleção conferida.
perguntas_ao_dono: Documentação complementar indicada na revisão privada. Nenhuma questão de código.
nao_fazer: Não persistir referência bancária ou nome genérico, reaplicar lotes, somar fichas ao caixa ou corrigir o banco diretamente. O comprovante é conferido pelo responsável fora do aplicativo.
testes: Node 20, npm ci, npm run verificar (2735 testes, 22 do protocolo e 7 conferências de ID), npm run build, diff --check, conferência da vez, verificação do build publicado e conferência pós-sincronização.
dados: Sem migrations ou alteração de permissões. Novos vínculos autorizados pelo dono aplicados pela tela e conferidos após a sincronização. Lançamentos anteriores preservados. Nenhuma baixa no ERP.