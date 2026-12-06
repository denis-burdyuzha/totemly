/** The client copy of the onboarding quiz and ruleClass == the Edge Function's (onboarding-classify/quiz.ts). */
import { describe, expect, it } from "vitest";

import * as server from "../../../../supabase/functions/onboarding-classify/quiz";
import * as client from "./quiz";

describe("onboarding quiz: client == server", () => {
  it("options and texts", () => {
    expect(client.Q1_OPTIONS).toEqual(server.Q1_OPTIONS);
    expect(client.Q2_OPTIONS).toEqual(server.Q2_OPTIONS);
    expect(client.Q1_TEXT).toBe(server.Q1_TEXT);
    expect(client.Q2_TEXT).toBe(server.Q2_TEXT);
    expect(client.CLASS_IDS).toEqual(server.CLASS_IDS);
  });

  it("ruleClass on every pair of answers", () => {
    for (const q1 of Object.keys(server.Q1_OPTIONS) as server.Q1Key[]) {
      for (const q2 of Object.keys(server.Q2_OPTIONS) as server.Q2Key[]) {
        expect(client.ruleClass(q1, q2), `${q1}/${q2}`).toBe(server.ruleClass(q1, q2));
      }
    }
  });
});
