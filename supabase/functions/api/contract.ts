/**
 * contract.ts -- Flow API v1, the single source of truth for requests and
 * responses. Pure TypeScript + zod: imported by the Edge Function (Deno) and
 * by the app (src/lib/api.ts), and unit-tested with Jest.
 *
 * Versioning: every route lives under /api/v1/. Breaking changes ship as v2
 * next to v1; older app builds keep working until MIN_APP_VERSION moves.
 */
import { z } from "zod";

export const API_VERSION = "v1";

export const LIMITS = {
  /** Largest request body accepted, in bytes. */
  maxBodyBytes: 100 * 1024,
  /** Requests per user per minute (all routes). */
  perMinute: 60,
  /** AI calls per user per day. */
  brainDumpsPerDay: 5,
  briefingsPerDay: 3,
} as const;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");
const quadrant = z.enum(["Q1", "Q2", "Q3", "Q4"]);
const title = z.string().trim().min(1).max(300);

// ── POST /api/v1/ai/brain-dump ─────────────────────────────────────────────

export const BrainDumpRequest = z
  .object({
    text: z.string().trim().min(1, "Write something first.").max(4000),
    /** The user's local date, so "tomorrow" resolves correctly. */
    today: day,
  })
  .strict();

export const BrainDumpTask = z
  .object({
    title,
    quadrant,
    domain: z.enum(["work", "personal", "family"]),
    estimateMinutes: z.number().int().min(5).max(720).nullable(),
    /** null = someday */
    plannedFor: day.nullable(),
    time: hhmm.nullable(),
    subtasks: z.array(z.string().trim().min(1).max(200)).max(10),
  })
  .strict();

export const BrainDumpResponse = z.object({ tasks: z.array(BrainDumpTask).max(30) }).strict();

// ── POST /api/v1/ai/briefing ───────────────────────────────────────────────
// Only what the plan needs: titles, priorities, estimates, times. Meeting
// titles never leave the phone -- just how much time they take.

export const BriefingRequest = z
  .object({
    today: day,
    /** 1..5 from the check-in, null if skipped */
    energy: z.number().int().min(1).max(5).nullable(),
    energyPeak: z.enum(["morning", "afternoon", "evening"]).nullable(),
    freeMinutes: z.number().int().min(0).max(1440),
    meetingMinutes: z.number().int().min(0).max(1440),
    tasks: z
      .array(
        z
          .object({
            title,
            quadrant,
            estimateMinutes: z.number().int().min(1).max(1440).nullable(),
            time: hhmm.nullable(),
          })
          .strict()
      )
      .max(40),
  })
  .strict();

export const BriefingResponse = z
  .object({
    protect: z.string().min(1).max(320),
    defer: z.string().min(1).max(320),
    reality: z.string().min(1).max(320),
  })
  .strict();

// ── POST /api/v1/audit/events ──────────────────────────────────────────────
// The few key actions that happen on the device (everything else is audited
// server-side). Allow-listed so the endpoint can't be used to spam the log.

export const AuditEventRequest = z
  .object({
    action: z.enum(["data.exported"]),
    metadata: z.object({ format: z.enum(["json", "csv", "markdown"]) }).strict(),
  })
  .strict();

// ── Errors ─────────────────────────────────────────────────────────────────

export type ErrorCode =
  | "invalid_request"
  | "unauthorized"
  | "not_found"
  | "method_not_allowed"
  | "payload_too_large"
  | "upgrade_required"
  | "rate_limited"
  | "ai_unavailable"
  | "ai_declined"
  | "internal";

/** Every error response has exactly this shape. */
export type ErrorBody = { error: { code: ErrorCode; message: string; requestId: string } };

export const STATUS: Record<ErrorCode, number> = {
  invalid_request: 400,
  unauthorized: 401,
  not_found: 404,
  method_not_allowed: 405,
  payload_too_large: 413,
  upgrade_required: 426,
  rate_limited: 429,
  ai_declined: 422,
  ai_unavailable: 503,
  internal: 500,
};

/** First validation issue as a short message ("text: Too big"). */
export function describeIssues(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid request.";
  const path = issue.path.join(".");
  return path ? `${path}: ${issue.message}` : issue.message;
}

/** -1 / 0 / 1 for dotted versions ("0.10.0" > "0.9.3"). Non-numbers count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

/** "/functions/v1/api/v1/ai/brain-dump" -> { version: "v1", route: "ai/brain-dump" } */
export function parseRoute(pathname: string): { version: string | null; route: string } {
  const m = pathname.match(/\/api\/(v\d+)\/?(.*)$/);
  if (!m) return { version: null, route: "" };
  return { version: m[1], route: m[2].replace(/\/+$/, "") };
}
