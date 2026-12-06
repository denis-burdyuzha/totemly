import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { profileRepository } from "@/entities/profile/api/profileRepository";
import {
  type BedtimeChoice,
  bedtimeToDayStart,
  dayStartToBedtime,
} from "@/entities/profile/model/bedtime";
import { loadBedtimeChoice, saveBedtimeChoice } from "@/entities/profile/model/bedtimeChoice";
import type { Profile } from "@/entities/profile/model/profileTypes";
import { profileQueryKey } from "@/entities/profile/model/useProfile";
import { BedtimeSelect } from "@/entities/profile/ui/BedtimeSelect";
import { useNotifications } from "@/shared/lib/notifications/context";

import styles from "../SettingsPage.module.scss";
import { SettingsSection } from "./SettingsSection";

/** «Мой день»: the bedtime question that sets profiles.day_start_time */
export function DaySection({ userId, profile }: { userId: string; profile: Profile }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [remembered, setRemembered] = useState(loadBedtimeChoice);
  const { notify } = useNotifications();

  const choice = dayStartToBedtime(profile.dayStartTime, remembered);

  async function change(next: BedtimeChoice) {
    setSaving(true);
    try {
      await profileRepository.updateDayStartTime(userId, bedtimeToDayStart(next));
      saveBedtimeChoice(next);
      setRemembered(next);
      await queryClient.invalidateQueries({ queryKey: profileQueryKey(userId) });
      notify("Сохранено", "success");
    } catch {
      notify("Не удалось сохранить — проверь соединение", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsSection id="day" title="Мой день">
      <BedtimeSelect
        value={choice}
        onChange={(next) => void change(next)}
        disabled={saving}
        classNames={{ label: styles.label, select: styles.select, hint: styles.hint }}
      />
    </SettingsSection>
  );
}
