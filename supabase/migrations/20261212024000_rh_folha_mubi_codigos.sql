-- Identificação pelo cadastro individual do ERP, sem inferir por grafia.
-- Os resumos acessíveis ao RH continuam contendo apenas contagens.
alter table rh_folha.fila add column provas jsonb not null default '[]';

-- Base fixa do período autorizado. Só entram como prova títulos já baixados,
-- com correspondência integral. Uma sugestão por nome nunca serve de prova.
create function rh_folha.provas_de_origem(linhas jsonb) returns jsonb
language sql stable security invoker set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'codigo',l->>'codigo','rotulo',l->>'rotulo','titulo',r.id,'versao',r.rh_versao,
    'ficha',r.registro->>'colaboradorId',
    'conflito',coalesce(l->>'detalhe'='conflito',false) or coalesce(r.apagado,false)
      or coalesce(r.registro->>'manual'='true',false) or coalesce(r.registro->>'tipoTravado'='true',false),
    'forte',coalesce(l->>'motivo'='seguro' and r.id is not null and not r.apagado
      and r.registro->>'competencia'='2026-08'
      and coalesce(r.registro->>'casadoPor','') in ('','cpf','id','titulo','vinculo')
      and r.registro->>'statusErp'='PAGO' and r.registro->>'pagoEm' is not null
      and r.registro @> jsonb_build_object('idMubi',l->>'idMubi','colaboradorId',l#>>'{pagamento,colaboradorId}',
        'tipo',l#>>'{pagamento,tipo}','dataPagamento',l#>>'{pagamento,dataPagamento}',
        'valor',l#>'{pagamento,valor}','pagoEm',l#>>'{pagamento,pagoEm}')
      and not exists(select from public.registros outro where outro.colecao='pagamentos'
        and outro.id<>r.id and outro.registro->>'idMubi'=l->>'idMubi'),false)
    )), '[]'::jsonb)
  from jsonb_array_elements(linhas) l
  left join public.registros r on r.colecao='pagamentos' and r.id='mubi-'||(l->>'idMubi')
  where l->>'codigo' ~ '^[0-9a-f]{64}$' and l->>'rotulo' ~ '^[0-9a-f]{64}$'
    and l->>'origemIndividual'='true' and l->>'motivo'<>'excluido'
$$;

create function rh_folha.codigos_comprovados(dia date) returns jsonb
language sql stable security invoker set search_path='' as $$
  with provas as (
    select p->>'codigo' codigo,p->>'rotulo' rotulo,p->>'ficha' ficha,p->>'titulo' titulo,
      r.registro->>'pagoEm' baixa,(p->>'forte')::boolean forte,
      (p->>'conflito')::boolean or (p->>'titulo' is not null and
        (r.id is null or r.apagado or r.rh_versao::text is distinct from p->>'versao')) conflito
    from rh_folha.fila a cross join lateral jsonb_array_elements(a.provas) p
    left join public.registros r on r.colecao='pagamentos' and r.id=p->>'titulo'
    where a.competencia='2026-08' and a.estado='concluida' and a.rodada=dia
      and a.referencia=rh_folha.referencia()
  ), unicos as (
    select codigo,min(rotulo) rotulo,min(ficha) ficha from provas
    group by codigo having not bool_or(conflito)
      and count(distinct ficha)=1 and count(distinct rotulo)=1
      and count(distinct titulo) filter(where forte)>=2
      and count(distinct baixa) filter(where forte)>=2
  )
  select coalesce(jsonb_object_agg(u.codigo,jsonb_build_object('ficha',u.ficha,'rotulo',u.rotulo)),'{}'::jsonb)
  from unicos u where not exists(select from provas p where p.ficha=u.ficha and p.codigo<>u.codigo)
$$;

revoke all on function rh_folha.provas_de_origem(jsonb),rh_folha.codigos_comprovados(date) from public,anon,authenticated;
grant execute on function rh_folha.provas_de_origem(jsonb),rh_folha.codigos_comprovados(date) to service_role;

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
    'codigos',case when f.competencia>'2026-08' then rh_folha.codigos_comprovados(f.rodada) else '{}'::jsonb end);
end $$;

create or replace function public.rh_folha_entregar(p_execucao uuid,p_linhas jsonb,p_mais boolean,p_assinatura text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare f rh_folha.fila%rowtype; lote_completo jsonb; resultado jsonb; codigos jsonb; evidencias jsonb:='[]';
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
  if f.competencia='2026-08' then
    evidencias:=rh_folha.provas_de_origem(lote_completo);
  end if;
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
    'codigosVerificados',(select count(*) from jsonb_object_keys(codigos)),
    'titulosComCodigo',(select count(*) from jsonb_array_elements(lote_completo) l where l->>'porCodigo'='true' and l->>'motivo'='seguro'));
  update rh_folha.fila set estado='concluida',lote='[]',provas=evidencias,resumo=resultado,execucao=null,expira=null,
    falha=null,concluida_em=clock_timestamp() where competencia=f.competencia;
  return true;
end $$;

revoke all on function public.rh_folha_reservar(text),public.rh_folha_entregar(uuid,jsonb,boolean,text) from public,anon,authenticated;
grant execute on function public.rh_folha_reservar(text),public.rh_folha_entregar(uuid,jsonb,boolean,text) to service_role;
