import { useMemo } from "react";

import { formAvatarParams } from "../../model/formAvatar";
import { FORM_NAMES } from "../../model/formNames";
import type { CharacterClassId } from "../../model/types";
import { ModularAvatar } from "../ModularAvatar/ModularAvatar";
import styles from "./EvolutionStrip.module.scss";

interface EvolutionStripProps {
  classId: CharacterClassId;
  /** the current form 1..5: up to it — in colour, after it — dark silhouettes */
  currentTier: number;
  /** the caption under the strip; default «Высшая форма — {name}» */
  caption?: string | null;
  size?: number;
}

/** The 5 forms of a class (the class card, the onboarding reveal) */
export function EvolutionStrip({ classId, currentTier, caption, size = 52 }: EvolutionStripProps) {
  const forms = useMemo(
    () => [1, 2, 3, 4, 5].map((tier) => ({ tier, params: formAvatarParams(classId, tier) })),
    [classId],
  );
  const names = FORM_NAMES[classId];
  const text = caption === undefined ? `Высшая форма — ${names[4]}` : caption;

  return (
    <div className={styles.strip} data-testid="evolution-strip">
      <ol className={styles.forms}>
        {forms.map(({ tier, params }) => {
          const reached = tier <= currentTier;
          return (
            <li
              key={tier}
              className={reached ? styles.form : `${styles.form} ${styles.future}`}
              title={names[tier - 1]}
              aria-label={`${names[tier - 1]}${reached ? "" : " — впереди"}`}
              data-reached={reached || undefined}
            >
              <ModularAvatar params={params} size={size} />
            </li>
          );
        })}
      </ol>
      {text && <p className={styles.caption}>{text}</p>}
    </div>
  );
}
