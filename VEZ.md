# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-12T03:07:16.279Z
ramo: codex/rh-conferencia-cobertura
tarefa: Conferir cobertura da folha por competência e vínculos do ERP
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-12T03:31:25.982Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main f2b27ba. Deploy 48925076165 aprovado. Cache conforme public/sw.js.
ramos: codex/rh-conferencia-cobertura integrado, sem alteração nos demais ramos.
feito: PR #9 integrada. Ver o código e os testes nessa PR.
pela_metade: Nenhuma alteração de código pendente nesta entrega.
decisoes: D-022 e D-023 em docs/DECISOES.md.
perguntas_ao_dono: Nenhuma sobre o código.
nao_fazer: Preservar as regras de privacidade de AGENTS.md.
testes: Verificar 48925076111 aprovado no GitHub Actions.
dados: Migrações da PR #9 em supabase/migrations. Resultados de produção reservados ao usuário.