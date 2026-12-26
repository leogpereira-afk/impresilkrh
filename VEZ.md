# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-26T00:55:57.935Z
ramo: codex/rh-auditoria-2512
tarefa: Auditar navegação e integrações do RH e corrigir problemas reproduzidos
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-26T01:25:05.695Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 0850bed. Deploy 51876481286 e Verificar 51876481299 aprovados. Conferidos o site, o cache impresilk-rh-v40, o índice e os arquivos servidos de Painel, Relatorios, Desempenho, Custos, Freelancers e Ponto. Funções ativas em list_edge_functions durante a auditoria, sync 109, admin-users 79, backup-registros 75, mubi-pagamentos 98, rh-performance 26, rh-programacao 25 e acesso-entrar 193. Sem deploy de função.
ramos: Atraso/avanço ante 0850bed. Local codex/rh-auditoria-2512 0/0 integrado, gh-pages automático. Demais destinos conforme docs/RAMOS.md e passagens anteriores. Sem avanço já integrados ou superados, demais o dono decide. agenda-so-gente 229/0, claude/admiring-noether-ly12p1 203/0, claude/funny-hypatia-d5uveb 496/0, claude/lucid-clarke-pquyij 588/1, codex/calendario-privado-rh 112/0, codex/rh-adicionais-anuais 40/2, codex/rh-atualizacao-folha-20261211 53/0, codex/rh-automatico-abertura 28/1, codex/rh-caixa-publicacao-20261213 23/1, codex/rh-conferencia-cobertura 42/0, codex/rh-correcoes-compactacao-20261024 121/0, codex/rh-corrigir-20261127 68/0, codex/rh-ficha-e-alertas-20261211 58/0, codex/rh-folha-diaria-mubi 50/0, codex/rh-importacao-competencia 34/1, codex/rh-pagamentos-agosto 45/0, codex/rh-painel-individual 37/1, codex/rh-revisao-pessoa 31/1, cursor/cors-allowlist-c111 6/1, endomarketing 165/0, endomarketing-lateral-anexos 160/0, f07-fila 180/0, id-pessoa 184/0, ids-anteriores 173/0, ids-bloqueio 169/0, publicar 470/2, rh-fluxos-auditoria-20261016 158/1, rh-nps-20261017 134/0
feito: 0850bed corrigiu retorno à área de desempenho, atalhos, setores, quadro atual nos cartões e relatório, rótulos de ação, leitura do plano do ERP, indicação de sessão e pendências de configuração e diagnóstico de nuvem somente leitura. Evidências nos testes junto ao código.
pela_metade: Nenhuma edição em curso. Sem escrita de teste em admin-users ou restauração do backup. Programação e desempenho do PCP com testes isolados e conferência das fontes, sem chamada autenticada de ponta a ponta por essas telas. Acompanhar recusas por expiração após a atualização do navegador.
decisoes: Nenhuma D nova. Mantidos os critérios de salário, rotatividade e quadro por mês, separados do total atual.
perguntas_ao_dono: Nenhuma P nova. Divergências de cadastro, identificações e títulos exigem conferência separada antes de qualquer edição.
nao_fazer: Não confundir total com status considerado ativo, total de pessoas hoje e divisor do mês. Não regravar vínculos por semelhança de nome. Não usar upsert ou delete para testar leitura.
testes: Node 20, git diff --check, npm run verificar com 2711 testes em 213 arquivos, 22 do protocolo e sete conferências de ID, npm run build e vez conferir passaram. Verificação pública e navegação autenticada após publicação.
dados: Nenhuma migração ou edição de dados de negócio. Consultas em leitura, prévia do ERP cancelada, nenhuma baixa ou alteração de ficha, vínculo ou permissão.