import { describe, expect, it, jest } from "@jest/globals";

jest.mock("@/src/lib/sqlite", () => ({ getKv: () => null, setKv: () => {} }));

// eslint-disable-next-line import/first
import { crisisVsDeep, protectedTasks } from "../state";
// eslint-disable-next-line import/first
import type { Task } from "@/src/data/model";

let n = 0;
const task = (p: Partial<Task>): Task => ({
  id: `t${++n}`, title: "t", domain: "work", domainId: null, quadrant: "Q2", done: false, doneToday: false,
  today: true, rolledOver: false, checklist: [], milestone: false, sortOrder: 0, ...p,
});

describe("rituals", () => {
  it("protects Do Now then Schedule, at most three and about four hours", () => {
    const q1 = task({ quadrant: "Q1", estimateMinutes: 60 });
    const q2a = task({ quadrant: "Q2", estimateMinutes: 120, time: "09:00" });
    const q2b = task({ quadrant: "Q2", estimateMinutes: 120 });
    const q3 = task({ quadrant: "Q3" });
    expect(protectedTasks([q3, q2b, q2a, q1]).map((t) => t.id)).toEqual([q1.id, q2a.id]);
  });

  it("measures crisis vs deep work share", () => {
    const done = [task({ quadrant: "Q1" }), task({ quadrant: "Q2" }), task({ quadrant: "Q2" }), task({ quadrant: "Q4" })];
    expect(crisisVsDeep(done)).toEqual({ q1: 25, q2: 50 });
    expect(crisisVsDeep([])).toEqual({ q1: 0, q2: 0 });
  });
});
