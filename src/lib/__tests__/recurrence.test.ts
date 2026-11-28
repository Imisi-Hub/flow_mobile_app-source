import { describe, expect, it } from "@jest/globals";
import { describeRule, isValidRule, nextOccurrence, presetForRule, ruleForPreset } from "../recurrence";

describe("recurrence", () => {
  it("builds preset rules anchored to the task day", () => {
    // 2026-12-02 is a Wednesday
    expect(ruleForPreset("weekly", "2026-12-02")).toBe("FREQ=WEEKLY;BYDAY=WE");
    expect(ruleForPreset("monthly", "2026-12-02")).toBe("FREQ=MONTHLY;BYMONTHDAY=2");
    expect(ruleForPreset("none", "2026-12-02")).toBeNull();
    expect(presetForRule("FREQ=WEEKLY;INTERVAL=2;BYDAY=FR")).toBe("biweekly");
  });

  it("finds the next occurrence on local days", () => {
    // Friday 4 Dec -> next weekday is Monday 7 Dec
    expect(nextOccurrence("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "2026-12-04")).toBe("2026-12-07");
    expect(nextOccurrence("FREQ=DAILY", "2026-12-31")).toBe("2027-01-01");
    // last Friday of December 2026 is the 25th; after it comes 29 Jan 2027
    expect(nextOccurrence("FREQ=MONTHLY;BYDAY=-1FR", "2026-12-25")).toBe("2027-01-29");
    // every 2 weeks keeps the anchor's rhythm
    expect(nextOccurrence("FREQ=WEEKLY;INTERVAL=2;BYDAY=WE", "2026-12-03", "2026-12-02")).toBe("2026-12-16");
  });

  it("describes rules in plain words", () => {
    expect(describeRule("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR")).toBe("Every weekday");
    expect(describeRule("FREQ=WEEKLY;BYDAY=MO")).toBe("Every Monday");
    expect(describeRule("FREQ=MONTHLY;BYMONTHDAY=22")).toBe("Monthly on the 22nd");
    expect(describeRule(null)).toBe("Doesn't repeat");
  });

  it("rejects junk", () => {
    expect(isValidRule("FREQ=WEEKLY")).toBe(true);
    expect(isValidRule("DROP TABLE")).toBe(false);
    expect(nextOccurrence("nonsense", "2026-12-01")).toBeNull();
  });
});
