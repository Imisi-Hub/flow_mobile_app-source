/**
 * model.ts
 * View models the screens render, mapped from SQLite records. Screens never
 * touch raw rows: this keeps TaskRow / ProjectCard independent of storage.
 */
import { Domain, Quadrant, QUADRANT_META } from "@/src/constants/taxonomy";
import { dateKey } from "@/src/lib/dates";
import type { DomainRecord, ProjectRecord, TaskRecord } from "./types";

export type Task = {
  id: string;
  title: string;
  domain: Domain;
  domainId: string | null;
  quadrant: Quadrant;
  done: boolean;
  /** Completed on today's local date. */
  doneToday: boolean;
  /** Shows on Today: planned for today, or carried over from an earlier day. */
  today: boolean;
  /** "HH:MM", 24h */
  time?: string;
  projectId?: string;
  notes?: string;
  dueDate?: string;
  plannedFor?: string;
  completedAt?: string;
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
    // Carry unfinished planned tasks forward; finished ones stay on their day
    today: !!planned && (planned === todayKey || (planned < todayKey && !done) || doneToday),
    time: r.planned_time ?? undefined,
    projectId: r.project_id ?? undefined,
    notes: r.notes ?? undefined,
    dueDate: r.due_date ?? undefined,
    plannedFor: planned ?? undefined,
    completedAt: r.completed_at ?? undefined,
  };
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

/** Planned-time order; untimed after timed; completed sink to the bottom. */
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.time && b.time) return a.time.localeCompare(b.time);
    if (a.time || b.time) return a.time ? -1 : 1;
    return QUADRANT_META[a.quadrant].rank - QUADRANT_META[b.quadrant].rank;
  });
}

export function projectProgress(projectId: string, tasks: Task[]) {
  const own = tasks.filter((t) => t.projectId === projectId);
  return { done: own.filter((t) => t.done).length, total: own.length };
}
