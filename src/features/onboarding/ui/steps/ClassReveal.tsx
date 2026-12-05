import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { characterClasses } from "@/entities/character/model/classes";
import { CLASS_META } from "@/entities/character/model/classMeta";
import { formAvatarParams } from "@/entities/character/model/formAvatar";
import { FORM_NAMES } from "@/entities/character/model/formNames";
import type { CharacterClassId } from "@/entities/character/model/types";
import { ClassPickerGrid } from "@/entities/character/ui/ClassPickerGrid/ClassPickerGrid";
import { EvolutionStrip } from "@/entities/character/ui/EvolutionStrip/EvolutionStrip";
import { ModularAvatar } from "@/entities/character/ui/ModularAvatar/ModularAvatar";
import { Button } from "@/shared/ui/Button/ui/Button";
import {
  type ImpactHandle,
  ImpactLayer,
  impactVibrate,
  prefersReducedMotion,
  shakeElement,
  SLAM_IN,
  SLAM_IN_TRANSITION,
} from "@/shared/ui/impact";

import styles from "./ClassReveal.module.scss";

type Phase = "myth" | "silhouette" | "hit" | "line" | "final";
const ORDER: readonly Phase[] = ["myth", "silhouette", "hit", "line", "final"];

/** How long each phase lasts before the next one (the myth phase — after the typing ends) */
const PHASE_MS: Record<Exclude<Phase, "final">, number> = {
  myth: 500,
  silhouette: 750,
  hit: 650,
  line: 900,
};
const TYPE_MS = 28;

interface ClassRevealProps {
  classId: CharacterClassId;
  /** the recommended class: its AI line is shown only for it */
  recommendedClass: CharacterClassId | null;
  /** the personal AI line (null → the class myth) */
  line: string | null;
  name: string;
  onAccept: () => void;
  onChangeClass: (id: CharacterClassId) => void;
}

const at = (phase: Phase, from: Phase) => ORDER.indexOf(phase) >= ORDER.indexOf(from);

/**
 * The class reveal: dark → the myth typed → the silhouette → HIT (flash, particles, ring, shake, vibration) → the
 * cub in colour + the name → the line → the evolution strip and the buttons. Reduced motion → the final frame. A tap
 * during the animation skips to the end. «Хочу другой класс» → the grid → a short re-reveal (from the silhouette).
 */
export function ClassReveal({
  classId,
  recommendedClass,
  line,
  name,
  onAccept,
  onChangeClass,
}: ClassRevealProps) {
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const [phase, setPhase] = useState<Phase>(reduced ? "final" : "myth");
  const [typed, setTyped] = useState(0);
  const [picking, setPicking] = useState(false);
  const [pick, setPick] = useState<CharacterClassId | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<HTMLDivElement>(null);
  const impact = useRef<ImpactHandle>(null);

  const meta = CLASS_META[classId];
  const className = characterClasses.find((c) => c.id === classId)?.name ?? classId;
  const forms = FORM_NAMES[classId];
  const cub = useMemo(() => formAvatarParams(classId, 1, "reveal"), [classId]);
  const personal = classId === recommendedClass && line ? line : null;

  // the myth types letter by letter
  useEffect(() => {
    if (phase !== "myth") return;
    if (typed >= meta.myth.length) {
      const t = setTimeout(() => setPhase("silhouette"), PHASE_MS.myth);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setTyped((n) => n + 1), TYPE_MS);
    return () => clearTimeout(t);
  }, [phase, typed, meta.myth.length]);

  // the rest of the timeline
  useEffect(() => {
    if (phase === "myth" || phase === "final") return;
    const next = ORDER[ORDER.indexOf(phase) + 1]!;
    const t = setTimeout(() => setPhase(next), PHASE_MS[phase]);
    return () => clearTimeout(t);
  }, [phase]);

  // the hit itself
  useEffect(() => {
    if (phase !== "hit") return;
    const rect = avatarRef.current?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 3;
    impact.current?.flash(meta.accent, 0.55);
    impact.current?.burst(x, y, { count: 32, colors: [meta.accent, "#ffffff", meta.accent] });
    impact.current?.shockwave(x, y, meta.accent, 260);
    shakeElement(stageRef.current, 10, 380);
    impactVibrate();
  }, [phase, meta.accent]);

  const skip = useCallback(() => {
    if (phase !== "final") setPhase("final");
  }, [phase]);

  function confirmPick() {
    if (!pick) return;
    setPicking(false);
    if (pick !== classId) onChangeClass(pick);
    setTyped(0);
    setPhase(reduced ? "final" : "silhouette");
  }

  if (picking) {
    return (
      <div className={styles.picker} data-testid="onboarding-picker">
        <h2 className={styles.pickerTitle}>Выбери свой тотем</h2>
        <ClassPickerGrid selected={pick} onSelect={setPick} />
        <div className={styles.pickerActions}>
          <Button variant="secondary" size="lg" onClick={() => setPicking(false)}>
            Назад
          </Button>
          <Button size="lg" onClick={confirmPick} disabled={!pick}>
            Выбрать
          </Button>
        </div>
      </div>
    );
  }

  const revealed = at(phase, "hit");

  return (
    <div
      ref={stageRef}
      className={styles.stage}
      style={{ "--reveal-accent": meta.accent } as React.CSSProperties}
      onClick={skip}
      data-testid="onboarding-reveal"
      data-phase={phase}
    >
      <ImpactLayer ref={impact} />

      {/* without a personal line the myth moves down into the line slot — the space stays (no jump) */}
      <p
        className={styles.myth}
        aria-label={meta.myth}
        style={!personal && at(phase, "line") ? { visibility: "hidden" } : undefined}
      >
        {phase === "myth" ? meta.myth.slice(0, typed) : meta.myth}
        {phase === "myth" && <span className={styles.caret} aria-hidden="true" />}
      </p>

      <div ref={avatarRef} className={styles.avatarSlot}>
        <AnimatePresence>
          {at(phase, "silhouette") && (
            <motion.div
              key={revealed ? "cub" : "silhouette"}
              className={revealed ? styles.cub : `${styles.cub} ${styles.silhouette}`}
              initial={
                reduced
                  ? false
                  : revealed
                    ? { scale: 1.25, opacity: 0.6 }
                    : { scale: 0.7, opacity: 0 }
              }
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: revealed ? 0.35 : 0.6, ease: "easeOut" }}
            >
              <ModularAvatar params={cub} size={200} />
            </motion.div>
          )}
        </AnimatePresence>
        {revealed && <span className={styles.halo} aria-hidden="true" />}
      </div>

      {revealed && (
        <motion.div
          className={styles.identity}
          initial={reduced ? false : SLAM_IN}
          animate={{ scale: 1, opacity: 1 }}
          transition={SLAM_IN_TRANSITION}
        >
          <h2 className={styles.name}>{name}</h2>
          <p className={styles.className}>
            {className} · {forms[0]}
          </p>
        </motion.div>
      )}

      {at(phase, "line") && (
        <motion.p
          className={styles.line}
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          data-testid="reveal-line"
          data-source={personal ? "ai" : "myth"}
        >
          {personal ?? meta.myth}
        </motion.p>
      )}

      {phase === "final" && (
        <motion.div
          className={styles.final}
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          onClick={(e) => e.stopPropagation()}
        >
          <EvolutionStrip
            classId={classId}
            currentTier={1}
            caption={`Однажды ты станешь ${meta.highestForm}`}
            size={48}
          />
          <div className={styles.buttons}>
            <Button size="lg" fullWidth onClick={onAccept} data-testid="reveal-accept">
              Это я!
            </Button>
            <button
              type="button"
              className={styles.other}
              onClick={() => {
                setPick(classId);
                setPicking(true);
              }}
            >
              Хочу другой класс
            </button>
          </div>
        </motion.div>
      )}

      {phase !== "final" && <span className={styles.skipHint}>Нажми, чтобы пропустить</span>}
    </div>
  );
}
