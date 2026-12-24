# Financeiro do RH | Painel de gestão

A página de custos mantém o controle de acesso do RH. O endereço interno
`/custos?aba=gestao` abre a consulta. O seletor Área financeira preserva as
telas de operação e os links antigos. A área societária continua restrita.

## O que mudou

- Visão executiva, agrupamento por área ou setor, fichas por ID, comparação
  de duas a quatro pessoas ou grupos, histórico e auditoria de fonte e cobertura.
- Filtros de competência, área, setor, pessoa, cargo, contrato, verba e situação.
  O botão de ocultar valores vale para o painel, incluindo os gráficos e fichas.
- A folha mantém a competência por vencimento. O caixa usa o pagamento.
  O acumulado de caixa termina no mês escolhido. A tabela ainda informa a
  soma de todos os meses disponíveis no ano.
- O painel recebe as mesmas baixas deduplicadas, exclusões societárias e
  critérios de reserva da equipe. O rateio mantém o divisor original antes
  dos filtros. Os custos são calculados pelas funções já usadas pela folha.
  A apresentação distingue falta de base, zero e mês parcial.
- A lotação vem do cadastro disponível. Uma lacuna aparece em grupo próprio.
  O histórico de lotação não é inferido. O quadro e os pagamentos fora dele
  permanecem distinguíveis. O filtro por verba deixa de mostrar o estimado
  e o rateio até a retirada desse filtro.

## Verificação

Conferidas a soma dos grupos, a manutenção das parcelas ao filtrar, as
identidades de homônimos, os pagamentos fora do quadro, o mês sem dados,
a base incompleta, os vínculos e a ocultação dos valores. A conferência de
interface usou dados fictícios em navegador de computador e largura de celular.
A consulta não cria lançamentos, classificações nem importações. Nenhuma
alteração de permissões, banco, serviços do servidor ou rotina de integração.
