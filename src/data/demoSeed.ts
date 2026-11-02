/**
 * demoSeed.ts
 * Opt-in demo content (Settings → Data → Load demo data) so a fresh install
 * can be shown populated. Writes ordinary rows through SQLite, so everything
 * downstream -- stats, sync, deletion -- treats it like real data.
 *
 * The 4-week history is seeded per calendar date, so the same day always gets
 * the same values.
 */
import { randomUUID } from "expo-crypto";
import { db } from "@/src/lib/sqlite";
import { addDays, dateKey, daysBetween, startOfWeek } from "@/src/lib/dates";
import type { Quadrant } from "@/src/constants/taxonomy";
import { emitLocalChange, ensureDefaultDomains, getOwner, listDomains } from "./repo";

// 32-bit string hash -> one mulberry32 step: deterministic 0..1 per (date, salt)
function seededRandom(key: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  let t = (h += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Typical tasks per weekday (Mon..Sun) -- Thursdays are the big day
const WEEKDAY_BASE = [4, 6, 3, 8, 5, 1, 1];
const WEEKEND_REST_CHANCE = 0.25;
const HISTORY_TITLES = [
  "Inbox zero", "Review pull requests", "Plan tomorrow", "Weekly report",
  "Call with design", "Read for 20 minutes", "Grocery run", "Update roadmap",
];

type Domain = "Work" | "Personal" | "Family";

const PROJECTS: { name: string; domain: Domain; dueInDays?: number; doneHistory: number }[] = [
  { name: "2027 Planning", domain: "Work", dueInDays: 4, doneHistory: 8 },
  { name: "Website Refresh", domain: "Work", dueInDays: -53, doneHistory: 5 },
  { name: "Home Office Setup", domain: "Personal", doneHistory: 4 },
  { name: "Family Holiday", domain: "Family", dueInDays: 38, doneHistory: 3 },
];

const OPEN_TASKS: {
  title: string;
  domain: Domain;
  quadrant: Quadrant;
  project?: string;
  today?: boolean;
  time?: string;
  done?: boolean;
}[] = [
  { title: "Review 2027 budget proposal", domain: "Work", quadrant: "Q1", project: "2027 Planning", today: true, time: "09:00" },
  { title: "Prepare board presentation", domain: "Work", quadrant: "Q1", project: "2027 Planning", today: true, time: "11:00" },
  { title: "1:1 with direct reports", domain: "Work", quadrant: "Q2", today: true, time: "10:00", done: true },
  { title: "Respond to Tom re: project", domain: "Work", quadrant: "Q3", today: true },
  { title: "30-min walk", domain: "Personal", quadrant: "Q2", today: true, time: "13:00" },
  { title: "Book dentist for Maya", domain: "Family", quadrant: "Q2", today: true },
  { title: "Draft executive summary", domain: "Work", quadrant: "Q2", project: "2027 Planning" },
  { title: "Competitor analysis slide", domain: "Work", quadrant: "Q3", project: "2027 Planning" },
  { title: "Review homepage copy", domain: "Work", quadrant: "Q1", project: "Website Refresh" },
  { title: "Fix mobile navigation bugs", domain: "Work", quadrant: "Q1", project: "Website Refresh" },
  { title: "Order standing desk", domain: "Personal", quadrant: "Q2", project: "Home Office Setup", done: true },
  { title: "Mount monitor arm", domain: "Personal", quadrant: "Q4", project: "Home Office Setup" },
  { title: "Research flights to Lisbon", domain: "Family", quadrant: "Q2", project: "Family Holiday" },
  { title: "Book a pet sitter", domain: "Family", quadrant: "Q3", project: "Family Holiday" },
];

const at = (day: Date, hour: number, minute = 0) => {
  const d = new Date(day);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

export function hasAnyTasks(): boolean {
  const row = db.getFirstSync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM tasks WHERE user_id = ? AND deleted_at IS NULL",
    [getOwner()]
  );
  return (row?.n ?? 0) > 0;
}

export function loadDemoData(today = new Date()): void {
  ensureDefaultDomains();
  const owner = getOwner();
  const domainId = Object.fromEntries(listDomains().map((d) => [d.name, d.id])) as Record<Domain, string>;
  const todayKey = dateKey(today);

  const insertTask = (t: {
    title: string;
    domain: Domain;
    quadrant: Quadrant;
    projectId?: string | null;
    plannedFor?: string | null;
    time?: string | null;
    completedAt?: string | null;
  }) =>
    db.runSync(
      `INSERT INTO tasks (id, user_id, domain_id, project_id, title, quadrant, status,
                          planned_for, planned_time, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        randomUUID(), owner, domainId[t.domain], t.projectId ?? null, t.title, t.quadrant,
        t.completedAt ? "completed" : "active",
        t.plannedFor ?? null, t.time ?? null, t.completedAt ?? null,
      ]
    );

  db.withTransactionSync(() => {
    // Projects (+ their already-finished tasks, spread over the past weeks)
    const projectId: Record<string, string> = {};
    for (const p of PROJECTS) {
      const id = randomUUID();
      projectId[p.name] = id;
      db.runSync(
        "INSERT INTO projects (id, user_id, domain_id, name, due_date) VALUES (?, ?, ?, ?, ?)",
        [id, owner, domainId[p.domain], p.name,
         p.dueInDays === undefined ? null : dateKey(addDays(today, p.dueInDays))]
      );
      for (let i = 0; i < p.doneHistory; i++) {
        const day = addDays(today, -(3 + i * 3));
        insertTask({
          title: `${p.name} — step ${i + 1}`, domain: p.domain, quadrant: "Q2",
          projectId: id, plannedFor: dateKey(day), completedAt: at(day, 15, 30),
        });
      }
    }

    // Current tasks
    for (const t of OPEN_TASKS) {
      insertTask({
        title: t.title, domain: t.domain, quadrant: t.quadrant,
        projectId: t.project ? projectId[t.project] : null,
        plannedFor: t.today ? todayKey : null, time: t.time,
        completedAt: t.done ? at(today, 10, 45) : null,
      });
    }

    // 4 weeks of history: completed tasks + focus sessions per day
    const firstDay = addDays(startOfWeek(today), -28);
    for (let day = firstDay; daysBetween(day, today) > 0; day = addDays(day, 1)) {
      const key = dateKey(day);
      const weekday = (day.getDay() + 6) % 7;
      const jitter = Math.floor(seededRandom(key, 1) * 3) - 1;
      const rest = weekday >= 5 && seededRandom(key, 3) < WEEKEND_REST_CHANCE;
      const tasksDone = rest ? 0 : Math.max(1, WEEKDAY_BASE[weekday] + jitter);
      for (let i = 0; i < tasksDone; i++) {
        insertTask({
          title: HISTORY_TITLES[(i + weekday) % HISTORY_TITLES.length],
          domain: i % 3 === 2 ? "Personal" : "Work",
          quadrant: (["Q1", "Q2", "Q1", "Q3"] as Quadrant[])[i % 4],
          plannedFor: key, completedAt: at(day, 9 + i, 20),
        });
      }
      const sessions = tasksDone === 0 ? 0 : Math.max(1, Math.round(tasksDone * 0.6 + seededRandom(key, 2) * 2));
      for (let i = 0; i < sessions; i++) {
        const interrupted = seededRandom(key, 10 + i) < 0.2;
        const start = at(day, 8 + i * 2, 30);
        const seconds = interrupted ? 15 * 60 : 25 * 60;
        db.runSync(
          `INSERT INTO focus_sessions (id, user_id, preset_minutes, duration_seconds, started_at, ended_at, interrupted)
           VALUES (?, ?, 25, ?, ?, ?, ?)`,
          [randomUUID(), owner, seconds, start, new Date(Date.parse(start) + seconds * 1000).toISOString(), interrupted ? 1 : 0]
        );
      }
    }

    // This morning's Pomodoro + two glasses of water
    db.runSync(
      `INSERT INTO focus_sessions (id, user_id, preset_minutes, duration_seconds, started_at, ended_at)
       VALUES (?, ?, 25, 1500, ?, ?)`,
      [randomUUID(), owner, at(today, 8, 0), at(today, 8, 25)]
    );
    db.runSync(
      `INSERT INTO health_logs (id, user_id, day, metric, value) VALUES (?, ?, ?, 'water_glasses', 2)
       ON CONFLICT (user_id, day, metric) DO UPDATE SET value = excluded.value, dirty = 1`,
      [randomUUID(), owner, todayKey]
    );
  });

  emitLocalChange();
}
