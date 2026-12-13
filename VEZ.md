# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: codex
desde: 2026-12-13T09:25:51.013Z
ramo: codex/rh-caixa-empresa-20261213
tarefa: Caixa de pessoal da empresa por baixa e conciliação com a folha sem duplicar títulos
sessao: codex:30cc2acf (rh-caixa-20261213)
versao_reservada: -
arquivos_em_uso: supabase/functions/rh-folha-mubi supabase/functions/mubi-pagamentos supabase/functions/_shared supabase/migrations src/lib src/pages/Custos.tsx src/pages/Painel.tsx
passou_por: codex
passou_em: 2026-12-13T02:11:31.290Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: -
ramos: -
feito: -
pela_metade: -
decisoes: -
perguntas_ao_dono: -
nao_fazer: -
testes: -
dados: -