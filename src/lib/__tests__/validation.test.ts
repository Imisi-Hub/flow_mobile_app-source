import { describe, expect, it } from "@jest/globals";
import { cleanText, validate } from "../validation";

describe("validation", () => {
  it("cleans titles and rejects empty ones", () => {
    expect(validate.taskTitle("  Ship   the\u0007 build ")).toEqual({ ok: true, value: "Ship the build" });
    expect(validate.taskTitle("   ").ok).toBe(false);
    expect(validate.taskTitle("x".repeat(301)).ok).toBe(false);
  });

  it("keeps line breaks in notes and maps empty to null", () => {
    expect(validate.notes(" a \nb ")).toEqual({ ok: true, value: "a\nb" });
    expect(validate.notes("   ")).toEqual({ ok: true, value: null });
  });

  it("normalises links and refuses non-web schemes", () => {
    expect(validate.url("github.com/flow/pull/1")).toEqual({ ok: true, value: "https://github.com/flow/pull/1" });
    expect(validate.url("")).toEqual({ ok: true, value: null });
    expect(validate.url("javascript:alert(1)").ok).toBe(false);
    expect(validate.url("ftp://files.example.com").ok).toBe(false);
    expect(validate.url("localhost").ok).toBe(false);
  });

  it("checks email and new-password rules", () => {
    expect(validate.email(" Ada@Example.COM ")).toEqual({ ok: true, value: "ada@example.com" });
    expect(validate.email("ada@").ok).toBe(false);
    expect(validate.newPassword("short1").ok).toBe(false);
    expect(validate.newPassword("longenough").ok).toBe(false);
    expect(validate.newPassword("longenough1").ok).toBe(true);
  });

  it("normalises 24h times and real dates", () => {
    expect(validate.time("9:05")).toEqual({ ok: true, value: "09:05" });
    expect(validate.time("24:00").ok).toBe(false);
    expect(validate.day("2026-02-29").ok).toBe(false);
    expect(validate.day("2028-02-29").ok).toBe(true);
  });

  it("bounds numbers", () => {
    expect(validate.focusMinutes(0).ok).toBe(false);
    expect(validate.focusMinutes(50).ok).toBe(true);
    expect(validate.focusMinutes(12.5).ok).toBe(false);
    expect(validate.estimateMinutes(720).ok).toBe(true);
    expect(validate.waterGoal(21).ok).toBe(false);
  });

  it("collapses whitespace in single-line text", () => {
    expect(cleanText("a \t b")).toBe("a b");
  });
});
