/**
 * sampleData.ts
 *
 * Single source of sample data for every screen until the real data layer
 * (SQLite + TanStack Query) lands. Everything the UI shows -- streak, XP,
 * weekly charts, heatmap, milestones, leaderboard, "up next" -- is derived
 * from three inputs, so the screens can never contradict each other:
 *
 *   1. USER / HEALTH / FRIENDS constants
 *   2. A deterministic activity history (seeded per calendar date, so a given
 *      day always renders the same values -- no Math.random per render)
 *   3. A tiny in-memory task store shared by Dashboard, Projects and Focus
 *
 * Dates are relative to `new Date()`, so "today" is always the real today.
 */
import { useMemo, useSyncExternalStore } from "react";
import type { BarDatum } from "@/src/components/WeeklyBarChart";
import type { HeatmapCell } from "@/src/components/StreakHeatmap";
import { Domain, Quadrant, QUADRANT_META } from "@/src/constants/taxonomy";
import { addDays, buildWeek, dateKey, daysBetween, startOfWeek } from "./dates";

// ---------------------------------------------------------------------------
// User + static samples
// ---------------------------------------------------------------------------

export const USER = {
  name: "Alex Rivera",
  email: "alex.rivera@example.com",
};

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

export const USER_INITIALS = getInitials(USER.name);

export const HEALTH = {
  water: { count: 2, goal: 8 },        // glasses
  steps: { count: 4230, goal: 8000 },
};

export const ARCHETYPE = {
  name: "The Focused Strategist",
  fit: 0.72,
  description:
    "You do your best work in long blocks before noon. Schedule tasks are your blind spot — try planning one daily.",
};

/** Share of planned focus time actually spent focused this week. */
export const FOCUS_EFFICIENCY = 0.68;

export const XP_PER_TASK = 10;
export const XP_PER_FOCUS_MINUTE = 1;
export const POMODORO_MINUTES = 25;

/** Rolling 7-day XP for friends (yours is computed). */
const FRIENDS = [
  { name: "Sarah R.", xp7d: 1120 },
  { name: "James M.", xp7d: 940 },
  { name: "Priya K.", xp7d: 610 },
];

// ---------------------------------------------------------------------------
// Tasks + projects (shared store)
// ---------------------------------------------------------------------------

export type Task = {
  id: string;
  title: string;
  domain: Domain;
  quadrant: Quadrant;
  done: boolean;
  /** Completed today (counts toward today's chart, XP and streak). */
  doneToday?: boolean;
  /** Planned for today -> shows on the Dashboard. */
  today?: boolean;
  /** "HH:MM", 24h */
  time?: string;
  projectId?: string;
};

export type Project = {
  id: string;
  name: string;
  domain: Domain;
  dueInDays?: number;
  /** Tasks finished before this sample window (not listed individually). */
  archivedDone: number;
};

function daysUntilFriday(today: Date): number {
  return (5 - today.getDay() + 7) % 7; // 0 on a Friday
}

const NOW = new Date();

export const PROJECTS: Project[] = [
  { id: "p1", name: "2027 Planning",     domain: "work",     dueInDays: daysUntilFriday(NOW), archivedDone: 8 },
  { id: "p2", name: "Website Refresh",   domain: "work",     dueInDays: -53, archivedDone: 5 },
  { id: "p3", name: "Home Office Setup", domain: "personal", archivedDone: 4 },
  { id: "p4", name: "Family Holiday",    domain: "family",   dueInDays: 38, archivedDone: 3 },
];

const INITIAL_TASKS: Task[] = [
  // Planned for today
  { id: "t1", title: "Review 2027 budget proposal", domain: "work", quadrant: "Q1", done: false, today: true, time: "09:00", projectId: "p1" },
  { id: "t2", title: "Prepare board presentation", domain: "work", quadrant: "Q1", done: false, today: true, time: "11:00", projectId: "p1" },
  { id: "t3", title: "1:1 with direct reports", domain: "work", quadrant: "Q2", done: true, doneToday: true, today: true, time: "10:00" },
  { id: "t4", title: "Respond to Tom re: project", domain: "work", quadrant: "Q3", done: false, today: true },
  { id: "t5", title: "30-min walk", domain: "personal", quadrant: "Q2", done: false, today: true, time: "13:00" },
  { id: "t6", title: "Book dentist for Maya", domain: "family", quadrant: "Q2", done: false, today: true },
  // Project backlog
  { id: "pt1", title: "Draft executive summary", domain: "work", quadrant: "Q2", done: false, projectId: "p1" },
  { id: "pt2", title: "Competitor analysis slide", domain: "work", quadrant: "Q3", done: false, projectId: "p1" },
  { id: "pt3", title: "Review homepage copy", domain: "work", quadrant: "Q1", done: false, projectId: "p2" },
  { id: "pt4", title: "Fix mobile navigation bugs", domain: "work", quadrant: "Q1", done: false, projectId: "p2" },
  { id: "pt5", title: "Order standing desk", domain: "personal", quadrant: "Q2", done: true, projectId: "p3" },
  { id: "pt6", title: "Mount monitor arm", domain: "personal", quadrant: "Q4", done: false, projectId: "p3" },
  { id: "pt7", title: "Research flights to Lisbon", domain: "family", quadrant: "Q2", done: false, projectId: "p4" },
  { id: "pt8", title: "Book a pet sitter", domain: "family", quadrant: "Q3", done: false, projectId: "p4" },
];

let tasksState = INITIAL_TASKS;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTasks(): Task[] {
  return useSyncExternalStore(subscribe, () => tasksState, () => tasksState);
}

export function toggleTask(id: string) {
  tasksState = tasksState.map((t) =>
    t.id === id ? { ...t, done: !t.done, doneToday: !t.done } : t
  );
  listeners.forEach((l) => l());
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

export function projectProgress(project: Project, tasks: Task[]) {
  const own = tasks.filter((t) => t.projectId === project.id);
  return {
    done: project.archivedDone + own.filter((t) => t.done).length,
    total: project.archivedDone + own.length,
  };
}

// ---------------------------------------------------------------------------
// Activity history (deterministic)
// ---------------------------------------------------------------------------

export type DayActivity = { tasksDone: number; focusMinutes: number };

/** 32-bit string hash -> seed, then one mulberry32 step. */
function seededRandom(key: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  }
  let t = (h += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Typical tasks per weekday (Mon..Sun) -- Thursdays are the big day.
const WEEKDAY_BASE = [4, 6, 3, 8, 5, 1, 1];
// Chance that a weekend day is a rest day (breaks the streak).
const WEEKEND_REST_CHANCE = 0.25;
/** Focus minutes already logged today (one Pomodoro this morning). */
const TODAY_FOCUS_MINUTES = 25;

/** Depends only on the calendar date, so past days never change. */
function pastDayActivity(date: Date): DayActivity {
  const key = dateKey(date);
  const weekday = (date.getDay() + 6) % 7;
  const jitter = Math.floor(seededRandom(key, 1) * 3) - 1; // -1..+1
  const isWeekend = weekday >= 5;
  const tasksDone =
    isWeekend && seededRandom(key, 3) < WEEKEND_REST_CHANCE
      ? 0
      : Math.max(1, WEEKDAY_BASE[weekday] + jitter);
  const sessions = tasksDone === 0 ? 0 : Math.max(1, Math.round(tasksDone * 0.6 + seededRandom(key, 2) * 2));
  return { tasksDone, focusMinutes: sessions * POMODORO_MINUTES };
}

/** Activity for any past or present day; `null` for the future. */
function activityFor(date: Date, today: Date, tasksDoneToday: number): DayActivity | null {
  const daysAgo = daysBetween(date, today);
  if (daysAgo < 0) return null;
  if (daysAgo === 0) return { tasksDone: tasksDoneToday, focusMinutes: TODAY_FOCUS_MINUTES };
  return pastDayActivity(date);
}

const xpOf = (a: DayActivity) => a.tasksDone * XP_PER_TASK + a.focusMinutes * XP_PER_FOCUS_MINUTE;

/** History window (sample account age): the current week plus the 4 before it. */
export const HISTORY_WEEKS = 5;

function heatLevel(tasksDone: number): number {
  if (tasksDone === 0) return 0;
  if (tasksDone <= 2) return 1;
  if (tasksDone <= 4) return 2;
  if (tasksDone <= 6) return 3;
  return 4;
}

// ---------------------------------------------------------------------------
// Derived stats -- the only thing screens read
// ---------------------------------------------------------------------------

export function useSampleStats() {
  const tasks = useTasks();

  return useMemo(() => {
    const today = new Date();
    const todayTasks = tasks.filter((t) => t.today);
    const tasksDoneToday = tasks.filter((t) => t.doneToday && t.done).length;
    const at = (date: Date) => activityFor(date, today, tasksDoneToday);

    // This week
    const week = buildWeek(today).map((d) => ({ ...d, activity: at(d.date) }));
    const weekTasks: BarDatum[] = week.map((d) => ({
      day: d.initial, isToday: d.isToday, value: d.activity?.tasksDone ?? null,
    }));
    const weekFocus: BarDatum[] = week.map((d) => ({
      day: d.initial, isToday: d.isToday, value: d.activity?.focusMinutes ?? null,
    }));
    const tasksThisWeek = week.reduce((s, d) => s + (d.activity?.tasksDone ?? 0), 0);

    // History window, oldest week first
    const firstMonday = addDays(startOfWeek(today), -7 * (HISTORY_WEEKS - 1));
    const heatmap: HeatmapCell[][] = [];
    const past: DayActivity[] = []; // every non-future day in the window
    for (let w = 0; w < HISTORY_WEEKS; w++) {
      const row: HeatmapCell[] = [];
      for (let d = 0; d < 7; d++) {
        const date = addDays(firstMonday, w * 7 + d);
        const a = at(date);
        if (a) past.push(a);
        row.push({
          date: dateKey(date),
          value: a ? heatLevel(a.tasksDone) : null,
          isToday: daysBetween(date, today) === 0,
        });
      }
      heatmap.push(row);
    }
    const weekStarts = heatmap.map((_, w) => addDays(firstMonday, w * 7));

    // Completed weeks only (exclude the current, partial one)
    const completedWeeks = HISTORY_WEEKS - 1;
    const tasksPerWeekAvg = Math.round(
      past.slice(0, completedWeeks * 7).reduce((s, a) => s + a.tasksDone, 0) / completedWeeks
    );

    // Streak: consecutive active days ending today (or yesterday if today is
    // still empty -- the streak isn't broken until the day is over). The sample
    // account starts at the beginning of the history window.
    const historyDays = daysBetween(firstMonday, today) + 1;
    let streak = 0;
    for (let i = tasksDoneToday > 0 ? 0 : 1; i < historyDays; i++) {
      const a = at(addDays(today, -i));
      if (!a || a.tasksDone === 0) break;
      streak++;
    }
    let bestStreak = streak;
    for (let run = 0, i = 0; i < past.length; i++) {
      run = past[i].tasksDone > 0 ? run + 1 : 0;
      bestStreak = Math.max(bestStreak, run);
    }

    const todayActivity = at(today)!;
    const xpToday = xpOf(todayActivity);
    const xpTotal = past.reduce((s, a) => s + xpOf(a), 0);
    let xp7d = 0;
    for (let i = 0; i < 7; i++) xp7d += xpOf(at(addDays(today, -i))!);

    const totalTasksDone = past.reduce((s, a) => s + a.tasksDone, 0);
    const totalFocusMinutes = past.reduce((s, a) => s + a.focusMinutes, 0);
    const focusHours = Math.floor(totalFocusMinutes / 60);

    const milestones = [
      { id: "m1", label: "First Flow", goalLabel: "1 focus session", current: Math.floor(totalFocusMinutes / POMODORO_MINUTES), goal: 1, unit: "" },
      { id: "m2", label: "Week of Wins", goalLabel: "7-day streak", current: bestStreak, goal: 7, unit: " days" },
      { id: "m3", label: "Deep Worker", goalLabel: "50 hours focused", current: focusHours, goal: 50, unit: " h" },
      { id: "m4", label: "Double Century", goalLabel: "200 tasks done", current: totalTasksDone, goal: 200, unit: " tasks" },
    ].map((m) => ({ ...m, unlocked: m.current >= m.goal }));

    const leaderboard = [
      ...FRIENDS.map((f) => ({ name: f.name, initials: getInitials(f.name), xp: f.xp7d, isYou: false })),
      { name: "You", initials: USER_INITIALS, xp: xp7d, isYou: true },
    ]
      .sort((a, b) => b.xp - a.xp)
      .map((e, i) => ({ ...e, rank: i + 1 }));

    const upNext =
      [...todayTasks]
        .filter((t) => !t.done)
        .sort(
          (a, b) =>
            QUADRANT_META[a.quadrant].rank - QUADRANT_META[b.quadrant].rank ||
            (a.time ?? "99").localeCompare(b.time ?? "99")
        )[0] ?? null;

    return {
      today,
      tasks,
      todayTasks,
      tasksDoneToday,
      todayDoneCount: todayTasks.filter((t) => t.done).length,
      weekTasks,
      weekFocus,
      tasksThisWeek,
      tasksPerWeekAvg,
      heatmap,
      weekStarts,
      streak,
      xpToday,
      xpTotal,
      focusMinutesToday: todayActivity.focusMinutes,
      milestones,
      leaderboard,
      upNext,
    };
  }, [tasks]);
}
