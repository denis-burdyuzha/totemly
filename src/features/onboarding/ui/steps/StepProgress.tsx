import styles from "../Onboarding.module.scss";

interface StepProgressProps {
  /** 1-based */
  current: number;
  total: number;
  onBack?: () => void;
}

/** «Шаг 2 из 4» + dots + «Назад» */
export function StepProgress({ current, total, onBack }: StepProgressProps) {
  return (
    <div className={styles.progress}>
      <div className={styles.dots} aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i < current ? `${styles.dot} ${styles.dotOn}` : styles.dot} />
        ))}
      </div>
      <span>
        Шаг {current} из {total}
      </span>
      {onBack && (
        <button type="button" className={styles.back} onClick={onBack}>
          ← Назад
        </button>
      )}
    </div>
  );
}
