-- =====================================================================
-- Cambio 003: permisos para el programa de avisos (GitHub Actions).
-- Ese programa entra con la clave "secret" (rol service_role). Solo puede
-- leer lo necesario para armar los mails y anotar los avisos mandados.
-- Se pega una sola vez en Supabase > SQL Editor > Run.
-- =====================================================================

grant usage on schema public to service_role;
grant select on public.configuracion, public.miembros, public.vencimientos, public.categorias to service_role;
grant select, insert, delete on public.avisos_enviados to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Control: muestra una tablita con los permisos que quedaron.
select table_name as tabla, privilege_type as permiso
from information_schema.role_table_grants
where grantee = 'service_role'
  and table_schema = 'public'
  and table_name in ('configuracion', 'miembros', 'vencimientos', 'categorias', 'avisos_enviados')
  and privilege_type in ('SELECT', 'INSERT', 'DELETE')
order by 1, 2;
