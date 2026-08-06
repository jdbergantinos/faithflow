import { describe, expect, it } from "vitest";
import { findSchedulingConflicts } from "./scheduling";

describe("findSchedulingConflicts", () => {
  it("flags a date inside a blockout range (inclusive bounds)", () => {
    const blockouts = [
      { starts_on: "2026-08-01", ends_on: "2026-08-07", reason: "vacation" },
    ];
    expect(findSchedulingConflicts("2026-08-01", [], blockouts)).toHaveLength(1);
    expect(findSchedulingConflicts("2026-08-07", [], blockouts)).toHaveLength(1);
    expect(findSchedulingConflicts("2026-08-04", [], blockouts)).toHaveLength(1);
    expect(findSchedulingConflicts("2026-08-08", [], blockouts)).toHaveLength(0);
    expect(findSchedulingConflicts("2026-07-31", [], blockouts)).toHaveLength(0);
  });

  it("flags same-day double booking", () => {
    const commitments = [{ date: "2026-08-02", label: "Ushers — Greeter" }];
    const conflicts = findSchedulingConflicts("2026-08-02", commitments, []);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].type).toBe("double_booked");
    expect(conflicts[0].message).toContain("Ushers — Greeter");
  });

  it("stacks multiple conflicts", () => {
    const conflicts = findSchedulingConflicts(
      "2026-08-02",
      [{ date: "2026-08-02", label: "Kids — Teacher" }],
      [{ starts_on: "2026-08-02", ends_on: "2026-08-02" }],
    );
    expect(conflicts).toHaveLength(2);
    expect(conflicts.map((c) => c.type).sort()).toEqual([
      "blockout",
      "double_booked",
    ]);
  });

  it("returns empty for a clear date", () => {
    expect(findSchedulingConflicts("2026-08-10", [], [])).toHaveLength(0);
  });
});
