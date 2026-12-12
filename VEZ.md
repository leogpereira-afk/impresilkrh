# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-12T01:40:28.630Z
ramo: codex/rh-folha-diaria-mubi
tarefa: Sincronização diária da folha pela API do Mubisys
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-12T02:07:36.183Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: RH em https://impresilk.com.br/rh, produto 6dd3b64, PR 5 integrado. Deploy 48916704077 e Verificar 48916704201 verdes. Pages 01a342e, índice e Custos-D105LtHn.js conferidos com os arquivos servidos. Cache impresilk-rh-v29 preservado. rh-folha-mubi v1 ativa, mubi-pagamentos v92 preservada.
ramos: codex/rh-folha-diaria-mubi integrado na main por avanço direto. Nenhum outro ramo integrado.
feito: Consulta diária da folha pela API do Mubisys no servidor às 5h de Brasília. Recuperação inicial desde setembro de 2026 concluída. Processamento por competência, reserva por página, proteção a conflito, duplicidade e exclusão e retrato para desfazer. O Financeiro mostra o andamento e abre a conferência por mês.
pela_metade: A primeira carga concluiu com pendências de conferência. O RH valida os vínculos na tela. Não houve fechamento de folha. O próximo ciclo diário normal é às 5h de Brasília.
decisoes: D-022 registra a exceção autorizada à D-005 apenas para a rotina diária e baixas seguras. Demais decisões permanecem em vigor.
perguntas_ao_dono: Nenhuma sobre a ativação. As pendências exigem validação humana dos títulos no RH.
nao_fazer: Não usar apenas semelhança de nome para gravar, não ressuscitar exclusões, não sobrescrever manuais ou tipos travados e não gravar no ERP. Não colocar dados reais ou segredos no repositório.
testes: Node 20 npm run verificar e npm run build aprovados. 2506 testes e 22 testes da vez. Deno check e transporte com dados fictícios. PostgreSQL isolado testou duplicidade, concorrência, reenvio, perfis e recuperação. Verificados os arquivos da função, horários, privilégios, conclusão da fila, retratos e arquivos públicos.
dados: Supabase com migrações rh_folha_mubi e rh_folha_mubi_agenda. A aplicação gravou somente baixas elegíveis e seus retratos. Nenhuma edição manual de dado real. A fila privada deixa apenas resumos depois da conclusão. Os jobs rh-folha-mubi-diaria e rh-folha-mubi-fila estão ativos. A API de consulta interativa não mudou.