# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-24T15:16:33.393Z
ramo: main
tarefa: Financeiro do RH com dashboards por equipe, setor e pessoa e comparativos de custos em leitura
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-24T15:36:16.530Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main d122f0a. Deploy 51615391421 e Verificar 51615391360 aprovados. Site conferido pela entrada, pelo arquivo da rota Custos e pelo cache impresilk-rh-v36. Metadados ativos no Supabase via list_edge_functions em 24/12. sync 108, admin-users 78, backup-registros 74, mubi-pagamentos 97, rh-performance 25, rh-programacao 24 e rh-folha-mubi 10.
ramos: Somente main recebeu o painel. codex/rh-custos-2412 é local e foi integrado, 0/0 em d122f0a. Demais ramos seguem docs/RAMOS.md e passagens anteriores, pendências a decidir pelo dono. Atraso/avanço de cada ramo de código em relação a d122f0a. agenda-so-gente 216/0, claude/admiring-noether-ly12p1 190/0, claude/funny-hypatia-d5uveb 483/0, claude/lucid-clarke-pquyij 575/1, codex/calendario-privado-rh 99/0, codex/rh-adicionais-anuais 27/2, codex/rh-atualizacao-folha-20261211 40/0, codex/rh-automatico-abertura 15/1, codex/rh-caixa-publicacao-20261213 10/1, codex/rh-conferencia-cobertura 29/0, codex/rh-correcoes-compactacao-20261024 108/0, codex/rh-corrigir-20261127 55/0, codex/rh-ficha-e-alertas-20261211 45/0, codex/rh-folha-diaria-mubi 37/0, codex/rh-importacao-competencia 21/1, codex/rh-pagamentos-agosto 32/0, codex/rh-painel-individual 24/1, codex/rh-revisao-pessoa 18/1, endomarketing 152/0, endomarketing-lateral-anexos 147/0, f07-fila 167/0, id-pessoa 171/0, ids-anteriores 160/0, ids-bloqueio 156/0, publicar 457/2, rh-fluxos-auditoria-20261016 145/1, rh-nps-20261017 121/0.
feito: d122f0a. Painel de gestão em /custos?aba=gestao, agrupamento, fichas, comparações, evolução, auditoria e correção do período do acumulado. Registro em docs/2026-12-24-gestao-custos.md.
pela_metade: Nada pendente nesta implantação. A conferência das diferenças entre fontes e de vínculos depende do RH e da contabilidade. As versões de servidor no repositório podem divergir das ativas, conforme docs/2026-12-13-caixa-empresa.md.
decisoes: Nenhuma alteração de critérios da folha ou regras de acesso.
perguntas_ao_dono: Nenhuma nova. Preservadas as pendências de docs/DECISOES.md.
nao_fazer: Não republicar as versões antigas de rh-folha-mubi ou mubi-pagamentos deste repositório. Não somar caixa e folha, redistribuir rateio ao filtrar, inferir contratos nem usar lotação atual como histórico confirmado.
testes: npm ci, npm run verificar (2633 testes e 22 verificações da vez), npm run build, vez.cjs conferir. Teste adicional do acumulado. Interface com dados fictícios em computador e 390 px. Aprovação de ambos os fluxos e conferência do conteúdo servido.
dados: Somente leitura de informações agregadas e metadados para auditoria privada. Nenhuma escrita de dados reais, migração, alteração de permissões ou publicação de funções.