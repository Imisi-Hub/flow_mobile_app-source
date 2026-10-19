import { describe, expect, it } from "@jest/globals";
import {
  addDays,
  buildWeek,
  daysBetween,
  dateKey,
  formatDueDate,
  formatShortDate,
  pluralize,
  startOfWeek,
} from "../dates";

// Monday 23 November 2026, mid-morning
const MON = new Date(2026, 10, 23, 9, 30);

describe("week helpers", () => {
  it("starts weeks on Monday", () => {
    expect(dateKey(startOfWeek(MON))).toBe("2026-11-23");
    expect(dateKey(startOfWeek(new Date(2026, 10, 29)))).toBe("2026-11-23"); // Sunday
  });

  it("flags today and future days in the current week", () => {
    const week = buildWeek(new Date(2026, 10, 25)); // Wednesday
    expect(week.map((d) => d.initial).join("")).toBe("MTWTFSS");
    expect(week.findIndex((d) => d.isToday)).toBe(2);
    expect(week.filter((d) => d.isFuture)).toHaveLength(4);
  });

  it("counts calendar days regardless of time of day", () => {
    expect(daysBetween(new Date(2026, 10, 23, 23, 59), new Date(2026, 10, 24, 0, 1))).toBe(1);
    expect(daysBetween(MON, addDays(MON, -53))).toBe(-53);
  });
});

describe("formatDueDate", () => {
  it.each([
    [-53, "Overdue · 1 Oct", true],
    [0, "Due today", false],
    [1, "Due tomorrow", false],
    [4, "Due Fri", false],
    [38, "Due 31 Dec", false],
  ])("%i days -> %s", (offset, label, overdue) => {
    expect(formatDueDate(addDays(MON, offset), MON)).toEqual({ label, overdue });
  });

  it("adds the year when it differs", () => {
    expect(formatShortDate(new Date(2027, 0, 3), MON)).toBe("3 Jan 2027");
  });
});

describe("pluralize", () => {
  it("handles singular, plural and custom plurals", () => {
    expect(pluralize(1, "task")).toBe("1 task");
    expect(pluralize(3, "task")).toBe("3 tasks");
    expect(pluralize(2, "glass", "glasses")).toBe("2 glasses");
    expect(pluralize(4230, "step")).toBe("4,230 steps");
  });
});
