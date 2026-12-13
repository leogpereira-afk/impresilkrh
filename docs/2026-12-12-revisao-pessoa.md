# Revisão do Financeiro por pessoa

12/12/2026 · Codex · complemento das revisões #11 e #12

## Leitura depois do login

O estado financeiro acompanha a sessão e a leitura geral. A leitura de cadastros e o envio de uma fila não confirmam pagamentos ou plano de contas. Quando falta uma coleção na primeira leitura, o navegador pede a lista completa mesmo que encontre um número de revisão anterior. Uma falha conserva as pendências locais e oferece nova leitura. Uma cópia já disponível recebe aviso de possível desatualização. As consultas automáticas da tela ao ERP aguardam a leitura do RH.

## Conferência dos valores

- A reserva usa somente os salários e adiantamentos de contratos CLT explícitos. Os demais pagamentos continuam na consulta. A ficha pode ser classificada no campo Tipo de contrato. A classificação atual vale para os períodos exibidos, pois não existe histórico de mudanças de vínculo nesta ficha. A tela não classifica a base em lote.
- O painel mostra o custo registrado, as reservas e a soma. O gráfico contém apenas lançamentos. A estimativa usa os fatores de FGTS, 13º e férias já mantidos em `encargos.ts`. Não estima INSS patronal, RAT/FAP nem Terceiros. O FGTS efetivamente lançado aparece separado das reservas.
- A leitura mantém uma ocorrência válida por título do ERP ou identificador local. Entre cópias válidas da mesma pessoa, prioriza o identificador original do ERP e usa o identificador do RH para desempatar. Cópias ignoradas aparecem na competência considerada. Duas fichas com baixas válidas para o mesmo título exigem revisão do vínculo. A auditoria mantém as linhas originais.
- Adicionais por ano permite filtrar título ausente, verba, vínculo ou desligamento, baixa ausente e demais motivos. Um desligamento não invalida pagamentos históricos conferidos. Uma pendência ligada a desligado fica no grupo de vínculo com o motivo detalhado. A quantidade é de títulos distintos e o subtotal soma as parcelas. A prévia opcional consulta as competências inteiras correspondentes aos vencimentos identificados. Abrir a prévia não aplica o lote.

## Validação


- Com Node 20, passaram o lint, a verificação de tipos, os 2.567 testes de 197 arquivos, os 22 testes da vez, a conferência de identificação e o build de produção.
- Chromium com servidor simulado e dados fictícios. Em navegador limpo, a falha HTTP 503 mostrou o botão de nova tentativa. A sequência foi carregamento, erro, carregamento e painel. A consulta vazia mostrou a mensagem de ausência de dados somente depois da confirmação.
- Oito abas visíveis, em duas linhas a 1280 px e quatro a 390 px. A página não teve rolagem horizontal nessas larguras.
- Testes de vínculo sem classificação, freelancer, CLT, outras modalidades, cadastro local, duplicatas, títulos em conflito, indisponibilidade da rede, tempo esgotado, filtros por motivo e subtotal em centavos.

Sem migração, publicação de função ou aplicação de correções a registros reais. A rotina do Mubisys permanece inalterada.
