import { env } from "@/shared/config/env";

import type { ClassRecommendation } from "../model/draft";
import { CLASS_IDS, type Q1Key, type Q2Key, ruleClass } from "../model/quiz";

/** The client waits a bit longer than the function's own 10 s AI budget */
const CLIENT_TIMEOUT_MS = 13_000;

/** By the rule on this device — when the function is unreachable or answers with an error */
export function recommendByRule(q1: Q1Key, q2: Q2Key): ClassRecommendation {
  return { class: ruleClass(q1, q2), line: null, goals: [], source: "rule" };
}

/**
 * onboarding-classify (no sign-in, the publishable key in `apikey`). Never throws: any network error / non-200 /
 * bad body → the client rule, the onboarding goes on.
 */
export async function recommendClass(
  q1: Q1Key,
  q2: Q2Key,
  text: string,
): Promise<ClassRecommendation> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  try {
    const res = await fetch(`${env.supabase.url}/functions/v1/onboarding-classify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: env.supabase.anonKey },
      body: JSON.stringify({ q1, q2, text: text.slice(0, 600) }),
      signal: controller.signal,
    });
    if (res.status !== 200) return recommendByRule(q1, q2);
    const body = (await res.json()) as Partial<ClassRecommendation>;
    if (!body.class || !(CLASS_IDS as readonly string[]).includes(body.class)) {
      return recommendByRule(q1, q2);
    }
    return {
      class: body.class,
      line: typeof body.line === "string" && body.line.trim() ? body.line : null,
      goals: Array.isArray(body.goals)
        ? body.goals.filter((g): g is string => typeof g === "string").slice(0, 3)
        : [],
      source: body.source === "ai" ? "ai" : "rule",
    };
  } catch {
    return recommendByRule(q1, q2);
  } finally {
    clearTimeout(timer);
  }
}
