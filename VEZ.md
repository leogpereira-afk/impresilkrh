# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-29T20:38:14.482Z
ramo: codex/cartoes-custo-realizado
tarefa: Abrir lançamentos por conta no plano e no caixa
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-29T20:43:13.475Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: 85abe28 segue no ar. A abertura por conta está pronta localmente.
ramos: codex/cartoes-custo-realizado em /private/tmp/rh-cartoes-2912, commit c8f3e3c.
feito: Contas abrem lançamentos com data e valor. Caixa destaca baixas posteriores ao plano.
pela_metade: Publicação aguarda autorização.
decisoes: No plano, mostrar como referência as baixas disponíveis com vencimento no mês e código exato.
perguntas_ao_dono: Autorizar publicação das contas clicáveis.
nao_fazer: Não tratar baixas disponíveis como composição completa do plano por vencimento.
testes: Lint, tipos, 2722 testes, verificações do repositório e compilação passaram.
dados: nenhum