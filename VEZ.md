# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2027-01-02T02:22:18.114Z
ramo: codex/rh-fin-navegacao-50
tarefa: Melhorar navegação e disposição no Financeiro do RH sem alterar informações ou regras
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2027-01-02T02:49:05.776Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 9560330288829ae63c59912f7ddddd251359bc9e. Deploy 53235302948 e Verificar 53235302919 verdes. CACHE impresilk-rh-v49 confirmado no sw.js de gh-pages. Functions inalteradas, versões da passagem anterior sync 117, admin-users 87, backup-registros 83, mubi-pagamentos 106, rh-performance 34, rh-programacao 33 e rh-folha-mubi 18.
ramos: Em relação a 9560330, codex/rh-fin-navegacao-50 +1/-0, PR 17 em rascunho, dono decide a publicação. Demais conforme docs/RAMOS.md, sem juntar nesta tarefa. agenda-so-gente +0/-299, claude/admiring-noether-ly12p1 +0/-273, claude/funny-hypatia-d5uveb +0/-566, claude/lucid-clarke-pquyij +1/-658, codex/calendario-privado-rh +0/-182, codex/rh-adicionais-anuais +2/-110, codex/rh-atualizacao-folha-20261211 +0/-123, codex/rh-automatico-abertura +1/-98, codex/rh-caixa-publicacao-20261213 +1/-93, codex/rh-conferencia-cobertura +0/-112, codex/rh-correcoes-compactacao-20261024 +0/-191, codex/rh-corrigir-20261127 +0/-138, codex/rh-ficha-e-alertas-20261211 +0/-128, codex/rh-financeiro-topo-3112 +2/-25, codex/rh-folha-diaria-mubi +0/-120, codex/rh-importacao-competencia +1/-104, codex/rh-pagamentos-agosto +0/-115, codex/rh-painel-individual +1/-107, codex/rh-revisao-pessoa +1/-101, cursor/cors-allowlist-c111 +1/-76, endomarketing +0/-235, endomarketing-lateral-anexos +0/-230, f07-fila +0/-250, id-pessoa +0/-254, ids-anteriores +0/-243, ids-bloqueio +0/-239, publicar +2/-540, rh-fluxos-auditoria-20261016 +1/-228, rh-nps-20261017 +0/-204. gh-pages gerado pelo Deploy.
feito: 13c7b40 no PR 17, atalhos, busca, retorno à lista, filtros e tabelas no Financeiro. Nenhuma mudança funcional na main.
pela_metade: Conferir a lupa de busca em .gc-pessoas-topo de NavegacaoFinanceira.css em 320 px após a última regra de exibição. A cópia remota do PR é a referência. Se autorizado, pegar a vez, reaplicar apenas 13c7b40 sobre a main e conferir a versão livre para o CACHE.
decisoes: Nenhuma nova. Preservadas D-003, D-005, D-032, D-033 e D-035.
perguntas_ao_dono: Autorização de publicação da interface do PR 17 pendente.
nao_fazer: Não publicar a cópia local de prévia nem juntar o VEZ do ramo. Preservar os acessos e as regras de folha.
testes: npm run verificar e build locais verdes antes do último atalho de busca. Prévia em computador, tablet e celular. Verificar 53237594171 aprovado no PR 17 em 13c7b40, lint, tipos, 3066 testes da aplicação, 22 do protocolo e build. Mac desconectado antes da última conferência em 320 px. Passagem por scripts/vez.cjs com E/S via GitHub.
dados: Nenhuma migração, escrita de dados reais ou alteração no ERP. Prévia com dados fictícios.