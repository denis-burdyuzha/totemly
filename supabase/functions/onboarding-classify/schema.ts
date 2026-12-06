/**
 * onboarding-classify: the request, the limits and the model answer (strict JSON Schema for the tool + Zod).
 */
import { z } from "zod";

import { CLASS_IDS, Q1_OPTIONS, Q2_OPTIONS } from "./quiz.ts";

export const LIMITS = {
  textMax: 600,
  /** the whole AI answer — after that the rule answers (a cold first call took ~8.4 s on 06.12: 8 s was too tight) */
  timeoutMs: 10_000,
  perIpPerDay: 10,
  perProjectPerDay: 500,
  lineMax: 120,
  goalsMax: 3,
  goalMaxChars: 30,
} as const;

export const ClassifyRequestSchema = z.object({
  q1: z.enum(Object.keys(Q1_OPTIONS) as [keyof typeof Q1_OPTIONS, ...(keyof typeof Q1_OPTIONS)[]]),
  q2: z.enum(Object.keys(Q2_OPTIONS) as [keyof typeof Q2_OPTIONS, ...(keyof typeof Q2_OPTIONS)[]]),
  text: z.string().max(LIMITS.textMax).optional().default(""),
});
export type ClassifyRequest = z.infer<typeof ClassifyRequestSchema>;

/** The raw tool input: a long line / extra goals don't reject the answer — fitLine / sanitizeGoals fix them */
export const ClassifyOutputSchema = z.object({
  class: z.enum(CLASS_IDS),
  line: z.string().trim().min(1).max(400),
  goals: z.array(z.string()).max(10),
  confidence: z.number().min(0).max(1),
});
export type ClassifyOutput = z.infer<typeof ClassifyOutputSchema>;

export const CLASSIFY_TOOL_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: ["class", "line", "goals", "confidence"],
  properties: {
    class: { type: "string", enum: [...CLASS_IDS] },
    line: { type: "string", description: "Одна фраза на «ты», до 120 символов" },
    goals: {
      type: "array",
      items: { type: "string", description: "1–3 слова" },
      description: "0–3 цели, которые человек сам назвал",
    },
    confidence: { type: "number", description: "0..1" },
  },
};

/** The answer to the client */
export interface ClassifyResult {
  class: (typeof CLASS_IDS)[number];
  /** the personal line (AI) or null (rule — the client shows the class myth) */
  line: string | null;
  goals: string[];
  confidence: number;
  source: "ai" | "rule";
}

/**
 * The line within 120 characters: as is, or cut at the last sentence / dash / comma boundary that fits (≥ 40
 * characters); null — no clean cut.
 */
export function fitLine(line: string): string | null {
  const v = line.replace(/\s+/g, " ").trim();
  if (v.length <= LIMITS.lineMax) return v;
  const head = v.slice(0, LIMITS.lineMax);
  const cut = Math.max(head.lastIndexOf(". "), head.lastIndexOf(" — "), head.lastIndexOf(", "));
  if (cut < 40) return null;
  return head.slice(0, cut).replace(/[\s,—-]+$/, "") + (head[cut] === "." ? "." : "");
}

/** Goals: trimmed, ≤ 3 words each, ≤ 30 characters, unique, at most 3 */
export function sanitizeGoals(goals: readonly string[]): string[] {
  const out: string[] = [];
  for (const g of goals) {
    const v = g.replace(/\s+/g, " ").trim();
    if (!v || v.split(" ").length > 3 || v.length > LIMITS.goalMaxChars) continue;
    if (out.some((x) => x.toLowerCase() === v.toLowerCase())) continue;
    out.push(v);
    if (out.length === LIMITS.goalsMax) break;
  }
  return out;
}
