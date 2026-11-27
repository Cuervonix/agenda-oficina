-- =====================================================================
-- Agenda de Oficina: estructura de la base de datos (versión 1)
--
-- Cómo usarlo: Supabase > SQL Editor > New query > pegar TODO > Run.
-- Este archivo NO tiene ningún dato real. Solo crea los "cajones"
-- (tablas), las reglas de seguridad y algunas funciones.
-- =====================================================================

create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------
-- Función auxiliar: anota la fecha y la hora de la última modificación
-- ---------------------------------------------------------------------
create or replace function public.tocar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- MIEMBROS: la lista de las personas habilitadas para usar la app
-- ---------------------------------------------------------------------
create table public.miembros (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  nombre         text not null check (length(trim(nombre)) > 0),
  email          text not null,
  recibe_avisos  boolean not null default true,
  creado_en      timestamptz not null default now()
);

-- ¿El usuario que está logueado figura en la lista de miembros?
create or replace function public.es_miembro()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.miembros m where m.user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------
-- EVENTOS: citas, tareas, recordatorios, visitas y notas
-- ---------------------------------------------------------------------
create table public.eventos (
  id              uuid primary key default gen_random_uuid(),
  tipo            text not null check (tipo in ('cita', 'tarea', 'recordatorio', 'visita', 'nota')),
  titulo          text not null check (length(trim(titulo)) between 1 and 300),
  descripcion     text check (length(descripcion) <= 5000),
  fecha           date not null,
  hora            time,
  hecho           boolean not null default false,
  creado_por      uuid default auth.uid() references auth.users (id) on delete set null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);
create index eventos_fecha_idx on public.eventos (fecha);
create trigger eventos_actualizado before update on public.eventos
  for each row execute function public.tocar_actualizado();

-- ---------------------------------------------------------------------
-- CATEGORÍAS de vencimientos (con subcategorías mediante padre_id)
-- ---------------------------------------------------------------------
create table public.categorias (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null check (length(trim(nombre)) between 1 and 80),
  padre_id   uuid references public.categorias (id) on delete cascade,
  orden      int not null default 0,
  creado_en  timestamptz not null default now()
);
create index categorias_padre_idx on public.categorias (padre_id);

-- ---------------------------------------------------------------------
-- VENCIMIENTOS
-- ---------------------------------------------------------------------
create table public.vencimientos (
  id                 uuid primary key default gen_random_uuid(),
  nombre             text not null check (length(trim(nombre)) between 1 and 200),
  categoria_id       uuid references public.categorias (id) on delete set null,
  fecha              date not null,
  repeticion         text not null default 'unica'
                     check (repeticion in ('unica', 'mensual', 'bimestral', 'semestral', 'anual', 'personalizada')),
  repeticion_cada    int check (repeticion_cada between 1 and 365),
  repeticion_unidad  text check (repeticion_unidad in ('dias', 'meses')),
  monto              numeric(14, 2) check (monto >= 0),
  link_pago          text check (length(link_pago) <= 1000),
  nro_cliente        text check (length(nro_cliente) <= 200),
  notas              text check (length(notas) <= 5000),
  estado             text not null default 'pendiente' check (estado in ('pendiente', 'pagado')),
  pagado_en          timestamptz,
  pagado_por         uuid references auth.users (id) on delete set null,
  -- El vencimiento "anterior" que generó a este (al marcarlo pagado). El
  -- "unique" impide que se genere dos veces el mismo siguiente.
  anterior_id        uuid unique references public.vencimientos (id) on delete set null,
  -- Día del mes original (sirve para que un vencimiento del 31 vuelva al 31
  -- después de pasar por un mes más corto).
  dia_ancla          smallint check (dia_ancla between 1 and 31),
  creado_por         uuid default auth.uid() references auth.users (id) on delete set null,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  constraint personalizada_completa check (
    repeticion <> 'personalizada' or (repeticion_cada is not null and repeticion_unidad is not null)
  )
);
create index vencimientos_fecha_idx on public.vencimientos (fecha);
create index vencimientos_estado_fecha_idx on public.vencimientos (estado, fecha);
create index vencimientos_categoria_idx on public.vencimientos (categoria_id);
create trigger vencimientos_actualizado before update on public.vencimientos
  for each row execute function public.tocar_actualizado();

-- Completa dia_ancla solo, a partir de la fecha
create or replace function public.vencimientos_ancla()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.dia_ancla is null then
      new.dia_ancla := extract(day from new.fecha)::smallint;
    end if;
  elsif new.fecha is distinct from old.fecha
        and new.dia_ancla is not distinct from old.dia_ancla then
    new.dia_ancla := extract(day from new.fecha)::smallint;
  end if;
  return new;
end;
$$;
create trigger vencimientos_ancla before insert or update on public.vencimientos
  for each row execute function public.vencimientos_ancla();

-- Marca un vencimiento como pagado y, si se repite, crea el siguiente.
-- Devuelve el id del siguiente (o null si no se repite).
create or replace function public.marcar_pagado(p_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v          public.vencimientos%rowtype;
  meses      int;
  ancla      int;
  inicio_mes date;
  ultimo_dia int;
  nueva      date;
  nuevo_id   uuid;
begin
  -- "for update" bloquea la fila: si dos personas tocan "Pagado" a la vez,
  -- la segunda espera y después ve que ya estaba pagado.
  select * into v from public.vencimientos where id = p_id for update;
  if not found then
    raise exception 'No se encontró el vencimiento';
  end if;

  if v.estado = 'pagado' then
    select id into nuevo_id from public.vencimientos where anterior_id = p_id;
    return nuevo_id;
  end if;

  update public.vencimientos
     set estado = 'pagado', pagado_en = now(), pagado_por = auth.uid()
   where id = p_id;

  if v.repeticion = 'unica' then
    return null;
  end if;

  ancla := coalesce(v.dia_ancla, extract(day from v.fecha)::int);

  if v.repeticion = 'personalizada' and v.repeticion_unidad = 'dias' then
    nueva := v.fecha + v.repeticion_cada;
  else
    meses := case v.repeticion
               when 'mensual'   then 1
               when 'bimestral' then 2
               when 'semestral' then 6
               when 'anual'     then 12
               else v.repeticion_cada
             end;
    inicio_mes := (date_trunc('month', v.fecha) + make_interval(months => meses))::date;
    ultimo_dia := extract(day from (inicio_mes + interval '1 month' - interval '1 day'))::int;
    nueva := inicio_mes + (least(ancla, ultimo_dia) - 1);
  end if;

  insert into public.vencimientos (
    nombre, categoria_id, fecha, repeticion, repeticion_cada, repeticion_unidad,
    monto, link_pago, nro_cliente, notas, anterior_id, dia_ancla
  ) values (
    v.nombre, v.categoria_id, nueva, v.repeticion, v.repeticion_cada, v.repeticion_unidad,
    v.monto, v.link_pago, v.nro_cliente, v.notas, p_id, ancla
  )
  returning id into nuevo_id;

  return nuevo_id;
end;
$$;

-- Deshace un "Pagado" tocado por error: lo vuelve a pendiente y borra el
-- siguiente que se había generado (si todavía no se pagó).
create or replace function public.deshacer_pago(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v          public.vencimientos%rowtype;
  siguiente  public.vencimientos%rowtype;
begin
  select * into v from public.vencimientos where id = p_id for update;
  if not found then
    raise exception 'No se encontró el vencimiento';
  end if;
  if v.estado <> 'pagado' then
    return;
  end if;

  select * into siguiente from public.vencimientos where anterior_id = p_id for update;
  if found then
    if siguiente.estado = 'pagado' then
      raise exception 'No se puede deshacer porque el vencimiento siguiente ya figura como pagado';
    end if;
    delete from public.vencimientos where id = siguiente.id;
  end if;

  update public.vencimientos
     set estado = 'pendiente', pagado_en = null, pagado_por = null
   where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------
-- CAJA DIARIA
-- ---------------------------------------------------------------------
create table public.caja_saldo_inicial (
  cuenta          text primary key check (cuenta in ('efectivo', 'mercadopago')),
  monto           numeric(14, 2) not null,
  desde           date not null,  -- primer día del mes en que se empieza a usar la caja
  actualizado_en  timestamptz not null default now()
);
create trigger caja_saldo_actualizado before update on public.caja_saldo_inicial
  for each row execute function public.tocar_actualizado();

create table public.caja_movimientos (
  id              uuid primary key default gen_random_uuid(),
  fecha           date not null,
  tipo            text not null check (tipo in ('ingreso', 'egreso')),
  cuenta          text not null check (cuenta in ('efectivo', 'mercadopago')),
  monto           numeric(14, 2) not null check (monto > 0),
  concepto        text not null check (length(trim(concepto)) between 1 and 300),
  creado_por      uuid default auth.uid() references auth.users (id) on delete set null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);
create index caja_movimientos_fecha_idx on public.caja_movimientos (fecha);
create trigger caja_movimientos_actualizado before update on public.caja_movimientos
  for each row execute function public.tocar_actualizado();

-- Resumen de un mes por cuenta. El saldo inicial se calcula siempre a partir
-- del saldo de arranque más todos los movimientos anteriores, así el saldo
-- final de un mes es exactamente el inicial del siguiente.
create or replace function public.resumen_caja(p_mes date)
returns table (cuenta text, saldo_inicial numeric, ingresos numeric, egresos numeric, saldo_final numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  with lim as (
    select date_trunc('month', p_mes)::date as ini,
           (date_trunc('month', p_mes) + interval '1 month')::date as fin
  ),
  cuentas as (
    select unnest(array['efectivo', 'mercadopago']) as cuenta
  ),
  base as (
    select c.cuenta, coalesce(s.monto, 0) as monto, s.desde
      from cuentas c
      left join public.caja_saldo_inicial s on s.cuenta = c.cuenta
  ),
  calc as (
    select b.cuenta,
           b.monto + coalesce(sum(case when m.fecha < l.ini
                                       then case m.tipo when 'ingreso' then m.monto else -m.monto end
                                  end), 0) as saldo_inicial,
           coalesce(sum(case when m.fecha >= l.ini and m.fecha < l.fin and m.tipo = 'ingreso' then m.monto end), 0) as ingresos,
           coalesce(sum(case when m.fecha >= l.ini and m.fecha < l.fin and m.tipo = 'egreso'  then m.monto end), 0) as egresos
      from base b
      cross join lim l
      left join public.caja_movimientos m
             on m.cuenta = b.cuenta
            and (b.desde is null or m.fecha >= b.desde)
     group by b.cuenta, b.monto
  )
  select cuenta, saldo_inicial, ingresos, egresos, saldo_inicial + ingresos - egresos
    from calc
   order by cuenta;
$$;

-- ---------------------------------------------------------------------
-- CONFIGURACIÓN (una sola fila)
-- ---------------------------------------------------------------------
create table public.configuracion (
  id               int primary key default 1 check (id = 1),
  dias_aviso       int not null default 3 check (dias_aviso between 1 and 60),
  aviso_mismo_dia  boolean not null default true,
  actualizado_en   timestamptz not null default now()
);
create trigger configuracion_actualizado before update on public.configuracion
  for each row execute function public.tocar_actualizado();
insert into public.configuracion (id) values (1);

-- ---------------------------------------------------------------------
-- AVISOS ENVIADOS (registro para no mandar dos veces el mismo mail)
-- ---------------------------------------------------------------------
create table public.avisos_enviados (
  id                 bigint generated always as identity primary key,
  vencimiento_id     uuid not null references public.vencimientos (id) on delete cascade,
  tipo               text not null check (tipo in ('previo', 'mismo_dia')),
  fecha_vencimiento  date not null,
  destinatarios      int not null default 0,
  enviado_en         timestamptz not null default now(),
  unique (vencimiento_id, tipo, fecha_vencimiento)
);

-- ---------------------------------------------------------------------
-- BUSCADOR: busca en eventos y vencimientos sin importar tildes ni mayúsculas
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
  ) r (origen, id, tipo, titulo, detalle, fecha, hora)
  where length(trim(q)) >= 2
  order by r.fecha desc
  limit 100;
$$;

-- =====================================================================
-- SEGURIDAD
-- =====================================================================

-- 1) Row Level Security (RLS) en TODAS las tablas.
alter table public.miembros            enable row level security;
alter table public.eventos             enable row level security;
alter table public.categorias          enable row level security;
alter table public.vencimientos        enable row level security;
alter table public.caja_saldo_inicial  enable row level security;
alter table public.caja_movimientos    enable row level security;
alter table public.configuracion       enable row level security;
alter table public.avisos_enviados     enable row level security;

-- 2) Los visitantes sin login ("anon") no tienen ningún permiso.
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon, public;
alter default privileges in schema public revoke all on tables    from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on functions from anon, public;

-- 3) Los usuarios logueados tienen permiso, pero las reglas de abajo
--    exigen además que figuren en "miembros".
grant select, insert, update, delete on
  public.eventos, public.categorias, public.vencimientos,
  public.caja_saldo_inicial, public.caja_movimientos
  to authenticated;
grant select on public.miembros, public.avisos_enviados to authenticated;
grant select, update on public.configuracion to authenticated;

grant execute on function public.es_miembro()          to authenticated;
grant execute on function public.marcar_pagado(uuid)   to authenticated;
grant execute on function public.deshacer_pago(uuid)   to authenticated;
grant execute on function public.resumen_caja(date)    to authenticated;
grant execute on function public.buscar(text)          to authenticated;

-- 4) Reglas (políticas): solo los miembros logueados.
create policy "miembros: ver" on public.miembros
  for select to authenticated using ((select public.es_miembro()));

create policy "eventos: miembros" on public.eventos
  for all to authenticated
  using ((select public.es_miembro())) with check ((select public.es_miembro()));

create policy "categorias: miembros" on public.categorias
  for all to authenticated
  using ((select public.es_miembro())) with check ((select public.es_miembro()));

create policy "vencimientos: miembros" on public.vencimientos
  for all to authenticated
  using ((select public.es_miembro())) with check ((select public.es_miembro()));

create policy "caja saldo: miembros" on public.caja_saldo_inicial
  for all to authenticated
  using ((select public.es_miembro())) with check ((select public.es_miembro()));

create policy "caja movimientos: miembros" on public.caja_movimientos
  for all to authenticated
  using ((select public.es_miembro())) with check ((select public.es_miembro()));

create policy "configuracion: ver" on public.configuracion
  for select to authenticated using ((select public.es_miembro()));
create policy "configuracion: cambiar" on public.configuracion
  for update to authenticated
  using ((select public.es_miembro())) with check ((select public.es_miembro()));

create policy "avisos: ver" on public.avisos_enviados
  for select to authenticated using ((select public.es_miembro()));

-- =====================================================================
-- CATEGORÍAS INICIALES (genéricas; se pueden renombrar o borrar desde la app)
-- =====================================================================
with s as (
  insert into public.categorias (nombre, orden) values ('Servicios', 1) returning id
), p as (
  insert into public.categorias (nombre, orden) values ('Pagos', 2) returning id
)
insert into public.categorias (nombre, padre_id, orden)
select 'Inmobiliaria', s.id, 1 from s
union all select 'Casas',       s.id, 2 from s
union all select 'Campo',       p.id, 1 from p
union all select 'Otros pagos', p.id, 2 from p;

insert into public.categorias (nombre, orden) values
  ('Autorizaciones de venta', 3),
  ('Otros', 4);
