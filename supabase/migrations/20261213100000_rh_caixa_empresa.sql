-- O caixa guarda a baixa da empresa independentemente da identificação de
-- quem recebeu. Uma página de caixa nunca chama a conciliação das fichas.
create table rh_folha.controle_caixa (
  mes text primary key check (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' and mes >= '2026-01'),
  ate date not null check (to_char(ate,'YYYY-MM')=mes),
  pessoal bigint not null, salario bigint not null, adiantamento bigint not null, adicionais bigint not null,
  sigilo text not null,
  check (least(pessoal,salario,adiantamento,adicionais)>=0 and salario+adiantamento+adicionais<=pessoal)
);
alter table rh_folha.controle_caixa enable row level security;
revoke all on rh_folha.controle_caixa from public, anon, authenticated, service_role;

create function rh_folha.marca_empresa() returns text language sql stable set search_path='' as $$
  select md5(jsonb_build_array(config->'empresaNome',config->'vinculosSocioConta')::text)
  from public.config_global where id
$$;
revoke all on function rh_folha.marca_empresa() from public, anon, authenticated;
grant execute on function rh_folha.marca_empresa() to service_role;

create or replace function rh_folha.referencia() returns text language sql stable set search_path='' as $$
 select md5(jsonb_build_array(
   (select jsonb_build_array(valor#>'{porColecao,colaboradores}',valor#>'{porColecao,planoContas}')
     from public.meta where chave='rev'),
   (select jsonb_build_array(config->'vinculosMubi',config->'vinculosMubiTitulo',
     config->'titulosForaRh',config->'vinculosSocioConta',config->'empresaNome') from public.config_global where id)
 )::text)
$$;

create function public.rh_caixa_entregar(p_execucao uuid,p_linhas jsonb,p_mais boolean,p_assinatura text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare
  f rh_folha.fila%rowtype; paginas_mes jsonb; movimentos jsonb; adicionais_mes jsonb; outras jsonb; empresas jsonb;
  fim date; copias int; verbas constant text[]:=array['comissao','extra','bonus','diaria','empreita','limpeza','viagem','direto','outra'];
begin
  select * into f from rh_folha.fila where estado='processando' and caixa and execucao=p_execucao
    and expira>clock_timestamp() for update;
  if not found then return false; end if;
  if p_mais is null or (p_mais and f.pagina>=40)
    or nullif(p_assinatura,'') is null or p_assinatura=any(f.paginas)
    then raise exception 'Página repetida ou inválida'; end if;
  if jsonb_typeof(p_linhas) is distinct from 'object' or p_linhas-array['movimentos','empresas']<>'{}'
    or jsonb_typeof(p_linhas->'movimentos') is distinct from 'array'
    or jsonb_typeof(p_linhas->'empresas') is distinct from 'object'
    or (p_linhas->'empresas')-array['propria','outra','ausente','numero','conflito']<>'{}'
    or not ((p_linhas->'empresas') ?& array['propria','outra','ausente','numero','conflito'])
    or exists(select from jsonb_each(p_linhas->'empresas') e where jsonb_typeof(e.value)<>'number'
       or e.value::text !~ '^[0-9]{1,4}$')
    then raise exception 'Resumo de empresa inválido'; end if;
  fim:=least(f.rodada,((f.competencia||'-01')::date + interval '1 month - 1 day')::date);
  if f.competencia<'2026-01' or exists(
    select from jsonb_array_elements(p_linhas->'movimentos') l where
      jsonb_typeof(l) is distinct from 'object'
      or (l-array['id','dia','vencimento','codigo','verba','centavos','dre'])<>'{}'::jsonb
      or jsonb_typeof(l->'id') is distinct from 'string' or coalesce(l->>'id','') !~ '^[0-9]{1,18}$'
      or jsonb_typeof(l->'codigo') is distinct from 'string'
      or case when l->>'verba'='externo' then l->>'codigo' !~ '^2\.(2\.1\.2|7\.5|8\.9\.1)(\.[0-9]+)*$'
         when l->>'verba'=any(verbas) then l->>'codigo' !~ '^2\.1\.(11|14)(\.[0-9]+)*$'
         when l->>'verba' in ('salario','adiantamento','ferias','decimo','rescisao','seguranca','fgts','inss','pessoal')
           then l->>'codigo' !~ '^2\.1(\.[0-9]+)*$' else true end
      or jsonb_typeof(l->'centavos') is distinct from 'number' or l->>'centavos' !~ '^-?[0-9]{1,14}$'
      or jsonb_typeof(l->'dre') is distinct from 'boolean'
      or coalesce(l->>'dia','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      or (l->>'dia')::date not between (f.competencia||'-01')::date and fim
      or (l->>'vencimento' is not null and l->>'vencimento' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
  ) then raise exception 'Movimento inválido'; end if;
  if f.referencia is distinct from rh_folha.referencia() then
    update rh_folha.fila set estado=case when reinicios>=2 then 'falha' else 'aguardando' end,
      reinicios=reinicios+1,pagina=1,paginas='{}',lote='[]',tentativas=0,execucao=null,expira=null,
      falha='cadastros',referencia=null where competencia=f.competencia;
    return false;
  end if;
  paginas_mes:=f.lote||jsonb_build_array(p_linhas);
  if p_mais then
    update rh_folha.fila set estado='aguardando',pagina=pagina+1,paginas=array_append(paginas,p_assinatura),
      lote=paginas_mes,tentativas=0,execucao=null,expira=null,falha=null where competencia=f.competencia;
    return true;
  end if;
  if exists(select from jsonb_array_elements(paginas_mes) p where not (p ? 'movimentos'))
    then raise exception 'Reiniciar a consulta da empresa'; end if;
  select jsonb_object_agg(chave, quantidade) into empresas from (
    select k.key chave, sum(k.value::int) quantidade from jsonb_array_elements(paginas_mes) p,
      lateral jsonb_each_text(p->'empresas') k group by k.key
  ) t;
  -- A função já somou as parcelas do mesmo dia. Uma cópia idêntica entre páginas
  -- conta uma vez. Em conflito, preservar a última leitura completa.
  select coalesce(jsonb_agg(distinct l),'[]'::jsonb),count(*)-count(distinct l)
    into movimentos,copias from jsonb_array_elements(paginas_mes) p, lateral jsonb_array_elements(p->'movimentos') l;
  if exists(select from jsonb_array_elements(movimentos) l group by l->>'id',l->>'dia' having count(*)>1)
    then raise exception 'Baixas divergentes para o mesmo título'; end if;
  select coalesce(jsonb_agg(l) filter(where l->>'verba'=any(verbas)),'[]'::jsonb),
         coalesce(jsonb_agg(l) filter(where not (l->>'verba'=any(verbas))),'[]'::jsonb)
    into adicionais_mes,outras from jsonb_array_elements(movimentos) l;
  -- Uma perda dos identificadores não substitui uma leitura completa anterior.
  if f.adicionais->>'sigilo'=rh_folha.marca_empresa() and (f.adicionais#>>'{empresas,propria}')::int>0 and
    ((empresas->>'propria')::int=0 or (empresas->>'ausente')::int+(empresas->>'conflito')::int+(empresas->>'numero')::int>0)
    then raise exception 'Empresa incompleta. Leitura anterior preservada'; end if;
  update rh_folha.fila set estado='concluida',lote='[]',execucao=null,expira=null,falha=null,
    concluida_em=clock_timestamp(),caixa=false,
    adicionais=jsonb_build_object('em',clock_timestamp(),'ate',fim,'linhas',adicionais_mes,'outras',outras,
      'empresas',empresas,'copias',copias,'sigilo',rh_folha.marca_empresa())
    where competencia=f.competencia;
  return true;
end $$;

revoke all on function public.rh_caixa_entregar(uuid,jsonb,boolean,text) from public,anon,authenticated;
grant execute on function public.rh_caixa_entregar(uuid,jsonb,boolean,text) to service_role;

-- O identificador da empresa e os vínculos societários fazem parte da
-- validade do recorte. Uma leitura anterior sem esse escopo não é reutilizada.
create or replace function public.rh_adicionais_ano(p_ano integer) returns jsonb
language sql stable security definer set search_path='' as $$
  with conflitos as materialized (
    select distinct p->>'titulo' titulo from rh_folha.fila f, lateral jsonb_array_elements(f.provas) p
    where p->>'titulo' is not null and p->>'conflito'='true'
  ), chave as (select rh_folha.marca_empresa() marca)
  select coalesce(jsonb_agg(jsonb_build_object('mes',f.competencia,'estado',f.estado,'rodada',f.rodada,
    'caixa',f.caixa,'controle',case when c.mes is not null then to_jsonb(c)-'sigilo'-'mes' end,
    'dados',case when f.adicionais->>'sigilo'=chave.marca and f.adicionais ? 'empresas'
      then (f.adicionais-'sigilo')||jsonb_build_object(
        'conflitos',(select coalesce(jsonb_agg(distinct l->>'id'),'[]'::jsonb)
          from jsonb_array_elements((f.adicionais->'linhas')||(f.adicionais->'outras')) l
          join conflitos cf on cf.titulo='mubi-'||(l->>'id'))) end) order by f.competencia),'[]'::jsonb)
  from rh_folha.fila f cross join chave
    left join rh_folha.controle_caixa c on c.mes=f.competencia and c.sigilo=chave.marca
  where p_ano>=2026 and left(f.competencia,4)=p_ano::text
    and exists(select from public.perfis where user_id=auth.uid() and perfil='ADMIN_RH' and ativo is not false)
$$;
revoke all on function public.rh_adicionais_ano(integer) from public,anon,service_role;
grant execute on function public.rh_adicionais_ano(integer) to authenticated;

-- Execução operacional, separada da migração de estrutura, só após publicar
-- o trabalhador. Chamadas restritas à manutenção da própria fila. Primeiro
-- o caixa. Reprocessar fichas somente com empresa identificada na leitura.
create function rh_folha.reler_ano(p_ano int, p_so_caixa boolean) returns void
language plpgsql security invoker set search_path='' as $$
declare hoje date:=((now() at time zone 'America/Sao_Paulo')-interval '5 hours')::date;
begin
  if p_ano is null or p_ano < 2026 or p_ano > extract(year from hoje) or p_so_caixa is null
    then raise exception 'Exercício inválido'; end if;
  perform pg_advisory_xact_lock(hashtextextended('rh:folha:diaria',0));
  if exists(select from rh_folha.fila where estado in ('enviada','processando','aguardando'))
    then raise exception 'Aguardar a consulta atual terminar'; end if;
  if not p_so_caixa and exists(select from rh_folha.fila
    where left(competencia,4)=p_ano::text and (
      estado<>'concluida' or rodada<>hoje or adicionais->>'sigilo' is distinct from rh_folha.marca_empresa()
      or coalesce((adicionais#>>'{empresas,propria}')::int,0)=0
      or (adicionais#>>'{empresas,ausente}')::int+(adicionais#>>'{empresas,conflito}')::int+
         (adicionais#>>'{empresas,numero}')::int>0))
    then raise exception 'Caixa sem empresa confirmada'; end if;
  update rh_folha.fila set rodada=hoje,estado='aguardando',pagina=1,tentativas=0,reinicios=0,
    referencia=null,paginas='{}',lote='[]',falha=null,requisicao=null,execucao=null,expira=null,chamada=null,
    caixa=p_so_caixa,consultar_caixa=true
    where left(competencia,4)=p_ano::text and competencia<=to_char(hoje,'YYYY-MM')
      and estado in ('concluida','falha');
  if not found then raise exception 'Sem meses para a consulta'; end if;
  perform rh_folha.disparar();
end $$;
revoke all on function rh_folha.reler_ano(int,boolean) from public,anon,authenticated,service_role;
