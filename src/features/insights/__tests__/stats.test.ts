import { describe, expect, it } from "@jest/globals";
import { computeArchetype, computeStats } from "../stats";
import type { Task } from "@/src/data/model";
import type { FocusSessionRecord } from "@/src/data/types";

// Wednesday 25 November 2026, 15:00 local
const TODAY = new Date(2026, 10, 25, 15, 0);

const at = (daysAgo: number, hour = 10) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

let n = 0;
function task(p: Partial<Task> = {}): Task {
  n++;
  return {
    id: `t${n}`,
    title: `Task ${n}`,
    domain: "work",
    domainId: null,
    quadrant: "Q1",
    done: false,
    doneToday: false,
    today: false,
    rolledOver: false,
    checklist: [],
    milestone: false,
    ...p,
  };
}
const doneTask = (daysAgo: number, p: Partial<Task> = {}) =>
  task({ done: true, completedAt: at(daysAgo), doneToday: daysAgo === 0, ...p });

function session(daysAgo: number, minutes: number, preset = 25, hour = 9): FocusSessionRecord {
  n++;
  return {
    id: `s${n}`,
    user_id: "u",
    task_id: null,
    preset_minutes: preset,
    duration_seconds: minutes * 60,
    started_at: at(daysAgo, hour),
    ended_at: null,
    interrupted: 0,
    notes: null,
    created_at: at(daysAgo),
    updated_at: at(daysAgo),
    server_updated_at: null,
    deleted_at: null,
    dirty: 0,
  };
}

const run = (tasks: Task[] = [], sessions: FocusSessionRecord[] = []) =>
  computeStats({ today: TODAY, tasks, sessions, health: [] });

describe("computeStats", () => {
  it("is all zeros for a brand-new user", () => {
    const s = run();
    expect(s.streak).toBe(0);
    expect(s.xpTotal).toBe(0);
    expect(s.tasksThisWeek).toBe(0);
    expect(s.focusEfficiency).toBeNull();
    expect(s.archetype).toBeNull();
    expect(s.milestones.every((m) => !m.unlocked)).toBe(true);
  });

  it("marks future days of the week as null and today correctly", () => {
    const s = run([doneTask(0)]);
    expect(s.weekTasks.map((d) => d.value)).toEqual([0, 0, 1, null, null, null, null]);
    expect(s.weekTasks.findIndex((d) => d.isToday)).toBe(2);
  });

  it("counts a streak through yesterday while today is still empty", () => {
    const s = run([doneTask(1), doneTask(2), doneTask(3)]);
    expect(s.streak).toBe(3);
  });

  it("breaks the streak on an inactive day", () => {
    const s = run([doneTask(0), doneTask(1), doneTask(3)]);
    expect(s.streak).toBe(2);
    expect(s.bestStreak).toBe(2);
  });

  it("treats a focus session as activity", () => {
    expect(run([], [session(0, 25)]).streak).toBe(1);
  });

  it("computes XP as 10 per task + 1 per focus minute", () => {
    const s = run([doneTask(0), doneTask(0)], [session(0, 25)]);
    expect(s.xpToday).toBe(45);
    expect(s.xpTotal).toBe(45);
  });

  it("computes focus efficiency from presets this week", () => {
    const s = run([], [session(0, 25, 25), session(1, 15, 25)]);
    expect(s.focusEfficiency).toBeCloseTo(40 / 50);
  });

  it("unlocks milestones from totals", () => {
    const s = run([], [session(0, 25)]);
    expect(s.milestones.find((m) => m.id === "m1")?.unlocked).toBe(true);
  });

  it("picks Up next by quadrant then time among open today tasks", () => {
    const s = run([
      task({ today: true, quadrant: "Q2", time: "08:00" }),
      task({ id: "pick", today: true, quadrant: "Q1", time: "11:00" }),
      task({ today: true, quadrant: "Q1", done: true }),
    ]);
    expect(s.upNext?.id).toBe("pick");
  });
});

describe("computeArchetype", () => {
  it("needs at least three sessions", () => {
    expect(computeArchetype([], [session(0, 25), session(1, 25)], new Date(2026, 9, 1))).toBeNull();
  });

  it("picks the dominant time band", () => {
    const a = computeArchetype(
      [],
      [session(0, 50, 50, 9), session(1, 50, 50, 10), session(2, 25, 25, 20)],
      new Date(2026, 9, 1)
    );
    expect(a?.name).toBe("The Focused Strategist");
    expect(a?.fit).toBeCloseTo(100 / 125);
  });
});
