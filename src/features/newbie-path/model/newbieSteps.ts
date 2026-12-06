/**
 * «Путь новичка» (docs/ai-context/onboarding.md): 5 first steps, +15 XP each (claim_newbie_step), shown for the
 * first 14 days of the character or until all are done.
 */
export type NewbieStepId = "plan" | "quest" | "report" | "rivals" | "invite";

export interface NewbieStep {
  id: NewbieStepId;
  label: string;
  /** where the step is done */
  to: string;
  /** the server checks it by data (a quest / a completed quest / a report) — the card claims it by itself */
  checkedByData: boolean;
}

export const NEWBIE_XP = 15;
export const NEWBIE_DAYS = 14;

export const NEWBIE_STEPS: readonly NewbieStep[] = [
  { id: "plan", label: "Составь план", to: "/app/plan", checkedByData: true },
  { id: "quest", label: "Отметь выполненный квест", to: "/app/plan", checkedByData: true },
  { id: "report", label: "Сдай вечерний отчёт", to: "/app/report", checkedByData: true },
  { id: "rivals", label: "Загляни в Соперники", to: "/app/rivals", checkedByData: false },
  { id: "invite", label: "Позови друга", to: "/app/friends", checkedByData: false },
];

const DAY_MS = 86_400_000;

/** Whole days left of the 14-day window (0 = over) */
export function newbieDaysLeft(createdAt: string, now: number): number {
  const age = now - Date.parse(createdAt);
  if (!Number.isFinite(age)) return 0;
  return Math.max(0, NEWBIE_DAYS - Math.floor(age / DAY_MS));
}

/** The path is still on: inside the window and not all steps taken */
export const newbiePathActive = (createdAt: string, now: number, claimed: number): boolean =>
  claimed < NEWBIE_STEPS.length && newbieDaysLeft(createdAt, now) > 0;
