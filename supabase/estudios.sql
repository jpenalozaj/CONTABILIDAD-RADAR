-- RADAR — Fase 5: migración a multi-tenant por estudio (SOLO para un
-- proyecto que YA tenía el esquema viejo de RADAR, con radar_data.user_id
-- y/o portal_links.user_id). Corre UNA SOLA VEZ en tu proyecto real.
--
-- Si estás armando un proyecto NUEVO de RADAR desde cero, NO corras este
-- archivo — aplicá schema.sql y portal_trabajador.sql nada más, ya crean
-- la forma final (estudio_id) directamente.
--
-- Qué hace, en orden:
--   1. Crea las tablas nuevas (estudios/miembros_estudio/invitaciones_estudio/
--      miembro_clientes_cartera) y las 3 funciones nuevas.
--   2. Backfill SIN PÉRDIDA: por cada user_id distinto que ya tengas en
--      radar_data (y portal_links, si existe), crea un `estudios` cuyo
--      `id` es LITERALMENTE ese mismo UUID viejo — así ninguna fila de
--      datos necesita cambiar de valor, solo se reinterpreta la columna.
--      Cada contador existente queda como 'owner' de su propio estudio.
--   3. Renombra la columna `user_id` a `estudio_id` en radar_data y
--      portal_links (si existe), y cambia su FK de auth.users a estudios.
--   4. Instala las policies finales (membership del estudio, no ownership
--      directo) — el mismo resultado final que ya traen schema.sql y
--      portal_trabajador.sql, copiado acá para que este archivo sea
--      autosuficiente y no dependa de en qué orden corras los 3 archivos.
--
-- Es seguro volver a correrlo (los pasos 1 y 4 son siempre idempotentes;
-- el 2 usa ON CONFLICT DO NOTHING; el 3 se salta solo si ya se corrió,
-- chequeando si la columna todavía se llama "user_id").

-- ========== 1. Tablas y funciones nuevas ==========

create table if not exists estudios (
  id             uuid primary key default gen_random_uuid(),
  nombre         text,
  owner_user_id  uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now()
);

create table if not exists miembros_estudio (
  estudio_id                  uuid not null references estudios(id) on delete cascade,
  user_id                     uuid not null references auth.users(id) on delete cascade,
  rol                         text not null default 'miembro' check (rol in ('owner','miembro')),
  acceso_cartera_restringido  boolean not null default false,
  created_at                  timestamptz not null default now(),
  primary key (estudio_id, user_id)
);

create index if not exists miembros_estudio_user_idx on miembros_estudio(user_id);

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

create table if not exists miembro_clientes_cartera (
  estudio_id          uuid not null references estudios(id) on delete cascade,
  user_id             uuid not null references auth.users(id) on delete cascade,
  cartera_cliente_id  text not null,
  created_at          timestamptz not null default now(),
  primary key (estudio_id, user_id, cartera_cliente_id)
);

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

-- ========== 2. Backfill: un estudio por cada contador que ya existía ==========
--
-- estudios.id se crea IGUAL al user_id viejo de cada cuenta -- cero filas
-- de radar_data cambian de valor, solo se reinterpreta la columna en el
-- paso 3. Corre antes del rename, mientras radar_data/portal_links
-- todavía tienen la columna "user_id".

insert into estudios (id, owner_user_id)
select distinct r.user_id, r.user_id
from radar_data r
where not exists (select 1 from estudios e where e.id = r.user_id)
on conflict (id) do nothing;

do $$
begin
  if to_regclass('public.portal_links') is not null
     and exists (select 1 from information_schema.columns where table_name = 'portal_links' and column_name = 'user_id') then
    insert into estudios (id, owner_user_id)
    select distinct pl.user_id, pl.user_id
    from portal_links pl
    where not exists (select 1 from estudios e where e.id = pl.user_id)
    on conflict (id) do nothing;
  end if;
end $$;

insert into miembros_estudio (estudio_id, user_id, rol)
select e.id, e.owner_user_id, 'owner'
from estudios e
where e.owner_user_id is not null
on conflict (estudio_id, user_id) do nothing;

-- ========== 3. Rename user_id -> estudio_id + retarget de FK ==========

do $$
begin
  if exists (select 1 from information_schema.columns where table_name = 'radar_data' and column_name = 'user_id') then
    alter table radar_data rename column user_id to estudio_id;
  end if;
end $$;

alter table radar_data drop constraint if exists radar_data_user_id_fkey;
alter table radar_data drop constraint if exists radar_data_estudio_id_fkey;
alter table radar_data add constraint radar_data_estudio_id_fkey
  foreign key (estudio_id) references estudios(id) on delete cascade;

alter index if exists radar_data_user_collection_idx rename to radar_data_estudio_collection_idx;
create index if not exists radar_data_estudio_collection_idx on radar_data (estudio_id, collection);

do $$
begin
  if exists (select 1 from information_schema.columns where table_name = 'portal_links' and column_name = 'user_id') then
    alter table portal_links rename column user_id to estudio_id;
  end if;
end $$;

alter table if exists portal_links drop constraint if exists portal_links_user_id_fkey;
alter table if exists portal_links drop constraint if exists portal_links_estudio_id_fkey;
alter table if exists portal_links add constraint portal_links_estudio_id_fkey
  foreign key (estudio_id) references estudios(id) on delete cascade;

alter index if exists portal_links_user_idx rename to portal_links_estudio_idx;
create index if not exists portal_links_estudio_idx on portal_links(estudio_id);

-- ========== 4. Policies finales (membership del estudio) ==========
-- Mismo contenido que instalan schema.sql/portal_trabajador.sql — repetido
-- acá a propósito para que esta migración sea autosuficiente en un solo
-- Run, sin depender de en qué orden corras los otros 2 archivos después.

alter table estudios enable row level security;
alter table miembros_estudio enable row level security;
alter table invitaciones_estudio enable row level security;
alter table miembro_clientes_cartera enable row level security;
alter table radar_data enable row level security;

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

drop policy if exists "estudios_select_miembro" on estudios;
create policy "estudios_select_miembro" on estudios
  for select using (
    exists (select 1 from miembros_estudio m where m.estudio_id = estudios.id and m.user_id = (select auth.uid()))
  );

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

drop policy if exists "miembros_estudio_delete_owner" on miembros_estudio;
create policy "miembros_estudio_delete_owner" on miembros_estudio
  for delete using (
    exists (select 1 from miembros_estudio o where o.estudio_id = miembros_estudio.estudio_id and o.user_id = (select auth.uid()) and o.rol = 'owner')
    and (
      miembros_estudio.user_id <> (select auth.uid())
      or (select count(*) from miembros_estudio o2 where o2.estudio_id = miembros_estudio.estudio_id and o2.rol = 'owner') > 1
    )
  );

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

-- portal_links / canjear_codigo_portal() / radar_data_select_portal_trabajador
-- solo si ya aplicaste portal_trabajador.sql en algún momento (Fase 1b).
do $$
begin
  if to_regclass('public.portal_links') is not null then
    alter table portal_links enable row level security;

    drop policy if exists "portal_links_contador_all" on portal_links;
    drop policy if exists "portal_links_miembro_all" on portal_links;
    create policy "portal_links_miembro_all" on portal_links
      for all using (
        exists (select 1 from miembros_estudio m where m.estudio_id = portal_links.estudio_id and m.user_id = (select auth.uid()))
      ) with check (
        exists (select 1 from miembros_estudio m where m.estudio_id = portal_links.estudio_id and m.user_id = (select auth.uid()))
      );

    drop policy if exists "portal_links_trabajador_select" on portal_links;
    create policy "portal_links_trabajador_select" on portal_links
      for select using ((select auth.uid()) = trabajador_auth_id);

    drop policy if exists "radar_data_select_portal_trabajador" on radar_data;
    create policy "radar_data_select_portal_trabajador" on radar_data
      for select using (
        exists (
          select 1 from portal_links pl
          where pl.trabajador_auth_id = (select auth.uid())
            and pl.activo = true
            and pl.estudio_id = radar_data.estudio_id
            and (
              (radar_data.collection = 'trabajadores' and radar_data.row_id = pl.trabajador_id)
              or (radar_data.collection = 'empresas' and radar_data.row_id = pl.empresa_id)
              or (
                radar_data.collection = 'remuneraciones'
                and radar_data.payload->>'trabajadorId' = pl.trabajador_id
                and exists (
                  select 1 from radar_data proc
                  where proc.estudio_id = pl.estudio_id
                    and proc.collection = 'procesos_rem'
                    and proc.payload->>'periodo' = radar_data.payload->>'periodo'
                    and proc.payload->>'estado' = 'pagado'
                )
              )
            )
        )
      );
  end if;
end $$;
