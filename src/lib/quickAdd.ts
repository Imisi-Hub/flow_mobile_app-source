/**
 * quickAdd.ts
 * Natural-language task capture, parsed locally in well under a millisecond
 * (no network, no AI tokens):
 *
 *   "Deploy hotfix tomorrow 9am #work !1 45m"
 *     -> title "Deploy hotfix", tomorrow, 09:00, Work, Do Now, 45 min
 *   "Review Alex's PR every weekday #flow"     (#flow = project, if one matches)
 *   "Plan Q1 offsite someday !2"
 *
 * Tokens: dates/times (chrono), #domain or #project, !1..!4 priority,
 * 15m / 1h / 1h30m estimate, every … / daily / weekly repeats, "someday".
 */
import * as chrono from "chrono-node";
import type { Quadrant } from "@/src/constants/taxonomy";
import { dateKey } from "./dates";
import type { RepeatPreset } from "./recurrence";
import { cleanText } from "./validation";

export type QuickAddResult = {
  title: string;
  /** undefined = not mentioned (caller decides), null = someday */
  plannedFor?: string | null;
  time?: string;
  estimateMinutes?: number;
  quadrant?: Quadrant;
  /** "#tag" text, matched against domains / projects by the caller */
  tag?: string;
  repeat?: Exclude<RepeatPreset, "none"> | { weekday: string };
  /** Human-readable pieces that were recognised (preview chips) */
  chips: string[];
};

const WEEKDAYS: Record<string, string> = {
  monday: "MO", tuesday: "TU", wednesday: "WE", thursday: "TH", friday: "FR", saturday: "SA", sunday: "SU",
  mon: "MO", tue: "TU", tues: "TU", wed: "WE", thu: "TH", thur: "TH", thurs: "TH", fri: "FR", sat: "SA", sun: "SU",
};

const PRIORITY: Record<string, Quadrant> = { "1": "Q1", "2": "Q2", "3": "Q3", "4": "Q4" };
const PRIORITY_LABEL: Record<Quadrant, string> = { Q1: "Do Now", Q2: "Schedule", Q3: "Delegate", Q4: "Eliminate" };

export function parseQuickAdd(input: string, now: Date = new Date()): QuickAddResult {
  let text = ` ${input} `;
  const chips: string[] = [];
  const out: QuickAddResult = { title: "", chips };
  const take = (re: RegExp) => {
    const m = text.match(re);
    if (m) text = text.replace(m[0], " ");
    return m;
  };

  // Priority: !1 .. !4
  const p = take(/\s!([1-4])(?=\s)/);
  if (p) {
    out.quadrant = PRIORITY[p[1]];
    chips.push(PRIORITY_LABEL[out.quadrant]);
  }

  // Tag: #work, #flow-app
  const tag = take(/\s#([\p{L}\p{N}_-]{1,40})(?=\s)/u);
  if (tag) {
    out.tag = tag[1];
    chips.push(`#${tag[1]}`);
  }

  // Estimate: 45m, 1h, 1.5h, 1h30m, 90 min
  const est = take(
    /\s(?:(\d+(?:\.\d+)?)\s?h(?:rs?|ours?)?(?:\s?(\d+)\s?m(?:in(?:ute)?s?)?)?|(\d+)\s?m(?:in(?:ute)?s?)?)(?=\s)/i
  );
  if (est) {
    const minutes = Math.round(Number(est[1] ?? 0) * 60 + Number(est[2] ?? est[3] ?? 0));
    if (minutes >= 5 && minutes <= 720) {
      out.estimateMinutes = minutes;
      chips.push(minutes >= 60 ? `${Math.round((minutes / 60) * 10) / 10}h` : `${minutes}m`);
    }
  }

  // Repeats
  const every = take(/\s(every\s+(?:2|two|other)\s+weeks?|every\s+weekday|weekdays|every\s+day|daily|every\s+week|weekly|every\s+month|monthly|every\s+(\w+day|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun))(?=\s)/i);
  if (every) {
    const w = every[1].toLowerCase();
    const day = every[2]?.toLowerCase();
    if (day && WEEKDAYS[day]) out.repeat = { weekday: WEEKDAYS[day] };
    else if (/2|two|other/.test(w)) out.repeat = "biweekly";
    else if (/weekday/.test(w)) out.repeat = "weekdays";
    else if (/day|daily/.test(w)) out.repeat = "daily";
    else if (/week/.test(w)) out.repeat = "weekly";
    else out.repeat = "monthly";
    chips.push(cleanText(every[1]).replace(/^\w/, (c) => c.toUpperCase()));
  }

  // Someday
  if (take(/\s(someday|sometime|later)(?=\s)/i)) {
    out.plannedFor = null;
    chips.push("Someday");
  }

  // Date / time (only if not explicitly "someday")
  if (out.plannedFor !== null) {
    const results = chrono.parse(text, now, { forwardDate: true });
    const r = results[0];
    if (r) {
      const d = r.start.date();
      out.plannedFor = dateKey(d);
      if (r.start.isCertain("hour")) {
        out.time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      }
      text = text.replace(r.text, " ");
      chips.push(r.text.trim());
    }
  }

  // A weekly repeat on a named day starts on that day
  if (out.repeat && typeof out.repeat === "object" && out.plannedFor === undefined) {
    const target = Object.values(WEEKDAYS).indexOf(out.repeat.weekday);
    const codes = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
    const want = codes.indexOf(out.repeat.weekday);
    if (target >= 0 && want >= 0) {
      const d = new Date(now);
      d.setDate(d.getDate() + ((want - d.getDay() + 7) % 7));
      out.plannedFor = dateKey(d);
    }
  }

  out.title = cleanText(text.replace(/\s+(at|on|by)\s*$/i, ""));
  return out;
}
