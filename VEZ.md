# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-29T19:11:46.728Z
ramo: codex/cartoes-custo-realizado
tarefa: Publicar e conferir o detalhamento do plano e do caixa no celular
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-29T19:18:34.918Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: 85abe28 publicado e conferido no site público.
ramos: codex/cartoes-custo-realizado integrado na main.
feito: Detalhes por conta do total de funcionários e do Caixa publicados e conferidos.
pela_metade: nenhum
decisoes: Plano por vencimento e Caixa por pagamento, com baixas posteriores separadas do plano.
perguntas_ao_dono: nenhum
nao_fazer: Não somar títulos anteriores ao corte do plano novamente.
testes: Deploy verde. No Chrome a 390 px, os oito valores do plano e os 16 do Caixa fecharam com seus respectivos totais.
dados: nenhum