# D-031 · 26/12/2026 · Conciliação do caixa por pagamento

O dono pediu a publicação e a conferência dos doze meses com o plano de contas do Mubisys. O escopo é a empresa selecionada, o grupo de pessoal 2.1, todas as contas bancárias e a data de pagamento. Os lançamentos agrupados em faturas podem aparecer no plano sem título individual na API. A soma das baixas, isoladamente, pode omitir essas despesas. Uma diferença também pode vir de reclassificação ou de uma revisão posterior do ERP.

## Fluxo do administrador

Em Financeiro do RH, Caixa e folha, abrir Atualizar relatório do Mubisys. No ERP, escolher Plano de Contas, Comparativa, Data Pagamento, somente a empresa do RH, todas as contas bancárias e o plano financeiro. Usar janeiro até o último mês do período, com a coluna de total acumulado. Colar o comparativo com cabeçalho. Conferir a data do último dia, as linhas mensais e o acumulado antes de confirmar.

O navegador lê somente o grupo 2.1 e os subtotais imediatamente abaixo dele. Os filhos não entram de novo. Conferir os códigos de salários, adiantamentos e adicionais antes de importar se o plano for renumerado. O servidor valida perfil ativo ADMIN_RH, marca de escopo, mês, valores, soma, versão anterior e data. A transação preserva a referência anterior em histórico privado. Não salvar nomes de pessoas, valores ou relatórios no repositório.

## Regras do caixa

- Para o período confirmado, usar o plano uma única vez. A regra complementa D-030. As referências anteriores sem composição mantêm a seleção original de fonte.
- Com consulta diária válida e mais recente, acrescentar apenas as baixas estritamente posteriores ao corte. Indicar a parcela posterior separadamente e atualizar o comparativo para incluir outros agrupamentos ou alterações retroativas. A API de títulos não entrega o plano comparativo consolidado.
- Exibir plano menos títulos no mesmo recorte até o centavo por mês e por conta. Manter visíveis baixas sem ficha, vínculos a conferir e externos. Não gerar títulos, vincular por nome, ratear saldos ou somar folha por competência e caixa.
- A rotina de leitura das 5h de Brasília permanece. A aplicação de referências continua pela tela, com prévia e confirmação do dono. Nesta entrega houve autorização específica e pontual para o agente confirmar pela tela apenas as referências do exercício solicitado. Não vale como autorização para outras escritas.

Registro de Codex. Testes com dados fictícios em relatorioCaixa.test.ts e folhaDiariaBanco.test.ts. Alteração de estrutura em 20261226131500_rh_relatorio_caixa.sql.
