/**
 * repo.ts
 * Synchronous read/write helpers over the local SQLite tables. Every write
 * stamps updated_at, sets dirty = 1 and notifies listeners so the query layer
 * refreshes and the sync engine schedules a push.
 *
 * Deletes are soft (deleted_at) so they sync; reads hide deleted rows.
 */
import { randomUUID } from "expo-crypto";
import { db, LOCAL_OWNER, getKv, setKv } from "@/src/lib/sqlite";
import type { Quadrant } from "@/src/constants/taxonomy";
import { addDays, dateKey } from "@/src/lib/dates";
import { nextOccurrence } from "@/src/lib/recurrence";
import { analytics } from "@/src/lib/analytics";
import type {
  ChecklistItem,
  DomainRecord,
  FocusSessionRecord,
  HealthLogRecord,
  HealthMetric,
  ProjectRecord,
  TaskRecord,
} from "./types";

// ─── Owner + change notifications ────────────────────────────────────────────

let owner = LOCAL_OWNER;

/** Set by AuthProvider: auth user id when signed in, LOCAL_OWNER for guests. */
export function setOwner(id: string) {
  owner = id;
  // Remembered for background work (home-screen widget) that runs without the UI
  setKv("owner.current", id);
}

/** Background contexts restore the last known owner. */
export function restoreOwner() {
  owner = getKv("owner.current") ?? LOCAL_OWNER;
}
export function getOwner() {
  return owner;
}

/** "user" = edits on this device (schedule a push); "sync" = rows pulled in. */
export type ChangeSource = "user" | "sync";
type Listener = (source: ChangeSource) => void;
const listeners = new Set<Listener>();

/** Subscribe to local writes (query invalidation, sync scheduling). */
export function onLocalChange(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function emitLocalChange(source: ChangeSource = "user") {
  listeners.forEach((l) => l(source));
}

const now = () => new Date().toISOString();

// ─── Domains ──────────────────────────────────────────────────────────────────

// Local mirror of the server's handle_new_user() defaults
const DEFAULT_DOMAINS = [
  { name: "Work", color: "#4F6878", icon: "briefcase" },
  { name: "Personal", color: "#5A7D5D", icon: "person" },
  { name: "Family", color: "#A87B48", icon: "people" },
];

export function listDomains(): DomainRecord[] {
  return db.getAllSync<DomainRecord>(
    "SELECT * FROM domains WHERE user_id = ? AND deleted_at IS NULL ORDER BY sort_order",
    [owner]
  );
}

/** Guests (and first launch before a pull) get the three default domains. */
export function ensureDefaultDomains(): void {
  const existing = db.getFirstSync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM domains WHERE user_id = ?",
    [owner]
  );
  if ((existing?.n ?? 0) > 0) return;
  db.withTransactionSync(() => {
    DEFAULT_DOMAINS.forEach((d, i) => {
      db.runSync(
        `INSERT INTO domains (id, user_id, name, color, icon, is_default, sort_order)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [randomUUID(), owner, d.name, d.color, d.icon, i]
      );
    });
  });
  emitLocalChange();
}

// ─── Projects ─────────────────────────────────────────────────────────────────

export function listProjects(): ProjectRecord[] {
  return db.getAllSync<ProjectRecord>(
    `SELECT * FROM projects WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY status = 'active' DESC, sort_order, created_at`,
    [owner]
  );
}

export type ProjectInput = {
  name: string;
  domain_id: string | null;
  due_date?: string | null;
};

export function createProject(input: ProjectInput): string {
  const id = randomUUID();
  db.runSync(
    `INSERT INTO projects (id, user_id, domain_id, name, due_date, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, owner, input.domain_id, input.name.trim(), input.due_date ?? null, now()]
  );
  emitLocalChange();
  return id;
}

export function updateProject(id: string, patch: Partial<ProjectInput & { status: ProjectRecord["status"] }>) {
  updateRow("projects", id, patch);
}

export function deleteProject(id: string) {
  db.withTransactionSync(() => {
    softDelete("projects", id);
    // Keep the tasks, just detach them
    db.runSync(
      "UPDATE tasks SET project_id = NULL, updated_at = ?, dirty = 1 WHERE project_id = ?",
      [now(), id]
    );
  });
  emitLocalChange();
}

// ─── Tasks ────────────────────────────────────────────────────────────────────

export function listTasks(): TaskRecord[] {
  return db.getAllSync<TaskRecord>(
    `SELECT * FROM tasks WHERE user_id = ? AND deleted_at IS NULL AND status != 'archived'
     ORDER BY sort_order, created_at`,
    [owner]
  );
}

export type TaskInput = {
  title: string;
  domain_id: string | null;
  quadrant: Quadrant;
  project_id?: string | null;
  notes?: string | null;
  due_date?: string | null;
  planned_for?: string | null;
  planned_time?: string | null;
  estimate_minutes?: number | null;
  url?: string | null;
  recurrence?: string | null;
  checklist?: ChecklistItem[] | null;
  milestone?: boolean;
};

/** SQLite column values for the optional task fields. */
function taskColumns(input: Partial<TaskInput>): Record<string, string | number | null | undefined> {
  const { checklist, milestone, ...rest } = input;
  return {
    ...rest,
    checklist: checklist === undefined ? undefined : checklist && checklist.length ? JSON.stringify(checklist) : null,
    milestone: milestone === undefined ? undefined : milestone ? 1 : 0,
  };
}

export function createTask(input: TaskInput): string {
  const id = randomUUID();
  const cols = taskColumns(input);
  db.runSync(
    `INSERT INTO tasks (id, user_id, domain_id, project_id, title, notes, quadrant,
                        due_date, planned_for, planned_time, estimate_minutes, url,
                        recurrence, checklist, milestone, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      owner,
      input.domain_id,
      input.project_id ?? null,
      input.title.trim(),
      input.notes ?? null,
      input.quadrant,
      input.due_date ?? null,
      input.planned_for ?? null,
      input.planned_time ?? null,
      cols.estimate_minutes ?? null,
      cols.url ?? null,
      cols.recurrence ?? null,
      cols.checklist ?? null,
      cols.milestone ?? 0,
      now(),
    ]
  );
  emitLocalChange();
  analytics.track("task_created", {
    has_date: !!input.planned_for,
    has_time: !!input.planned_time,
    has_estimate: !!input.estimate_minutes,
    repeats: !!input.recurrence,
    in_project: !!input.project_id,
  });
  return id;
}

export function updateTask(id: string, patch: Partial<TaskInput>) {
  updateRow("tasks", id, taskColumns(patch));
}

/**
 * Complete / reopen a task. Completing a repeating task also creates its next
 * occurrence (fresh checklist) and returns that day, e.g. for a toast.
 */
export function setTaskDone(id: string, done: boolean): { nextDay: string | null } {
  const t = now();
  let nextDay: string | null = null;
  db.withTransactionSync(() => {
    db.runSync(
      `UPDATE tasks SET status = ?, completed_at = ?, updated_at = ?, dirty = 1 WHERE id = ?`,
      [done ? "completed" : "active", done ? t : null, t, id]
    );
    if (!done) return;
    const row = db.getFirstSync<TaskRecord>("SELECT * FROM tasks WHERE id = ?", [id]);
    if (!row?.recurrence) return;
    const today = dateKey(new Date());
    // From the later of its planned day and today, so a late finish doesn't
    // queue up a backlog of missed repeats
    const from = row.planned_for && row.planned_for > today ? row.planned_for : today;
    nextDay = nextOccurrence(row.recurrence, from, row.planned_for ?? from);
    if (!nextDay) return;
    const checklist = row.checklist
      ? JSON.stringify((JSON.parse(row.checklist) as ChecklistItem[]).map((c) => ({ ...c, done: false })))
      : null;
    db.runSync(
      `INSERT INTO tasks (id, user_id, domain_id, project_id, title, notes, quadrant, planned_for,
                          planned_time, estimate_minutes, url, recurrence, checklist, milestone, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        randomUUID(), row.user_id, row.domain_id, row.project_id, row.title, row.notes, row.quadrant, nextDay,
        row.planned_time, row.estimate_minutes, row.url, row.recurrence, checklist, row.milestone, t,
      ]
    );
    // The finished instance no longer repeats (reopening it won't fork again)
    db.runSync("UPDATE tasks SET recurrence = NULL WHERE id = ?", [id]);
  });
  emitLocalChange();
  if (done) analytics.track("task_completed", { repeats: !!nextDay });
  return { nextDay };
}

/** Move a task to another day (null = someday) -- triage, swipe, snooze. */
export function planTask(id: string, day: string | null) {
  updateRow("tasks", id, { planned_for: day, ...(day ? {} : { planned_time: null }) });
}

/** Persist a manual order (drag to reorder): positions become sort_order 1..n. */
export function reorderTasks(ids: string[]) {
  const t = now();
  db.withTransactionSync(() => {
    ids.forEach((id, i) => {
      db.runSync("UPDATE tasks SET sort_order = ?, updated_at = ?, dirty = 1 WHERE id = ?", [i + 1, t, id]);
    });
  });
  emitLocalChange();
}

/** Snooze to tomorrow. */
export function snoozeTask(id: string) {
  planTask(id, dateKey(addDays(new Date(), 1)));
}

export function toggleChecklistItem(task: { id: string; checklist: ChecklistItem[] }, itemId: string) {
  updateTask(task.id, {
    checklist: task.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)),
  });
}

/** Restore a soft-deleted task (toast "Undo"). */
export function restoreTask(id: string) {
  db.runSync("UPDATE tasks SET deleted_at = NULL, updated_at = ?, dirty = 1 WHERE id = ?", [now(), id]);
  emitLocalChange();
}

export function deleteTask(id: string) {
  softDelete("tasks", id);
  emitLocalChange();
}

// ─── Focus sessions ───────────────────────────────────────────────────────────

export function listFocusSessions(sinceIso: string): FocusSessionRecord[] {
  return db.getAllSync<FocusSessionRecord>(
    `SELECT * FROM focus_sessions WHERE user_id = ? AND deleted_at IS NULL AND started_at >= ?
     ORDER BY started_at`,
    [owner, sinceIso]
  );
}

export function recordFocusSession(input: {
  task_id: string | null;
  preset_minutes: number;
  duration_seconds: number;
  started_at: string;
  ended_at: string;
  interrupted: boolean;
}): string {
  const id = randomUUID();
  db.runSync(
    `INSERT INTO focus_sessions (id, user_id, task_id, preset_minutes, duration_seconds,
                                 started_at, ended_at, interrupted, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      owner,
      input.task_id,
      input.preset_minutes,
      Math.max(0, Math.round(input.duration_seconds)),
      input.started_at,
      input.ended_at,
      input.interrupted ? 1 : 0,
      now(),
    ]
  );
  emitLocalChange();
  return id;
}

// ─── Health logs ──────────────────────────────────────────────────────────────

export function listHealthLogs(sinceDay: string): HealthLogRecord[] {
  return db.getAllSync<HealthLogRecord>(
    "SELECT * FROM health_logs WHERE user_id = ? AND deleted_at IS NULL AND day >= ?",
    [owner, sinceDay]
  );
}

/** Add `delta` to today's (or `day`'s) total for a metric. */
export function incrementHealth(metric: HealthMetric, delta: number, day = dateKey(new Date())) {
  db.runSync(
    `INSERT INTO health_logs (id, user_id, day, metric, value, updated_at)
     VALUES (?, ?, ?, ?, MAX(0, ?), ?)
     ON CONFLICT (user_id, day, metric) DO UPDATE SET
       value = MAX(0, value + excluded.value),
       updated_at = excluded.updated_at,
       deleted_at = NULL,
       dirty = 1`,
    [randomUUID(), owner, day, metric, delta, now()]
  );
  emitLocalChange();
}

/** Set today's (or `day`'s) value outright -- energy check-in, water fix-ups. */
export function setHealthValue(metric: HealthMetric, value: number, day = dateKey(new Date())) {
  db.runSync(
    `INSERT INTO health_logs (id, user_id, day, metric, value, updated_at)
     VALUES (?, ?, ?, ?, MAX(0, ?), ?)
     ON CONFLICT (user_id, day, metric) DO UPDATE SET
       value = MAX(0, excluded.value),
       updated_at = excluded.updated_at,
       deleted_at = NULL,
       dirty = 1`,
    [randomUUID(), owner, day, metric, value, now()]
  );
  emitLocalChange();
}

// ─── Generic helpers ──────────────────────────────────────────────────────────

type EditableTable = "projects" | "tasks";

function updateRow(table: EditableTable, id: string, patch: Record<string, unknown>) {
  const keys = Object.keys(patch).filter((k) => patch[k] !== undefined);
  if (keys.length === 0) return;
  const assignments = keys.map((k) => `${k} = ?`).join(", ");
  const values = keys.map((k) => {
    const v = patch[k];
    return typeof v === "string" && (k === "title" || k === "name") ? v.trim() : (v as string | number | null);
  });
  db.runSync(
    `UPDATE ${table} SET ${assignments}, updated_at = ?, dirty = 1 WHERE id = ?`,
    [...values, now(), id]
  );
  emitLocalChange();
}

function softDelete(table: "projects" | "tasks", id: string) {
  const t = now();
  db.runSync(`UPDATE ${table} SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?`, [t, t, id]);
}
