# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-15T12:08:40.542Z
ramo: codex/rh-leve-publicacao-20261215
tarefa: Publicar a abertura mais leve do RH, lista adaptável, gráficos sob demanda e sincronização
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-15T12:20:31.795Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 2df545d. Deploy 49537546885, Verificar 49537546741 e Pages aprovados. Arquivos públicos conferidos por conteúdo contra gh-pages 8395255, incluindo HTML, Colaboradores, gráficos e sw.js. Cache impresilk-rh-v34. Metadados ativos no Supabase nesta rodada: sync 107, admin-users 77, backup-registros 73, mubi-pagamentos 96, rh-performance 24, rh-programacao 23 e rh-folha-mubi 9.
ramos: Só a main recebeu código. Não juntar os demais nesta rodada. Preservar destinos em docs/RAMOS.md e passagens anteriores. Casos pendentes ficam com o dono. Ramos remotos (atrás/à frente de 2df545d): agenda-so-gente 210/0, claude/admiring-noether-ly12p1 184/0, claude/funny-hypatia-d5uveb 477/0, claude/lucid-clarke-pquyij 569/1, codex/calendario-privado-rh 93/0, codex/rh-adicionais-anuais 21/2, codex/rh-atualizacao-folha-20261211 34/0, codex/rh-automatico-abertura 9/1, codex/rh-caixa-publicacao-20261213 4/1, codex/rh-conferencia-cobertura 23/0, codex/rh-correcoes-compactacao-20261024 102/0, codex/rh-corrigir-20261127 49/0, codex/rh-ficha-e-alertas-20261211 39/0, codex/rh-folha-diaria-mubi 31/0, codex/rh-importacao-competencia 15/1, codex/rh-pagamentos-agosto 26/0, codex/rh-painel-individual 18/1, codex/rh-revisao-pessoa 12/1, endomarketing 146/0, endomarketing-lateral-anexos 141/0, f07-fila 161/0, id-pessoa 165/0, ids-anteriores 154/0, ids-bloqueio 150/0, publicar 451/2, rh-fluxos-auditoria-20261016 139/1, rh-nps-20261017 115/0.
feito: 2df545d. Lista responsiva única, marca da apresentação sob demanda, gráficos adiados e menos leituras repetidas na sincronização. Registro em docs/2026-12-15-rh-leve.md.
pela_metade: Nada nesta entrega. Como na passagem anterior, o repositório não contém as versões mais recentes de duas entradas do servidor, conforme docs/2026-12-13-caixa-empresa.md.
decisoes: Nenhuma decisão nova de produto.
perguntas_ao_dono: Nenhuma nesta entrega. Mantidas as perguntas pendentes em docs/DECISOES.md.
nao_fazer: Não republicar as entradas antigas de rh-folha-mubi ou mubi-pagamentos. Partir das versões ativas em eventual mudança do servidor.
testes: npm ci, npm run verificar, npm run build e vez.cjs conferir aprovados. 2607 testes de aplicação, 22 do protocolo e 7 conferências de ID. Navegador isolado com dados fictícios. GitHub e arquivos servidos conferidos.
dados: Nenhum dado real nem migração. Sem publicação de funções ou mudança de permissões.