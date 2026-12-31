# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-31T21:53:33.136Z
ramo: codex/rh-publicar-fin-3112
tarefa: Publicar resumo fixo, composição da folha e adicionais por verba após aprovação
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-31T22:00:22.000Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 8e5afce, Deploy verde 53044339695 e Pages 53044911395 no GitHub Actions. Conferidos o cache impresilk-rh-v45, index e 404, JS e CSS de Custos e Dashboards do pacote gh-pages 0747111. Functions sem alteração, versões conferidas no Supabase, rh-programacao 33, sync 117, rh-performance 34, admin-users 87, mubi-pagamentos 106, backup-registros 83, rh-folha-mubi 18.
ramos: codex/rh-publicar-fin-3112 integrado +0/-0. codex/rh-financeiro-topo-3112 integrado por cópia dos commits e conferido contra a main, não juntar de novo. Demais ramos conforme docs/RAMOS.md, dono decide. Diferenças para a main antes da passagem, pela passagem anterior e pelos cinco novos commits, claude/lucid-clarke-pquyij +1/-638, codex/rh-acesso-20261116 +1/-125, codex/rh-adicionais-anuais +2/-90, codex/rh-auditoria-ajustes +1/-116, codex/rh-automatico-abertura +1/-78, codex/rh-caixa-publicacao-20261213 +1/-73, codex/rh-financeiro-topo-3112 +2/-5, codex/rh-importacao-competencia +1/-84, codex/rh-painel-individual +1/-87, codex/rh-revisao-pessoa +1/-81, cursor/cors-allowlist-c111 +1/-56, publicar +2/-520, rh-fluxos-auditoria-20261016 +1/-208.
feito: 28dfcdf, 947c76b e 8e5afce. Publicação autorizada do resumo fixo e composição da folha por pagamento ou competência. Adicionais no caixa, PDF e Excel. Registro em docs/2026-12-31-resumo-composicao.md.
pela_metade: Mac desconectado após o envio. Conferência do pacote publicado no GitHub sem abrir a sessão autenticada. Passagem por scripts/vez.cjs passar com leitura em memória e gravação pelo conector GitHub na mesma sessão.
decisoes: D-035 e D-036 em docs/DECISOES.md. Mantidas D-005, D-024, D-031, D-032 e D-034.
perguntas_ao_dono: Nenhuma nova. Permanecem as pendentes em docs/DECISOES.md.
nao_fazer: Não somar a coluna de detalhes ao valor das contas. Não inferir o tipo por código ou transferir pagamento de uma competência para outra.
testes: Mesmo código da revisão f17f998. Node 20, npm ci, npm run verificar, 2904 testes do app, 22 do protocolo e ID 7/7. npm run build e conferir origin/main..HEAD passaram. Navegador com seis telas, exemplos fictícios e leitura do PDF e XLSX. Deploy e Verificar verdes.
dados: Sem gravação de dados financeiros. Nenhuma migração ou alteração de função, sincronização ou perfil.