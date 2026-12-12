# Correções de lançamentos e conferência da folha

12 de dezembro de 2026 · Financeiro do RH · Importação e conferência

## Uso

A auditoria abre no ano da competência selecionada. O botão de um grupo mostra só as alterações daquele grupo. A prévia começa sem seleção, mostra a origem, o tipo anterior e o proposto e permite abrir a lista por pessoa. Trocar o ano limpa a marcação. A decisão baseada na descrição indica quando o tipo ficará fixado para as próximas importações. Um registro manual, uma baixa sem confirmação ou um tipo previamente fixado fica protegido da reclassificação em lote.

O botão final informa o ano e o número de lançamentos distintos. A confirmação local coloca as alterações na fila da nuvem. Acompanhe o envio em Nuvem e confira os conflitos ali. Se houver falha anterior, preserve os dados do navegador e confira a fila antes de tomar outra decisão.

## Gravação

- O agrupamento no histórico não impedia uma gravação da coleção por linha. Agora cada lote de classificação monta os campos de tipo e competência por identificador e serializa a folha uma vez. O envio preserva a revisão individual.
- A transação local confirma os lançamentos, o histórico e a fila juntos. A prévia de importação também aguarda o armazenamento local antes de anunciar sucesso. Se faltar o banco transacional, a correção em lote é recusada. O aviso de recusa da camada de armazenamento não é repetido pelo store ou pela fila.
- A confirmação no aparelho não garante a aceitação na nuvem. Uma alteração em outra aba, um conflito, uma troca de contexto ou uma mudança nas linhas pode exigir outra prévia. O motivo preciso de uma falha antiga não pode ser estabelecido por uma imagem da tela.

## Consulta

A tela distingue registros do RH, pagamentos à equipe, pessoas sem baixa, títulos a conferir e títulos abertos. O cartão mensal usa a consulta diária da competência e informa o horário de Brasília. O total do conjunto de competências aparece separado. A origem do plano vem das contas efetivas. A aba permite consultar também meses que só têm retorno da rotina diária.

Uma consulta manual repete uma vez a página interrompida por erro transitório. Uma resposta inválida ou incompleta não comprova ausência de pagamentos. A prévia anual aproveita só meses lidos por inteiro e oferece nova tentativa para os demais. Os dados de planilhas antigas conservam a leitura anterior. Títulos novos sem comprovação de baixa ficam separados.

## Verificação

- `npm run verificar`, `npm run build` e `node scripts/vez.cjs conferir origin/main..HEAD` com Node 20.
- Testes de cota do diário, aborto da transação, fila preexistente, mudanças concorrentes e seleção por ano. Testes de leitura parcial, repetição de página, título repetido, ausência de confirmação e mês incorreto.
- Chromium isolado com fixtures sintéticas. Conferência da seleção por ano, da lista em tela estreita, da fila após reabrir o navegador e da troca para uma competência sem folha local.
- Nenhuma migração ou mudança na função diária. Nenhuma aplicação do lote em produção.
