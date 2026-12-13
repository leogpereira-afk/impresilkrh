# Caixa de pessoal por empresa

A Visão geral e o Painel distinguem duas perguntas. Quanto saiu do caixa da empresa no mês civil e quanto aparece nas fichas por competência. A primeira leitura inclui despesas coletivas. A segunda exige vínculo seguro. Os exemplos dos testes são fictícios.

## Dados e limites

- A consulta diária de caixa usa a janela de pagamento e a situação paga do Contas a Pagar. A empresa precisa estar identificada na resposta do ERP. A comparação usa o nome completo da empresa cadastrada no RH com normalização de pontuação, sufixo jurídico e abreviação de comunicação visual. O servidor admite também o identificador exato em `RH_MUBI_EMPRESA_ID` se conferido na origem. Não adivinhar código. A empresa do fornecedor não é evidência.
- No grupo 2.1, cada baixa entra uma vez. A abertura por conta inclui salários, adiantamentos, férias, 13º, rescisões, adicionais, saúde, segurança, encargos e as demais despesas. As contas externas selecionadas de serviços e comissões aparecem separadas. As restrições societárias continuam aplicadas. A natureza da conta acompanha o nome atual.
- A nova entrega de caixa tem a mesma reserva de uso único do trabalhador. Só fecha o mês ao receber todas as páginas. Uma cópia idêntica de título e dia conta uma vez. Baixas incompatíveis bloqueiam a substituição. O total de parcelas identificadas usa valor, data e título, sem estender o vínculo a outro pagamento. A soma do caixa não chama a gravação da folha.
- O relatório mensal por empresa pode servir de referência de controle. A tabela privada guarda somente mês, corte, quatro somas em centavos e marca de escopo. Nenhum dado de produção é parte da migração ou do repositório. A tela prefere o extrato da empresa se faltar identificação no ERP ou houver divergência até a mesma data. Nunca soma a referência à consulta. A referência é histórica, sem atualização do corte por inferência.
- A consulta anual exige perfil ADMIN_RH ativo e escopo compatível com a empresa e o mapa societário. A consulta de títulos por competência e a prévia interativa também usam o filtro de empresa. Valores sem confirmação ficam de fora das fichas. Mantidas as proteções das decisões D-005 e D-022 a D-028.

## Validação e ativação

1. Testar `npm run verificar`, `npm run build`, Deno nas duas funções, PGlite com fila, dados fictícios e perfis distintos, e a navegação sem gravação em celular e computador.
2. Somente após autorização desta versão e com a fila ociosa, aplicar a migração de estrutura e publicar o trabalhador `rh-folha-mubi` e a consulta `mubi-pagamentos` com as dependências compartilhadas. Conferir os corpos publicados e a autenticação pré-existente. Gravar um controle real apenas com autorização específica e sem valores em arquivos públicos.
3. Executar primeiro a releitura de caixa com `rh_folha.reler_ano(2026,true)`. Conferir o escopo da API e os cortes mensais com o relatório do Mubi. Bloquear a etapa de fichas se não houver prova da empresa. A segunda etapa, com `false`, exige caixa identificado e usa a fila normal de conciliação. Não corrige manualmente cadastros, duplicidades ou lançamentos travados.
4. Publicar a tela por último, conferir os arquivos servidos e a leitura real. O cron das 5h de Brasília continua independente do navegador. Se a origem perder a empresa, preservar a leitura válida e investigar o contrato do ERP antes de reprocessar.

## D-029 · 13/12/2026 · Publicação do caixa por empresa

Aprovada no chat do RH a publicação com remoção dos exemplos pessoais nos comentários dos arquivos afetados. Reprocessamento do exercício em duas etapas, com as salvaguardas descritas acima. A decisão não altera o histórico do repositório. Registro de Codex.

## Limite do repositório público

Esta revisão mantém os dois pontos de entrada das funções no servidor. Os arquivos de entrada que já existiam neste repositório não recebem a atualização. Em uma nova publicação dessas funções, partir da versão ativa conferida no Supabase. Usar as entradas antigas com o novo contrato de caixa pode interromper a atualização.
