# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2027-01-01T21:33:41.006Z
ramo: HEAD
tarefa: Financeiro do RH: filtro individual por pagamento no período
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2027-01-01T21:48:29.747Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main d9fbfd36824cc67a86a23680dcd638534ff8683a, Deploy 53203945193 e Verificar 53203945229 verdes, Pages 53204566200. No site, index-BW-T2_B0 e CentralPessoa-Bj2iKd1J conferidos, com hash do JavaScript individual igual ao build local. sw.js CACHE impresilk-rh-v48. Consulta à listagem do Supabase confirmou ativas sync 117, admin-users 87, backup-registros 83, mubi-pagamentos 106, rh-performance 34, rh-programacao 33 e rh-folha-mubi 18.
ramos: codex/rh-pagos-no-periodo integrado +0/-0. Com commits próprios, o dono decide conforme docs/RAMOS.md: claude/lucid-clarke-pquyij +1/-650, codex/rh-adicionais-anuais +2/-102, codex/rh-automatico-abertura +1/-90, codex/rh-caixa-publicacao-20261213 +1/-85, codex/rh-financeiro-topo-3112 +2/-17, codex/rh-importacao-competencia +1/-96, codex/rh-painel-individual +1/-99, codex/rh-revisao-pessoa +1/-93, cursor/cors-allowlist-c111 +1/-68, publicar +2/-532, rh-fluxos-auditoria-20261016 +1/-220. Já alcançados pela main: origin +0/-0, agenda-so-gente +0/-291, claude/admiring-noether-ly12p1 +0/-265, claude/funny-hypatia-d5uveb +0/-558, codex/calendario-privado-rh +0/-174, codex/rh-atualizacao-folha-20261211 +0/-115, codex/rh-conferencia-cobertura +0/-104, codex/rh-correcoes-compactacao-20261024 +0/-183, codex/rh-corrigir-20261127 +0/-130, codex/rh-ficha-e-alertas-20261211 +0/-120, codex/rh-folha-diaria-mubi +0/-112, codex/rh-pagamentos-agosto +0/-107, endomarketing +0/-227, endomarketing-lateral-anexos +0/-222, f07-fila +0/-242, id-pessoa +0/-246, ids-anteriores +0/-235, ids-bloqueio +0/-231, rh-nps-20261017 +0/-196. gh-pages é atualizada pelo Deploy.
feito: d9fbfd3. Financeiro do RH · lista e setas da consulta individual acompanham os recebimentos do período e da base de datas. O comparativo entre pessoas usa a mesma seleção. CentralPessoa.tsx, individualSilk.ts e testes do componente.
pela_metade: nenhum
decisoes: Publicação desta alteração autorizada no chat. Elegibilidade por baixa pessoal positiva no recorte, com os grupos de recebimento de painelIndividual.ts.
perguntas_ao_dono: nenhuma
nao_fazer: Consultar a elegibilidade pelos lançamentos individuais da mesma fonte e dos mesmos meses do painel. Despesas gerais entram no cálculo do custo da equipe.
testes: Node 20, npm ci, npm run verificar (3056 testes Vitest em 230 arquivos, 22 do protocolo e 7 conferências de ID), npm run build, git diff --check e vez.cjs conferir passaram. Os testes reproduziram o problema e cobriram troca de mês e base, rescisão, período vazio e comparação com dados fictícios. Artefato público conferido.
dados: nenhum