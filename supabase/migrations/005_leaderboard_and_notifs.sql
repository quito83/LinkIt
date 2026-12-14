-- =============================================================================
-- LinkIt Migration 005: Spawn Notification Read State & Leaderboard Tie-Breakers
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Mark automatic hourly spawn notifications as pre-read so the notification
--    bell only flags interactive events (received passes, friend requests,
--    cheers, warnings/expirations). Also clear any existing unread spawn rows.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.spawn_hourly_links()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.game_config%ROWTYPE;
  v_user public.users%ROWTYPE;
  v_held_count INTEGER;
  v_material public.link_material;
  v_duration INTEGER;
  v_code TEXT;
  v_link_id UUID;
  v_spawned_count INTEGER := 0;
  v_skipped_count INTEGER := 0;
BEGIN
  SELECT * INTO v_cfg FROM public.game_config WHERE id = 1;

  FOR v_user IN
    SELECT *
    FROM public.users
    WHERE last_active_at >= NOW() - INTERVAL '7 days'
    ORDER BY created_at ASC
  LOOP
    SELECT COUNT(*) INTO v_held_count
    FROM public.links
    WHERE current_holder_id = v_user.id
      AND status = 'active';

    IF v_held_count >= v_cfg.max_held_from_spawn THEN
      v_skipped_count := v_skipped_count + 1;
      CONTINUE;
    END IF;

    SELECT out_material, out_duration_hours
    INTO v_material, v_duration
    FROM public._pick_weighted_material();

    v_code := public._generate_link_short_code();

    INSERT INTO public.links (
      short_code,
      creator_id,
      current_holder_id,
      previous_holder_id,
      material,
      duration_hours,
      bonus_hours,
      status,
      has_boomerang,
      expires_at,
      unique_holders_count,
      unique_countries_count,
      unique_cities_count,
      total_distance_km,
      cheers_count
    ) VALUES (
      v_code,
      v_user.id,
      v_user.id,
      NULL,
      v_material,
      v_duration,
      0,
      'active',
      FALSE,
      NOW() + make_interval(hours => v_duration),
      1,
      1,
      1,
      0,
      0
    )
    RETURNING id INTO v_link_id;

    INSERT INTO public.link_passes (
      link_id,
      from_user_id,
      to_user_id,
      pass_type,
      city,
      country,
      country_code,
      lat,
      lng,
      distance_km
    ) VALUES (
      v_link_id,
      NULL,
      v_user.id,
      'spawn',
      v_user.city,
      v_user.country,
      v_user.country_code,
      v_user.lat,
      v_user.lng,
      0
    );

    UPDATE public.users
    SET links_created_count = links_created_count + 1
    WHERE id = v_user.id;

    INSERT INTO public.notifications (user_id, type, title, body, link_code, read)
    VALUES (
      v_user.id,
      'spawn',
      'New ' || v_material::TEXT || ' link #' || v_code || '!',
      'A fresh ' || v_duration || 'h link just spawned in your inbox.',
      v_code,
      TRUE
    );

    v_spawned_count := v_spawned_count + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'spawned_count', v_spawned_count,
    'skipped_count', v_skipped_count,
    'processed_at', NOW()
  );
END;
$$;

UPDATE public.notifications
SET read = TRUE
WHERE type = 'spawn'
  AND read = FALSE;

-- -----------------------------------------------------------------------------
-- 2. Leaderboard tie-breaker order:
--    primary metric DESC -> total_distance_km DESC -> unique_countries_count DESC
--    -> (status = 'active') DESC -> created_at ASC
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_leaderboard(
  p_scope TEXT DEFAULT 'world',
  p_category TEXT DEFAULT 'longest',
  p_user_id UUID DEFAULT NULL
)
RETURNS TABLE (
  rank BIGINT,
  entry_type TEXT,
  link_id UUID,
  short_code TEXT,
  material public.link_material,
  status public.link_status,
  user_id UUID,
  username TEXT,
  display_name TEXT,
  avatar_url TEXT,
  country TEXT,
  country_code TEXT,
  city TEXT,
  holder_id UUID,
  holder_username TEXT,
  holder_avatar_url TEXT,
  metric_value BIGINT,
  metric_label TEXT,
  unique_holders_count INTEGER,
  unique_countries_count INTEGER,
  unique_cities_count INTEGER,
  total_distance_km DOUBLE PRECISION,
  points INTEGER,
  links_created_alive_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := COALESCE(p_user_id, auth.uid());
  v_scope TEXT := LOWER(TRIM(COALESCE(p_scope, 'world')));
  v_category TEXT := LOWER(TRIM(COALESCE(p_category, 'longest')));
  v_user_country TEXT;
  v_user_country_code TEXT;
BEGIN
  IF v_scope NOT IN ('world', 'country', 'friends') THEN
    RAISE EXCEPTION 'Invalid leaderboard scope: % (expected world, country, or friends)', p_scope;
  END IF;

  IF v_category NOT IN ('longest', 'globetrotters', 'top_players') THEN
    RAISE EXCEPTION 'Invalid leaderboard category: % (expected longest, globetrotters, or top_players)', p_category;
  END IF;

  IF v_uid IS NOT NULL THEN
    SELECT u.country, u.country_code
    INTO v_user_country, v_user_country_code
    FROM public.users u
    WHERE u.id = v_uid;
  END IF;

  IF v_category = 'top_players' THEN
    RETURN QUERY
    WITH friend_circle AS (
      SELECT v_uid AS member_id
      WHERE v_uid IS NOT NULL
      UNION
      SELECT CASE WHEN f.requester_id = v_uid THEN f.addressee_id ELSE f.requester_id END AS member_id
      FROM public.friendships f
      WHERE v_uid IS NOT NULL
        AND f.status = 'accepted'
        AND (f.requester_id = v_uid OR f.addressee_id = v_uid)
    ),
    alive_counts AS (
      SELECT l.creator_id, COUNT(*)::INTEGER AS alive_cnt
      FROM public.links l
      WHERE l.status = 'active'
      GROUP BY l.creator_id
    )
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY u.points DESC, u.links_passed_count DESC, u.max_distance_km DESC, u.created_at ASC
      ) AS rank,
      'player'::TEXT AS entry_type,
      NULL::UUID AS link_id,
      NULL::TEXT AS short_code,
      NULL::public.link_material AS material,
      NULL::public.link_status AS status,
      u.id AS user_id,
      u.username,
      u.display_name,
      u.avatar_url,
      u.country,
      u.country_code,
      u.city,
      u.id AS holder_id,
      u.username AS holder_username,
      u.avatar_url AS holder_avatar_url,
      u.points::BIGINT AS metric_value,
      'points'::TEXT AS metric_label,
      0::INTEGER AS unique_holders_count,
      0::INTEGER AS unique_countries_count,
      0::INTEGER AS unique_cities_count,
      u.max_distance_km AS total_distance_km,
      u.points,
      COALESCE(ac.alive_cnt, 0) AS links_created_alive_count
    FROM public.users u
    LEFT JOIN alive_counts ac ON ac.creator_id = u.id
    WHERE (
      v_scope = 'world'
      OR (
        v_scope = 'country'
        AND (
          (
            v_user_country IS NOT NULL
            AND v_user_country <> ''
            AND v_user_country <> 'Unknown'
            AND LOWER(u.country) = LOWER(v_user_country)
          )
          OR (
            v_user_country_code IS NOT NULL
            AND v_user_country_code <> ''
            AND UPPER(v_user_country_code) <> 'XX'
            AND UPPER(u.country_code) = UPPER(v_user_country_code)
          )
        )
      )
      OR (v_scope = 'friends' AND EXISTS (SELECT 1 FROM friend_circle fc WHERE fc.member_id = u.id))
    )
    ORDER BY rank ASC
    LIMIT 50;

  ELSE
    -- Chain categories: 'longest' and 'globetrotters'
    RETURN QUERY
    WITH friend_circle AS (
      SELECT v_uid AS member_id
      WHERE v_uid IS NOT NULL
      UNION
      SELECT CASE WHEN f.requester_id = v_uid THEN f.addressee_id ELSE f.requester_id END AS member_id
      FROM public.friendships f
      WHERE v_uid IS NOT NULL
        AND f.status = 'accepted'
        AND (f.requester_id = v_uid OR f.addressee_id = v_uid)
    ),
    country_city_counts AS (
      SELECT
        lp.link_id,
        COUNT(DISTINCT LOWER(TRIM(lp.city)))::INTEGER AS cities_in_country
      FROM public.link_passes lp
      WHERE v_scope = 'country'
        AND lp.city IS NOT NULL
        AND TRIM(lp.city) <> ''
        AND lp.city <> 'Unknown'
        AND (
          (
            v_user_country IS NOT NULL
            AND v_user_country <> ''
            AND v_user_country <> 'Unknown'
            AND LOWER(lp.country) = LOWER(v_user_country)
          )
          OR (
            v_user_country_code IS NOT NULL
            AND v_user_country_code <> ''
            AND UPPER(v_user_country_code) <> 'XX'
            AND UPPER(lp.country_code) = UPPER(v_user_country_code)
          )
        )
      GROUP BY lp.link_id
    ),
    scoped_links AS (
      SELECT
        l.*,
        creator.username AS c_username,
        creator.display_name AS c_display_name,
        creator.avatar_url AS c_avatar_url,
        creator.country AS c_country,
        creator.country_code AS c_country_code,
        creator.city AS c_city,
        creator.points AS c_points,
        holder.username AS h_username,
        holder.avatar_url AS h_avatar_url,
        COALESCE(ccc.cities_in_country, 0) AS country_cities_count
      FROM public.links l
      JOIN public.users creator ON creator.id = l.creator_id
      JOIN public.users holder ON holder.id = l.current_holder_id
      LEFT JOIN country_city_counts ccc ON ccc.link_id = l.id
      WHERE (
        v_scope = 'world'
        OR (
          v_scope = 'country'
          AND (
            (
              v_user_country IS NOT NULL
              AND v_user_country <> ''
              AND v_user_country <> 'Unknown'
              AND (
                LOWER(creator.country) = LOWER(v_user_country)
                OR LOWER(holder.country) = LOWER(v_user_country)
              )
            )
            OR (
              v_user_country_code IS NOT NULL
              AND v_user_country_code <> ''
              AND UPPER(v_user_country_code) <> 'XX'
              AND (
                UPPER(creator.country_code) = UPPER(v_user_country_code)
                OR UPPER(holder.country_code) = UPPER(v_user_country_code)
              )
            )
            OR (
              v_category = 'globetrotters'
              AND COALESCE(ccc.cities_in_country, 0) >= 2
            )
          )
        )
        OR (
          v_scope = 'friends'
          AND (
            EXISTS (SELECT 1 FROM friend_circle fc WHERE fc.member_id = l.creator_id)
            OR EXISTS (SELECT 1 FROM friend_circle fc WHERE fc.member_id = l.current_holder_id)
            OR EXISTS (
              SELECT 1
              FROM public.link_passes lp
              JOIN friend_circle fc
                ON fc.member_id = lp.to_user_id
                OR fc.member_id = lp.from_user_id
              WHERE lp.link_id = l.id
            )
          )
        )
      )
    )
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY
          CASE
            WHEN v_category = 'longest' THEN sl.unique_holders_count
            WHEN v_scope = 'country' AND v_category = 'globetrotters' THEN sl.country_cities_count
            ELSE sl.unique_countries_count
          END DESC,
          sl.total_distance_km DESC,
          sl.unique_countries_count DESC,
          (sl.status = 'active') DESC,
          sl.created_at ASC
      ) AS rank,
      'chain'::TEXT AS entry_type,
      sl.id AS link_id,
      sl.short_code,
      sl.material,
      sl.status,
      sl.creator_id AS user_id,
      sl.c_username AS username,
      sl.c_display_name AS display_name,
      sl.c_avatar_url AS avatar_url,
      sl.c_country AS country,
      sl.c_country_code AS country_code,
      sl.c_city AS city,
      sl.current_holder_id AS holder_id,
      sl.h_username AS holder_username,
      sl.h_avatar_url AS holder_avatar_url,
      (CASE
        WHEN v_category = 'longest' THEN sl.unique_holders_count
        WHEN v_scope = 'country' AND v_category = 'globetrotters' THEN sl.country_cities_count
        ELSE sl.unique_countries_count
      END)::BIGINT AS metric_value,
      CASE
        WHEN v_category = 'longest' THEN 'people'::TEXT
        WHEN v_scope = 'country' AND v_category = 'globetrotters' THEN 'cities'::TEXT
        ELSE 'countries'::TEXT
      END AS metric_label,
      sl.unique_holders_count,
      sl.unique_countries_count,
      CASE
        WHEN v_scope = 'country' AND v_category = 'globetrotters' THEN sl.country_cities_count
        ELSE sl.unique_cities_count
      END AS unique_cities_count,
      sl.total_distance_km,
      sl.c_points AS points,
      0::INTEGER AS links_created_alive_count
    FROM scoped_links sl
    ORDER BY rank ASC
    LIMIT 50;
  END IF;
END;
$$;
