import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  canFinish,
  draftFromMetadata,
  loadDraft,
  saveDraft,
} from "@/features/onboarding/model/draft";
import { supabase } from "@/shared/api/supabase/client";
import { Button } from "@/shared/ui/Button/ui/Button";
import { LoadingScreen } from "@/shared/ui/LoadingScreen/LoadingScreen";

/**
 * The return from Google / the confirmation letter. Never creates the character itself: an unfinished onboarding
 * (the local draft, or the one saved in user_metadata at the email sign-up) goes back to /onboarding at the bedtime
 * step; otherwise → /app or /onboarding by whether a character exists.
 */
export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const handleCallback = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.user) {
          if (isMounted) navigate("/login", { replace: true });
          return;
        }

        const { data: character } = await supabase
          .from("characters")
          .select("id")
          .eq("profile_id", session.user.id)
          .maybeSingle();
        if (!isMounted) return;
        if (character) {
          navigate("/app", { replace: true });
          return;
        }

        const local = loadDraft();
        const draft =
          local && canFinish(local)
            ? { ...local, step: "bedtime" as const, pendingEmail: null }
            : draftFromMetadata(session.user.user_metadata);
        if (draft) saveDraft(draft);
        navigate("/onboarding", { replace: true });
      } catch (err) {
        console.error("Auth callback error:", err);
        if (isMounted) {
          setError(
            err instanceof Error ? err.message : "Произошла ошибка при обработке авторизации.",
          );
        }
      }
    };

    void handleCallback();

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  if (error) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          gap: "16px",
          padding: "16px",
          textAlign: "center",
          background: "var(--color-bg)",
        }}
      >
        <p style={{ color: "var(--color-danger)" }}>{error}</p>
        <Button onClick={() => navigate("/login", { replace: true })}>Вернуться ко входу</Button>
      </div>
    );
  }

  return <LoadingScreen />;
}
