import type { CharacterClassId } from "@/entities/character/model/types";

import type { Q1Key, Q2Key } from "./quiz";

/** The answer of onboarding-classify (or the client rule) */
export interface ClassRecommendation {
  class: CharacterClassId;
  /** the personal AI line; null → the class myth */
  line: string | null;
  goals: string[];
  source: "ai" | "rule";
}

export type OnboardingStep =
  "welcome" | "q1" | "q2" | "text" | "name" | "matching" | "reveal" | "register" | "bedtime";

/**
 * Every answer of the new onboarding, saved on each step in the old draft key — survives the trip to Google and
 * back. The open text stays on this device only (never in user_metadata).
 */
export interface OnboardingDraft {
  v: 2;
  step: OnboardingStep;
  q1: Q1Key | null;
  q2: Q2Key | null;
  text: string;
  name: string;
  recommendation: ClassRecommendation | null;
  chosenClass: CharacterClassId | null;
  /** an email sign-up waiting for the confirmation letter (the «Проверь почту» screen) */
  pendingEmail: string | null;
}

export const DRAFT_KEY = "dayforge:onboarding:draft";

export const EMPTY_DRAFT: OnboardingDraft = {
  v: 2,
  step: "welcome",
  q1: null,
  q2: null,
  text: "",
  name: "",
  recommendation: null,
  chosenClass: null,
  pendingEmail: null,
};

const STEPS: readonly OnboardingStep[] = [
  "welcome",
  "q1",
  "q2",
  "text",
  "name",
  "matching",
  "reveal",
  "register",
  "bedtime",
];

/** A stored draft of the new format, or null (missing, broken or the old v1 draft) */
export function parseDraft(raw: unknown): OnboardingDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Partial<OnboardingDraft>;
  if (d.v !== 2 || !d.step || !STEPS.includes(d.step)) return null;
  return { ...EMPTY_DRAFT, ...d, v: 2 } as OnboardingDraft;
}

export function loadDraft(): OnboardingDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? parseDraft(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: OnboardingDraft): void {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* private mode: the flow still works in memory */
  }
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* nothing to clear */
  }
}

/** The draft for user_metadata.onboarding (email sign-up): no open text, the next step is the bedtime */
export function draftForMetadata(draft: OnboardingDraft): OnboardingDraft {
  return { ...draft, text: "", step: "bedtime", pendingEmail: null };
}

/**
 * The draft saved at the email sign-up (user_metadata.onboarding) — when this device has no local draft (the letter
 * opened on another device). Only a finishable draft counts; it resumes at the bedtime.
 */
export function draftFromMetadata(metadata: unknown): OnboardingDraft | null {
  const raw = (metadata as { onboarding?: unknown } | null | undefined)?.onboarding;
  const d = parseDraft(raw);
  return d && canFinish(d) ? draftForMetadata(d) : null;
}

/** onboarding_profile for complete_onboarding: the answers and the class, never the text */
export function onboardingProfileOf(draft: OnboardingDraft) {
  return {
    q1: draft.q1,
    q2: draft.q2,
    recommended_class: draft.recommendation?.class ?? null,
    chosen_class: draft.chosenClass,
    source: draft.recommendation?.source ?? null,
    goals: draft.recommendation?.goals ?? [],
  };
}

/** The draft is complete enough to finish (name + class) */
export const canFinish = (d: OnboardingDraft): boolean => Boolean(d.name.trim() && d.chosenClass);
