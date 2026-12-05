import { SKILL_NAME_ERROR_MESSAGES } from "@/entities/character/model/skillName";
import type { SkillView } from "@/entities/character/model/skillPresentation";
import {
  type ApplyDayPlanResult,
  DAY_PLAN_LIMITS,
  type DayPlanError,
  formatDuration,
  type TimedEntry,
} from "@/entities/daily-plan/model/aiDayPlan";
import { dayLabel, shortDate } from "@/shared/lib/dayLabel";
import { addDays } from "@/shared/lib/userDay";
import { Button } from "@/shared/ui/Button/ui/Button";
import { Loading } from "@/shared/ui/Loading/ui/Loading";

import { appendSuggestion, suggestionLine } from "../model/planSuggestions";
import { useAiDayPlan } from "../model/useAiDayPlan";
import styles from "./AiDayPlan.module.scss";
import { PlanItemCard } from "./PlanItemCard";

interface AiDayPlanProps {
  planDate: string;
  /** the user's today — for the «Сегодня / Завтра» group titles */
  today: string;
  /** the user's day boundary ("HH:MM") */
  dayStartTime: string;
  skills: SkillView[];
  existingQuests: ReadonlyArray<TimedEntry>;
  onApplied: (result: ApplyDayPlanResult) => void | Promise<void>;
  /** scroll to / open the manual quest form */
  onManual: () => void;
  /** the input title (default «Опиши план на день»); the first plan after onboarding asks «Что у тебя сегодня?» */
  heading?: string;
  /** quick lines from the onboarding goals: a tap appends «{goal} 30 мин» to the text */
  suggestions?: readonly string[];
  /** «Пропустить» under the button (the first plan) */
  onSkip?: () => void;
}

function ErrorBanner({
  error,
  onRetry,
  onManual,
  onDismiss,
}: {
  error: DayPlanError;
  onRetry: (() => void) | null;
  onManual: () => void;
  onDismiss: () => void;
}) {
  let title: string;
  let text: string | null;
  let manual = false;
  switch (error.code) {
    case "RATE_LIMIT":
      title = "Лимит разборов плана на сегодня исчерпан";
      text = "Добавь квесты вручную — форма ниже.";
      manual = true;
      onRetry = null;
      break;
    case "AI_TIMEOUT":
    case "AI_INVALID_OUTPUT":
    case "AI_ERROR":
      title = "Не удалось составить план";
      text = "Попробуй ещё раз или добавь квесты вручную.";
      manual = true;
      break;
    case "NETWORK":
      title = "Нет сети";
      text = "Черновик сохранён — повтори, когда появится соединение.";
      break;
    case "PLAN_HOURS_LIMIT": {
      const total = error.details?.totalMinutes;
      const existing = error.details?.existingMinutes;
      const date = error.details?.date;
      const onDate = typeof date === "string" ? ` на ${shortDate(date)}` : "";
      title = `В плане${onDate} получается ${typeof total === "number" ? formatDuration(total) : "больше 16 ч"} — максимум ${DAY_PLAN_LIMITS.planMinutesMax / 60} ч`;
      text = `${typeof existing === "number" && existing > 0 ? `Уже запланировано: ${formatDuration(existing)}. ` : ""}Сократи длительность или выключи часть пунктов.`;
      onRetry = null;
      break;
    }
    case "INVALID_SKILL_NAME":
    case "NAME_NOT_ALLOWED":
      title = SKILL_NAME_ERROR_MESSAGES[error.code];
      text = "Исправь название нового навыка в карточке и подтверди ещё раз.";
      onRetry = null;
      break;
    case "INVALID_INPUT":
      title = "Проверь текст";
      text = error.message;
      onRetry = null;
      break;
    default:
      title = "Не удалось сохранить план";
      text = `Код ошибки: ${error.code}`;
  }
  return (
    <div className={styles.errorBanner} role="alert" data-error-code={error.code}>
      <p className={styles.errorTitle}>{title}</p>
      {text && <p className={styles.errorText}>{text}</p>}
      <div className={styles.errorActions}>
        {onRetry && (
          <Button size="sm" onClick={onRetry}>
            Повторить
          </Button>
        )}
        {manual && (
          <button type="button" className={styles.linkButton} onClick={onManual}>
            Добавить вручную
          </button>
        )}
        <button type="button" className={styles.linkButton} onClick={onDismiss}>
          Скрыть
        </button>
      </div>
    </div>
  );
}

/** Morning plan: free text → AI parse → editable preview → apply_day_plan (quests with time on the date) */
export function AiDayPlan({
  planDate,
  today,
  dayStartTime,
  skills,
  existingQuests,
  onApplied,
  onManual,
  heading = "Опиши план на день",
  suggestions = [],
  onSkip,
}: AiDayPlanProps) {
  const flow = useAiDayPlan({ planDate, dayStartTime, existingQuests, onApplied });

  if (flow.phase === "parsing") {
    return (
      <section className={styles.section}>
        <div className={styles.center}>
          <Loading label="Составляю план…" />
        </div>
      </section>
    );
  }

  if (flow.phase === "input") {
    const length = flow.text.trim().length;
    return (
      <section className={styles.section} aria-label="План текстом">
        <label className={styles.sectionTitle} htmlFor="ai-day-plan-text">
          {heading}
        </label>
        {flow.error && (
          <ErrorBanner
            error={flow.error}
            onRetry={() => void flow.parse()}
            onManual={onManual}
            onDismiss={flow.dismissError}
          />
        )}
        <textarea
          id="ai-day-plan-text"
          className={styles.textarea}
          value={flow.text}
          onChange={(e) => flow.setText(e.target.value)}
          maxLength={DAY_PLAN_LIMITS.textMax}
          placeholder="Например: в 7 пробежка 30 минут, потом работа до 6, вечером английский и купить продукты."
          data-testid="day-plan-text"
        />
        {suggestions.length > 0 && (
          <div className={styles.chips} data-testid="plan-suggestions">
            {suggestions
              .filter((g) => !flow.text.toLowerCase().includes(g.toLowerCase()))
              .map((goal) => (
                <button
                  key={goal}
                  type="button"
                  className={styles.chip}
                  onClick={() => flow.setText(appendSuggestion(flow.text, goal))}
                >
                  + {suggestionLine(goal)}
                </button>
              ))}
          </div>
        )}
        <p className={styles.counter}>
          {length}/{DAY_PLAN_LIMITS.textMax} · черновик сохраняется автоматически
        </p>
        <Button
          fullWidth
          onClick={() => void flow.parse()}
          disabled={!flow.canParse}
          data-testid="parse-plan-btn"
        >
          ✦ Составить план
        </Button>
        {onSkip && (
          <button
            type="button"
            className={styles.linkButton}
            onClick={onSkip}
            data-testid="plan-skip"
          >
            Пропустить
          </button>
        )}
      </section>
    );
  }

  // preview / applying
  const applying = flow.phase === "applying";
  const nextDate = addDays(planDate, 1);
  const planGroup = { date: planDate, label: dayLabel(planDate, today) };
  const nextGroup = { date: nextDate, label: dayLabel(nextDate, today) };
  const shortOf = (g: { label: string }) => g.label.split(",")[0]!.toLowerCase();
  const groups = [
    { ...planGroup, other: { date: nextDate, short: shortOf(nextGroup) } },
    { ...nextGroup, other: { date: planDate, short: shortOf(planGroup) } },
  ];
  return (
    <section className={styles.section} aria-label="Предпросмотр плана">
      <h2 className={styles.sectionTitle}>Проверь план</h2>
      <p className={styles.subtitle}>
        Поправь время, длительность и навыки. В план попадут только отмеченные пункты.
      </p>

      {flow.items.length === 0 ? (
        <p className={styles.empty}>
          В тексте не нашлось пунктов плана. Допиши текст или добавь квест вручную.
        </p>
      ) : (
        groups.map((group) => {
          const entries = flow.items
            .map((item, i) => ({ item, i }))
            .filter(({ item }) => item.date === group.date);
          if (entries.length === 0) return null;
          return (
            <div
              key={group.date}
              className={styles.dateGroup}
              data-testid={`plan-group-${group.date}`}
            >
              <h3 className={styles.groupTitle}>{group.label}</h3>
              <div className={styles.cards}>
                {entries.map(({ item, i }) => (
                  <div key={item.key} className={styles.cardWrap}>
                    <PlanItemCard
                      item={item}
                      skills={skills}
                      overlapsWith={flow.overlaps.get(item.key)}
                      invalidMessage={flow.invalid[i] ?? null}
                      onChange={(patch) => flow.updateItem(item.key, patch)}
                      onTimeCommitted={flow.resort}
                    />
                    <button
                      type="button"
                      className={styles.moveButton}
                      onClick={() => flow.moveToDate(item.key, group.other.date)}
                      disabled={applying}
                      data-testid="move-item-btn"
                    >
                      {group.date === planDate
                        ? `→ на ${group.other.short}`
                        : `← на ${group.other.short}`}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        })
      )}

      <footer className={styles.summary}>
        {/* errors of «Добавить в план» show next to the button the user just pressed */}
        {flow.error && (
          <ErrorBanner
            error={flow.error}
            onRetry={flow.error.code === "NETWORK" ? () => void flow.confirm() : null}
            onManual={onManual}
            onDismiss={flow.dismissError}
          />
        )}
        <p className={styles.summaryLine} data-testid="plan-summary">
          {flow.enabledCount} {pluralItems(flow.enabledCount)} · {formatDuration(flow.minutes)}
        </p>
        <Button
          fullWidth
          size="lg"
          onClick={() => void flow.confirm()}
          disabled={!flow.canConfirm || applying}
          data-testid="apply-plan-btn"
        >
          {applying ? "Добавляю…" : "Добавить в план"}
        </Button>
        <button
          type="button"
          className={styles.linkButton}
          onClick={flow.backToText}
          disabled={applying}
        >
          ← Изменить текст
        </button>
      </footer>
    </section>
  );
}

function pluralItems(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "пункт";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "пункта";
  return "пунктов";
}
