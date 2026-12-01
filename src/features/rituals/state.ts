/**
 * Morning briefing / evening shutdown bookkeeping (per device, in kv) and the
 * deterministic plan logic both rituals share. Pure helpers are unit-tested.
 */
import { getKv, setKv } from "@/src/lib/sqlite";
import { analytics } from "@/src/lib/analytics";
import { addDays, dateKey } from "@/src/lib/dates";
import type { Task } from "@/src/data/model";
import { DEFAULT_ESTIMATE } from "@/src/features/today/capacity";
import { QUADRANT_META } from "@/src/constants/taxonomy";

const key = (ritual: "briefing" | "shutdown", day: string) => `ritual.${ritual}.${day}`;

export const ritualDone = (ritual: "briefing" | "shutdown", day = dateKey(new Date())) => getKv(key(ritual, day)) === "1";
export function markRitual(ritual: "briefing" | "shutdown", day = dateKey(new Date())) {
  if (getKv(key(ritual, day)) !== "1") analytics.track(`${ritual}_completed`);
  setKv(key(ritual, day), "1");
}

/** Consecutive evenings with a completed shutdown, ending today or yesterday. */
export function shutdownStreak(today = new Date()): number {
  let streak = 0;
  for (let i = ritualDone("shutdown", dateKey(today)) ? 0 : 1; i < 365; i++) {
    if (!ritualDone("shutdown", dateKey(addDays(today, -i)))) break;
    streak++;
  }
  return streak;
}

/**
 * Up to three tasks worth protecting today: Do Now first, then Schedule
 * (deep work), timed ones before untimed, never more than ~4h in total.
 */
export function protectedTasks(tasks: Task[], maxMinutes = 240): Task[] {
  const candidates = tasks
    .filter((t) => t.today && !t.done && (t.quadrant === "Q1" || t.quadrant === "Q2"))
    .sort((a, b) => QUADRANT_META[a.quadrant].rank - QUADRANT_META[b.quadrant].rank || (a.time ?? "99").localeCompare(b.time ?? "99"));
  const out: Task[] = [];
  let used = 0;
  for (const t of candidates) {
    const m = t.estimateMinutes ?? DEFAULT_ESTIMATE;
    if (out.length >= 3 || (out.length > 0 && used + m > maxMinutes)) break;
    out.push(t);
    used += m;
  }
  return out;
}

/** Share of completed work that was Q1 (firefighting) vs Q2 (deep work). */
export function crisisVsDeep(done: Task[]): { q1: number; q2: number } {
  const total = done.length || 1;
  return {
    q1: Math.round((done.filter((t) => t.quadrant === "Q1").length / total) * 100),
    q2: Math.round((done.filter((t) => t.quadrant === "Q2").length / total) * 100),
  };
}
