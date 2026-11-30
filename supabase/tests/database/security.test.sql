-- Security by design: audit log, rate limits, task-depth constraints.
-- Run with: npx supabase test db --remote   (same setup notes as core_schema)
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

select plan(14);

insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data, aud, role)
values
  ('33333333-3333-3333-3333-333333333333', 'c@test.flow', '{}', '{"provider":"google"}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'd@test.flow', '{}', '{}', 'authenticated', 'authenticated');

-- ── Audit: automatic events ─────────────────────────────────────────────────
select is(
  (select metadata ->> 'provider' from public.audit_log
     where user_id = '33333333-3333-3333-3333-333333333333' and action = 'account.created'),
  'google', 'account creation is audited with the provider');

-- ── Rate limits (service role only) ─────────────────────────────────────────
select ok(public.api_rate_limit_hit('33333333-3333-3333-3333-333333333333', 'test', 2, 60), 'first hit allowed');
select ok(public.api_rate_limit_hit('33333333-3333-3333-3333-333333333333', 'test', 2, 60), 'second hit allowed');
select ok(not public.api_rate_limit_hit('33333333-3333-3333-3333-333333333333', 'test', 2, 60), 'third hit over the limit');
select ok(public.api_rate_limit_hit('44444444-4444-4444-4444-444444444444', 'test', 2, 60), 'limits are per user');

-- ── Task-depth constraints ──────────────────────────────────────────────────
select throws_ok(
  $$ insert into public.tasks (user_id, title, url) values ('33333333-3333-3333-3333-333333333333', 'x', 'javascript:alert(1)') $$,
  '23514', null, 'only http(s) links are stored');
select throws_ok(
  $$ insert into public.tasks (user_id, title, estimate_minutes) values ('33333333-3333-3333-3333-333333333333', 'x', 0) $$,
  '23514', null, 'estimates must be positive');
select lives_ok(
  $$ insert into public.tasks (user_id, title, recurrence, checklist, milestone)
     values ('33333333-3333-3333-3333-333333333333', 'Standup', 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
             '[{"id":"1","title":"notes","done":false}]', true) $$,
  'repeat rule, checklist and milestone are accepted');

-- ── Act as user C ───────────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);

select throws_ok(
  $$ insert into public.audit_log (user_id, action) values ('33333333-3333-3333-3333-333333333333', 'fake.event') $$,
  '42501', null, 'users cannot write to the audit log');
select throws_ok(
  $$ select public.api_rate_limit_hit('33333333-3333-3333-3333-333333333333', 'test', 1000, 60) $$,
  '42501', null, 'users cannot reset or bump rate limits');
select throws_ok(
  $$ select public.log_audit_event('33333333-3333-3333-3333-333333333333', 'fake.event') $$,
  '42501', null, 'users cannot call the audit writer');
select is(
  (select count(*)::int from public.audit_log where user_id <> '33333333-3333-3333-3333-333333333333'),
  0, 'users only see their own audit events');

select lives_ok($$ select public.delete_my_account() $$, 'C can delete their account');

set local role postgres;
select is(
  (select count(*)::int from public.audit_log
     where user_id = '33333333-3333-3333-3333-333333333333' and action = 'account.deleted'),
  1, 'account deletion leaves an audit record');

select * from finish();
rollback;
