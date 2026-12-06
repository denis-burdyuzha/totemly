/** The class can be changed once, in the first 7 days of the character (change_class on the server) */
export const CLASS_CHANGE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days left to change the class (rounded up); 0 — no longer (expired or already changed) */
export function classChangeDaysLeft(
  createdAt: string,
  classChangedAt: string | null | undefined,
  nowMs: number,
): number {
  if (classChangedAt) return 0;
  const left = new Date(createdAt).getTime() + CLASS_CHANGE_DAYS * DAY_MS - nowMs;
  return left > 0 ? Math.ceil(left / DAY_MS) : 0;
}

export function classChangeErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("CLASS_CHANGE_EXPIRED")) return "Сменить класс можно только в первые 7 дней.";
  if (raw.includes("CLASS_ALREADY_CHANGED"))
    return "Класс уже меняли — это можно сделать один раз.";
  if (raw.includes("INVALID_CLASS")) return "Выбери другой класс.";
  return "Не удалось сменить класс. Попробуй ещё раз.";
}
