/**
 * export.ts
 * "Export my data" in three formats, shared as a real file via the system
 * share sheet (save to Files, Drive, email...):
 *
 *   json      everything, for developers and re-import
 *   csv       tasks as a spreadsheet
 *   markdown  tasks as checklists by project (Obsidian / Notion friendly)
 *
 * Signed-in exports are recorded in the audit log (format only, no content).
 */
import { Share } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { db, SYNCED_TABLES } from "@/src/lib/sqlite";
import { dateKey } from "@/src/lib/dates";
import { api } from "@/src/lib/api";
import { analytics } from "@/src/lib/analytics";
import { getOwner } from "./repo";
import type { ProjectRecord, TaskRecord } from "./types";

export type ExportFormat = "json" | "csv" | "markdown";

const LOCAL_ONLY = new Set(["dirty", "server_updated_at"]);
const QUADRANT_LABEL: Record<string, string> = { Q1: "Do Now", Q2: "Schedule", Q3: "Delegate", Q4: "Eliminate" };

function rows<T>(table: string): T[] {
  return db.getAllSync<T & Record<string, unknown>>(`SELECT * FROM ${table} WHERE user_id = ? AND deleted_at IS NULL`, [getOwner()]);
}

export function buildExport(): string {
  const data: Record<string, unknown[]> = {};
  for (const table of SYNCED_TABLES) {
    data[table] = rows<Record<string, unknown>>(table).map((row) =>
      Object.fromEntries(Object.entries(row).filter(([k]) => !LOCAL_ONLY.has(k)))
    );
  }
  return JSON.stringify({ app: "Flow", exportedAt: new Date().toISOString(), data }, null, 2);
}

/** RFC 4180 field: quote when needed, double inner quotes, defuse formulas. */
export function csvField(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  // Spreadsheet formula injection guard
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildCsv(tasks: TaskRecord[], projects: ProjectRecord[], domains: { id: string; name: string }[]): string {
  const project = new Map(projects.map((p) => [p.id, p.name]));
  const domain = new Map(domains.map((d) => [d.id, d.name]));
  const header = ["title", "status", "priority", "domain", "project", "planned_for", "time", "estimate_minutes", "repeat", "link", "notes", "completed_at"];
  const lines = tasks.map((t) =>
    [
      t.title,
      t.status,
      QUADRANT_LABEL[t.quadrant] ?? t.quadrant,
      t.domain_id ? domain.get(t.domain_id) ?? "" : "",
      t.project_id ? project.get(t.project_id) ?? "" : "",
      t.planned_for,
      t.planned_time,
      t.estimate_minutes,
      t.recurrence,
      t.url,
      t.notes,
      t.completed_at,
    ]
      .map(csvField)
      .join(",")
  );
  return [header.join(","), ...lines].join("\r\n");
}

export function buildMarkdown(tasks: TaskRecord[], projects: ProjectRecord[], today = new Date()): string {
  const line = (t: TaskRecord) => {
    const bits = [
      t.planned_for ? `📅 ${t.planned_for}${t.planned_time ? ` ${t.planned_time}` : ""}` : null,
      QUADRANT_LABEL[t.quadrant],
      t.estimate_minutes ? `${t.estimate_minutes}m` : null,
    ].filter(Boolean);
    const title = t.url ? `[${t.title}](${t.url})` : t.title;
    const out = [`- [${t.status === "completed" ? "x" : " "}] ${title}${bits.length ? ` · ${bits.join(" · ")}` : ""}`];
    if (t.notes) out.push(...t.notes.split("\n").map((n) => `  > ${n}`));
    return out.join("\n");
  };
  const sections: string[] = [`# Flow export · ${dateKey(today)}`, ""];
  for (const p of projects) {
    const own = tasks.filter((t) => t.project_id === p.id);
    if (!own.length) continue;
    sections.push(`## ${p.name}${p.due_date ? ` (due ${p.due_date})` : ""}`, "", ...own.map(line), "");
  }
  const loose = tasks.filter((t) => !t.project_id);
  if (loose.length) sections.push("## Tasks", "", ...loose.map(line), "");
  return sections.join("\n");
}

export async function shareExport(format: ExportFormat = "json") {
  const tasks = rows<TaskRecord>("tasks");
  const projects = rows<ProjectRecord>("projects");
  const domains = rows<{ id: string; name: string }>("domains");
  const content =
    format === "csv" ? buildCsv(tasks, projects, domains) : format === "markdown" ? buildMarkdown(tasks, projects) : buildExport();
  const ext = format === "markdown" ? "md" : format;
  const mime = format === "csv" ? "text/csv" : format === "markdown" ? "text/markdown" : "application/json";

  if (await Sharing.isAvailableAsync()) {
    const file = new File(Paths.cache, `flow-export-${dateKey(new Date())}.${ext}`);
    if (file.exists) file.delete();
    file.create();
    file.write(content);
    await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: "Flow data export" });
  } else {
    await Share.share({ title: "Flow data export", message: content });
  }
  api.recordExport(format);
  analytics.track("data_exported", { format });
}
