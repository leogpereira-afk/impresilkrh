-- A função de borda consulta o ERP. O agendador só dá direito a UMA página
-- previamente escolhida no banco. Nenhuma chave de serviço passa pelo pg_net.
create schema rh_folha;
revoke all on schema rh_folha from public, anon, authenticated;
grant usage on schema rh_folha to service_role;

create table rh_folha.fila (
  competencia text primary key check (competencia ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  rodada date not null,
  estado text not null default 'aguardando' check (estado in ('aguardando','enviada','processando','concluida','falha')),
  pagina int not null default 1 check (pagina between 1 and 40),
  tentativas int not null default 0, reinicios int not null default 0,
  chamada bytea, execucao uuid, expira timestamptz, requisicao bigint,
  referencia text, paginas text[] not null default '{}', lote jsonb not null default '[]',
  concluida_em timestamptz, resumo jsonb not null default '{}', falha text
);
revoke all on rh_folha.fila from public, anon, authenticated;
grant select,update on rh_folha.fila to service_role;
alter table rh_folha.fila enable row level security;

-- Se uma ficha, o plano ou um vínculo muda durante a consulta, refaz a
-- competência inteira. Mudanças de outras telas não invalidam a leitura.
create function rh_folha.referencia() returns text language sql stable set search_path='' as $$
 select md5(jsonb_build_array(
   (select jsonb_build_array(valor#>'{porColecao,colaboradores}',valor#>'{porColecao,planoContas}')
     from public.meta where chave='rev'),
   (select jsonb_build_array(config->'vinculosMubi',config->'vinculosMubiTitulo',
     config->'titulosForaRh',config->'vinculosSocioConta') from public.config_global where id)
 )::text)
$$;

create function rh_folha.disparar() returns void language plpgsql set search_path='' as $$
declare f rh_folha.fila%rowtype; nonce text; numero bigint;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('rh:folha:diaria',0)) then return; end if;
  -- Uma tentativa que perdeu a resposta pode ter acabado. Só a reserva
  -- ainda pendente expira. A página que já avançou nunca é aplicada de novo.
  update rh_folha.fila set estado=case when tentativas>=3 then 'falha' else 'aguardando' end,
    chamada=null,execucao=null,expira=null,falha='tempo',
    lote=case when tentativas>=3 then '[]'::jsonb else lote end
    where estado in ('processando','enviada') and expira<=clock_timestamp();
  if exists(select from rh_folha.fila where estado in ('processando','enviada')) then return; end if;
  select * into f from rh_folha.fila where estado='aguardando' order by rodada,competencia limit 1 for update;
  if not found then return; end if;
  nonce := gen_random_uuid()::text;
  select net.http_post(url:='https://heveemylixartyijxewh.supabase.co/functions/v1/rh-folha-mubi',
    headers:=jsonb_build_object('Content-Type','application/json','x-rh-folha',nonce),
    body:='{}'::jsonb, timeout_milliseconds:=110000) into numero;
  update rh_folha.fila set estado='enviada', chamada=sha256(convert_to(nonce,'UTF8')),
    expira=clock_timestamp()+interval '150 seconds',tentativas=tentativas+1,requisicao=numero
    where competencia=f.competencia;
end $$;

create function rh_folha.iniciar() returns void language plpgsql set search_path='' as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform pg_advisory_xact_lock(hashtextextended('rh:folha:diaria',0));
  -- A primeira carga inclui tudo desde setembro. Depois, quatro competências
  -- recentes, eventuais lacunas, falhas e meses com títulos ainda em aberto.
  insert into rh_folha.fila as f (competencia,rodada)
    select to_char(m,'YYYY-MM'),hoje from generate_series(timestamp '2026-09-01',
      date_trunc('month',hoje::timestamp),interval '1 month') as serie(m)
    on conflict (competencia) do update set rodada=hoje,estado='aguardando',pagina=1,
      tentativas=0,reinicios=0,referencia=null,paginas='{}',lote='[]',falha=null
    where f.rodada<hoje and f.estado in ('falha','concluida') and
      (f.competencia >= to_char(hoje-interval '3 months','YYYY-MM')
       or f.estado='falha' or (f.resumo->>'abertos')::int>0);
  perform rh_folha.disparar();
end $$;

create function public.rh_folha_reservar(p_chamada text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare f rh_folha.fila%rowtype;
begin
  update rh_folha.fila set estado='processando', chamada=null,execucao=gen_random_uuid(),
    referencia=coalesce(referencia,rh_folha.referencia()), expira=clock_timestamp()+interval '150 seconds'
    where estado='enviada' and expira>clock_timestamp() and chamada=sha256(convert_to(p_chamada,'UTF8'))
    returning * into f;
  if not found then return null; end if;
  return jsonb_build_object('competencia',f.competencia,'page',f.pagina,'execucao',f.execucao,'hoje',f.rodada);
end $$;

create function public.rh_folha_falhou(p_execucao uuid, p_fase text) returns void
language sql security invoker set search_path='' as $$
  update rh_folha.fila set estado=case when tentativas>=3 then 'falha' else 'aguardando' end,
    execucao=null,expira=null,lote=case when tentativas>=3 then '[]'::jsonb else lote end,
    falha=case when p_fase in ('erp','pagina','cadastros','gravacao') then p_fase else 'erro' end
  where estado='processando' and execucao=p_execucao
$$;

-- Executada na transação da última página, depois de validar o lote inteiro.
create function rh_folha.conciliar(mes text, linhas jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare item record; existente public.registros%rowtype; novo jsonb; anterior jsonb; tocados jsonb:='[]';
  resposta jsonb; retrato text; gravados int:=0; conferir int:=0; iguais int:=0; abertos int:=0;
  ignorados int:=0; divergencias int:=0; duplicados int:=0;
begin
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
      or coalesce(novo->>'casadoPor','') not in ('cpf','titulo','vinculo','id')
      or coalesce(novo->>'statusErp','') !~ '^(PAG[OA]|QUITAD[OA]|BAIXAD[OA]|LIQUIDAD[OA]|COMPENSAD[OA])$'
      or coalesce((novo->>'valor')::numeric,0)<=0 or novo->>'pagoEm' is null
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
      if coalesce(anterior->>'statusErp','') not in ('PENDENTE','EM ABERTO','ABERTO','VENCIDO','A PAGAR')
        or anterior->>'pagoEm' is not null
        then divergencias:=divergencias+1; continue; end if;
      -- Uma baixa de título já registrado só muda o estado e a data real.
      novo:=anterior||jsonb_build_object('statusErp',novo->>'statusErp','pagoEm',novo->>'pagoEm');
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
  return jsonb_build_object('gravados',gravados,'iguais',iguais,'abertos',abertos,'ignorados',ignorados,
    'revisar',conferir+duplicados+divergencias,'duplicados',duplicados,'divergencias',divergencias);
end $$;

create function public.rh_folha_entregar(p_execucao uuid,p_linhas jsonb,p_mais boolean,p_assinatura text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare f rh_folha.fila%rowtype; lote_completo jsonb; resultado jsonb;
begin
  select * into f from rh_folha.fila where estado='processando' and execucao=p_execucao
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
  resultado:=rh_folha.conciliar(f.competencia,lote_completo);
  update rh_folha.fila set estado='concluida',lote='[]',resumo=resultado,execucao=null,expira=null,
    falha=null,concluida_em=clock_timestamp() where competencia=f.competencia;
  return true;
end $$;

create function public.rh_folha_situacao() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('competencia',competencia,'rodada',rodada,'estado',estado,
    'concluidaEm',concluida_em,'resumo',resumo,'falha',falha) order by competencia desc),'[]'::jsonb)
  from rh_folha.fila where (rodada=(select max(rodada) from rh_folha.fila) or estado<>'concluida')
  and exists(select from public.perfis where user_id=auth.uid() and perfil='ADMIN_RH' and ativo is not false)
$$;

revoke all on all functions in schema rh_folha from public, anon, authenticated, service_role;
grant execute on function rh_folha.referencia(),rh_folha.conciliar(text,jsonb) to service_role;
revoke all on function public.rh_folha_reservar(text),public.rh_folha_entregar(uuid,jsonb,boolean,text),
  public.rh_folha_falhou(uuid,text),public.rh_folha_situacao() from public,anon,authenticated;
grant execute on function public.rh_folha_reservar(text),public.rh_folha_entregar(uuid,jsonb,boolean,text),
  public.rh_folha_falhou(uuid,text),public.rh_folha_situacao() to service_role;

-- Apenas totais sem pessoas ou valores, verificados novamente no servidor.
grant execute on function public.rh_folha_situacao() to authenticated;
