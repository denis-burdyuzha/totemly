import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef } from "react";

import { useAppState } from "@/entities/auth/model/useAppState";
import {
  ATTRIBUTE_COLORS,
  ATTRIBUTE_LABELS_RU,
  isAttributeKey,
} from "@/entities/character/model/aspect";
import { CLASS_META } from "@/entities/character/model/classMeta";
import { classVoice } from "@/entities/character/model/classVoice";
import { formAvatarParams } from "@/entities/character/model/formAvatar";
import { formName } from "@/entities/character/model/formNames";
import { RELIC_THRESHOLDS, romanTier } from "@/entities/character/model/relics";
import { getSkillColor } from "@/entities/character/model/skillPresentation";
import type { CharacterClassId } from "@/entities/character/model/types";
import { useCharacter } from "@/entities/character/model/useCharacter";
import { AttributeRune } from "@/entities/character/ui/AttributeRuneRing";
import { ModularAvatar } from "@/entities/character/ui/ModularAvatar/ModularAvatar";
import { Relic, relicMaterialColor } from "@/entities/character/ui/Relic";
import { Button } from "@/shared/ui/Button/ui/Button";
import { type ImpactHandle, ImpactLayer, impactVibrate, shakeElement } from "@/shared/ui/impact";
import { LevelUp } from "@/shared/ui/LevelUp/ui/LevelUp";

import type { Reward } from "../model/useRewardQueue";
import styles from "./RewardOverlay.module.scss";

/** The current reward of the queue: LevelUp, «Получена реликвия» or «Сила 11 → 12» */
export function RewardOverlay({ reward, onNext }: { reward: Reward | null; onNext: () => void }) {
  // the class voice (docs/ai-context/classes.md): the character is in the query cache on every app page
  const { session } = useAppState();
  const { data: character } = useCharacter(session?.user?.id);
  const classId = character?.class ?? null;
  if (!reward) return null;
  if (reward.kind === "level") {
    return (
      <LevelUp
        level={reward.level}
        subtitle={classVoice(classId, "levelUp", reward.level)}
        onComplete={onNext}
      />
    );
  }
  if (reward.kind === "form") {
    return classId ? (
      <FormReward key={reward.tier} reward={reward} classId={classId} onNext={onNext} />
    ) : null;
  }
  if (reward.kind === "attributes") return <AttributeReward reward={reward} onNext={onNext} />;
  return (
    <RelicReward
      key={`${reward.relic.skillId}-${reward.relic.tier}`}
      reward={reward}
      voice={classVoice(classId, "relic", reward.relic.tier)}
      onNext={onNext}
    />
  );
}

/** «Новая форма»: the creature of the new tier slams in with a hit in the class colour + the class voice */
function FormReward({
  reward,
  classId,
  onNext,
}: {
  reward: Extract<Reward, { kind: "form" }>;
  classId: CharacterClassId;
  onNext: () => void;
}) {
  const reduce = useReducedMotion() ?? false;
  const impact = useRef<ImpactHandle>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<HTMLDivElement>(null);
  const accent = CLASS_META[classId].accent;
  const params = useMemo(() => formAvatarParams(classId, reward.tier), [classId, reward.tier]);

  useEffect(() => {
    if (reduce) return;
    const t = window.setTimeout(() => {
      const r = avatarRef.current?.getBoundingClientRect();
      if (!r) return;
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      impact.current?.flash(accent, 0.5);
      impact.current?.shockwave(x, y, accent, 280);
      impact.current?.burst(x, y, { count: 28, colors: [accent, "#ffffff"] });
      shakeElement(contentRef.current, 8);
      impactVibrate();
    }, 420);
    return () => window.clearTimeout(t);
  }, [reduce, accent]);

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="form-reward-title"
      data-testid="form-reward"
    >
      <div ref={contentRef} className={styles.content}>
        <p id="form-reward-title" className={styles.label}>
          Новая форма
        </p>
        <motion.div
          ref={avatarRef}
          {...(reduce
            ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.3 } }
            : {
                initial: { scale: 0.4, opacity: 0 },
                animate: { scale: [0.4, 1.2, 0.95, 1], opacity: [0, 1, 1, 1] },
                transition: { duration: 0.7, times: [0, 0.6, 0.8, 1], ease: "easeOut" },
              })}
        >
          <ModularAvatar params={params} size={150} />
        </motion.div>
        <p className={styles.text} data-testid="form-reward-name">
          {formName(classId, reward.tier)}
        </p>
        <p className={styles.voice} data-testid="form-reward-voice">
          {classVoice(classId, "newForm", reward.tier)}
        </p>
        <Button autoFocus onClick={onNext} data-testid="form-reward-next">
          Дальше
        </Button>
      </div>
      <ImpactLayer ref={impact} />
    </div>
  );
}

function RelicReward({
  reward,
  voice,
  onNext,
}: {
  reward: Extract<Reward, { kind: "relic" }>;
  voice: string | null;
  onNext: () => void;
}) {
  const { relic } = reward;
  const reduce = useReducedMotion() ?? false;
  const impact = useRef<ImpactHandle>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const relicRef = useRef<HTMLDivElement>(null);
  const attr =
    relic.primaryAttribute && isAttributeKey(relic.primaryAttribute)
      ? relic.primaryAttribute
      : null;
  const material = relicMaterialColor(relic.tier, getSkillColor(attr));

  // the hit when the relic lands (~0.4 s): particles of the material colour, shockwave, flash, shake;
  // mythic — a second hit 250 ms later
  useEffect(() => {
    if (reduce) return;
    const hit = (strength: number) => {
      const r = relicRef.current?.getBoundingClientRect();
      if (!r) return;
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      impact.current?.flash(material, 0.45 * strength);
      impact.current?.shockwave(x, y, material, 200 * strength);
      impact.current?.burst(x, y, {
        count: Math.round(24 * strength),
        colors: [material, "#ffffff"],
      });
      shakeElement(contentRef.current, 8 * strength);
    };
    const timers = [
      window.setTimeout(() => {
        hit(1);
        impactVibrate();
      }, 420),
    ];
    if (relic.tier === 4) timers.push(window.setTimeout(() => hit(1.2), 670));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [reduce, material, relic.tier]);

  const text = `Реликвия ${romanTier(relic.tier)} · ${relic.skillName} · ${RELIC_THRESHOLDS[relic.tier]} часов`;

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="relic-reward-title"
      data-testid="relic-reward"
    >
      <div ref={contentRef} className={styles.content}>
        <p id="relic-reward-title" className={styles.label}>
          Получена реликвия
        </p>
        <motion.div
          ref={relicRef}
          className={styles.relic}
          data-testid="relic-reward-relic"
          {...(reduce
            ? {
                initial: { opacity: 0 },
                animate: { opacity: 1 },
                transition: { duration: 0.3 },
              }
            : {
                // falls from above spinning (0–0.42 s), then slams in: 1.45 → 0.92 → 1.04 → 1
                initial: { y: -300, rotate: -240, scale: 0.5, opacity: 0 },
                animate: {
                  y: [-300, 0, 0, 0, 0],
                  rotate: [-240, 0, 0, 0, 0],
                  scale: [0.5, 1.45, 0.92, 1.04, 1],
                  opacity: [0, 1, 1, 1, 1],
                },
                transition: { duration: 0.75, times: [0, 0.56, 0.72, 0.86, 1], ease: "easeOut" },
              })}
        >
          <Relic
            tier={relic.tier}
            skillName={relic.skillName}
            primaryAttribute={relic.primaryAttribute}
            iconKey={relic.icon}
            size={96}
          />
        </motion.div>
        <motion.p
          className={styles.text}
          data-testid="relic-reward-text"
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: reduce ? 0 : 0.6 }}
        >
          {text}
        </motion.p>
        {voice && (
          <p className={styles.voice} data-testid="relic-reward-voice">
            {voice}
          </p>
        )}
        <Button autoFocus onClick={onNext} data-testid="relic-reward-next">
          Дальше
        </Button>
      </div>
      <ImpactLayer ref={impact} />
    </div>
  );
}

/** The attributes whose value went up with this credit: a rune and «Сила 11 → 12» each, soft (no hit) */
function AttributeReward({
  reward,
  onNext,
}: {
  reward: Extract<Reward, { kind: "attributes" }>;
  onNext: () => void;
}) {
  const reduce = useReducedMotion() ?? false;
  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="attribute-reward-title"
      data-testid="attribute-reward"
    >
      <div className={styles.content}>
        <p id="attribute-reward-title" className={styles.label}>
          {reward.growth.length > 1 ? "Характеристики выросли" : "Характеристика выросла"}
        </p>
        <ul className={styles.attrList}>
          {reward.growth.map((g, i) => (
            <motion.li
              key={g.attribute}
              className={styles.attrRow}
              data-testid="attribute-reward-row"
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: reduce ? 0 : 0.1 + i * 0.12 }}
            >
              <AttributeRune attribute={g.attribute} value={g.to} size={32} />
              <span>
                {ATTRIBUTE_LABELS_RU[g.attribute]} {g.from} →{" "}
                <strong style={{ color: ATTRIBUTE_COLORS[g.attribute] }}>{g.to}</strong>
              </span>
            </motion.li>
          ))}
        </ul>
        <Button autoFocus onClick={onNext} data-testid="attribute-reward-next">
          Дальше
        </Button>
      </div>
    </div>
  );
}
