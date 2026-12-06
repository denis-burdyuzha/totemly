-- onboarding-classify limits (docs/ai-context/onboarding.md, security.md).
-- Daily counters per salted IP hash (the IP itself is never stored) and per project. No client access: RLS on,
-- no policies, no grants; the Edge Function calls _onboarding_classify_take with the service role.
-- User texts are not stored anywhere.

CREATE TABLE IF NOT EXISTS public.onboarding_classify_usage (
    day      DATE NOT NULL,
    ip_hash  TEXT NOT NULL,
    count    INT  NOT NULL DEFAULT 0,
    PRIMARY KEY (day, ip_hash)
);

ALTER TABLE public.onboarding_classify_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.onboarding_classify_usage FROM PUBLIC, anon, authenticated;

-- _onboarding_classify_take(ip_hash) → true and +1, or false when the IP (10) or the project (500) is over the
-- limit of the UTC day. Serialised by an advisory lock, so the project limit holds under parallel calls.
CREATE OR REPLACE FUNCTION public._onboarding_classify_take(p_ip_hash TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    c_per_ip      CONSTANT INT := 10;
    c_per_project CONSTANT INT := 500;
    v_day         DATE := (public._now() AT TIME ZONE 'UTC')::DATE;
    v_ip          INT;
    v_total       INT;
BEGIN
    IF p_ip_hash IS NULL OR length(p_ip_hash) = 0 OR length(p_ip_hash) > 128 THEN
        RETURN FALSE;
    END IF;
    PERFORM pg_advisory_xact_lock(hashtext('onboarding_classify'));

    SELECT COALESCE(sum(count), 0) INTO v_total FROM public.onboarding_classify_usage WHERE day = v_day;
    SELECT count INTO v_ip FROM public.onboarding_classify_usage WHERE day = v_day AND ip_hash = p_ip_hash;
    IF v_total >= c_per_project OR COALESCE(v_ip, 0) >= c_per_ip THEN
        RETURN FALSE;
    END IF;

    INSERT INTO public.onboarding_classify_usage (day, ip_hash, count) VALUES (v_day, p_ip_hash, 1)
    ON CONFLICT (day, ip_hash) DO UPDATE SET count = public.onboarding_classify_usage.count + 1;
    -- old days are not needed
    DELETE FROM public.onboarding_classify_usage WHERE day < v_day - 2;
    RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public._onboarding_classify_take(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._onboarding_classify_take(TEXT) TO service_role;
