import { describe, expect, it } from "vitest";

import {
  accentTextColor,
  CLASS_META,
  CLASS_ORDER,
  contrastRatio,
  isNativeSkill,
} from "./classMeta";
import { CLASS_VOICE } from "./classVoice";

describe("classMeta", () => {
  it("accents and highest forms", () => {
    expect(CLASS_META.explorer.accent).toBe("#f5a524");
    expect(CLASS_META.strategist.accent).toBe("#2f6fd6");
    expect(CLASS_META.explorer.highestForm).toBe("Кицунэ");
    expect(CLASS_META.wanderer.highestForm).toBe("Кернунн");
  });

  it("the primary button text reaches WCAG AA on every accent", () => {
    for (const id of CLASS_ORDER) {
      const accent = CLASS_META[id].accent;
      expect(contrastRatio(accent, accentTextColor(accent)), id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("isNativeSkill", () => {
    expect(isNativeSkill("explorer", ["intelligence", null])).toBe(true);
    expect(isNativeSkill("explorer", [null, "social"])).toBe(true);
    expect(isNativeSkill("explorer", ["strength", "focus"])).toBe(false);
    expect(isNativeSkill(null, ["strength"])).toBe(false);
  });

  it("class voice: 3 lines per event, ≤ 70 characters", () => {
    for (const id of CLASS_ORDER) {
      for (const lines of Object.values(CLASS_VOICE[id])) {
        expect(lines).toHaveLength(3);
        for (const l of lines) expect(l.length, l).toBeLessThanOrEqual(70);
      }
    }
  });
});
