import { Navigate, Outlet } from "react-router-dom";

import { useAppState } from "@/entities/auth/model/useAppState";
import { useClassAccent } from "@/entities/character/model/classAccent";
import { useCharacter } from "@/entities/character/model/useCharacter";
import { useTimezoneSync } from "@/entities/profile/model/useTimezoneSync";
import { useClaimPendingChallenge } from "@/features/challenges/model/useClaimPendingChallenge";
import { useClaimPendingFriendCode } from "@/features/friends/model/useClaimPendingFriendCode";
import { useResendPendingCompletions } from "@/features/quest-completion/model/useResendPendingCompletions";
import { useServerClockSync } from "@/shared/lib/useServerClock";
import { LoadingScreen } from "@/shared/ui/LoadingScreen/LoadingScreen";

export const ProtectedLayout = () => {
  const { appState, session } = useAppState();
  // keep profiles.timezone equal to the device zone (on every app entry)
  useTimezoneSync(appState === "ready" ? session?.user?.id : undefined);
  // quest completions a closed / killed tab did not send are sent now
  useResendPendingCompletions(appState === "ready");
  // the game clock: get_server_now() on start and every 5 minutes (the simulator's virtual time, if any)
  useServerClockSync(appState === "ready");
  // an invite opened before sign-up / sign-in: add that friend now
  useClaimPendingFriendCode(appState === "ready");
  // a challenge link accepted before sign-up / sign-in: accept it now («Вызов принят!»)
  useClaimPendingChallenge(appState === "ready");
  // the interface colour of the character's class (docs/ai-context/classes.md)
  const { data: character } = useCharacter(appState === "ready" ? session?.user?.id : undefined);
  useClassAccent(character?.class);

  if (appState === "loading") {
    return <LoadingScreen />;
  }

  if (appState === "unauthenticated") {
    return <Navigate to="/login" replace />;
  }

  if (appState === "needs-onboarding") {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
};
