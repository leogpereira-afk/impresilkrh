# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2027-01-01T22:03:28.919Z
ramo: HEAD
tarefa: Financeiro do RH: vincular por título as empreitas de freelancers sem repetir baixas
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2027-01-01T22:23:36.337Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 0f749ef9b8a1dfa327eecf706d6ce58115e93922. Deploy 53206489002 e Verificar 53206489179 verdes no gh. sw.js servido pelo Pages com CACHE impresilk-rh-v48. list_edge_functions confirmou ativas sync 117, admin-users 87, backup-registros 83, mubi-pagamentos 106, rh-performance 34, rh-programacao 33, rh-folha-mubi 18.
ramos: Local codex/rh-vinculos-freelancers-49 +1/-0 aguarda a direção. Origem, dono decide conforme docs/RAMOS.md, sem juntar agora: agenda-so-gente +0/-293, claude/admiring-noether-ly12p1 +0/-267, claude/funny-hypatia-d5uveb +0/-560, claude/lucid-clarke-pquyij +1/-652, codex/calendario-privado-rh +0/-176, codex/rh-adicionais-anuais +2/-104, codex/rh-atualizacao-folha-20261211 +0/-117, codex/rh-automatico-abertura +1/-92, codex/rh-caixa-publicacao-20261213 +1/-87, codex/rh-conferencia-cobertura +0/-106, codex/rh-correcoes-compactacao-20261024 +0/-185, codex/rh-corrigir-20261127 +0/-132, codex/rh-ficha-e-alertas-20261211 +0/-122, codex/rh-financeiro-topo-3112 +2/-19, codex/rh-folha-diaria-mubi +0/-114, codex/rh-importacao-competencia +1/-98, codex/rh-pagamentos-agosto +0/-109, codex/rh-painel-individual +1/-101, codex/rh-revisao-pessoa +1/-95, cursor/cors-allowlist-c111 +1/-70, endomarketing +0/-229, endomarketing-lateral-anexos +0/-224, f07-fila +0/-244, id-pessoa +0/-248, ids-anteriores +0/-237, ids-bloqueio +0/-233, publicar +2/-534, rh-fluxos-auditoria-20261016 +1/-222, rh-nps-20261017 +0/-198. gh-pages é gerado pelo Deploy.
feito: Local 88d5919 em codex/rh-vinculos-freelancers-49. Referência privada de freelancer para diária ou empreita conferida, releitura anual do caixa e comparação de competência com baixa individual. Registro local em docs/2027-01-01-prestadores.md.
pela_metade: Aguardar autorização para publicar. Reaplicar 88d5919 sobre a main com a vez e revalidar migration 20270101220000_rh_vinculos_freelancer.sql antes da tela. AdicionaisAno.tsx usa SincronizarCaixa e VincularFreelancer. Conferir a releitura pela tela antes de qualquer vínculo. CentralPessoa.tsx compara as datas.
decisoes: D-040 no ramo local. Mantidas D-003 e D-005.
perguntas_ao_dono: P-005 no ramo local. Aprovação da versão de servidor e tela e comprovação individual de baixas ambíguas.
nao_fazer: Não criar pagamentos para prestadores já presentes no caixa. Não atribuir duas baixas ao mesmo comprovante, alterar a vigência do contrato ou somar mês de pagamento e competência.
testes: Node 20, npm ci, npm run verificar (3061 testes em 232 arquivos, 22 do protocolo e 7 verificações de ID), npm run build, git diff --cached --check e vez.cjs conferir passaram. SQL em banco local com dados fictícios.
dados: Nenhuma migration aplicada em produção. Somente leitura do RH, do ERP e dos comprovantes nesta entrega. Nenhum vínculo real gravado.