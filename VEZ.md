# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-31T21:14:25.979Z
ramo: codex/rh-financeiro-topo-3112
tarefa: Fixar resumo e abas e detalhar composição da folha no Financeiro
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-31T21:30:25.933Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 4cb79bd, última publicação verde 53039407366 no GitHub Actions, sem troca de código desde 038458f. Cache impresilk-rh-v44 na main. Functions conferidas no Supabase, sync 117, admin-users 87, backup-registros 83, mubi-pagamentos 106, rh-performance 34, rh-programacao 33, rh-folha-mubi 18.
ramos: codex/rh-financeiro-topo-3112 aguarda autorização de integração. Demais ramos conforme docs/RAMOS.md, dono decide. Diferenças para origin/main antes da passagem, claude/lucid-clarke-pquyij +1/-633, codex/rh-acesso-20261116 +1/-120, codex/rh-adicionais-anuais +2/-85, codex/rh-auditoria-ajustes +1/-111, codex/rh-automatico-abertura +1/-73, codex/rh-caixa-publicacao-20261213 +1/-68, codex/rh-financeiro-topo-3112 +2/-0, codex/rh-importacao-competencia +1/-79, codex/rh-painel-individual +1/-82, codex/rh-revisao-pessoa +1/-76, cursor/cors-allowlist-c111 +1/-51, publicar +2/-515, rh-fluxos-auditoria-20261016 +1/-203.
feito: e9227c7 e f17f998 no ramo codex/rh-financeiro-topo-3112. Resumo fixo e composição da folha por pagamento ou competência. Adicionais no caixa, PDF e Excel. Registro em docs/2026-12-31-resumo-composicao.md.
pela_metade: Código pronto e testado no ramo. Falta autorização de publicação. Retomar em nova vez com as duas alterações sobre origin/main atual, conferir número de decisão e cache v45 antes da integração.
decisoes: D-035 no ramo de revisão. Mantidas D-005, D-024, D-031, D-032 e D-034.
perguntas_ao_dono: Aguardar autorização específica de publicação destes dois ajustes. Outras perguntas permanecem em docs/DECISOES.md.
nao_fazer: Não somar a coluna de detalhes ao valor das contas. Não inferir o tipo por código ou transferir pagamento de uma competência para outra.
testes: Node 20, npm ci, npm run verificar, 2904 testes do app, 22 do protocolo e ID 7/7. npm run build e conferir origin/main..HEAD passaram. Navegador com seis telas, exemplos fictícios e leitura do conteúdo dos arquivos PDF e XLSX.
dados: Somente SELECT para totais agregados do Financeiro. Sem escrita financeira, migração, alteração de função ou de sincronização.