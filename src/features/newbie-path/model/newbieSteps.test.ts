import { describe, expect, it } from "vitest";

import { NEWBIE_STEPS, newbieDaysLeft, newbiePathActive } from "./newbieSteps";

describe("newbie path window", () => {
  const created = "2026-12-01T10:00:00Z";
  it("14 days from the character's creation", () => {
    expect(newbieDaysLeft(created, Date.parse("2026-12-01T12:00:00Z"))).toBe(14);
    expect(newbieDaysLeft(created, Date.parse("2026-12-14T09:00:00Z"))).toBe(2);
    expect(newbieDaysLeft(created, Date.parse("2026-12-15T10:00:00Z"))).toBe(0);
    expect(newbieDaysLeft("nope", Date.now())).toBe(0);
  });
  it("active until all five are taken or the window ends", () => {
    const now = Date.parse("2026-12-03T00:00:00Z");
    expect(NEWBIE_STEPS).toHaveLength(5);
    expect(newbiePathActive(created, now, 4)).toBe(true);
    expect(newbiePathActive(created, now, 5)).toBe(false);
    expect(newbiePathActive(created, Date.parse("2026-12-20T00:00:00Z"), 0)).toBe(false);
  });
});
