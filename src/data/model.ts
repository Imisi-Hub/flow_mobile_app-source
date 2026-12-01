/**
 * model.ts
 * View models the screens render, mapped from SQLite records. Screens never
 * touch raw rows: this keeps TaskRow / ProjectCard independent of storage.
 */
import { Domain, Quadrant, QUADRANT_META } from "@/src/constants/taxonomy";
import { dateKey } from "@/src/lib/dates";
import type { ChecklistItem, DomainRecord, ProjectRecord, TaskRecord } from "./types";

export type Task = {
  id: string;
  title: string;
  domain: Domain;
  domainId: string | null;
  quadrant: Quadrant;
  done: boolean;
  /** Completed on today's local date. */
  doneToday: boolean;
  /** Shows on Today: planned for today (or finished today). */
  today: boolean;
  /**
   * Planned for an earlier day and still open. Not shown on Today silently --
   * the morning triage asks what to do with it (do today / schedule / drop).
   */
  rolledOver: boolean;
  /** "HH:MM", 24h */
  time?: string;
  projectId?: string;
  notes?: string;
  dueDate?: string;
  plannedFor?: string;
  completedAt?: string;
  estimateMinutes?: number;
  url?: string;
  recurrence?: string;
  checklist: ChecklistItem[];
  milestone: boolean;
  /** Manual order from drag-to-reorder (0 = never reordered). */
  sortOrder: number;
};

export type Project = {
  id: string;
  name: string;
  domain: Domain;
  domainId: string | null;
  dueDate?: string;
  status: ProjectRecord["status"];
};

const DOMAIN_BY_NAME: Record<string, Domain> = {
  work: "work",
  personal: "personal",
  family: "family",
};

/** Default domains map to the token palette; custom ones fall back to Work. */
export function domainKeyResolver(domains: DomainRecord[]) {
  const byId = new Map(domains.map((d) => [d.id, DOMAIN_BY_NAME[d.name.toLowerCase()] ?? "work"]));
  return (id: string | null): Domain => (id && byId.get(id)) || "work";
}

export function toTask(r: TaskRecord, domainOf: (id: string | null) => Domain, today: Date): Task {
  const todayKey = dateKey(today);
  const done = r.status === "completed";
  const doneToday = done && !!r.completed_at && dateKey(new Date(r.completed_at)) === todayKey;
  const planned = r.planned_for;
  return {
    id: r.id,
    title: r.title,
    domain: domainOf(r.domain_id),
    domainId: r.domain_id,
    quadrant: r.quadrant,
    done,
    doneToday,
    today: (!!planned && planned === todayKey) || doneToday,
    rolledOver: !!planned && planned < todayKey && !done,
    time: r.planned_time ?? undefined,
    projectId: r.project_id ?? undefined,
    notes: r.notes ?? undefined,
    dueDate: r.due_date ?? undefined,
    plannedFor: planned ?? undefined,
    completedAt: r.completed_at ?? undefined,
    estimateMinutes: r.estimate_minutes ?? undefined,
    url: r.url ?? undefined,
    recurrence: r.recurrence ?? undefined,
    checklist: parseChecklist(r.checklist),
    milestone: r.milestone === 1,
    sortOrder: r.sort_order ?? 0,
  };
}

export function parseChecklist(raw: string | null): ChecklistItem[] {
  if (!raw) return [];
  try {
    const items = JSON.parse(raw);
    return Array.isArray(items)
      ? items
          .filter((i) => i && typeof i.title === "string")
          .map((i) => ({ id: String(i.id ?? i.title), title: i.title, done: !!i.done }))
      : [];
  } catch {
    return [];
  }
}

export function toProject(r: ProjectRecord, domainOf: (id: string | null) => Domain): Project {
  return {
    id: r.id,
    name: r.name,
    domain: domainOf(r.domain_id),
    domainId: r.domain_id,
    dueDate: r.due_date ?? undefined,
    status: r.status,
  };
}

/**
 * Completed sink to the bottom; then the user's manual order (drag to
 * reorder); then planned time (untimed after timed); then priority.
 */
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    if (a.time && b.time) return a.time.localeCompare(b.time);
    if (a.time || b.time) return a.time ? -1 : 1;
    return QUADRANT_META[a.quadrant].rank - QUADRANT_META[b.quadrant].rank;
  });
}

export function projectProgress(projectId: string, tasks: Task[]) {
  const own = tasks.filter((t) => t.projectId === projectId);
  return { done: own.filter((t) => t.done).length, total: own.length };
}
