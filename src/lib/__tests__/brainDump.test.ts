import { describe, expect, it } from "@jest/globals";
import { organiseLocally, splitDump } from "../brainDump";

const NOW = new Date(2026, 11, 1, 8, 0, 0);

describe("brain dump", () => {
  it("splits on lines, bullets and commas", () => {
    expect(splitDump("fix stripe webhook before 2pm, review Alex PR\n- buy groceries\n2) prep Friday deck")).toEqual([
      "fix stripe webhook before 2pm",
      "review Alex PR",
      "buy groceries",
      "prep Friday deck",
    ]);
  });

  it("parses each item and guesses priority", () => {
    const items = organiseLocally("fix stripe webhook before 2pm, review Alex PR, buy groceries maybe", NOW);
    expect(items[0]).toMatchObject({ title: "fix stripe webhook", time: "14:00", quadrant: "Q1" });
    expect(items[1]).toMatchObject({ title: "review Alex PR", quadrant: "Q2" });
    expect(items[2].quadrant).toBe("Q4");
  });
});
