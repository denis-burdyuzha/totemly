-- «Путь новичка» (docs/ai-context/onboarding.md): 5 first steps, +15 character XP each, once per step, during the
-- first 14 days of the character.
--   plan   — «Составь план»               : the character has a quest in some plan (checked by data)
--   quest  — «Отметь выполненный квест»   : the character has a completed quest   (checked by data)
--   report — «Сдай вечерний отчёт»        : the character has a daily report      (checked by data)
--   rivals — «Загляни в Соперники»        : not checkable, the client claims it when the page opens
--   invite — «Позови друга»               : not checkable, the client claims it after sharing the invite code
-- XP goes the common way: characters.total_xp / level (10·L·(L−1)), a row in xp_transactions with the reason
-- «Путь новичка: …», the day snapshot. League points are not touched (they come from plans and reports only).

CREATE TABLE public.newbie_steps (
    character_id UUID        NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    step         TEXT        NOT NULL CHECK (step IN ('plan', 'quest', 'report', 'rivals', 'invite')),
    claimed_at   TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (character_id, step)
);

ALTER TABLE public.newbie_steps ENABLE ROW LEVEL SECURITY;

-- the client reads only its own steps; every write goes through claim_newbie_step
REVOKE ALL ON public.newbie_steps FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.newbie_steps TO authenticated;

CREATE POLICY newbie_steps_select_own ON public.newbie_steps
    FOR SELECT TO authenticated
    USING (character_id IN (SELECT c.id FROM public.characters c WHERE c.profile_id = auth.uid()));

-- claim_newbie_step(step) → { claimed, reason, step, xp, oldLevel, newLevel, nextLevelThreshold, allDone }
--   claimed = false with reason 'taken' (the step was already claimed) or 'not_done' (plan / quest / report without
--   the data) — not errors: the home card asks on every visit. Errors: NOT_AUTHENTICATED, CHARACTER_NOT_FOUND,
--   INVALID_STEP, NEWBIE_PATH_EXPIRED (character older than 14 days).
CREATE OR REPLACE FUNCTION public.claim_newbie_step(p_step TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    c_xp         CONSTANT INT      := 15;
    c_window     CONSTANT INTERVAL := INTERVAL '14 days';
    c_multiplier CONSTANT INT      := 10;
    v_user       UUID := auth.uid();
    v_c          public.characters%ROWTYPE;
    v_done       BOOLEAN;
    v_inserted   INT;
    v_new_total  INT;
    v_new_level  INT;
    v_lvl        INT;
    v_count      INT;
    v_label      TEXT;
BEGIN
    IF v_user IS NULL THEN
        RAISE EXCEPTION USING MESSAGE = 'NOT_AUTHENTICATED';
    END IF;
    SELECT * INTO v_c FROM public.characters WHERE profile_id = v_user FOR UPDATE;
    IF v_c.id IS NULL THEN
        RAISE EXCEPTION USING MESSAGE = 'CHARACTER_NOT_FOUND';
    END IF;

    v_label := CASE p_step
        WHEN 'plan'   THEN 'Составь план'
        WHEN 'quest'  THEN 'Отметь выполненный квест'
        WHEN 'report' THEN 'Сдай вечерний отчёт'
        WHEN 'rivals' THEN 'Загляни в Соперники'
        WHEN 'invite' THEN 'Позови друга'
    END;
    IF v_label IS NULL THEN
        RAISE EXCEPTION USING MESSAGE = 'INVALID_STEP';
    END IF;
    IF public._now() > v_c.created_at + c_window THEN
        RAISE EXCEPTION USING MESSAGE = 'NEWBIE_PATH_EXPIRED';
    END IF;

    v_done := CASE p_step
        WHEN 'plan' THEN EXISTS (
            SELECT 1 FROM public.quests q JOIN public.daily_plans dp ON dp.id = q.daily_plan_id
            WHERE dp.character_id = v_c.id)
        WHEN 'quest' THEN EXISTS (
            SELECT 1 FROM public.quests q JOIN public.daily_plans dp ON dp.id = q.daily_plan_id
            WHERE dp.character_id = v_c.id AND q.status = 'completed')
        WHEN 'report' THEN EXISTS (
            SELECT 1 FROM public.daily_reports r WHERE r.character_id = v_c.id)
        ELSE true
    END;
    IF v_done THEN
        INSERT INTO public.newbie_steps (character_id, step, claimed_at)
        VALUES (v_c.id, p_step, public._now())
        ON CONFLICT DO NOTHING;
        GET DIAGNOSTICS v_inserted = ROW_COUNT;
    ELSE
        v_inserted := 0;
    END IF;

    SELECT count(*)::INT INTO v_count FROM public.newbie_steps WHERE character_id = v_c.id;

    IF v_inserted = 0 THEN
        RETURN jsonb_build_object(
            'claimed', false,
            'reason', CASE
                WHEN EXISTS (SELECT 1 FROM public.newbie_steps
                             WHERE character_id = v_c.id AND step = p_step) THEN 'taken'
                ELSE 'not_done' END,
            'step', p_step, 'xp', 0,
            'oldLevel', v_c.level, 'newLevel', v_c.level,
            'nextLevelThreshold', c_multiplier * (v_c.level + 1) * v_c.level,
            'allDone', v_count = 5);
    END IF;

    v_new_total := v_c.total_xp + c_xp;
    v_new_level := 1;
    v_lvl := 2;
    LOOP
        EXIT WHEN c_multiplier * v_lvl * (v_lvl - 1) > v_new_total;
        v_new_level := v_lvl;
        v_lvl := v_lvl + 1;
    END LOOP;

    INSERT INTO public.xp_transactions (character_id, amount, reason, created_at)
    VALUES (v_c.id, c_xp, 'Путь новичка: ' || v_label, public._now());

    UPDATE public.characters
    SET total_xp = v_new_total, level = v_new_level, updated_at = public._now()
    WHERE id = v_c.id;

    PERFORM public._upsert_character_snapshot(v_c.id, public._user_today(v_user));

    RETURN jsonb_build_object(
        'claimed', true, 'reason', null, 'step', p_step, 'xp', c_xp,
        'oldLevel', v_c.level, 'newLevel', v_new_level,
        'nextLevelThreshold', c_multiplier * (v_new_level + 1) * v_new_level,
        'allDone', v_count = 5);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_newbie_step(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_newbie_step(TEXT) TO authenticated;
