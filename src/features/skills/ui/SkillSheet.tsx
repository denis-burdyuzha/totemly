import { useState } from "react";

import { ATTRIBUTE_COLORS, ATTRIBUTE_LABELS_RU } from "@/entities/character/model/aspect";
import { isNativeSkill, NATIVE_BONUS_PERCENT } from "@/entities/character/model/classMeta";
import type { SkillGain } from "@/entities/character/model/gainsTypes";
import { relicProgressText, type RelicTier } from "@/entities/character/model/relics";
import { SKILL_FORM_DOT_COLOR, skillFormStatus } from "@/entities/character/model/skillForm";
import { getSkillColor, type SkillView } from "@/entities/character/model/skillPresentation";
import type { AttributeKey, CharacterClassId } from "@/entities/character/model/types";
import { AttributeRune } from "@/entities/character/ui/AttributeRuneRing";
import { Relic } from "@/entities/character/ui/Relic";
import { SkillIcon } from "@/entities/character/ui/SkillBadge";
import { SKILL_ICON_OPTIONS } from "@/shared/config/skillIcons";
import { useNotifications } from "@/shared/lib/notifications/context";
import { Button } from "@/shared/ui/Button/ui/Button";
import { Drawer } from "@/shared/ui/Drawer/ui/Drawer";
import { Input } from "@/shared/ui/Input/ui/Input";

import { skillErrorMessage } from "../model/skillErrors";
import { formatTotalHours, lastPracticeLabel, lastSevenDays } from "../model/skillSheetView";
import { useSkillEdit } from "../model/useSkillEdit";
import styles from "./SkillSheet.module.scss";

export const FORM_EXPLANATION =
  "Форма показывает, как давно ты занимался. После 3 дней перерыва она снижается (не ниже 20%) и немного уменьшает опыт за новые занятия. Позанимайся — и она вернётся. Накопленный уровень не теряется никогда.";

interface Props {
  skill: SkillView | null;
  characterId: string | undefined;
  relic: { tier: 0 | RelicTier; hours: number } | undefined;
  gain: SkillGain | undefined;
  attributeValues: Partial<Record<AttributeKey, number>>;
  today: string;
  dayStartTime: string;
  /** the character's class — the «Родной +10%» mark (docs/ai-context/classes.md) */
  classId?: CharacterClassId | null;
  onClose: () => void;
}

type Mode = "view" | "rename" | "icon";

/** The bottom sheet of a skill: level, form, relic, attributes, 7-day chart, last practice, rename / icon */
export function SkillSheet({
  skill,
  characterId,
  relic,
  gain,
  attributeValues,
  today,
  dayStartTime,
  classId = null,
  onClose,
}: Props) {
  return (
    <Drawer open={skill !== null} onClose={onClose} title="Навык" side="bottom">
      {skill && (
        // keyed by the skill: the edit state never leaks to another skill
        <SkillSheetBody
          key={skill.id}
          skill={skill}
          characterId={characterId}
          relic={relic}
          gain={gain}
          attributeValues={attributeValues}
          today={today}
          dayStartTime={dayStartTime}
          classId={classId}
        />
      )}
    </Drawer>
  );
}

function SkillSheetBody({
  skill,
  characterId,
  relic,
  gain,
  attributeValues,
  today,
  dayStartTime,
  classId,
}: Omit<Props, "skill" | "onClose"> & { skill: SkillView }) {
  const { notify } = useNotifications();
  const { rename, setIcon } = useSkillEdit(characterId);
  const [mode, setMode] = useState<Mode>("view");
  const [name, setName] = useState(skill.name);
  const [error, setError] = useState<string | null>(null);

  const form = skillFormStatus(skill.form);
  const color = getSkillColor(skill.primaryAttribute);
  const days = lastSevenDays(today);
  const week = gain?.week ?? Array.from({ length: 7 }, () => 0);
  const max = Math.max(0.5, ...week);

  async function saveName() {
    setError(null);
    try {
      await rename.mutateAsync({ skillId: skill.id, name });
      notify("Название изменено", "success");
      setMode("view");
    } catch (err) {
      setError(skillErrorMessage(err));
    }
  }

  async function pickIcon(key: string) {
    setError(null);
    try {
      await setIcon.mutateAsync({ skillId: skill.id, icon: key });
      notify("Иконка изменена", "success");
      setMode("view");
    } catch (err) {
      setError(skillErrorMessage(err));
    }
  }

  return (
    <div className={styles.sheet} data-testid="skill-sheet">
      <header className={styles.head}>
        <SkillIcon
          name={skill.name}
          primaryAttribute={skill.primaryAttribute}
          iconKey={skill.iconKey}
          form={skill.form}
          size={56}
          iconSize={32}
        />
        <div className={styles.headText}>
          <h3 className={styles.name} data-testid="skill-sheet-name">
            {skill.name}
          </h3>
          <p className={styles.meta}>
            Уровень {skill.level} · {skill.rank}
          </p>
          <p className={styles.meta}>Всего {formatTotalHours(skill.totalHours ?? 0)}</p>
          {isNativeSkill(classId, skill.attributes) && (
            <span
              className={styles.native}
              title="Характеристика навыка — родная для твоего класса: навык получает больше опыта"
              data-testid="skill-sheet-native"
            >
              Родной +{NATIVE_BONUS_PERCENT}%
            </span>
          )}
        </div>
      </header>

      <section className={styles.block}>
        <h4 className={styles.blockTitle}>Форма</h4>
        <p className={styles.formLine} data-testid="skill-sheet-form">
          <span
            className={styles.dot}
            style={{ background: SKILL_FORM_DOT_COLOR[form.tone] }}
            aria-hidden="true"
          />
          <strong>{form.label}</strong>
          <span className={styles.percent}>{skill.form}%</span>
        </p>
        <p className={styles.note}>{FORM_EXPLANATION}</p>
      </section>

      {relic && (
        <section className={styles.block}>
          <h4 className={styles.blockTitle}>Реликвия</h4>
          <div className={styles.relicRow}>
            <Relic
              tier={relic.tier}
              skillName={skill.name}
              primaryAttribute={skill.primaryAttribute}
              iconKey={skill.iconKey}
              size={44}
            />
            <span className={styles.relicText} data-testid="skill-sheet-relic">
              {relicProgressText(relic.hours, relic.tier)}
            </span>
          </div>
        </section>
      )}

      {skill.attributes.length > 0 && (
        <section className={styles.block}>
          <h4 className={styles.blockTitle}>Характеристики</h4>
          <ul className={styles.attrList}>
            {skill.attributes.map((a, i) => (
              <li key={a} className={styles.attrItem}>
                <AttributeRune attribute={a} value={attributeValues[a] ?? 1} size={24} />
                <span className={styles.attrName} style={{ color: ATTRIBUTE_COLORS[a] }}>
                  {ATTRIBUTE_LABELS_RU[a]}
                </span>
                <span className={styles.attrShare}>{i === 0 ? "100% часов" : "50% часов"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.block}>
        <h4 className={styles.blockTitle}>Часы за 7 дней</h4>
        <div className={styles.chart} data-testid="skill-sheet-chart">
          {days.map((d, i) => {
            const h = week[i] ?? 0;
            return (
              <div key={d.date} className={styles.barCol}>
                <span className={styles.barValue}>
                  {h > 0 ? formatTotalHours(h).replace(" ч", "") : ""}
                </span>
                <span className={styles.barTrack}>
                  <span
                    className={styles.bar}
                    style={{
                      height: `${h > 0 ? Math.max(6, (h / max) * 100) : 0}%`,
                      background: color,
                    }}
                  />
                </span>
                <span className={styles.barLabel}>{d.weekday}</span>
              </div>
            );
          })}
        </div>
      </section>

      <p className={styles.last} data-testid="skill-sheet-last">
        Последнее занятие: {lastPracticeLabel(skill.lastPracticedAt, today, dayStartTime)}
      </p>

      {mode === "view" && (
        <div className={styles.actions}>
          <Button
            variant="secondary"
            onClick={() => {
              setName(skill.name);
              setError(null);
              setMode("rename");
            }}
            data-testid="skill-rename"
          >
            Переименовать
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setError(null);
              setMode("icon");
            }}
            data-testid="skill-change-icon"
          >
            Сменить иконку
          </Button>
        </div>
      )}

      {mode === "rename" && (
        <form
          className={styles.edit}
          onSubmit={(e) => {
            e.preventDefault();
            void saveName();
          }}
        >
          <Input
            id="skill-name"
            label="Новое название"
            value={name}
            maxLength={40}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            {...(error ? { error } : {})}
            data-testid="skill-name-input"
          />
          <p className={styles.note}>
            Старое название останется синонимом: отчёт и план по-прежнему его узнают.
          </p>
          <div className={styles.actions}>
            <Button variant="secondary" type="button" onClick={() => setMode("view")}>
              Отмена
            </Button>
            <Button type="submit" disabled={rename.isPending} data-testid="skill-name-save">
              Сохранить
            </Button>
          </div>
        </form>
      )}

      {mode === "icon" && (
        <div className={styles.edit}>
          <ul className={styles.iconGrid} aria-label="Иконка навыка" data-testid="skill-icon-grid">
            {SKILL_ICON_OPTIONS.map(({ key, label, Icon }) => (
              <li key={key}>
                <button
                  type="button"
                  className={skill.iconKey === key ? styles.iconBtnActive : styles.iconBtn}
                  aria-label={label}
                  title={label}
                  disabled={setIcon.isPending}
                  onClick={() => void pickIcon(key)}
                  data-testid={`skill-icon-${key}`}
                >
                  <Icon size={22} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          {error && <p className={styles.error}>{error}</p>}
          <Button variant="secondary" type="button" onClick={() => setMode("view")}>
            Назад
          </Button>
        </div>
      )}
    </div>
  );
}
