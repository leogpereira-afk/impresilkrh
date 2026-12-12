# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: codex
desde: 2026-12-12T10:34:03.195Z
ramo: codex/rh-adicionais-anuais
tarefa: Atualização anual dos adicionais e conferência automática da folha
sessao: codex:07ccb33c (rh-impresilk-20261211)
versao_reservada: rh-v30
arquivos_em_uso: src/pages/Custos.tsx src/lib/folhaDiariaCobertura.ts src/components/custos/AdicionaisAno.tsx src/lib/adicionaisAno.ts supabase/functions/rh-folha-mubi supabase/functions/_shared/folhaTipos.ts supabase/migrations docs/DECISOES.md public/sw.js
passou_por: codex
passou_em: 2026-12-12T03:31:25.982Z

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