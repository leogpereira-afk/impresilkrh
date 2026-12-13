# Auditoria de sincronização da folha

Em 12/12/2026, horário de Brasília, a revisão da D-028 acompanhou a leitura do Mubisys até as telas do RH. As consultas de produção usaram somente agregados em leitura. Os exemplos e testes do repositório são fictícios.

## O que pode parecer uma queda da folha

- O agendamento do servidor e o processamento de todas as competências podem terminar com sucesso mesmo quando há títulos sem identificação suficiente. Um código novo, ambíguo ou com evidência insuficiente não comprova quem recebeu. Os registros de um mês anterior não autorizam atribuição por nome.
- O cadastro do quadro e o conjunto de pessoas que receberam no período podem ser diferentes. Admissões, saídas, acertos e verbas extraordinárias alteram os totais. A análise separou os recebedores comuns aos dois meses, as entradas e as saídas.
- A competência usa o vencimento entre o dia 16 e o dia 15 seguinte. Adicionais do ano usa a data da baixa no mês civil. As duas séries não são somáveis. Honorários genéricos do histórico podem corresponder a uma verba específica já paga.
- A página inicial aceitava títulos sem a mesma validação da ficha. O mês selecionado a partir da cópia local podia ficar preso à competência anterior mesmo após o recebimento de uma nova. Uma resposta indisponível da consulta diária podia se confundir com uma lista vazia.

## Como a aplicação trata os casos

A rotina no servidor segue independente de navegador. O RH aberto recebe a folha da nuvem e consulta a situação do processamento. A consulta administrativa tem limite de tempo, repete após falha e ao voltar a conexão e separa as leituras por perfil, sessão e ano. Uma falha mantém a última leitura identificada como anterior. O seletor segue a competência mais recente enquanto a pessoa não escolher outra.

O Painel e o Financeiro adotam a mesma validação de baixa e a mesma regra de cópias. O pagamento da equipe exclui sócios e encargos da empresa. Cada competência precisa de uma leitura atual, janela encerrada, quadro coberto e ausência de pendências. A janela diária muda às 5h de Brasília. O teste de cobertura percorre o calendário mesmo quando um mês inteiro não trouxe títulos. Desvios, médias comparativas e extremos ficam protegidos quando as bases são parciais.

A consulta detalha honorários genéricos pelo número do título, uma única baixa, conta, valor em centavos, vencimento, competência e data de pagamento, se não houver conflito informado. Não transforma essa correspondência em prova de identidade. Preserva registros manuais e tipos travados. As fichas e o caixa permanecem inalterados. A área de importação continua disponível por escolha explícita.

## Validação e limites

- Executar `npm run verificar`, `npm run build` e `node scripts/vez.cjs conferir origin/main..HEAD`.
- Simular com dados fictícios o primeiro acesso, ausência de rede, resposta tardia, retorno sem clique e mudança de perfil. Comparar os mesmos totais no Painel e no Financeiro com a mesma competência. Validar telas de 1280 e 390 px, os filtros anuais e a preservação de títulos divergentes.
- A cobertura mostra quantas pessoas do quadro têm ao menos uma baixa identificada. Não certifica quitação integral. Uma futura mudança no ERP ou falta de identidade comprovada pode afetar a cobertura. Enquanto houver incerteza, a tela preserva os totais parciais, sem inventar pagamentos.
- Não houve migração, publicação de funções, alteração do agendamento ou aplicação de correções de folha nesta entrega.
