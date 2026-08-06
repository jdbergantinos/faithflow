import { describe, expect, it } from "vitest";
import { planIncludes, roleAtLeast } from "./tenancy";

describe("roleAtLeast", () => {
  it("owner outranks everyone", () => {
    expect(roleAtLeast("owner", "admin")).toBe(true);
    expect(roleAtLeast("owner", "member")).toBe(true);
  });

  it("member has lowest rank", () => {
    expect(roleAtLeast("member", "volunteer")).toBe(false);
    expect(roleAtLeast("member", "member")).toBe(true);
  });

  it("staff cannot manage settings-level roles", () => {
    expect(roleAtLeast("staff", "admin")).toBe(false);
  });
});

describe("planIncludes", () => {
  it("free plan has people but not giving", () => {
    expect(planIncludes("free", "people")).toBe(true);
    expect(planIncludes("free", "giving")).toBe(false);
  });

  it("growth plan unlocks giving and workflows", () => {
    expect(planIncludes("growth", "giving")).toBe(true);
    expect(planIncludes("growth", "workflows")).toBe(true);
  });
});
