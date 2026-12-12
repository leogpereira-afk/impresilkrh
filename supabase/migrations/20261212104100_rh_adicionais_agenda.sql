-- Ativar depois de publicar o trabalhador que distingue caixa de folha.
-- Uma reserva por vez. O cron de minuto continua como recuperação, inclusive
-- para falhas. Uma página bem-sucedida libera a próxima após o commit do pg_net.
create function rh_folha.continuar() returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform rh_folha.disparar();
  return null;
end $$;
revoke all on function rh_folha.continuar() from public,anon,authenticated,service_role;
create trigger proxima_pagina after update on rh_folha.fila for each row
  when (old.estado='processando' and new.estado in ('aguardando','concluida') and new.falha is null
        and new.execucao is null and new.consultar_caixa)
  execute function rh_folha.continuar();

create or replace function rh_folha.iniciar() returns void language plpgsql set search_path='' as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform pg_advisory_xact_lock(hashtextextended('rh:folha:diaria',0));
  -- O ano em curso inteiro, desde janeiro de 2026. Na virada, manter o
  -- histórico com falha, prova de vínculo ou pendência e o trimestre anterior.
  insert into rh_folha.fila as f (competencia,rodada,consultar_caixa)
    select to_char(m,'YYYY-MM'),hoje,true from generate_series(timestamp '2026-01-01',
      date_trunc('month',hoje::timestamp),interval '1 month') as serie(m)
    on conflict (competencia) do update set rodada=hoje,estado='aguardando',pagina=1,
      tentativas=0,reinicios=0,referencia=null,paginas='{}',lote='[]',falha=null,
      requisicao=null,execucao=null,expira=null,chamada=null,caixa=false,consultar_caixa=true
    where (f.rodada<hoje or not f.consultar_caixa) and f.estado in ('falha','concluida') and
      (not f.consultar_caixa or f.competencia='2026-08' or left(f.competencia,4)=to_char(hoje,'YYYY')
       or f.competencia>=to_char(hoje-interval '3 months','YYYY-MM')
       or exists(select from jsonb_array_elements(f.provas) v where v->>'forte'='true')
       or f.estado='falha' or (f.resumo->>'abertos')::int>0
       or (f.resumo->>'vincular')::int>0);
  perform rh_folha.disparar();
end $$;
revoke all on function rh_folha.iniciar() from public,anon,authenticated,service_role;

do $$ begin
  if exists(select from rh_folha.fila where estado in ('aguardando','enviada','processando')) then
    raise exception 'Aguardar consulta da folha';
  end if;
  perform rh_folha.iniciar();
end $$;
