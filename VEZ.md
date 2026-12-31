# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-31T20:14:00.173Z
ramo: codex/rh-dashboards-silk-3112
tarefa: Financeiro do RH: dashboards, consulta, projeções e relatórios
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-31T20:41:57.488Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main e Deploy verde 47e29f4. Conferidos o JavaScript servido de Custos, o de Dashboards e o cache impresilk-rh-v44. Functions sem alteração, listadas no Supabase. sync 117, admin-users 87, backup-registros 83, mubi-pagamentos 106, rh-performance 34, rh-programacao 33, rh-folha-mubi 18.
ramos: codex/rh-dashboards-silk-3112 integrado +0/-0. gh-pages gerado. Os demais já integrados ficam sem ação. Ramos com commits próprios, sem integrar nesta vez, seguem docs/RAMOS.md e decisão do dono. claude/lucid-clarke-pquyij +1/-628, codex/rh-acesso-20261116 +1/-115, codex/rh-adicionais-anuais +2/-80, codex/rh-auditoria-ajustes +1/-106, codex/rh-automatico-abertura +1/-68, codex/rh-caixa-publicacao-20261213 +1/-63, codex/rh-importacao-competencia +1/-74, codex/rh-painel-individual +1/-77, codex/rh-revisao-pessoa +1/-71, cursor/cors-allowlist-c111 +1/-46, publicar +2/-510, rh-fluxos-auditoria-20261016 +1/-198.
feito: 47e29f4. Dashboards do Financeiro, filtros, conciliação, gráficos, simulações e exportação PDF e XLSX. Registro em docs/2026-12-31-dashboards.md.
pela_metade: Nenhum código pendente. Receita em Cenarios.tsx via CSV fiscal em memória, apenas Direção. Sem ponte automática entre credenciais do Painel e do RH. Interface validada com cenários fictícios, publicação conferida nos arquivos servidos.
decisoes: D-033 em docs/DECISOES.md. Preservadas D-027, D-028 e D-031.
perguntas_ao_dono: Nenhuma nova. Permanecem as pendentes em docs/DECISOES.md.
nao_fazer: Nunca somar caixa e folha. Não usar venda de O.S. como receita fiscal, nem deduzir vínculo ou origem individual de diferenças entre plano e títulos.
testes: Node 20, npm ci, npm run verificar, 2887 testes do app, 22 do protocolo e ID 7/7, sem falhas nem pulados. npm run build e conferir origin/main..HEAD passaram. Playwright com exemplos fictícios em cinco larguras, navegação, ocultação, detalhes e exportações.
dados: Nenhuma escrita em dados reais, sem migration. SELECT para comparar agregados e assinaturas. Houve atividade externa em pagamentos antes da publicação. Sem mudança na rotina diária.