/**
 * export.ts
 * "Export my data": every row the current owner has on this device, as JSON,
 * handed to the system share sheet (save to Files, email, Drive...).
 */
import { Share } from "react-native";
import { db, SYNCED_TABLES } from "@/src/lib/sqlite";
import { getOwner } from "./repo";

const LOCAL_ONLY = new Set(["dirty", "server_updated_at"]);

export function buildExport(): string {
  const owner = getOwner();
  const data: Record<string, unknown[]> = {};
  for (const table of SYNCED_TABLES) {
    data[table] = db
      .getAllSync<Record<string, unknown>>(
        `SELECT * FROM ${table} WHERE user_id = ? AND deleted_at IS NULL`,
        [owner]
      )
      .map((row) => Object.fromEntries(Object.entries(row).filter(([k]) => !LOCAL_ONLY.has(k))));
  }
  return JSON.stringify({ app: "Flow", exportedAt: new Date().toISOString(), data }, null, 2);
}

export async function shareExport() {
  await Share.share({ title: "Flow data export", message: buildExport() });
}
