# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-13T00:46:56.553Z
ramo: HEAD
tarefa: Revisão financeira por pessoa, carregamento e conferência anual
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-13T01:15:22.415Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 3ff7cf5, Deploy 49047573537 aprovado e verificação 49047573572 aprovada. Cache impresilk-rh-v32. Arquivos de produção Custos-DitU_K77.js, Custos-BLS3ozVK.css e sw.js conferidos por SHA-256 com gh-pages. Sem mudança de funções. Última conferência no Supabase em 0b52ff9, sync 104, admin-users 74, backup-registros 70, mubi-pagamentos 92, rh-performance 21, rh-programacao 20, rh-folha-mubi 5.
ramos: Atrás/à frente de 3ff7cf5. claude/lucid-clarke-pquyij 557/1, codex/rh-adicionais-anuais 9/2, codex/rh-importacao-competencia 3/1, codex/rh-painel-individual 6/1, codex/rh-revisao-pessoa 0/1, publicar 439/2, rh-fluxos-auditoria-20261016 127/1. PR #13 em revisão, depende de aprovação do dono antes de integrar. PRs #10, #11 e #12 já integradas por squash. Outros ramos à frente aguardam decisão do dono. Demais ramos em docs/RAMOS.md. A gh-pages fica com o Deploy.
feito: Apenas reserva na main. Revisão #13 em rascunho no ramo codex/rh-revisao-pessoa, commit 0e15a86, leitura pós-login com nova tentativa, contrato e reservas, uma baixa válida por título e pessoa, filtros dos adicionais e abas responsivas. Ver docs/2026-12-12-revisao-pessoa.md no ramo.
pela_metade: Publicação do PR #13 depende da aprovação específica no chat. Em caso de aprovação, retomar com nova vez e atualizar a base, confirmar o código e os testes antes de integrar. A classificação é da ficha atual, sem histórico de mudanças de contrato.
decisoes: D-027 registrada no ramo codex/rh-revisao-pessoa. Somente CLT explícito gera a reserva. Mantidas D-005 e D-022 a D-026.
perguntas_ao_dono: Aguardando aprovação do dono para a publicação desta revisão. Não usar o aceite anterior dos PRs #11 e #12.
nao_fazer: Não inferir CLT da situação, do salário ou da matrícula. Não conciliar vínculos conflitantes automaticamente. Preservar as linhas de auditoria e a fila do aparelho. Tomar a vez e atualizar o ramo antes de qualquer nova integração.
testes: Node 20, npm run verificar com 2567 testes da aplicação e 22 do protocolo, npm run build e node scripts/vez.cjs conferir em verde. Chromium com dados fictícios em 1280 e 390 px, erro de leitura e nova tentativa, vazio confirmado, duplicatas e filtros com subtotais. Verificar do PR #13 aprovada em 49049626075.
dados: Leitura de metadados e totais agregados de classificação das fichas. Sem escrita de dados reais, correção de lote, mudança na rotina do ERP ou migração.