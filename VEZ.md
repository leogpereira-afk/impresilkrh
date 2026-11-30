# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-11-29T20:26:42.545Z
ramo: codex/rh-auditoria-ajustes
tarefa: Corrigir documentos, restauracao e prazo de treinamento conforme auditoria
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-11-30T00:58:55.325Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 6cba9c7, deploy 46307906713 verde. Cache rh-v28. Functions sem mudanca nesta vez, versoes conforme passagem anterior.
ramos: codex/rh-auditoria-ajustes local no clone permanente de Projetos, 1 commit sobre a reserva, 793b9d5. Aguardando decisao de publicacao.
feito: Repositorio institucional com cache por versao, validacao e gravacao de anexos, avisos de recusa e conflito. Previa de restauracao unificada e prazo local de treinamento.
pela_metade: Publicacao de 793b9d5 e confirmacao no computador afetado pendentes.
decisoes: Nenhuma nova.
perguntas_ao_dono: Autorizar ou adiar a publicacao desta correcao da tela.
nao_fazer: Preservar as pendencias locais. Retentativas automaticas nao devem sobrescrever conteudo diferente na nuvem.
testes: npm run verificar passou: 2495 testes, 22 de protocolo e sete conferencias de ID. Build e protocolo do commit passaram. Chrome com dois perfis ficticios validou substituicao, falta de espaco, formato, restauracao e data.
dados: Nenhuma migration e nenhum dado real tocado.