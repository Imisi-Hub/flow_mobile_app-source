import * as SQLite from "expo-sqlite";

// ─── Local SQLite Database ────────────────────────────────────────────────────
//
// The device's source of truth (local-first). Tables mirror the Supabase
// schema (supabase/migrations) plus a `dirty` flag that the sync engine
// pushes. Dates are ISO-8601 strings; days are YYYY-MM-DD.
//
// Guests: rows are owned by LOCAL_OWNER until sign-in, when adoptGuestData()
// re-owns them to the auth user so they sync up.
//
// Migrations run in order and are tracked with PRAGMA user_version.

export const LOCAL_OWNER = "local";

const DB_NAME = "flow.db";

export const db = SQLite.openDatabaseSync(DB_NAME);

const SYNC_COLUMNS = `
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  server_updated_at TEXT,
  deleted_at        TEXT,
  dirty             INTEGER NOT NULL DEFAULT 1`;

const MIGRATIONS: string[] = [
  // v1 -- replaces the unused scaffold tables
  `
  DROP TABLE IF EXISTS tasks;
  DROP TABLE IF EXISTS focus_sessions;
  DROP TABLE IF EXISTS streaks;
  DROP TABLE IF EXISTS _meta;

  CREATE TABLE domains (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL,
    name        TEXT NOT NULL,
    color       TEXT,
    icon        TEXT,
    is_default  INTEGER NOT NULL DEFAULT 0,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    ${SYNC_COLUMNS}
  );

  CREATE TABLE projects (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL,
    domain_id   TEXT,
    name        TEXT NOT NULL,
    due_date    TEXT,
    status      TEXT NOT NULL DEFAULT 'active',
    sort_order  INTEGER NOT NULL DEFAULT 0,
    ${SYNC_COLUMNS}
  );

  CREATE TABLE tasks (
    id                TEXT PRIMARY KEY,
    user_id           TEXT NOT NULL,
    domain_id         TEXT,
    project_id        TEXT,
    title             TEXT NOT NULL,
    notes             TEXT,
    quadrant          TEXT NOT NULL DEFAULT 'Q2',
    status            TEXT NOT NULL DEFAULT 'active',
    sort_order        INTEGER NOT NULL DEFAULT 0,
    due_date          TEXT,
    planned_for       TEXT,
    planned_time      TEXT,
    completed_at      TEXT,
    encrypted_content TEXT,
    encryption_iv     TEXT,
    ${SYNC_COLUMNS}
  );
  CREATE INDEX tasks_planned_idx ON tasks (planned_for);
  CREATE INDEX tasks_completed_idx ON tasks (completed_at);

  CREATE TABLE focus_sessions (
    id                TEXT PRIMARY KEY,
    user_id           TEXT NOT NULL,
    task_id           TEXT,
    preset_minutes    INTEGER,
    duration_seconds  INTEGER NOT NULL DEFAULT 0,
    started_at        TEXT NOT NULL,
    ended_at          TEXT,
    interrupted       INTEGER NOT NULL DEFAULT 0,
    notes             TEXT,
    ${SYNC_COLUMNS}
  );
  CREATE INDEX focus_sessions_started_idx ON focus_sessions (started_at);

  CREATE TABLE health_logs (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL,
    day         TEXT NOT NULL,
    metric      TEXT NOT NULL,
    value       INTEGER NOT NULL DEFAULT 0,
    ${SYNC_COLUMNS},
    UNIQUE (user_id, day, metric)
  );

  CREATE TABLE achievements (
    id              TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL,
    achievement_key TEXT NOT NULL,
    unlocked_at     TEXT NOT NULL,
    metadata        TEXT,
    ${SYNC_COLUMNS},
    UNIQUE (user_id, achievement_key)
  );

  -- Per-table pull cursor (max server_updated_at seen)
  CREATE TABLE sync_state (
    table_name TEXT PRIMARY KEY,
    cursor     TEXT
  );

  -- Small key/value store (settings, onboarding flags)
  CREATE TABLE kv (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
  // v2 -- task depth: estimate, link, repeat rule, checklist, milestone flag
  `
  ALTER TABLE tasks ADD COLUMN estimate_minutes INTEGER;
  ALTER TABLE tasks ADD COLUMN url TEXT;
  ALTER TABLE tasks ADD COLUMN recurrence TEXT;
  ALTER TABLE tasks ADD COLUMN checklist TEXT;
  ALTER TABLE tasks ADD COLUMN milestone INTEGER NOT NULL DEFAULT 0;
  CREATE INDEX tasks_project_idx ON tasks (project_id);
  `,
];

/** Tables that sync with Supabase, in foreign-key order (parents first). */
export const SYNCED_TABLES = [
  "domains",
  "projects",
  "tasks",
  "focus_sessions",
  "health_logs",
  "achievements",
] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export async function initializeDatabase(): Promise<void> {
  await db.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = OFF;");
  const row = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  let version = row?.user_version ?? 0;

  while (version < MIGRATIONS.length) {
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}

// ─── Ownership ────────────────────────────────────────────────────────────────

/** Re-own guest rows to the signed-in user and mark them for upload. */
export function adoptGuestData(userId: string): void {
  db.withTransactionSync(() => {
    for (const table of SYNCED_TABLES) {
      db.runSync(`UPDATE ${table} SET user_id = ?, dirty = 1 WHERE user_id = ?`, [userId, LOCAL_OWNER]);
    }
  });
}

/** Wipe all local data (sign-out on a shared device, account deletion). */
export function clearLocalData(): void {
  db.withTransactionSync(() => {
    for (const table of SYNCED_TABLES) db.runSync(`DELETE FROM ${table}`);
    db.runSync("DELETE FROM sync_state");
  });
}

// ─── Key/value ────────────────────────────────────────────────────────────────

export function getKv(key: string): string | null {
  return db.getFirstSync<{ value: string }>("SELECT value FROM kv WHERE key = ?", [key])?.value ?? null;
}

export function setKv(key: string, value: string): void {
  db.runSync(
    "INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [key, value]
  );
}
