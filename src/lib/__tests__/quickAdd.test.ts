import { describe, expect, it } from "@jest/globals";
import { parseQuickAdd } from "../quickAdd";

// Tuesday 1 December 2026, 08:00 local
const NOW = new Date(2026, 11, 1, 8, 0, 0);

describe("parseQuickAdd", () => {
  it("parses the full token set", () => {
    const r = parseQuickAdd("Deploy hotfix tomorrow 9am #work !1 45m", NOW);
    expect(r.title).toBe("Deploy hotfix");
    expect(r.plannedFor).toBe("2026-12-02");
    expect(r.time).toBe("09:00");
    expect(r.tag).toBe("work");
    expect(r.quadrant).toBe("Q1");
    expect(r.estimateMinutes).toBe(45);
  });

  it("leaves plain titles alone", () => {
    const r = parseQuickAdd("Call mum", NOW);
    expect(r).toMatchObject({ title: "Call mum", chips: [] });
    expect(r.plannedFor).toBeUndefined();
  });

  it("understands someday, hours and repeats", () => {
    const r = parseQuickAdd("Plan offsite someday 1h30m !2", NOW);
    expect(r.plannedFor).toBeNull();
    expect(r.estimateMinutes).toBe(90);
    expect(r.quadrant).toBe("Q2");

    const w = parseQuickAdd("Standup notes every weekday", NOW);
    expect(w.title).toBe("Standup notes");
    expect(w.repeat).toBe("weekdays");

    const f = parseQuickAdd("Invoice every friday", NOW);
    expect(f.repeat).toEqual({ weekday: "FR" });
    expect(f.plannedFor).toBe("2026-12-04");
  });

  it("parses weekday names and times without a date", () => {
    expect(parseQuickAdd("Gym friday 6pm", NOW)).toMatchObject({ title: "Gym", plannedFor: "2026-12-04", time: "18:00" });
    expect(parseQuickAdd("Review PR at 14:30", NOW)).toMatchObject({ title: "Review PR", plannedFor: "2026-12-01", time: "14:30" });
  });

  it("does not treat times as estimates", () => {
    const r = parseQuickAdd("Dentist 9am", NOW);
    expect(r.estimateMinutes).toBeUndefined();
    expect(r.time).toBe("09:00");
  });
});
