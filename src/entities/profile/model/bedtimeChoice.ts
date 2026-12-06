import { type BedtimeChoice, isBedtimeChoice } from "./bedtime";

const CHOICE_KEY = "dayforge:bedtime-choice";

/** The bedtime the user picked last on this device (storage may be unavailable) */
export function loadBedtimeChoice(): BedtimeChoice | null {
  try {
    const value = window.localStorage.getItem(CHOICE_KEY);
    return isBedtimeChoice(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveBedtimeChoice(choice: BedtimeChoice): void {
  try {
    window.localStorage.setItem(CHOICE_KEY, choice);
  } catch {
    /* the choice is then recovered from the boundary alone */
  }
}
