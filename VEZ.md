# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-24T17:52:00.285Z
ramo: codex/rh-distribuicao-completa-2412
tarefa: Conferir custos individuais, adicionais, visão por baixa e rateio geral no Financeiro
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-24T18:17:09.697Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main c991611. Deploy 51640482959 e Verificar 51640482846 aprovados. Conferência da entrada, dos arquivos JS e CSS de Custos e do cache impresilk-rh-v38. Metadados de funções ativas no Supabase via list_edge_functions. sync 108, admin-users 78, backup-registros 74, mubi-pagamentos 97, rh-performance 25, rh-programacao 24 e rh-folha-mubi 10.
ramos: Main recebeu a correção. codex/rh-custo-real-2412 local 0/0 e integrado. gh-pages automática. Demais ramos seguem docs/RAMOS.md e passagens anteriores, pendências a decidir pelo dono. Atraso/avanço em relação a c991611. agenda-so-gente 222/0, claude/admiring-noether-ly12p1 196/0, claude/funny-hypatia-d5uveb 489/0, claude/lucid-clarke-pquyij 581/1, codex/calendario-privado-rh 105/0, codex/rh-adicionais-anuais 33/2, codex/rh-atualizacao-folha-20261211 46/0, codex/rh-automatico-abertura 21/1, codex/rh-caixa-publicacao-20261213 16/1, codex/rh-conferencia-cobertura 35/0, codex/rh-correcoes-compactacao-20261024 114/0, codex/rh-corrigir-20261127 61/0, codex/rh-ficha-e-alertas-20261211 51/0, codex/rh-folha-diaria-mubi 43/0, codex/rh-importacao-competencia 27/1, codex/rh-pagamentos-agosto 38/0, codex/rh-painel-individual 30/1, codex/rh-revisao-pessoa 24/1, endomarketing 158/0, endomarketing-lateral-anexos 153/0, f07-fila 173/0, id-pessoa 177/0, ids-anteriores 166/0, ids-bloqueio 162/0, publicar 463/2, rh-fluxos-auditoria-20261016 151/1, rh-nps-20261017 127/0.
feito: c991611. Financeiro por data de pagamento ou por competência. Custos realizados incluem o valor lançado por titular e o rateio de despesas coletivas conciliadas no plano e no caixa. A tela destaca o 13º e os adicionais, mantendo as provisões em separado. Prévia de novos lançamentos mostra título e baixa. Ver gestaoCustos, rateioGestao e componentes de custos.
pela_metade: Títulos ainda sem confirmação de titular ou sem baixa permanecem para revisão pelo RH. Não atribuir a diferença do caixa a uma pessoa nem a redistribuir como custo geral. As versões de functions no repositório podem diferir das ativas, conforme docs/2026-12-13-caixa-empresa.md.
decisoes: Nenhuma regra permanente nova. Mantidos D-005, o critério de competência e as permissões.
perguntas_ao_dono: Nenhuma nova. Preservadas as perguntas de docs/DECISOES.md.
nao_fazer: Não inferir uma baixa pela existência de uma ficha. Não somar caixa e competência nem aplicar prévias sem conferir o nome de origem, a ficha de destino e os itens selecionados. Não republicar versões locais antigas dos serviços do RH.
testes: npm ci, npm run verificar, build, scripts/vez.cjs conferir, testes do navegador com dados fictícios em computador e celular. Conferência dos dois workflows e da tela autenticada, incluindo fechamento por pessoa, por setor e conferência das fotos.
dados: Conferência e importação seletiva de baixas pela tela oficial, com autorização específica. Nenhuma mudança nas fichas, permissões, funções, ERP ou esquema de dados.