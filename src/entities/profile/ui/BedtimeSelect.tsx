import { useId } from "react";

import {
  BEDTIME_OPTIONS,
  type BedtimeChoice,
  dayStartExplanation,
  isBedtimeChoice,
} from "../model/bedtime";

interface BedtimeSelectProps {
  value: BedtimeChoice;
  onChange: (choice: BedtimeChoice) => void;
  disabled?: boolean;
  classNames?: {
    label?: string | undefined;
    select?: string | undefined;
    hint?: string | undefined;
  };
}

/** «Во сколько ты обычно ложишься спать?» + the explanation (settings «Мой день», onboarding) */
export function BedtimeSelect({
  value,
  onChange,
  disabled = false,
  classNames,
}: BedtimeSelectProps) {
  const selectId = useId();
  return (
    <>
      <label htmlFor={selectId} className={classNames?.label}>
        Во сколько ты обычно ложишься спать?
      </label>
      <select
        id={selectId}
        className={classNames?.select}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          if (isBedtimeChoice(e.target.value)) onChange(e.target.value);
        }}
        data-testid="bedtime-select"
      >
        {BEDTIME_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <p className={classNames?.hint} data-testid="bedtime-hint">
        {dayStartExplanation(value)}
      </p>
    </>
  );
}
