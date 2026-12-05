import { describe, expect, it } from "vitest";

import { appendSuggestion, suggestionLine } from "./planSuggestions";

describe("plan suggestions", () => {
  it("the chip line and appending it to the text", () => {
    expect(suggestionLine("Английский")).toBe("Английский 30 мин");
    expect(appendSuggestion("", "Английский")).toBe("Английский 30 мин");
    expect(appendSuggestion("в 7 пробежка,", "Английский")).toBe("в 7 пробежка, английский 30 мин");
  });
});
