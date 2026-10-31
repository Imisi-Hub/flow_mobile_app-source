/**
 * engine.ts
 * One sync cycle: reconcile default domains → push dirty rows → pull remote
 * changes. Safe to call repeatedly; concurrent calls share one run.
 *
 *   push  -- upsert every dirty row (parents first), then clear `dirty` only
 *            if the row wasn't edited again while the request was in flight
 *   pull  -- per table, fetch rows with server_updated_at > cursor (paged)
 *            and merge them last-write-wins (see mapping.shouldApplyRemote)
 */
import { supabase } from "@/src/lib/supabase";
import { db, SYNCED_TABLES, SyncedTable } from "@/src/lib/sqlite";
import { emitLocalChange, getOwner } from "@/src/data/repo";
import { CONFLICT_TARGET, nextCursor, shouldApplyRemote, toLocal, toRemote } from "./mapping";

const PAGE = 500;
type Row = Record<string, unknown>;

let inFlight: Promise<SyncResult> | null = null;

export type SyncResult = { pushed: number; pulled: number };

export function syncNow(): Promise<SyncResult> {
  if (!inFlight) {
    inFlight = runSync().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

export function countDirty(): number {
  const owner = getOwner();
  return SYNCED_TABLES.reduce(
    (sum, t) =>
      sum + (db.getFirstSync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t} WHERE dirty = 1 AND user_id = ?`, [owner])?.n ?? 0),
    0
  );
}

async function runSync(): Promise<SyncResult> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId || userId !== getOwner()) return { pushed: 0, pulled: 0 };

  await reconcileDefaultDomains(userId);
  let pushed = 0;
  for (const table of SYNCED_TABLES) pushed += await pushTable(table, userId);
  let pulled = 0;
  for (const table of SYNCED_TABLES) pulled += await pullTable(table);

  if (pushed || pulled) emitLocalChange("sync");
  return { pushed, pulled };
}

// ── Default domains ──────────────────────────────────────────────────────────
// The server seeds Work/Personal/Family at signup; guests got local copies with
// different ids. Before the first push, point local references at the server's
// rows and drop the never-synced local duplicates (unique (user_id, name)).

async function reconcileDefaultDomains(userId: string) {
  const unsynced = db.getAllSync<{ id: string; name: string }>(
    "SELECT id, name FROM domains WHERE user_id = ? AND server_updated_at IS NULL",
    [userId]
  );
  if (unsynced.length === 0) return;

  const { data, error } = await supabase.from("domains").select("*").eq("user_id", userId);
  if (error) throw error;
  const remoteByName = new Map((data ?? []).map((d: Row) => [String(d.name).toLowerCase(), d]));

  db.withTransactionSync(() => {
    for (const local of unsynced) {
      const remote = remoteByName.get(local.name.toLowerCase());
      if (!remote || remote.id === local.id) continue;
      for (const table of ["projects", "tasks"]) {
        db.runSync(`UPDATE ${table} SET domain_id = ?, dirty = 1 WHERE domain_id = ?`, [remote.id as string, local.id]);
      }
      db.runSync("DELETE FROM domains WHERE id = ?", [local.id]);
      upsertLocal("domains", toLocal("domains", remote));
    }
  });
}

// ── Push ────────────────────────────────────────────────────────────────────

async function pushTable(table: SyncedTable, userId: string): Promise<number> {
  const dirty = db.getAllSync<Row>(`SELECT * FROM ${table} WHERE dirty = 1 AND user_id = ?`, [userId]);
  let pushed = 0;
  for (let i = 0; i < dirty.length; i += PAGE) {
    const batch = dirty.slice(i, i + PAGE);
    const { data, error } = await supabase
      .from(table)
      .upsert(batch.map((r) => toRemote(table, r)), { onConflict: CONFLICT_TARGET[table] })
      .select("id, server_updated_at, updated_at");
    if (error) throw error;

    const savedById = new Map(((data ?? []) as Row[]).map((r) => [r.id, r]));
    db.withTransactionSync(() => {
      batch.forEach((local) => {
        const saved = savedById.get(local.id);
        // Only clear if not edited again mid-flight
        db.runSync(
          `UPDATE ${table} SET dirty = 0, server_updated_at = COALESCE(?, server_updated_at)
           WHERE id = ? AND updated_at = ?`,
          [(saved?.server_updated_at as string) ?? null, local.id as string, local.updated_at as string]
        );
      });
    });
    pushed += batch.length;
  }
  return pushed;
}

// ── Pull ────────────────────────────────────────────────────────────────────

async function pullTable(table: SyncedTable): Promise<number> {
  let cursor =
    db.getFirstSync<{ cursor: string | null }>("SELECT cursor FROM sync_state WHERE table_name = ?", [table])
      ?.cursor ?? null;
  let pulled = 0;

  for (;;) {
    let query = supabase.from(table).select("*").order("server_updated_at", { ascending: true }).limit(PAGE);
    if (cursor) query = query.gt("server_updated_at", cursor);
    const { data, error } = await query;
    if (error) throw error;
    const rows = (data ?? []) as Row[];
    if (rows.length === 0) break;

    db.withTransactionSync(() => {
      for (const remote of rows) {
        const local = db.getFirstSync<{ dirty: number; updated_at: string }>(
          `SELECT dirty, updated_at FROM ${table} WHERE id = ?`,
          [remote.id as string]
        );
        if (shouldApplyRemote(local, remote as { updated_at: string })) {
          upsertLocal(table, toLocal(table, remote));
          pulled++;
        }
      }
      cursor = nextCursor(cursor, rows);
      db.runSync(
        "INSERT INTO sync_state (table_name, cursor) VALUES (?, ?) ON CONFLICT(table_name) DO UPDATE SET cursor = excluded.cursor",
        [table, cursor]
      );
    });
    if (rows.length < PAGE) break;
  }
  return pulled;
}

/** Insert-or-replace by id, dropping any local row that collides on a natural key. */
function upsertLocal(table: SyncedTable, row: Row) {
  if (table === "health_logs") {
    db.runSync("DELETE FROM health_logs WHERE user_id = ? AND day = ? AND metric = ? AND id != ?", [
      row.user_id as string, row.day as string, row.metric as string, row.id as string,
    ]);
  }
  if (table === "achievements") {
    db.runSync("DELETE FROM achievements WHERE user_id = ? AND achievement_key = ? AND id != ?", [
      row.user_id as string, row.achievement_key as string, row.id as string,
    ]);
  }
  const cols = Object.keys(row);
  db.runSync(
    `INSERT OR REPLACE INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`,
    cols.map((c) => row[c] as string | number | null)
  );
}
