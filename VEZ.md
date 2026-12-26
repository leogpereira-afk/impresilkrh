# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-26T13:14:55.104Z
ramo: codex/rh-conciliacao-12m-2612
tarefa: Conciliar plano de pessoal por pagamento, relatório anual e diferenças por mês
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-26T13:35:09.111Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main af0595e, cache impresilk-rh-v42. Deploy 51954155994, Verificar 51954155938 e Pages 51954694806 concluídos com sucesso. Conferidos sw.js, Custos, ResumoAutomatico e telas autenticadas. Sem alteração de Edge Functions nesta entrega. Últimas versões da passagem anterior, sync 109, admin-users 79, backup-registros 75, mubi-pagamentos 98, rh-folha-mubi 10, rh-performance 26 e rh-programacao 25.
ramos: Atraso/avanço ante af0595e. Local codex/rh-conciliacao-conferencia-2612 0/0 integrado, gh-pages automático. Destinos conforme docs/RAMOS.md. Sem avanço já integrados ou superados, demais o dono decide. agenda-so-gente 235/0, claude/admiring-noether-ly12p1 209/0, claude/funny-hypatia-d5uveb 502/0, claude/lucid-clarke-pquyij 594/1, codex/calendario-privado-rh 118/0, codex/rh-adicionais-anuais 46/2, codex/rh-atualizacao-folha-20261211 59/0, codex/rh-automatico-abertura 34/1, codex/rh-caixa-publicacao-20261213 29/1, codex/rh-conferencia-cobertura 48/0, codex/rh-correcoes-compactacao-20261024 127/0, codex/rh-corrigir-20261127 74/0, codex/rh-ficha-e-alertas-20261211 64/0, codex/rh-folha-diaria-mubi 56/0, codex/rh-importacao-competencia 40/1, codex/rh-pagamentos-agosto 51/0, codex/rh-painel-individual 43/1, codex/rh-revisao-pessoa 37/1, cursor/cors-allowlist-c111 12/1, endomarketing 171/0, endomarketing-lateral-anexos 166/0, f07-fila 186/0, id-pessoa 190/0, ids-anteriores 179/0, ids-bloqueio 175/0, publicar 476/2, rh-fluxos-auditoria-20261016 164/1, rh-nps-20261017 140/0
feito: af0595e · Plano por pagamento com confirmação mensal, conciliação por conta e período, histórico privado e inclusão de baixas posteriores. Registro em docs/2026-12-26-conciliacao-anual.md.
pela_metade: Nenhuma edição pendente. Novos agrupamentos e alterações retroativas exigem atualização do comparativo no RH. Diferenças de títulos e vínculos permanecem visíveis para conferência.
decisoes: D-031 em docs/DECISOES.md. O dono autorizou a publicação e, excepcionalmente nesta entrega, a confirmação pela tela das referências do exercício. Mantida D-005.
perguntas_ao_dono: Nenhuma pendente para o caixa. Analisar vínculos individualmente antes de qualquer alteração em fichas.
nao_fazer: Não somar a API sobre o plano no mesmo período. Não criar pagamentos ou vínculos para compensar diferença. Não incorporar relatórios ao código ou à documentação pública.
testes: Node 20, npm ci, npm run verificar com 2716 testes em 214 arquivos, 22 testes do protocolo e 7 conferências de ID, npm run build, git diff --check e vez conferir aprovados. Verificação de todos os meses e grupos em tela com leitura independente na base.
dados: Migração rh_relatorio_caixa_por_pagamento aplicada. Referências mensais do exercício atualizadas pela tela autorizada com histórico anterior preservado. Sem alterações em pagamentos e fichas.