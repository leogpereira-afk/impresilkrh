# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-29T18:42:59.877Z
ramo: codex/cartoes-custo-realizado
tarefa: Discriminar totais do plano salvo e do caixa
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-29T18:46:13.267Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: 7856073 segue no ar; nova discriminação pronta localmente.
ramos: codex/cartoes-custo-realizado em /private/tmp/rh-cartoes-2912, commit 0c6a1fe.
feito: Rodapé do Plano salvo abre contas e valores; Caixa abre valores por conta com plano e baixas posteriores.
pela_metade: Publicação da nova discriminação aguarda autorização.
decisoes: Manter a base por vencimento no Plano salvo e a base por pagamento no Caixa.
perguntas_ao_dono: Autorizar a publicação do detalhamento novo.
nao_fazer: Não somar novamente títulos anteriores ao corte do plano.
testes: Lint, tipos, 2722 testes e verificações de protocolo e ID passaram.
dados: nenhum