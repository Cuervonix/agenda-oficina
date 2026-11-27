-- =====================================================================
-- Cambio 002: varios avisos por vencimiento y mail propio para avisos
-- Se pega una sola vez en Supabase > SQL Editor > Run.
-- =====================================================================

-- 1) Configuración: en vez de un solo "días antes", una lista (por ejemplo 5, 3 y 1).
alter table public.configuracion
  add column dias_previos int[] not null default '{5,3,1}'
  check (
    cardinality(dias_previos) between 0 and 8
    and 1 <= all (dias_previos)
    and 60 >= all (dias_previos)
  );
update public.configuracion set dias_previos = '{5,3,1}', aviso_mismo_dia = true where id = 1;
alter table public.configuracion drop column dias_aviso;

-- 2) Registro de avisos: ahora puede haber varios por vencimiento
--    (uno por cada "días antes"). 0 = el mismo día.
alter table public.avisos_enviados add column dias_antes smallint;
update public.avisos_enviados set dias_antes = case when tipo = 'mismo_dia' then 0 else 3 end;
alter table public.avisos_enviados alter column dias_antes set not null;
do $$
declare r record;
begin
  -- Saca la regla vieja de "un solo aviso previo por vencimiento".
  for r in
    select conname from pg_constraint
    where conrelid = 'public.avisos_enviados'::regclass and contype = 'u'
  loop
    execute format('alter table public.avisos_enviados drop constraint %I', r.conname);
  end loop;
end $$;
alter table public.avisos_enviados
  add constraint avisos_enviados_unico unique (vencimiento_id, fecha_vencimiento, dias_antes);

-- 3) Miembros: un mail opcional solo para los avisos. Sirve cuando el
--    usuario entra con un alias (mail+mama@gmail.com) pero la persona
--    quiere recibir los avisos en su propia casilla.
alter table public.miembros
  add column email_avisos text
  check (email_avisos is null or email_avisos ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

-- Los miembros pueden cambiar SOLO estas dos columnas (no el nombre ni el usuario).
grant update (email_avisos, recibe_avisos) on public.miembros to authenticated;
create policy "miembros: cambiar avisos" on public.miembros
  for update to authenticated
  using ((select public.es_miembro())) with check ((select public.es_miembro()));
