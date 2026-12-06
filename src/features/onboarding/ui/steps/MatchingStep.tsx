import styles from "../Onboarding.module.scss";

/** «Ищем твой тотем…» — shown at least 1.2 s while onboarding-classify answers */
export function MatchingStep() {
  return (
    <div
      className={`${styles.step} ${styles.center} ${styles.matching}`}
      role="status"
      aria-live="polite"
      data-testid="onboarding-matching"
    >
      <div className={styles.pulse} aria-hidden="true" />
      <h2 className={styles.title}>Ищем твой тотем…</h2>
    </div>
  );
}
