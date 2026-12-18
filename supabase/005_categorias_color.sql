-- =====================================================================
-- Cambio 005: color para cada categoría y 4 categorías nuevas
--
-- Cómo usarlo: Supabase > SQL Editor > New query > pegar TODO > Run.
-- Se corre una sola vez, después del 001 al 004. Si se corre de nuevo
-- no pasa nada: no duplica nada.
--
-- Qué hace:
--   1) Agrega a "categorias" un casillero opcional "color" (por ejemplo
--      '#7a4b2a'). Las categorías que ya existen quedan sin color (vacío):
--      no se cambia ningún dato que ya esté cargado. El color se puede
--      elegir después desde la app, en "Editar categorías".
--   2) Agrega las categorías principales Hacienda, Alimentos, Remate y
--      Créditos, cada una con su color. Si ya existe una con ese nombre,
--      no la vuelve a crear.
--
-- No borra ni modifica vencimientos ni categorías existentes, y no toca
-- las reglas de seguridad (RLS): la tabla sigue con las mismas reglas.
-- No tiene ningún dato real.
-- =====================================================================

begin;

-- 1) El casillero "color". Solo acepta colores escritos como #rrggbb, así
--    nadie puede meter texto raro que después se muestre en la app o en
--    los mails.
alter table public.categorias
  add column if not exists color text
  constraint categorias_color_valido check (color is null or color ~ '^#[0-9a-f]{6}$');

-- 2) Las categorías nuevas, al final de la lista.
insert into public.categorias (nombre, orden, color)
select n.nombre,
       (select coalesce(max(c.orden), 0) from public.categorias c where c.padre_id is null) + n.pos,
       n.color
from (values
  ('Hacienda',  1, '#7a4b2a'),
  ('Alimentos', 2, '#a8561c'),
  ('Remate',    3, '#7a2e4f'),
  ('Créditos',  4, '#3d4f94')
) as n (nombre, pos, color)
where not exists (
  select 1 from public.categorias c
  where c.padre_id is null and lower(trim(c.nombre)) = lower(n.nombre)
);

commit;

-- Control: muestra las categorías principales con su color.
select nombre as categoria, coalesce(color, '(sin color)') as color, orden
from public.categorias
where padre_id is null
order by orden, nombre;
