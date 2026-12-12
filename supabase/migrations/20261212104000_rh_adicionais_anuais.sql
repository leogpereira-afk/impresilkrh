-- D-024. A consulta de caixa usa uma reserva própria depois da folha.
-- Só a primeira fase pode gravar pagamentos. A segunda conserva o último
-- mês completo em caso de indisponibilidade ou página repetida.
alter table rh_folha.fila
  add column consultar_caixa boolean not null default false,
  add column caixa boolean not null default false,
  add column adicionais jsonb;

-- Mantém a confirmação por identidade, a proteção a edições e o histórico.
-- Os meses recuperados não servem para aprender novos códigos de pessoas.
create or replace function rh_folha.conciliar(mes text, linhas jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare item record; existente public.registros%rowtype; novo jsonb; anterior jsonb; tocados jsonb:='[]';
  resposta jsonb; retrato text; gravados int:=0; conferir int:=0; iguais int:=0; abertos int:=0;
  novos int:=0; detalhes jsonb; origens jsonb; existentes int:=0;
  ignorados int:=0; divergencias int:=0; duplicados int:=0;
begin
  if mes is null or mes !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or mes<'2026-01' or mes>to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM')
    then raise exception 'Competência fora do período autorizado'; end if;
  -- Somente contadores. Mesmo o resumo dos motivos é reservado à gestão do RH.
  select coalesce(jsonb_object_agg(motivo,n),'{}'::jsonb) into detalhes from (
    select l->>'detalhe' motivo,count(*) n from jsonb_array_elements(linhas) l
    where l->>'motivo'='revisar' and l->>'detalhe' in
      ('identificador','estado','conta','valor','data','cnpj','conflito','generico','semVinculo')
    group by 1) x;
  select jsonb_build_object('individuais',count(*) filter(where l->>'origemIndividual'='true'),
    'comCodigo',count(*) filter(where l->>'temCodigo'='true'),
    'comCpf',count(*) filter(where l->>'temCpf'='true')) into origens
    from jsonb_array_elements(linhas) l;
  for item in
    select l->>'idMubi' titulo,l->>'motivo' motivo,l->'pagamento' pagamento,
      count(*) over (partition by l->>'idMubi') repeticoes,
      count(*) over (partition by l#>>'{pagamento,colaboradorId}',l#>'{pagamento,valor}',l#>>'{pagamento,dataPagamento}') semelhantes
    from jsonb_array_elements(linhas) l
  loop
    if item.motivo='excluido' then ignorados:=ignorados+1; continue; end if;
    if item.motivo='aberto' and not exists(select from public.registros where colecao='pagamentos' and not apagado
      and registro->>'idMubi'=item.titulo and coalesce(registro->>'statusErp','') not in ('PENDENTE','ABERTO','EM ABERTO','VENCIDO','A PAGAR'))
      then abertos:=abertos+1; continue; end if;
    novo:=item.pagamento;
    if item.motivo is distinct from 'seguro' or novo is null or novo->>'competencia' is distinct from mes
      or item.titulo is null or novo->>'idMubi' is distinct from item.titulo
      or novo->>'id' is distinct from ('mubi-'||item.titulo)
      or coalesce(novo->>'casadoPor','') not in ('cpf','titulo','vinculo','id','existente')
      or coalesce(novo->>'statusErp','') !~ '^(PAG[OA]|QUITAD[OA]|BAIXAD[OA]|LIQUIDAD[OA]|COMPENSAD[OA])$'
      or coalesce((novo->>'valor')::numeric,0)<=0 or novo->>'pagoEm' is null
      or (novo->>'pagoEm')::date > (now() at time zone 'America/Sao_Paulo')::date
      or (novo->>'dataPagamento') is null
      or (novo->>'dataPagamento')::date not between (mes||'-16')::date and ((mes||'-15')::date+interval '1 month')::date
      or not exists(select from public.registros where colecao='colaboradores' and not apagado and id=novo->>'colaboradorId'
        and not (registro ? 'idPessoaBloqueado' and registro->>'idPessoaBloqueado' is not null)
        and (registro->>'ehDirecao') is distinct from 'true' and (registro->>'statusId') is distinct from 'direcao')
      then conferir:=conferir+1; continue; end if;
    if item.repeticoes>1 or item.semelhantes>1 or exists(
      select from public.registros r where r.colecao='pagamentos' and r.id<>novo->>'id'
      and (r.registro->>'idMubi'=item.titulo or
        (r.registro->>'colaboradorId'=novo->>'colaboradorId' and r.registro->>'competencia'=mes
         and r.registro->'valor'=novo->'valor'
         and (r.registro->>'dataPagamento'=novo->>'dataPagamento' or r.registro->>'pagoEm'=novo->>'pagoEm'
           or r.registro->>'dataPagamento'=novo->>'pagoEm' or coalesce(r.registro->>'idMubi','')=''))))
      then duplicados:=duplicados+1; continue; end if;
    select * into existente from public.registros where colecao='pagamentos' and id=novo->>'id';
    anterior:=existente.registro;
    if found then
      if existente.apagado or anterior->>'manual'='true' or anterior->>'tipoTravado'='true'
        or not (anterior @> jsonb_build_object('idMubi',item.titulo,'colaboradorId',novo->>'colaboradorId',
          'competencia',mes,'dataPagamento',novo->>'dataPagamento','valor',novo->'valor','tipo',novo->>'tipo'))
        then divergencias:=divergencias+1; continue; end if;
      if anterior->>'statusErp'=novo->>'statusErp' and anterior->>'pagoEm'=novo->>'pagoEm'
        then iguais:=iguais+1; continue; end if;
      if coalesce(anterior->>'statusErp','') not in ('','PENDENTE','EM ABERTO','ABERTO','VENCIDO','A PAGAR')
        or anterior->>'pagoEm' is not null
        then divergencias:=divergencias+1; continue; end if;
      -- Uma baixa de título já registrado só muda o estado e a data real.
      novo:=anterior||jsonb_build_object('statusErp',novo->>'statusErp','pagoEm',novo->>'pagoEm');
      existentes:=existentes+1;
    elsif novo->>'casadoPor'='existente' then
      -- O vínculo só vale para o registro que ainda existe na mesma ficha.
      divergencias:=divergencias+1; continue;
    else
      novos:=novos+1;
    end if;
    resposta:=public.rh_gravar_seguro('pagamentos',novo->>'id',novo,coalesce(existente.rh_versao,0),null,false);
    if resposta->>'ok' is distinct from 'true' then raise exception 'Conflito na folha'; end if;
    gravados:=gravados+1;
    tocados:=tocados||jsonb_build_array(jsonb_build_object('id',novo->>'id','antes',anterior,'depois',novo));
  end loop;
  if gravados>0 then
    retrato:='diaria-'||gen_random_uuid()::text;
    resposta:=public.rh_gravar_seguro('recuperacoesFolha',retrato,jsonb_build_object('id',retrato,'em',clock_timestamp(),
      'competencias',jsonb_build_array(mes),'rotulo','Atualização diária do Mubisys','tocados',tocados),0,null,false);
    if resposta->>'ok' is distinct from 'true' then raise exception 'Falhou o registro para desfazer'; end if;
  end if;
  return jsonb_build_object('novos',novos,'atualizados',existentes,'motivos',detalhes,'origens',origens,
    'vincular',coalesce((detalhes->>'generico')::int,0)+coalesce((detalhes->>'semVinculo')::int,0),
    'gravados',gravados,'iguais',iguais,'abertos',abertos,'ignorados',ignorados,
    'revisar',conferir+duplicados+divergencias,'duplicados',duplicados,'divergencias',divergencias);
end $$;


create or replace function public.rh_folha_reservar(p_chamada text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare f rh_folha.fila%rowtype;
begin
  update rh_folha.fila set estado='processando', chamada=null,execucao=gen_random_uuid(),
    referencia=coalesce(referencia,rh_folha.referencia()), expira=clock_timestamp()+interval '150 seconds'
    where estado='enviada' and expira>clock_timestamp() and chamada=sha256(convert_to(p_chamada,'UTF8'))
    returning * into f;
  if not found then return null; end if;
  return jsonb_build_object('competencia',f.competencia,'page',f.pagina,'execucao',f.execucao,'hoje',f.rodada,
    'caixa',f.caixa,'codigos',case when not f.caixa and f.competencia>'2026-08' then rh_folha.codigos_comprovados(f.rodada) else '{}'::jsonb end);
end $$;

create or replace function public.rh_folha_entregar(p_execucao uuid,p_linhas jsonb,p_mais boolean,p_assinatura text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare f rh_folha.fila%rowtype; lote_completo jsonb; resultado jsonb; codigos jsonb; evidencias jsonb:='[]';
begin
  select * into f from rh_folha.fila where estado='processando' and not caixa and execucao=p_execucao
    and expira>clock_timestamp() for update;
  if not found then return false; end if;
  if jsonb_typeof(p_linhas) is distinct from 'array' or p_mais is null or (p_mais and f.pagina>=40)
    or nullif(p_assinatura,'') is null or p_assinatura=any(f.paginas)
    then raise exception 'Página repetida ou inválida'; end if;
  lote_completo:=f.lote||p_linhas;
  if p_mais then
    update rh_folha.fila set estado='aguardando',pagina=pagina+1,paginas=array_append(paginas,p_assinatura),
      lote=lote_completo,tentativas=0,execucao=null,expira=null,falha=null where competencia=f.competencia;
    return true;
  end if;
  -- Nenhum bloqueio durante a chamada HTTP. Esta seção também protege
  -- contra um lançamento manual que surja entre a comparação e a gravação.
  lock table public.registros in share row exclusive mode;
  lock table public.config_global in share mode;
  if f.referencia is distinct from rh_folha.referencia() then
    update rh_folha.fila set estado=case when reinicios>=2 then 'falha' else 'aguardando' end,
      reinicios=reinicios+1,pagina=1,paginas='{}',lote='[]',tentativas=0,execucao=null,expira=null,
      falha='cadastros',referencia=null where competencia=f.competencia;
    return false;
  end if;
  evidencias:=rh_folha.provas_do_mes(f.competencia,lote_completo);
  -- Revalidar na mesma transação da gravação. Uma edição da ficha
  -- ou de qualquer comprovante faz a identificação voltar à conferência.
  codigos:=case when f.competencia>'2026-08' then rh_folha.codigos_comprovados(f.rodada) else '{}'::jsonb end;
  select coalesce(jsonb_agg(case when l->>'porCodigo'='true' and l->>'motivo'='seguro'
    and (codigos->(l->>'codigo') is null
      or codigos->(l->>'codigo')->>'ficha' is distinct from l#>>'{pagamento,colaboradorId}'
      or codigos->(l->>'codigo')->>'rotulo' is distinct from l->>'rotulo')
    then (l-'pagamento')||jsonb_build_object('motivo','revisar','detalhe','conflito') else l end),'[]'::jsonb)
    into lote_completo from jsonb_array_elements(lote_completo) l;
  resultado:=rh_folha.conciliar(f.competencia,lote_completo)||jsonb_build_object(
    'codigosSemVinculo',(select count(distinct v->>'codigo') from jsonb_array_elements(evidencias) v where v->>'semVinculo'='true'),
    'codigosVerificados',(select count(*) from jsonb_object_keys(codigos)),
    'titulosComCodigo',(select count(*) from jsonb_array_elements(lote_completo) l where l->>'porCodigo'='true' and l->>'motivo'='seguro'));
  update rh_folha.fila set estado=case when consultar_caixa then 'aguardando' else 'concluida' end,
    caixa=consultar_caixa,pagina=1,paginas='{}',tentativas=0,
    lote='[]',provas=evidencias,resumo=resultado,execucao=null,expira=null,
    falha=null,concluida_em=clock_timestamp() where competencia=f.competencia;
  return true;
end $$;

revoke all on function public.rh_folha_reservar(text),public.rh_folha_entregar(uuid,jsonb,boolean,text) from public,anon,authenticated;
grant execute on function public.rh_folha_reservar(text),public.rh_folha_entregar(uuid,jsonb,boolean,text) to service_role;



-- Linhas limitadas a número de título, verba, conta, datas e centavos.
-- Não persistir a resposta do ERP, dados de pessoa ou texto livre.
create function public.rh_adicionais_entregar(p_execucao uuid,p_linhas jsonb,p_mais boolean,p_assinatura text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare
  f rh_folha.fila%rowtype; lote_completo jsonb; fim date;
begin
  select * into f from rh_folha.fila where estado='processando' and caixa and execucao=p_execucao
    and expira>clock_timestamp() for update;
  if not found then return false; end if;
  if jsonb_typeof(p_linhas) is distinct from 'array' or p_mais is null or (p_mais and f.pagina>=40)
    or nullif(p_assinatura,'') is null or p_assinatura=any(f.paginas) then
    raise exception 'Página repetida ou inválida';
  end if;
  fim:=least(f.rodada,((f.competencia||'-01')::date + interval '1 month - 1 day')::date);
  if f.competencia<'2026-01' or exists(
    select from jsonb_array_elements(p_linhas) l where
      jsonb_typeof(l) is distinct from 'object'
      or (l-array['id','dia','vencimento','codigo','verba','centavos','dre'])<>'{}'::jsonb
      or coalesce(l->>'id','') !~ '^[0-9]{1,18}$'
      or coalesce(l->>'codigo','') !~ '^2\.1\.(11|14)(\.[0-9]+)*$'
      or coalesce(l->>'verba','') not in ('comissao','extra','bonus','diaria','empreita','limpeza','viagem','direto','outra')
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
  lote_completo:=f.lote||p_linhas;
  if exists(select from jsonb_array_elements(lote_completo) l group by l->>'id',l->>'dia' having count(*)>1)
    then raise exception 'Baixa repetida em páginas diferentes'; end if;
  if p_mais then
    update rh_folha.fila set estado='aguardando',pagina=pagina+1,paginas=array_append(paginas,p_assinatura),
      lote=lote_completo,tentativas=0,execucao=null,expira=null,falha=null where competencia=f.competencia;
  else
    update rh_folha.fila set estado='concluida',lote='[]',execucao=null,expira=null,falha=null,
      concluida_em=clock_timestamp(),caixa=false,
      adicionais=jsonb_build_object('em',clock_timestamp(),'ate',fim,'linhas',lote_completo,
        'sigilo',(select md5(coalesce((config->'vinculosSocioConta')::text,'')) from public.config_global where id))
    where competencia=f.competencia;
  end if;
  return true;
end $$;

create function public.rh_adicionais_ano(p_ano integer) returns jsonb
language sql stable security definer set search_path='' as $$
  with conflitos as materialized (
    select distinct p->>'titulo' titulo from rh_folha.fila f, lateral jsonb_array_elements(f.provas) p
    where p->>'titulo' is not null and p->>'conflito'='true'
  )
  select coalesce(jsonb_agg(jsonb_build_object('mes',competencia,'estado',estado,'rodada',rodada,
    'caixa',caixa,'dados',case when adicionais->>'sigilo'=(select md5(coalesce((config->'vinculosSocioConta')::text,''))
      from public.config_global where id) then (adicionais-'sigilo')||jsonb_build_object(
        'conflitos',(select coalesce(jsonb_agg(distinct l->>'id'),'[]'::jsonb)
          from jsonb_array_elements(adicionais->'linhas') l join conflitos c on c.titulo='mubi-'||(l->>'id'))) end) order by competencia),'[]'::jsonb)
  from rh_folha.fila
  where p_ano>=2026 and left(competencia,4)=p_ano::text
    and exists(select from public.perfis where user_id=auth.uid() and perfil='ADMIN_RH' and ativo is not false)
$$;

revoke all on function rh_folha.conciliar(text,jsonb),public.rh_adicionais_entregar(uuid,jsonb,boolean,text),
  public.rh_adicionais_ano(integer) from public,anon,authenticated,service_role;
grant execute on function rh_folha.conciliar(text,jsonb),public.rh_adicionais_entregar(uuid,jsonb,boolean,text) to service_role;
grant execute on function public.rh_adicionais_ano(integer) to authenticated;
