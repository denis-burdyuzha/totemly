import { supabase } from "@/shared/api/supabase/client";

import type { NewbieStepId } from "../model/newbieSteps";

export interface NewbieClaimResult {
  claimed: boolean;
  /** why not claimed: already taken / the data (plan, quest, report) is not there yet */
  reason: "taken" | "not_done" | null;
  step: NewbieStepId;
  xp: number;
  oldLevel: number;
  newLevel: number;
  nextLevelThreshold: number;
  allDone: boolean;
}

export const newbiePathRepository = {
  /** the steps already taken (RLS: own rows only) */
  async claimedSteps(characterId: string): Promise<NewbieStepId[]> {
    const { data, error } = await supabase
      .from("newbie_steps")
      .select("step")
      .eq("character_id", characterId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => r.step as NewbieStepId);
  },

  /** claim_newbie_step: +15 XP once; claimed false with a reason; throws NEWBIE_PATH_EXPIRED / … */
  async claim(step: NewbieStepId): Promise<NewbieClaimResult> {
    const { data, error } = await supabase.rpc("claim_newbie_step", { p_step: step });
    if (error) throw new Error(error.message);
    return data as unknown as NewbieClaimResult;
  },
};
