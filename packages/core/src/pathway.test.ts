import { describe, expect, it } from "vitest";
import {
  evaluateStage,
  type PathwayStageDef,
  type PersonEngagement,
} from "./pathway";

const stages: PathwayStageDef[] = [
  { id: "1", name: "Seeker", sort_order: 1, criteria: {} },
  {
    id: "2",
    name: "New Believer",
    sort_order: 2,
    criteria: { milestones: ["salvation"] },
  },
  {
    id: "3",
    name: "Baptized",
    sort_order: 3,
    criteria: { milestones: ["salvation", "baptism"] },
  },
  {
    id: "4",
    name: "In a Group",
    sort_order: 4,
    criteria: { milestones: ["salvation", "baptism"], in_group: true },
  },
  {
    id: "5",
    name: "Multiplying",
    sort_order: 5,
    criteria: {
      milestones: ["salvation", "baptism"],
      in_group: true,
      making_disciples: true,
    },
  },
];

function engagement(overrides: Partial<PersonEngagement>): PersonEngagement {
  return {
    milestones: new Set(),
    inGroup: false,
    serving: false,
    makingDisciples: false,
    ...overrides,
  };
}

describe("evaluateStage", () => {
  it("defaults to the first stage with no engagement", () => {
    expect(evaluateStage(stages, engagement({}))?.name).toBe("Seeker");
  });

  it("advances by milestones", () => {
    expect(
      evaluateStage(stages, engagement({ milestones: new Set(["salvation"]) }))
        ?.name,
    ).toBe("New Believer");
    expect(
      evaluateStage(
        stages,
        engagement({ milestones: new Set(["salvation", "baptism"]) }),
      )?.name,
    ).toBe("Baptized");
  });

  it("requires engagement flags, not just milestones", () => {
    const e = engagement({
      milestones: new Set(["salvation", "baptism"]),
      inGroup: true,
    });
    expect(evaluateStage(stages, e)?.name).toBe("In a Group");
  });

  it("picks the highest stage whose criteria all hold", () => {
    const e = engagement({
      milestones: new Set(["salvation", "baptism"]),
      inGroup: true,
      makingDisciples: true,
    });
    expect(evaluateStage(stages, e)?.name).toBe("Multiplying");
  });

  it("does not skip past unmet intermediate criteria", () => {
    // baptized + making disciples but NOT in a group → stays Baptized
    const e = engagement({
      milestones: new Set(["salvation", "baptism"]),
      makingDisciples: true,
    });
    expect(evaluateStage(stages, e)?.name).toBe("Baptized");
  });

  it("handles empty stage lists", () => {
    expect(evaluateStage([], engagement({}))).toBeNull();
  });
});
