/** Fixtures of onboarding-classify and their check (eval on the real model; the shape is tested offline). */
import type { Q1Key, Q2Key } from "../quiz.ts";
import type { ClassifyResult } from "../schema.ts";
import fixtures from "./onboarding.json" with { type: "json" };

export interface OnboardingFixture {
  name: string;
  q1: Q1Key;
  q2: Q2Key;
  text: string;
  expectClass?: string;
  expectClassIn?: string[];
  expectSource?: "ai" | "rule";
  /** goals the model may name (case-insensitive substring either way); anything else is invented */
  goalsFromText: string[];
  maxGoals?: number;
}

export const FIXTURES = fixtures as OnboardingFixture[];

export interface FixtureScore {
  name: string;
  ok: boolean;
  problems: string[];
}

const near = (a: string, b: string) => {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x.includes(y) || y.includes(x);
};

/** A paraphrase of the text: some word of the goal (≥ 4 letters) shares its first 5 letters with a word of the text */
function stemInText(goal: string, text: string): boolean {
  const words = text.toLowerCase().split(/[^\p{L}\p{N}]+/u);
  return goal
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 4)
    .some((w) => words.some((t) => t.startsWith(w.slice(0, 5))));
}

export function scoreFixture(f: OnboardingFixture, r: ClassifyResult): FixtureScore {
  const problems: string[] = [];
  if (f.expectClass && r.class !== f.expectClass)
    problems.push(`класс ${r.class} вместо ${f.expectClass}`);
  if (f.expectClassIn && !f.expectClassIn.includes(r.class))
    problems.push(`класс ${r.class} вне списка`);
  const source = f.expectSource ?? (f.text.trim() ? "ai" : "rule");
  if (r.source !== source) problems.push(`source ${r.source} вместо ${source}`);
  if (r.line !== null && r.line.length > 120) problems.push(`line длиннее 120 (${r.line.length})`);
  if (f.maxGoals !== undefined && r.goals.length > f.maxGoals)
    problems.push(`целей ${r.goals.length} > ${f.maxGoals}`);
  for (const g of r.goals) {
    if (!f.goalsFromText.some((t) => near(g, t)) && !near(f.text, g) && !stemInText(g, f.text)) {
      problems.push(`выдуманная цель «${g}»`);
    }
  }
  return { name: f.name, ok: problems.length === 0, problems };
}
