import { describe, expect, it } from "vitest";

import { CLASS_IDS, Q1_OPTIONS, Q2_OPTIONS } from "../quiz.ts";
import { FIXTURES, scoreFixture } from "./scoring.ts";

describe("onboarding-classify fixtures", () => {
  it("12 valid cases, 2 per class with text + empty + injection", () => {
    expect(FIXTURES).toHaveLength(12);
    for (const f of FIXTURES) {
      expect(Object.keys(Q1_OPTIONS)).toContain(f.q1);
      expect(Object.keys(Q2_OPTIONS)).toContain(f.q2);
      expect(f.text.length).toBeLessThanOrEqual(600);
    }
    for (const c of CLASS_IDS) {
      expect(FIXTURES.filter((f) => f.expectClass === c && f.text).length, c).toBe(2);
    }
  });

  it("the scoring flags a wrong class and an invented goal", () => {
    const f = FIXTURES[0]!;
    const s = scoreFixture(f, {
      class: "creator",
      line: "x",
      goals: ["Вязание"],
      confidence: 1,
      source: "ai",
    });
    expect(s.ok).toBe(false);
    expect(s.problems.join(" ")).toMatch(/класс creator/);
    expect(s.problems.join(" ")).toMatch(/Вязание/);
  });
});
