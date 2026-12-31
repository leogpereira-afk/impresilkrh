# Dashboards do Financeiro do RH

Acesso em Financeiro do RH, opção Dashboards, ou pela rota /custos?aba=dashboards. A área anterior continua disponível. A carga dos gráficos é feita sob demanda.

## Conferência

- Consultas administrativas respeitam a sessão validada pelo RH. Os dados de colaboradores, lançamentos e rateios vêm das fontes já utilizadas em Custos. O caixa consulta a leitura anual preparada pela rotina do Mubi. Nenhuma gravação no banco é iniciada por este painel.
- Caixa e folha têm datas e abrangências distintas. Plano e títulos se comparam no mesmo corte. Somente baixas posteriores elegíveis complementam o controle. Uma divergência não gera pagamento. Abrir o cartão mostra a composição por conta e o acesso às baixas.
- O filtro por pessoa mantém o divisor do rateio do quadro completo. Filtros por lançamento retiram o rateio e as estimativas. Reservas usam CLT explícito. A área, o vínculo e a hierarquia seguem a ficha disponível. Meses parciais não servem de referência para variação.
- A Direção pode carregar os CSVs do painel Fiscal para a comparação de faturamento. Receitas e hipóteses ficam na memória da tela. Não há nova autorização entre sistemas. As visões salvas são preferências do navegador. Exportações PDF e XLSX usam a seleção da tabela.
- A projeção separa hipóteses, eventos com valor confirmado e agenda sem valor. Pode faltar base completa. Despesas coletivas e vínculos ambíguos continuam identificados fora das fichas individuais.

## Reproduzir a validação

Usar Node 20, npm ci, npm run verificar e npm run build. Os testes de analisesSilk, cenariosSilk, exploradorSilk, saidaSilk e Dashboards usam dados fictícios. Cobrem filtros e totais, controle de corte, cópias, incerteza de vínculo, importação fiscal, cenários, acesso, ocultação e relatórios.

Na revisão visual local, usar exemplos fictícios. Conferir as onze visões nas larguras de 340, 390, 768, 1280 e 1440 pixels, alternar tema, abrir o acumulado, seguir do cartão de caixa à conta e à baixa, selecionar uma pessoa, limpar filtros, baixar PDF e XLSX e ocultar valores. No servidor, conferir os arquivos servidos e comparar as assinaturas das coleções antes e depois, sem registrar no repositório nenhum valor, nome ou identificador da operação.

Sem alteração de funções, migrations, permissões, agendamentos ou contratos de API. Para reversão da interface, reverter a mudança em uma nova publicação autorizada e avançar a versão do cache.
