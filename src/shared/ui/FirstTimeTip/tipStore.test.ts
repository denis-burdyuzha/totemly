import { beforeEach, describe, expect, it } from "vitest";

import { activeTip, markTipSeen, requestTip, resetTipsForTest, tipSeen } from "./tipStore";

const mem = new Map<string, string>();
Object.defineProperty(globalThis, "window", {
  value: {
    localStorage: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    },
  },
  configurable: true,
});

describe("first-time tips", () => {
  beforeEach(() => {
    mem.clear();
    resetTipsForTest();
  });

  it("one at a time, in request order; closed forever", () => {
    requestTip("a");
    const releaseB = requestTip("b");
    expect(activeTip()).toBe("a");
    markTipSeen("a");
    expect(activeTip()).toBe("b");
    expect(tipSeen("a")).toBe(true);
    releaseB();
    expect(activeTip()).toBeNull();
    requestTip("a");
    expect(activeTip()).toBeNull();
  });
});
