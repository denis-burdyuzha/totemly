import { supabase } from "@/shared/api/supabase/client";

import type { CharacterSkill } from "../model/characterSkillTypes";
import { type CharacterSnapshot, mapSnapshotRow } from "../model/characterSnapshotTypes";
import type { Character, CharacterAttribute, DailyState, XpEvent } from "../model/characterTypes";
import { mapRecentGains, type RecentGains } from "../model/gainsTypes";
import { mapRelicProgress, type SkillRelicProgress } from "../model/relics";
import { mapStreak, type Streak } from "../model/streakTypes";

export const characterRepository = {
  /**
   * Returns the character owned by the given Supabase auth user,
   * or null if onboarding hasn't been completed yet.
   */
  async getCurrentCharacter(userId: string): Promise<Character | null> {
    const { data, error } = await supabase
      .from("characters")
      .select("id, profile_id, name, class, level, total_xp, created_at, class_changed_at")
      .eq("profile_id", userId)
      .maybeSingle();

    if (error && error.code !== "PGRST116") {
      throw new Error(error.message);
    }

    if (!data) return null;

    return {
      id: data.id,
      profileId: data.profile_id,
      name: data.name,
      class: (data.class as Character["class"]) ?? null,
      level: data.level,
      totalXp: data.total_xp,
      createdAt: data.created_at,
      classChangedAt: data.class_changed_at,
    };
  },

  /** change_class: once, in the first 7 days (CLASS_CHANGE_EXPIRED, CLASS_ALREADY_CHANGED, INVALID_CLASS) */
  async changeClass(classId: string): Promise<void> {
    const { error } = await supabase.rpc("change_class", { p_class: classId });
    if (error) throw new Error(error.message);
  },

  /**
   * Returns all attribute definitions combined with character attribute values.
   * Fully data-driven: if a new attribute definition is added to DB, it will appear automatically.
   */
  async getCharacterAttributes(characterId: string): Promise<CharacterAttribute[]> {
    const [{ data: defs, error: defsErr }, { data: userAttrs, error: userAttrsErr }] =
      await Promise.all([
        supabase.from("attribute_definitions").select("id, code, name, description"),
        supabase
          .from("character_attributes")
          .select("id, attribute_id, value, hours")
          .eq("character_id", characterId),
      ]);

    if (defsErr) throw new Error(defsErr.message);
    if (userAttrsErr) throw new Error(userAttrsErr.message);

    const userAttrMap = new Map((userAttrs ?? []).map((a) => [a.attribute_id, a]));

    return (defs ?? []).map((def) => {
      const userAttr = userAttrMap.get(def.id);
      return {
        id: userAttr?.id ?? def.id,
        attributeId: def.id,
        code: def.code,
        name: def.name,
        description: def.description ?? "",
        value: userAttr?.value ?? 1,
        hours: Number(userAttr?.hours ?? 0),
      };
    });
  },

  /**
   * Returns today's daily state for the character, or null if none exists yet.
   */
  async getDayState(characterId: string, date: string): Promise<DailyState | null> {
    const today = date; // YYYY-MM-DD, the user's day

    const { data, error } = await supabase
      .from("daily_states")
      .select("id, date, energy, mood, fatigue, focus")
      .eq("character_id", characterId)
      .eq("date", today)
      .maybeSingle();

    if (error && error.code !== "PGRST116") {
      throw new Error(error.message);
    }

    if (!data) return null;

    return {
      id: data.id,
      date: data.date,
      energy: data.energy,
      mood: data.mood,
      fatigue: data.fatigue,
      focus: data.focus,
    };
  },

  /**
   * One page of XP transactions of a character (newest first) with the linked report event details:
   * `limit` rows starting at `offset`. RLS: only the owner's rows.
   */
  async getXpEventsPage(characterId: string, offset: number, limit: number): Promise<XpEvent[]> {
    const { data, error } = await supabase
      .from("xp_transactions")
      .select("id, amount, reason, created_at, report_events(type, description)")
      .eq("character_id", characterId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []).map((row) => {
      const event = Array.isArray(row.report_events) ? row.report_events[0] : row.report_events;

      return {
        id: row.id,
        amount: row.amount,
        reason: row.reason,
        createdAt: row.created_at,
        eventType: event?.type ?? null,
        eventDescription: event?.description ?? null,
      };
    });
  },

  /**
   * Returns all user-defined skills for a character from character_skills table.
   * Skills are sorted by total_xp descending (highest first).
   */
  async getCharacterSkills(characterId: string): Promise<CharacterSkill[]> {
    const { data, error } = await supabase
      .from("character_skills")
      .select(
        "id, character_id, name, total_hours, total_xp, last_practiced_at, created_at, primary_attribute_id, secondary_attribute_id, aliases, icon",
      )
      .eq("character_id", characterId)
      .order("total_xp", { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []).map((row) => ({
      id: row.id,
      characterId: row.character_id,
      name: row.name,
      totalHours: Number(row.total_hours),
      totalXp: row.total_xp,
      lastPracticedAt: row.last_practiced_at,
      createdAt: row.created_at,
      primaryAttributeId: row.primary_attribute_id,
      secondaryAttributeId: row.secondary_attribute_id,
      aliases: row.aliases ?? [],
      icon: row.icon,
    }));
  },

  /**
   * Renames the signed-in user's character (RPC rename_character: the server checks the rules and banned words —
   * INVALID_NAME / NAME_NOT_ALLOWED). Returns the stored (trimmed) name.
   */
  async renameCharacter(name: string): Promise<string> {
    const { data, error } = await supabase.rpc("rename_character", { p_name: name });
    if (error) throw new Error(error.message);
    return (data as { name: string }).name;
  },

  /** Every skill of the caller with its highest relic and the next threshold (RPC get_my_relics) */
  async getMyRelics(): Promise<SkillRelicProgress[]> {
    const { data, error } = await supabase.rpc("get_my_relics");
    if (error) throw new Error(error.message);
    return mapRelicProgress(data);
  },

  /** The caller's daily streak (RPC get_my_streak; the server counts by the user's day and the weekly freeze) */
  async getMyStreak(): Promise<Streak> {
    const { data, error } = await supabase.rpc("get_my_streak");
    if (error) throw new Error(error.message);
    return mapStreak(data);
  },

  /** Renames a skill (RPC rename_skill; the old name becomes an alias). Errors: SKILL_EXISTS, INVALID_SKILL_NAME … */
  async renameSkill(skillId: string, name: string): Promise<void> {
    const { error } = await supabase.rpc("rename_skill", { p_skill_id: skillId, p_name: name });
    if (error) throw new Error(error.message);
  },

  /** Sets a skill's icon to a key of the shared list (RPC set_skill_icon) */
  async setSkillIcon(skillId: string, icon: string): Promise<void> {
    const { error } = await supabase.rpc("set_skill_icon", { p_skill_id: skillId, p_icon: icon });
    if (error) throw new Error(error.message);
  },

  /** Hours gained today / yesterday per attribute and skill (RPC get_recent_gains, by the user's days) */
  async getRecentGains(): Promise<RecentGains> {
    const { data, error } = await supabase.rpc("get_recent_gains");
    if (error) throw new Error(error.message);
    return mapRecentGains(data);
  },

  /**
   * Returns the daily snapshots of a character, oldest date first (data for the evolution replay).
   * RLS: only the owner's character returns rows.
   */
  async getCharacterSnapshots(characterId: string): Promise<CharacterSnapshot[]> {
    const { data, error } = await supabase
      .from("character_snapshots")
      .select(
        "snapshot_date, level, tier, total_xp, attributes, aspect, top_skills, skills_count, relics",
      )
      .eq("character_id", characterId)
      .order("snapshot_date", { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []).map(mapSnapshotRow);
  },
};
