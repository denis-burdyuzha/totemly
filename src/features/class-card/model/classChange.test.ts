import { describe, expect, it } from "vitest";

import { classChangeDaysLeft, classChangeErrorMessage } from "./classChange";

const created = "2026-12-01T10:00:00Z";
const at = (iso: string) => new Date(iso).getTime();

describe("classChangeDaysLeft", () => {
  it("7 on the first day, rounds up, 0 after 7 days", () => {
    expect(classChangeDaysLeft(created, null, at("2026-12-01T10:00:01Z"))).toBe(7);
    expect(classChangeDaysLeft(created, null, at("2026-12-07T11:00:00Z"))).toBe(1);
    expect(classChangeDaysLeft(created, null, at("2026-12-08T10:00:01Z"))).toBe(0);
  });
  it("already changed → 0", () => {
    expect(classChangeDaysLeft(created, "2026-12-02T00:00:00Z", at("2026-12-03T00:00:00Z"))).toBe(
      0,
    );
  });
  it("error messages", () => {
    expect(classChangeErrorMessage(new Error("CLASS_ALREADY_CHANGED"))).toMatch(/один раз/);
    expect(classChangeErrorMessage(new Error("CLASS_CHANGE_EXPIRED"))).toMatch(/7 дней/);
  });
});
