-- ─── Flow — core schema ──────────────────────────────────────────────────────
-- Tables: profiles, domains, projects, tasks, focus_sessions, health_logs,
-- achievements. Replaces the draft supabase/schema.sql.
--
-- Sync model (see src/features/sync):
--   * Clients generate UUIDs and write `updated_at` from the device clock.
--   * `server_updated_at` is set by the server on every write and is the pull
--     cursor -- it never depends on device clocks.
--   * `deleted_at` is a soft-delete tombstone so deletions sync.
--   * Updates carrying an older `updated_at` than the stored row are ignored
--     (last-write-wins).
--
-- Streaks/XP are derived from tasks + focus_sessions, so there is no streaks
-- table.

-- ── Shared trigger functions ────────────────────────────────────────────────

create or replace function public.touch_server_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.server_updated_at := now();
  return new;
end;
$$;

-- Last-write-wins: keep the stored row when an incoming update is older.
create or replace function public.last_write_wins()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.updated_at < old.updated_at then
    return old;
  end if;
  return new;
end;
$$;

-- ── Profiles ────────────────────────────────────────────────────────────────

create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  display_name      text check (char_length(display_name) <= 80),
  timezone          text not null default 'UTC',
  settings          jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  server_updated_at timestamptz not null default now()
);

-- ── Domains ─────────────────────────────────────────────────────────────────

create table public.domains (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  name              text not null check (char_length(name) between 1 and 40),
  color             text,
  icon              text,
  is_default        boolean not null default false,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  server_updated_at timestamptz not null default now(),
  deleted_at        timestamptz,
  unique (user_id, name)
);

-- ── Projects ────────────────────────────────────────────────────────────────

create table public.projects (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  domain_id         uuid references public.domains (id) on delete set null,
  name              text not null check (char_length(name) between 1 and 120),
  due_date          date,
  status            text not null default 'active'
                      check (status in ('active', 'completed', 'archived')),
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  server_updated_at timestamptz not null default now(),
  deleted_at        timestamptz
);

-- ── Tasks ───────────────────────────────────────────────────────────────────
-- quadrant: Q1 Do Now · Q2 Schedule · Q3 Delegate · Q4 Eliminate

create table public.tasks (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  domain_id         uuid references public.domains (id) on delete set null,
  project_id        uuid references public.projects (id) on delete set null,
  title             text not null check (char_length(title) between 1 and 300),
  notes             text,
  quadrant          text not null default 'Q2' check (quadrant in ('Q1', 'Q2', 'Q3', 'Q4')),
  status            text not null default 'active'
                      check (status in ('active', 'completed', 'archived')),
  sort_order        integer not null default 0,
  due_date          date,
  planned_for       date,            -- the day it appears on Today
  planned_time      time,            -- optional slot within that day
  completed_at      timestamptz,
  -- Vault: AES-256-GCM ciphertext; the key never leaves the device
  encrypted_content text,
  encryption_iv     text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  server_updated_at timestamptz not null default now(),
  deleted_at        timestamptz,
  check ((status = 'completed') = (completed_at is not null))
);

-- ── Focus sessions ──────────────────────────────────────────────────────────

create table public.focus_sessions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  task_id           uuid references public.tasks (id) on delete set null,
  preset_minutes    integer check (preset_minutes > 0),
  duration_seconds  integer not null default 0 check (duration_seconds >= 0),
  started_at        timestamptz not null,
  ended_at          timestamptz,
  interrupted       boolean not null default false,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  server_updated_at timestamptz not null default now(),
  deleted_at        timestamptz
);

-- ── Health logs ─────────────────────────────────────────────────────────────
-- One row per user, day and metric (daily total).

create table public.health_logs (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  day               date not null,
  metric            text not null check (metric in ('water_glasses', 'steps')),
  value             integer not null default 0 check (value >= 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  server_updated_at timestamptz not null default now(),
  deleted_at        timestamptz,
  unique (user_id, day, metric)
);

-- ── Achievements ────────────────────────────────────────────────────────────

create table public.achievements (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  achievement_key   text not null,
  unlocked_at       timestamptz not null default now(),
  metadata          jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  server_updated_at timestamptz not null default now(),
  deleted_at        timestamptz,
  unique (user_id, achievement_key)
);

-- ── Triggers, indexes, RLS, grants (same for every user-owned table) ─────────

do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'domains', 'projects', 'tasks',
                           'focus_sessions', 'health_logs', 'achievements']
  loop
    execute format(
      'create trigger %1$s_touch before insert or update on public.%1$I
         for each row execute function public.touch_server_updated_at()', t);
    execute format(
      'create trigger %1$s_lww before update on public.%1$I
         for each row execute function public.last_write_wins()', t);

    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;

  -- Owner-only policies. profiles is keyed by id, everything else by user_id.
  foreach t in array array['domains', 'projects', 'tasks',
                           'focus_sessions', 'health_logs', 'achievements']
  loop
    execute format(
      'create index %1$s_user_sync_idx on public.%1$I (user_id, server_updated_at)', t);
    execute format(
      'create policy "Owner can read" on public.%I for select to authenticated
         using ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "Owner can insert" on public.%I for insert to authenticated
         with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "Owner can update" on public.%I for update to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "Owner can delete" on public.%I for delete to authenticated
         using ((select auth.uid()) = user_id)', t);
  end loop;
end
$$;

create policy "Owner can read" on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "Owner can update" on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
-- Profiles are created by the signup trigger and removed with the auth user.
revoke insert, delete on public.profiles from authenticated;

create index tasks_user_planned_idx on public.tasks (user_id, planned_for)
  where deleted_at is null;
create index tasks_project_idx on public.tasks (project_id) where project_id is not null;
create index focus_sessions_user_started_idx on public.focus_sessions (user_id, started_at);

-- ── New-user provisioning ───────────────────────────────────────────────────
-- Profile + the three default domains (colours match src/constants/theme.ts).

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''));

  insert into public.domains (user_id, name, color, icon, is_default, sort_order)
  values
    (new.id, 'Work',     '#4F6878', 'briefcase', true, 0),
    (new.id, 'Personal', '#5A7D5D', 'person',    true, 1),
    (new.id, 'Family',   '#A87B48', 'people',    true, 2);

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Account deletion ────────────────────────────────────────────────────────
-- Store policies require in-app account deletion. Deleting the auth user
-- cascades to every table above. Callable only by the signed-in user, for
-- themselves -- no service key in the app.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
