import { TIER_START_LEVELS } from "../ui/ModularAvatar/tierFx";
import { computeAvatarParams } from "./avatarEngine";
import type { AvatarParams } from "./avatarTypes";
import type { CharacterClassId } from "./types";

/**
 * Avatar params of a class at a form (tier 1..5) without a real character: level = the tier's first level, all
 * attributes 1 (no aspect). `seedId` keeps the identity stable (e.g. the user id or a fixed string).
 */
export function formAvatarParams(
  classId: CharacterClassId,
  tier: number,
  seedId = "totem",
): AvatarParams {
  const t = Math.max(1, Math.min(5, Math.round(tier)));
  return computeAvatarParams(
    {
      id: seedId,
      profileId: seedId,
      name: "",
      class: classId,
      level: TIER_START_LEVELS[t - 1]!,
      totalXp: 0,
      createdAt: new Date(0).toISOString(),
    },
    [],
  );
}
