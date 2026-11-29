/**
 * capacity.ts
 * The capacity check: does today's plan fit in the time that is actually
 * left? Pure and deterministic -- no AI tokens spent on arithmetic.
 *
 *   planned  = sum of open Today tasks' estimates (30 min when unestimated)
 *   free     = minutes from now to the end of the workday, minus meetings
 *   overload = planned - free (> 0 means overcommitted)
 *
 * When overloaded, it proposes moving the lowest-value tasks (Eliminate, then
 * Delegate, then unscheduled Schedule tasks) until the plan fits.
 */
import { QUADRANT_META } from "@/src/constants/taxonomy";
import type { Task } from "@/src/data/model";

export const DEFAULT_ESTIMATE = 30;

export type BusyBlock = { start: Date; end: Date };

export type Capacity = {
  plannedMinutes: number;
  freeMinutes: number;
  meetingMinutes: number;
  overloadMinutes: number;
  /** Tasks to defer so the plan fits (lowest value first). */
  deferSuggestions: Task[];
  /** Tasks without an estimate (counted at DEFAULT_ESTIMATE). */
  unestimated: number;
};

function minutesOf(hhmm: string, day: Date): Date {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
}

export function computeCapacity(tasks: Task[], busy: BusyBlock[], now: Date, workdayEnd: string): Capacity {
  const open = tasks.filter((t) => t.today && !t.done);
  const plannedMinutes = open.reduce((s, t) => s + (t.estimateMinutes ?? DEFAULT_ESTIMATE), 0);

  let end = minutesOf(workdayEnd, now);
  // Working late: plan to midnight rather than reporting zero free time
  if (end <= now) end = minutesOf("23:59", now);
  const window = Math.max(0, (end.getTime() - now.getTime()) / 60000);

  let meetingMinutes = 0;
  for (const b of busy) {
    const s = Math.max(b.start.getTime(), now.getTime());
    const e = Math.min(b.end.getTime(), end.getTime());
    if (e > s) meetingMinutes += (e - s) / 60000;
  }
  meetingMinutes = Math.round(meetingMinutes);
  const freeMinutes = Math.max(0, Math.round(window - meetingMinutes));
  const overloadMinutes = Math.max(0, plannedMinutes - freeMinutes);

  const deferSuggestions: Task[] = [];
  if (overloadMinutes > 0) {
    const candidates = open
      .filter((t) => t.quadrant !== "Q1" && !(t.quadrant === "Q2" && t.time))
      .sort((a, b) => QUADRANT_META[b.quadrant].rank - QUADRANT_META[a.quadrant].rank);
    let freed = 0;
    for (const t of candidates) {
      if (freed >= overloadMinutes) break;
      deferSuggestions.push(t);
      freed += t.estimateMinutes ?? DEFAULT_ESTIMATE;
    }
  }

  return {
    plannedMinutes,
    freeMinutes,
    meetingMinutes,
    overloadMinutes,
    deferSuggestions,
    unestimated: open.filter((t) => !t.estimateMinutes).length,
  };
}

export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h === 0) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}
