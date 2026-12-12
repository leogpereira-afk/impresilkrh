# Painel individual de remuneração e custos

12/12/2026 · D-025 · Financeiro do RH › Por pessoa · `/custos?aba=custos`

## Consulta

A tela usa as fichas e os pagamentos que o Financeiro já carregou. A seleção é pela chave da ficha. A busca por nome ou ID serve para navegar. Quem saiu e tem histórico aparece ao marcar a opção de inclusão. A direção continua com os pagamentos societários separados.

- Por padrão abre o ano civil, por data efetiva de baixa. A visão mensal detalha os dias. Trimestre, semestre e ano usam períodos civis. A opção personalizada usa meses inicial e final inclusivos.
- Na visão de caixa, uma baixa exige data válida até hoje, em horário de Brasília. O vencimento nunca supre a data em falta. O filtro de competência usa o mês gravado na folha e o dia de vencimento entre os dias 16 e 15. Datas fora da janela ficam em um grupo à parte. Registros locais pagos sem data de baixa podem ser vistos por competência.
- O gráfico, os filtros e os detalhes vêm da mesma lista em centavos. As barras e os botões abrem os lançamentos. A ação de conferência vai ao demonstrativo mensal existente. O valor cadastrado de salário é apenas uma referência.
- O recebido soma salário e adiantamento, adicionais, benefícios e outras verbas da pessoa. O custo registrado inclui também os lançamentos individuais de FGTS e INSS e outras despesas da empresa. Guias coletivas ficam fora. A falta de encargos individuais pede conferência. A estimativa do RH de FGTS, férias e 13º aparece separada para evitar dupla contagem.
- Títulos ativos repetidos ficam fora do painel mesmo se aparecerem em fichas diferentes. Títulos cancelados ou estornados são ignorados. Há aviso para registros retidos e períodos incompletos. A comparação exige períodos passados com recebimento, sem lacunas ou pendências conhecidas. A visão geral de adicionais por baixa pode trazer títulos sem vínculo individual. O painel respeita o tipo já registrado na ficha.
- A alteração é de interface. Permanecem a rota restrita ao administrador de RH, a importação, a sincronização diária e o fluxo de conferência mensal. Nenhum cadastro, lançamento ou configuração foi alterado.

## Verificação

Testes com fichas fictícias em `src/lib/painelIndividual.test.ts` e `src/components/custos/PainelIndividual.test.tsx`. Conferidos os totais por filtro, a troca de ficha, o detalhe por barra, a virada de ano, a janela de competência, a ausência de registros, a data da baixa, a separação de custos e reservas e as pendências.

A simulação local em Chromium sem acesso externo verificou a busca, a navegação entre períodos, os filtros e o detalhe em tema claro e escuro. O ano inteiro cabe na largura do celular. Testar com Node 20, `npm ci`, `npm run verificar` e `npm run build`. Na publicação conferir o arquivo da rota Custos no site e o cache `impresilk-rh-v31`.
