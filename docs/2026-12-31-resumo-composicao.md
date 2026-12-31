# Financeiro do RH · resumo e composição

O resumo mensal e as abas ficam no topo da área de leitura do Financeiro. A altura medida reserva espaço para atalhos e foco. A impressão mantém o resumo no fluxo normal.

O painel abre por pagamento quando há baixa datada no mês inicial. A opção por competência considera vencimentos do dia 16 ao dia 15 seguinte. As duas visões usam os filtros da equipe. Cada categoria abre os lançamentos de origem. O caixa por conta é independente da folha individual.

Em 2.1.14, o valor da conta aparece uma vez. A coluna de detalhe discrimina as baixas até o corte. Quando o Mubi não especifica a verba, o tipo da ficha só aparece com a marca RH para uma baixa conferida, única, com as mesmas datas e centavos. Uma diferença ou subconta sem tipo continua sinalizada. Não há gravação financeira.

## Validação local

- Node 20, npm ci, npm run verificar e npm run build. Passaram 2.904 testes de aplicativo, 22 de protocolo e sete verificações de ID.
- Em navegador com dados fictícios, conferidos seis tamanhos de tela, rolagem, teclado, abertura de atalhos, alternância da data usada, títulos e proteção do resumo na impressão.
- PDF e Excel gerados com dados fictícios. Conferidos texto e valores da conta e das subcontas em colunas distintas.
- Consulta dos dados agregados do RH em modo de leitura. Nenhum dado real nos testes ou neste documento.
