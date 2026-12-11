# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-11T22:57:36.032Z
ramo: codex/rh-atualizacao-folha-20261211
tarefa: Corrigir consulta e visibilidade da atualização da folha do Mubisys
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-11T23:04:22.723Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Código de produção 1fe15a0, republicado pelo último commit de controle, em https://impresilk.com.br/rh. Sem mudança no cache ou nas funções nesta tarefa.
ramos: codex/rh-atualizacao-folha-20261211, PR #4 em revisão, commit 1ea967f. PR #3 já integrado.
feito: Na revisão, busca mensal paginada pelo fluxo do histórico, consulta da competência exibida ao abrir, indicação de pagos e pendentes e atalho de Por pessoa para a conferência do mês.
pela_metade: Publicação do PR #4, validação da prévia no ambiente autenticado e aplicação confirmada dos lançamentos pela tela. A rotina semanal não faz parte deste PR.
decisoes: A régua de pagamentos com baixa e a confirmação pela tela seguem preservadas. As consultas não gravam folha.
perguntas_ao_dono: Pode publicar a correção do PR #4 em produção?
nao_fazer: Nenhuma escrita direta de folha em produção. Não publicar código deste PR até a aprovação específica do dono.
testes: Node 20: 2.501 testes, lint, tipos, protocolo e build. Regressão coberta na quinta página e com título pendente.
dados: Consulta somente em leitura. Nenhum lançamento gravado ou excluído. Aba compartilhada sem sessão autenticada para validar a prévia.