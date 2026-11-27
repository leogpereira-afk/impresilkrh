# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-11-27T18:44:42.584Z
ramo: codex/rh-nuvem-20261127
tarefa: Investigar anexos e indicador de sincronizacao entre computadores
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-11-27T18:57:48.590Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Casco rh-v27. Main fad5ced com alteracoes apenas de vez desde b393dbe (ultimo Deploy verde consultado). Ultimo Deploy falhou no teste de filtro mensal do Endomarketing. Nenhuma function modificada.
ramos: codex/rh-nuvem-20261127 alinhado a origin/main antes da passagem, sem alteracao de produto. Preservar o ramo anterior de acesso.
feito: Investigacao em leitura. Ensaios isolados reproduziram campo de foto desmontado durante revalidacao e espera indefinida por abertura do armazenamento local antes da rede. Arquivo com envio interrompido pode permanecer apenas no aparelho.
pela_metade: Sem observacao direta do navegador afetado. Ainda falta distinguir a causa local e definir correcao. O teste do Endomarketing usa data fixa de outubro e remonta a tela com filtro do mes corrente.
decisoes: Nenhuma decisao nova sobre produto.
perguntas_ao_dono: Solicitar horario da ocorrencia e etapa visivel sem dados pessoais, se precisar correlacionar o caso.
nao_fazer: Preservar fila, copias locais e controles de acesso. Nao apagar dados do navegador nem tornar um aparelho oficial para diagnosticar.
testes: Dois ensaios sinteticos do incidente e dezenove testes de controle de anexos, leitura, retentativa e vigia de acesso passaram.
dados: Nenhuma escrita em dados reais. Apenas totais agregados de chamadas de sincronizacao e testes com dados ficticios.