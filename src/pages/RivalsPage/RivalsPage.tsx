import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

import { useChallengeAttention } from "@/entities/challenge";
import { ChallengesSection } from "@/features/challenges/ui/ChallengesSection";
import { NewbieTip } from "@/features/first-tips/NewbieTip";
import { FriendsPage } from "@/features/friends/ui/FriendsPage";
import { LeagueSection } from "@/features/league/ui/LeagueSection";
import { claimNewbieStepQuietly } from "@/features/newbie-path/model/useNewbiePath";

import styles from "./RivalsPage.module.scss";

type Section = "league" | "friends" | "challenges";

const SECTIONS: readonly (readonly [Section, string])[] = [
  ["league", "Лига"],
  ["challenges", "Вызовы"],
  ["friends", "Друзья"],
];

function parseSection(raw: string | null): Section {
  return raw === "friends" || raw === "challenges" ? raw : "league";
}

/** The «Соперники» tab: «Лига | Вызовы | Друзья» (the section is in the URL: ?section=friends|challenges) */
export function RivalsPage() {
  const [params, setParams] = useSearchParams();
  const section = parseSection(params.get("section"));
  const attention = useChallengeAttention();
  const queryClient = useQueryClient();

  // «Путь новичка»: «Загляни в Соперники»
  useEffect(() => {
    void claimNewbieStepQuietly("rivals", queryClient);
  }, [queryClient]);

  const select = (next: Section) =>
    setParams(next === "league" ? {} : { section: next }, { replace: true });

  return (
    <div className={styles.page}>
      <div className={styles.switch} role="tablist" aria-label="Раздел">
        {SECTIONS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={section === id}
            className={section === id ? styles.tabActive : styles.tab}
            onClick={() => select(id)}
            data-testid={`section-${id}`}
          >
            {label}
            {id === "challenges" && attention > 0 && (
              <span
                className={styles.tabDot}
                data-testid="section-challenges-dot"
                aria-hidden="true"
              />
            )}
          </button>
        ))}
      </div>
      <NewbieTip tip="rivals" />
      {section === "league" ? (
        <LeagueSection />
      ) : section === "friends" ? (
        <FriendsPage />
      ) : (
        <ChallengesSection />
      )}
    </div>
  );
}
