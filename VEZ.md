# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-29T18:10:57.197Z
ramo: main
tarefa: Detalhar cartões de custo realizado
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-29T18:15:07.069Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Sem publicação da alteração dos cartões nesta vez.
ramos: codex/cartoes-custo-realizado (local em /private/tmp/rh-cartoes-2912), commit c288af1.
feito: Os nove cartões do modal de custos filtram os valores por pessoa e preservam o recorte ao voltar da ficha.
pela_metade: Publicação depende de autorização do dono.
decisoes: Clicar novamente no cartão selecionado volta à tabela completa.
perguntas_ao_dono: Autorizar publicação dos cartões clicáveis.
nao_fazer: Não publicar a alteração sem autorização do dono.
testes: Lint, tipos, teste do modal, protocolo da vez e conferência de ID passaram. Teste de sincronização que expirou na suíte passou isolado.
dados: nenhum