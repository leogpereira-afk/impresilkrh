# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-13T01:33:58.214Z
ramo: codex/rh-pub13-auditoria
tarefa: Publicação da revisão 13 aprovada e auditoria da sincronização da folha
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-13T02:11:31.290Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main ab4bf3f, Deploy 49054569499 e Verificar 49054569608 aprovados. Cache impresilk-rh-v34. SHA-256 de Custos-Dadrtolz.css, Custos-vIFmzlp0.js, Painel-ragYaS0m.js, ResumoAutomatico-icSceR08.js, index-DTf3IA-X.css, index-DbujXr0I.js, index.html, sw.js conferido no site com gh-pages. Nenhuma função mudou. Última conferência no Supabase em 0b52ff9, sync 104, admin-users 74, backup-registros 70, mubi-pagamentos 92, rh-performance 21, rh-programacao 20, rh-folha-mubi 5.
ramos: Atrás/à frente de ab4bf3f. claude/lucid-clarke-pquyij 561/1, codex/rh-adicionais-anuais 13/2, codex/rh-automatico-abertura 1/1, codex/rh-importacao-competencia 7/1, codex/rh-painel-individual 10/1, codex/rh-revisao-pessoa 4/1, publicar 443/2, rh-fluxos-auditoria-20261016 131/1. PRs #10 a #14 já integradas por squash. Não reintegrar. Outros ramos à frente aguardam decisão do dono. Demais destinos em docs/RAMOS.md. A gh-pages contém apenas o build.
feito: Aprovação e publicação da revisão #13 em ba0009f. Auditoria da sincronização e publicação da abertura automática #14 em ab4bf3f. Mesma leitura de pagamentos no Painel e no Financeiro, cobertura por mês, recuperação automática e detalhamento em consulta. Registros em docs/2026-12-12-revisao-pessoa.md e docs/2026-12-12-auditoria-sincronizacao.md.
pela_metade: Entrega de tela concluída. A rotina em supabase/functions/_shared/folhaDiaria.ts continua protegendo identidades sem comprovação. Cobertura parcial pode persistir se o ERP não trouxer identificação segura. A classificação CLT vem da ficha atual.
decisoes: D-027 e D-028 aprovadas e publicadas. Abertura sem conferência obrigatória, registros e horários de processamento preservados. Mantidas as D-005 e D-022 a D-026.
perguntas_ao_dono: Nenhuma para estas publicações. Outras pendências continuam em docs/DECISOES.md.
nao_fazer: Não vincular por nome ou supor CLT. Não somar a série por data de baixa aos valores por competência. Não equiparar consulta concluída a folha integral. Preservar manuais, travas e conflitos. Tomar a vez antes de nova integração.
testes: Node 20, npm run verificar, npm run build e node scripts/vez.cjs conferir passaram nas duas versões. #13 com 2567 testes, #14 com 2581 em 200 arquivos, mais 22 do protocolo em cada rodada. Chromium com dados fictícios em 1280 e 390 px. Verificar dos PRs #13 e #14 em verde nos runs 49049626075 e 49054283952.
dados: Somente leitura de metadados e agregados. Sem gravação de dados reais, aplicação de lote, troca de vínculo, migração, modificação do agendamento ou publicação de funções.