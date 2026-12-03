-- =====================================================================
-- Cambio 004: Recordatorios (avisos por mail de cualquier cosa)
--
-- Cómo usarlo: Supabase > SQL Editor > New query > pegar TODO > Run.
-- Se corre una sola vez, después del 001, 002 y 003.
-- No tiene ningún dato real.
--
-- Nota: el tipo de evento que en la app ahora se llama "Anotación" sigue
-- guardado por dentro como 'recordatorio' (tabla eventos). No se renombra
-- para no romper la versión de la app que ya está publicada. Los
-- RECORDATORIOS nuevos viven en su propia tabla, "recordatorios".
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- RECORDATORIOS: cosas para recordar, de una vez o fijas, con aviso por mail
-- ---------------------------------------------------------------------
create table public.recordatorios (
  id              uuid primary key default gen_random_uuid(),
  titulo          text not null check (length(trim(titulo)) between 1 and 300),
  detalle         text check (length(detalle) <= 5000),
  fecha           date not null,  -- la próxima vez que toca
  hora            time,
  repeticion      text not null default 'unica'
                  check (repeticion in ('unica', 'diaria', 'semanal', 'mensual', 'anual')),
  -- Cuántos días antes avisar por mail (0 = el mismo día). Vacío = sin mail.
  dias_aviso      int[] not null default '{0}'
                  check (
                    cardinality(dias_aviso) <= 10
                    and array_position(dias_aviso, null) is null
                    and 0 <= all (dias_aviso)
                    and 60 >= all (dias_aviso)
                  ),
  estado          text not null default 'pendiente' check (estado in ('pendiente', 'hecho')),
  hecho_en        timestamptz,
  hecho_por       uuid references auth.users (id) on delete set null,
  -- El recordatorio "anterior" que generó a este al tildarlo. El "unique"
  -- impide que se genere dos veces el mismo siguiente.
  anterior_id     uuid unique references public.recordatorios (id) on delete set null,
  -- Día del mes original (para que uno del 31 vuelva al 31 después de un mes corto).
  dia_ancla       smallint check (dia_ancla between 1 and 31),
  creado_por      uuid default auth.uid() references auth.users (id) on delete set null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);
create index recordatorios_estado_fecha_idx on public.recordatorios (estado, fecha);
create index recordatorios_fecha_idx on public.recordatorios (fecha);
create trigger recordatorios_actualizado before update on public.recordatorios
  for each row execute function public.tocar_actualizado();
-- Misma función que usan los vencimientos para completar el día ancla.
create trigger recordatorios_ancla before insert or update on public.recordatorios
  for each row execute function public.vencimientos_ancla();

-- Tilda un recordatorio como hecho y, si es fijo, crea el siguiente.
-- El siguiente es el primero que cae hoy o más adelante (si se tilda tarde,
-- no se generan recordatorios ya vencidos). Devuelve el id del siguiente.
create or replace function public.marcar_recordatorio_hecho(p_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r          public.recordatorios%rowtype;
  hoy        date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  meses      int;
  ancla      int;
  paso       int := 0;
  inicio_mes date;
  ultimo_dia int;
  nueva      date;
  nuevo_id   uuid;
begin
  -- "for update": si dos personas tildan a la vez, la segunda espera.
  select * into r from public.recordatorios where id = p_id for update;
  if not found then
    raise exception 'No se encontró el recordatorio';
  end if;

  if r.estado = 'hecho' then
    select id into nuevo_id from public.recordatorios where anterior_id = p_id;
    return nuevo_id;
  end if;

  update public.recordatorios
     set estado = 'hecho', hecho_en = now(), hecho_por = auth.uid()
   where id = p_id;

  if r.repeticion = 'unica' then
    return null;
  end if;

  ancla := coalesce(r.dia_ancla, extract(day from r.fecha)::int);
  nueva := r.fecha;
  loop
    paso := paso + 1;
    if r.repeticion = 'diaria' then
      nueva := r.fecha + paso;
    elsif r.repeticion = 'semanal' then
      nueva := r.fecha + paso * 7;
    else
      meses := case r.repeticion when 'mensual' then 1 else 12 end;
      inicio_mes := (date_trunc('month', r.fecha) + make_interval(months => meses * paso))::date;
      ultimo_dia := extract(day from (inicio_mes + interval '1 month' - interval '1 day'))::int;
      nueva := inicio_mes + (least(ancla, ultimo_dia) - 1);
    end if;
    exit when nueva >= hoy or paso >= 2000;
  end loop;

  insert into public.recordatorios (
    titulo, detalle, fecha, hora, repeticion, dias_aviso, anterior_id, dia_ancla
  ) values (
    r.titulo, r.detalle, nueva, r.hora, r.repeticion, r.dias_aviso, p_id, ancla
  )
  returning id into nuevo_id;

  return nuevo_id;
end;
$$;

-- Deshace un tilde puesto por error: lo vuelve a pendiente y borra el
-- siguiente que se había generado (si todavía no se tildó).
create or replace function public.deshacer_recordatorio(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r          public.recordatorios%rowtype;
  siguiente  public.recordatorios%rowtype;
begin
  select * into r from public.recordatorios where id = p_id for update;
  if not found then
    raise exception 'No se encontró el recordatorio';
  end if;
  if r.estado <> 'hecho' then
    return;
  end if;

  select * into siguiente from public.recordatorios where anterior_id = p_id for update;
  if found then
    if siguiente.estado = 'hecho' then
      raise exception 'No se puede deshacer porque el recordatorio siguiente ya está tildado';
    end if;
    delete from public.recordatorios where id = siguiente.id;
  end if;

  update public.recordatorios
     set estado = 'pendiente', hecho_en = null, hecho_por = null
   where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------
-- AVISOS DE RECORDATORIOS (registro para no mandar dos veces el mismo mail)
-- ---------------------------------------------------------------------
create table public.avisos_recordatorios (
  id               bigint generated always as identity primary key,
  recordatorio_id  uuid not null references public.recordatorios (id) on delete cascade,
  fecha            date not null,      -- la fecha del recordatorio cuando se avisó
  dias_antes       smallint not null,  -- 0 = el mismo día
  destinatarios    int not null default 0,
  enviado_en       timestamptz not null default now(),
  constraint avisos_recordatorios_unico unique (recordatorio_id, fecha, dias_antes)
);

-- ---------------------------------------------------------------------
-- BUSCADOR: ahora también busca en los recordatorios
-- ---------------------------------------------------------------------
create or replace function public.buscar(q text)
returns table (origen text, id uuid, tipo text, titulo text, detalle text, fecha date, hora time)
language sql
stable
security invoker
set search_path = ''
as $$
  with t as (
    select '%' || lower(extensions.unaccent(
             replace(replace(replace(trim(q), '\', '\\'), '%', '\%'), '_', '\_')
           )) || '%' as patron
  )
  select * from (
    select 'evento'::text, e.id, e.tipo, e.titulo, e.descripcion, e.fecha, e.hora
      from public.eventos e, t
     where lower(extensions.unaccent(e.titulo || ' ' || coalesce(e.descripcion, ''))) like t.patron
    union all
    select 'vencimiento'::text, v.id, 'vencimiento'::text, v.nombre, v.notas, v.fecha, null::time
      from public.vencimientos v, t
     where lower(extensions.unaccent(v.nombre || ' ' || coalesce(v.notas, '') || ' ' || coalesce(v.nro_cliente, ''))) like t.patron
    union all
    select 'recordatorio'::text, r.id, 'recordatorio_mail'::text, r.titulo, r.detalle, r.fecha, r.hora
      from public.recordatorios r, t
     where lower(extensions.unaccent(r.titulo || ' ' || coalesce(r.detalle, ''))) like t.patron
  ) x (origen, id, tipo, titulo, detalle, fecha, hora)
  where length(trim(q)) >= 2
  order by x.fecha desc
  limit 100;
$$;

-- =====================================================================
-- SEGURIDAD
-- =====================================================================

-- 1) RLS activado en las tablas nuevas.
alter table public.recordatorios         enable row level security;
alter table public.avisos_recordatorios  enable row level security;

-- 2) Los visitantes sin login ("anon") no tienen ningún permiso.
revoke all on public.recordatorios, public.avisos_recordatorios from anon, public;
revoke all on sequence public.avisos_recordatorios_id_seq from anon, public;
revoke all on function public.marcar_recordatorio_hecho(uuid) from anon, public;
revoke all on function public.deshacer_recordatorio(uuid)     from anon, public;
revoke all on function public.buscar(text)                    from anon, public;

-- 3) Usuarios logueados (las reglas de abajo exigen además figurar en "miembros").
grant select, insert, update, delete on public.recordatorios to authenticated;
grant select on public.avisos_recordatorios to authenticated;
grant execute on function public.marcar_recordatorio_hecho(uuid) to authenticated;
grant execute on function public.deshacer_recordatorio(uuid)     to authenticated;
grant execute on function public.buscar(text)                    to authenticated;

-- 4) El programa de avisos (clave secret): solo lo justo para armar los mails
--    y anotar los avisos mandados.
grant select on public.recordatorios to service_role;
grant select, insert, delete on public.avisos_recordatorios to service_role;
grant usage, select on sequence public.avisos_recordatorios_id_seq to service_role;

-- 5) Reglas (políticas): solo los miembros logueados.
create policy "recordatorios: miembros" on public.recordatorios
  for all to authenticated
  using ((select public.es_miembro())) with check ((select public.es_miembro()));

create policy "avisos recordatorios: ver" on public.avisos_recordatorios
  for select to authenticated using ((select public.es_miembro()));

commit;

-- =====================================================================
-- CONTROL: una fila por tabla. Todas tienen que decir "sí" en RLS,
-- tener al menos 1 regla y 0 permisos para visitantes sin login.
-- =====================================================================
select c.relname as tabla,
       case when c.relrowsecurity then 'sí' else 'NO' end as rls_activado,
       (select count(*) from pg_policies p
         where p.schemaname = 'public' and p.tablename = c.relname) as reglas,
       (select count(*) from information_schema.role_table_grants g
         where g.grantee = 'anon' and g.table_schema = 'public' and g.table_name = c.relname) as permisos_visitante
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r'
 order by 1;
