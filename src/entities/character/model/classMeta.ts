import { characterClasses } from "./classes";
import { FORM_NAMES } from "./formNames";
import type { AttributeKey, CharacterClassId } from "./types";

/**
 * What a class means (docs/ai-context/classes.md): native attributes (+10% skill XP — the server copy is
 * `_class_native_attributes` in 20261206120000_classes.sql, a test compares them), the UI accent, the myth line and
 * the highest form. The accent itself lives in classes.ts (`accentColor`).
 */
export interface ClassMeta {
  id: CharacterClassId;
  nativeAttributes: readonly [AttributeKey, AttributeKey];
  myth: string;
  highestForm: string;
  accent: string;
}

export const NATIVE_BONUS_PERCENT = 10;

const NATIVE: Record<CharacterClassId, readonly [AttributeKey, AttributeKey]> = {
  warrior: ["strength", "endurance"],
  strategist: ["intelligence", "focus"],
  creator: ["creativity", "discipline"],
  explorer: ["social", "intelligence"],
  wanderer: ["endurance", "creativity"],
};

const MYTH: Record<CharacterClassId, string> = {
  explorer: "Каждый прожитый век даёт кицунэ новый хвост",
  warrior: "Ульфхеднары не рождались волками — они становились ими в каждой битве",
  creator: "Велес дал людям песни, ремёсла и магию",
  strategist: "Сфинкс не побеждал силой — он задавал вопрос",
  wanderer: "Его дом — сама дорога",
};

/** The order classes are shown in pickers */
export const CLASS_ORDER: readonly CharacterClassId[] = [
  "explorer",
  "warrior",
  "creator",
  "strategist",
  "wanderer",
];

export const CLASS_META: Readonly<Record<CharacterClassId, ClassMeta>> = Object.fromEntries(
  CLASS_ORDER.map((id) => [
    id,
    {
      id,
      nativeAttributes: NATIVE[id],
      myth: MYTH[id],
      highestForm: FORM_NAMES[id][4],
      accent: characterClasses.find((c) => c.id === id)!.accentColor,
    },
  ]),
) as Record<CharacterClassId, ClassMeta>;

export function classMeta(id: CharacterClassId): ClassMeta {
  return CLASS_META[id];
}

/** Does a skill with these attribute codes get the native bonus of the class */
export function isNativeSkill(
  classId: CharacterClassId | null | undefined,
  codes: readonly (string | null | undefined)[],
): boolean {
  if (!classId) return false;
  const native: readonly string[] = NATIVE[classId];
  return codes.some((c) => c != null && native.includes(c));
}

// ── accent contrast (WCAG) ────────────────────────────────────────────────────
function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const n = parseInt(hex.replace("#", ""), 16);
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

export const ACCENT_TEXT_LIGHT = "#ffffff";
export const ACCENT_TEXT_DARK = "#0f1117";

/** The text colour on an accent background: white when it reaches AA (4.5), else the dark one */
export function accentTextColor(accent: string): string {
  return contrastRatio(accent, ACCENT_TEXT_LIGHT) >= 4.5 ? ACCENT_TEXT_LIGHT : ACCENT_TEXT_DARK;
}
