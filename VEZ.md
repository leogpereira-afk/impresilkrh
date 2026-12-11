# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-11T20:42:47.567Z
ramo: codex/rh-ficha-e-alertas-20261211
tarefa: Publicar PR 3 aprovado do RH: ficha, folha, SST, prazos e experiência
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-11T20:52:45.586Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: RH no GitHub Pages em https://impresilk.com.br/rh. Código 1fe15a0; Deploy 48872640775. Index e bundles de ficha e painel conferidos no Pages 019c648. Cache impresilk-rh-v29; funções observadas mantidas: sync v104, admin-users v74, backup-registros v70, mubi-pagamentos v92, rh-performance v21, rh-programacao v20.
ramos: PR #3 integrado na main; codex/rh-ficha-e-alertas-20261211 é o ramo histórico dessa entrega.
feito: Área, Cargo e Nível editáveis na ficha por ADMIN_RH; última competência importada e próximos 30 dias no Painel; aviso de NR sem cadastro; registro de prorrogação da experiência separado da efetivação.
pela_metade: Prévia da folha de outubro e novembro, rotina de importação e demais correções cadastrais, de desligamentos e de gestão estão pendentes. Consulta anterior em leitura encontrou 7 lançamentos de setembro e nenhum de outubro ou novembro.
decisoes: Publicação aprovada pelo dono nesta conversa, por avanço rápido da main após reserva. O deploy do GitHub Pages é o fluxo de publicação.
perguntas_ao_dono: Nenhuma para a publicação do PR #3.
nao_fazer: Evitar alterar registros de pessoas ou lançar folha com base apenas na prévia. Usar o workflow existente para publicar.
testes: Node 20: lint, tipos, 2.500 testes, testes do protocolo e build. Verificar 48872640818, Deploy 48872640775 e conferência de bytes de produção.
dados: A publicação não gravou cadastros de pessoas nem folha. Sem migrations ou mudanças nas funções Supabase.