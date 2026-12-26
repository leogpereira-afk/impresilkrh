# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-26T00:36:46.202Z
ramo: codex/rh-aviso-previo-2512
tarefa: Exibir avisos prévios e término previsto no resumo de Colaboradores
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-26T00:49:14.205Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main a478e38. Deploy 51872668128 e Verificar 51872668192 aprovados. Pages built, cache impresilk-rh-v39, arquivos de Colaboradores, Painel e avisoPrevio conferidos no site. Versões ativas via list_edge_functions sync 109, backup-registros 75, rh-performance 26, mubi-pagamentos 98, admin-users 79, rh-programacao 25.
ramos: Local codex/rh-aviso-previo-2512 integrado 0/0, gh-pages automático. Demais seguem docs/RAMOS.md e passagens anteriores, pendências a decidir pelo dono. Atraso/avanço em relação a a478e38. agenda-so-gente 226/0, claude/admiring-noether-ly12p1 200/0, claude/funny-hypatia-d5uveb 493/0, claude/lucid-clarke-pquyij 585/1, codex/calendario-privado-rh 109/0, codex/rh-adicionais-anuais 37/2, codex/rh-atualizacao-folha-20261211 50/0, codex/rh-automatico-abertura 25/1, codex/rh-caixa-publicacao-20261213 20/1, codex/rh-conferencia-cobertura 39/0, codex/rh-correcoes-compactacao-20261024 118/0, codex/rh-corrigir-20261127 65/0, codex/rh-ficha-e-alertas-20261211 55/0, codex/rh-folha-diaria-mubi 47/0, codex/rh-importacao-competencia 31/1, codex/rh-pagamentos-agosto 42/0, codex/rh-painel-individual 34/1, codex/rh-revisao-pessoa 28/1, cursor/cors-allowlist-c111 3/1, endomarketing 162/0, endomarketing-lateral-anexos 157/0, f07-fila 177/0, id-pessoa 181/0, ids-anteriores 170/0, ids-bloqueio 166/0, publicar 467/2, rh-fluxos-auditoria-20261016 155/1, rh-nps-20261017 131/0
feito: a478e38. Contagem e cartões de aviso prévio em Colaboradores com foto e término previsto. Painel usa a mesma regra e atalho ao resumo. Regra e testes em src/lib/avisoPrevio e src/components/colaboradores/avisos-previos.
pela_metade: Nenhum trabalho de tela pendente. Quando faltar previsão explícita ou houver conflito de datas, o RH precisa conferir a movimentação. Pendências anteriores de conciliação financeira seguem separadas.
decisoes: Nenhuma D nova. Mantidos D-005, identificação e escopo de acesso.
perguntas_ao_dono: Nenhuma nova. Mantidas as perguntas em docs/DECISOES.md.
nao_fazer: Não preencher dataDesligamento para projetar o fim do aviso pois isso retira a pessoa do quadro. Não deduzir o prazo pela data de comunicação. Não expor o conteúdo da movimentação no resumo.
testes: npm run verificar aprovado com 2690 testes, 22 do protocolo e 7 conferências de ID. Build e vez.cjs conferir aprovados. Prévia em duas larguras. Site autenticado conferido com fotos, prazos, resumo recolhido e atalho dos próximos 30 dias.
dados: Leitura de avisos e conferência das datas. Nenhuma alteração de fichas, folha, fotos, permissões, funções ou banco. Nenhuma migração.