-- ─── Security by design: audit log + rate limits ────────────────────────────
--
-- audit_log   Append-only record of security- and billing-relevant events:
--             account created, sign-in identity linked (Google / Apple),
--             data exported, account deleted, AI quota blocks, API errors
--             worth investigating. NOT every task edit (sync timestamps cover
--             that). user_id is deliberately not a foreign key, so the record
--             survives account deletion. Metadata never holds task content.
--             Sign-ins and failed logins are recorded by Supabase Auth itself
--             (auth.audit_log_entries).
--
-- api_rate_limits
--             Fixed-window counters used by the Flow API (supabase/functions/
--             api) through api_rate_limit_hit(): per-user request limits and
--             the daily AI allowance. Only the service role can touch it.

create table public.audit_log (
  id          bigint generated always as identity primary key,
  user_id     uuid,
  action      text not null check (action ~ '^[a-z][a-z0-9_.]{1,63}$'),
  metadata    jsonb not null default '{}'::jsonb
                check (jsonb_typeof(metadata) = 'object' and pg_column_size(metadata) <= 4096),
  request_id  text check (char_length(request_id) <= 64),
  created_at  timestamptz not null default now()
);

create index audit_log_user_idx on public.audit_log (user_id, created_at desc);
create index audit_log_action_idx on public.audit_log (action, created_at desc);

alter table public.audit_log enable row level security;
-- People can read their own history (transparency); nobody can edit it.
create policy "Owner can read own audit events" on public.audit_log
  for select to authenticated using ((select auth.uid()) = user_id);
revoke insert, update, delete on public.audit_log from authenticated, anon;
grant select on public.audit_log to authenticated;

-- Writes go through this function only (service role / security definer code)
create or replace function public.log_audit_event(
  p_user_id uuid,
  p_action text,
  p_metadata jsonb default '{}'::jsonb,
  p_request_id text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log (user_id, action, metadata, request_id)
  values (p_user_id, p_action, coalesce(p_metadata, '{}'::jsonb), p_request_id);
$$;

revoke execute on function public.log_audit_event(uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.log_audit_event(uuid, text, jsonb, text) to service_role;

-- ── Automatic audit events ──────────────────────────────────────────────────

create or replace function public.audit_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.log_audit_event(
    new.id,
    'account.created',
    jsonb_build_object('provider', coalesce(new.raw_app_meta_data ->> 'provider', 'email'))
  );
  return new;
end;
$$;
revoke execute on function public.audit_new_user() from public, anon, authenticated;

create trigger on_auth_user_created_audit
  after insert on auth.users
  for each row execute function public.audit_new_user();

create or replace function public.audit_identity_linked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.provider <> 'email' then
    perform public.log_audit_event(new.user_id, 'auth.identity_linked', jsonb_build_object('provider', new.provider));
  end if;
  return new;
end;
$$;
revoke execute on function public.audit_identity_linked() from public, anon, authenticated;

create trigger on_auth_identity_linked_audit
  after insert on auth.identities
  for each row execute function public.audit_identity_linked();

-- Account deletion now leaves an audit record (no personal data in it)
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
  perform public.log_audit_event(uid, 'account.deleted');
  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ── Rate limits ─────────────────────────────────────────────────────────────

create table public.api_rate_limits (
  user_id      uuid not null,
  bucket       text not null check (char_length(bucket) <= 40),
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (user_id, bucket, window_start)
);

alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from authenticated, anon;

/**
 * Records one hit in the current fixed window and returns true while the
 * caller is within `p_limit` hits per `p_window_seconds`. Old windows for
 * the same bucket are pruned as we go.
 */
create or replace function public.api_rate_limit_hit(
  p_user_id uuid,
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n integer;
begin
  insert into public.api_rate_limits as r (user_id, bucket, window_start, hits)
  values (p_user_id, p_bucket, w, 1)
  on conflict (user_id, bucket, window_start) do update set hits = r.hits + 1
  returning hits into n;

  delete from public.api_rate_limits
  where user_id = p_user_id and bucket = p_bucket and window_start < w;

  return n <= p_limit;
end;
$$;

revoke execute on function public.api_rate_limit_hit(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.api_rate_limit_hit(uuid, text, integer, integer) to service_role;
