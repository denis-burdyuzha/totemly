import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { characterNameErrorMessage } from "@/entities/character/model/characterName";
import { useClassAccent } from "@/entities/character/model/classAccent";
import { type BedtimeChoice, bedtimeToDayStart } from "@/entities/profile/model/bedtime";
import { saveBedtimeChoice } from "@/entities/profile/model/bedtimeChoice";
import { supabase } from "@/shared/api/supabase/client";

import { recommendClass } from "../api/onboardingClassifyApi";
import { onboardingRepository } from "../api/onboardingRepository";
import {
  canFinish,
  clearDraft,
  draftFromMetadata,
  EMPTY_DRAFT,
  loadDraft,
  type OnboardingDraft,
  type OnboardingStep,
  saveDraft,
} from "../model/draft";
import { Q1_OPTIONS, Q1_TEXT, Q2_OPTIONS, Q2_TEXT } from "../model/quiz";
import styles from "./Onboarding.module.scss";
import { BedtimeStep } from "./steps/BedtimeStep";
import { ChoiceStep } from "./steps/ChoiceStep";
import { ClassReveal } from "./steps/ClassReveal";
import { MatchingStep } from "./steps/MatchingStep";
import { NameStep } from "./steps/NameStep";
import { RegisterStep } from "./steps/RegisterStep";
import { StepProgress } from "./steps/StepProgress";
import { TextStep } from "./steps/TextStep";
import { WelcomeStep } from "./steps/WelcomeStep";

const MATCHING_MIN_MS = 1200;
/** the auto-advance after a tap on a card: long enough to see the choice */
const PICK_DELAY_MS = 220;
const QUESTION_STEPS: readonly OnboardingStep[] = ["q1", "q2", "text", "name"];
const BACK: Partial<Record<OnboardingStep, OnboardingStep>> = {
  q1: "welcome",
  q2: "q1",
  text: "q2",
  name: "text",
};
const NEEDS_CLASS: readonly OnboardingStep[] = ["reveal", "register", "bedtime"];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The draft as it should be for this session state: resumes the email / Google return at the bedtime, skips the
 * sign-up when a session already exists, and never leaves a step that needs a class without one.
 */
function settle(d: OnboardingDraft, user: User | null): OnboardingDraft {
  let next = d;
  if (user && !canFinish(next)) next = draftFromMetadata(user.user_metadata) ?? next;
  if (user && next.step === "register") next = { ...next, step: "bedtime", pendingEmail: null };
  if (!user && next.step === "bedtime") next = { ...next, step: "register" };
  return sanitize(next);
}

/** Without a session decision: no matching without both answers, no class step without a class */
function sanitize(d: OnboardingDraft): OnboardingDraft {
  if (d.step === "matching" && (!d.q1 || !d.q2)) return { ...d, step: "q1" };
  if (NEEDS_CLASS.includes(d.step) && !canFinish(d)) return { ...d, step: "welcome" };
  return d;
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<OnboardingDraft>(() => sanitize(loadDraft() ?? EMPTY_DRAFT));
  /** undefined while the session is loading */
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [nameError, setNameError] = useState<string | null>(null);
  const [fixingName, setFixingName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const done = useRef(false);

  const update = useCallback((patch: Partial<OnboardingDraft>, dir: 1 | -1 = 1) => {
    setDirection(dir);
    setDraft((d) => ({ ...d, ...patch }));
  }, []);

  useEffect(() => {
    if (!done.current) saveDraft(draft);
  }, [draft]);

  // the session decides the sign-up / bedtime steps (and brings the draft from user_metadata)
  useEffect(() => {
    let alive = true;
    const apply = (next: User | null) => {
      if (!alive) return;
      setUser(next);
      setDraft((d) => settle(d, next));
    };
    void supabase.auth.getSession().then(({ data }) => apply(data.session?.user ?? null));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => apply(session?.user ?? null));
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  // matching: onboarding-classify (or the client rule) and at least 1.2 s of «Ищем твой тотем…»
  useEffect(() => {
    if (draft.step !== "matching") return;
    const { q1, q2, text } = draft;
    if (!q1 || !q2) return; // sanitize() never leaves the matching step without both answers
    let cancelled = false;
    void Promise.all([recommendClass(q1, q2, text), sleep(MATCHING_MIN_MS)]).then(([rec]) => {
      if (!cancelled) update({ recommendation: rec, chosenClass: rec.class, step: "reveal" });
    });
    return () => {
      cancelled = true;
    };
    // only entering the step starts a request
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.step]);

  useClassAccent(NEEDS_CLASS.includes(draft.step) ? draft.chosenClass : null);

  async function finish(choice: BedtimeChoice) {
    setBusy(true);
    setFinishError(null);
    try {
      await onboardingRepository.complete(draft, bedtimeToDayStart(choice));
      saveBedtimeChoice(choice);
      done.current = true;
      clearDraft();
      await queryClient.invalidateQueries();
      navigate("/app/plan?first=1", { replace: true });
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      if (/NAME_NOT_ALLOWED|INVALID_NAME/.test(raw)) {
        setNameError(characterNameErrorMessage(err));
        setFixingName(true);
        update({ step: "name" }, -1);
      } else if (/already completed/i.test(raw)) {
        done.current = true;
        clearDraft();
        navigate("/app", { replace: true });
      } else {
        setFinishError("Не удалось создать героя — проверь соединение и попробуй ещё раз.");
      }
    } finally {
      setBusy(false);
    }
  }

  const pickThen = (patch: Partial<OnboardingDraft>, next: OnboardingStep) => {
    setDraft((d) => ({ ...d, ...patch }));
    setTimeout(() => update({ step: next }), PICK_DELAY_MS);
  };

  const questionIndex = QUESTION_STEPS.indexOf(draft.step);
  const back = BACK[draft.step];
  const waitingForSession = user === undefined && NEEDS_CLASS.includes(draft.step);

  return (
    <MotionConfig reducedMotion="user">
      <div className={styles.page}>
        <div className={styles.glow} aria-hidden="true" />
        <div className={styles.container}>
          {questionIndex >= 0 && (
            <StepProgress
              current={questionIndex + 1}
              total={QUESTION_STEPS.length}
              {...(back ? { onBack: () => update({ step: back }, -1) } : {})}
            />
          )}
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={draft.step}
              custom={direction}
              initial={{ opacity: 0, x: direction * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -24 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              {waitingForSession ? null : (
                <>
                  {draft.step === "welcome" && (
                    <WelcomeStep
                      onStart={() => update({ step: "q1" })}
                      onLogin={() => navigate("/login")}
                    />
                  )}
                  {draft.step === "q1" && (
                    <ChoiceStep
                      title={Q1_TEXT}
                      options={Q1_OPTIONS}
                      value={draft.q1}
                      onPick={(q1) => pickThen({ q1 }, "q2")}
                    />
                  )}
                  {draft.step === "q2" && (
                    <ChoiceStep
                      title={Q2_TEXT}
                      options={Q2_OPTIONS}
                      value={draft.q2}
                      onPick={(q2) => pickThen({ q2 }, "text")}
                    />
                  )}
                  {draft.step === "text" && (
                    <TextStep
                      value={draft.text}
                      onChange={(text) => setDraft((d) => ({ ...d, text }))}
                      onNext={() => update({ step: "name" })}
                      onSkip={() => update({ text: "", step: "name" })}
                    />
                  )}
                  {draft.step === "name" && (
                    <NameStep
                      value={draft.name}
                      serverError={nameError}
                      onNext={(name) => {
                        setNameError(null);
                        if (fixingName) {
                          setFixingName(false);
                          update({ name, step: "bedtime" });
                        } else {
                          update({ name, step: "matching" });
                        }
                      }}
                    />
                  )}
                  {draft.step === "matching" && <MatchingStep />}
                  {draft.step === "reveal" && draft.chosenClass && (
                    <ClassReveal
                      classId={draft.chosenClass}
                      recommendedClass={draft.recommendation?.class ?? null}
                      line={draft.recommendation?.line ?? null}
                      name={draft.name}
                      onAccept={() => update({ step: user ? "bedtime" : "register" })}
                      onChangeClass={(chosenClass) => setDraft((d) => ({ ...d, chosenClass }))}
                    />
                  )}
                  {draft.step === "register" && (
                    <RegisterStep
                      draft={draft}
                      onBeforeRedirect={() => saveDraft({ ...draft, step: "bedtime" })}
                      onAwaitEmail={(pendingEmail) => setDraft((d) => ({ ...d, pendingEmail }))}
                      onChangeEmail={() => setDraft((d) => ({ ...d, pendingEmail: null }))}
                      onLogin={() => navigate("/login")}
                    />
                  )}
                  {draft.step === "bedtime" && (
                    <BedtimeStep busy={busy} error={finishError} onFinish={(c) => void finish(c)} />
                  )}
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
