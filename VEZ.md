# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-11T20:24:19.719Z
ramo: main
tarefa: Editar área, cargo e nível na ficha e melhorar os alertas críticos do RH
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-11T20:37:13.748Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 2e0796e, Deploy 48868547232 e Verificar 48868547113 verdes para a reserva, sem mudar o código em produção. sw.js de gh-pages em v29. Supabase confirmou sync v104, admin-users v74, backup-registros v70, mubi-pagamentos v92, rh-performance v21 e rh-programacao v20.
ramos: codex/rh-ficha-e-alertas-20261211 com 1 commit de código, PR rascunho #3. Rebase após obter a vez antes de publicar.
feito: PR #3 / 77c46f2 implementa edição de área, cargo e nível na ficha, avisos de folha e SST, próximos prazos do quadro e registro separado de prorrogação de experiência.
pela_metade: Prévia de importação em Custos > Importação e conferência depende de sessão ativa no app Pessoas. Automação da folha, alterações de registros de pessoal e demais evoluções fora do PR estão pendentes.
decisoes: Nenhuma nova decisão registrada no código.
perguntas_ao_dono: Falta autorização específica de publicação do PR #3. Nenhum cadastro real foi alterado.
nao_fazer: Não publicar o ramo sem obter a vez e validar a CI. Importação requer prévia e confirmação no aplicativo.
testes: npm run verificar passou com 2500 testes Vitest, checagem de tipos, lint, protocolo e IDs. npm run build e vez.cjs conferir passaram.
dados: Nenhuma migration nem escrita de dados reais. Consultas agregadas de folha e SST feitas em leitura.