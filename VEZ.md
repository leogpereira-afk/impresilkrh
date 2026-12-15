# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-15T16:22:12.489Z
ramo: codex/rh-ficha-preparo-1512
tarefa: Publicar o carregamento antecipado da ficha ao selecionar pessoa com tentativa recuperável
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-15T16:35:01.316Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 74ac1a3, Deploy 49589975875 e Verificar 49589975668 aprovados. Conferidos os arquivos servidos da gh-pages 936c339, incluindo o índice, a lista e a ficha. Cache impresilk-rh-v35. Metadados ativos do Supabase conferidos nesta rodada por list_edge_functions. sync 107, admin-users 77, backup-registros 73, mubi-pagamentos 96, rh-performance 24, rh-programacao 23 e rh-folha-mubi 9.
ramos: Apenas main recebeu a melhoria. Manter destinos de docs/RAMOS.md e das passagens anteriores, sem juntar os demais. Pendências com o dono. Atraso/avanço em relação a 74ac1a3 nos ramos remotos de código. agenda-so-gente 213/0, claude/admiring-noether-ly12p1 187/0, claude/funny-hypatia-d5uveb 480/0, claude/lucid-clarke-pquyij 572/1, codex/calendario-privado-rh 96/0, codex/rh-adicionais-anuais 24/2, codex/rh-atualizacao-folha-20261211 37/0, codex/rh-automatico-abertura 12/1, codex/rh-caixa-publicacao-20261213 7/1, codex/rh-conferencia-cobertura 26/0, codex/rh-correcoes-compactacao-20261024 105/0, codex/rh-corrigir-20261127 52/0, codex/rh-ficha-e-alertas-20261211 42/0, codex/rh-folha-diaria-mubi 34/0, codex/rh-importacao-competencia 18/1, codex/rh-pagamentos-agosto 29/0, codex/rh-painel-individual 21/1, codex/rh-revisao-pessoa 15/1, endomarketing 149/0, endomarketing-lateral-anexos 144/0, f07-fila 164/0, id-pessoa 168/0, ids-anteriores 157/0, ids-bloqueio 153/0, publicar 454/2, rh-fluxos-auditoria-20261016 142/1, rh-nps-20261017 118/0.
feito: 74ac1a3. Antecipar o código da ficha ao pressionar com o mouse, mantendo a tentativa da rota após falha. Registro em docs/2026-12-15-ficha-acesso.md.
pela_metade: Nada nesta tela. Permanece o aviso da passagem anterior sobre versões de duas funções ausentes no repositório, conforme docs/2026-12-13-caixa-empresa.md.
decisoes: Nenhuma decisão nova de produto.
perguntas_ao_dono: Nenhuma nesta entrega. Mantidas as pendências de docs/DECISOES.md.
nao_fazer: Não antecipar dados pessoais na lista. Não republicar as versões antigas de rh-folha-mubi ou mubi-pagamentos a partir deste repositório.
testes: npm ci, npm run verificar, npm run build e vez.cjs conferir aprovados. Chrome 390 e 1440 px com perfis e cadastros fictícios. Confirmação dos fluxos de CI e do site público.
dados: Nenhum dado real ou migração. Sem alteração de permissões ou funções do servidor.