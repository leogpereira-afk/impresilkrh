# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-31T13:19:35.789Z
ramo: HEAD
tarefa: Explicar total financeiro da empresa e detalhar baixas e vínculos
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-31T14:12:09.038Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: ba7d177, Deploy 52978336514, Pages e chunk Custos conferidos. Cache v43. Functions conferidas via Supabase, sync 117, admin-users 87, backup-registros 83, mubi-pagamentos 106, rh-performance 34, rh-programacao 33.
ramos: codex/rh-total-3112 integrado à main (+0/-0). gh-pages é gerado. Demais ramos com commits próprios, destino pelo dono, sem integração nesta vez. codex/cartoes-custo-realizado +1/-5, claude/lucid-clarke-pquyij +1/-622, codex/rh-adicionais-anuais +2/-74, codex/rh-automatico-abertura +1/-62, codex/rh-caixa-publicacao-20261213 +1/-57, codex/rh-importacao-competencia +1/-68, codex/rh-painel-individual +1/-71, codex/rh-revisao-pessoa +1/-65, cursor/cors-allowlist-c111 +1/-40, publicar +2/-504, rh-fluxos-auditoria-20261016 +1/-192.
feito: f40e717, 9846093 e ba7d177. Vale-transporte com hífen reconhecido na conferência da série. Total por data de pagamento no resumo, acumulado e histórico, detalhamento de conta e categoria, distinção entre gastos da empresa e fichas. Prévia por títulos. A troca de usuário cancela a leitura anterior antes da consulta de revisão.
pela_metade: Sem código em andamento. Os casos sem identificação inequívoca ficaram para decisão individual na área financeira.
decisoes: Nenhuma D nova. Preservadas D-004, D-005 e a conciliação anual já registrada.
perguntas_ao_dono: Conferir os casos indicados na relação privada de conciliação. Não publicar dados da folha neste repositório.
nao_fazer: Não somar fichas, rateios ou faturas de novo ao plano. Não gravar diretamente em produção, repetir lote ou vincular encargo coletivo a uma pessoa pelo nome.
testes: Node 20, npm ci, npm run verificar (2732 testes, 22 do protocolo, 7 conferências de ID), npm run build, diff --check e conferência da vez passaram. Conferência no site e leitura posterior no servidor.
dados: Sem migrations. Pela tela com autorização do dono foram gravadas as referências mensais de caixa por pagamento e conferidos os vínculos novos e as atualizações de data e situação de títulos pagos. A relação por título é privada. Nenhuma baixa no ERP.