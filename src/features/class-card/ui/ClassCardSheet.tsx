import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { characterRepository } from "@/entities/character/api/characterRepository";
import { ATTRIBUTE_LABELS_RU } from "@/entities/character/model/aspect";
import type { AvatarParams } from "@/entities/character/model/avatarTypes";
import type { Character } from "@/entities/character/model/characterTypes";
import { characterClasses } from "@/entities/character/model/classes";
import { CLASS_META, NATIVE_BONUS_PERCENT } from "@/entities/character/model/classMeta";
import { formName } from "@/entities/character/model/formNames";
import type { CharacterClassId } from "@/entities/character/model/types";
import { characterQueryKey } from "@/entities/character/model/useCharacter";
import { AttributeRune } from "@/entities/character/ui/AttributeRuneRing";
import { ClassPickerGrid } from "@/entities/character/ui/ClassPickerGrid/ClassPickerGrid";
import { EvolutionStrip } from "@/entities/character/ui/EvolutionStrip/EvolutionStrip";
import { ModularAvatar } from "@/entities/character/ui/ModularAvatar";
import { assetTierForLevel } from "@/entities/character/ui/ModularAvatar/tierFx";
import { useNotifications } from "@/shared/lib/notifications/context";
import { serverNow } from "@/shared/lib/serverClock";
import { Button } from "@/shared/ui/Button/ui/Button";
import { Drawer } from "@/shared/ui/Drawer/ui/Drawer";

import { classChangeDaysLeft, classChangeErrorMessage } from "../model/classChange";
import styles from "./ClassCardSheet.module.scss";

interface Props {
  open: boolean;
  onClose: () => void;
  character: Character;
  avatarParams: AvatarParams;
  attributeValues: Partial<Record<string, number>>;
}

type Mode = "view" | "pick" | "confirm";

const className = (id: CharacterClassId) => characterClasses.find((c) => c.id === id)?.name ?? id;

/** The class card: the totem, the myth, the 5 forms, the native attributes, the class change (7 days, once) */
export function ClassCardSheet({ open, onClose, character, avatarParams, attributeValues }: Props) {
  const queryClient = useQueryClient();
  const { notify } = useNotifications();
  const [mode, setMode] = useState<Mode>("view");
  const [picked, setPicked] = useState<CharacterClassId | null>(null);
  const [busy, setBusy] = useState(false);
  const classId = character.class;
  if (!classId) return null;

  const meta = CLASS_META[classId];
  const tier = assetTierForLevel(character.level);
  const daysLeft = classChangeDaysLeft(
    character.createdAt,
    character.classChangedAt,
    serverNow().getTime(),
  );

  const close = () => {
    setMode("view");
    setPicked(null);
    onClose();
  };

  const confirm = async () => {
    if (!picked) return;
    setBusy(true);
    try {
      await characterRepository.changeClass(picked);
      await queryClient.invalidateQueries({ queryKey: characterQueryKey(character.profileId) });
      notify(`Теперь ты — ${className(picked)}`, "success");
      close();
    } catch (err) {
      notify(classChangeErrorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer open={open} onClose={close} title="Класс" side="bottom">
      {mode === "view" && (
        <div className={styles.sheet} data-testid="class-card">
          <div className={styles.totem}>
            <ModularAvatar params={avatarParams} size={140} />
          </div>
          <h2 className={styles.title}>
            {className(classId)} · {formName(classId, tier)}
          </h2>
          <p className={styles.myth} data-testid="class-card-myth">
            «{meta.myth}»
          </p>

          <EvolutionStrip classId={classId} currentTier={tier} size={46} />

          <section className={styles.native} data-testid="class-card-native">
            <div className={styles.runes}>
              {meta.nativeAttributes.map((a) => (
                <span key={a} className={styles.rune}>
                  <AttributeRune attribute={a} value={attributeValues[a] ?? 1} size={36} />
                  <span>{ATTRIBUTE_LABELS_RU[a]}</span>
                </span>
              ))}
            </div>
            <p className={styles.nativeText}>
              +{NATIVE_BONUS_PERCENT}% опыта навыкам этих характеристик
            </p>
          </section>

          {daysLeft > 0 && (
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setMode("pick")}
              data-testid="class-change-open"
            >
              Сменить класс (доступно ещё {daysLeft} дн.)
            </Button>
          )}
        </div>
      )}

      {mode === "pick" && (
        <div className={styles.sheet}>
          <p className={styles.hint}>
            Уровень, навыки и характеристики сохранятся — сменятся класс и зверь. Сменить можно один
            раз.
          </p>
          <ClassPickerGrid selected={picked} onSelect={setPicked} disabledId={classId} />
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => setMode("view")}>
              Назад
            </Button>
            <Button
              disabled={!picked}
              onClick={() => setMode("confirm")}
              data-testid="class-change-next"
            >
              Дальше
            </Button>
          </div>
        </div>
      )}

      {mode === "confirm" && picked && (
        <div className={styles.sheet}>
          <p className={styles.confirmText} data-testid="class-change-confirm-text">
            Сменить класс на «{className(picked)}»? Вернуть прежний будет нельзя.
          </p>
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => setMode("pick")} disabled={busy}>
              Назад
            </Button>
            <Button
              onClick={() => void confirm()}
              disabled={busy}
              data-testid="class-change-confirm"
            >
              {busy ? "Меняем…" : "Сменить"}
            </Button>
          </div>
        </div>
      )}
    </Drawer>
  );
}
