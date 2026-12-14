-- RADAR — Fase 1: persistencia real con Supabase (+ Fase 5: multi-tenant por estudio)
--
-- Como aplicar: Supabase Dashboard > SQL Editor > pegar todo este archivo > Run.
-- Es seguro volver a correrlo (usa IF NOT EXISTS / OR REPLACE en todo) —
-- PERO solo en un proyecto NUEVO que nunca corrio una version anterior de
-- este archivo. Si tu proyecto ya tenia radar_data con la columna
-- "user_id" (version pre-Fase 5), correr este archivo tal cual fallaria
-- (intentaria crear radar_data con "estudio_id" sobre una tabla que ya
-- existe con otra forma). Para esa migracion real, sin perder datos, usa
-- supabase/estudios.sql una sola vez — ver ese archivo.

-- Un "estudio" es la unidad de cuenta de RADAR: 1 o mas contadores
-- (miembros) comparten todos los datos de un mismo estudio. Se crea
-- automaticamente en el primer login de cada usuario nuevo, via
-- bootstrap_estudio() mas abajo — el cliente nunca inserta un estudio a mano.
create table if not exists estudios (
  id             uuid primary key default gen_random_uuid(),
  nombre         text,
  owner_user_id  uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now()
);

-- Quien pertenece a que estudio, y con que rol. 'owner' puede invitar y
-- eliminar miembros, y administrar el permiso de Cartera de abajo;
-- 'miembro' solo lee esa informacion (nunca la escribe) — enforced en las
-- policies, no solo escondiendo controles en la UI.
create table if not exists miembros_estudio (
  estudio_id                  uuid not null references estudios(id) on delete cascade,
  user_id                     uuid not null references auth.users(id) on delete cascade,
  rol                         text not null default 'miembro' check (rol in ('owner','miembro')),
  acceso_cartera_restringido  boolean not null default false,
  created_at                  timestamptz not null default now(),
  primary key (estudio_id, user_id)
);

create index if not exists miembros_estudio_user_idx on miembros_estudio(user_id);

-- Codigos de invitacion de un solo uso para sumar un colega al estudio
-- (mismo patron que portal_links para el Portal del Trabajador, pero para
-- invitar OTROS CONTADORES, no trabajadores).
create table if not exists invitaciones_estudio (
  id          uuid primary key default gen_random_uuid(),
  estudio_id  uuid not null references estudios(id) on delete cascade,
  codigo      text not null unique,
  creado_por  uuid not null references auth.users(id),
  usado_por   uuid references auth.users(id),
  activo      boolean not null default true,
  created_at  timestamptz not null default now()
);

create index if not exists invitaciones_estudio_estudio_idx on invitaciones_estudio(estudio_id);

-- Lista blanca de clientes de la Cartera ("Mis Clientes") visibles para un
-- miembro con acceso_cartera_restringido=true en miembros_estudio. Sin
-- filas (y el flag activo) ese miembro no ve ningun cliente todavia — el
-- owner se los asigna explicitamente, uno por uno.
create table if not exists miembro_clientes_cartera (
  estudio_id          uuid not null references estudios(id) on delete cascade,
  user_id             uuid not null references auth.users(id) on delete cascade,
  cartera_cliente_id  text not null,
  created_at          timestamptz not null default now(),
  primary key (estudio_id, user_id, cartera_cliente_id)
);

-- Una sola tabla generica guarda todas las "colecciones" del frontend
-- (empresas, plan_cuentas, evaluaciones, entries, remuneraciones,
-- documentos, tareas, log, cartera_*, etc.) como filas JSON. Esto evita
-- modelar 20+ tablas relacionales distintas mientras el modelo de datos
-- sigue evolucionando; se puede normalizar mas adelante si hace falta
-- para reportes o performance a mayor escala. El dueno de cada fila es el
-- ESTUDIO, no un usuario individual (Fase 5) — cualquier miembro del
-- estudio puede leer/escribir, igual que antes solo podia el contador
-- dueno.
create table if not exists radar_data (
  estudio_id  uuid not null references estudios(id) on delete cascade,
  collection  text not null,
  row_id      text not null,
  payload     jsonb not null,
  updated_at  timestamptz not null default now(),
  primary key (estudio_id, collection, row_id)
);

create index if not exists radar_data_estudio_collection_idx
  on radar_data (estudio_id, collection);

alter table estudios enable row level security;
alter table miembros_estudio enable row level security;
alter table invitaciones_estudio enable row level security;
alter table miembro_clientes_cartera enable row level security;
alter table radar_data enable row level security;

-- ========== Funciones SECURITY DEFINER ==========
--
-- bootstrap_estudio(): reemplaza "const userId = session.user.id" del
-- cliente viejo. Primer login de alguien nuevo -> crea un estudio + una
-- membresia 'owner' para el. Login siguiente -> devuelve el estudio donde
-- ya es miembro. Necesita SECURITY DEFINER porque el INSERT en
-- estudios/miembros_estudio no pasaria las policies de abajo (que exigen
-- ya ser miembro) corriendo con los permisos del propio usuario nuevo —
-- es exactamente el caso de "primer acceso", mismo patron que
-- canjear_codigo_portal() en portal_trabajador.sql.
create or replace function bootstrap_estudio()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_estudio_id uuid;
begin
  select estudio_id into v_estudio_id
    from miembros_estudio
    where user_id = auth.uid()
    limit 1;

  if v_estudio_id is not null then
    return v_estudio_id;
  end if;

  insert into estudios (owner_user_id) values (auth.uid())
    returning id into v_estudio_id;

  insert into miembros_estudio (estudio_id, user_id, rol)
    values (v_estudio_id, auth.uid(), 'owner');

  return v_estudio_id;
end;
$$;

revoke all on function bootstrap_estudio() from public;
grant execute on function bootstrap_estudio() to authenticated;

-- canjear_invitacion_estudio(): mismo razonamiento de seguridad que
-- canjear_codigo_portal() — nunca un UPDATE directo del cliente con una
-- policy tipo "using(usado_por is null)", porque esa policy solo exige
-- que la fila no tenga dueno todavia, no puede exigir que el cliente
-- conozca el codigo exacto. Esta funcion si fuerza la igualdad exacta.
create or replace function canjear_invitacion_estudio(p_codigo text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_estudio_id uuid;
begin
  if exists (select 1 from miembros_estudio where user_id = auth.uid()) then
    raise exception 'Ya perteneces a un estudio.';
  end if;

  update invitaciones_estudio
    set usado_por = auth.uid(), activo = false
    where codigo = p_codigo
      and activo = true
      and usado_por is null
    returning estudio_id into v_estudio_id;

  if v_estudio_id is null then
    raise exception 'Codigo invalido, ya usado, o revocado.';
  end if;

  insert into miembros_estudio (estudio_id, user_id, rol)
    values (v_estudio_id, auth.uid(), 'miembro');

  return v_estudio_id;
end;
$$;

revoke all on function canjear_invitacion_estudio(text) from public;
grant execute on function canjear_invitacion_estudio(text) to authenticated;

-- tiene_acceso_cartera_cliente(): unico punto donde el permiso nuevo de
-- "clientes de Cartera asignados por miembro" entra a las policies de
-- radar_data de mas abajo. Solo evalua algo cuando collection es una de
-- las 6 de Cartera — para el resto (empresas, asientos, remuneraciones,
-- etc.) siempre devuelve true de inmediato, cero impacto. No necesita
-- SECURITY DEFINER: solo lee miembros_estudio/miembro_clientes_cartera,
-- tablas que el propio llamador ya puede leer via sus policies (todo
-- miembro ve la lista de su estudio).
create or replace function tiene_acceso_cartera_cliente(
  p_estudio_id uuid, p_collection text, p_row_id text, p_payload jsonb
) returns boolean
language sql
stable
as $$
  select
    p_collection not in (
      'cartera_clientes', 'cartera_iva', 'cartera_imposiciones',
      'cartera_renta', 'cartera_honorarios', 'cartera_tramites'
    )
    or not exists (
      select 1 from miembros_estudio me
      where me.estudio_id = p_estudio_id
        and me.user_id = (select auth.uid())
        and me.acceso_cartera_restringido
    )
    or exists (
      select 1 from miembro_clientes_cartera mc
      where mc.estudio_id = p_estudio_id
        and mc.user_id = (select auth.uid())
        and mc.cartera_cliente_id = (
          case when p_collection = 'cartera_clientes' then p_row_id
               else p_payload->>'clienteId' end
        )
    );
$$;

-- listar_miembros_estudio(): auth.users no es accesible directo desde el
-- cliente via la API de datos -- esta funcion SECURITY DEFINER expone
-- email+rol+acceso_cartera_restringido de los miembros, pero SOLO del
-- estudio del propio llamador (nunca de otro estudio), para que la
-- pantalla "Mi Estudio" pueda mostrar con quien comparte el estudio cada
-- usuario sin necesitar la Service Role Key en el navegador.
create or replace function listar_miembros_estudio()
returns table(
  user_id uuid,
  email text,
  rol text,
  acceso_cartera_restringido boolean,
  created_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $$
  select m.user_id, u.email, m.rol, m.acceso_cartera_restringido, m.created_at
  from miembros_estudio m
  join auth.users u on u.id = m.user_id
  where m.estudio_id = (select mm.estudio_id from miembros_estudio mm where mm.user_id = auth.uid() limit 1)
  order by m.created_at asc;
$$;

revoke all on function listar_miembros_estudio() from public;
grant execute on function listar_miembros_estudio() to authenticated;

-- ========== RLS: radar_data (membership del estudio, no ownership directo) ==========
--
-- (select auth.uid()) va envuelto en subquery -- Postgres cachea el
-- resultado una sola vez por query (InitPlan) en vez de re-evaluarlo fila
-- por fila -- mismo resultado de seguridad, mejor plan de ejecucion a
-- medida que crece radar_data (patron recomendado por el propio equipo de
-- Supabase, ya usado en todo el proyecto).
drop policy if exists "radar_data_select_own" on radar_data;
create policy "radar_data_select_own" on radar_data
  for select using (
    exists (select 1 from miembros_estudio m where m.estudio_id = radar_data.estudio_id and m.user_id = (select auth.uid()))
    and tiene_acceso_cartera_cliente(radar_data.estudio_id, radar_data.collection, radar_data.row_id, radar_data.payload)
  );

drop policy if exists "radar_data_insert_own" on radar_data;
create policy "radar_data_insert_own" on radar_data
  for insert with check (
    exists (select 1 from miembros_estudio m where m.estudio_id = radar_data.estudio_id and m.user_id = (select auth.uid()))
    and tiene_acceso_cartera_cliente(radar_data.estudio_id, radar_data.collection, radar_data.row_id, radar_data.payload)
  );

drop policy if exists "radar_data_update_own" on radar_data;
create policy "radar_data_update_own" on radar_data
  for update using (
    exists (select 1 from miembros_estudio m where m.estudio_id = radar_data.estudio_id and m.user_id = (select auth.uid()))
    and tiene_acceso_cartera_cliente(radar_data.estudio_id, radar_data.collection, radar_data.row_id, radar_data.payload)
  ) with check (
    exists (select 1 from miembros_estudio m where m.estudio_id = radar_data.estudio_id and m.user_id = (select auth.uid()))
    and tiene_acceso_cartera_cliente(radar_data.estudio_id, radar_data.collection, radar_data.row_id, radar_data.payload)
  );

drop policy if exists "radar_data_delete_own" on radar_data;
create policy "radar_data_delete_own" on radar_data
  for delete using (
    exists (select 1 from miembros_estudio m where m.estudio_id = radar_data.estudio_id and m.user_id = (select auth.uid()))
    and tiene_acceso_cartera_cliente(radar_data.estudio_id, radar_data.collection, radar_data.row_id, radar_data.payload)
  );

-- ========== RLS: estudios ==========
-- Solo lectura para cualquier miembro — nunca se inserta/edita desde el
-- cliente (bootstrap_estudio() es quien crea la fila, con permisos de
-- definer que saltan RLS).
drop policy if exists "estudios_select_miembro" on estudios;
create policy "estudios_select_miembro" on estudios
  for select using (
    exists (select 1 from miembros_estudio m where m.estudio_id = estudios.id and m.user_id = (select auth.uid()))
  );

-- ========== RLS: miembros_estudio ==========
-- Cualquier miembro ve la lista completa de miembros de SU estudio (para
-- la vista de solo lectura de "Mi Estudio"). Solo un 'owner' puede
-- actualizar (rol, acceso_cartera_restringido) o eliminar una fila —
-- nunca un 'miembro' comun, ni siquiera sobre si mismo. No hay policy de
-- insert: las unicas altas pasan por bootstrap_estudio()/
-- canjear_invitacion_estudio() (SECURITY DEFINER) — un INSERT directo del
-- cliente queda denegado por default.
drop policy if exists "miembros_estudio_select" on miembros_estudio;
create policy "miembros_estudio_select" on miembros_estudio
  for select using (
    exists (select 1 from miembros_estudio m2 where m2.estudio_id = miembros_estudio.estudio_id and m2.user_id = (select auth.uid()))
  );

drop policy if exists "miembros_estudio_update_owner" on miembros_estudio;
create policy "miembros_estudio_update_owner" on miembros_estudio
  for update using (
    exists (select 1 from miembros_estudio o where o.estudio_id = miembros_estudio.estudio_id and o.user_id = (select auth.uid()) and o.rol = 'owner')
  ) with check (
    exists (select 1 from miembros_estudio o where o.estudio_id = miembros_estudio.estudio_id and o.user_id = (select auth.uid()) and o.rol = 'owner')
  );

-- Un owner no puede eliminar su propia fila si es el UNICO owner del
-- estudio (evita dejar el estudio sin nadie que pueda administrar nada).
drop policy if exists "miembros_estudio_delete_owner" on miembros_estudio;
create policy "miembros_estudio_delete_owner" on miembros_estudio
  for delete using (
    exists (select 1 from miembros_estudio o where o.estudio_id = miembros_estudio.estudio_id and o.user_id = (select auth.uid()) and o.rol = 'owner')
    and (
      miembros_estudio.user_id <> (select auth.uid())
      or (select count(*) from miembros_estudio o2 where o2.estudio_id = miembros_estudio.estudio_id and o2.rol = 'owner') > 1
    )
  );

-- ========== RLS: invitaciones_estudio ==========
-- Exclusivo del owner (select/insert/update/delete) — a diferencia de
-- miembros_estudio, un 'miembro' comun NO puede leer esta tabla: la
-- columna "codigo" es el secreto en si mismo, y dejar que cualquier
-- miembro la lea le permitiria repartir invitaciones sin ser owner.
drop policy if exists "invitaciones_estudio_select" on invitaciones_estudio;
drop policy if exists "invitaciones_estudio_insert_owner" on invitaciones_estudio;
drop policy if exists "invitaciones_estudio_update_owner" on invitaciones_estudio;
drop policy if exists "invitaciones_estudio_owner_all" on invitaciones_estudio;
create policy "invitaciones_estudio_owner_all" on invitaciones_estudio
  for all using (
    exists (select 1 from miembros_estudio o where o.estudio_id = invitaciones_estudio.estudio_id and o.user_id = (select auth.uid()) and o.rol = 'owner')
  ) with check (
    exists (select 1 from miembros_estudio o where o.estudio_id = invitaciones_estudio.estudio_id and o.user_id = (select auth.uid()) and o.rol = 'owner')
  );

-- ========== RLS: miembro_clientes_cartera ==========
-- Cualquier miembro puede leer su propia asignacion (para que "Mi
-- Estudio" se la muestre); solo el owner puede escribirla.
drop policy if exists "miembro_clientes_cartera_select" on miembro_clientes_cartera;
create policy "miembro_clientes_cartera_select" on miembro_clientes_cartera
  for select using (
    exists (select 1 from miembros_estudio m where m.estudio_id = miembro_clientes_cartera.estudio_id and m.user_id = (select auth.uid()))
  );

drop policy if exists "miembro_clientes_cartera_all_owner" on miembro_clientes_cartera;
create policy "miembro_clientes_cartera_all_owner" on miembro_clientes_cartera
  for all using (
    exists (select 1 from miembros_estudio o where o.estudio_id = miembro_clientes_cartera.estudio_id and o.user_id = (select auth.uid()) and o.rol = 'owner')
  ) with check (
    exists (select 1 from miembros_estudio o where o.estudio_id = miembro_clientes_cartera.estudio_id and o.user_id = (select auth.uid()) and o.rol = 'owner')
  );
