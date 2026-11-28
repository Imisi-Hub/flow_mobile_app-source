-- ─── Task depth ─────────────────────────────────────────────────────────────
-- Estimates, links, repeat rules, checklists and project milestones on tasks;
-- an "energy" check-in metric for the morning briefing.
--
-- All new columns are nullable / defaulted, so older app builds keep syncing.
-- Limits match src/lib/validation.ts.

alter table public.tasks
  add column estimate_minutes integer check (estimate_minutes between 1 and 1440),
  add column url              text    check (char_length(url) <= 2048 and url ~* '^https?://'),
  add column recurrence       text    check (char_length(recurrence) <= 200 and recurrence ~ '^FREQ='),
  add column checklist        jsonb   check (jsonb_typeof(checklist) = 'array' and jsonb_array_length(checklist) <= 50),
  add column milestone        boolean not null default false;

-- Existing rows are not re-validated; new writes are
alter table public.tasks
  add constraint tasks_notes_length check (char_length(notes) <= 5000) not valid;

create index tasks_project_idx on public.tasks (project_id) where deleted_at is null;

-- Morning check-in: energy 1..5 stored as a daily health metric
alter table public.health_logs drop constraint health_logs_metric_check;
alter table public.health_logs
  add constraint health_logs_metric_check check (metric in ('water_glasses', 'steps', 'energy'));
