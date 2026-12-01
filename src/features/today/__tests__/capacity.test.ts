import { describe, expect, it } from "@jest/globals";
import { computeCapacity, formatMinutes } from "../capacity";
import type { Task } from "@/src/data/model";

let n = 0;
const task = (p: Partial<Task>): Task => ({
  id: `t${++n}`,
  title: "t",
  domain: "work",
  domainId: null,
  quadrant: "Q2",
  done: false,
  doneToday: false,
  today: true,
  rolledOver: false,
  checklist: [],
  milestone: false,
  sortOrder: 0,
  ...p,
});

// 15:00 on a Tuesday; workday ends 18:00 -> 180 min window
const NOW = new Date(2026, 11, 1, 15, 0);

describe("computeCapacity", () => {
  it("fits when estimates are below the free time", () => {
    const c = computeCapacity([task({ estimateMinutes: 60 }), task({})], [], NOW, "18:00");
    expect(c).toMatchObject({ plannedMinutes: 90, freeMinutes: 180, overloadMinutes: 0, unestimated: 1 });
    expect(c.deferSuggestions).toEqual([]);
  });

  it("subtracts meetings inside the window only", () => {
    const busy = [
      { start: new Date(2026, 11, 1, 14, 0), end: new Date(2026, 11, 1, 16, 0) }, // 60 min left of it
      { start: new Date(2026, 11, 1, 19, 0), end: new Date(2026, 11, 1, 20, 0) }, // after workday
    ];
    const c = computeCapacity([], busy, NOW, "18:00");
    expect(c.meetingMinutes).toBe(60);
    expect(c.freeMinutes).toBe(120);
  });

  it("proposes the lowest-value tasks to defer, never Do Now", () => {
    const q1 = task({ quadrant: "Q1", estimateMinutes: 120 });
    const q4 = task({ quadrant: "Q4", estimateMinutes: 60 });
    const q3 = task({ quadrant: "Q3", estimateMinutes: 60 });
    const q2timed = task({ quadrant: "Q2", estimateMinutes: 60, time: "16:00" });
    const c = computeCapacity([q1, q4, q3, q2timed], [], NOW, "18:00");
    expect(c.overloadMinutes).toBe(120);
    expect(c.deferSuggestions.map((t) => t.id)).toEqual([q4.id, q3.id]);
  });

  it("ignores done and non-today tasks; plans to midnight after hours", () => {
    const late = new Date(2026, 11, 1, 20, 0);
    const c = computeCapacity([task({ done: true }), task({ today: false })], [], late, "18:00");
    expect(c.plannedMinutes).toBe(0);
    expect(c.freeMinutes).toBe(239);
  });

  it("formats durations", () => {
    expect(formatMinutes(45)).toBe("45m");
    expect(formatMinutes(120)).toBe("2h");
    expect(formatMinutes(135)).toBe("2h 15m");
  });
});
