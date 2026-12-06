import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { rewardsOf, useRewardQueue } from "@/features/rewards/model/useRewardQueue";
import { RewardOverlay } from "@/features/rewards/ui/RewardOverlay";
import { serverNow } from "@/shared/lib/serverClock";
import { Button } from "@/shared/ui/Button/ui/Button";
import { type ImpactHandle, ImpactLayer, impactVibrate, shakeElement } from "@/shared/ui/impact";

import { newbiePathRepository } from "../api/newbiePathRepository";
import { NEWBIE_STEPS, NEWBIE_XP, newbieDaysLeft, type NewbieStepId } from "../model/newbieSteps";
import { useNewbieSteps } from "../model/useNewbiePath";
import styles from "./NewbiePathCard.module.scss";

const COLLAPSED_KEY = "totemly:newbie:collapsed";
const DONE_SEEN_KEY = "totemly:newbie:done-seen";

const readFlag = (key: string) => {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};
const writeFlag = (key: string, on: boolean) => {
  try {
    if (on) window.localStorage.setItem(key, "1");
    else window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
};

interface NewbiePathCardProps {
  characterId: string;
  createdAt: string;
}

/**
 * «Путь новичка» on the home page: 5 steps with +15 XP. Steps checked by data (plan / quest / report) are claimed
 * here by themselves when the data is there; rivals / invite are claimed where they happen. All five → the hit and
 * «Путь новичка пройден!», then the card is gone for good.
 */
export function NewbiePathCard({ characterId, createdAt }: NewbiePathCardProps) {
  const queryClient = useQueryClient();
  const [now] = useState(() => serverNow().getTime());
  const daysLeft = newbieDaysLeft(createdAt, now);
  const [doneSeen, setDoneSeen] = useState(() => readFlag(DONE_SEEN_KEY));
  const inWindow = daysLeft > 0 && !doneSeen;
  const { data: claimed } = useNewbieSteps(characterId, inWindow);
  const [collapsed, setCollapsed] = useState(() => readFlag(COLLAPSED_KEY));
  const [justGot, setJustGot] = useState<NewbieStepId[]>([]);
  const rewards = useRewardQueue();
  const pushRewards = rewards.push;
  const tried = useRef(false);
  const cardRef = useRef<HTMLElement>(null);
  const impact = useRef<ImpactHandle>(null);

  // claim the data-checked steps whose data is already there (once per mount)
  useEffect(() => {
    if (!claimed || tried.current || !inWindow) return;
    tried.current = true;
    const todo = NEWBIE_STEPS.filter((s) => s.checkedByData && !claimed.includes(s.id));
    if (todo.length === 0) return;
    void (async () => {
      const got: NewbieStepId[] = [];
      for (const step of todo) {
        try {
          const r = await newbiePathRepository.claim(step.id);
          if (r.claimed) {
            got.push(step.id);
            pushRewards(rewardsOf({ oldLevel: r.oldLevel, newLevel: r.newLevel }));
          }
        } catch {
          // offline / the window just ended — try next visit
        }
      }
      if (got.length > 0) {
        setJustGot(got);
        await queryClient.invalidateQueries({ queryKey: ["character"] });
      }
    })();
  }, [claimed, inWindow, queryClient, pushRewards]);

  const allDone = claimed?.length === NEWBIE_STEPS.length;

  // the finish hit
  useEffect(() => {
    if (!allDone || doneSeen) return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = rect.left + rect.width / 2;
    const y = rect.top + 48;
    const accent =
      getComputedStyle(document.documentElement).getPropertyValue("--class-accent").trim() ||
      "#ffffff";
    impact.current?.flash(accent, 0.35);
    impact.current?.burst(x, y, { count: 28, colors: [accent, "#ffffff"] });
    impact.current?.shockwave(x, y, accent, 220);
    shakeElement(cardRef.current, 6, 320);
    impactVibrate();
  }, [allDone, doneSeen]);

  if (!claimed || !inWindow) return null;

  const overlay = <RewardOverlay reward={rewards.current} onNext={rewards.next} />;

  if (allDone) {
    return (
      <section ref={cardRef} className={`${styles.card} ${styles.done}`} data-testid="newbie-done">
        <ImpactLayer ref={impact} />
        <h2 className={styles.doneTitle}>Путь новичка пройден!</h2>
        <p className={styles.doneText}>
          Все пять шагов позади: +{NEWBIE_XP * NEWBIE_STEPS.length} XP. Дальше — твой собственный
          путь.
        </p>
        <Button
          onClick={() => {
            writeFlag(DONE_SEEN_KEY, true);
            setDoneSeen(true);
          }}
        >
          Вперёд
        </Button>
        {overlay}
      </section>
    );
  }

  const count = claimed.length;
  const next = NEWBIE_STEPS.find((s) => !claimed.includes(s.id));

  return (
    <section ref={cardRef} className={styles.card} data-testid="newbie-path">
      <button
        type="button"
        className={styles.header}
        aria-expanded={!collapsed}
        onClick={() => {
          writeFlag(COLLAPSED_KEY, !collapsed);
          setCollapsed(!collapsed);
        }}
      >
        <span className={styles.title}>Путь новичка</span>
        <span className={styles.count}>
          {count} / {NEWBIE_STEPS.length}
        </span>
        <span className={styles.chevron} aria-hidden="true">
          {collapsed ? "▾" : "▴"}
        </span>
      </button>
      <div className={styles.bar} aria-hidden="true">
        <span style={{ width: `${(count / NEWBIE_STEPS.length) * 100}%` }} />
      </div>
      {collapsed ? (
        next && (
          <p className={styles.nextLine}>
            Дальше: <Link to={next.to}>{next.label}</Link> · +{NEWBIE_XP} XP
          </p>
        )
      ) : (
        <>
          <ol className={styles.steps}>
            {NEWBIE_STEPS.map((step) => {
              const done = claimed.includes(step.id);
              return (
                <li
                  key={step.id}
                  className={done ? `${styles.step} ${styles.stepDone}` : styles.step}
                  data-step={step.id}
                  data-done={done || undefined}
                >
                  <span className={styles.mark} aria-hidden="true">
                    {done ? "✓" : ""}
                  </span>
                  {done ? (
                    <span className={styles.label}>{step.label}</span>
                  ) : (
                    <Link to={step.to} className={styles.label}>
                      {step.label}
                    </Link>
                  )}
                  <span className={styles.xp}>
                    {justGot.includes(step.id) ? "получено " : ""}+{NEWBIE_XP} XP
                  </span>
                </li>
              );
            })}
          </ol>
          <p className={styles.footnote}>
            Осталось {daysLeft} {daysWord(daysLeft)}
          </p>
        </>
      )}
      {overlay}
    </section>
  );
}

function daysWord(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "день";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "дня";
  return "дней";
}
