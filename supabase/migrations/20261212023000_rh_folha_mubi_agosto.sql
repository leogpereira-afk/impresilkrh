-- Reconciliação autorizada a partir de agosto de 2026. O estado legado
-- vazio só é preenchido quando número, pessoa, mês, valor, vencimento e tipo
-- coincidem, sem edições manuais ou conflitos. Não altera meses anteriores.
create or replace function rh_folha.iniciar() returns void language plpgsql set search_path='' as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform pg_advisory_xact_lock(hashtextextended('rh:folha:diaria',0));
  -- A primeira carga inclui a partir de agosto de 2026. Depois, quatro competências
  -- recentes, eventuais lacunas, falhas e meses com títulos ainda em aberto.
  insert into rh_folha.fila as f (competencia,rodada)
    select to_char(m,'YYYY-MM'),hoje from generate_series(timestamp '2026-08-01',
      date_trunc('month',hoje::timestamp),interval '1 month') as serie(m)
    on conflict (competencia) do update set rodada=hoje,estado='aguardando',pagina=1,
      tentativas=0,reinicios=0,referencia=null,paginas='{}',lote='[]',falha=null
    where f.rodada<hoje and f.estado in ('falha','concluida') and
      (f.competencia >= to_char(hoje-interval '3 months','YYYY-MM')
       or f.estado='falha' or (f.resumo->>'abertos')::int>0
       or (f.resumo->>'vincular')::int>0);
  perform rh_folha.disparar();
end $$;

create or replace function rh_folha.conciliar(mes text, linhas jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare item record; existente public.registros%rowtype; novo jsonb; anterior jsonb; tocados jsonb:='[]';
  resposta jsonb; retrato text; gravados int:=0; conferir int:=0; iguais int:=0; abertos int:=0;
  novos int:=0; detalhes jsonb; origens jsonb; existentes int:=0;
  ignorados int:=0; divergencias int:=0; duplicados int:=0;
begin
  if mes is null or mes<'2026-08' or mes>to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM')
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


revoke all on function rh_folha.iniciar() from public,anon,authenticated,service_role;
revoke all on function rh_folha.conciliar(text,jsonb) from public,anon,authenticated;
grant execute on function rh_folha.conciliar(text,jsonb) to service_role;
