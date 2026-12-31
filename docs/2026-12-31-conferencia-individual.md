# Conferência individual no RH

A direção com permissão de gestão pode revisar decisões em Financeiro, Importação e conferência, Conferir vínculos por título. Ativar a conferência por comprovante e a opção do questionário. A referência é local à prévia e não deve conter documentos, dados bancários nem nomes. A tela não lê extratos. O responsável confere cada documento antes de atestar o lote.

Cada linha precisa do título, ID da pessoa, valor sem milhar, dia da baixa, código da conta, referência opaca, ação, competência, vencimento no RH e nome completo. A lista passa pelo caixa e pela consulta de títulos do ERP. A prévia começa desmarcada. Ela não inclui ausentes, CPF, salário cadastral ou qualquer lançamento fora da seleção.

Adoção de adiantamento exige um só registro sem título com pessoa, mês, vencimento, tipo e valor idênticos. A substituição de salário ou hora extra exige o título anterior, sua última baixa ou ausência de baixa e a inexistência desse título no caixa consultado. A ação de baixa de bônus conserva o vencimento. Para novas inclusões a direção pode indicar o mês de admissão no salário e classificar alimentação e produtividade, mantendo a conta de origem. A rubrica corrigida fica travada. A aplicação reaproveita a transação, o histórico e o desfazer do Financeiro.

A verificação automatizada em src/lib/revisaoDosTitulos.test.ts usa dados fictícios. Conferir com npm run verificar e npm run build. No uso real, comparar as chaves, os valores e as datas com o estado anterior depois de sincronizar. Não publicar arquivos de lote ou dados pessoais.
