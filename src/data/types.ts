// Row shapes for the local SQLite tables (mirror supabase/migrations).
// Timestamps are ISO-8601 strings, days are YYYY-MM-DD, booleans are 0/1.

import type { Quadrant } from "@/src/constants/taxonomy";

type SyncFields = {
  user_id: string;
  created_at: string;
  updated_at: string;
  server_updated_at: string | null;
  deleted_at: string | null;
  dirty: 0 | 1;
};

export type DomainRecord = SyncFields & {
  id: string;
  name: string;
  color: string | null;
  icon: string | null;
  is_default: 0 | 1;
  sort_order: number;
};

export type ProjectRecord = SyncFields & {
  id: string;
  domain_id: string | null;
  name: string;
  due_date: string | null;
  status: "active" | "completed" | "archived";
  sort_order: number;
};

export type TaskRecord = SyncFields & {
  id: string;
  domain_id: string | null;
  project_id: string | null;
  title: string;
  notes: string | null;
  quadrant: Quadrant;
  status: "active" | "completed" | "archived";
  sort_order: number;
  due_date: string | null;
  planned_for: string | null;
  planned_time: string | null; // "HH:MM"
  completed_at: string | null;
  encrypted_content: string | null;
  encryption_iv: string | null;
  estimate_minutes: number | null;
  url: string | null;
  /** RRULE body without DTSTART, e.g. "FREQ=WEEKLY;BYDAY=MO" */
  recurrence: string | null;
  /** JSON text of ChecklistItem[] */
  checklist: string | null;
  milestone: 0 | 1;
};

export type ChecklistItem = { id: string; title: string; done: boolean };

export type FocusSessionRecord = SyncFields & {
  id: string;
  task_id: string | null;
  preset_minutes: number | null;
  duration_seconds: number;
  started_at: string;
  ended_at: string | null;
  interrupted: 0 | 1;
  notes: string | null;
};

export type HealthMetric = "water_glasses" | "steps" | "energy";

export type HealthLogRecord = SyncFields & {
  id: string;
  day: string;
  metric: HealthMetric;
  value: number;
};

export type AchievementRecord = SyncFields & {
  id: string;
  achievement_key: string;
  unlocked_at: string;
  metadata: string | null;
};
