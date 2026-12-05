import { useCallback, useState } from "react";

import { isAttributeKey } from "@/entities/character/model/aspect";
import { mapRelics, type Relic } from "@/entities/character/model/relics";
import type { AttributeKey } from "@/entities/character/model/types";
import { assetTierForLevel } from "@/entities/character/ui/ModularAvatar/tierFx";
import type { QuestCompletionResult } from "@/shared/api/supabase/rpcTypes";

export interface AttributeGrowth {
  attribute: AttributeKey;
  from: number;
  to: number;
}

export type Reward =
  | { kind: "level"; level: number }
  | { kind: "form"; tier: number; level: number }
  | { kind: "relic"; relic: Relic }
  | { kind: "attributes"; growth: AttributeGrowth[] };

/**
 * Rewards of one credit in show order: the new level first, then the new form (when the asset tier went up), then
 * each relic (lowest tier first), then one screen
 * of the attributes whose value went up («Сила 11 → 12»; no screen when only hours were added)
 */
export function rewardsOf(
  result: Pick<QuestCompletionResult, "oldLevel" | "newLevel" | "newRelics" | "attributeChanges">,
): Reward[] {
  const out: Reward[] = [];
  if (result.newLevel > result.oldLevel) out.push({ kind: "level", level: result.newLevel });
  const newTier = assetTierForLevel(result.newLevel);
  if (newTier > assetTierForLevel(result.oldLevel)) {
    out.push({ kind: "form", tier: newTier, level: result.newLevel });
  }
  for (const relic of mapRelics(result.newRelics ?? [])) out.push({ kind: "relic", relic });
  const growth: AttributeGrowth[] = [];
  for (const c of result.attributeChanges ?? []) {
    if (isAttributeKey(c.code) && c.new_value > c.old_value) {
      growth.push({ attribute: c.code, from: c.old_value, to: c.new_value });
    }
  }
  if (growth.length > 0) out.push({ kind: "attributes", growth });
  return out;
}

/**
 * The reward overlays of a page: credits add their rewards to the end, the overlay shows `current` and calls
 * `next` (LevelUp — on tap / after 2.5 s, a relic — on «Дальше»).
 */
export function useRewardQueue() {
  const [queue, setQueue] = useState<Reward[]>([]);
  const push = useCallback((rewards: Reward[]) => {
    if (rewards.length > 0) setQueue((q) => [...q, ...rewards]);
  }, []);
  const next = useCallback(() => setQueue((q) => q.slice(1)), []);
  return { current: queue[0] ?? null, pending: queue.length, push, next };
}
