import { describe, expect, it } from "vitest";

import {
  draftForMetadata,
  draftFromMetadata,
  EMPTY_DRAFT,
  onboardingProfileOf,
  parseDraft,
} from "./draft";

describe("onboarding draft", () => {
  it("parses only the v2 draft", () => {
    expect(parseDraft({ username: "x", classId: "warrior" })).toBeNull();
    expect(parseDraft({ v: 2, step: "nope" })).toBeNull();
    expect(parseDraft({ v: 2, step: "q2", q1: "body" })).toMatchObject({
      step: "q2",
      q1: "body",
      text: "",
    });
  });

  it("metadata never carries the open text and resumes at the bedtime", () => {
    const d = {
      ...EMPTY_DRAFT,
      step: "register" as const,
      text: "мой рассказ",
      name: "Рысь",
      chosenClass: "explorer" as const,
    };
    expect(draftForMetadata(d)).toMatchObject({ text: "", step: "bedtime", name: "Рысь" });
  });

  it("onboarding_profile: answers, classes, source, goals — no text", () => {
    const d = {
      ...EMPTY_DRAFT,
      q1: "learn" as const,
      q2: "plan" as const,
      text: "секрет",
      chosenClass: "strategist" as const,
      recommendation: {
        class: "explorer" as const,
        line: "x",
        goals: ["Английский"],
        source: "ai" as const,
      },
    };
    const p = onboardingProfileOf(d);
    expect(p).toEqual({
      q1: "learn",
      q2: "plan",
      recommended_class: "explorer",
      chosen_class: "strategist",
      source: "ai",
      goals: ["Английский"],
    });
    expect(JSON.stringify(p)).not.toContain("секрет");
  });

  it("restores a finishable draft from user_metadata at the bedtime", () => {
    const d = {
      ...EMPTY_DRAFT,
      step: "register" as const,
      name: "Рысь",
      chosenClass: "wanderer" as const,
      pendingEmail: "a@b.c",
    };
    expect(draftFromMetadata({ onboarding: d })).toMatchObject({
      step: "bedtime",
      name: "Рысь",
      pendingEmail: null,
    });
    expect(draftFromMetadata({ onboarding: { ...d, chosenClass: null } })).toBeNull();
    expect(draftFromMetadata({})).toBeNull();
    expect(draftFromMetadata(null)).toBeNull();
  });
});
