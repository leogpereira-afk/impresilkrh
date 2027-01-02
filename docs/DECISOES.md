# Decisões do dono (só se acrescenta)

Uma entrada por decisão: `D-NNN · data · a regra · fonte · registrado por · onde se aplica`.
Quando houver a frase do dono, ela vai entre aspas. Decisão que muda outra diz
`substitui D-NNN` (ou o plano que substitui); na antiga se acrescenta
`SUPERADA por D-NNN em AAAA-MM-DD`. Nada se apaga.

Sem dado real: nada de nome, CPF, ID de 6 dígitos, salário ou valor de folha.
Os exemplos são fictícios.

Se um plano (de qualquer agente, dentro ou fora do repositório) disser outra
coisa, vale a decisão daqui.

As entradas D-001 a D-005 foram copiadas para cá em 12/10/2026, quando o
protocolo da vez entrou no RH: são decisões que o dono já tinha tomado e que
estavam só na memória do Claude (pasta de memória do Claude no Mac do dono) ou
na pasta Dre. A fonte de cada uma diz onde.

## Confirmadas

- D-001 · 02/07/2026 · O RH SÓ CUIDA DA PESSOA. "não quero nada de produção, essa página é apenas de RH", e depois, refinando: "a parte de produção pode ter, mas só o que remete ao RH". O filtro é "é sobre a pessoa?": entram treinamento e capacitação de funções de produção, NRs e certificações, EPI, integração ao setor (apresentação às máquinas e aos riscos) e carreira de cargos de produção; não entram POP de processo, instrução de operação de máquina nem procedimento de qualidade, que moram no POPs e Fabricação · fonte: conversa do dono com o Claude em 02/07/2026, registrada na memória do Claude (feedback_rh_escopo.md) · registrado pelo claude em 12/10/2026 · o app inteiro; aplicada, por exemplo, no commit a841706 (F25: a tela Performance saiu do menu do RH e o programa das equipes ficou no PCP)
- D-002 · 18/08/2026 · AS SENHAS DO RH NÃO SE TROCAM, e o agente não volta a sugerir a troca: "eu não vou trocar as senhas do rh, não me pedir isso mais". A decisão foi tomada com a informação na mão (depois de fechado o vazamento em que a coleção de usuários descia para qualquer pessoa logada). Vale para a sugestão por precaução: se houver evidência concreta de uso indevido (acesso registrado que não bate com a pessoa, conta usada de onde não devia), conta-se o fato, sem repetir o conselho · fonte: conversa do dono com o Claude em 18/08/2026, registrada na memória do Claude (feedback_senhas_rh_decidido.md) · registrado pelo claude em 12/10/2026 · relatórios, resumos, passagens e pendências: a troca de senha do RH não entra
- D-003 · 17/08/2026 · A PESSOA É O ID: os 6 primeiros dígitos do CPF, único entre as fichas, com índice único e formato conferido no banco; o nome só se mostra, nunca é chave para gravar, casar ou buscar: "Todas entradas jogar o nome e gravar pelo id." Em 07/09/2026: "vamos vincular tudo ao id" e "jogar id a todo o sistema em todas as esferas"; quem mostra a pessoa numa tela de conferência mostra o ID ao lado do nome. O CPF inteiro não sai do RH · fonte: conversas do dono com o Claude em 17/08/2026 e 07/09/2026, registradas na memória do Claude (feedback_id_manda_nome_exibe.md e project_identidade_unica.md); a frase de 07/09 também está no cabeçalho de scripts/conferir-id-nas-conferencias.mjs · registrado pelo claude em 12/10/2026 · lib/identidade, as telas de conferência (conferidas por `npm run conferir:id`), o casamento dos títulos do Mubisys, a Programação (a equipe do PCP pelo ID do RH, commit d6f13da) e as functions rh-programacao e rh-performance
- D-004 · 11/10/2026 · O ID DA PESSOA NASCE COM A FICHA E NÃO MUDA QUANDO O CPF É CORRIGIDO. Se o RH corrigir um CPF digitado errado, a pessoa continua com o mesmo ID (sem isso ela perderia, sem aviso, equipes, divisões, ranking e comissão no PCP). É a recomendação de 29/09/2026 (item 5 da seção 3 da fila), que a fila única do PCP de 11/10/2026 registra como "Confirmação que já vale se você não disser nada" · fonte: Dre/fila-pcp-2026-10-11.md (pasta Dre do dono), fim da seção 4, e o item 5 da seção 3 da mesma fila ("ID da pessoa gravado na ficha do RH e no contrato de freelancer, com o pcp-sync lendo esse campo (calcula pelo CPF só se faltar)") · registrado pelo claude em 12/10/2026 · AINDA NÃO APLICADA: é a próxima vez do claude aqui (a ficha e o contrato de freelancer guardam o ID; o pcp-sync lê esse campo e só calcula pelo CPF se faltar; o RH e o pcp-sync são publicados juntos, cada um com a sua vez). Vale enquanto o dono não disser o contrário; se ele disser, a resposta vira uma D-NNN nova que substitui esta
  - Nota de 12/10/2026 (claude, ramo id-pessoa; nenhuma regra nova do dono): APLICADA no ramo, ainda não publicada. O campo é `idPessoa` (texto, 6 dígitos), o nome que o PCP lê (D-015 de lá), com o carimbo `idPessoaEm`, `idPessoaPor` e `idPessoaMotivo`; a régua mora em supabase/functions/_shared/idPessoa.ts. A sync grava o ID ao criar a ficha ou o contrato (o do mesmo CPF em outro cadastro, senão os 6 primeiros dígitos do CPF), não grava ID que já é de outra pessoa (salva sem, com aviso), nunca muda o gravado (CPF corrigido, envio sem o campo e envio com outro valor; nunca 4xx na gravação da fila) e o retrato leva o ID do banco. Só o admin troca (ação idPessoa, op trocar, com motivo, carimbo do servidor e linha no histórico). As fichas e contratos antigos recebem pelo botão "Gravar o ID nas fichas antigas" em Configurações do RH › Cadastros, com a lista antes e a confirmação (D-005). rh-programacao e rh-performance também leem o gravado. `acesso_conta.id_pessoa` é gravado pelo painel-acesso do painel-impresilk: patch em docs/patches/2026-10-12-painel-acesso-id-pessoa.patch. Plano, escolhas e ordem de publicar: docs/planos/2026-10-12-id-pessoa.md. Testes: src/lib/idPessoa.test.ts, src/lib/idPessoaSyncCliente.test.ts, src/components/colaboradores/id-pessoa-ui.test.tsx e src/lib/programacaoId.test.ts.
  - Nota de 12/10/2026 (claude, ramo ids-anteriores; conserto do P1 da auditoria de 12/10, nenhuma regra nova do dono): o ID que a pessoa já teve fica guardado em `idPessoaAnteriores` (lista de { idPessoa, em, por, como: "troca" | "registro" }, sem o motivo, que mora no histórico) e não é dado a mais ninguém. A op `trocar` acrescenta o ID que sai; a op `registrarAnterior` (só admin, com motivo, carimbo do servidor e linha no histórico sem os valores) guarda o de uma troca feita antes do campo, pelo botão "ID anterior" ao lado do selo do ID na ficha. A régua (_shared/idPessoa.ts) confere os anteriores de outra pessoa, viva ou lápide: cadastro novo fica sem ID, com aviso; preencher e trocar recusam. Só o servidor escreve a lista (envio sem o campo não apaga; lista enviada é ignorada); ficha e contrato do mesmo CPF dividem a lista; é campo sensível (só o RH e a própria pessoa recebem). A troca de uma ficha avisa: atualizar a conta em Painel › Sistemas › Pessoas (salvar de novo) para a Central usar o ID novo. Testes: src/lib/idPessoaAnteriores.test.ts e src/components/colaboradores/id-pessoa-ui.test.tsx.
  - Nota de 12/10/2026 (claude, ramo ids-anteriores; verificação independente do conserto, nenhuma regra nova do dono): o ID de HOJE de uma lápide (pessoa que saiu) também é de outra pessoa: cadastro novo com outro CPF de mesmo começo fica sem ID, com o aviso "já foi de outra pessoa", no upsert, no retrato, no preencher e no trocar; a mesma pessoa (mesmo CPF da lápide) recebe o ID de volta. Isto MUDA a regra anterior desta D-004 em que "outro CPF com o mesmo começo dá o mesmo ID" ao reviver a lápide. A lápide da PRÓPRIA linha conta igual: quando outra pessoa (outro CPF, ou sem CPF) ocupa a vaga de uma lápide que guarda ID ou IDs anteriores, o servidor guarda antes a lápide inteira numa linha apagada própria (`<id>.saiu-v<versão>`, campo `arquivadaDe`), no upsert e no mesmo retrato; o ID e a lista de quem saiu nunca se perdem e continuam na régua, e a pessoa nova não herda nada. A lista de IDs anteriores nunca traz o ID de hoje do próprio cadastro.
  - Nota de 12/10/2026 (claude, ramo ids-bloqueio; verificação do 0f3ef4d, nenhuma regra nova do dono): (1) cadastro gravado SEM ID porque o ID do CPF é ou foi de outra pessoa leva a marca `idPessoaBloqueado` com o motivo da régua ("id-de-outra-pessoa" ou "mesmo-cpf-com-ids-diferentes"; sem CPF não marca). Quem calcula o ID pelo CPF não calcula para ele: a tela (idQueVale, idDaPessoa, <Pessoa>), rh-programacao e rh-performance (_shared/programacao.ts, idDaFicha); o PCP passa a respeitar a marca na vez dele. Só o servidor escreve (envio sem o campo, ou com outro valor, não muda a gravada); some quando o cadastro ganha ID (trocar, preencher, devolverId); o retrato leva a do banco e marca quem entra sem ID com o CPF de outra pessoa. Não é sensível (é só o motivo, sem número). (2) Op `devolverId` (só admin, motivo, `mesmaPessoa: true`): devolve à mesma pessoa que voltou na mesma linha o ID guardado na linha de arquivo DESTA linha (nunca o de outra linha, nem o que é ou foi de outra pessoa), junta a lista, tira a marca e marca o arquivo com `devolvidoA` (ele sai da régua); botão "devolver ID" no selo da ficha marcada. (3) Quem volta em OUTRA linha com o mesmo CPF recebe o ID e a lista da lápide ou do arquivo do mesmo CPF (quando não há cadastro vivo do CPF). (4) O retrato deixa de fora o item com o id de uma linha de arquivo; a do banco fica como está. Testes: src/lib/idPessoaBloqueio.test.ts e src/components/colaboradores/id-pessoa-ui.test.tsx. Publicar juntas: sync, rh-programacao e rh-performance (mudou o _shared).
  - Nota de 12/10/2026 (claude, ramo ids-bloqueio; revisão do 80e7d8f, nenhuma regra nova do dono): (1) a ficha viva que continua sem ID ganha a marca quando a régua de hoje diz que o ID do CPF não é dela, no upsert (a salva antes da marca e a que teve o CPF corrigido para o começo de outra pessoa) e no "Gravar o ID nas fichas antigas" (os que pedem decisão ficam marcados na mesma confirmação); se a causa sumiu, a marca fica até o admin dar o ID, e o selo diz "sem ID: conferir" (só afirma o motivo quando uma ficha viva confirma). (2) devolverId só para o cadastro sem ID gravado e marcado (409 nos outros; repetir a devolução que não marcou o arquivo é a exceção); a op `arquivosDaLinha` (só admin) mostra no modal quem estava na linha (nome, CPF mascarado, ID). (3) A lápide sem ID gravado segura o ID do CPF dela (o PCP já usava o ID desde 29/09) e é guardada na linha de arquivo quando outra pessoa ocupa a vaga; a ficha marcada continua segurando o ID do CPF dela contra uma terceira pessoa, mas não contra a dona dele (herdado do mesmo CPF, anterior, devolvido). (4) O casamento de pagamento do ERP (mapaDeIds/acharPorIdNoTexto), a conferência com o Mubisys e os cadastros duplicados usam o ID que vale (gravado; os anteriores casam com a mesma pessoa; com a marca, nenhum ID pelo CPF; o CPF inteiro casa primeiro). Testes: src/lib/idPessoaRevisaoBloqueio.test.ts.
  - Nota de 12/10/2026 (claude, ramo ids-bloqueio; segunda revisão do 36a7427, nenhuma regra nova do dono): a ficha MARCADA não segura o ID do CPF contra ninguém (os donos se seguram sozinhos: o vivo, a lápide e os anteriores); a exceção "contra o dono" saiu, porque prendia o dono cujo direito vinha só do CPF. O trocar em cadastro sem ID gravado guarda nos anteriores o ID que valia (o do CPF, sem a marca), que o PCP já usava. A conferência com o Mubisys só casa por ID quando o ID é de uma ficha só (contando também o começo do CPF de quem não tem ID gravado). Testes: src/lib/idPessoaRevisao2.test.ts.
  - Nota de 12/10/2026 (claude, ramo ids-bloqueio; terceira revisão, do 3bd2741, nenhuma regra nova do dono): cadastro vivo SEM ID gravado e sem a marca que tem o CPF corrigido (upsert e retrato) segue esta D-004: o servidor grava como `idPessoa` o ID que valia no banco (o do CPF antigo), com carimbo; se esse ID for de outra pessoa pela régua, o cadastro fica sem ID, marcado, e o ID que valia vai para os anteriores dele (nunca 4xx). Quem tem o CPF antigo conta como a mesma pessoa. A lápide de contrato de freelancer segura o ID do CPF pela régua do PCP (idDoCadastroRH): o contrato só com CPF que confere, a ficha com os 11 dígitos. Testes: src/lib/idPessoaRevisao3.test.ts.
- D-005 · 07/09/2026 · ESCRITA EM PRODUÇÃO SÓ PELA TELA: o agente não grava dado no banco de produção (nem UPDATE, nem DELETE, nem lápide); toda correção de dado vira botão na tela, com a lista do que muda e a confirmação, e o dono clica: "a partir de hoje fazer via aplicativo". Leitura (SELECT) pode; migration de função só com o "pode publicar" do dono · fonte: conversa do dono com o Claude em 06 e 07/09/2026, registrada na memória do Claude (feedback_escrita_em_producao_so_pela_tela.md) · registrado pelo claude em 12/10/2026 · todo conserto de dado do RH (exemplos já no app: corrigir tipos de lançamento, corrigir automáticos da auditoria, desligar pessoas pelo último pagamento, puxar o ano do plano)

- D-006 · 15/10/2026 · Endomarketing dentro do RH, aproveitando cadastro e calendário existentes. Acesso: "so que acessa o rh". Publicação e ampliação pesquisada autorizadas: "ok subir o endomarketing na lateral mas pesquisar sobre endomarketing e adicionar mais acoes necessarias". Agenda respeita o escopo de pessoas já existente; planejamento e observações são internos ao ADMIN_RH. Modelos são sugestões, não ações cadastradas automaticamente · fonte: conversa desta implementação · registrado por codex · src/pages/Endomarketing.tsx e escopo endomarketing na sync.

- D-007 · 16/10/2026 · Modernizar a interface do RH conforme a auditoria e publicar junto das correções de feedback, matriz e SST. Autorização: “Aplicar a modernização da auditoria e publicar tudo”. Preservar registros, permissões, cálculos e documentos; retirar apenas o item Documentos e procedimentos da lateral. Calibração da matriz exige motivo e histórico, sem reescrever notas nem promoção. Nenhuma escrita de teste em produção · fonte: resposta direta do dono nesta conversa · registrado por codex.

- D-008 · 17/10/2026 · NPS em Pessoas com "Confidenciais, com resultados agrupados". Não exibir notas individuais a gestores. Fonte: resposta direta do dono; registrado por codex; plano docs/planos/2026-10-17-nps.md.

## Pendentes (NÃO valem como regra até o dono responder)

Quando o dono responder, a resposta vira uma D-NNN nova, com a frase dele, e a
pendente ganha `RESPONDIDA em AAAA-MM-DD por D-NNN`.

- P-001 (ramos) · aberta em 12/10/2026 por claude · Apagar da origem os ramos de docs/RAMOS.md marcados "apagar com o aval do dono" e "superado"? O `gh-pages` NÃO entra: é o site no ar.
- P-002 (GitHub) · aberta em 12/10/2026 por claude · Ligar no GitHub uma regra na main que exija o check Deploy? Do jeito que está, NÃO: o Deploy só roda com o commit já na main, e a regra recusaria todo push, até o da vez (a mesma nota da P-021 do PCP). Se o dono quiser essa trava, antes é preciso desenhar o caminho (fluxo por PR, que o verificar.yml já confere, ou um bypass para o dono).
- P-003 (publicação das functions) · aberta em 12/10/2026 por claude · Levar para o functions.yml do painel-impresilk, no job publicar-rh, a mesma trava que o PCP tem: publicar só a partir da main que é o último Deploy verde do RH, conferir a vez do RH no ramo (`node scripts/vez.cjs conferir origin/main..<ramo>`) e rodar `npm run verificar` (hoje roda lint, typecheck e `npm test`, sem os testes do protocolo nem o conferir:id)? É mudança no painel, com a vez de lá. Até lá, quem dispara confere à mão (AGENTS.md, seção 2).
- P-004 (dado real antigo) · aberta em 12/10/2026 por claude · Há nome real de pessoa em comentários antigos (ex.: scripts/conferir-id-nas-conferencias.mjs) e talvez em testes e documentos antigos. Varrer e trocar por fictício daqui para frente, ou também reescrever o histórico do git (como a P-023 do PCP)?

## D-009 · Entrevistas identificadas, acesso exclusivo do RH (17/10/2026)

O dono autorizou entrevistas individuais vinculadas ao cadastro da pessoa e restritas ao RH. Clima e eNPS continuam confidenciais e agrupados conforme D-008. A central deve organizar seleção, entrada/integração, acompanhamento/permanência, desenvolvimento/treinamento e saída. Candidatos usam o cadastro de recrutamento; colaboradores usam a chave da ficha e seu ID estável. Sem gerar nova ficha de pessoa. Sem envio automático de convites.

## D-010 · 17/10/2026 · Feedback & Pesquisas

O dono aprovou a central com chips de tela inteira, reaproveitamento dos feedbacks, clima e eNPS separados, entrevistas e individuais identificados restritos ao RH. Preservar IDs, históricos e cadastros. Pesquisa coletiva continua confidencial e agrupada, nunca eNPS individual. Fonte: pedido completo no chat. Registrado pelo Codex; plano em docs/planos/2026-10-17-feedback-pesquisas.md.

## D-011 · 17/10/2026 · Publicação da central

Após a prévia com Silk e emojis, o dono autorizou “subir”. Escopo: as cinco migrations, a função sync e a interface Feedback & Pesquisas já verificadas. Nenhum ciclo, convite, entrevista ou resposta real será criado automaticamente.

## D-012 · 24/10/2026 · Publicação das correções da auditoria e compactação

Após a prévia local dos dezesseis achados, o dono autorizou “subir”. Escopo: as correções de acessos, persistência, formulários e acessibilidade, a compactação de Treinamentos, Vagas e Colaboradores e a function sync correspondente. Preservar IDs, históricos e cadastros. Nenhuma migration ou escrita de teste em produção integra esta publicação. Fonte: resposta direta do dono nesta conversa; registrado pelo Codex.

## D-013 · 24/10/2026 · Prévia visual com relevo

O dono pediu melhoria de navegação e layout e esclareceu: “3d nos icones internos , e nos cartoes sompras e movimentos, e melhorias nas caixas de textos etc”. Aplicar relevo nos ícones, sombras e movimento suave nos controles interativos, melhorar campos e navegação e apresentar prévia local. Preservar dados, regras e permissões. A autorização de publicação D-012 se refere à rodada anterior; esta versão visual aguarda aprovação da prévia. Fonte: resposta direta do dono nesta conversa; registrado pelo Codex; plano docs/planos/2026-10-24-visual-3d-rh.md.

## D-014 · 24/10/2026 · Publicação do visual 3D aprovado

Depois de avaliar a prévia, o dono autorizou: “ficou bom pode publicar essa versão 3D do RH”. Publicar a implementação da D-013, incluindo ícones com relevo, sombras e movimentos, campos, busca e navegação acessíveis, temas e cache v18. Esta decisão encerra a espera por aprovação descrita na D-013. Sem migration, alteração de functions, mudança de permissões ou escrita de teste em dados reais. Fonte: resposta direta do dono nesta conversa; registrado pelo Codex.

## D-015 · 24/10/2026 · Privacidade do calendário RH

Confirmado pelo dono: avisos e dados do calendário operacional do RH são restritos ao perfil ADMIN_RH ativo. Acesso geral ao Painel ou calendário da empresa não concede acesso a esses dados. Autorizar no servidor antes de consultar e proteger menu/rota do RH. Validação com dados fictícios e publicação autorizadas. Mês do cabeçalho em branco para contraste.

- D-016 · 24/10/2026 · "corrige as notificações pra só quem tem acesso ao RH ver esses alertas, testa com o perfil do comercial e pode subir e conferir no site". Complementa D-015: alertas derivados no sino exclusivos de ADMIN_RH, inclusive com cache antigo e troca de sessão. Não revoga o acesso existente à própria ficha/documentos nem à gestão da equipe. Fonte: conversa do dono; registrado por codex. Aplicação: useNotificacoes e NotificacoesButton.

- D-017 · 24/10/2026 · Revogar acesso ao RH deve ocultar calendário e alertas com a tela aberta, sem recarga. Autorizados testes isolados e publicação. Sinal privado de mudança de perfil; suspender conteúdo até revalidar após sinal, queda de conexão e retorno à aba. Fonte: pedido direto do dono; registrado por codex. Complementa D-015 e D-016.

- D-018 · 24/10/2026 · Publicar a melhoria aprovada da aba Dados: "pode subir essas melhorias da aba Dados e conferir no site se os campos e os chips ficaram certos, mantendo os dados reais". Escopo: os 39 editores auditados, campos complementares, chips e proteções de edição descritos em docs/auditorias/2026-10-24-aba-dados.md; cache rh-v22. Conferência em produção sem salvar alterações de teste em cadastros reais. Sem migration ou alteração de functions. Fonte: pedido direto do dono; registrado por codex.

- D-019 · 24/10/2026 · “corrige pra ficha excluída sumir no outro acesso sem atualizar e sem reenviar os outros cadastros, testa na cópia isolada com dois acessos mantendo os dados reais e pode subir e conferir no site”. Exclusão individual com versão, aviso privado de mudança e preservação de rascunhos conflitantes. Autoriza publicação e teste isolado com dados fictícios; cadastros reais ficam preservados. Fonte: pedido direto do dono; registrado por codex. Plano: docs/planos/2026-10-24-exclusao-entre-acessos.md.

## D-020 · 24/10/2026 · Gravação local e conferência independente

O dono autorizou corrigir o aviso de gravação local, testar a exclusão em dois navegadores independentes primeiro na cópia isolada, publicar e conferir no site. Preservar cadastros reais; ensaio ao vivo restrito à ficha fictícia descartável já autorizado na D-019. Nenhuma limpeza geral de armazenamento. Fonte: pedido direto nesta conversa; registrado por codex; plano docs/planos/2026-10-24-gravacao-local.md.

## D-021 · 25/10/2026 · Exclusão sem espera do ciclo periódico

O dono pediu: “quero que a ficha excluída suma na hora no outro acesso, sem esperar esses 21 segundos, testa na cópia isolada com dois navegadores mantendo os dados reais e pode subir e conferir no site”. Complementa D-019 e D-020: aviso por evento e validação do recebimento entre navegadores independentes. Dados reais preservados; ensaio no site somente com ficha fictícia descartável. Fonte: pedido direto nesta conversa; registrado por codex; plano docs/planos/2026-10-25-exclusao-imediata.md.

## D-022 · 11/12/2026 · Importação diária da folha por API

O dono pediu “tem que ser todo dia” e confirmou “Sim, publicar e ativar a gravação diária” no chat do RH. Exceção à D-005 restrita à rotina no servidor. Às 5h de Brasília, consultar o Contas a Pagar do Mubisys em leitura, recuperar desde setembro de 2026 e registrar no RH apenas títulos baixados com vínculo seguro. A rotina guarda o antes e o depois para desfazer. Duplicidades e divergências ficam para conferência. A D-005 continua valendo para as demais correções, inclusive as manuais de folha. Implementação em rh-folha-mubi, nas migrações rh_folha_mubi e no Financeiro do RH. Registrado por Codex.

## D-023 · 11/12/2026 · Ampliar a reconciliação até agosto de 2026

O dono pediu atualizar os pagamentos e delimitou no chat “Atualizar só de agosto de 2026 em diante”. Substitui o mês inicial da D-022. Mantém as proteções e a leitura do ERP. Um título já ligado à mesma ficha pode receber o estado e a data real de baixa se número, competência, pessoa, tipo, valor e vencimento coincidirem. As demais informações e os meses anteriores ficam preservados. Aplicado na rotina rh-folha-mubi e no Financeiro do RH. Registrado por Codex.

## D-024 · 12/12/2026 · Adicionais e consulta anual do Mubisys

O dono autorizou no chat publicar a visão de 2026 e ampliar as gravações seguras para janeiro de 2026. Substitui o início da D-023. Mantém a leitura do ERP e a execução diária às 5h de Brasília, com as proteções e o histórico das D-022 e D-023. O total dos adicionais por data de baixa fica separado da folha por competência. A consulta de caixa não pode lançar uma despesa em uma ficha. Nas importações do primeiro semestre que já têm título do ERP sob a chave local da planilha, a confirmação exige também o código individual comprovado na rodada e a correspondência integral da D-023. Preserva a chave e o conteúdo original, acrescentando apenas estado e data da baixa. As demais correções continuam sujeitas à D-005. Registrado por Codex.

## D-025 · 12/12/2026 · Painel de ganhos e custos por pessoa

No chat do RH o dono pediu a evolução mensal, semestral e anual por colaborador, com salário, adicionais e custo com impostos. Confirmou “Sim, pode publicar o painel” após os testes. Aplicada no Financeiro do RH, aba Por pessoa. A mudança é de consulta e mantém os acessos existentes, os lançamentos e a rotina do Mubi das D-022 a D-024. Registro de Codex em [Painel individual](2026-12-12-painel-individual.md).

## D-026 · 12/12/2026 · Gravação e consulta financeira por competência

O dono confirmou no chat do RH “Sim, publicar a correção sem aplicar o lote”. A autorização cobre a publicação da gravação transacional, da prévia por ano e dos ajustes na consulta ao Mubisys. A aplicação em dados reais fica com o responsável na tela, após seleção e confirmação. Mantidas D-005 e D-024. Registro por Codex em `src/pages/Custos.tsx` e `docs/2026-12-12-gravacao-folha.md`.

## D-027 · 12/12/2026 · Vínculo para reservas na consulta financeira

Ao revisar a D-025 no chat do RH, o dono confirmou “Só calcular com CLT explícito e sinalizar os demais como ‘A confirmar’”. A ficha sem vínculo identificado ou com classificações conflitantes fica a confirmar, com reserva estimada zero. Vínculos explícitos de outros tipos mantêm seu rótulo e não geram a estimativa CLT. A classificação não altera baixas, salários ou a rotina diária. Aplicação no formulário do colaborador, no Financeiro do RH e em `src/lib/contratoFolha.ts`. Mantidas D-005 e D-022 a D-026. Registro de Codex em [Revisão do Financeiro por pessoa](2026-12-12-revisao-pessoa.md).

## D-028 · 12/12/2026 · Abertura automática do RH

No chat do RH, o dono aprovou a revisão do Financeiro por pessoa e pediu que a abertura dispense a conferência manual. Confirmou “Sim, publicar a abertura automática após os testes”. O Painel e o Financeiro mostram a cobertura, a última leitura e os pagamentos registrados da equipe. Comparações aguardam bases completas. A consulta reconhece o detalhamento de uma conta genérica já paga, preservando valores, vínculos e registros. Exceções permanecem disponíveis na área de importação. A rotina diária às 5h de Brasília e as proteções das D-005 e D-022 a D-027 permanecem. Aplicação em `src/pages/Painel.tsx`, `src/pages/Custos.tsx` e nos componentes de consulta financeira. Registro de Codex em [Auditoria de sincronização](2026-12-12-auditoria-sincronizacao.md).

## D-031 · 26/12/2026 · Caixa pelo plano de contas da empresa

O dono pediu a conciliação dos doze meses com o Mubisys e a publicação da correção. Referência por pagamento com corte, composição e histórico. A API acrescenta somente baixas posteriores em leituras completas. Não atribuir a diferença a pessoas. Complementa D-030, preserva D-005 para futuras gravações. Registro de Codex em [Conciliação anual](2026-12-26-conciliacao-anual.md).


## D-032 · 28/12/2026 · Navegação do RH no celular e no computador

“sem mudar nada do conteúdo só melhorar a navegação”. Aplicar o padrão de
aplicativo do painel aos dois formatos, mantendo conteúdos, ações e permissões.

Fonte no pedido do dono em conversa de 28/12/2026. Registro por Codex.
Aplicação em app-shell.tsx, visual-rh.css, Colaboradores.tsx e public/sw.js.

## D-033 · 31/12/2026 · Dashboards do Financeiro do RH

O dono autorizou no chat do RH “fazer todas essas melhorias no financeiro do rh sem perder nenhum dado, testar tudo e subir”. O painel analítico é adicional às consultas e ações existentes. Mantém a separação entre caixa e folha, as regras de acesso, as estimativas apenas para CLT confirmado e a rotina de importação atual. A autorização de publicação é específica para esta entrega.

Registro por Codex. Aplicação em Custos.tsx e components/custos/silk. Complementa D-031 e D-032.

## D-034 · 31/12/2026 · Aplicação de decisões individuais no Financeiro

A direção autorizou nesta conversa a publicação depois dos testes e a aplicação pela tela apenas dos vínculos já conferidos do questionário. A autorização vale para esse lote. Os demais itens aguardam a direção. Preservar a identidade das fichas, manter o vencimento quando a decisão tratar só da baixa e impedir que o mesmo pagamento seja incluído outra vez. Sem escrita no ERP ou ampliação de acesso. Mantidas D-005, D-024, D-026 e D-033.

Registro por Codex em Custos.tsx e revisaoDosTitulos.ts. Ver [Conferência individual](2026-12-31-conferencia-individual.md).

## D-035 · 31/12/2026 · Composição da folha e detalhamento dos adicionais

A direção pediu “essa parte ficar sempre em cima” e “o que tiver destrinchado e pra ficar” na conversa do Financeiro. O resumo mensal e as abas acompanham a rolagem. O gráfico diferencia pagamento e competência. Os adicionais do caixa mostram o detalhe disponível na tela e nas exportações sem alterar títulos. A autorização de publicação da D-033 abrangeu apenas a versão anterior.

Registro por Codex em [Resumo e composição](2026-12-31-resumo-composicao.md). Aplicação em Custos e componentes financeiros. Mantidas D-005, D-024, D-031, D-032 e D-034.

## D-036 · 31/12/2026 · Publicação do resumo, da composição e dos adicionais

A direção respondeu “subir” e “sim” à pergunta sobre publicar as duas melhorias do Financeiro. Esta autorização cobre a tela da D-035 e suas exportações. Não altera pagamentos, permissões ou a sincronização.

Registro por Codex. Aplicação em Custos e nos componentes financeiros da versão v45.

## D-037 · 31/12/2026 · Conferência de vínculos e verbas

A direção pediu controles preventivos no Financeiro e autorizou "Pode publicar os controles depois dos testes". A revisão dos vínculos exige consulta ao ERP e escolha por título. Nenhuma exclusão automática por igualdade de data e valor. Arquivar um vínculo pessoal de fornecedor preserva a origem e não cria rateio. Mantida D-005 para a confirmação de cada lote.

Registro por Codex em [Controles financeiros](2026-12-31-controles-financeiros.md).

## D-038 · 31/12/2026 · Consulta individual e composição dos adicionais

No Financeiro do RH, a direção autorizou “incluir o botão de custo recorrente no dashboard individual de cada funcionário testar tudo e subir sem perder nenhum dado”. Em seguida pediu “olhar no ano inteiro” e retirar o cartão genérico de adicionais em Todas as contas. A lista da equipe permanece disponível. A visão individual permite consultar períodos, comparar e abrir o cálculo. A visão executiva apresenta as verbas, valores a conferir e diferenças do plano, preservando a conta de origem para a conciliação.

Registro por Codex em [Painel individual e verbas do ano](2026-12-31-individual.md). Aplicação no Financeiro do RH, versão v47. A publicação desta interface mantém as regras de acesso e as decisões sobre gravações. Eventuais ajustes na contabilidade dependem de identificação e confirmação específicas.

## D-039 · 31/12/2026 · Abertura da conta de adicionais no caixa

A direção pediu para manter o valor da conta 2.1.14 em revisão, mostrar as sete categorias separadas e atualizar as referências do Mubi. A composição vem do plano financeiro por pagamento da D-031. As categorias detalham a conta e ficam fora da soma das contas principais. A mudança preserva os títulos, os pagamentos e as fichas.

Registro por Codex em [Categorias de adicionais no caixa](2026-12-31-categorias-caixa.md). Versão v48 do RH.

## D-040 · 01/01/2027 · Vínculo de freelancer pelo título já pago

A direção pediu “corrigir o rh pra vincular os pagamentos dos freelancers, sincronizar com o mubi” e “sem duplicar nada”. Atribuir a baixa do caixa à ficha do prestador após conferir a saída única. Preservar os pagamentos, a vigência e os acessos. Mantidas D-003 e D-005. Registro de Codex com base na conversa com a direção em [Competência e prestadores](2027-01-01-prestadores.md). Aplicação em Adicionais do ano.

## Pendência da entrega de 01/01/2027

- P-005 (publicação do Financeiro) · aberta por Codex em 01/01/2027 · Aguardar autorização para a migração e a tela de vínculos e comparação mensal.

## D-041 · 01/01/2027 · Publicação da versão 49

A direção autorizou “pode subir a v49 completa no servidor e na tela sincronizar com o mubi”. Encerra a P-005. A autorização abrange a migração de vínculos, a tela e a consulta de caixa. A auditoria preserva os títulos e os pagamentos. Mantida a D-005. Fonte desta decisão registrada por Codex na conversa de implantação do Financeiro do RH.

## D-042 · 02/01/2027 · Navegação do Financeiro do RH

A direção pediu para melhorar a navegação e a disposição das informações, preservando o conteúdo. Respondeu “SUBIR” à pergunta sobre a publicação da versão 50. A autorização abrange a interface do Financeiro do RH. Permanecem as regras de cálculo, acesso, identificação, gravação e sincronização.

Registro por Codex a partir da conversa da entrega. Aplicação em Custos e nos componentes financeiros. Ver [Navegação do Financeiro](2027-01-02-navegacao-financeira.md).
