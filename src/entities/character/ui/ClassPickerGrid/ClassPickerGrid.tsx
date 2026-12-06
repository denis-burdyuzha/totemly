import { useMemo } from "react";

import { characterClasses } from "../../model/classes";
import { CLASS_META, CLASS_ORDER } from "../../model/classMeta";
import { formAvatarParams } from "../../model/formAvatar";
import { FORM_NAMES } from "../../model/formNames";
import type { CharacterClassId } from "../../model/types";
import { ModularAvatar } from "../ModularAvatar/ModularAvatar";
import styles from "./ClassPickerGrid.module.scss";

interface ClassPickerGridProps {
  selected: CharacterClassId | null;
  onSelect: (id: CharacterClassId) => void;
  /** a class that can't be picked (the current one when changing) */
  disabledId?: CharacterClassId | null;
}

/** The 5 totems with their myths — pick a class (onboarding «Хочу другой класс», the class change) */
export function ClassPickerGrid({ selected, onSelect, disabledId = null }: ClassPickerGridProps) {
  const cubs = useMemo(
    () => Object.fromEntries(CLASS_ORDER.map((id) => [id, formAvatarParams(id, 1)])),
    [],
  ) as Record<CharacterClassId, ReturnType<typeof formAvatarParams>>;

  return (
    <ul className={styles.grid} data-testid="class-picker">
      {CLASS_ORDER.map((id) => {
        const meta = CLASS_META[id];
        const name = characterClasses.find((c) => c.id === id)?.name ?? id;
        const isSelected = selected === id;
        return (
          <li key={id}>
            <button
              type="button"
              className={isSelected ? `${styles.card} ${styles.selected}` : styles.card}
              style={{ "--card-accent": meta.accent } as React.CSSProperties}
              onClick={() => onSelect(id)}
              disabled={disabledId === id}
              aria-pressed={isSelected}
              data-testid={`class-option-${id}`}
            >
              <span className={styles.totem} aria-hidden="true">
                <ModularAvatar params={cubs[id]} size={64} />
              </span>
              <span className={styles.body}>
                <span className={styles.name}>
                  {name} <span className={styles.form}>· {FORM_NAMES[id][4]}</span>
                </span>
                <span className={styles.myth}>{meta.myth}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
