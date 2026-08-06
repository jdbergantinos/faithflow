import { describe, expect, it } from "vitest";
import { displayName, normalizePhonePH } from "./people";

describe("normalizePhonePH", () => {
  it("normalizes 09xx mobile formats", () => {
    expect(normalizePhonePH("09171234567")).toBe("+639171234567");
    expect(normalizePhonePH("0917 123 4567")).toBe("+639171234567");
    expect(normalizePhonePH("0917-123-4567")).toBe("+639171234567");
  });

  it("normalizes 63 / +63 prefixed formats", () => {
    expect(normalizePhonePH("+639171234567")).toBe("+639171234567");
    expect(normalizePhonePH("639171234567")).toBe("+639171234567");
    expect(normalizePhonePH("+63 917 123 4567")).toBe("+639171234567");
  });

  it("accepts bare 10-digit mobile", () => {
    expect(normalizePhonePH("9171234567")).toBe("+639171234567");
  });

  it("rejects garbage and non-PH numbers", () => {
    expect(normalizePhonePH("")).toBeNull();
    expect(normalizePhonePH("hello")).toBeNull();
    expect(normalizePhonePH("+14155551234")).toBeNull();
    expect(normalizePhonePH("12345")).toBeNull();
  });
});

describe("displayName", () => {
  it("includes nickname when present", () => {
    expect(
      displayName({ first_name: "Juan", last_name: "Dela Cruz", nickname: "JD" }),
    ).toBe('Juan "JD" Dela Cruz');
    expect(displayName({ first_name: "Maria", last_name: "Santos" })).toBe(
      "Maria Santos",
    );
  });
});
