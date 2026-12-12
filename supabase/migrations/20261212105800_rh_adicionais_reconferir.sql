-- Nova consulta pela rotina existente, sem edições diretas de pagamentos.
-- Somente competências autorizadas da carga original.
do $$
-- Antes das 5h a revisão pertence à rodada anterior. O cron de hoje
-- precisa poder consultar todos os meses normalmente no horário marcado.
declare hoje date:=((now() at time zone 'America/Sao_Paulo')-interval '5 hours')::date;
begin
  perform pg_advisory_xact_lock(hashtextextended('rh:folha:diaria',0));
  if exists(select from rh_folha.fila where estado in ('enviada','processando','aguardando')) then
    raise exception 'Aguardar a consulta atual terminar';
  end if;
  insert into rh_folha.fila(competencia,rodada,consultar_caixa)
    select to_char(m,'YYYY-MM'),hoje,true from generate_series(timestamp '2026-01-01',
      least(timestamp '2026-06-01',date_trunc('month',hoje::timestamp)),interval '1 month') serie(m)
    on conflict (competencia) do update set rodada=hoje,estado='aguardando',pagina=1,
      tentativas=0,reinicios=0,referencia=null,paginas='{}',lote='[]',falha=null,
      requisicao=null,execucao=null,expira=null,chamada=null,caixa=false,consultar_caixa=true;
  perform rh_folha.disparar();
end $$;
