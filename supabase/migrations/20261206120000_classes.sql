-- Classes mean something (docs/ai-context/classes.md).
-- 1. _class_native_attributes(class) → the 2 native attribute codes (one source with src/entities/character/model/
--    classMeta.ts, a test compares them).
-- 2. Native bonus: skill XP × 1.10 when the skill's primary or secondary attribute is native for the character's
--    class. Character XP, attribute hours and the league don't change. The result carries native_bonus
--    (complete_quest; apply_day_report — per event and in the summary).
-- 3. characters.class_changed_at + change_class(p_class): once, in the first 7 days of the character; the progress
--    stays, the class and the animal change.

CREATE OR REPLACE FUNCTION public._class_native_attributes(p_class TEXT)
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
    SELECT CASE p_class
        WHEN 'warrior'    THEN ARRAY['strength', 'endurance']
        WHEN 'strategist' THEN ARRAY['intelligence', 'focus']
        WHEN 'creator'    THEN ARRAY['creativity', 'discipline']
        WHEN 'explorer'   THEN ARRAY['social', 'intelligence']
        WHEN 'wanderer'   THEN ARRAY['endurance', 'creativity']
        ELSE ARRAY[]::TEXT[]
    END
$$;

REVOKE ALL ON FUNCTION public._class_native_attributes(TEXT) FROM PUBLIC, anon, authenticated;

-- calculate_quest_effects (last: 20261205120000) + the native bonus
-- calculate_quest_effects (last: 20261203140000) + weights instead of +1
CREATE OR REPLACE FUNCTION public.calculate_quest_effects(
    p_skill_id UUID,
    p_hours NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
    c_form_grace_days       CONSTANT INT := 3;
    c_form_decay_per_day    CONSTANT INT := 5;
    c_form_min              CONSTANT INT := 20;

    v_last_practiced        TIMESTAMPTZ;
    v_primary_attr_id       UUID;
    v_secondary_attr_id     UUID;

    v_days_since            INT;
    v_form_percentage       INT;
    v_form_multiplier       NUMERIC;

    v_skill_xp              INT := 0;
    v_character_xp          INT := 0;
    v_attr_changes          JSONB := '[]'::jsonb;
    v_effective_hours       NUMERIC;
    v_class                 TEXT;
    v_native                BOOLEAN := false;
BEGIN
    v_effective_hours := COALESCE(p_hours, 1);

    -- Character XP = p_hours * 10 (rounded)
    v_character_xp := ROUND(v_effective_hours * 10)::INT;

    -- Fetch skill state if skill_id is provided
    IF p_skill_id IS NOT NULL THEN
        SELECT cs.last_practiced_at, cs.primary_attribute_id, cs.secondary_attribute_id, c.class
        INTO v_last_practiced, v_primary_attr_id, v_secondary_attr_id, v_class
        FROM public.character_skills cs
        JOIN public.characters c ON c.id = cs.character_id
        WHERE cs.id = p_skill_id;

        -- (20261206120000) a native attribute of the class (primary or secondary) → skill XP × 1.10
        v_native := EXISTS (
            SELECT 1 FROM public.attribute_definitions ad
            WHERE ad.id IN (v_primary_attr_id, v_secondary_attr_id)
              AND ad.code = ANY (public._class_native_attributes(v_class)));
    END IF;

    -- Calculate Form percentage and Form multiplier
    IF p_skill_id IS NOT NULL THEN
        IF v_last_practiced IS NULL THEN
            v_form_percentage := 100;
        ELSE
            v_days_since := EXTRACT(DAY FROM (public._now() - v_last_practiced))::INT;
            IF v_days_since <= c_form_grace_days THEN
                v_form_percentage := 100;
            ELSE
                v_form_percentage := GREATEST(
                    c_form_min,
                    100 - (v_days_since - c_form_grace_days) * c_form_decay_per_day
                );
            END IF;
        END IF;

        v_form_multiplier :=
            CASE
                WHEN v_form_percentage >= 90 THEN 1.0
                WHEN v_form_percentage >= 70 THEN 0.9
                WHEN v_form_percentage >= 40 THEN 0.75
                ELSE                              0.5
            END;

        -- Skill XP = p_hours * 20 * form_multiplier (rounded)
        v_skill_xp := ROUND(COALESCE(p_hours, 0) * 20 * v_form_multiplier
                            * CASE WHEN v_native THEN 1.10 ELSE 1 END)::INT;
    ELSE
        v_skill_xp := 0;
    END IF;

    -- Attribute changes (20261205120000): {attributeId, weight} — the quest's hours × weight go to the attribute's
    -- hours (primary × 1.0, secondary × 0.5); the value follows _attribute_value_for_hours
    IF v_primary_attr_id IS NOT NULL THEN
        v_attr_changes := v_attr_changes || jsonb_build_array(
            jsonb_build_object('attributeId', v_primary_attr_id, 'weight', 1.0)
        );
    END IF;

    IF v_secondary_attr_id IS NOT NULL AND v_secondary_attr_id <> v_primary_attr_id THEN
        v_attr_changes := v_attr_changes || jsonb_build_array(
            jsonb_build_object('attributeId', v_secondary_attr_id, 'weight', 0.5)
        );
    END IF;

    RETURN jsonb_build_object(
        'characterXp',      v_character_xp,
        'skillXp',          v_skill_xp,
        'attributeChanges', v_attr_changes,
        'nativeBonus',      v_native AND v_skill_xp > 0
    );
END;
$$;

REVOKE ALL ON FUNCTION public.calculate_quest_effects(UUID, NUMERIC) FROM PUBLIC, anon, authenticated;

-- _complete_quest_core (last: 20261205120000) + native_bonus in the result
CREATE OR REPLACE FUNCTION public._complete_quest_core(
    p_character_id UUID,
    p_quest_id     UUID,
    p_skill_id     UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    c_base_xp_multiplier        CONSTANT INT := 10;
    c_skill_base_xp_multiplier  CONSTANT INT := 10;

    v_title             TEXT;
    v_hours             NUMERIC;
    v_plan_date         DATE;
    v_old_total_xp      INT;
    v_old_level         INT;
    v_new_total_xp      INT;
    v_new_level         INT;
    v_lvl               INT;
    v_threshold         INT;
    v_next_threshold    INT;

    v_effects           JSONB;
    v_character_xp_gain INT := 0;
    v_skill_xp_gain     INT := 0;
    v_attr_changes      JSONB := '[]'::jsonb;
    v_attr_elem         JSONB;
    v_attr_id           UUID;
    v_attr_weight       NUMERIC;
    v_attr_hours        NUMERIC;
    v_attr_old          INT;
    v_attr_new          INT;
    v_attr_code         TEXT;
    v_attr_out          JSONB := '[]'::jsonb;
    v_attrs_updated_cnt INT := 0;

    v_skill_old_xp      INT;
    v_skill_new_xp      INT;
    v_skill_level       INT := 0;
    v_new_relics        JSONB := '[]'::jsonb;
    v_native_bonus      BOOLEAN := false;
BEGIN
    SELECT q.title, q.hours, dp.date INTO v_title, v_hours, v_plan_date
    FROM public.quests q
    JOIN public.daily_plans dp ON dp.id = q.daily_plan_id
    WHERE q.id = p_quest_id;

    SELECT total_xp, level INTO v_old_total_xp, v_old_level
    FROM public.characters
    WHERE id = p_character_id;

    -- 1. Mark quest completed
    UPDATE public.quests
    SET status = 'completed'
    WHERE id = p_quest_id;

    -- 2. ONE call to the calculate_quest_effects engine — only for a quest with a skill
    IF p_skill_id IS NOT NULL THEN
        v_effects := public.calculate_quest_effects(p_skill_id, v_hours);

        v_character_xp_gain := COALESCE((v_effects->>'characterXp')::INT, 10);
        v_skill_xp_gain     := COALESCE((v_effects->>'skillXp')::INT, 0);
        v_attr_changes      := COALESCE(v_effects->'attributeChanges', '[]'::jsonb);
        v_native_bonus      := COALESCE((v_effects->>'nativeBonus')::BOOLEAN, false);
    END IF;

    -- 3. Character XP & level
    v_new_total_xp := v_old_total_xp + v_character_xp_gain;
    v_new_level    := 1;
    v_lvl          := 2;
    LOOP
        v_threshold := c_base_xp_multiplier * v_lvl * (v_lvl - 1);
        IF v_threshold <= v_new_total_xp THEN
            v_new_level := v_lvl;
            v_lvl       := v_lvl + 1;
        ELSE
            EXIT;
        END IF;
    END LOOP;
    v_next_threshold := c_base_xp_multiplier * (v_new_level + 1) * v_new_level;

    IF v_character_xp_gain > 0 THEN
        INSERT INTO public.xp_transactions (character_id, amount, reason)
        VALUES (p_character_id, v_character_xp_gain, 'Квест выполнен: ' || v_title);

        UPDATE public.characters
        SET total_xp = v_new_total_xp,
            level    = v_new_level
        WHERE id = p_character_id;
    END IF;

    -- 4. Attributes (20261205120000): hours × weight → the attribute's hours, value = _attribute_value_for_hours;
    --    attributeGained = how many values went up; attributeChanges = {code, hours_added, old_value, new_value}
    FOR v_attr_elem IN SELECT * FROM jsonb_array_elements(v_attr_changes)
    LOOP
        v_attr_id     := (v_attr_elem->>'attributeId')::UUID;
        v_attr_weight := COALESCE((v_attr_elem->>'weight')::NUMERIC, 1.0);
        v_attr_hours  := COALESCE(v_hours, 0) * v_attr_weight;

        IF v_attr_id IS NOT NULL AND v_attr_hours > 0 THEN
            SELECT ca.value INTO v_attr_old
            FROM public.character_attributes ca
            WHERE ca.character_id = p_character_id AND ca.attribute_id = v_attr_id
            FOR UPDATE;

            UPDATE public.character_attributes
            SET hours = hours + v_attr_hours,
                value = public._attribute_value_for_hours(hours + v_attr_hours)
            WHERE character_id = p_character_id
              AND attribute_id = v_attr_id
            RETURNING value INTO v_attr_new;

            SELECT code INTO v_attr_code FROM public.attribute_definitions WHERE id = v_attr_id;
            v_attr_out := v_attr_out || jsonb_build_array(jsonb_build_object(
                'code', v_attr_code, 'hours_added', v_attr_hours,
                'old_value', v_attr_old, 'new_value', v_attr_new));
            IF v_attr_new > v_attr_old THEN
                v_attrs_updated_cnt := v_attrs_updated_cnt + 1;
            END IF;
        END IF;
    END LOOP;

    -- 5. Skill progression
    IF p_skill_id IS NOT NULL THEN
        SELECT total_xp INTO v_skill_old_xp
        FROM public.character_skills
        WHERE id = p_skill_id;

        v_skill_new_xp := COALESCE(v_skill_old_xp, 0) + v_skill_xp_gain;

        v_skill_level := 1;
        v_lvl         := 2;
        LOOP
            v_threshold := c_skill_base_xp_multiplier * v_lvl * (v_lvl - 1);
            IF v_threshold <= v_skill_new_xp THEN
                v_skill_level := v_lvl;
                v_lvl         := v_lvl + 1;
            ELSE
                EXIT;
            END IF;
        END LOOP;

        UPDATE public.character_skills
        SET total_hours       = total_hours + COALESCE(v_hours, 0),
            total_xp          = v_skill_new_xp,
            last_practiced_at = public._now()
        WHERE id = p_skill_id;
    END IF;

    -- 5b. Relics: every hour threshold the skill has crossed and doesn't hold yet (before the snapshot)
    IF p_skill_id IS NOT NULL THEN
        v_new_relics := public._grant_relics(p_character_id, p_skill_id, v_plan_date);
    END IF;

    -- 6. Daily snapshot for the date the credit belongs to (the quest's plan date)
    PERFORM public._upsert_character_snapshot(p_character_id, v_plan_date);

    RETURN jsonb_build_object(
        'success',            true,
        'xpAwarded',          v_character_xp_gain,
        'oldLevel',           v_old_level,
        'newLevel',           v_new_level,
        'nextLevelThreshold', v_next_threshold,
        'attributeGained',    v_attrs_updated_cnt,
        'attributeChanges',   v_attr_out,
        'skillXpGained',      v_skill_xp_gain,
        'skillLevel',         v_skill_level,
        'new_relics',         v_new_relics,
        'native_bonus',       v_native_bonus
    );
END;
$$;

REVOKE ALL ON FUNCTION public._complete_quest_core(UUID, UUID, UUID) FROM PUBLIC, anon, authenticated;

-- apply_day_report (last: 20261205120000) + native_bonus per event and in the summary
CREATE OR REPLACE FUNCTION public.apply_day_report(
    p_report_date DATE,
    p_events      JSONB,
    p_parse_id    UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    c_min_event_hours   CONSTANT NUMERIC := 0.1;
    c_max_event_hours   CONSTANT NUMERIC := 8;
    c_max_day_hours     CONSTANT NUMERIC := 16;
    c_max_events        CONSTANT INT     := 30;
    c_base_xp_multiplier CONSTANT INT    := 10;

    v_user_id          UUID;
    v_character_id     UUID;
    v_old_level        INT;
    v_new_level        INT;
    v_parse            RECORD;
    v_claimed          UUID;
    v_existing         RECORD;
    v_plan_id          UUID;
    v_next_position    INT;

    v_event            JSONB;
    v_hours            NUMERIC;
    v_description      TEXT;
    v_planned_id       UUID;
    v_quest            RECORD;
    v_quest_id         UUID;
    v_skill            RECORD;
    v_skill_id         UUID;
    v_skill_name       TEXT;
    v_core             JSONB;

    v_already_hours    NUMERIC;
    v_new_hours        NUMERIC := 0;

    v_events_out       JSONB := '[]'::jsonb;
    v_new_skills       JSONB := '[]'::jsonb;
    v_xp_total         INT := 0;
    v_attr_total       INT := 0;
    v_attr_changes    JSONB := '[]'::jsonb;
    v_skill_xp_total   INT := 0;
    v_skill_level_max  INT := 0;
    v_new_relics       JSONB := '[]'::jsonb;
    v_result           JSONB;
    v_native_any       BOOLEAN := false;
BEGIN
    -- 1. Auth + character (row lock serialises concurrent applies of the same user)
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION USING MESSAGE = 'NOT_AUTHENTICATED';
    END IF;

    SELECT id, level INTO v_character_id, v_old_level
    FROM public.characters
    WHERE profile_id = v_user_id
    FOR UPDATE;

    IF v_character_id IS NULL THEN
        RAISE EXCEPTION USING MESSAGE = 'CHARACTER_NOT_FOUND';
    END IF;

    -- 2. The parse must be the user's own successful parse for this date
    SELECT id, user_id, report_date, status INTO v_parse
    FROM public.day_report_parses
    WHERE id = p_parse_id;

    IF v_parse.id IS NULL OR v_parse.user_id <> v_user_id OR v_parse.status <> 'ok'
       OR v_parse.report_date <> p_report_date THEN
        RAISE EXCEPTION USING MESSAGE = 'PARSE_NOT_FOUND';
    END IF;

    -- 3. Idempotency: claim the parse; a repeat gets the stored result back
    INSERT INTO public.day_report_applications (parse_id, user_id, report_date)
    VALUES (p_parse_id, v_user_id, p_report_date)
    ON CONFLICT (parse_id) DO NOTHING
    RETURNING parse_id INTO v_claimed;

    IF v_claimed IS NULL THEN
        SELECT user_id, result INTO v_existing
        FROM public.day_report_applications
        WHERE parse_id = p_parse_id;
        IF v_existing.user_id <> v_user_id OR v_existing.result IS NULL THEN
            RAISE EXCEPTION USING MESSAGE = 'PARSE_NOT_FOUND';
        END IF;
        RETURN v_existing.result || jsonb_build_object('replayed', true);
    END IF;

    -- 3b. Only the user's today / yesterday (after the replay branch: a stored result is still returned)
    PERFORM public._assert_date_editable(v_character_id, p_report_date);

    -- 4. Validate the events (shape + per-event hours) and count the hours this apply adds
    IF p_events IS NULL OR jsonb_typeof(p_events) <> 'array'
       OR jsonb_array_length(p_events) > c_max_events THEN
        RAISE EXCEPTION USING MESSAGE = 'INVALID_EVENTS';
    END IF;

    SELECT id INTO v_plan_id
    FROM public.daily_plans
    WHERE character_id = v_character_id AND date = p_report_date;

    FOR v_event IN SELECT * FROM jsonb_array_elements(p_events)
    LOOP
        IF jsonb_typeof(v_event) <> 'object' OR jsonb_typeof(v_event->'hours') <> 'number'
           OR jsonb_typeof(v_event->'skill') <> 'object' THEN
            RAISE EXCEPTION USING MESSAGE = 'INVALID_EVENTS';
        END IF;
        v_hours := (v_event->>'hours')::NUMERIC;
        IF v_hours < c_min_event_hours OR v_hours > c_max_event_hours THEN
            RAISE EXCEPTION USING MESSAGE = 'INVALID_HOURS',
                DETAIL = jsonb_build_object('hours', v_hours, 'min', c_min_event_hours,
                                            'max', c_max_event_hours)::TEXT;
        END IF;

        v_planned_id := NULLIF(v_event->>'planned_quest_id', '')::UUID;
        IF v_planned_id IS NULL OR NOT EXISTS (
            SELECT 1 FROM public.quests WHERE id = v_planned_id AND status = 'completed'
        ) THEN
            v_new_hours := v_new_hours + v_hours;
        END IF;
    END LOOP;

    -- 5. Day limit: hours already credited for the date + this apply ≤ 16
    SELECT COALESCE(sum(COALESCE(q.hours, 0)), 0) INTO v_already_hours
    FROM public.quests q
    WHERE q.daily_plan_id = v_plan_id AND q.status = 'completed';

    IF v_already_hours + v_new_hours > c_max_day_hours THEN
        RAISE EXCEPTION USING MESSAGE = 'DAY_HOURS_LIMIT',
            DETAIL = jsonb_build_object('alreadyHours', v_already_hours, 'newHours', v_new_hours,
                                        'totalHours', v_already_hours + v_new_hours,
                                        'limit', c_max_day_hours)::TEXT;
    END IF;

    -- 6. Day plan (created if the user had none for the date)
    IF v_plan_id IS NULL THEN
        INSERT INTO public.daily_plans (character_id, date)
        VALUES (v_character_id, p_report_date)
        ON CONFLICT (character_id, date) DO NOTHING;
        SELECT id INTO v_plan_id
        FROM public.daily_plans
        WHERE character_id = v_character_id AND date = p_report_date;
    END IF;

    SELECT COALESCE(max(position), -1) + 1 INTO v_next_position
    FROM public.quests WHERE daily_plan_id = v_plan_id;

    -- 7. Apply every event
    FOR v_event IN SELECT * FROM jsonb_array_elements(p_events)
    LOOP
        v_hours         := round((v_event->>'hours')::NUMERIC, 2);
        v_description   := left(btrim(COALESCE(v_event->>'description', '')), 200);
        IF v_description = '' THEN
            v_description := 'Событие дня';
        END IF;
        v_planned_id    := NULLIF(v_event->>'planned_quest_id', '')::UUID;

        -- 7a. Skill (shared resolution)
        SELECT * INTO v_skill
        FROM public._resolve_event_skill(v_character_id, v_event->'skill', 'INVALID_EVENTS');
        v_skill_id   := v_skill.skill_id;
        v_skill_name := v_skill.skill_name;
        IF v_skill.created THEN
            v_new_skills := v_new_skills || jsonb_build_array(jsonb_build_object(
                'id', v_skill.skill_id, 'name', v_skill.skill_name, 'icon', v_skill.icon,
                'attributes', to_jsonb(v_skill.codes)));
        END IF;

        -- 7b. Quest: the planned one, or a new quest on the date
        IF v_planned_id IS NOT NULL THEN
            SELECT q.id, q.status INTO v_quest
            FROM public.quests q
            WHERE q.id = v_planned_id AND q.daily_plan_id = v_plan_id;
            IF v_quest.id IS NULL THEN
                RAISE EXCEPTION USING MESSAGE = 'QUEST_NOT_FOUND';
            END IF;

            IF v_quest.status = 'completed' THEN
                v_events_out := v_events_out || jsonb_build_array(jsonb_build_object(
                    'questId', v_planned_id, 'title', v_description, 'hours', v_hours,
                    'skillId', v_skill_id, 'skillName', v_skill_name, 'createdSkill', v_skill.created,
                    'plannedQuest', true, 'skipped', 'QUEST_ALREADY_COMPLETED',
                    'xpAwarded', 0, 'skillXpGained', 0, 'skillLevel', 0, 'attributeGained', 0));
                CONTINUE;
            END IF;

            UPDATE public.quests
            SET hours      = v_hours,
                skill_id   = COALESCE(v_skill_id, skill_id),
                skill_name = COALESCE(v_skill_name, skill_name)
            WHERE id = v_planned_id
            RETURNING skill_id, skill_name INTO v_skill_id, v_skill_name;
            v_quest_id := v_planned_id;
        ELSE
            INSERT INTO public.quests (daily_plan_id, title, description, status, position, hours,
                                       skill_id, skill_name, source)
            VALUES (v_plan_id, v_description, v_event->>'description', 'pending', v_next_position, v_hours,
                    v_skill_id, v_skill_name, 'ai_report')
            RETURNING id INTO v_quest_id;
            v_next_position := v_next_position + 1;
        END IF;

        -- 7c. Completion — the same core as complete_quest (XP only from calculate_quest_effects)
        v_core := public._complete_quest_core(v_character_id, v_quest_id, v_skill_id);

        v_xp_total        := v_xp_total + (v_core->>'xpAwarded')::INT;
        v_attr_total      := v_attr_total + (v_core->>'attributeGained')::INT;
        v_attr_changes    := v_attr_changes || COALESCE(v_core->'attributeChanges', '[]'::jsonb);
        v_skill_xp_total  := v_skill_xp_total + (v_core->>'skillXpGained')::INT;
        v_skill_level_max := GREATEST(v_skill_level_max, (v_core->>'skillLevel')::INT);
        v_new_relics      := v_new_relics || COALESCE(v_core->'new_relics', '[]'::jsonb);
        v_native_any      := v_native_any OR COALESCE((v_core->>'native_bonus')::BOOLEAN, false);

        v_events_out := v_events_out || jsonb_build_array(jsonb_build_object(
            'questId', v_quest_id, 'title', v_description, 'hours', v_hours,
            'skillId', v_skill_id, 'skillName', v_skill_name, 'createdSkill', v_skill.created,
            'plannedQuest', v_planned_id IS NOT NULL,
            'xpAwarded', v_core->'xpAwarded', 'skillXpGained', v_core->'skillXpGained',
            'skillLevel', v_core->'skillLevel', 'attributeGained', v_core->'attributeGained',
            'native_bonus', COALESCE(v_core->'native_bonus', 'false'::jsonb)));
    END LOOP;

    -- 8. Summary in the complete_quest result format + events and new skills
    SELECT level INTO v_new_level FROM public.characters WHERE id = v_character_id;

    v_result := jsonb_build_object(
        'success',            true,
        'xpAwarded',          v_xp_total,
        'oldLevel',           v_old_level,
        'newLevel',           v_new_level,
        'nextLevelThreshold', c_base_xp_multiplier * (v_new_level + 1) * v_new_level,
        'attributeGained',    v_attr_total,
        -- (20261205120000) per attribute over all events: hours summed, the first old and the last new value
        'attributeChanges',   (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                       'code', x.code, 'hours_added', x.hours_added,
                       'old_value', x.old_value, 'new_value', x.new_value) ORDER BY x.code), '[]'::jsonb)
            FROM (
                SELECT e->>'code' AS code,
                       sum((e->>'hours_added')::NUMERIC) AS hours_added,
                       min((e->>'old_value')::INT) AS old_value,
                       max((e->>'new_value')::INT) AS new_value
                FROM jsonb_array_elements(v_attr_changes) e
                GROUP BY 1
            ) x),
        'skillXpGained',      v_skill_xp_total,
        'skillLevel',         v_skill_level_max,
        'leveledUp',          v_new_level > v_old_level,
        'reportDate',         p_report_date,
        'totalHours',         v_already_hours + v_new_hours,
        'events',             v_events_out,
        'newSkills',          v_new_skills,
        'new_relics',         v_new_relics,
        'native_bonus',       v_native_any
    );

    UPDATE public.day_report_applications SET result = v_result WHERE parse_id = p_parse_id;

    RETURN v_result;
END;
$$;

-- ── 3. Class change ─────────────────────────────────────────────────────────
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS class_changed_at TIMESTAMPTZ NULL;

-- change_class(p_class) → { class, class_changed_at }. Errors: NOT_AUTHENTICATED, CHARACTER_NOT_FOUND,
-- INVALID_CLASS (unknown or the same class), CLASS_ALREADY_CHANGED, CLASS_CHANGE_EXPIRED (character older than 7 days).
-- Snapshots carry no class, so the evolution replay shows the new animal; og_hash = null → the preview is redrawn.
CREATE OR REPLACE FUNCTION public.change_class(p_class TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    c_window CONSTANT INTERVAL := INTERVAL '7 days';
    v_user   UUID := auth.uid();
    v_c      public.characters%ROWTYPE;
BEGIN
    IF v_user IS NULL THEN
        RAISE EXCEPTION USING MESSAGE = 'NOT_AUTHENTICATED';
    END IF;
    SELECT * INTO v_c FROM public.characters WHERE profile_id = v_user FOR UPDATE;
    IF v_c.id IS NULL THEN
        RAISE EXCEPTION USING MESSAGE = 'CHARACTER_NOT_FOUND';
    END IF;
    IF p_class IS NULL OR p_class NOT IN ('warrior', 'creator', 'explorer', 'strategist', 'wanderer')
       OR p_class = v_c.class THEN
        RAISE EXCEPTION USING MESSAGE = 'INVALID_CLASS';
    END IF;
    IF v_c.class_changed_at IS NOT NULL THEN
        RAISE EXCEPTION USING MESSAGE = 'CLASS_ALREADY_CHANGED';
    END IF;
    IF public._now() > v_c.created_at + c_window THEN
        RAISE EXCEPTION USING MESSAGE = 'CLASS_CHANGE_EXPIRED';
    END IF;

    UPDATE public.characters
    SET class = p_class, class_changed_at = public._now(), updated_at = public._now()
    WHERE id = v_c.id;
    UPDATE public.profiles SET og_hash = NULL WHERE id = v_user;

    RETURN jsonb_build_object('class', p_class, 'class_changed_at', public._now());
END;
$$;

REVOKE ALL ON FUNCTION public.change_class(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_class(TEXT) TO authenticated;
