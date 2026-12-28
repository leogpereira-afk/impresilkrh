# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-28T17:38:52.911Z
ramo: codex/navegacao-painel-rh-v43
tarefa: Integrar e publicar a navegacao aprovada em celular e computador sem mudar conteudo
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-28T17:48:29.096Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 8a06fb286a. Deploy 52350013666, Verificar 52350013602 e Pages 52350934074 verdes, cache impresilk-rh-v43. Conferidos HTML, sw.js, JS e CSS públicos contra o build. Últimas versões registradas, sync 109, admin-users 79, backup-registros 75, mubi-pagamentos 98, rh-folha-mubi 10, rh-performance 26 e rh-programacao 25. Sem alteração nas funções.
ramos: codex/navegacao-painel-rh-v43 integrado, 0 à frente e 0 atrás de 8a06fb286a. Outros ramos sem mudança, ver docs/RAMOS.md e passagens anteriores.
feito: Publicada a navegação do aplicativo com autorização do dono em 8a06fb286a. Registro em docs/2026-12-28-navegacao-aplicativo.md. Mesma alteração da prévia após rebase.
pela_metade: Nenhuma etapa pendente na navegação desta entrega.
decisoes: D-032. Preservar conteúdo e acessos. Autorização de publicação do PCP e do RH confirmada em 28/12/2026.
perguntas_ao_dono: Nenhuma desta entrega.
nao_fazer: Manter o menu original como fonte de destinos permitidos. Não publicar demonstrações nem dados de teste no site.
testes: npm run verificar e npm run build passaram. 2718 testes, 22 de protocolo, lint, tipos e IDs. 24 destinos de demonstração e conferência por perfil. Sete larguras simuladas no Chrome. Nenhum acesso a conta real nos testes.
dados: Nenhuma migração ou alteração de dados reais.