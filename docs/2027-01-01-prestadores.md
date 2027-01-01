# Financeiro do RH · competência e prestadores

## Consulta individual

Na tela da pessoa, abra **Comparar pagamento e competência**. A coluna de pagamento mostra o mês civil da baixa. A competência usa o vencimento entre o dia 16 e o dia 15 seguinte. A última coluna discrimina o que foi pago por outra competência e o que saiu em outro mês. A visão indica recortes parciais. Ela não comprova transferências individuais cobertas apenas por comprovantes coletivos.

## Atribuir uma saída já existente

1. Em **Adicionais do ano**, escolha o ano e solicite **Sincronizar com o Mubi**. A leitura de caixa usa a fila atual e preserva o relatório de referência. Aguarde a conclusão e confira o corte. A confirmação do pedido de consulta ainda não é a confirmação do resultado.
2. Filtre pelo título exato. A administração do RH pode vincular uma diária ou empreita com favorecido comprovado, conferindo ficha, ID, data, valor e referência única do movimento no extrato. Para uma prestação anterior ou posterior à vigência, confirme o histórico. A vigência e os acessos permanecem iguais.
3. Na releitura, confira a ficha e o valor na mesma linha. Caixa, quantidade de baixas e folha devem permanecer com os totais originais. Se houver mais de um candidato para a mesma saída ou dúvida sobre a identidade, mantenha a pendência.

A migração `20270101220000_rh_vinculos_freelancer.sql` cria uma referência privada com autoria, guarda apenas a impressão digital do comprovante e exige o perfil ativo de administração do RH. A proteção consulta o título em ambos os sentidos, inclusive na próxima gravação da folha. A identificação pelo título não confirma por si só o favorecido. A conferência do extrato é humana. Não há importação automática de extratos.

## Validação

Em banco local com dados fictícios, conferir restrição de perfil, validade da ficha, vigência, recusa de divergências, repetição do pedido e ordem inversa de gravação. Na tela, testar a confirmação explícita, clique duplo, seleção do exercício, consulta por título e comparação entre meses. Antes da publicação conferir o estado da migração e a definição de `rh_adicionais_ano`. Aplicar a migração antes da tela. A versão dispensa mudança nas Edge Functions.

Ações sobre dados reais ficam separadas da atualização do sistema. Seguir D-005 e D-040.
