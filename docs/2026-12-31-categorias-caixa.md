# Adicionais no caixa por pagamento

A conta 2.1.14 mantém o total em revisão. O caixa mensal, a composição anual e a consulta por conta abrem diárias, empreitas, limpeza, horas extras, comissão interna, bônus e incentivo de viagens. A coluna de detalhe separa as parcelas do subtotal. Cada categoria permite consultar as baixas relacionadas. A diferença entre o plano e os títulos fica explícita e não cria um pagamento.

Usar a [conciliação por pagamento](2026-12-26-conciliacao-anual.md) com as sete subcontas. No comparativo do ERP, selecionar a empresa correta e todas as contas bancárias. Em “Considerar plano de itens de notas fiscais”, escolher “Não, utilizar plano utilizado no financeiro”. A outra opção pode redistribuir despesas entre grupos, inclusive para EPIs. Sempre comparar relatórios com o mesmo período, empresa e critério.

A migração 20261231230000_rh_categorias_caixa.sql adiciona uma coluna opcional ao controle e mantém o histórico da referência anterior. A confirmação exige ADMIN_RH ativo, valida a versão anterior e rejeita uma abertura inválida ou a retirada de categorias existentes. A tela confere código e nome, meses, totais e valores em centavos. Meses antigos sem composição continuam legíveis. As baixas posteriores ao corte aparecem separadas. A rotina de leitura do ERP segue inalterada.

Testes com dados fictícios em CategoriasCaixa.test.tsx, Caixa.test.ts, relatorioCaixa.test.ts e folhaDiariaBanco.test.ts. O teste de sincronização do armazém passa a aguardar o fim da leitura antes de desmontar o ambiente.
