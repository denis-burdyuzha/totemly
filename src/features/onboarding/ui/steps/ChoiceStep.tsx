import { useEffect, useRef } from "react";

import styles from "../Onboarding.module.scss";

interface ChoiceStepProps<K extends string> {
  title: string;
  options: Record<K, { label: string }>;
  value: K | null;
  onPick: (key: K) => void;
}

/** A question with big cards; a tap picks and moves on (the parent advances) */
export function ChoiceStep<K extends string>({
  title,
  options,
  value,
  onPick,
}: ChoiceStepProps<K>) {
  const firstRef = useRef<HTMLButtonElement>(null);
  useEffect(() => firstRef.current?.focus({ preventScroll: true }), []);
  const keys = Object.keys(options) as K[];
  return (
    <div className={styles.step} data-testid="onboarding-choice">
      <h2 className={styles.title}>{title}</h2>
      <ul className={styles.choices}>
        {keys.map((key, i) => (
          <li key={key}>
            <button
              ref={i === 0 ? firstRef : undefined}
              type="button"
              className={value === key ? `${styles.choice} ${styles.choiceOn}` : styles.choice}
              aria-pressed={value === key}
              onClick={() => onPick(key)}
              data-testid={`choice-${key}`}
            >
              {options[key].label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
