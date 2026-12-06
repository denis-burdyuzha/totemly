-- The new onboarding (docs/ai-context/onboarding.md).
-- 1. profiles.onboarding_profile JSONB — { q1, q2, recommended_class, chosen_class, source, goals } (no open text);
--    the client reads it, never writes (no column grant).
-- 2. complete_onboarding(p_character_name, p_class_id, p_day_start_time, p_onboarding_profile, p_local_date):
--    username is technical — 'u_' + 8 random hex (retry on a collision), never shown in the UI; the directions step
--    is gone; day_start_time is set here (00:00–06:00, step 30 min). The old 5-argument version is dropped.
-- 3. sim_act_as: bots pass {character_name, class_id, day_start_time?, local_date?}.

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS onboarding_profile JSONB NULL;

DROP FUNCTION IF EXISTS public.complete_onboarding(TEXT, TEXT, TEXT, TEXT[], DATE);

-- The onboarding answers, cleaned: only the known keys, valid classes, ≤ 3 goals of ≤ 30 characters; null → null
CREATE OR REPLACE FUNCTION public._clean_onboarding_profile(p_profile JSONB)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
    c_classes CONSTANT TEXT[] := ARRAY['warrior', 'creator', 'explorer', 'strategist', 'wanderer'];
    v_goals   JSONB := '[]'::jsonb;
    v_goal    TEXT;
    v_rec     TEXT;
    v_chosen  TEXT;
    v_source  TEXT;
BEGIN
    IF p_profile IS NULL OR jsonb_typeof(p_profile) <> 'object' THEN
        RETURN NULL;
    END IF;
    v_rec    := p_profile->>'recommended_class';
    v_chosen := p_profile->>'chosen_class';
    v_source := p_profile->>'source';
    IF jsonb_typeof(p_profile->'goals') = 'array' THEN
        FOR v_goal IN SELECT btrim(g) FROM jsonb_array_elements_text(p_profile->'goals') g LIMIT 3 LOOP
            IF length(v_goal) BETWEEN 1 AND 30 THEN
                v_goals := v_goals || to_jsonb(v_goal);
            END IF;
        END LOOP;
    END IF;
    RETURN jsonb_build_object(
        'q1',                CASE WHEN p_profile->>'q1' IN ('body', 'create', 'learn', 'mind', 'freedom')
                                  THEN p_profile->>'q1' END,
        'q2',                CASE WHEN p_profile->>'q2' IN ('push', 'craft', 'try', 'plan', 'pace')
                                  THEN p_profile->>'q2' END,
        'recommended_class', CASE WHEN v_rec = ANY (c_classes) THEN v_rec END,
        'chosen_class',      CASE WHEN v_chosen = ANY (c_classes) THEN v_chosen END,
        'source',            CASE WHEN v_source IN ('ai', 'rule') THEN v_source END,
        'goals',             v_goals
    );
END;
$$;

REVOKE ALL ON FUNCTION public._clean_onboarding_profile(JSONB) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.complete_onboarding(
    p_character_name     TEXT,
    p_class_id           TEXT,
    p_day_start_time     TIME DEFAULT '04:00',
    p_onboarding_profile JSONB DEFAULT NULL,
    p_local_date         DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id            UUID := auth.uid();
    v_character_id       UUID;
    v_character_name     TEXT;
    v_already_completed  BOOLEAN;
    v_username           TEXT;
    v_try                INT := 0;
    v_attr_code          TEXT;
    v_attr_id            UUID;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    SELECT onboarding_completed INTO v_already_completed FROM public.profiles WHERE id = v_user_id;
    IF v_already_completed IS TRUE THEN
        RAISE EXCEPTION 'Onboarding already completed';
    END IF;

    v_character_name := public._check_character_name(p_character_name);

    IF p_class_id IS NULL OR p_class_id NOT IN ('warrior', 'creator', 'explorer', 'strategist', 'wanderer') THEN
        RAISE EXCEPTION USING MESSAGE = 'INVALID_CLASS';
    END IF;
    IF p_day_start_time IS NULL OR p_day_start_time NOT BETWEEN '00:00' AND '06:00'
       OR extract(second FROM p_day_start_time) <> 0 OR extract(minute FROM p_day_start_time)::INT % 30 <> 0 THEN
        RAISE EXCEPTION USING MESSAGE = 'INVALID_DAY_START';
    END IF;

    -- a technical username, unique: u_ + 8 random hex
    LOOP
        v_username := 'u_' || substr(md5(gen_random_uuid()::TEXT), 1, 8);
        EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE username = v_username);
        v_try := v_try + 1;
        IF v_try > 20 THEN
            RAISE EXCEPTION 'username generation failed';
        END IF;
    END LOOP;

    -- 1. Profile
    UPDATE public.profiles
    SET username             = v_username,
        onboarding_completed = true,
        day_start_time       = p_day_start_time,
        onboarding_profile   = public._clean_onboarding_profile(p_onboarding_profile),
        updated_at           = public._now()
    WHERE id = v_user_id;

    -- 2. Character
    INSERT INTO public.characters (profile_id, name, class)
    VALUES (v_user_id, v_character_name, p_class_id)
    RETURNING id INTO v_character_id;

    -- 3. All 7 attributes = 1
    FOREACH v_attr_code IN ARRAY ARRAY[
        'endurance', 'intelligence', 'social', 'strength', 'discipline', 'creativity', 'focus'
    ] LOOP
        SELECT id INTO v_attr_id FROM public.attribute_definitions WHERE code = v_attr_code;
        IF v_attr_id IS NOT NULL THEN
            INSERT INTO public.character_attributes (character_id, attribute_id, value)
            VALUES (v_character_id, v_attr_id, 1);
        END IF;
    END LOOP;

    -- 4. First snapshot (day 0 of the evolution)
    PERFORM public._upsert_character_snapshot(
        v_character_id, COALESCE(p_local_date, (public._now() AT TIME ZONE 'UTC')::DATE));

    RETURN jsonb_build_object('character_id', v_character_id);
END;
$$;

REVOKE ALL ON FUNCTION public.complete_onboarding(TEXT, TEXT, TIME, JSONB, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(TEXT, TEXT, TIME, JSONB, DATE) TO authenticated;

-- ── sim_act_as (last: 20261204160000): complete_onboarding in the new format ─────────────────────────
-- Actions: complete_onboarding {character_name, class_id, day_start_time?, local_date?} (+ created_at = p_at); the
-- rest as in 20261204160000.
CREATE OR REPLACE FUNCTION public.sim_act_as(
    p_user_id UUID,
    p_action  TEXT,
    p_payload JSONB,
    p_at      TIMESTAMPTZ
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_sub    TEXT := current_setting('request.jwt.claim.sub', true);
    v_claims TEXT := current_setting('request.jwt.claims', true);
    v_simnow TEXT := current_setting('app.sim_now', true);
    v_p      JSONB := COALESCE(p_payload, '{}'::jsonb);
    v_result JSONB;
BEGIN
    PERFORM public._sim_assert_enabled();
    IF p_user_id IS NULL OR p_at IS NULL THEN
        RAISE EXCEPTION USING MESSAGE = 'INVALID_INPUT';
    END IF;
    -- the clock before app.sim_now is swapped to p_at
    IF public._user_today(p_user_id, p_at) > public._user_today(p_user_id, public._now()) THEN
        RAISE EXCEPTION USING MESSAGE = 'SIM_FUTURE_MOMENT';
    END IF;

    PERFORM set_config('request.jwt.claim.sub', p_user_id::TEXT, true);
    PERFORM set_config('request.jwt.claims',
                       jsonb_build_object('sub', p_user_id, 'role', 'authenticated')::TEXT, true);
    PERFORM set_config('app.sim_now', p_at::TEXT, true);

    CASE p_action
        WHEN 'complete_onboarding' THEN
            -- (20261206140000) the new signature: name, class, day start; bots have no open text
            v_result := public.complete_onboarding(
                v_p->>'character_name', v_p->>'class_id',
                COALESCE((v_p->>'day_start_time')::TIME, '04:00'::TIME),
                jsonb_build_object('chosen_class', v_p->>'class_id', 'recommended_class', v_p->>'class_id',
                                   'source', 'rule', 'goals', '[]'::jsonb),
                COALESCE((v_p->>'local_date')::DATE, public._user_today(p_user_id, p_at)));
            UPDATE public.profiles SET created_at = p_at WHERE id = p_user_id;
            UPDATE public.characters SET created_at = p_at WHERE profile_id = p_user_id;
        WHEN 'create_skill' THEN
            v_result := public.create_skill(
                v_p->>'name',
                ARRAY(SELECT jsonb_array_elements_text(COALESCE(v_p->'attributes', '[]'::jsonb))),
                v_p->>'icon');
        WHEN 'create_quest' THEN
            v_result := public.create_quest(
                (v_p->>'date')::DATE, v_p->>'title', (v_p->>'start_time')::TIME,
                (v_p->>'duration_minutes')::INT, (v_p->>'skill_id')::UUID);
        WHEN 'complete_quest' THEN
            v_result := public.complete_quest((v_p->>'quest_id')::UUID);
        WHEN 'save_daily_report' THEN
            v_result := public.save_daily_report((v_p->>'date')::DATE, v_p->>'content');
        WHEN 'add_friend' THEN
            v_result := public.add_friend_by_code(v_p->>'code');
        WHEN 'create_challenge' THEN
            v_result := public.create_challenge(
                (v_p->>'opponent_id')::UUID, v_p->>'metric', v_p->>'skill_name', (v_p->>'duration_days')::INT);
        WHEN 'accept_challenge' THEN
            v_result := public.accept_challenge((v_p->>'challenge_id')::UUID, NULL);
        WHEN 'join_alliance' THEN
            v_result := public.join_alliance((v_p->>'alliance_id')::UUID);
        ELSE
            RAISE EXCEPTION USING MESSAGE = 'UNKNOWN_ACTION';
    END CASE;

    PERFORM set_config('request.jwt.claim.sub', COALESCE(v_sub, ''), true);
    PERFORM set_config('request.jwt.claims', COALESCE(v_claims, ''), true);
    PERFORM set_config('app.sim_now', COALESCE(v_simnow, ''), true);
    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.sim_act_as(UUID, TEXT, JSONB, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sim_act_as(UUID, TEXT, JSONB, TIMESTAMPTZ) TO service_role;
