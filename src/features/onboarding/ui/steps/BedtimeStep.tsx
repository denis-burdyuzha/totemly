import { useState } from "react";

import {
  type BedtimeChoice,
  dayStartToBedtime,
  DEFAULT_DAY_START,
} from "@/entities/profile/model/bedtime";
import { loadBedtimeChoice } from "@/entities/profile/model/bedtimeChoice";
import { BedtimeSelect } from "@/entities/profile/ui/BedtimeSelect";
import { Button } from "@/shared/ui/Button/ui/Button";

import styles from "../Onboarding.module.scss";

interface BedtimeStepProps {
  busy: boolean;
  error: string | null;
  onFinish: (choice: BedtimeChoice) => void;
}

/** The last step before the character is created: when does the user's day end */
export function BedtimeStep({ busy, error, onFinish }: BedtimeStepProps) {
  const [choice, setChoice] = useState<BedtimeChoice>(() =>
    dayStartToBedtime(DEFAULT_DAY_START, loadBedtimeChoice()),
  );
  return (
    <div className={styles.step} data-testid="onboarding-bedtime">
      <h2 className={styles.title}>Последний вопрос</h2>
      <p className={styles.subtitle}>
        Так поздние дела попадут в нужный день. Поменять можно в настройках.
      </p>
      <div className={styles.form}>
        <BedtimeSelect
          value={choice}
          onChange={setChoice}
          disabled={busy}
          classNames={{ label: styles.label, select: styles.select, hint: styles.hint }}
        />
      </div>
      {error && <p className={styles.error}>{error}</p>}
      <Button size="lg" fullWidth onClick={() => onFinish(choice)} disabled={busy}>
        {busy ? "Создаём героя…" : "Готово"}
      </Button>
    </div>
  );
}
