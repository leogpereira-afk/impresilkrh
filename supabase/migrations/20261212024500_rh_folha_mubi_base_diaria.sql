create or replace function rh_folha.iniciar() returns void language plpgsql set search_path='' as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform pg_advisory_xact_lock(hashtextextended('rh:folha:diaria',0));
  -- A prova dos códigos vale apenas para o dia da leitura. Mesmo após
  -- resolver todas as pendências da base, renová-la antes dos outros meses.
  insert into rh_folha.fila as f (competencia,rodada)
    select to_char(m,'YYYY-MM'),hoje from generate_series(timestamp '2026-08-01',
      date_trunc('month',hoje::timestamp),interval '1 month') as serie(m)
    on conflict (competencia) do update set rodada=hoje,estado='aguardando',pagina=1,
      tentativas=0,reinicios=0,referencia=null,paginas='{}',lote='[]',falha=null
    where f.rodada<hoje and f.estado in ('falha','concluida') and
      (f.competencia='2026-08' or f.competencia >= to_char(hoje-interval '3 months','YYYY-MM')
       or f.estado='falha' or (f.resumo->>'abertos')::int>0
       or (f.resumo->>'vincular')::int>0);
  perform rh_folha.disparar();
end $$;

revoke all on function rh_folha.iniciar() from public,anon,authenticated,service_role;
