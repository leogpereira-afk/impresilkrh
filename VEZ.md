# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: codex
desde: 2026-12-28T17:38:52.911Z
ramo: codex/navegacao-painel-rh-v43
tarefa: Integrar e publicar a navegacao aprovada em celular e computador sem mudar conteudo
sessao: codex:c12fb2ce (rh)
versao_reservada: rh-v43
arquivos_em_uso: docs/2026-12-28-navegacao-aplicativo.md docs/DECISOES.md docs/planos/2026-12-28-navegacao-aplicativo.md public/sw.js src/components/layout/app-shell.test.tsx src/components/layout/app-shell.tsx src/pages/Colaboradores.tsx src/visual-rh.css 
passou_por: codex
passou_em: 2026-12-28T17:16:04.002Z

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