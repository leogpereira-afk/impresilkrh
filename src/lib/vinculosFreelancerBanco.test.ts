// @vitest-environment node
// Dados fictícios e banco em memória. Nenhum acesso externo.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("vincula a saída uma vez, respeita permissões e mantém a folha intacta", async () => {
  const idTeste = String(123).padStart(6, "0");
  const db = new PGlite();
  const get = async (sql: string) => (await db.query<{ x: unknown }>(sql)).rows[0]?.x;
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create function auth.uid() returns text language sql as $$ select 'teste'::text $$;
      create table perfis(user_id text, perfil text, ativo boolean);
      insert into perfis values ('teste','GESTOR',true);
      create table config_global(id boolean,config jsonb); insert into config_global values(true,'{}');
      create table registros(colecao text,id text,registro jsonb,apagado boolean default false);
      create schema rh_folha;
      create function rh_folha.marca_empresa() returns text language sql as $$ select 'teste'::text $$;
      create table rh_folha.controle_caixa(mes text,sigilo text);
      create table rh_folha.fila(competencia text,estado text,rodada date,caixa boolean,provas jsonb,
        adicionais jsonb,concluida_em timestamptz);
      create table pedidos(ano int, caixa boolean);
      create function rh_folha.reler_ano(int,boolean) returns void language sql as $$
        insert into public.pedidos values ($1,$2) $$;
      insert into registros(colecao,id,registro) values('freelancers','ficticio',
        '{"idPessoa":"${idTeste}","nome":"Freelancer teste","contratoInicio":"2026-05-01","contratoFim":"2026-05-31"}');
      insert into rh_folha.fila values('2026-02','concluida',((now() at time zone 'America/Sao_Paulo')-interval '5 hours')::date,
       false,'[]','{"sigilo":"teste","ate":"2026-02-28","empresas":{"propria":3,"ausente":0,"conflito":0,"numero":0},"outras":[],
       "linhas":[{"id":"91","codigo":"2.1.14.2","verba":"outra","dia":"2026-02-04","vencimento":"2026-02-03","centavos":1200},
                 {"id":"92","codigo":"2.1.14.2","verba":"outra","dia":"2026-02-04","vencimento":"2026-02-04","centavos":1200},
                 {"id":"93","codigo":"2.1.14.2","verba":"outra","dia":"2026-02-05","vencimento":"2026-02-05","centavos":1200}]}',null);
    `);
    await db.exec(readFileSync("supabase/migrations/20270101220000_rh_vinculos_freelancer.sql","utf8"));
    const link = (id="91", dia="04", vence="03", ref="banco_abc", historico=true, valor=1200) =>
      get(`select public.rh_vincular_freelancer('${id}','ficticio','${idTeste}','2026-02-${dia}',
         '2026-02-${vence}','2.1.14.2',${valor},'${ref}',${historico}) x`);
    const consulta = () => get("select public.rh_adicionais_ano(2026) x");
    const sincronizar = () => db.exec("select public.rh_sincronizar_caixa(2026)");
    expect(await get("select has_table_privilege('authenticated','rh_folha.vinculos_freelancer','SELECT') x")).toBe(false);
    await db.exec("set role anon");
    await expect(link()).rejects.toThrow(/permission denied/);
    await db.exec("set role authenticated");
    await expect(link()).rejects.toThrow(/restrito/);
    await expect(sincronizar()).rejects.toThrow(/restrito/);
    expect(await consulta()).toEqual([]);
    await db.exec("reset role; update perfis set perfil='ADMIN_RH';set role authenticated");
    await sincronizar();
    await expect(link("91","04","03","banco_abc",false)).rejects.toThrow(/vigência/);
    await expect(link("91","04","03","banco_abc",true,1201)).rejects.toThrow(/divergente/);
    expect(await link()).toBe("gravado");
    expect(await link()).toBe("existente");
    await expect(link("92","04","04","banco_def")).rejects.toThrow(/utilizado/);
    await expect(link("93","05","05","BANCO_ABC")).rejects.toThrow(/utilizado/);
    expect(await consulta()).toMatchObject([{dados:{freelancers:{"91":{contrato:"ficticio",historico:true,valido:true}}}}]);
    await db.exec("reset role");
    expect(await get("select bool_and(caixa) x from pedidos")).toBe(true);
    expect(await get("select count(*)::int x from registros where colecao='pagamentos'")).toBe(0);
    expect(await get("select count(*)::int x from rh_folha.vinculos_freelancer")).toBe(1);
    await expect(db.exec(`insert into registros(colecao,id,registro)
        values('pagamentos','mubi-91','{}')`)).rejects.toThrow(/vinculado/);
    await expect(db.exec(`insert into registros(colecao,id,registro)
        values('pagamentos','manual','{"idMubi":"91"}')`)).rejects.toThrow(/vinculado/);
    await db.exec(`insert into registros(colecao,id,registro) values('pagamentos','outro','{"idMubi":"93"}')`);
    await expect(db.exec(`update registros set registro='{"idMubi":"91"}' where id='outro'`)).rejects.toThrow(/vinculado/);
    await expect(link("93","05","05","banco_xyz")).rejects.toThrow(/pagamento/);
    await db.exec("update registros set apagado=true where colecao='freelancers'");
    expect(await consulta()).toMatchObject([{dados:{freelancers:{"91":{valido:false}}}}]);
    await db.exec("update perfis set ativo=false");
    expect(await consulta()).toEqual([]);
    await expect(link()).rejects.toThrow(/restrito/);
  } finally { await db.close(); }
}, 30000);
