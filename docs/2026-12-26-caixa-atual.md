# D-030 · 26/12/2026 · Baixas atualizadas no Financeiro do RH

O dono autorizou no chat do RH destacar o caixa atualizado, manter o relatório para comparação e mostrar as baixas sem ficha. Autorização para esta correção e publicação, registrada por Codex.

Quando a consulta concluída da rodada esperada cobre um período maior que o relatório da empresa, o cartão usa as baixas válidas do Mubisys até a data da consulta. A divergência é calculada apenas até a data comum. Se os cortes forem iguais e divergirem, continua valendo o relatório no cartão de Caixa e folha, com o detalhe das baixas disponível para conferência. Mantidas as verificações de empresa, duplicidade e data.

O caixa inclui o grupo de pessoal. Serviços externos aparecem em separado. Um pagamento sem ficha pode ser uma despesa coletiva. Um vínculo conflitante continua marcado para conferência. A tela não grava lançamentos, não altera vínculos e não soma o caixa à folha por competência.

Implementação em `src/lib/caixaEmpresa.ts`, `CaixaEmpresa.tsx` e `GestaoCustos.tsx`, com testes de corte, consulta incompleta, sigilo, filtros e conferência por título e dia.
