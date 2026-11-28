/**
 * recurrence.ts
 * Repeating tasks. Rules are stored as RRULE bodies ("FREQ=WEEKLY;BYDAY=MO")
 * and evaluated with rrule.js on local calendar days, so "every weekday" or
 * "last Friday of the month" never drift across time zones or DST.
 *
 * When a repeating task is completed, the next occurrence is created as a new
 * task (see repo.setTaskDone) -- history stays intact.
 */
import { RRule, Weekday } from "rrule";
import { dateKey, parseDay } from "./dates";

export type RepeatPreset = "none" | "daily" | "weekdays" | "weekly" | "biweekly" | "monthly" | "lastFriday";

const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;

/** Rule for a preset, anchored to the task's day (for weekly / monthly). */
export function ruleForPreset(preset: RepeatPreset, anchorDay: string): string | null {
  const weekday = BYDAY[parseDay(anchorDay).getDay()];
  switch (preset) {
    case "none":
      return null;
    case "daily":
      return "FREQ=DAILY";
    case "weekdays":
      return "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR";
    case "weekly":
      return `FREQ=WEEKLY;BYDAY=${weekday}`;
    case "biweekly":
      return `FREQ=WEEKLY;INTERVAL=2;BYDAY=${weekday}`;
    case "monthly":
      return `FREQ=MONTHLY;BYMONTHDAY=${parseDay(anchorDay).getDate()}`;
    case "lastFriday":
      return "FREQ=MONTHLY;BYDAY=-1FR";
  }
}

/** Which preset a stored rule corresponds to ("custom" when typed by hand). */
export function presetForRule(rule: string | null): RepeatPreset | "custom" {
  if (!rule) return "none";
  if (rule === "FREQ=DAILY") return "daily";
  if (rule === "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR") return "weekdays";
  if (/^FREQ=WEEKLY;BYDAY=[A-Z]{2}$/.test(rule)) return "weekly";
  if (/^FREQ=WEEKLY;INTERVAL=2;BYDAY=[A-Z]{2}$/.test(rule)) return "biweekly";
  if (/^FREQ=MONTHLY;BYMONTHDAY=\d+$/.test(rule)) return "monthly";
  if (rule === "FREQ=MONTHLY;BYDAY=-1FR") return "lastFriday";
  return "custom";
}

const WEEKDAY_NAMES: Record<string, string> = {
  MO: "Monday", TU: "Tuesday", WE: "Wednesday", TH: "Thursday", FR: "Friday", SA: "Saturday", SU: "Sunday",
};

/** "Every weekday", "Every Monday", "Every 2 weeks on Friday", "Monthly on the 4th" */
export function describeRule(rule: string | null): string {
  if (!rule) return "Doesn't repeat";
  const day = rule.match(/BYDAY=([A-Z]{2})$/)?.[1];
  switch (presetForRule(rule)) {
    case "daily":
      return "Every day";
    case "weekdays":
      return "Every weekday";
    case "weekly":
      return `Every ${WEEKDAY_NAMES[day ?? "MO"]}`;
    case "biweekly":
      return `Every 2 weeks on ${WEEKDAY_NAMES[day ?? "MO"]}`;
    case "monthly":
      return `Monthly on the ${ordinal(Number(rule.match(/BYMONTHDAY=(\d+)/)?.[1] ?? 1))}`;
    case "lastFriday":
      return "Last Friday of the month";
    default:
      try {
        return capitalise(RRule.fromString(rule).toText());
      } catch {
        return "Repeats";
      }
  }
}

/**
 * The first occurrence strictly after `afterDay` (YYYY-MM-DD), or null if the
 * rule has ended. rrule works in UTC, so days are mapped to UTC midnights.
 */
export function nextOccurrence(rule: string, afterDay: string, anchorDay = afterDay): string | null {
  try {
    const options = RRule.parseString(rule);
    const r = new RRule({ ...options, dtstart: utcDay(anchorDay) });
    const next = r.after(utcDay(afterDay), false);
    if (!next) return null;
    return dateKey(new Date(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate()));
  } catch {
    return null;
  }
}

/** True if the rule parses (used to validate synced / typed rules). */
export function isValidRule(rule: string): boolean {
  try {
    RRule.parseString(rule);
    return /^FREQ=/.test(rule);
  } catch {
    return false;
  }
}

function utcDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

function capitalise(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Re-exported for parsers that build rules from words ("every monday")
export { RRule, Weekday };
