import { describe, expect, it } from "@jest/globals";
import { sortTasks, type Task } from "../model";

const t = (id: string, p: Partial<Task> = {}): Task => ({
  id, title: id, domain: "work", domainId: null, quadrant: "Q2", done: false, doneToday: false, today: true,
  rolledOver: false, checklist: [], milestone: false, sortOrder: 0, ...p,
});

describe("sortTasks", () => {
  it("keeps time then priority order when nothing was reordered", () => {
    const ids = sortTasks([t("b", { quadrant: "Q3" }), t("a", { quadrant: "Q1" }), t("c", { time: "09:00" })]).map((x) => x.id);
    expect(ids).toEqual(["c", "a", "b"]);
  });

  it("follows the user's manual order, completed last", () => {
    const ids = sortTasks([
      t("x", { sortOrder: 2, time: "08:00" }),
      t("y", { sortOrder: 1 }),
      t("done", { sortOrder: 0, done: true }),
    ]).map((x) => x.id);
    expect(ids).toEqual(["y", "x", "done"]);
  });
});
