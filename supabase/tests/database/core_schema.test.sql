-- Run with: npx supabase test db --remote   (or locally after `npx supabase start`)
--
-- Remote runs connect as the CLI's temporary login role (cli_login_postgres),
-- which has no USAGE on the `extensions` schema where pgTAP lives -- so pgTAP's
-- functions are invisible to it ("function plan(integer) does not exist").
-- The test therefore acts as `postgres` for this transaction only: it can use
-- pgTAP, create fixture users in auth.users, and switch to `authenticated` to
-- simulate a signed-in user. Everything is rolled back at the end.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
do $$
begin
  execute format(
    'set local search_path = public, extensions, %I',
    (select n.nspname
       from pg_extension e
       join pg_namespace n on n.oid = e.extnamespace
      where e.extname = 'pgtap')
  );
end
$$;

select plan(16);

-- ── Fixtures: two users (signup trigger provisions them) ────────────────────
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'a@test.flow', '{"display_name":"Alex Rivera"}', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.flow', '{}', 'authenticated', 'authenticated');

-- ── Provisioning ─────────────────────────────────────────────────────────────
select is(
  (select display_name from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'Alex Rivera', 'signup creates a profile with the display name');
select is(
  (select count(*)::int from public.domains where user_id = '11111111-1111-1111-1111-111111111111'),
  3, 'signup seeds three default domains');
select is(
  (select color from public.domains
     where user_id = '11111111-1111-1111-1111-111111111111' and name = 'Work'),
  '#4F6878', 'default Work domain uses the slate token');

-- Seed a task for user B as superuser
insert into public.tasks (id, user_id, title)
values ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'B private task');

-- ── Act as user A ────────────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select is((select count(*)::int from public.tasks), 0, 'A cannot see B''s tasks');
select is((select count(*)::int from public.profiles), 1, 'A sees only their own profile');
select is((select count(*)::int from public.domains), 3, 'A sees only their own domains');

select throws_ok(
  $$ insert into public.tasks (user_id, title)
     values ('22222222-2222-2222-2222-222222222222', 'spoof') $$,
  '42501', null, 'A cannot insert rows owned by B');

select lives_ok(
  $$ insert into public.tasks (id, user_id, title, updated_at)
     values ('aaaaaaaa-0000-0000-0000-000000000001',
             '11111111-1111-1111-1111-111111111111', 'A task', '2026-11-20T10:00:00Z') $$,
  'A can insert their own task');

-- B's task is invisible, so updating it affects nothing
update public.tasks set title = 'hacked' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.tasks where title = 'hacked'), 0,
  'A cannot update B''s task');

select throws_ok(
  $$ update public.tasks set user_id = '22222222-2222-2222-2222-222222222222'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null, 'A cannot hand a task over to B');

-- ── Last-write-wins ──────────────────────────────────────────────────────────
update public.tasks set title = 'stale edit', updated_at = '2026-11-19T10:00:00Z'
  where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select title from public.tasks where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'A task', 'an older update is ignored');

update public.tasks set title = 'fresh edit', updated_at = '2026-11-21T10:00:00Z'
  where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select title from public.tasks where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'fresh edit', 'a newer update is applied');

select ok(
  (select server_updated_at > '2026-11-21T10:00:00Z'::timestamptz
     from public.tasks where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'server_updated_at is server time, not the client timestamp');

select throws_ok(
  $$ insert into public.profiles (id) values ('11111111-1111-1111-1111-111111111111') $$,
  '42501', null, 'clients cannot insert profiles directly');

-- ── Account deletion ─────────────────────────────────────────────────────────
select lives_ok($$ select public.delete_my_account() $$, 'A can delete their account');

set local role postgres;
select is(
  (select count(*)::int from public.tasks
     where user_id = '11111111-1111-1111-1111-111111111111'),
  0, 'deleting the account cascades to A''s data');

select * from finish();
rollback;
