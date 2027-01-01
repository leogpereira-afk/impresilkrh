# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2027-01-01T22:38:34.150Z
ramo: codex/rh-vinculos-freelancers-49
tarefa: Publicar o Financeiro v49 e conferir releitura anual
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2027-01-01T22:53:28.964Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 5c148d79578822e5d842676de3b9f2dceb3cae80. Deploy 53211071806, Verificar 53211071852 e Pages 53211483667 verdes. CACHE impresilk-rh-v49 e arquivos servidos iguais ao build. Functions ativas sync 117, admin-users 87, backup-registros 83, mubi-pagamentos 106, rh-performance 34, rh-programacao 33 e rh-folha-mubi 18.
ramos: Local codex/rh-vinculos-freelancers-49 +1/-4 reaplicado em 87b76c0 e codex/rh-publicacao-v49 +0/-0. Origem conforme docs/RAMOS.md, sem juntar agora. agenda-so-gente +0/-297, claude/admiring-noether-ly12p1 +0/-271, claude/funny-hypatia-d5uveb +0/-564, claude/lucid-clarke-pquyij +1/-656, codex/calendario-privado-rh +0/-180, codex/rh-adicionais-anuais +2/-108, codex/rh-atualizacao-folha-20261211 +0/-121, codex/rh-automatico-abertura +1/-96, codex/rh-caixa-publicacao-20261213 +1/-91, codex/rh-conferencia-cobertura +0/-110, codex/rh-correcoes-compactacao-20261024 +0/-189, codex/rh-corrigir-20261127 +0/-136, codex/rh-ficha-e-alertas-20261211 +0/-126, codex/rh-financeiro-topo-3112 +2/-23, codex/rh-folha-diaria-mubi +0/-118, codex/rh-importacao-competencia +1/-102, codex/rh-pagamentos-agosto +0/-113, codex/rh-painel-individual +1/-105, codex/rh-revisao-pessoa +1/-99, cursor/cors-allowlist-c111 +1/-74, endomarketing +0/-233, endomarketing-lateral-anexos +0/-228, f07-fila +0/-248, id-pessoa +0/-252, ids-anteriores +0/-241, ids-bloqueio +0/-237, publicar +2/-538, rh-fluxos-auditoria-20261016 +1/-226, rh-nps-20261017 +0/-202. gh-pages é gerado pelo Deploy.
feito: Financeiro v49 publicado com referência privada à baixa de freelancer, proteção de reimportação, releitura anual e comparação entre competência e data do pagamento. Consulta pela tela concluída nos doze meses. Conferência dos adicionais com o ERP por título, data, conta e valor sem repetição.
pela_metade: Nenhuma publicação pendente. Para comprovantes e classificações individuais ainda em análise, consultar o relatório privado da direção. Preservar histórico e não gravar vínculos sem prova.
decisoes: D-041 fecha P-005. Mantidas D-003 e D-005.
perguntas_ao_dono: Nenhuma para a publicação. Manter divergências documentais para decisão da direção em canal privado.
nao_fazer: Não criar pagamentos repetidos. Não usar o mesmo comprovante para duas baixas, alterar a vigência do contrato ou somar pagamento e competência.
testes: Node 20, npm ci, npm run verificar (3061 testes em 232 arquivos, 22 do protocolo e 7 verificações de ID), npm run build, git diff --check e vez.cjs conferir passaram. SQL local com dados fictícios, permissões conferidas e consulta em produção validada.
dados: Migration rh_vinculos_freelancer aplicada em produção como 20270101224205. Releitura do caixa de 2026 via tela com autorização. Nenhuma inclusão de pagamento, vínculo de freelancer, alteração de contrato, relatório de referência ou lançamento no ERP nesta publicação.