import { describe, expect, it } from "@jest/globals";
import {
  AuditEventRequest,
  BrainDumpRequest,
  BrainDumpResponse,
  BriefingRequest,
  compareVersions,
  describeIssues,
  parseRoute,
  STATUS,
} from "@/supabase/functions/api/contract";

describe("API v1 contract", () => {
  it("routes only versioned paths", () => {
    expect(parseRoute("/functions/v1/api/v1/ai/brain-dump")).toEqual({ version: "v1", route: "ai/brain-dump" });
    expect(parseRoute("/api/v1/health/")).toEqual({ version: "v1", route: "health" });
    expect(parseRoute("/api/v2/health")).toEqual({ version: "v2", route: "health" });
    expect(parseRoute("/api/health").version).toBeNull();
  });

  it("compares app versions numerically", () => {
    expect(compareVersions("0.10.0", "0.9.3")).toBe(1);
    expect(compareVersions("0.1.0", "0.1")).toBe(0);
    expect(compareVersions("0.1.0", "1.0.0")).toBe(-1);
  });

  it("rejects unknown fields and oversized input", () => {
    expect(BrainDumpRequest.safeParse({ text: "a", today: "2026-12-01", userId: "x" }).success).toBe(false);
    expect(BrainDumpRequest.safeParse({ text: "x".repeat(4001), today: "2026-12-01" }).success).toBe(false);
    const r = BrainDumpRequest.safeParse({ text: "  ", today: "2026-12-01" });
    expect(r.success).toBe(false);
    if (!r.success) expect(describeIssues(r.error)).toMatch(/^text:/);
  });

  it("validates model output strictly", () => {
    const good = {
      tasks: [
        { title: "Fix webhook", quadrant: "Q1", domain: "work", estimateMinutes: 45, plannedFor: "2026-12-01", time: "14:00", subtasks: [] },
      ],
    };
    expect(BrainDumpResponse.safeParse(good).success).toBe(true);
    const bad = { tasks: [{ ...good.tasks[0], quadrant: "Q9" }] };
    expect(BrainDumpResponse.safeParse(bad).success).toBe(false);
  });

  it("keeps meeting titles out of briefings", () => {
    const base = { today: "2026-12-01", energy: 4, energyPeak: "morning", freeMinutes: 300, meetingMinutes: 60, tasks: [] };
    expect(BriefingRequest.safeParse(base).success).toBe(true);
    expect(BriefingRequest.safeParse({ ...base, meetings: [{ title: "1:1 with Sam" }] }).success).toBe(false);
  });

  it("allow-lists client audit events", () => {
    expect(AuditEventRequest.safeParse({ action: "data.exported", metadata: { format: "csv" } }).success).toBe(true);
    expect(AuditEventRequest.safeParse({ action: "account.deleted", metadata: { format: "csv" } }).success).toBe(false);
  });

  it("maps every error code to an HTTP status", () => {
    expect(STATUS.rate_limited).toBe(429);
    expect(STATUS.upgrade_required).toBe(426);
  });
});
