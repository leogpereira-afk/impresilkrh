// @vitest-environment node
// Banco efêmero, pessoas e títulos fictícios. O transporte nunca faz HTTP.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("processa uma página por autorização, fecha o mês inteiro e protege a revisão humana", async () => {
  const db = new PGlite();
  const migration = (s: string) => db.exec(readFileSync("supabase/migrations/" + s + ".sql", "utf8"));
  const um = async <T = string>(sql: string, args: unknown[] = []) =>
    (await db.query<{ x: T }>(sql, args)).rows[0]?.x;
  const autorizar = async () => {
    await db.exec("select rh_folha.disparar()");
    const token = await um("select chave x from envios order by n desc limit 1");
    const chamar = () => um("select public.rh_folha_reservar($1)->>'execucao' x", [token]);
    const execucao = await chamar();
    expect(execucao).toBeTruthy();
    expect(await chamar()).toBeNull();
    return execucao;
  };
  const entregar = (id: string, lote: unknown[], mais = false, assinatura = "pagina") =>
    um<boolean>("select public.rh_folha_entregar($1,$2::jsonb,$3,$4) x", [id, JSON.stringify(lote), mais, assinatura]);
  const pagamento = (id: string, valor: number) => ({
    idMubi: id, motivo: "seguro", pagamento: { idMubi: id, id: "mubi-" + id, competencia: "2026-09",
      colaboradorId: "ficticia", casadoPor: "id", tipo: "Salário", valor,
      dataPagamento: "2026-10-05", pagoEm: "2026-10-02", statusErp: "PAGO" },
  });
  const contar = (colecao: string) => um<number>("select count(*)::int x from registros where colecao=$1", [colecao]);
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create table registros(colecao text,id text,registro jsonb not null,atualizado_em timestamptz default now(),apagado boolean not null default false, primary key(colecao,id));
      create table meta(chave text primary key,valor jsonb not null,atualizado_em timestamptz default now());
      create table config_global(id boolean primary key default true,config jsonb,atualizado_em timestamptz default now());
      create table perfis(user_id text,perfil text,ativo boolean);
      create schema auth; create function auth.uid() returns text language sql as $$ select 'teste'::text $$;
      grant all on registros,meta,config_global to service_role;
      create schema net; create table envios(n serial primary key,chave text);
      create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds int)
        returns bigint language sql as $$ insert into public.envios(chave) values(headers->>'x-rh-folha') returning n::bigint $$;
      create schema cron; create table agenda(nome text,hora text);
      create function cron.schedule(text,text,text) returns void language sql as $$ insert into public.agenda values ($1,$2) $$;`);
    await migration("202609060001_integridade_rh");
    await migration("202609070001_reviver_lapide");
    await migration("20261212020000_rh_folha_mubi");
    await db.exec(`insert into registros(colecao,id,registro) values('colaboradores','ficticia','{"id":"ficticia"}');
      insert into config_global(config) values('{}');
      insert into rh_folha.fila(competencia,rodada) values('2026-09','2026-10-10');
      insert into perfis values ('teste','ADMIN_RH',false);`);
    expect(await um<boolean>("select has_function_privilege('authenticated','public.rh_folha_reservar(text)','EXECUTE') x")).toBe(false);
    expect(await um<boolean>("select has_schema_privilege('anon','rh_folha','USAGE') x")).toBe(false);
    expect(await um("select rh_folha_situacao() x")).toEqual([]);
    await db.exec("update perfis set ativo=true");
    expect(await um("select rh_folha_situacao() x")).toHaveLength(1);
    const primeiro = await autorizar();
    const a = pagamento("a", 14);
    const b = pagamento("b", 22);
    const pendente = pagamento("p", 31);
    const removido = pagamento("d", 44);
    const travado = pagamento("t", 49);
    const manual = pagamento("m", 55);
    for (const r of [{ ...pendente.pagamento, statusErp: "PENDENTE", pagoEm: null },
      { ...travado.pagamento, tipoTravado: true }, removido.pagamento,
      { ...manual.pagamento, manual: true, id: "feito-a-mao", idMubi: null }])
      await db.query("insert into registros(colecao,id,registro,apagado) values('pagamentos',$1,$2::jsonb,$3)",
        [r.id, JSON.stringify(r), r.id === "mubi-d"]);
    await db.exec("set role service_role");
    expect(await entregar(primeiro, [a, b], true)).toBe(true);
    expect(await entregar(primeiro, [a])).toBe(false);
    expect(await contar("pagamentos")).toBe(4);
    await db.exec("reset role");
    const segundo = await autorizar();
    await expect(entregar(segundo, [b])).rejects.toThrow(/repetida/);
    await db.exec("set role service_role");
    expect(await entregar(segundo, [b, manual, pendente, removido, travado, { motivo: "aberto", idMubi: "o" },
      { motivo: "revisar", idMubi: "r" }], false, "outra")).toBe(true);
    await db.exec("reset role");
    expect(await contar("pagamentos")).toBe(5);
    expect(await contar("recuperacoesFolha")).toBe(1);
    expect(await um("select jsonb_array_length(registro->'tocados') x from registros where colecao='recuperacoesFolha'")).toBe(2);
    expect(await um("select resumo x from rh_folha.fila")).toMatchObject({ gravados: 2, revisar: 6, abertos: 1, duplicados: 3, divergencias: 2 });
    expect(await um("select lote x from rh_folha.fila")).toEqual([]);
    expect(await um("select apagado x from registros where id='mubi-d'")).toBe(true);
    expect(await um("select registro->>'statusErp' x from registros where id='mubi-p'")).toBe("PAGO");
    const repetir = () => db.exec("update rh_folha.fila set estado='aguardando',pagina=1,paginas='{}',referencia=null,tentativas=0");
    await repetir();
    await entregar(await autorizar(), [a, pendente]);
    expect(await um("select resumo x from rh_folha.fila")).toMatchObject({ gravados: 0, iguais: 2 });
    expect(await contar("recuperacoesFolha")).toBe(1);
    await repetir();
    const atrasada = await autorizar();
    await db.exec("update rh_folha.fila set expira=now()-interval '1 minute'");
    const substituta = await autorizar();
    expect(await entregar(atrasada, [b])).toBe(false);
    await db.exec(`update config_global set config='{"titulosForaRh":["b"]}'`);
    expect(await entregar(substituta, [b])).toBe(false);
    expect(await contar("pagamentos")).toBe(5);
    for (let i = 0; i < 3; i++) await db.query("select rh_folha_falhou($1,'erp')", [await autorizar()]);
    expect(await um("select estado x from rh_folha.fila")).toBe("falha");
    await migration("20261212023000_rh_folha_mubi_agosto");
    await expect(db.query("select rh_folha.conciliar('2026-07','[]'::jsonb)")).rejects.toThrow(/fora do período/);
    const anterior = { ...pagamento("orig", 39).pagamento, competencia: "2026-08", dataPagamento: "2026-09-02",
      pagoEm: null, statusErp: null, descricao: "Texto informativo da ficha" };
    const baixado = { ...anterior, pagoEm: "2026-09-02", statusErp: "PAGO", casadoPor: "existente", descricao: "Outro texto" };
    await db.query("insert into registros(colecao,id,registro) values('pagamentos',$1,$2::jsonb)", [anterior.id, JSON.stringify(anterior)]);
    const conferir = (p: object) => um("select rh_folha.conciliar('2026-08',$1::jsonb) x",
      [JSON.stringify([{ idMubi: "orig", motivo: "seguro", pagamento: p }])]);
    expect(await conferir({ ...baixado, valor: 40 })).toMatchObject({ gravados: 0, divergencias: 1 });
    expect(await conferir({ ...baixado, tipo: "Outro" })).toMatchObject({ gravados: 0 });
    expect(await conferir(baixado)).toMatchObject({ gravados: 1, novos: 0, atualizados: 1 });
    expect(await conferir(baixado)).toMatchObject({ gravados: 0, iguais: 1 });
    expect(await um("select registro x from registros where id='mubi-orig'"))
      .toEqual({ ...anterior, pagoEm: "2026-09-02", statusErp: "PAGO" });
    const incerto = { ...baixado, idMubi: "faltou", id: "mubi-faltou", valor: 75 };
    const retido = await um("select rh_folha.conciliar('2026-08',$1::jsonb) x", [JSON.stringify([
      { motivo: "seguro", idMubi: "faltou", pagamento: incerto }, { motivo: "revisar", idMubi: "na", detalhe: "semVinculo" },
      { motivo: "revisar", idMubi: "nc", detalhe: "generico" }, { motivo: "revisar", idMubi: "nb", detalhe: "conta" }])]);
    expect(retido).toMatchObject({ revisar: 4, gravados: 0, vincular: 2, motivos: { semVinculo: 1, generico: 1, conta: 1 } });
    await migration("20261212020100_rh_folha_mubi_agenda");
    await db.exec("update rh_folha.fila set estado='concluida',chamada=null");
    await migration("20261212023100_rh_folha_mubi_reconferir");
    expect(await um("select min(competencia) x from rh_folha.fila")).toBe("2026-08");
    expect(await um("select count(*)::int x from rh_folha.fila where estado='enviada'")).toBe(1);
    await expect(migration("20261212023100_rh_folha_mubi_reconferir")).rejects.toThrow(/consulta atual/);
    await migration("20261212024000_rh_folha_mubi_codigos");
    await db.exec("update rh_folha.fila set estado='concluida',chamada=null");
    const codigo = "a".repeat(64);
    const rotulo = "b".repeat(64);
    const fonte = (id: string, data: string, valor: number) => ({
      codigo, rotulo, origemIndividual: true, motivo: "seguro", idMubi: id,
      pagamento: { ...baixado, id: "mubi-" + id, idMubi: id, valor, dataPagamento: data, pagoEm: data, casadoPor: "titulo" },
    });
    const x = fonte("base1", "2026-08-20", 45);
    const y = fonte("base2", "2026-08-25", 46);
    for (const l of [x,y])
      await db.query("insert into registros(colecao,id,registro) values('pagamentos',$1,$2::jsonb)", [l.pagamento.id, JSON.stringify(l.pagamento)]);
    await migration("20261212024100_rh_folha_mubi_vinculos");
    const mapa = () => um("select rh_folha.codigos_comprovados(rodada) x from rh_folha.fila where competencia='2026-08'");
    expect(await mapa()).toEqual({});
    const encerrar = async (lote: unknown[]) => {
      await db.exec("update rh_folha.fila set estado='aguardando',pagina=1,tentativas=0,referencia=null,paginas='{}',provas='[]',chamada=null where competencia='2026-08'");
      const token = await autorizar();
      await db.exec("set role service_role");
      expect(await entregar(token, lote)).toBe(true);
      await db.exec("reset role");
    };
    await encerrar([x]);
    expect(await mapa()).toEqual({});
    await encerrar([x,x]);
    expect(await mapa()).toEqual({});
    await encerrar([x,{ ...y, rotulo: "c".repeat(64) }]);
    expect(await mapa()).toEqual({});
    await encerrar([x,y,{ ...y, motivo: "revisar", detalhe: "conflito" }]);
    expect(await mapa()).toEqual({});
    await encerrar([x,y]);
    expect(await mapa()).toMatchObject({ [codigo]: { ficha: "ficticia", rotulo } });
    const novo = { ...pagamento("porcodigo", 93), porCodigo: true, codigo, rotulo };
    const proximo = await autorizar();
    await db.exec("update registros set registro=registro||'{\"manual\":true}'::jsonb where id='mubi-base1'");
    expect(await mapa()).toEqual({});
    await entregar(proximo,[novo]);
    expect(await um("select count(*)::int x from registros where id='mubi-porcodigo'")).toBe(0);
    await db.exec("update registros set registro=registro-'manual' where id='mubi-base1'");
    await encerrar([x,y]);
    await db.exec("update rh_folha.fila set estado='aguardando',pagina=1,tentativas=0,paginas='{}',referencia=null where competencia='2026-09'");
    const autorizada = await autorizar();
    expect(await entregar(autorizada, [novo])).toBe(true);
    expect(await um("select count(*)::int x from registros where id='mubi-porcodigo'")).toBe(1);
    expect(await um("select has_function_privilege('authenticated','rh_folha.codigos_comprovados(date)','execute') x")).toBe(false);
    // O algoritmo usa provas da própria rodada, mesmo sem pendência na base.
    await migration("20261212024500_rh_folha_mubi_base_diaria");
    await migration("20261212032200_rh_folha_mubi_cobertura");
    expect(await um("select has_function_privilege('authenticated','rh_folha.provas_do_mes(text,jsonb)','execute') x")).toBe(false);
    await db.exec("update rh_folha.fila set estado='concluida',chamada=null,provas='[]'");
    await migration("20261212032300_rh_folha_mubi_revisao");
    await entregar(await autorizar(), []);
    const par = (id: string, dia: string, valor: number) => ({
      ...fonte(id, dia, valor), pagamento: { ...fonte(id, dia, valor).pagamento, competencia: "2026-09", casadoPor: "id" },
    });
    const p1 = par("prim", "2026-09-22", 66);
    const p2 = par("seg", "2026-10-03", 67);
    for (const linha of [p1,p2]) await db.query("insert into registros(colecao,id,registro) values('pagamentos',$1,$2::jsonb)",
      [linha.pagamento.id, JSON.stringify(linha.pagamento)]);
    const set = async (lote: unknown[]) => {
      await db.exec("update rh_folha.fila set estado='aguardando',tentativas=0,chamada=null,referencia=null,provas='[]' where competencia='2026-09'");
      const token = await autorizar();
      await db.exec("set role service_role");
      expect(await entregar(token, lote)).toBe(true);
      await db.exec("reset role");
    };
    await set([p1,{ ...p2, porCodigo: true }]);
    expect(await mapa()).toEqual({});
    await set([p1,{ ...p2, pagamento: { ...p2.pagamento, casadoPor: "vinculo" } }]);
    expect(await mapa()).toEqual({});
    await set([p1,p2]);
    expect(await mapa()).toMatchObject({ [codigo]: { ficha: "ficticia", rotulo } });
    await db.exec("update registros set registro=registro||'{\"casadoPor\":\"titulo\"}'::jsonb where id='mubi-seg'");
    const manualTitulo = { ...p2, pagamento: { ...p2.pagamento, casadoPor: "titulo" } };
    await set([p1,manualTitulo]);
    expect(await mapa()).toEqual({});
    await db.exec("update config_global set config='{\"vinculosMubiTitulo\":{\"seg\":\"ficticia\"}}'");
    await set([p1,manualTitulo]);
    expect(await mapa()).toMatchObject({ [codigo]: { ficha: "ficticia", rotulo } });
    await db.exec("update config_global set config='{}'");
    expect(await mapa()).toEqual({});
    await db.exec(`update rh_folha.fila set estado='concluida',rodada='2026-08-01',
      chamada=null,execucao=null,resumo='{"abertos":0,"vincular":0}';
      select rh_folha.iniciar()`);
    expect(await um("select competencia x from rh_folha.fila where estado='enviada'")).toBe("2026-08");
    expect(await um("select min(competencia) x from rh_folha.fila")).toBe("2026-08");
    const enviosAntes = await um("select count(*) x from envios");
    await db.exec("select rh_folha.iniciar()");
    expect(await um("select count(*) x from envios")).toBe(enviosAntes);
    expect(await um("select hora x from agenda where nome='rh-folha-mubi-diaria'")).toBe("0 8 * * *");

    await db.exec("reset role; update rh_folha.fila set estado='concluida',chamada=null,execucao=null");
    await migration("20261212104000_rh_adicionais_anuais");
    await expect(db.query("select rh_folha.conciliar('2025-12','[]')")).rejects.toThrow(/período/);
    await migration("20261212104100_rh_adicionais_agenda");
    expect(await um("select competencia x from rh_folha.fila where estado='enviada'")).toBe("2026-01");
    const janeiro = {...pagamento("jan",34).pagamento,competencia:"2026-01",dataPagamento:"2026-01-20",pagoEm:"2026-01-21"};
    const jan = {idMubi:"jan",motivo:"seguro",pagamento:janeiro};
    const nota = {id:"51",verba:"bonus",codigo:"2.1.14.6",centavos:3400,dia:"2026-01-21",
      vencimento:"2026-01-20",dre:true};
    const caixa = (id: string, linhas: unknown[], mais=false, pag="p1") =>
      um<boolean>("select rh_adicionais_entregar($1,$2::jsonb,$3,$4) x",[id,JSON.stringify(linhas),mais,pag]);
    expect(await um("select has_function_privilege('anon','public.rh_adicionais_ano(integer)','EXECUTE') x")).toBe(false);
    expect(await um("select has_function_privilege('authenticated','public.rh_adicionais_entregar(uuid,jsonb,boolean,text)','EXECUTE') x")).toBe(false);
    const reservaJan=await autorizar();
    await db.exec("set role service_role");
    expect(await caixa(reservaJan,[nota])).toBe(false);
    expect(await entregar(reservaJan,[jan])).toBe(true);
    await db.exec("reset role");
    expect(await um("select estado x from rh_folha.fila where competencia='2026-01'")).toBe("enviada");
    const consultaJan=await autorizar();
    const gravacoes=await contar("pagamentos");
    expect(await um("select caixa x from rh_folha.fila where competencia='2026-01'")).toBe(true);
    await db.exec("set role service_role");
    expect(await entregar(consultaJan,[jan])).toBe(false);
    await expect(caixa(consultaJan,[{...nota,nome:"omitido"}])).rejects.toThrow(/inválido/);
    await expect(caixa(consultaJan,[{...nota,codigo:"2.14.6"}])).rejects.toThrow(/inválido/);
    await expect(caixa(consultaJan,[{...nota,dia:"2026-02-01"}])).rejects.toThrow(/inválido/);
    expect(await caixa(consultaJan,[nota],true)).toBe(true);
    expect(await caixa(consultaJan,[nota])).toBe(false);
    await db.exec("reset role");
    const lista = () => um("select rh_adicionais_ano(2026) x");
    expect((await lista())?.[0]).toMatchObject({dados:null});
    const prox=await autorizar();
    await expect(caixa(prox,[nota],false,"p2")).rejects.toThrow(/repetida/);
    expect(await caixa(prox,[],false,"p2")).toBe(true);
    expect((await lista())?.[0]).toMatchObject({estado:"concluida",dados:{linhas:[nota]}});
    expect(await contar("pagamentos")).toBe(gravacoes);
    expect(await um("select competencia x from rh_folha.fila where estado='enviada'")).toBe("2026-02");
    expect(await um("select resumo->>'novos' x from rh_folha.fila where competencia='2026-01'")).toBe("1");
    expect(await um("select rh_folha.conciliar('2026-01',$1::jsonb)->>'iguais' x",[JSON.stringify([jan])])).toBe("1");
    expect(await um("select rh_folha.conciliar('2026-01',$1::jsonb)->>'divergencias' x",
      [JSON.stringify([{...jan,pagamento:{...janeiro,valor:35}}])])).toBe("1");
    await db.exec("update perfis set ativo=false");
    expect(await lista()).toEqual([]);
    await db.exec("update perfis set ativo=true,perfil='GESTOR'");
    expect(await lista()).toEqual([]);
    await db.exec("update perfis set perfil='ADMIN_RH'; update config_global set config='{ \"vinculosSocioConta\":{} }'");
    expect((await lista())?.[0]).toMatchObject({dados:null});

    await db.exec("update rh_folha.fila set estado='concluida',chamada=null,execucao=null,caixa=false,provas='[]'");
    await migration("20261212105700_rh_adicionais_importacoes");
    await db.exec("update rh_folha.fila set estado='aguardando' where competencia in ('2026-08','2026-01')");
    await db.exec("select rh_folha.disparar()");
    expect(await um("select competencia x from rh_folha.fila where estado='enviada'")).toBe("2026-08");
    await db.exec("update rh_folha.fila set estado='concluida',chamada=null,execucao=null");
    // Os títulos históricos não servem para comprovar sua própria origem.
    await db.exec(`update rh_folha.fila set referencia=rh_folha.referencia(),
      rodada=((now() at time zone 'America/Sao_Paulo')-interval '5 hours')::date`);
    await db.query("update rh_folha.fila set provas=rh_folha.provas_do_mes(competencia,$1::jsonb) where competencia='2026-08'",
      [JSON.stringify([x,y])]);
    expect(await mapa()).toMatchObject({ [codigo]: { ficha: "ficticia", rotulo } });
    await migration("20261212105800_rh_adicionais_reconferir");
    expect(await um("select competencia x from rh_folha.fila where estado='enviada'")).toBe("2026-01");
    const migrado = (id: string, n: number) => ({
      legado: id, idMubi: String(n), codigo, rotulo, origemIndividual:true, porCodigo:true, motivo:"seguro",
      pagamento:{...janeiro,id:"mubi-"+n,idMubi:String(n),casadoPor:"vinculo",valor:n,descricao:"Sem alteração"},
    });
    const validos = [migrado("pg_mig_1",71),migrado("pg_up_abc_1",72)];
    const excluidos = [migrado("pg_man_1",73),{...migrado("pg_mig_4",74),porCodigo:false},
      {...migrado("pg_mig_5",75),rotulo:"c".repeat(64)},migrado("pg_mig_6",76),migrado("pg_mig_7",77),
      migrado("pg_mig_8",78),migrado("pg_mig_9",79),migrado("pg_mig_10",80)];
    for (const l of [...validos,...excluidos]) {
      if (l.idMubi==="80") continue;
      const anterior = {...l.pagamento,id:l.legado,statusErp:undefined,pagoEm:undefined,casadoPor:undefined,
        descricao:"Texto original",manual:l.idMubi==="76",tipoTravado:l.idMubi==="77",
        valor:l.idMubi==="78" ? 3 : l.pagamento.valor};
      await db.query("insert into registros(colecao,id,registro) values('pagamentos',$1,$2::jsonb)",[l.legado,JSON.stringify(anterior)]);
      if (l.idMubi==="79") await db.query("insert into registros(colecao,id,registro) values('pagamentos','repetido',$1::jsonb)",[JSON.stringify(anterior)]);
    }
    const quantidade = await contar("pagamentos");
    const exec = await autorizar();
    await db.exec("set role service_role");
    expect(await entregar(exec,[...validos,...excluidos])).toBe(true);
    await db.exec("reset role");
    expect(await contar("pagamentos")).toBe(quantidade);
    expect(await um("select resumo->>'atualizados' x from rh_folha.fila where competencia='2026-01'")).toBe("2");
    for (const l of validos) expect(await um("select registro x from registros where id=$1",[l.legado]))
      .toMatchObject({id:l.legado,idMubi:l.idMubi,pagoEm:janeiro.pagoEm,statusErp:"PAGO",descricao:"Texto original"});
    for (const l of excluidos) expect(await um("select coalesce(registro->>'statusErp','') x from registros where id=$1",[l.legado]) || "").toBe("");
    expect(await um("select count(*)::int x from registros where colecao='recuperacoesFolha' and registro->'tocados' @> '[{\"id\":\"pg_mig_1\"}]'")).toBe(1);
    expect(await um("select rh_folha.conciliar('2026-01',$1::jsonb)->>'iguais' x",[JSON.stringify(validos)])).toBe("2");

    await db.exec("update rh_folha.fila set estado='concluida',caixa=false,chamada=null,execucao=null,lote='[]'; update config_global set config='{\"empresaNome\":\"Fictícia\"}'");
    await migration("20261213100000_rh_caixa_empresa");
    expect(await um("select has_table_privilege('authenticated','rh_folha.controle_caixa','SELECT') x")).toBe(false);
    expect(await um("select has_function_privilege('authenticated','public.rh_caixa_entregar(uuid,jsonb,boolean,text)','EXECUTE') x")).toBe(false);
    await db.exec(`insert into rh_folha.controle_caixa values ('2026-01','2026-01-31',9000,4000,1000,3400,rh_folha.marca_empresa());
      update rh_folha.fila set estado='aguardando',caixa=true,rodada='2026-01-31',pagina=1,
        referencia=null,paginas='{}',tentativas=0 where competencia='2026-01'`);
    const enviarCaixa=(id:string,movimentos:unknown[],mais=false,pag='a')=>
      um<boolean>("select rh_caixa_entregar($1,$2::jsonb,$3,$4) x",[id,JSON.stringify({movimentos,
        empresas:{propria:movimentos.length,outra:0,ausente:0,numero:0,conflito:0}}),mais,pag]);
    const sal={...nota,id:"37",centavos:4000,codigo:"2.1.4",verba:"salario"};
    const reservaCaixa=await autorizar();
    await db.exec("set role service_role");
    await expect(enviarCaixa(reservaCaixa,[{...sal,nome:"omitido"}])).rejects.toThrow(/inválido/);
    await expect(enviarCaixa(reservaCaixa,[{...sal,codigo:"2.14.2"}])).rejects.toThrow(/inválido/);
    await expect(enviarCaixa(reservaCaixa,[{...sal,dia:"2026-02-01"}])).rejects.toThrow(/inválido/);
    expect(await enviarCaixa(reservaCaixa,[nota,sal],true)).toBe(true);
    expect(await enviarCaixa(reservaCaixa,[nota,sal],true)).toBe(false);
    await db.exec("reset role");
    expect((await lista())?.[0]).toMatchObject({dados:null,controle:{pessoal:9000}});
    const seguinte=await autorizar();
    await db.exec("set role service_role");
    await expect(enviarCaixa(seguinte,[sal])).rejects.toThrow(/repetida/);
    await expect(enviarCaixa(seguinte,[{...sal,centavos:1}],false,"b")).rejects.toThrow(/divergentes/);
    expect(await enviarCaixa(seguinte,[sal],false,"b")).toBe(true);
    await db.exec("reset role");
    expect((await lista())?.[0]).toMatchObject({estado:"concluida",dados:{linhas:[nota],outras:[sal],copias:1}});
    await migration("20261226131500_rh_relatorio_caixa");
    expect(await um("select has_function_privilege('anon','public.rh_confirmar_relatorio_caixa(date,jsonb,bigint)','EXECUTE') x")).toBe(false);
    expect(await um("select has_table_privilege('authenticated','rh_folha.historico_controle','SELECT') x")).toBe(false);
    const lerControle=()=>um<Record<string, unknown>>("select rh_adicionais_ano(2026)->0->'controle' x");
    const contas={"2.1.4":4100,"2.1.5":1500,"2.1.14":3400,"2.1.2":100};
    const ref={mes:"2026-01",ate:"2026-01-31",pessoal:9100,contas,anterior:await lerControle()};
    const confirmar=(linha:typeof ref & { categorias?: unknown },total=9100)=>um("select rh_confirmar_relatorio_caixa($1::date,$2::jsonb,$3::bigint) x",
      [linha.ate,JSON.stringify([linha]),total]);
    await expect(confirmar(ref,9101)).rejects.toThrow(/acumulado/);
    expect(await lerControle()).toEqual(ref.anterior);
    await expect(confirmar({...ref,pessoal:9101})).rejects.toThrow(/mês/);
    await expect(confirmar({...ref,ate:"2026-01-25"})).rejects.toThrow(/empresa/);
    await expect(confirmar({...ref,contas:{...contas,"2.14.1":0} as typeof contas})).rejects.toThrow(/inválidas/);
    await db.exec("update perfis set ativo=false");
    await expect(confirmar(ref)).rejects.toThrow(/restrito/);
    await db.exec("update perfis set ativo=true");
    await db.exec("set role authenticated");
    expect(await confirmar(ref)).toBe(1);
    await expect(confirmar(ref)).rejects.toThrow(/alterada/);
    const atual=await lerControle();
    expect(atual).toMatchObject({pessoal:9100,salario:4100,adiantamento:1500,adicionais:3400,contas});
    expect(await confirmar({...ref,anterior:atual})).toBe(0);
    await db.exec("reset role");
    expect(await um("select count(*)::int x from rh_folha.historico_controle")).toBe(1);
    expect(await contar("pagamentos")).toBe(quantidade);

    // A migração não altera nem recria o histórico anterior. Todos os valores são fictícios.
    const historico = () => um<number>("select count(*)::int x from rh_folha.historico_controle");
    const migrarCategorias = () => migration("20261231230000_rh_categorias_caixa");
    const previaLegada = { ...ref, anterior: atual };
    await migrarCategorias();
    expect(await lerControle()).toEqual({ ...atual, categorias: null });
    expect(await um("select novo x from rh_folha.historico_controle")).toEqual(atual);
    expect(await um("select has_function_privilege('anon','public.rh_confirmar_relatorio_caixa(date,jsonb,bigint)','EXECUTE') x")).toBe(false);
    expect(await um("select has_function_privilege('service_role','public.rh_confirmar_relatorio_caixa(date,jsonb,bigint)','EXECUTE') x")).toBe(false);
    expect(await um("select has_column_privilege('authenticated','rh_folha.controle_caixa','categorias','UPDATE') x")).toBe(false);
    const categorias = { "2.1.14.1": 100, "2.1.14.2": 200, "2.1.14.3": 0, "2.1.14.4": 1100,
      "2.1.14.5": 300, "2.1.14.6": 1500, "2.1.14.7": 200 };
    const completa = { ...previaLegada, categorias };
    await db.exec("update perfis set ativo=false");
    await expect(confirmar(completa)).rejects.toMatchObject({ code: "42501" });
    await db.exec("update perfis set ativo=true; set role authenticated");
    expect(await confirmar(previaLegada)).toBe(0);
    expect(await confirmar({ ...ref, anterior: await lerControle() })).toBe(0);

    // Mesmo com soma idêntica, uma chave fora das sete ou um tipo incorreto invalida o mês.
    const parcial = { ...categorias, "2.1.14.3": undefined };
    for (const invalida of [null, [], {}, parcial, { ...parcial, "2.1.14.03": 0 }, { ...categorias, "2.1.14.8": 0 },
      { ...categorias, "2.1.14.2": -1, "2.1.14.1": 301 }, { ...categorias, "2.1.14.3": 0.5, "2.1.14.1": 99.5 },
      ...["0", false, null, {}, [], 1e13].map(v => ({ ...categorias, "2.1.14.3": v }))]) {
      await expect(confirmar({ ...completa, categorias: invalida })).rejects.toThrow(/Categorias de adicionais inválidas/);
    }
    await expect(confirmar({ ...completa, categorias: { ...categorias, "2.1.14.3": 1 } })).rejects.toThrow(/soma das categorias/);
    await expect(confirmar(completa, 9101)).rejects.toThrow(/acumulado/);
    expect(await lerControle()).toEqual({ ...atual, categorias: null });
    await db.exec("reset role");
    expect(await historico()).toBe(1);

    // Duas prévias abertas sobre a mesma referência. O PGlite serializa as chamadas.
    const concorrente = { ...categorias, "2.1.14.1": 99, "2.1.14.2": 201 };
    await db.exec("set role authenticated");
    const resultados = await Promise.allSettled([
      confirmar(completa), confirmar({ ...completa, categorias: concorrente }),
    ]);
    expect(resultados).toEqual(expect.arrayContaining([
      { status: "fulfilled", value: 1 },
      { status: "rejected", reason: expect.objectContaining({ code: "40001" }) },
    ]));
    const salvo = await lerControle();
    expect([categorias, concorrente]).toContainEqual(salvo.categorias);
    expect(salvo).toMatchObject({ ...atual, adicionais: 3400, pessoal: 9100 });
    expect(await confirmar({ ...ref, anterior: salvo, categorias: salvo.categorias })).toBe(0);
    await expect(confirmar(previaLegada)).rejects.toMatchObject({ code: "40001" });
    await expect(confirmar({ ...ref, anterior: salvo })).rejects.toThrow(/sete categorias/);
    await expect(confirmar({ ...ref, anterior: salvo, categorias: null })).rejects.toThrow(/inválidas/);
    expect(await lerControle()).toEqual(salvo);
    await db.exec("reset role");
    await migrarCategorias();
    expect(await lerControle()).toEqual(salvo);
    expect(await historico()).toBe(2);
    expect(await um("select jsonb_build_object('antes',anterior,'depois',novo) x from rh_folha.historico_controle where novo->'categorias' is not null"))
      .toEqual({ antes: { ...atual, categorias: null }, depois: salvo });

    // Segunda competência sem registro prévio. Zero confirmado é diferente de ausência.
    await db.exec(`update rh_folha.fila set adicionais=jsonb_build_object('sigilo',rh_folha.marca_empresa(),
      'empresas','{}'::jsonb,'linhas','[]'::jsonb,'outras','[]'::jsonb) where competencia='2026-02'`);
    const zeros = Object.fromEntries(Object.keys(categorias).map(c => [c, 0]));
    const fevereiro = { mes: "2026-02", ate: "2026-02-28", pessoal: 5700, anterior: null,
      contas: { ...contas, "2.1.14": 0 }, categorias: zeros };
    const lerFevereiro = () => um<Record<string, unknown>>("select rh_adicionais_ano(2026)->1->'controle' x");
    const doisMeses = (primeira: object, segunda: object) => um<number>(
      "select rh_confirmar_relatorio_caixa('2026-02-28',$1::jsonb,14800) x",
      [JSON.stringify([primeira, segunda])]);
    const mantida = { ...ref, anterior: salvo, categorias: salvo.categorias };
    expect(await doisMeses(mantida, fevereiro)).toBe(1);
    const segundoMes = await lerFevereiro();
    expect(segundoMes).toMatchObject({ adicionais: 0, categorias: zeros });
    expect(await doisMeses(mantida, { ...fevereiro, anterior: segundoMes })).toBe(0);
    const revisada = { ...mantida, categorias: { ...categorias, "2.1.14.1": 80, "2.1.14.2": 220 } };
    await expect(doisMeses(revisada, { ...fevereiro, anterior: segundoMes, categorias: undefined })).rejects.toThrow(/sete categorias/);
    expect(await lerControle()).toEqual(salvo);
    expect(await historico()).toBe(3);
    expect(await confirmar(revisada)).toBe(1);
    await expect(confirmar(mantida)).rejects.toMatchObject({ code: "40001" });
    expect(await um("select anterior x from rh_folha.historico_controle where novo->'categorias'=$1::jsonb",
      [JSON.stringify(revisada.categorias)])).toEqual(salvo);
    expect(await historico()).toBe(4);
    expect(await contar("pagamentos")).toBe(quantidade);

    await db.exec("update perfis set perfil='GESTOR'");
    expect(await lista()).toEqual([]);
    await db.exec("update perfis set perfil='ADMIN_RH'; update config_global set config='{}'");
    expect((await lista())?.[0]).toMatchObject({dados:null,controle:null});
    await db.exec("update rh_folha.fila set estado='concluida',execucao=null,chamada=null,caixa=false");
    await expect(db.exec("select rh_folha.reler_ano(2026,false)")).rejects.toThrow(/empresa confirmada/);
    await db.exec("select rh_folha.reler_ano(2026,true)");
    expect(await um("select bool_and(caixa) x from rh_folha.fila where left(competencia,4)='2026'")).toBe(true);
    await expect(db.exec("select rh_folha.reler_ano(2026,true)")).rejects.toThrow(/Aguardar/);
    expect(await contar("pagamentos")).toBe(quantidade);
  } finally { await db.close(); }
}, 30000);
