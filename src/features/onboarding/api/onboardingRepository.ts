import { supabase } from "@/shared/api/supabase/client";
import { getUserDayDate } from "@/shared/lib/userDay";

import { type OnboardingDraft, onboardingProfileOf } from "../model/draft";

export interface CompleteOnboardingResult {
  character_id: string;
}

export const onboardingRepository = {
  /** complete_onboarding: name, class, day start, the answers (no open text); username is made by the server */
  async complete(draft: OnboardingDraft, dayStartTime: string): Promise<CompleteOnboardingResult> {
    if (!draft.chosenClass) throw new Error("INVALID_CLASS");
    const { data: result, error } = await supabase.rpc("complete_onboarding", {
      p_character_name: draft.name,
      p_class_id: draft.chosenClass,
      p_day_start_time: dayStartTime,
      p_onboarding_profile: onboardingProfileOf(draft),
      // the first character snapshot is dated with the user's day by the chosen boundary
      p_local_date: getUserDayDate(undefined, dayStartTime),
    });
    if (error) throw new Error(error.message);
    return result as unknown as CompleteOnboardingResult;
  },
};
