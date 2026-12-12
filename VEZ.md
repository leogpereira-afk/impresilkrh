# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-12T02:22:37.617Z
ramo: codex/rh-folha-diaria-mubi
tarefa: Reconciliação dos pagamentos do Mubisys desde agosto de 2026
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-12T02:52:23.104Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 4ac37a2. Deploy 48921275256 aprovado. Cache conforme public/sw.js.
ramos: codex/rh-pagamentos-agosto integrado. Outros ramos fora do escopo.
feito: PRs #6, #7 e #8 integradas.
pela_metade: Nenhum ajuste de código pendente nesta entrega.
decisoes: Ver D-023 em docs/DECISOES.md.
perguntas_ao_dono: Nenhuma sobre o código.
nao_fazer: Preservar as regras de privacidade de AGENTS.md.
testes: Verificar 48921275273 aprovado no GitHub Actions.
dados: Migrações em supabase/migrations nas PRs #6 a #8. Relato de produção reservado ao usuário.