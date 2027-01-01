# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: codex
desde: 2027-01-01T22:38:34.150Z
ramo: codex/rh-vinculos-freelancers-49
tarefa: Publicar o Financeiro v49 e conferir releitura anual
sessao: codex:7c0246a7 (rh-vinculo-freelas-0101)
versao_reservada: rh-v49
arquivos_em_uso: src/pages/Custos.tsx src/components/custos src/lib/adicionaisAno.ts src/lib/caixaEmpresa.ts src/lib/vinculosFreelancer.ts supabase/migrations/20270101220000_rh_vinculos_freelancer.sql public/sw.js
passou_por: codex
passou_em: 2027-01-01T22:23:36.337Z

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