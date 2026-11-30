/**
 * api.ts -- client for the Flow API v1 (supabase/functions/api).
 * Request/response shapes come from the shared contract, so the app and the
 * server validate against the same rules. Every call sends the signed-in
 * user's access token (the server derives the user from it) and the app
 * version (the server can require an update).
 */
import Constants from "expo-constants";
import type { z } from "zod";
import {
  API_VERSION,
  BrainDumpResponse,
  BriefingResponse,
  type BriefingRequest,
  type ErrorCode,
} from "@/supabase/functions/api/contract";
import { isSupabaseConfigured, supabase } from "./supabase";

const BASE = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/api/${API_VERSION}`;
const APP_VERSION = Constants.expoConfig?.version ?? "0.1.0";

export class ApiRequestError extends Error {
  constructor(public code: ErrorCode | "offline" | "signed_out", message: string, public requestId?: string) {
    super(message);
  }
}

async function call<T>(route: string, body: unknown, schema?: z.ZodType<T>): Promise<T> {
  if (!isSupabaseConfigured) throw new ApiRequestError("offline", "Flow isn't connected to its server.");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiRequestError("signed_out", "Sign in to use this feature.");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  let res: Response;
  try {
    res = await fetch(`${BASE}/${route}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
        "x-flow-app-version": APP_VERSION,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiRequestError("offline", "No connection right now.");
  } finally {
    clearTimeout(timer);
  }

  const json = (await res.json().catch(() => null)) as { data?: unknown; error?: { code: ErrorCode; message: string; requestId: string } } | null;
  if (!res.ok || !json || json.error) {
    const e = json?.error;
    throw new ApiRequestError(e?.code ?? "internal", e?.message ?? "Something went wrong.", e?.requestId);
  }
  if (!schema) return json.data as T;
  const parsed = schema.safeParse(json.data);
  if (!parsed.success) throw new ApiRequestError("internal", "The server sent an unexpected answer.");
  return parsed.data;
}

export const api = {
  brainDump: (text: string, today: string) => call("ai/brain-dump", { text, today }, BrainDumpResponse),
  briefing: (input: z.infer<typeof BriefingRequest>) => call("ai/briefing", input, BriefingResponse),
  /** Fire-and-forget audit of an on-device export. */
  recordExport: (format: "json" | "csv" | "markdown") =>
    call("audit/events", { action: "data.exported", metadata: { format } }).catch(() => undefined),
};
