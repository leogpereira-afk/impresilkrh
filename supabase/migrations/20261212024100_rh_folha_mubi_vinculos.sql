-- Conferir novamente com as referências individuais comprovadas após a
-- atualização da função de borda. Nenhum dado de folha é editado aqui.
do $$
declare hoje date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  perform pg_advisory_xact_lock(hashtextextended('rh:folha:diaria',0));
  if exists(select from rh_folha.fila where estado in ('enviada','processando','aguardando')) then
    raise exception 'Aguardar a consulta atual terminar';
  end if;
  insert into rh_folha.fila(competencia,rodada)
    select to_char(m,'YYYY-MM'),hoje from generate_series(timestamp '2026-08-01',
      least(timestamp '2026-12-01',date_trunc('month',hoje::timestamp)),interval '1 month') serie(m)
    on conflict (competencia) do update set rodada=hoje,estado='aguardando',pagina=1,
      tentativas=0,reinicios=0,referencia=null,paginas='{}',lote='[]',falha=null,
      requisicao=null,execucao=null,expira=null,chamada=null;
  perform rh_folha.disparar();
end $$;
