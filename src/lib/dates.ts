/**
 * dates.ts
 * Calendar helpers shared by every screen. Weeks run Monday -> Sunday and all
 * comparisons are done on local calendar days (no time-of-day drift).
 */

export const WEEKDAY_INITIALS = ["M", "T", "W", "T", "F", "S", "S"] as const;
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const d = startOfDay(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Monday of the week containing `date`. */
export function startOfWeek(date: Date): Date {
  const d = startOfDay(date);
  const mondayOffset = (d.getDay() + 6) % 7; // Mon=0 ... Sun=6
  return addDays(d, -mondayOffset);
}

/** Whole calendar days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: Date, to: Date): number {
  const a = startOfDay(from);
  const b = startOfDay(to);
  // Math.round absorbs DST shifts of +/- 1h
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** Local YYYY-MM-DD key (toISOString would shift to UTC). */
export function dateKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

export type WeekDay = {
  date: Date;
  key: string;
  initial: string;
  isToday: boolean;
  isFuture: boolean;
};

/** The Mon-Sun week containing `today`, flagged relative to `today`. */
export function buildWeek(today: Date = new Date()): WeekDay[] {
  const monday = startOfWeek(today);
  return WEEKDAY_INITIALS.map((initial, i) => {
    const date = addDays(monday, i);
    const diff = daysBetween(today, date);
    return { date, key: dateKey(date), initial, isToday: diff === 0, isFuture: diff > 0 };
  });
}

/** "2026-11-23" -> local midnight Date (Date("YYYY-MM-DD") would be UTC). */
export function parseDay(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "1 Oct", or "3 Jan 2027" when the year differs from `today`. */
export function formatShortDate(date: Date, today: Date = new Date()): string {
  const base = `${date.getDate()} ${MONTH_SHORT[date.getMonth()]}`;
  return date.getFullYear() === today.getFullYear() ? base : `${base} ${date.getFullYear()}`;
}

/** Monday 23 November -> "Monday, 23 November" */
export function formatLongDate(date: Date): string {
  return date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

export type DueLabel = { label: string; overdue: boolean };

/**
 * One formatter for every due date:
 *   past      -> "Overdue · 1 Oct"
 *   today     -> "Due today"
 *   tomorrow  -> "Due tomorrow"
 *   < 1 week  -> "Due Fri"
 *   otherwise -> "Due 31 Dec"
 */
export function formatDueDate(due: Date, today: Date = new Date()): DueLabel {
  const diff = daysBetween(today, due);
  if (diff < 0) return { label: `Overdue · ${formatShortDate(due, today)}`, overdue: true };
  if (diff === 0) return { label: "Due today", overdue: false };
  if (diff === 1) return { label: "Due tomorrow", overdue: false };
  if (diff < 7) return { label: `Due ${WEEKDAY_SHORT[due.getDay()]}`, overdue: false };
  return { label: `Due ${formatShortDate(due, today)}`, overdue: false };
}

/** pluralize(1, "task") -> "1 task", pluralize(3, "task") -> "3 tasks" */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
}

export function greetingFor(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** "Today", "Tomorrow", "Fri 4 Dec" */
export function formatDayLabel(day: string, today = new Date()): string {
  const d = parseDay(day);
  const t = dateKey(today);
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (day === t) return "Today";
  if (day === dateKey(tomorrow)) return "Tomorrow";
  return `${d.toLocaleDateString("en-GB", { weekday: "short" })} ${formatShortDate(d, today)}`;
}
