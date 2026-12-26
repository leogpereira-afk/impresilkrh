# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-26T12:14:21.320Z
ramo: codex/rh-caixa-atual-2612
tarefa: Corrigir a exibição das baixas atuais no caixa e conferir a cobertura da folha
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-26T12:26:38.713Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 0671024. Deploy 51946986720, Verificar 51946986757 e Pages 51947398329 concluídos com sucesso. Conferidos em gh-pages o cache impresilk-rh-v41, o índice e os arquivos de Custos e ResumoAutomatico. Funções ativas conferidas no Supabase: sync 109, admin-users 79, backup-registros 75, mubi-pagamentos 98, rh-folha-mubi 10, rh-performance 26 e rh-programacao 25.
ramos: Atraso/avanço ante 0671024. Local codex/rh-caixa-atual-2612 0/0 integrado, gh-pages automático. Destinos conforme docs/RAMOS.md. Sem avanço já integrados ou superados, demais o dono decide. agenda-so-gente 232/0, claude/admiring-noether-ly12p1 206/0, claude/funny-hypatia-d5uveb 499/0, claude/lucid-clarke-pquyij 591/1, codex/calendario-privado-rh 115/0, codex/rh-adicionais-anuais 43/2, codex/rh-atualizacao-folha-20261211 56/0, codex/rh-automatico-abertura 31/1, codex/rh-caixa-publicacao-20261213 26/1, codex/rh-conferencia-cobertura 45/0, codex/rh-correcoes-compactacao-20261024 124/0, codex/rh-corrigir-20261127 71/0, codex/rh-ficha-e-alertas-20261211 61/0, codex/rh-folha-diaria-mubi 53/0, codex/rh-importacao-competencia 37/1, codex/rh-pagamentos-agosto 48/0, codex/rh-painel-individual 40/1, codex/rh-revisao-pessoa 34/1, cursor/cors-allowlist-c111 9/1, endomarketing 168/0, endomarketing-lateral-anexos 163/0, f07-fila 183/0, id-pessoa 187/0, ids-anteriores 176/0, ids-bloqueio 172/0, publicar 473/2, rh-fluxos-auditoria-20261016 161/1, rh-nps-20261017 137/0
feito: 0671024 exibe as baixas até o dia da leitura completa mesmo quando o relatório anterior diverge. Comparação pela mesma data e filtros por situação no caixa. Registro em docs/2026-12-26-caixa-atual.md.
pela_metade: Sem edição pendente. Conferência autenticada da ocorrência antes da publicação. A estação desconectou antes da repetição com login na versão publicada. Confirmados o artefato de produção e o deploy do Pages.
decisoes: D-030 em docs/2026-12-26-caixa-atual.md. Aprovação desta mudança no chat do RH.
perguntas_ao_dono: Nenhuma para publicar. Conferir os vínculos ambíguos na tela antes de qualquer correção individual.
nao_fazer: Não somar folha, caixa e controle. Não atribuir pagamentos coletivos nem conciliar conflitos por nome.
testes: Node 20, npm ci, npm run verificar com 2713 testes em 213 arquivos, 22 testes do protocolo e 7 conferências de ID, npm run build, git diff --check e vez conferir aprovados. Valores por grupo verificados em leitura.
dados: Nenhuma escrita de negócio, nenhuma migração e nenhuma alteração de função. Consultas agregadas de leitura.