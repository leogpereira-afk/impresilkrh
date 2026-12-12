# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-12T01:27:31.550Z
ramo: codex/rh-atualizacao-folha-20261211
tarefa: Publicar PR 4 aprovado: atualização da folha por competência
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-12T01:34:47.148Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: RH no GitHub Pages em https://impresilk.com.br/rh. Código 8308af2; Deploy 48913284604. Index e bundle do Financeiro conferidos byte a byte no endereço oficial.
ramos: PR #4 integrado na main. Ramo codex/rh-atualizacao-folha-20261211 é o histórico dessa entrega.
feito: Busca mensal paginada, consulta inicial da competência exibida, indicação de pagamentos baixados e pendentes, atalho de Por pessoa à conferência do mês.
pela_metade: Prévia autenticada de setembro a novembro, aplicação confirmada dos lançamentos pela tela e rotina semanal pendentes.
decisoes: Dono aprovou a publicação do PR #4 no chat. A folha segue contando baixas confirmadas e exige conferência para aplicar.
perguntas_ao_dono: Nenhuma para a publicação do PR #4.
nao_fazer: Sem escrita direta de folha em produção. As importações de dados são aplicadas pela interface e confirmadas pelo dono.
testes: Node 20: lint, tipos, 2.501 testes, protocolo e build. Verificar 48913284557, Deploy 48913284604 e arquivos públicos conferidos.
dados: Nenhum lançamento de folha gravado ou excluído. Sem migrations, alterações de funções ou troca de cache.