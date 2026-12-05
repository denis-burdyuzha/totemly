/** The goal chips of the first plan (the onboarding goals): a tap appends «{goal} 30 мин» to the plan text */
export const suggestionLine = (goal: string) => `${goal} 30 мин`;

/** The text with a chip line appended (comma-separated) */
export function appendSuggestion(text: string, goal: string): string {
  const trimmed = text.trim().replace(/[,.;]+$/, "");
  return trimmed ? `${trimmed}, ${suggestionLine(goal).toLowerCase()}` : suggestionLine(goal);
}
