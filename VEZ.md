# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-24T17:19:24.855Z
ramo: codex/rh-custos-2412
tarefa: Mostrar a equipe completa na distribuição por área e setor do Financeiro do RH
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-24T17:49:23.301Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 67e61f7. Deploy 51635173396 e Verificar 51635173349 aprovados. Conferência da entrada, dos arquivos JS e CSS de Custos e do cache impresilk-rh-v37. Metadados de funções ativas no Supabase via list_edge_functions. sync 108, admin-users 78, backup-registros 74, mubi-pagamentos 97, rh-performance 25, rh-programacao 24 e rh-folha-mubi 10.
ramos: Main recebeu a correção. codex/rh-distribuicao-completa-2412 local 0/0 e integrado. gh-pages automática. Demais ramos seguem docs/RAMOS.md e passagens anteriores, pendências a decidir pelo dono. Atraso/avanço em relação a 67e61f7. agenda-so-gente 219/0, claude/admiring-noether-ly12p1 193/0, claude/funny-hypatia-d5uveb 486/0, claude/lucid-clarke-pquyij 578/1, codex/calendario-privado-rh 102/0, codex/rh-adicionais-anuais 30/2, codex/rh-atualizacao-folha-20261211 43/0, codex/rh-automatico-abertura 18/1, codex/rh-caixa-publicacao-20261213 13/1, codex/rh-conferencia-cobertura 32/0, codex/rh-correcoes-compactacao-20261024 111/0, codex/rh-corrigir-20261127 58/0, codex/rh-ficha-e-alertas-20261211 48/0, codex/rh-folha-diaria-mubi 40/0, codex/rh-importacao-competencia 24/1, codex/rh-pagamentos-agosto 35/0, codex/rh-painel-individual 27/1, codex/rh-revisao-pessoa 21/1, endomarketing 155/0, endomarketing-lateral-anexos 150/0, f07-fila 170/0, id-pessoa 174/0, ids-anteriores 163/0, ids-bloqueio 159/0, publicar 460/2, rh-fluxos-auditoria-20261016 148/1, rh-nps-20261017 124/0.
feito: 67e61f7. Gestão financeira com equipe do mês, fotos das fichas, cobertura por área ou setor sem limite visual, acesso às pessoas com baixa e sem baixa e motivos de revisão por título. Ver GestaoCustos.tsx e GestaoCustos.test.tsx.
pela_metade: Nenhum item da correção em aberto. Conferência de registros sem vínculo é decisão do RH. As versões de functions no repositório podem diferir das ativas, conforme docs/2026-12-13-caixa-empresa.md.
decisoes: Nenhuma regra permanente nova. Mantidos D-005, o critério de competência e as permissões.
perguntas_ao_dono: Nenhuma nova. Preservadas as perguntas de docs/DECISOES.md.
nao_fazer: Não inferir uma baixa pela existência de uma ficha. Não somar caixa e competência nem aplicar prévias sem conferir o nome de origem, a ficha de destino e os itens selecionados. Não republicar versões locais antigas dos serviços do RH.
testes: npm ci, npm run verificar, build, scripts/vez.cjs conferir, testes do navegador com dados fictícios em computador e celular. Conferência dos dois workflows e da tela publicada.
dados: Conferência privada em leitura. Com autorização específica do dono, correção de vínculo e importação seletiva de baixas exclusivamente pela interface oficial. Sem mudanças nas fichas, nos demais lançamentos, no ERP, nas permissões ou nas funções. Nenhuma migration.