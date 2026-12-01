/**
 * stats.ts
 * Everything Today / Projects / Insights / Focus show as numbers, derived from
 * real rows. Pure (no I/O) so it is unit-tested in __tests__/stats.test.ts.
 *
 * Definitions
 *   active day     -- at least one task completed or one focus minute logged
 *   streak         -- consecutive active days ending today (or yesterday while
 *                     today is still empty -- not broken until the day ends)
 *   XP             -- 10 per completed task + 1 per focus minute
 *   focus efficiency -- this week's focused seconds / planned preset seconds
 */
import type { BarDatum } from "@/src/components/WeeklyBarChart";
import type { HeatmapCell } from "@/src/components/StreakHeatmap";
import { QUADRANT_META } from "@/src/constants/taxonomy";
import { addDays, buildWeek, dateKey, daysBetween, startOfWeek } from "@/src/lib/dates";
import type { Task } from "@/src/data/model";
import type { FocusSessionRecord, HealthLogRecord } from "@/src/data/types";

export const XP_PER_TASK = 10;
export const XP_PER_FOCUS_MINUTE = 1;
export const POMODORO_MINUTES = 25;
export const HISTORY_WEEKS = 5;
export const HEALTH_GOALS = { water_glasses: 8, steps: 8000 } as const;

type DayActivity = { tasksDone: number; focusMinutes: number };

export type StatsInput = {
  today: Date;
  tasks: Task[];
  sessions: FocusSessionRecord[];
  health: HealthLogRecord[];
  /** Task chosen at last night's shutdown -- leads Up next while open. */
  anchorId?: string | null;
  /** Consecutive evening shutdowns (rituals), for the healthy-shutdown milestone. */
  shutdownStreak?: number;
};

function heatLevel(tasksDone: number): number {
  if (tasksDone === 0) return 0;
  if (tasksDone <= 2) return 1;
  if (tasksDone <= 4) return 2;
  if (tasksDone <= 6) return 3;
  return 4;
}

const xpOf = (a: DayActivity) => a.tasksDone * XP_PER_TASK + a.focusMinutes * XP_PER_FOCUS_MINUTE;

export function computeStats({ today, tasks, sessions, health, anchorId, shutdownStreak = 0 }: StatsInput) {
  const todayKey = dateKey(today);

  // ── Per-day activity ────────────────────────────────────────────────────
  const byDay = new Map<string, DayActivity>();
  const bump = (key: string, field: keyof DayActivity, n: number) => {
    const a = byDay.get(key) ?? { tasksDone: 0, focusMinutes: 0 };
    a[field] += n;
    byDay.set(key, a);
  };
  for (const t of tasks) {
    if (t.done && t.completedAt) bump(dateKey(new Date(t.completedAt)), "tasksDone", 1);
  }
  for (const s of sessions) {
    bump(dateKey(new Date(s.started_at)), "focusMinutes", s.duration_seconds / 60);
  }
  const at = (date: Date): DayActivity | null => {
    if (daysBetween(date, today) < 0) return null; // future
    const a = byDay.get(dateKey(date));
    return a
      ? { tasksDone: a.tasksDone, focusMinutes: Math.round(a.focusMinutes) }
      : { tasksDone: 0, focusMinutes: 0 };
  };
  const isActive = (a: DayActivity | null) => !!a && (a.tasksDone > 0 || a.focusMinutes > 0);

  // ── This week ───────────────────────────────────────────────────────────
  const week = buildWeek(today).map((d) => ({ ...d, activity: at(d.date) }));
  const weekTasks: BarDatum[] = week.map((d) => ({
    day: d.initial, isToday: d.isToday, value: d.activity?.tasksDone ?? null,
  }));
  const weekFocus: BarDatum[] = week.map((d) => ({
    day: d.initial, isToday: d.isToday, value: d.activity?.focusMinutes ?? null,
  }));
  const tasksThisWeek = week.reduce((s, d) => s + (d.activity?.tasksDone ?? 0), 0);

  // ── Heatmap window (oldest week first) ──────────────────────────────────
  const firstMonday = addDays(startOfWeek(today), -7 * (HISTORY_WEEKS - 1));
  const heatmap: HeatmapCell[][] = [];
  const weekStarts: Date[] = [];
  for (let w = 0; w < HISTORY_WEEKS; w++) {
    weekStarts.push(addDays(firstMonday, w * 7));
    const row: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(firstMonday, w * 7 + d);
      const a = at(date);
      row.push({ date: dateKey(date), value: a ? heatLevel(a.tasksDone) : null, isToday: dateKey(date) === todayKey });
    }
    heatmap.push(row);
  }

  // 4 completed weeks before this one
  let fourWeekTasks = 0;
  for (let i = 0; i < 28; i++) fourWeekTasks += at(addDays(firstMonday, i))?.tasksDone ?? 0;
  const tasksPerWeekAvg = Math.round(fourWeekTasks / 4);

  // ── Streaks ─────────────────────────────────────────────────────────────
  const todayActivity = at(today)!;
  let streak = 0;
  for (let i = isActive(todayActivity) ? 0 : 1; ; i++) {
    if (!isActive(at(addDays(today, -i)))) break;
    streak++;
  }
  const activeDays = [...byDay.keys()].filter((k) => k <= todayKey).sort();
  let bestStreak = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of activeDays) {
    if (!isActive(byDay.get(k) ?? null)) continue;
    run = prev && daysBetween(new Date(`${prev}T12:00:00`), new Date(`${k}T12:00:00`)) === 1 ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
    prev = k;
  }

  // ── XP + totals ─────────────────────────────────────────────────────────
  const xpToday = xpOf(todayActivity);
  let xpTotal = 0;
  let totalTasksDone = 0;
  let totalFocusMinutes = 0;
  for (const [k, a] of byDay) {
    if (k > todayKey) continue;
    xpTotal += xpOf({ tasksDone: a.tasksDone, focusMinutes: Math.round(a.focusMinutes) });
    totalTasksDone += a.tasksDone;
    totalFocusMinutes += a.focusMinutes;
  }
  let xp7d = 0;
  for (let i = 0; i < 7; i++) xp7d += xpOf(at(addDays(today, -i))!);

  const focusSessionsCount = sessions.filter((s) => s.duration_seconds >= 60).length;
  // Deep work = focus on Schedule (Q2) tasks: the important, non-urgent work
  const quadrantOf = new Map(tasks.map((t) => [t.id, t.quadrant]));
  const deepWorkHours = Math.floor(
    sessions.filter((s) => s.task_id && quadrantOf.get(s.task_id) === "Q2").reduce((m, s) => m + s.duration_seconds, 0) / 3600
  );
  // Meaningful milestones (no grind badges); shareable once unlocked
  const milestones = [
    { id: "m1", label: "First Flow", goalLabel: "1 focus session", current: focusSessionsCount, goal: 1, unit: "" },
    { id: "m2", label: "Week of Wins", goalLabel: "7-day streak", current: bestStreak, goal: 7, unit: " days" },
    { id: "m5", label: "Healthy Shutdown", goalLabel: "14 evening shutdowns in a row", current: shutdownStreak, goal: 14, unit: " evenings" },
    { id: "m3", label: "Deep Worker", goalLabel: "50 hours focused", current: Math.floor(totalFocusMinutes / 60), goal: 50, unit: " h" },
    { id: "m6", label: "100h Deep Work", goalLabel: "100 hours on Schedule tasks", current: deepWorkHours, goal: 100, unit: " h" },
    { id: "m4", label: "Double Century", goalLabel: "200 tasks done", current: totalTasksDone, goal: 200, unit: " tasks" },
  ].map((m) => ({ ...m, unlocked: m.current >= m.goal }));

  const sustainability = computeSustainability(tasks, sessions, today);

  // ── Focus efficiency (this week) ────────────────────────────────────────
  const monday = startOfWeek(today);
  const weekSessions = sessions.filter((s) => new Date(s.started_at) >= monday);
  const planned = weekSessions.reduce((s, x) => s + (x.preset_minutes ?? 0) * 60, 0);
  const focused = weekSessions.reduce((s, x) => s + x.duration_seconds, 0);
  const focusEfficiency = planned > 0 ? Math.min(1, focused / planned) : null;

  // ── Archetype (last 28 days) ────────────────────────────────────────────
  const archetype = computeArchetype(tasks, sessions, addDays(today, -28));

  // ── Today ───────────────────────────────────────────────────────────────
  const todayTasks = tasks.filter((t) => t.today);
  const anchor = anchorId ? todayTasks.find((t) => t.id === anchorId && !t.done) : undefined;
  const upNext =
    anchor ??
    todayTasks
      .filter((t) => !t.done)
      .sort(
        (a, b) =>
          QUADRANT_META[a.quadrant].rank - QUADRANT_META[b.quadrant].rank ||
          (a.time ?? "99").localeCompare(b.time ?? "99")
      )[0] ?? null;

  const healthToday = (metric: HealthLogRecord["metric"]) =>
    health.find((h) => h.day === todayKey && h.metric === metric)?.value ?? 0;

  return {
    today,
    tasks,
    todayTasks,
    todayDoneCount: todayTasks.filter((t) => t.done).length,
    tasksDoneToday: todayActivity.tasksDone,
    weekTasks,
    weekFocus,
    tasksThisWeek,
    tasksPerWeekAvg,
    heatmap,
    weekStarts,
    streak,
    bestStreak,
    xpToday,
    xpTotal,
    xp7d,
    focusMinutesToday: todayActivity.focusMinutes,
    focusEfficiency,
    archetype,
    milestones,
    upNext,
    water: { count: healthToday("water_glasses"), goal: HEALTH_GOALS.water_glasses },
    sustainability,
    /** 1..5 from the morning check-in, 0 when not checked in yet. */
    energyToday: healthToday("energy"),
    rolledOver: tasks.filter((t) => t.rolledOver),
    steps: { count: healthToday("steps"), goal: HEALTH_GOALS.steps },
  };
}

export type FlowStats = ReturnType<typeof computeStats>;

// ── Archetype heuristic ─────────────────────────────────────────────────────
// Needs at least 3 focus sessions. Picks the time band holding most focus
// minutes, and calls out the important-but-not-urgent quadrant (Q2) when it
// is under a fifth of completed work.

const BANDS = [
  { key: "morning", from: 5, to: 12, name: "The Focused Strategist", when: "in long blocks before noon" },
  { key: "afternoon", from: 12, to: 17, name: "The Steady Builder", when: "in the early afternoon" },
  { key: "evening", from: 17, to: 29, name: "The Night Craftsperson", when: "in the evening" },
] as const;

export function computeArchetype(tasks: Task[], sessions: FocusSessionRecord[], since: Date) {
  const recent = sessions.filter((s) => new Date(s.started_at) >= since);
  if (recent.length < 3) return null;

  const minutes = BANDS.map((b) =>
    recent
      .filter((s) => {
        const h = new Date(s.started_at).getHours();
        const hh = h < 5 ? h + 24 : h;
        return hh >= b.from && hh < b.to;
      })
      .reduce((sum, s) => sum + s.duration_seconds / 60, 0)
  );
  const total = minutes.reduce((a, b) => a + b, 0);
  if (total === 0) return null;
  const top = minutes.indexOf(Math.max(...minutes));
  const band = BANDS[top];

  const done = tasks.filter((t) => t.done && t.completedAt && new Date(t.completedAt) >= since);
  const q2Share = done.length ? done.filter((t) => t.quadrant === "Q2").length / done.length : 0;
  const tip =
    done.length >= 5 && q2Share < 0.2
      ? " Schedule tasks are your blind spot — try planning one daily."
      : " Keep protecting that window.";

  return {
    name: band.name,
    fit: minutes[top] / total,
    description: `You do your best work ${band.when}.${tip}`,
  };
}

// ── Sustainability (last 7 days, peak hours over 28) ───────────────────────
// Deterministic, so no AI tokens: balance of firefighting vs deep work, when
// focus actually happens, where it went, and overwork signals -- condensed
// into one actionable takeaway.

const PEAK_BANDS = [
  { label: "6a", from: 6, to: 9 },
  { label: "9a", from: 9, to: 12 },
  { label: "12p", from: 12, to: 15 },
  { label: "3p", from: 15, to: 18 },
  { label: "6p", from: 18, to: 21 },
  { label: "9p", from: 21, to: 24 },
] as const;
const BAND_WORDS: Record<string, string> = {
  "6a": "early morning", "9a": "late morning", "12p": "around midday", "3p": "mid-afternoon", "6p": "early evening", "9p": "late evening",
};
export const OVERWORK_MINUTES = 360;

export function computeSustainability(tasks: Task[], sessions: FocusSessionRecord[], today: Date) {
  const weekAgo = addDays(today, -6);
  const monthAgo = addDays(today, -27);

  const doneWeek = tasks.filter((t) => t.done && t.completedAt && new Date(t.completedAt) >= weekAgo);
  const total = doneWeek.length;
  const q1 = total ? Math.round((doneWeek.filter((t) => t.quadrant === "Q1").length / total) * 100) : 0;
  const q2 = total ? Math.round((doneWeek.filter((t) => t.quadrant === "Q2").length / total) * 100) : 0;

  const recent = sessions.filter((s) => new Date(s.started_at) >= monthAgo);
  const bandMinutes = PEAK_BANDS.map((b) =>
    Math.round(
      recent
        .filter((s) => {
          const h = new Date(s.started_at).getHours();
          return h >= b.from && h < b.to;
        })
        .reduce((m, s) => m + s.duration_seconds / 60, 0)
    )
  );
  const peakIdx = bandMinutes.some((m) => m > 0) ? bandMinutes.indexOf(Math.max(...bandMinutes)) : -1;
  const peakHours: BarDatum[] = PEAK_BANDS.map((b, i) => ({ day: b.label, isToday: i === peakIdx, value: bandMinutes[i] }));

  const week = sessions.filter((s) => new Date(s.started_at) >= weekAgo);
  const byTask = new Map<string, number>();
  for (const s of week) {
    if (!s.task_id) continue;
    byTask.set(s.task_id, (byTask.get(s.task_id) ?? 0) + s.duration_seconds / 60);
  }
  const focusByTask = [...byTask.entries()]
    .map(([taskId, minutes]) => ({ taskId, minutes: Math.round(minutes) }))
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 5);
  const untrackedMinutes = Math.round(week.filter((s) => !s.task_id).reduce((m, s) => m + s.duration_seconds / 60, 0));

  const perDay = new Map<string, number>();
  for (const s of week) {
    const k = dateKey(new Date(s.started_at));
    perDay.set(k, (perDay.get(k) ?? 0) + s.duration_seconds / 60);
  }
  const overworkDays = [...perDay.values()].filter((m) => m >= OVERWORK_MINUTES).length;
  const lateSessions = week.filter((s) => new Date(s.started_at).getHours() >= 22).length;

  let takeaway: string;
  if (!total && !week.length) takeaway = "Finish a few tasks and focus sessions this week — your patterns will show up here.";
  else if (overworkDays >= 2) takeaway = `You focused over ${OVERWORK_MINUTES / 60} hours on ${overworkDays} days this week. Protect recovery: shut down on time tonight.`;
  else if (lateSessions >= 3) takeaway = `${lateSessions} late-night sessions this week. Move tomorrow's anchor into your peak hours instead.`;
  else if (total >= 4 && q1 > 50) takeaway = `${q1}% of what you finished was firefighting. Block one Schedule task first thing tomorrow.`;
  else if (total >= 4 && q2 < 20) takeaway = "Deep work is getting crowded out. Give one Schedule task a time slot tomorrow.";
  else if (peakIdx >= 0) takeaway = `Your focus peaks ${BAND_WORDS[PEAK_BANDS[peakIdx].label]}. Keep your hardest task there.`;
  else takeaway = "Good balance this week. Keep protecting your Schedule work.";

  return {
    balance: { q1, q2, total },
    peakHours,
    peakLabel: peakIdx >= 0 ? BAND_WORDS[PEAK_BANDS[peakIdx].label] : null,
    focusByTask,
    untrackedMinutes,
    overworkDays,
    lateSessions,
    takeaway,
  };
}
