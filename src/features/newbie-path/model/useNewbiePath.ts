import { type QueryClient, useQuery } from "@tanstack/react-query";

import { newbiePathRepository } from "../api/newbiePathRepository";
import type { NewbieStepId } from "./newbieSteps";

export const newbieStepsKey = (characterId: string) =>
  ["character", characterId, "newbie-steps"] as const;

export function useNewbieSteps(characterId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: characterId ? newbieStepsKey(characterId) : ["character", "__none__", "newbie-steps"],
    queryFn: () => newbiePathRepository.claimedSteps(characterId!),
    enabled: Boolean(characterId) && enabled,
    staleTime: 30_000,
  });
}

/**
 * A step that is not checked by data (rivals / invite): claim it without any UI; errors (an old character, the step
 * already taken, offline) are ignored. The home card picks the result up on its next fetch.
 */
export async function claimNewbieStepQuietly(
  step: NewbieStepId,
  queryClient?: QueryClient,
): Promise<void> {
  const key = `totemly:newbie:${step}`;
  try {
    if (window.localStorage.getItem(key)) return; // taken (or the path is over) on this device
  } catch {
    /* no storage: just ask the server */
  }
  const remember = () => {
    try {
      window.localStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
  };
  try {
    const r = await newbiePathRepository.claim(step);
    remember();
    if (r.claimed && queryClient) {
      await queryClient.invalidateQueries({ queryKey: ["character"] });
    }
  } catch (err) {
    // an old character never gets the step; offline / other errors — try again next time
    if (err instanceof Error && /NEWBIE_PATH_EXPIRED/.test(err.message)) remember();
  }
}
