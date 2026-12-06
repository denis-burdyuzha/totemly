import { useMemo } from "react";

import { formAvatarParams } from "@/entities/character/model/formAvatar";
import { ModularAvatar } from "@/entities/character/ui/ModularAvatar/ModularAvatar";
import { Button } from "@/shared/ui/Button/ui/Button";

import styles from "../Onboarding.module.scss";

interface WelcomeStepProps {
  onStart: () => void;
  onLogin: () => void;
}

/** Three totem silhouettes: the wolf and the deer at the sides, the fox in the middle */
const TOTEMS = [
  { id: "warrior", size: 84, side: true },
  { id: "explorer", size: 120, side: false },
  { id: "wanderer", size: 84, side: true },
] as const;

export function WelcomeStep({ onStart, onLogin }: WelcomeStepProps) {
  const totems = useMemo(
    () => TOTEMS.map((t) => ({ ...t, params: formAvatarParams(t.id, 3, "welcome") })),
    [],
  );
  return (
    <div className={`${styles.step} ${styles.center}`} data-testid="onboarding-welcome">
      <h1 className={styles.logo}>TOTEMLY</h1>
      <div className={styles.totems} aria-hidden="true">
        {totems.map((t) => (
          <span
            key={t.id}
            className={t.side ? `${styles.totem} ${styles.totemSide}` : styles.totem}
          >
            <ModularAvatar params={t.params} size={t.size} />
          </span>
        ))}
      </div>
      <p className={styles.subtitle}>
        Пиши план и итоги дня обычным текстом — твой зверь-тотем растёт от реальных дел
      </p>
      <div className={styles.actions} style={{ width: "100%" }}>
        <Button size="lg" fullWidth onClick={onStart}>
          Начать
        </Button>
        <button type="button" className={styles.linkButton} onClick={onLogin}>
          У меня уже есть аккаунт
        </button>
      </div>
    </div>
  );
}
