-- BORRADOR — NO APLICAR sin revisión + auth Supabase
--
-- Milestone M5 (avisos push, lado atleta). Este fichero vive A PROPÓSITO fuera
-- de `supabase/migrations/` para que nadie lo aplique por error. Para
-- encenderlo: revísalo, cópialo a `supabase/migrations/<timestamp>_push_subscriptions.sql`
-- y aplícalo con una sesión Supabase autenticada (CLI/MCP). Ver README.md.
--
-- Crea:
--   1. tabla  public.push_subscriptions        (una fila por dispositivo/endpoint)
--   2. RLS    el atleta solo ve/gestiona las suyas (athletes.user_id = auth.uid())
--   3. RPC    athlete_upsert_push_subscription  (única superficie de ALTA)
--   4. RPC    athlete_delete_push_subscription  (baja)
--
-- Las server actions en `lib/push/actions.ts` ya llaman a estas dos RPC; hoy
-- fallan con gracia (reason "not_configured") porque todavía no existen.

-- ---------------------------------------------------------------------------
-- 1. Tabla
-- ---------------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  athlete_id  uuid not null references public.athletes (id) on delete cascade,
  -- Endpoint del push service del navegador. Único: identifica el dispositivo.
  endpoint    text not null unique,
  -- Claves del cliente para cifrar el payload (base64url, tal cual las da
  -- PushSubscription.toJSON().keys).
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists push_subscriptions_athlete_id_idx
  on public.push_subscriptions (athlete_id);

comment on table public.push_subscriptions is
  'Suscripciones Web Push del atleta (M5). Alta/baja vía RPC SECURITY DEFINER; el envío lo hará el cron+web-push (paso diferido).';

-- ---------------------------------------------------------------------------
-- 2. RLS — el atleta gestiona SOLO sus propias suscripciones
-- ---------------------------------------------------------------------------
alter table public.push_subscriptions enable row level security;

-- Vínculo atleta ↔ usuario: athletes.user_id = auth.uid().
create policy "athlete selects own push subscriptions"
  on public.push_subscriptions for select
  to authenticated
  using (
    athlete_id in (select id from public.athletes where user_id = auth.uid())
  );

create policy "athlete inserts own push subscriptions"
  on public.push_subscriptions for insert
  to authenticated
  with check (
    athlete_id in (select id from public.athletes where user_id = auth.uid())
  );

create policy "athlete updates own push subscriptions"
  on public.push_subscriptions for update
  to authenticated
  using (
    athlete_id in (select id from public.athletes where user_id = auth.uid())
  )
  with check (
    athlete_id in (select id from public.athletes where user_id = auth.uid())
  );

create policy "athlete deletes own push subscriptions"
  on public.push_subscriptions for delete
  to authenticated
  using (
    athlete_id in (select id from public.athletes where user_id = auth.uid())
  );

-- NOTA: el SENDER (cron) leerá esta tabla con la service_role key, que
-- bypassa RLS. No hace falta ninguna policy extra para él.

-- ---------------------------------------------------------------------------
-- 3. RPC de alta (upsert idempotente por endpoint)
-- ---------------------------------------------------------------------------
create or replace function public.athlete_upsert_push_subscription(
  p_athlete_id uuid,
  p_endpoint   text,
  p_p256dh     text,
  p_auth       text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Guard de propiedad: el caller (auth.uid()) debe ser dueño del atleta.
  if not exists (
    select 1 from public.athletes
    where id = p_athlete_id and user_id = auth.uid()
  ) then
    raise exception 'not authorized for athlete %', p_athlete_id
      using errcode = '42501';
  end if;

  insert into public.push_subscriptions (athlete_id, endpoint, p256dh, auth, updated_at)
  values (p_athlete_id, p_endpoint, p_p256dh, p_auth, now())
  on conflict (endpoint) do update
    set athlete_id = excluded.athlete_id,
        p256dh     = excluded.p256dh,
        auth       = excluded.auth,
        updated_at = now();
end;
$$;

revoke all on function public.athlete_upsert_push_subscription(uuid, text, text, text) from public;
grant execute on function public.athlete_upsert_push_subscription(uuid, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. RPC de baja
-- ---------------------------------------------------------------------------
create or replace function public.athlete_delete_push_subscription(
  p_athlete_id uuid,
  p_endpoint   text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.athletes
    where id = p_athlete_id and user_id = auth.uid()
  ) then
    raise exception 'not authorized for athlete %', p_athlete_id
      using errcode = '42501';
  end if;

  delete from public.push_subscriptions
  where endpoint = p_endpoint and athlete_id = p_athlete_id;
end;
$$;

revoke all on function public.athlete_delete_push_subscription(uuid, text) from public;
grant execute on function public.athlete_delete_push_subscription(uuid, text) to authenticated;
