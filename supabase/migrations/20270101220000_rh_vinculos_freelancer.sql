-- O vínculo é uma referência à saída já existente. Não gera pagamento nem acesso.
create table rh_folha.vinculos_freelancer (
  titulo text primary key,
  contrato text not null,
  pessoa text not null,
  marca text not null,
  dia date not null,
  vencimento date not null,
  codigo text not null,
  centavos bigint not null check (centavos > 0),
  comprovante bytea unique not null,
  historico boolean not null,
  autor text not null,
  registrado_em timestamptz not null default now(),
  unique (pessoa, dia, centavos),
  unique (pessoa, vencimento, centavos)
);
alter table rh_folha.vinculos_freelancer enable row level security;
revoke all on rh_folha.vinculos_freelancer from public,anon,authenticated,service_role;

-- A gravação da folha também confere o vínculo. Tanto a importação quanto a
-- correção manual podem identificar o título pelo id antigo ou por idMubi.
create function rh_folha.proteger_baixa_freelancer()
returns trigger language plpgsql security definer set search_path='' as $$
declare t text;
begin
  for t in select distinct x from unnest(array[
      new.registro->>'idMubi',substring(new.id from '^mubi-([0-9]+)$'),
      substring(new.registro->>'id' from '^mubi-([0-9]+)$')
    ]) x where x ~ '^[1-9][0-9]{0,17}$' order by x loop
    perform pg_advisory_xact_lock(hashtextextended('rh:baixa:'||t,0));
    if exists(select from rh_folha.vinculos_freelancer where titulo=t) then
      raise exception 'Título já vinculado a freelancer. Confira a baixa antes de importar na folha.';
    end if;
  end loop;
  return new;
end $$;
revoke all on function rh_folha.proteger_baixa_freelancer() from public,anon,authenticated,service_role;
create trigger rh_proteger_baixa_freelancer before insert or update on public.registros
  for each row when (new.colecao='pagamentos' and not new.apagado)
  execute function rh_folha.proteger_baixa_freelancer();

-- Apenas a consulta de caixa. Não dispara a conciliação da folha por vencimento.
create function public.rh_sincronizar_caixa(p_ano integer)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not exists (select from public.perfis where user_id=auth.uid()
      and perfil='ADMIN_RH' and ativo is true) then
    raise exception 'Acesso restrito' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('rh:folha:diaria',0));
  if exists (select from rh_folha.fila where left(competencia,4)=p_ano::text
      and concluida_em > now()-interval '5 minutes') then
    raise exception 'Aguarde cinco minutos após a leitura anterior';
  end if;
  perform rh_folha.reler_ano(p_ano,true);
end $$;
revoke all on function public.rh_sincronizar_caixa(integer) from public,anon,authenticated,service_role;
grant execute on function public.rh_sincronizar_caixa(integer) to authenticated;

create function public.rh_vincular_freelancer(
  p_titulo text, p_contrato text, p_pessoa text, p_dia date, p_vencimento date,
  p_codigo text, p_centavos bigint, p_referencia text, p_historico boolean
) returns text language plpgsql security definer set search_path='' as $$
declare
  hoje date:=((now() at time zone 'America/Sao_Paulo')-interval '5 hours')::date;
  marca_atual text;
  cadastro jsonb;
  cfg jsonb;
  movimento jsonb;
  recibo bytea;
  fora boolean;
  repetido rh_folha.vinculos_freelancer%rowtype;
begin
  if auth.uid() is null or not exists(select from public.perfis where user_id=auth.uid()
      and perfil='ADMIN_RH' and ativo is true) then
    raise exception 'Acesso restrito' using errcode='42501';
  end if;
  if coalesce(p_titulo,'') !~ '^[1-9][0-9]{0,17}$' or coalesce(p_pessoa,'') !~ '^[0-9]{6}$'
     or p_contrato is null or length(p_contrato) not between 1 and 140
     or p_dia is null or p_dia > hoje or p_vencimento is null or p_historico is null
     or p_codigo is null or p_codigo not in ('2.1.14.1','2.1.14.2')
     or coalesce(p_centavos,0)<=0 or coalesce(p_referencia,'') !~ '^[a-zA-Z0-9_-]{8,80}$' then
    raise exception 'Confira título, ficha e comprovante';
  end if;
  recibo:=sha256(convert_to(upper(p_referencia),'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('rh:folha:diaria',0));
  perform pg_advisory_xact_lock(hashtextextended('rh:baixa:'||p_titulo,0));
  select config into cfg from public.config_global where id for share;
  marca_atual:=rh_folha.marca_empresa();
  if marca_atual is null or (cfg->'titulosForaRh') ? p_titulo
    or (cfg->'vinculosMubiTitulo') ? p_titulo then
    raise exception 'Título fora do RH ou já apontado';
  end if;
  select registro into cadastro from public.registros where colecao='freelancers'
    and id=p_contrato and not apagado and registro->>'idPessoa'=p_pessoa
    and coalesce(registro->>'idPessoaBloqueado','')='' for share;
  if cadastro is null or nullif(btrim(cadastro->>'nome'),'') is null or exists(
    select from public.registros r where r.colecao in ('freelancers','colaboradores') and not r.apagado
    and r.registro->>'idPessoa'=p_pessoa
    and (r.colecao='freelancers' and r.id<>p_contrato or r.colecao='colaboradores'
      and (nullif(regexp_replace(cadastro->>'cpf','[^0-9]','','g'),'') is null
       or regexp_replace(r.registro->>'cpf','[^0-9]','','g') is distinct from regexp_replace(cadastro->>'cpf','[^0-9]','','g')))) then
    raise exception 'Ficha ausente ou identificação ambígua';
  end if;
  fora:=not coalesce(p_dia between nullif(cadastro->>'contratoInicio','')::date
                                  and nullif(cadastro->>'contratoFim','')::date,false);
  if fora and not p_historico then raise exception 'Confirme a prestação fora da vigência'; end if;
  select l into movimento from rh_folha.fila f,
    lateral jsonb_array_elements(f.adicionais->'linhas') l
    where f.competencia=to_char(p_dia,'YYYY-MM') and f.estado='concluida' and f.rodada=hoje
      and f.adicionais->>'sigilo'=marca_atual and (f.adicionais->>'ate')::date >= p_dia
      and (f.adicionais#>>'{empresas,propria}')::int>0
      and (f.adicionais#>>'{empresas,ausente}')::int=0 and (f.adicionais#>>'{empresas,numero}')::int=0
      and (f.adicionais#>>'{empresas,conflito}')::int=0
      and l->>'id'=p_titulo and l->>'dia'=p_dia::text and l->>'vencimento'=p_vencimento::text
      and l->>'codigo'=p_codigo and (l->>'centavos')::bigint=p_centavos
      and l->>'verba' in ('outra',case when p_codigo='2.1.14.2' then 'empreita' else 'diaria' end);
  if movimento is null or (select count(*) from rh_folha.fila f,
      lateral jsonb_array_elements(coalesce(f.adicionais->'linhas','[]')||coalesce(f.adicionais->'outras','[]')) l
      where l->>'id'=p_titulo)<>1 or exists(select from rh_folha.fila f,
      lateral jsonb_array_elements(f.provas) p where p->>'titulo'='mubi-'||p_titulo and p->>'conflito'='true')
    then raise exception 'Leitura desatualizada, baixa repetida ou divergente'; end if;
  if exists(select from public.registros p where p.colecao='pagamentos' and
    (p.registro->>'idMubi'=p_titulo or p.id='mubi-'||p_titulo or p.registro->>'id'='mubi-'||p_titulo or
     (not p.apagado and round((p.registro->>'valor')::numeric*100)=p_centavos
      and (p.registro->>'pagoEm'=p_dia::text or p.registro->>'dataPagamento'=p_vencimento::text)
      and exists(select from public.registros c where c.colecao='colaboradores'
       and c.id=p.registro->>'colaboradorId' and (c.registro->>'idPessoa'=p_pessoa or c.id=cadastro->>'exColaboradorId')))))
    then raise exception 'Já há um pagamento ou um título equivalente no RH'; end if;
  select * into repetido from rh_folha.vinculos_freelancer where titulo=p_titulo;
  if found then
    if repetido.contrato=p_contrato and repetido.pessoa=p_pessoa and repetido.dia=p_dia
      and repetido.vencimento=p_vencimento and repetido.centavos=p_centavos and repetido.codigo=p_codigo
      and repetido.marca=marca_atual and repetido.comprovante=recibo then return 'existente'; end if;
    raise exception 'Este título já possui outro vínculo';
  end if;
  insert into rh_folha.vinculos_freelancer(titulo,contrato,pessoa,marca,dia,vencimento,codigo,
    centavos,comprovante,historico,autor)
    values(p_titulo,p_contrato,p_pessoa,marca_atual,p_dia,p_vencimento,p_codigo,
    p_centavos,recibo,fora,auth.uid()::text);
  return 'gravado';
exception when unique_violation then
  raise exception 'Comprovante, pagamento ou título já utilizado';
end $$;
revoke all on function public.rh_vincular_freelancer(text,text,text,date,date,text,bigint,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.rh_vincular_freelancer(text,text,text,date,date,text,bigint,text,boolean) to authenticated;

-- Mesmo contrato de leitura do caixa. Só a referência é acrescentada à baixa
-- exata. Sem nome, CPF, recibo ou identificação de pessoa na configuração.
CREATE OR REPLACE FUNCTION public.rh_adicionais_ano(p_ano integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with conflitos as materialized (
    select distinct p->>'titulo' titulo from rh_folha.fila f, lateral jsonb_array_elements(f.provas) p
    where p->>'titulo' is not null and p->>'conflito'='true'
  ), chave as (select rh_folha.marca_empresa() marca)
  select coalesce(jsonb_agg(jsonb_build_object('mes',f.competencia,'estado',f.estado,'rodada',f.rodada,
    'caixa',f.caixa,'controle',case when c.mes is not null then to_jsonb(c)-'sigilo'-'mes' end,
    'dados',case when f.adicionais->>'sigilo'=chave.marca and f.adicionais ? 'empresas'
      then (f.adicionais-'sigilo')||jsonb_build_object(
         'freelancers', (select coalesce(jsonb_object_agg(v.titulo,
            jsonb_build_object('contrato',v.contrato,'historico',v.historico,
              'dia',v.dia,'codigo',v.codigo,'centavos',v.centavos,'vencimento',v.vencimento,
              'valido', cfre.id is not null and not exists(select from public.registros pg
                where pg.colecao='pagamentos' and (pg.registro->>'idMubi'=v.titulo or pg.id='mubi-'||v.titulo or pg.registro->>'id'='mubi-'||v.titulo))
                and not exists(select from public.config_global g where g.id and
                  ((g.config->'titulosForaRh') ? v.titulo or (g.config->'vinculosMubiTitulo') ? v.titulo))
            )), '{}'::jsonb)
          from rh_folha.vinculos_freelancer v
          left join public.registros cfre on cfre.colecao='freelancers' and cfre.id=v.contrato and not cfre.apagado
            and cfre.registro->>'idPessoa'=v.pessoa and coalesce(cfre.registro->>'idPessoaBloqueado','')=''
          where v.marca=chave.marca and to_char(v.dia,'YYYY-MM')=f.competencia
            and exists(select from public.perfis pf where pf.user_id=auth.uid() and pf.perfil='ADMIN_RH' and pf.ativo is true)),
        'conflitos',(select coalesce(jsonb_agg(distinct l->>'id'),'[]'::jsonb)
          from jsonb_array_elements((f.adicionais->'linhas')||(f.adicionais->'outras')) l
          join conflitos cf on cf.titulo='mubi-'||(l->>'id'))) end) order by f.competencia),'[]'::jsonb)
  from rh_folha.fila f cross join chave
    left join rh_folha.controle_caixa c on c.mes=f.competencia and c.sigilo=chave.marca
  where p_ano>=2026 and left(f.competencia,4)=p_ano::text
    and exists(select from public.perfis where user_id=auth.uid() and perfil='ADMIN_RH' and ativo is not false)
$function$
;
revoke all on function public.rh_adicionais_ano(integer) from public,anon,service_role;
grant execute on function public.rh_adicionais_ano(integer) to authenticated;
