/** The texts of the first-time tips (docs/ai-context/onboarding.md) */
export const TIPS = {
  calendar: "Перетащи квест, чтобы поменять время",
  questDone: "Так растёт опыт твоего персонажа",
  skill: "Нажми на навык — там его форма и реликвии",
  rivals: "Лига — соревнование с людьми твоего уровня. Каждую неделю — заново",
  report: "Пиши день как другу: что сделал, сколько времени",
} as const;

export type TipKey = keyof typeof TIPS;
