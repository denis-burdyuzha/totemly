import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";

import {
  type ImpactHandle,
  ImpactLayer,
  impactVibrate,
  shakeElement,
  SLAM_IN,
  SLAM_IN_TRANSITION,
} from "../../impact";
import styles from "./LevelUp.module.scss";

interface LevelUpProps {
  level: number;
  title?: string;
  /** the class voice line under the title (docs/ai-context/classes.md) */
  subtitle?: string | null;
  onComplete?: () => void;
}

const AUTO_DISMISS_MS = 2500;
/** the slam (450 ms) lands at ~55 % — the hit fires then */
const HIT_MS = 250;
const LEVEL_COLORS = ["#a855f7", "#6366f1", "#ffffff", "#c4b5fd"];

export function LevelUp({ level, title = "Новый уровень", subtitle, onComplete }: LevelUpProps) {
  const reduce = useReducedMotion() ?? false;
  const impact = useRef<ImpactHandle>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const levelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      onComplete?.();
    }, AUTO_DISMISS_MS);

    return () => clearTimeout(timer);
  }, [onComplete]);

  // the hit: flash + shockwave + particles from the number + shake + vibration
  useEffect(() => {
    if (reduce) return;
    const timer = setTimeout(() => {
      const r = levelRef.current?.getBoundingClientRect();
      if (!r) return;
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      impact.current?.flash("#a855f7", 0.55);
      impact.current?.shockwave(x, y, "#a855f7", 260);
      impact.current?.burst(x, y, { count: 24, colors: LEVEL_COLORS });
      shakeElement(contentRef.current, 8);
      impactVibrate();
    }, HIT_MS);
    return () => clearTimeout(timer);
  }, [reduce]);

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-live="assertive"
      onClick={() => onComplete?.()}
      data-testid="level-up"
    >
      <div ref={contentRef} className={styles.content}>
        <span className={styles.sparkle}>✦</span>

        <span className={styles.label}>LEVEL UP!</span>

        <motion.span
          ref={levelRef}
          className={styles.level}
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 2.4 }}
          animate={reduce ? { opacity: 1 } : SLAM_IN}
          transition={reduce ? { duration: 0.3 } : SLAM_IN_TRANSITION}
          data-testid="level-up-number"
        >
          {level}
        </motion.span>

        <span className={styles.title}>{title}</span>

        {subtitle && (
          <span className={styles.subtitle} data-testid="level-up-voice">
            {subtitle}
          </span>
        )}

        <span className={styles.sparkle}>✦</span>
      </div>
      <ImpactLayer ref={impact} />
    </div>
  );
}
