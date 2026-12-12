-- Ativar apenas depois da publicação de rh-folha-mubi. O cron deste
-- projeto usa GMT. O segundo job não faz HTTP quando não há uma página na fila.
do $$ begin
  if current_setting('cron.timezone',true) not in ('GMT','UTC','Etc/UTC') then
    raise exception 'Conferir o fuso do cron antes de agendar a folha';
  end if;
end $$;
select cron.schedule('rh-folha-mubi-diaria','0 8 * * *','select rh_folha.iniciar()');
select cron.schedule('rh-folha-mubi-fila','* * * * *','select rh_folha.disparar()');
select rh_folha.iniciar();
