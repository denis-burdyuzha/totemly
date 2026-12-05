import { useId } from "react";

import { Button } from "@/shared/ui/Button/ui/Button";

import styles from "../Onboarding.module.scss";

export const TEXT_MAX = 600;

interface TextStepProps {
  value: string;
  onChange: (text: string) => void;
  onNext: () => void;
  onSkip: () => void;
}

export function TextStep({ value, onChange, onNext, onSkip }: TextStepProps) {
  const id = useId();
  return (
    <div className={styles.step} data-testid="onboarding-text">
      <label htmlFor={id} className={styles.title}>
        Расскажи в паре фраз: чем ты живёшь и чего хочешь в ближайшие месяцы?
      </label>
      <textarea
        id={id}
        className={styles.textarea}
        value={value}
        maxLength={TEXT_MAX}
        placeholder="Работаю программистом, хочу выучить английский и вернуться в зал"
        onChange={(e) => onChange(e.target.value)}
      />
      <p className={styles.hint}>
        Ответ нужен только чтобы подобрать класс и цели — мы его не храним. {value.length}/
        {TEXT_MAX}
      </p>
      <div className={styles.row}>
        <Button variant="secondary" size="lg" onClick={onSkip}>
          Пропустить
        </Button>
        <Button size="lg" onClick={onNext} disabled={!value.trim()}>
          Дальше
        </Button>
      </div>
    </div>
  );
}
