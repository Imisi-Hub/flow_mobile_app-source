import { describe, expect, it } from "@jest/globals";
import { nextCursor, shouldApplyRemote, toLocal, toRemote } from "../mapping";

describe("toRemote", () => {
  it("drops local-only columns and converts booleans", () => {
    expect(
      toRemote("focus_sessions", {
        id: "s1",
        interrupted: 1,
        dirty: 1,
        server_updated_at: "x",
        duration_seconds: 900,
      })
    ).toEqual({ id: "s1", interrupted: true, duration_seconds: 900 });
  });

  it("parses JSON text columns", () => {
    expect(toRemote("achievements", { id: "a", metadata: '{"streak":7}' }).metadata).toEqual({ streak: 7 });
  });
});

describe("toLocal", () => {
  it("marks rows clean and converts booleans back to 0/1", () => {
    expect(toLocal("domains", { id: "d", is_default: true })).toEqual({ id: "d", is_default: 1, dirty: 0 });
  });

  it("trims Postgres time to HH:MM", () => {
    expect(toLocal("tasks", { id: "t", planned_time: "09:30:00" }).planned_time).toBe("09:30");
  });

  it("stringifies jsonb", () => {
    expect(toLocal("achievements", { id: "a", metadata: { a: 1 } }).metadata).toBe('{"a":1}');
  });
});

describe("shouldApplyRemote", () => {
  const remote = { updated_at: "2026-11-25T10:00:00Z" };

  it("applies when there is no local row", () => {
    expect(shouldApplyRemote(null, remote)).toBe(true);
  });

  it("applies over a clean local row", () => {
    expect(shouldApplyRemote({ dirty: 0, updated_at: "2026-11-26T00:00:00Z" }, remote)).toBe(true);
  });

  it("keeps a newer unpushed local edit", () => {
    expect(shouldApplyRemote({ dirty: 1, updated_at: "2026-11-25T11:00:00Z" }, remote)).toBe(false);
  });

  it("applies a newer remote over an older unpushed local edit", () => {
    expect(shouldApplyRemote({ dirty: 1, updated_at: "2026-11-25T09:00:00Z" }, remote)).toBe(true);
  });
});

describe("nextCursor", () => {
  it("advances to the newest server timestamp", () => {
    expect(
      nextCursor("2026-11-25T00:00:00Z", [
        { server_updated_at: "2026-11-25T05:00:00Z" },
        { server_updated_at: "2026-11-25T03:00:00Z" },
      ])
    ).toBe("2026-11-25T05:00:00Z");
  });

  it("keeps the current cursor for an empty page", () => {
    expect(nextCursor("c", [])).toBe("c");
  });
});
