/**
 * Flow API v1 -- Supabase Edge Function "api".
 *
 *   GET  /api/v1/health            public liveness + version info
 *   POST /api/v1/ai/brain-dump     messy text -> tasks          (AI, 5/day)
 *   POST /api/v1/ai/briefing       morning Chief-of-Staff plan  (AI, 3/day)
 *   POST /api/v1/audit/events      key on-device actions (data export)
 *
 * Base URL: https://<project>.supabase.co/functions/v1/api/v1/...
 *
 * Every request passes the same pipeline:
 *   request id -> version check (X-Flow-App-Version vs MIN_APP_VERSION)
 *   -> body size limit -> JWT verification (user id comes ONLY from the token)
 *   -> per-user rate limit -> schema validation -> handler
 * and every error leaves as { error: { code, message, requestId } } with no
 * stack traces or database details. Logs carry ids and timings, never task
 * content.
 *
 * Deploy: npx supabase functions deploy api --no-verify-jwt
 * (JWTs are verified here, so /health can stay public.)
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import {
  API_VERSION,
  AuditEventRequest,
  BrainDumpRequest,
  BriefingRequest,
  LIMITS,
  STATUS,
  compareVersions,
  describeIssues,
  parseRoute,
  type ErrorCode,
} from "./contract.ts";
import { AiError, brainDump, briefing } from "./ai.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const MIN_APP_VERSION = Deno.env.get("MIN_APP_VERSION") ?? "0.1.0";

const admin: SupabaseClient = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

class ApiError extends Error {
  constructor(public code: ErrorCode, message: string, public headers: Record<string, string> = {}) {
    super(message);
  }
}

const baseHeaders = (requestId: string) => ({
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-request-id": requestId,
  "x-api-version": API_VERSION,
  "x-min-app-version": MIN_APP_VERSION,
});

function ok(requestId: string, data: unknown, status = 200) {
  return new Response(JSON.stringify({ data }), { status, headers: baseHeaders(requestId) });
}

function fail(requestId: string, err: ApiError) {
  return new Response(JSON.stringify({ error: { code: err.code, message: err.message, requestId } }), {
    status: STATUS[err.code],
    headers: { ...baseHeaders(requestId), ...err.headers },
  });
}

async function readJson<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > LIMITS.maxBodyBytes) throw new ApiError("payload_too_large", "Request body is too large.");
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > LIMITS.maxBodyBytes) throw new ApiError("payload_too_large", "Request body is too large.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new ApiError("invalid_request", "Body must be valid JSON.");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ApiError("invalid_request", describeIssues(parsed.error));
  return parsed.data;
}

/** Verifies the bearer token with Supabase Auth; returns the user id. */
async function authenticate(req: Request): Promise<string> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new ApiError("unauthorized", "Sign in to use this feature.");
  const client = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new ApiError("unauthorized", "Your session has expired. Sign in again.");
  return data.user.id;
}

async function rateLimit(userId: string, bucket: string, limit: number, windowSeconds: number, requestId: string) {
  const { data, error } = await admin.rpc("api_rate_limit_hit", {
    p_user_id: userId,
    p_bucket: bucket,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) throw error;
  if (data === false) {
    if (bucket.startsWith("ai_")) await audit(userId, "ai.quota_blocked", { bucket }, requestId);
    const message = bucket.startsWith("ai_")
      ? "You've used today's AI allowance. It resets tomorrow — Flow will organise things on your phone meanwhile."
      : "Too many requests. Slow down a little and try again.";
    throw new ApiError("rate_limited", message, { "retry-after": String(windowSeconds >= 86400 ? 3600 : windowSeconds) });
  }
}

async function audit(userId: string | null, action: string, metadata: Record<string, unknown>, requestId: string) {
  const { error } = await admin.rpc("log_audit_event", {
    p_user_id: userId,
    p_action: action,
    p_metadata: metadata,
    p_request_id: requestId,
  });
  if (error) console.error(JSON.stringify({ requestId, msg: "audit write failed", code: error.code }));
}

async function route(req: Request, requestId: string): Promise<Response> {
  const url = new URL(req.url);
  const { version, route } = parseRoute(url.pathname);
  if (version !== API_VERSION) throw new ApiError("not_found", `Unknown API version. Use /api/${API_VERSION}/…`);

  const appVersion = req.headers.get("x-flow-app-version");
  if (appVersion && compareVersions(appVersion, MIN_APP_VERSION) < 0) {
    throw new ApiError("upgrade_required", `Please update Flow to version ${MIN_APP_VERSION} or newer.`);
  }

  if (route === "health") {
    if (req.method !== "GET") throw new ApiError("method_not_allowed", "Use GET.");
    return ok(requestId, { status: "ok", version: API_VERSION, minAppVersion: MIN_APP_VERSION, ai: !!Deno.env.get("ANTHROPIC_API_KEY") });
  }

  const known = ["ai/brain-dump", "ai/briefing", "audit/events"];
  if (!known.includes(route)) throw new ApiError("not_found", "No such endpoint.");
  if (req.method !== "POST") throw new ApiError("method_not_allowed", "Use POST.");

  const userId = await authenticate(req);
  await rateLimit(userId, "all", LIMITS.perMinute, 60, requestId);

  if (route === "ai/brain-dump") {
    const body = await readJson(req, BrainDumpRequest);
    await rateLimit(userId, "ai_brain_dump", LIMITS.brainDumpsPerDay, 86400, requestId);
    return ok(requestId, await brainDump(body.text, body.today));
  }

  if (route === "ai/briefing") {
    const body = await readJson(req, BriefingRequest);
    await rateLimit(userId, "ai_briefing", LIMITS.briefingsPerDay, 86400, requestId);
    return ok(requestId, await briefing(body));
  }

  // audit/events
  const body = await readJson(req, AuditEventRequest);
  await audit(userId, body.action, body.metadata, requestId);
  return ok(requestId, { recorded: true }, 201);
}

Deno.serve(async (req) => {
  const requestId = crypto.randomUUID();
  const started = Date.now();
  let status = 500;
  try {
    const res = await route(req, requestId);
    status = res.status;
    return res;
  } catch (err) {
    const apiErr =
      err instanceof ApiError
        ? err
        : err instanceof AiError
        ? new ApiError(err.code, err.message)
        : new ApiError("internal", "Something went wrong on our side. Please try again.");
    status = STATUS[apiErr.code];
    if (apiErr.code === "internal") {
      // Full detail stays server-side, tied to the request id
      console.error(JSON.stringify({ requestId, msg: "unhandled", error: err instanceof Error ? err.message : String(err) }));
    }
    return fail(requestId, apiErr);
  } finally {
    console.log(JSON.stringify({ requestId, method: req.method, path: new URL(req.url).pathname, status, ms: Date.now() - started }));
  }
});
