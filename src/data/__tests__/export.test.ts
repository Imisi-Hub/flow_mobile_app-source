import { describe, expect, it, jest } from "@jest/globals";

// The export module touches native storage at import time; only the pure builders are tested
jest.mock("@/src/lib/sqlite", () => ({ db: {}, SYNCED_TABLES: [] }));
jest.mock("expo-file-system", () => ({ File: class {}, Paths: {} }));
jest.mock("expo-sharing", () => ({}));
jest.mock("@/src/lib/api", () => ({ api: {} }));
jest.mock("../repo", () => ({ getOwner: () => "local" }));

// eslint-disable-next-line import/first
import { buildCsv, buildMarkdown, csvField } from "../export";
// eslint-disable-next-line import/first
import type { ProjectRecord, TaskRecord } from "../types";

const task = (p: Partial<TaskRecord>): TaskRecord =>
  ({
    id: "t", user_id: "u", domain_id: "d1", project_id: null, title: "Task", notes: null, quadrant: "Q1", status: "active",
    sort_order: 0, due_date: null, planned_for: "2026-12-01", planned_time: "09:00", completed_at: null,
    encrypted_content: null, encryption_iv: null, estimate_minutes: 30, url: null, recurrence: null, checklist: null,
    milestone: 0, created_at: "", updated_at: "", server_updated_at: null, deleted_at: null, dirty: 0, ...p,
  }) as TaskRecord;

describe("export", () => {
  it("quotes CSV fields and defuses spreadsheet formulas", () => {
    expect(csvField('Say "hi", then go')).toBe('"Say ""hi"", then go"');
    expect(csvField("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvField(null)).toBe("");
  });

  it("builds a task CSV with readable columns", () => {
    const csv = buildCsv([task({ project_id: "p1" })], [{ id: "p1", name: "Launch" } as ProjectRecord], [{ id: "d1", name: "Work" }]);
    const [header, row] = csv.split("\r\n");
    expect(header.startsWith("title,status,priority,domain,project")).toBe(true);
    expect(row).toBe("Task,active,Do Now,Work,Launch,2026-12-01,09:00,30,,,,");
  });

  it("builds Markdown checklists grouped by project", () => {
    const md = buildMarkdown(
      [task({ project_id: "p1", status: "completed", url: "https://x.dev" }), task({ title: "Loose" })],
      [{ id: "p1", name: "Launch", due_date: "2026-12-20" } as ProjectRecord],
      new Date(2026, 11, 1)
    );
    expect(md).toContain("## Launch (due 2026-12-20)");
    expect(md).toContain("- [x] [Task](https://x.dev) · 📅 2026-12-01 09:00 · Do Now · 30m");
    expect(md).toContain("## Tasks\n\n- [ ] Loose");
  });
});
