/**
 * The two onboarding questions and the rule without AI (docs/ai-context/onboarding.md). A copy of the server
 * supabase/functions/onboarding-classify/quiz.ts — quiz.server.test.ts compares both (the client falls back to it
 * when the function is unreachable).
 */

export const CLASS_IDS = ["warrior", "creator", "explorer", "strategist", "wanderer"] as const;
export type ClassId = (typeof CLASS_IDS)[number];

export const Q1_OPTIONS = {
  body: { label: "Тело и движение", classId: "warrior" },
  create: { label: "Создавать что-то своё", classId: "creator" },
  learn: { label: "Узнавать новое", classId: "explorer" },
  mind: { label: "Продумывать и побеждать умом", classId: "strategist" },
  freedom: { label: "Свобода и свой путь", classId: "wanderer" },
} as const satisfies Record<string, { label: string; classId: ClassId }>;

export const Q2_OPTIONS = {
  push: { label: "Напором и силой воли", classId: "warrior" },
  craft: { label: "Упорной работой руками", classId: "creator" },
  try: { label: "Пробую разное, пока не найду своё", classId: "explorer" },
  plan: { label: "Планирую наперёд", classId: "strategist" },
  pace: { label: "Иду своим темпом", classId: "wanderer" },
} as const satisfies Record<string, { label: string; classId: ClassId }>;

export type Q1Key = keyof typeof Q1_OPTIONS;
export type Q2Key = keyof typeof Q2_OPTIONS;

export const Q1_TEXT = "Что тебя заряжает больше всего?";
export const Q2_TEXT = "Как ты добиваешься целей?";

/** The class without AI: q1 gives 2 points, q2 — 1; a tie goes to the q1 class */
export function ruleClass(q1: Q1Key, q2: Q2Key): ClassId {
  const scores = new Map<ClassId, number>();
  const a = Q1_OPTIONS[q1].classId;
  const b = Q2_OPTIONS[q2].classId;
  scores.set(a, (scores.get(a) ?? 0) + 2);
  scores.set(b, (scores.get(b) ?? 0) + 1);
  let best: ClassId = a;
  for (const [id, score] of scores) if (score > (scores.get(best) ?? 0)) best = id;
  return best;
}
