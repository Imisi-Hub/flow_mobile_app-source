/**
 * mapping.ts
 * Pure conversions between local SQLite rows and Supabase rows, plus the
 * merge rule. No I/O -- unit-tested in __tests__/mapping.test.ts.
 */
import type { SyncedTable } from "@/src/lib/sqlite";

type Row = Record<string, unknown>;

/** Columns that only exist locally. */
const LOCAL_ONLY = ["dirty", "server_updated_at"];

/** SQLite stores booleans as 0/1. */
const BOOLEAN_COLUMNS: Partial<Record<SyncedTable, string[]>> = {
  domains: ["is_default"],
  tasks: ["milestone"],
  focus_sessions: ["interrupted"],
};

/** Columns stored as JSON text locally, jsonb remotely. */
const JSON_COLUMNS: Partial<Record<SyncedTable, string[]>> = {
  tasks: ["checklist"],
  achievements: ["metadata"],
};

/** Natural keys used for upserts where two devices may create "the same" row. */
export const CONFLICT_TARGET: Record<SyncedTable, string> = {
  domains: "id",
  projects: "id",
  tasks: "id",
  focus_sessions: "id",
  health_logs: "user_id,day,metric",
  achievements: "user_id,achievement_key",
};

export function toRemote(table: SyncedTable, local: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(local)) {
    if (!LOCAL_ONLY.includes(k)) out[k] = v;
  }
  for (const col of BOOLEAN_COLUMNS[table] ?? []) {
    if (col in out) out[col] = out[col] === 1 || out[col] === true;
  }
  for (const col of JSON_COLUMNS[table] ?? []) {
    if (typeof out[col] === "string") {
      try {
        out[col] = JSON.parse(out[col] as string);
      } catch {
        out[col] = null;
      }
    }
  }
  return out;
}

export function toLocal(table: SyncedTable, remote: Row): Row {
  const out: Row = { ...remote, dirty: 0 };
  for (const col of BOOLEAN_COLUMNS[table] ?? []) {
    if (col in out) out[col] = out[col] ? 1 : 0;
  }
  for (const col of JSON_COLUMNS[table] ?? []) {
    if (out[col] !== null && out[col] !== undefined && typeof out[col] !== "string") {
      out[col] = JSON.stringify(out[col]);
    }
  }
  // Postgres `time` comes back as HH:MM:SS; the app uses HH:MM
  if (table === "tasks" && typeof out.planned_time === "string") {
    out.planned_time = (out.planned_time as string).slice(0, 5);
  }
  return out;
}

/**
 * Last-write-wins on the client-supplied updated_at. A local row with
 * unpushed edits (dirty) that is newer than the incoming remote row is kept
 * and will be pushed; otherwise the remote row replaces it.
 */
export function shouldApplyRemote(
  local: { dirty: number; updated_at: string } | null,
  remote: { updated_at: string }
): boolean {
  if (!local) return true;
  if (!local.dirty) return true;
  return Date.parse(remote.updated_at) >= Date.parse(local.updated_at);
}

/** Newest server_updated_at in a page -- the next pull cursor. */
export function nextCursor(current: string | null, rows: { server_updated_at?: unknown }[]): string | null {
  let best = current;
  for (const r of rows) {
    const v = r.server_updated_at;
    if (typeof v === "string" && (!best || Date.parse(v) > Date.parse(best))) best = v;
  }
  return best;
}
