-- =============================================================================
-- LinkIt - Migration 004: Global Random Pass, Guest Usernames & Onboarding Bell
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. create_initial_link(p_user_id uuid)
--    Removes the phantom unread onboarding notification so new users don't
--    start with a red dot on the notification bell.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_initial_link(
  p_user_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := COALESCE(p_user_id, auth.uid());
  v_user public.users%ROWTYPE;
  v_existing public.links%ROWTYPE;
  v_material public.link_material;
  v_duration INTEGER;
  v_code TEXT;
  v_link public.links%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF auth.uid() IS NOT NULL AND v_uid IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Unauthorized: cannot create initial link for another user';
  END IF;

  SELECT * INTO v_user
  FROM public.users
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found for %', v_uid;
  END IF;

  -- Idempotency: if the user already created a link, return the earliest one
  SELECT * INTO v_existing
  FROM public.links
  WHERE creator_id = v_uid
  ORDER BY created_at ASC
  LIMIT 1;

  IF FOUND THEN
    RETURN to_jsonb(v_existing);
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
    v_uid,
    v_uid,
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
  RETURNING * INTO v_link;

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
    v_link.id,
    NULL,
    v_uid,
    'spawn',
    v_user.city,
    v_user.country,
    v_user.country_code,
    v_user.lat,
    v_user.lng,
    0
  );

  UPDATE public.users
  SET links_created_count = links_created_count + 1,
      last_active_at = NOW()
  WHERE id = v_uid;

  RETURN to_jsonb(v_link);
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. handle_new_user()
--    Always suffix default anonymous/guest usernames with _<6-char-uuid>.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.game_config%ROWTYPE;
  v_explicit_username TEXT;
  v_email_prefix TEXT;
  v_base_username TEXT;
  v_username TEXT;
  v_display_name TEXT;
  v_avatar_url TEXT;
  v_avatars TEXT[] := ARRAY[
    '/assets/avatars/alex.png',
    '/assets/avatars/sofia.png',
    '/assets/avatars/mateo.png',
    '/assets/avatars/hana.png',
    '/assets/avatars/lucas.png',
    '/assets/avatars/nina.png',
    '/assets/avatars/omar.png',
    '/assets/avatars/kenji.png',
    '/assets/avatars/clara.png',
    '/assets/avatars/liam.png'
  ];
  v_idx INTEGER;
  v_skip_initial BOOLEAN;
BEGIN
  SELECT * INTO v_cfg FROM public.game_config WHERE id = 1;

  v_display_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'display_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
    NULLIF(SPLIT_PART(COALESCE(NEW.email, ''), '@', 1), ''),
    'Traveler'
  );

  v_explicit_username := NULLIF(TRIM(NEW.raw_user_meta_data->>'username'), '');
  v_email_prefix := NULLIF(SPLIT_PART(COALESCE(NEW.email, ''), '@', 1), '');

  v_base_username := LOWER(
    REGEXP_REPLACE(
      COALESCE(v_explicit_username, v_email_prefix, 'player'),
      '[^a-z0-9_]',
      '_',
      'g'
    )
  );
  v_base_username := TRIM(BOTH '_' FROM SUBSTR(v_base_username, 1, 20));
  IF LENGTH(v_base_username) < 2 THEN
    v_base_username := 'player';
  END IF;

  IF v_explicit_username IS NULL AND v_email_prefix IS NULL THEN
    v_username := 'player_' || SUBSTR(REPLACE(NEW.id::TEXT, '-', ''), 1, 6);
  ELSE
    v_username := v_base_username;
  END IF;

  IF EXISTS (SELECT 1 FROM public.users WHERE LOWER(username) = LOWER(v_username)) THEN
    v_username := SUBSTR(v_base_username, 1, 22) || '_' || SUBSTR(REPLACE(NEW.id::TEXT, '-', ''), 1, 6);
  END IF;

  v_idx := 1 + (ABS(HASHTEXT(NEW.id::TEXT)) % ARRAY_LENGTH(v_avatars, 1));
  v_avatar_url := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'avatar_url'), ''),
    v_avatars[v_idx]
  );

  INSERT INTO public.users (
    id,
    username,
    display_name,
    avatar_url,
    points,
    coins,
    city,
    country,
    country_code,
    lat,
    lng
  ) VALUES (
    NEW.id,
    v_username,
    SUBSTR(v_display_name, 1, 60),
    v_avatar_url,
    0,
    COALESCE(v_cfg.initial_coins, 50),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'city'), ''), 'Unknown'),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'country'), ''), 'Unknown'),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'country_code'), ''), 'XX'),
    COALESCE((NEW.raw_user_meta_data->>'lat')::DOUBLE PRECISION, 0),
    COALESCE((NEW.raw_user_meta_data->>'lng')::DOUBLE PRECISION, 0)
  )
  ON CONFLICT (id) DO NOTHING;

  v_skip_initial := COALESCE((NEW.raw_user_meta_data->>'skip_initial_link')::BOOLEAN, FALSE);
  IF NOT v_skip_initial THEN
    PERFORM public.create_initial_link(NEW.id);
  END IF;

  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. pass_link_random(p_link_id uuid)
--    Prioritize unvisited players with valid location in a different country
--    and >= 10 km away before falling back to same-city players.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pass_link_random(
  p_link_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sender_id UUID := auth.uid();
  v_sender_country_code TEXT;
  v_sender_lat DOUBLE PRECISION;
  v_sender_lng DOUBLE PRECISION;
  v_target_id UUID;
BEGIN
  IF v_sender_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT country_code, lat, lng
  INTO v_sender_country_code, v_sender_lat, v_sender_lng
  FROM public.users
  WHERE id = v_sender_id;

  SELECT u.id INTO v_target_id
  FROM public.users u
  WHERE u.id <> v_sender_id
  ORDER BY
    (
      EXISTS (
        SELECT 1
        FROM public.link_passes lp
        WHERE lp.link_id = p_link_id
          AND lp.to_user_id = u.id
      )
    ) ASC,
    (u.lat = 0 AND u.lng = 0) ASC,
    (LOWER(COALESCE(u.country_code, '')) = LOWER(COALESCE(v_sender_country_code, ''))) ASC,
    (public.haversine_km(COALESCE(v_sender_lat, 0), COALESCE(v_sender_lng, 0), u.lat, u.lng) < 10) ASC,
    RANDOM()
  LIMIT 1;

  IF v_target_id IS NULL THEN
    RAISE EXCEPTION 'No other players available for random pass';
  END IF;

  RETURN public.pass_link(p_link_id, v_target_id, TRUE);
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. Clean up existing bare '@player' username and stale unread starter notifs
-- -----------------------------------------------------------------------------
UPDATE public.users
SET username = 'player_f60bc8'
WHERE id = 'f60bc8c2-4e0a-41bc-a252-33aa804c27c5'
  AND username = 'player'
  AND NOT EXISTS (
    SELECT 1 FROM public.users u2 WHERE LOWER(u2.username) = 'player_f60bc8'
  );

UPDATE public.notifications
SET read = TRUE
WHERE type = 'spawn'
  AND title LIKE 'Your first link%'
  AND read = FALSE;
