/**
 * validation.ts
 * One set of input rules for every form (task, project, profile, auth, focus,
 * settings). Each validator trims/normalises the value and returns either the
 * clean value or a short, human message to show under the field.
 *
 * The server enforces the same limits (supabase/migrations check constraints
 * and the API's zod schemas), so client and server never disagree.
 */
import { z } from "zod";

export const LIMITS = {
  title: 300,
  projectName: 120,
  notes: 5000,
  url: 2048,
  displayName: 80,
  checklistItem: 200,
  checklistItems: 50,
  passwordMin: 8,
  passwordMax: 72, // bcrypt limit used by Supabase Auth
  estimateMin: 5,
  estimateMax: 720,
  focusMin: 1,
  focusMax: 180,
  waterGoalMin: 1,
  waterGoalMax: 20,
  brainDump: 4000,
} as const;

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

// Control characters (except tab/newline) never belong in user text
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Trim, collapse runs of spaces and drop control characters. */
export function cleanText(input: string, { multiline = false } = {}): string {
  const noControl = input.replace(CONTROL_CHARS, "");
  return multiline ? noControl.replace(/[ \t]+\n/g, "\n").trim() : noControl.replace(/\s+/g, " ").trim();
}

function run<T>(schema: z.ZodType<T>, value: unknown): Result<T> {
  const parsed = schema.safeParse(value);
  return parsed.success
    ? { ok: true, value: parsed.data }
    : { ok: false, error: parsed.error.issues[0]?.message ?? "Check this field." };
}

const requiredText = (max: number, what: string, empty: string) =>
  z
    .string()
    .transform((s) => cleanText(s))
    .pipe(z.string().min(1, empty).max(max, `Keep the ${what} under ${max} characters.`));

export const validate = {
  taskTitle: (v: string) => run(requiredText(LIMITS.title, "title", "Give the task a title."), v),
  projectName: (v: string) => run(requiredText(LIMITS.projectName, "name", "Give the project a name."), v),
  displayName: (v: string) => run(requiredText(LIMITS.displayName, "name", "Add a name."), v),
  checklistItem: (v: string) => run(requiredText(LIMITS.checklistItem, "step", "Write the step first."), v),

  notes: (v: string): Result<string | null> => {
    const clean = cleanText(v, { multiline: true });
    if (clean.length > LIMITS.notes) return { ok: false, error: `Notes are limited to ${LIMITS.notes} characters.` };
    return { ok: true, value: clean || null };
  },

  /** Optional link; "github.com/x" is accepted and becomes https://github.com/x. */
  url: (v: string): Result<string | null> => {
    const raw = v.trim();
    if (!raw) return { ok: true, value: null };
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
    if (withScheme.length > LIMITS.url) return { ok: false, error: "That link is too long." };
    try {
      const u = new URL(withScheme);
      if (u.protocol !== "https:" && u.protocol !== "http:") return { ok: false, error: "Use a web link (https://…)." };
      if (!u.hostname.includes(".")) return { ok: false, error: "That doesn't look like a web address." };
      return { ok: true, value: u.toString() };
    } catch {
      return { ok: false, error: "That doesn't look like a web address." };
    }
  },

  email: (v: string) =>
    run(
      z
        .string()
        .transform((s) => s.trim().toLowerCase())
        .pipe(z.string().min(1, "Enter your email.").max(254, "That email is too long.").email("Enter a valid email address.")),
      v
    ),

  /** New passwords: length plus a letter and a number. */
  newPassword: (v: string) =>
    run(
      z
        .string()
        .min(LIMITS.passwordMin, `Use at least ${LIMITS.passwordMin} characters.`)
        .max(LIMITS.passwordMax, `Use at most ${LIMITS.passwordMax} characters.`)
        .regex(/[A-Za-z]/, "Include at least one letter.")
        .regex(/[0-9]/, "Include at least one number."),
      v
    ),

  /** Sign-in: just present (the server checks it). */
  password: (v: string) => run(z.string().min(1, "Enter your password."), v),

  /** "9:5" / "09:05" -> "09:05" (24h). */
  time: (v: string) =>
    run(
      z
        .string()
        .trim()
        .regex(/^([01]?\d|2[0-3]):([0-5]\d)$/, "Use 24-hour time, like 09:30.")
        .transform((s) => {
          const [h, m] = s.split(":");
          return `${h.padStart(2, "0")}:${m}`;
        }),
      v
    ),

  /** Calendar day "YYYY-MM-DD" that actually exists. */
  day: (v: string) =>
    run(
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.")
        .refine((s) => {
          const [y, m, d] = s.split("-").map(Number);
          const date = new Date(y, m - 1, d);
          return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
        }, "Pick a real date."),
      v
    ),

  estimateMinutes: (v: number) =>
    run(z.number().int().min(LIMITS.estimateMin, "At least 5 minutes.").max(LIMITS.estimateMax, "At most 12 hours."), v),

  focusMinutes: (v: number) =>
    run(
      z.number().int("Whole minutes only.").min(LIMITS.focusMin, "At least 1 minute.").max(LIMITS.focusMax, "At most 3 hours."),
      v
    ),

  waterGoal: (v: number) =>
    run(z.number().int().min(LIMITS.waterGoalMin, "At least 1 glass.").max(LIMITS.waterGoalMax, "At most 20 glasses."), v),
};
