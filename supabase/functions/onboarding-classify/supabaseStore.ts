/** The daily counters of onboarding-classify (a table no client can read) — through the service role only. */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { ClassifyLimiter } from "./classify.ts";

export function createSupabaseLimiter(serviceClient: SupabaseClient): ClassifyLimiter {
  return {
    async take(ipHash) {
      const { data, error } = await serviceClient.rpc("_onboarding_classify_take", {
        p_ip_hash: ipHash ?? "unknown",
      });
      if (error) throw new Error(error.message);
      return data === true;
    },
  };
}
