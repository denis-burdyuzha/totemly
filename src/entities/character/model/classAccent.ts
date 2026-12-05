import { useEffect } from "react";

import { accentTextColor, CLASS_META } from "./classMeta";
import type { CharacterClassId } from "./types";

/**
 * Puts the class accent on <html> (--class-accent, --class-accent-contrast); soft / glow / text are derived in
 * themes.scss. null → removed, the neutral primary is back (loading, landing, onboarding before the class).
 */
export function applyClassAccent(classId: CharacterClassId | null | undefined): void {
  const style = document.documentElement.style;
  if (!classId) {
    style.removeProperty("--class-accent");
    style.removeProperty("--class-accent-contrast");
    return;
  }
  const accent = CLASS_META[classId].accent;
  style.setProperty("--class-accent", accent);
  style.setProperty("--class-accent-contrast", accentTextColor(accent));
}

/** Keeps the class accent while the component is mounted; removes it on unmount */
export function useClassAccent(classId: CharacterClassId | null | undefined): void {
  useEffect(() => {
    applyClassAccent(classId);
    return () => applyClassAccent(null);
  }, [classId]);
}
