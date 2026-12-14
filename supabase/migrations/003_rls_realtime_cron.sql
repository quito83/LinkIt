-- =============================================================================
-- LinkIt - Migration 003: Row Level Security, Function Grants, Realtime & Cron
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Enable Row Level Security on all tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.game_config       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cosmetics_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.links             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.link_passes       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chain_cheers      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.link_claims       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications     ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 2. Base Table Privileges (defense-in-depth alongside RLS)
-- -----------------------------------------------------------------------------
REVOKE ALL ON public.game_config       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.cosmetics_catalog FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.users             FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.links             FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.link_passes       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.friendships       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.chain_cheers      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.link_claims       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.notifications     FROM PUBLIC, anon, authenticated;

-- Read grants
GRANT SELECT ON public.game_config       TO anon, authenticated;
GRANT SELECT ON public.cosmetics_catalog TO anon, authenticated;
GRANT SELECT ON public.users             TO anon, authenticated;
GRANT SELECT ON public.links             TO anon, authenticated;
GRANT SELECT ON public.link_passes       TO anon, authenticated;
GRANT SELECT ON public.chain_cheers      TO anon, authenticated;
GRANT SELECT ON public.link_claims       TO anon, authenticated;

GRANT SELECT, DELETE ON public.friendships TO authenticated;
GRANT SELECT, DELETE ON public.notifications TO authenticated;

-- Column-restricted UPDATE grants (never allow direct updates to points, coins, cosmetics, counters)
GRANT UPDATE (
  username,
  display_name,
  avatar_url,
  city,
  country,
  country_code,
  lat,
  lng,
  last_active_at
) ON public.users TO authenticated;

GRANT UPDATE (read) ON public.notifications TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. RLS Policies
-- -----------------------------------------------------------------------------

-- game_config & cosmetics_catalog: public read-only (editable in Supabase Studio)
DROP POLICY IF EXISTS game_config_select_all ON public.game_config;
CREATE POLICY game_config_select_all
  ON public.game_config FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS cosmetics_catalog_select_all ON public.cosmetics_catalog;
CREATE POLICY cosmetics_catalog_select_all
  ON public.cosmetics_catalog FOR SELECT
  TO anon, authenticated
  USING (TRUE);

-- users: public/authenticated read for maps, leaderboards, and @username search;
-- self-update limited to safe profile columns via column-level GRANT above.
DROP POLICY IF EXISTS users_select_all ON public.users;
CREATE POLICY users_select_all
  ON public.users FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS users_update_own_profile ON public.users;
CREATE POLICY users_update_own_profile
  ON public.users FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- links & link_passes: public/authenticated read for global map, leaderboards & SSR /claim/[code];
-- all mutations exclusively through SECURITY DEFINER RPCs.
DROP POLICY IF EXISTS links_select_all ON public.links;
CREATE POLICY links_select_all
  ON public.links FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS link_passes_select_all ON public.link_passes;
CREATE POLICY link_passes_select_all
  ON public.link_passes FOR SELECT
  TO anon, authenticated
  USING (TRUE);

-- friendships: participants only
DROP POLICY IF EXISTS friendships_select_own ON public.friendships;
CREATE POLICY friendships_select_own
  ON public.friendships FOR SELECT
  TO authenticated
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

DROP POLICY IF EXISTS friendships_delete_own ON public.friendships;
CREATE POLICY friendships_delete_own
  ON public.friendships FOR DELETE
  TO authenticated
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

-- chain_cheers: readable so UI can display cheered state; mutations via cheer_chain()
DROP POLICY IF EXISTS chain_cheers_select_all ON public.chain_cheers;
CREATE POLICY chain_cheers_select_all
  ON public.chain_cheers FOR SELECT
  TO anon, authenticated
  USING (TRUE);

-- link_claims: unclaimed invites readable for SSR/preview on /claim/[code],
-- plus inviter and claimer can inspect their own claims; mutations via RPCs.
DROP POLICY IF EXISTS link_claims_select_visible ON public.link_claims;
CREATE POLICY link_claims_select_visible
  ON public.link_claims FOR SELECT
  TO anon, authenticated
  USING (
    claimed_by_user_id IS NULL
    OR auth.uid() = from_user_id
    OR auth.uid() = claimed_by_user_id
  );

-- notifications: strictly private to recipient
DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own
  ON public.notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS notifications_update_own ON public.notifications;
CREATE POLICY notifications_update_own
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS notifications_delete_own ON public.notifications;
CREATE POLICY notifications_delete_own
  ON public.notifications FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 4. RPC Execute Permissions
-- -----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public._generate_link_short_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._pick_weighted_material() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.touch_game_config_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Cron-only spawner (clients use claim_hourly_spawn() which enforces interval)
REVOKE ALL ON FUNCTION public.spawn_hourly_links() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spawn_hourly_links() TO service_role;

-- Public read/query helpers
GRANT EXECUTE ON FUNCTION public.haversine_km(DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_leaderboard(TEXT, TEXT, UUID) TO anon, authenticated, service_role;

-- Authenticated player RPCs
REVOKE ALL ON FUNCTION public.create_initial_link(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pass_link(UUID, UUID, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pass_link_random(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.apply_life_extension(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.apply_boomerang_shield(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_invite_claim(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_shared_link(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.expire_links() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_hourly_spawn() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cheer_chain(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.send_friend_request(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_friend_request(UUID, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.nudge_friend(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buy_cosmetic(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.equip_cosmetic(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_user_profile(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_notifications_read(UUID[]) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_initial_link(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.pass_link(UUID, UUID, BOOLEAN) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.pass_link_random(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.apply_life_extension(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.apply_boomerang_shield(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_invite_claim(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_shared_link(TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.expire_links() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_hourly_spawn() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cheer_chain(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.send_friend_request(UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.respond_friend_request(UUID, BOOLEAN) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.nudge_friend(UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.buy_cosmetic(TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.equip_cosmetic(TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_user_profile(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mark_notifications_read(UUID[]) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. Enable Supabase Realtime
-- -----------------------------------------------------------------------------
ALTER TABLE public.links REPLICA IDENTITY FULL;
ALTER TABLE public.friendships REPLICA IDENTITY FULL;

DO $$
DECLARE
  v_table TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_table IN ARRAY ARRAY['links', 'link_passes', 'users', 'friendships', 'notifications']
    LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = v_table
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
      END IF;
    END LOOP;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 6. pg_cron Scheduled Jobs
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron extension skipped: %', SQLERRM;
END $$;

DO $$
DECLARE
  v_job_id BIGINT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cron') THEN
    -- Idempotently replace linkit-expire-links (* * * * *)
    FOR v_job_id IN
      SELECT jobid FROM cron.job WHERE jobname = 'linkit-expire-links'
    LOOP
      PERFORM cron.unschedule(v_job_id);
    END LOOP;

    PERFORM cron.schedule(
      'linkit-expire-links',
      '* * * * *',
      $cron$SELECT public.expire_links();$cron$
    );

    -- Idempotently replace linkit-spawn-hourly-links (0 * * * *)
    FOR v_job_id IN
      SELECT jobid FROM cron.job WHERE jobname = 'linkit-spawn-hourly-links'
    LOOP
      PERFORM cron.unschedule(v_job_id);
    END LOOP;

    PERFORM cron.schedule(
      'linkit-spawn-hourly-links',
      '0 * * * *',
      $cron$SELECT public.spawn_hourly_links();$cron$
    );
  ELSE
    RAISE NOTICE 'cron schema not found; enable pg_cron in Supabase Dashboard -> Database -> Extensions and re-run cron scheduling.';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron job scheduling skipped: %', SQLERRM;
END $$;
