# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-13T14:25:52.677Z
ramo: codex/rh-caixa-publicacao-20261213
tarefa: Publicar o caixa de pessoal por empresa com validação de baixas
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-13T14:47:49.143Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Revisão pública #15 integrada em f6dce4b. Verificar e Deploy aprovados. Conferidos os arquivos de produção e as funções ativas. Sem mudança do cache.
ramos: A revisão #15 foi integrada por squash. Não reintegrar a ponta do ramo de trabalho. Demais ramos e destinos preservados conforme a passagem anterior e docs/RAMOS.md.
feito: Caixa por empresa e comparação mensal publicados. Referência em docs/2026-12-13-caixa-empresa.md. As duas entradas do servidor foram atualizadas diretamente na plataforma de destino.
pela_metade: Os pontos de entrada no repositório público permanecem na versão anterior. Para próxima publicação de funções, recuperar as entradas ativas do servidor. A investigação de divergências por título pode continuar em ambiente privado.
decisoes: D-029 descrita na nota desta entrega. P-004 continua aberta para o histórico anterior.
perguntas_ao_dono: Nenhuma para esta entrega.
nao_fazer: Não republicar as entradas antigas sobre as versões ativas. Não somar fontes alternativas nem tratar diferenças como novas despesas.
testes: Suítes locais e do GitHub, compilação, funções, simulação do banco e interface em celular e computador aprovadas.
dados: Estrutura de controle instalada e releitura autorizada concluída. Cadastros e lançamentos das fichas permaneceram intactos.