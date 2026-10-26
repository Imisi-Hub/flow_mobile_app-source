/**
 * repo.ts
 * Synchronous read/write helpers over the local SQLite tables. Every write
 * stamps updated_at, sets dirty = 1 and notifies listeners so the query layer
 * refreshes and the sync engine schedules a push.
 *
 * Deletes are soft (deleted_at) so they sync; reads hide deleted rows.
 */
import { randomUUID } from "expo-crypto";
import { db, LOCAL_OWNER } from "@/src/lib/sqlite";
import type { Quadrant } from "@/src/constants/taxonomy";
import { dateKey } from "@/src/lib/dates";
import type {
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
};

export function createTask(input: TaskInput): string {
  const id = randomUUID();
  db.runSync(
    `INSERT INTO tasks (id, user_id, domain_id, project_id, title, notes, quadrant,
                        due_date, planned_for, planned_time, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      now(),
    ]
  );
  emitLocalChange();
  return id;
}

export function updateTask(id: string, patch: Partial<TaskInput>) {
  updateRow("tasks", id, patch);
}

export function setTaskDone(id: string, done: boolean) {
  const t = now();
  db.runSync(
    `UPDATE tasks SET status = ?, completed_at = ?, updated_at = ?, dirty = 1 WHERE id = ?`,
    [done ? "completed" : "active", done ? t : null, t, id]
  );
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
