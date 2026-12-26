-- Referência do plano de contas por pagamento. Sem lançamentos embutidos.
-- A leitura existente rh_adicionais_ano projeta apenas o controle da empresa.
alter table rh_folha.controle_caixa add column contas jsonb;
create table rh_folha.historico_controle (
  registrado_em timestamptz not null default clock_timestamp(),
  autor text not null, mes text not null, sigilo text not null,
  anterior jsonb, novo jsonb not null
);
alter table rh_folha.historico_controle enable row level security;
revoke all on rh_folha.historico_controle from public, anon, authenticated, service_role;

create function public.rh_confirmar_relatorio_caixa(p_ate date, p_meses jsonb, p_total bigint)
returns integer language plpgsql security definer set search_path='' as $$
declare
  marca text;
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  ultimo integer := extract(month from p_ate)::integer;
  chave text;
  corte date;
  linha jsonb;
  contas_mes jsonb;
  antigo jsonb;
  novo jsonb;
  soma bigint := 0;
  valor bigint;
  alterados integer := 0;
begin
  if auth.uid() is null or not exists (select 1 from public.perfis
      where user_id=auth.uid() and perfil='ADMIN_RH' and ativo is true) then
    raise exception 'Acesso restrito' using errcode='42501';
  end if;
  if p_ate is null or p_ate < date '2026-01-01' or p_ate > hoje
    or jsonb_typeof(p_meses) is distinct from 'array' or jsonb_array_length(p_meses)<>ultimo
    or p_total is null or p_total<=0 or pg_column_size(p_meses)>150000 then
    raise exception 'Período ou total inválido';
  end if;
  perform 1 from public.config_global where id for share;
  marca := rh_folha.marca_empresa();
  if marca is null then raise exception 'Empresa indisponível'; end if;
  lock table rh_folha.controle_caixa in share row exclusive mode;
  for i in 1..ultimo loop
    chave := to_char(p_ate,'YYYY-')||lpad(i::text,2,'0');
    corte := least(p_ate, ((chave||'-01')::date + interval '1 month - 1 day')::date);
    linha := p_meses->(i-1);
    contas_mes := linha->'contas';
    if linha->>'mes' is distinct from chave or linha->>'ate' is distinct from corte::text
      or jsonb_typeof(linha->'pessoal') is distinct from 'number'
      or (linha->>'pessoal') !~ '^[0-9]{1,13}$'
      or jsonb_typeof(contas_mes) is distinct from 'object'
      or not (contas_mes ?& array['2.1.4','2.1.5','2.1.14'])
      or not (linha ? 'anterior') or exists (
        select 1 from jsonb_each(contas_mes) e
        where e.key !~ '^2\.1\.[1-9][0-9]{0,2}$' or jsonb_typeof(e.value)<>'number'
          or e.value::text !~ '^[0-9]{1,13}$') then
      raise exception 'Contas inválidas';
    end if;
    valor := (linha->>'pessoal')::bigint;
    if (select sum(e.value::bigint) from jsonb_each_text(contas_mes) e) <> valor then
      raise exception 'O mês não fecha';
    end if;
    soma := soma+valor;
    if not exists(select 1 from rh_folha.fila f where f.competencia=chave
        and f.adicionais->>'sigilo'=marca and f.adicionais ? 'empresas')
      or exists(select 1 from rh_folha.controle_caixa c where c.mes=chave and (c.sigilo<>marca or c.ate>corte)) then
      raise exception 'Confira a empresa e a data da referência';
    end if;
    select to_jsonb(c)-'sigilo'-'mes' into antigo from rh_folha.controle_caixa c where c.mes=chave;
    if coalesce(antigo,'null'::jsonb) is distinct from (linha->'anterior') then
      raise exception 'Referência alterada. Reabra a prévia.' using errcode='40001';
    end if;
    novo := jsonb_build_object('ate',corte,'pessoal',valor,'salario',contas_mes->'2.1.4',
      'adiantamento',contas_mes->'2.1.5','adicionais',contas_mes->'2.1.14','contas',contas_mes);
    if antigo is distinct from novo then
      insert into rh_folha.historico_controle(autor,mes,sigilo,anterior,novo)
        values(auth.uid()::text,chave,marca,antigo,novo);
      insert into rh_folha.controle_caixa(mes,ate,pessoal,salario,adiantamento,adicionais,sigilo,contas)
        values(chave,corte,valor,(contas_mes->>'2.1.4')::bigint,(contas_mes->>'2.1.5')::bigint,
          (contas_mes->>'2.1.14')::bigint,marca,contas_mes)
        on conflict (mes) do update set ate=excluded.ate,pessoal=excluded.pessoal,salario=excluded.salario,
          adiantamento=excluded.adiantamento,adicionais=excluded.adicionais,contas=excluded.contas;
      alterados := alterados+1;
    end if;
  end loop;
  if soma<>p_total then raise exception 'O acumulado não fecha'; end if;
  return alterados;
end;
$$;
revoke all on function public.rh_confirmar_relatorio_caixa(date,jsonb,bigint) from public,anon,authenticated,service_role;
grant execute on function public.rh_confirmar_relatorio_caixa(date,jsonb,bigint) to authenticated;
