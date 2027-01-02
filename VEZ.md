# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2027-01-02T11:13:15.407Z
ramo: codex/rh-fin-publicacao-50
tarefa: Publicar a navegação aprovada do Financeiro do RH, PR 17
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2027-01-02T11:20:54.882Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main e07968bbe5a29fcd07d24cde279d5d1ad6ccc134. Deploy 53289587150, Verificar 53289587188 e Pages 53290034370 verdes. CACHE impresilk-rh-v50 e rota assets/Custos-CtfXnw5O.js conferidos na árvore publicada pelo Pages em 3321b70. Functions inalteradas, versões da passagem anterior sync 117, admin-users 87, backup-registros 83, mubi-pagamentos 106, rh-performance 34, rh-programacao 33 e rh-folha-mubi 18.
ramos: Contra e07968b, codex/rh-fin-navegacao-50 do PR 17 reaplicado em e07968b, não juntar de novo. Demais destinos conforme docs/RAMOS.md. agenda-so-gente +0/-302, claude/admiring-noether-ly12p1 +0/-276, claude/funny-hypatia-d5uveb +0/-569, claude/lucid-clarke-pquyij +1/-661, codex/calendario-privado-rh +0/-185, codex/rh-adicionais-anuais +2/-113, codex/rh-atualizacao-folha-20261211 +0/-126, codex/rh-automatico-abertura +1/-101, codex/rh-caixa-publicacao-20261213 +1/-96, codex/rh-conferencia-cobertura +0/-115, codex/rh-correcoes-compactacao-20261024 +0/-194, codex/rh-corrigir-20261127 +0/-141, codex/rh-ficha-e-alertas-20261211 +0/-131, codex/rh-fin-navegacao-50 +1/-3, codex/rh-financeiro-topo-3112 +2/-28, codex/rh-folha-diaria-mubi +0/-123, codex/rh-importacao-competencia +1/-107, codex/rh-pagamentos-agosto +0/-118, codex/rh-painel-individual +1/-110, codex/rh-revisao-pessoa +1/-104, cursor/cors-allowlist-c111 +1/-79, endomarketing +0/-238, endomarketing-lateral-anexos +0/-233, f07-fila +0/-253, id-pessoa +0/-257, ids-anteriores +0/-246, ids-bloqueio +0/-242, publicar +2/-543, rh-fluxos-auditoria-20261016 +1/-231, rh-nps-20261017 +0/-207. gh-pages gerado pelo Deploy.
feito: e07968b publica a navegação do Financeiro do RH autorizada na D-042. Mesma aplicação e testes de 13c7b40 do PR 17. Registro em docs/2027-01-02-navegacao-financeira.md.
pela_metade: Repetir conferência visual da lupa de busca em 320 px no .gc-pessoas-topo de NavegacaoFinanceira.css. Regra e botão conferidos nos arquivos publicados. O Mac desconectou antes do teste visual final.
decisoes: D-042. Navegação e disposição de informações sem mudanças em regras, cálculos, acessos ou dados.
perguntas_ao_dono: Nenhuma nova para esta publicação. A direção autorizou a v50.
nao_fazer: Não juntar a antiga reserva do PR 17 nem os arquivos locais de prévia. Manter os controles de acesso e o vínculo por ID.
testes: CI da main passou em npm ci, npm run verificar, incluindo 3066 testes da aplicação e 22 do protocolo, e npm run build. Conferidos os arquivos da rota e a versão na árvore publicada. Prévia com dados fictícios. Protocolo scripts/vez.cjs com E/S via GitHub.
dados: Nenhuma migração ou escrita de dados reais. Sem alterações no ERP, no banco ou no servidor.