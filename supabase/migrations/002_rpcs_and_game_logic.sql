-- =============================================================================
-- LinkIt - Migration 002: RPCs, Triggers & Server-Authoritative Game Logic
-- =============================================================================
-- Every numeric balance parameter is read dynamically from public.game_config
-- (WHERE id = 1) so balance adjustments in Supabase Studio take effect
-- immediately without redeploying SQL functions.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Internal Helper: Generate unique short_code (e.g. LNK-8492)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._generate_link_short_code()
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_code TEXT;
  v_chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_i INTEGER;
  v_attempt INTEGER := 0;
BEGIN
  LOOP
    v_attempt := v_attempt + 1;
    IF v_attempt <= 15 THEN
      v_code := 'LNK-' || LPAD((FLOOR(RANDOM() * 10000))::INTEGER::TEXT, 4, '0');
    ELSE
      v_code := 'LNK-';
      FOR v_i IN 1..5 LOOP
        v_code := v_code || SUBSTR(v_chars, 1 + FLOOR(RANDOM() * LENGTH(v_chars))::INTEGER, 1);
      END LOOP;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.links WHERE short_code = v_code) THEN
      RETURN v_code;
    END IF;
  END LOOP;
END;
$$;

-- -----------------------------------------------------------------------------
-- Internal Helper: Pick weighted random material & duration from game_config
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._pick_weighted_material(
  OUT out_material public.link_material,
  OUT out_duration_hours INTEGER
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.game_config%ROWTYPE;
  v_total INTEGER;
  v_roll DOUBLE PRECISION;
  v_acc INTEGER := 0;
BEGIN
  SELECT * INTO v_cfg FROM public.game_config WHERE id = 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'game_config singleton row (id=1) is missing';
  END IF;

  v_total := v_cfg.weight_wood
           + v_cfg.weight_iron
           + v_cfg.weight_platinum
           + v_cfg.weight_gold
           + v_cfg.weight_diamond;

  IF v_total <= 0 THEN
    out_material := 'wood';
    out_duration_hours := v_cfg.hours_wood;
    RETURN;
  END IF;

  v_roll := RANDOM() * v_total;

  v_acc := v_acc + v_cfg.weight_wood;
  IF v_roll < v_acc THEN
    out_material := 'wood';
    out_duration_hours := v_cfg.hours_wood;
    RETURN;
  END IF;

  v_acc := v_acc + v_cfg.weight_iron;
  IF v_roll < v_acc THEN
    out_material := 'iron';
    out_duration_hours := v_cfg.hours_iron;
    RETURN;
  END IF;

  v_acc := v_acc + v_cfg.weight_platinum;
  IF v_roll < v_acc THEN
    out_material := 'platinum';
    out_duration_hours := v_cfg.hours_platinum;
    RETURN;
  END IF;

  v_acc := v_acc + v_cfg.weight_gold;
  IF v_roll < v_acc THEN
    out_material := 'gold';
    out_duration_hours := v_cfg.hours_gold;
    RETURN;
  END IF;

  out_material := 'diamond';
  out_duration_hours := v_cfg.hours_diamond;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. create_initial_link(p_user_id uuid)
--    Creates the user's onboarding link idempotently using game_config weights.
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

  INSERT INTO public.notifications (user_id, type, title, body, link_code)
  VALUES (
    v_uid,
    'spawn',
    'Your first link #' || v_link.short_code || ' appeared!',
    'Pass this ' || v_link.material::TEXT || ' link before the timer hits zero.',
    v_link.short_code
  );

  RETURN to_jsonb(v_link);
END;
$$;

-- -----------------------------------------------------------------------------
-- Auth Trigger: Automatically provision public.users + initial link on signup
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.game_config%ROWTYPE;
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

  v_base_username := LOWER(
    REGEXP_REPLACE(
      COALESCE(
        NULLIF(TRIM(NEW.raw_user_meta_data->>'username'), ''),
        NULLIF(SPLIT_PART(COALESCE(NEW.email, ''), '@', 1), ''),
        'player'
      ),
      '[^a-z0-9_]',
      '_',
      'g'
    )
  );
  v_base_username := TRIM(BOTH '_' FROM SUBSTR(v_base_username, 1, 20));
  IF LENGTH(v_base_username) < 2 THEN
    v_base_username := 'player';
  END IF;

  v_username := v_base_username;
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

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. pass_link(p_link_id uuid, p_target_user_id uuid, p_is_random boolean)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pass_link(
  p_link_id UUID,
  p_target_user_id UUID,
  p_is_random BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sender_id UUID := auth.uid();
  v_cfg public.game_config%ROWTYPE;
  v_link public.links%ROWTYPE;
  v_updated_link public.links%ROWTYPE;
  v_sender public.users%ROWTYPE;
  v_target public.users%ROWTYPE;
  v_user_row public.users%ROWTYPE;
  v_already_held BOOLEAN;
  v_is_new_holder BOOLEAN;
  v_is_new_country BOOLEAN := FALSE;
  v_is_new_city BOOLEAN := FALSE;
  v_pass_type public.pass_type_enum;
  v_points INTEGER;
  v_coins INTEGER;
  v_distance_km DOUBLE PRECISION;
  v_new_expires_at TIMESTAMPTZ;
  v_pass public.link_passes%ROWTYPE;
  v_friendship public.friendships%ROWTYPE;
  v_new_streak INTEGER;
BEGIN
  IF v_sender_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_target_user_id IS NULL THEN
    RAISE EXCEPTION 'Target user is required';
  END IF;

  IF p_target_user_id = v_sender_id THEN
    RAISE EXCEPTION 'Cannot pass a link to yourself';
  END IF;

  -- Lock link row first
  SELECT * INTO v_link
  FROM public.links
  WHERE id = p_link_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Link not found';
  END IF;

  IF v_link.current_holder_id <> v_sender_id THEN
    RAISE EXCEPTION 'You are not the current holder of this link';
  END IF;

  IF v_link.status <> 'active' THEN
    RAISE EXCEPTION 'This link is already dead';
  END IF;

  IF v_link.expires_at <= NOW() THEN
    RAISE EXCEPTION 'This link has expired';
  END IF;

  SELECT * INTO v_cfg FROM public.game_config WHERE id = 1;

  -- Lock sender and target user rows in consistent UUID order to prevent deadlocks
  FOR v_user_row IN
    SELECT * FROM public.users
    WHERE id IN (v_sender_id, p_target_user_id)
    ORDER BY id ASC
    FOR UPDATE
  LOOP
    IF v_user_row.id = v_sender_id THEN
      v_sender := v_user_row;
    ELSIF v_user_row.id = p_target_user_id THEN
      v_target := v_user_row;
    END IF;
  END LOOP;

  IF v_sender.id IS NULL THEN
    RAISE EXCEPTION 'Sender profile not found';
  END IF;

  IF v_target.id IS NULL THEN
    RAISE EXCEPTION 'Target user not found';
  END IF;

  -- Check if target previously held this link
  SELECT (
    v_link.creator_id = p_target_user_id
    OR EXISTS (
      SELECT 1
      FROM public.link_passes lp
      WHERE lp.link_id = p_link_id
        AND lp.to_user_id = p_target_user_id
    )
  ) INTO v_already_held;

  v_is_new_holder := NOT v_already_held;

  IF v_already_held THEN
    v_pass_type := 'repeat';
    v_points := v_cfg.pts_pass_repeat;
    v_coins := v_cfg.coins_pass_repeat;
  ELSIF p_is_random THEN
    v_pass_type := 'random';
    v_points := v_cfg.pts_pass_random_new;
    v_coins := v_cfg.coins_pass_random_new;
  ELSE
    v_pass_type := 'contact';
    v_points := v_cfg.pts_pass_contact_new;
    v_coins := v_cfg.coins_pass_contact_new;
  END IF;

  -- Check unique country & unique city BEFORE inserting the pass
  IF v_target.country IS NOT NULL AND v_target.country <> '' AND v_target.country <> 'Unknown' THEN
    SELECT NOT EXISTS (
      SELECT 1
      FROM public.link_passes lp
      WHERE lp.link_id = p_link_id
        AND LOWER(lp.country) = LOWER(v_target.country)
    ) INTO v_is_new_country;
  END IF;

  IF v_target.city IS NOT NULL AND v_target.city <> '' AND v_target.city <> 'Unknown' THEN
    SELECT NOT EXISTS (
      SELECT 1
      FROM public.link_passes lp
      WHERE lp.link_id = p_link_id
        AND LOWER(lp.city) = LOWER(v_target.city)
        AND LOWER(lp.country) = LOWER(COALESCE(v_target.country, ''))
    ) INTO v_is_new_city;
  END IF;

  v_distance_km := ROUND(
    COALESCE(
      public.haversine_km(v_sender.lat, v_sender.lng, v_target.lat, v_target.lng),
      0
    )::NUMERIC,
    2
  )::DOUBLE PRECISION;

  -- Reset timer to material duration + any accumulated bonus_hours, then reset bonus_hours
  v_new_expires_at := NOW() + make_interval(hours => (v_link.duration_hours + v_link.bonus_hours));

  UPDATE public.links
  SET previous_holder_id = v_sender_id,
      current_holder_id = p_target_user_id,
      expires_at = v_new_expires_at,
      bonus_hours = 0,
      unique_holders_count = unique_holders_count + CASE WHEN v_is_new_holder THEN 1 ELSE 0 END,
      unique_countries_count = unique_countries_count + CASE WHEN v_is_new_country THEN 1 ELSE 0 END,
      unique_cities_count = unique_cities_count + CASE WHEN v_is_new_city THEN 1 ELSE 0 END,
      total_distance_km = total_distance_km + v_distance_km
  WHERE id = p_link_id
  RETURNING * INTO v_updated_link;

  UPDATE public.users
  SET points = GREATEST(0, points + v_points),
      coins = coins + v_coins,
      links_passed_count = links_passed_count + 1,
      max_distance_km = GREATEST(max_distance_km, v_distance_km),
      last_active_at = NOW()
  WHERE id = v_sender_id
  RETURNING * INTO v_sender;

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
    p_link_id,
    v_sender_id,
    p_target_user_id,
    v_pass_type,
    v_target.city,
    v_target.country,
    v_target.country_code,
    v_target.lat,
    v_target.lng,
    v_distance_km
  )
  RETURNING * INTO v_pass;

  -- Clear any unclaimed invite claims on this link since holder changed
  DELETE FROM public.link_claims
  WHERE link_id = p_link_id
    AND claimed_by_user_id IS NULL;

  -- Update accepted friend streak if applicable
  SELECT * INTO v_friendship
  FROM public.friendships
  WHERE status = 'accepted'
    AND (
      (requester_id = v_sender_id AND addressee_id = p_target_user_id)
      OR (requester_id = p_target_user_id AND addressee_id = v_sender_id)
    )
  FOR UPDATE;

  IF FOUND THEN
    IF v_friendship.last_pass_at IS NULL THEN
      v_new_streak := 1;
    ELSIF v_friendship.last_pass_at::DATE = CURRENT_DATE THEN
      v_new_streak := GREATEST(v_friendship.streak_count, 1);
    ELSIF v_friendship.last_pass_at::DATE = (CURRENT_DATE - 1) THEN
      v_new_streak := v_friendship.streak_count + 1;
    ELSE
      v_new_streak := 1;
    END IF;

    UPDATE public.friendships
    SET streak_count = v_new_streak,
        last_pass_at = NOW()
    WHERE id = v_friendship.id;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, link_code)
  VALUES (
    p_target_user_id,
    'link_received',
    'Incoming link #' || v_updated_link.short_code || '!',
    '@' || v_sender.username || ' passed you a ' || v_updated_link.material::TEXT || ' link from ' || v_sender.city || '.',
    v_updated_link.short_code
  );

  RETURN jsonb_build_object(
    'link', to_jsonb(v_updated_link),
    'pass', to_jsonb(v_pass),
    'pass_type', v_pass_type::TEXT,
    'points_earned', v_points,
    'coins_earned', v_coins,
    'distance_km', v_distance_km,
    'is_new_holder', v_is_new_holder,
    'is_new_country', v_is_new_country,
    'is_new_city', v_is_new_city,
    'sender_points', v_sender.points,
    'sender_coins', v_sender.coins,
    'target_user', jsonb_build_object(
      'id', v_target.id,
      'username', v_target.username,
      'display_name', v_target.display_name,
      'avatar_url', v_target.avatar_url,
      'city', v_target.city,
      'country', v_target.country,
      'country_code', v_target.country_code,
      'lat', v_target.lat,
      'lng', v_target.lng
    )
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. pass_link_random(p_link_id uuid)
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
  v_target_id UUID;
BEGIN
  IF v_sender_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Prefer users who have not yet held this chain, falling back to any user <> sender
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
    RANDOM()
  LIMIT 1;

  IF v_target_id IS NULL THEN
    RAISE EXCEPTION 'No other players available for random pass';
  END IF;

  RETURN public.pass_link(p_link_id, v_target_id, TRUE);
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. apply_life_extension(p_link_id uuid)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_life_extension(
  p_link_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cfg public.game_config%ROWTYPE;
  v_link public.links%ROWTYPE;
  v_user public.users%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_cfg FROM public.game_config WHERE id = 1;

  SELECT * INTO v_link
  FROM public.links
  WHERE id = p_link_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Link not found';
  END IF;

  IF v_link.current_holder_id <> v_uid THEN
    RAISE EXCEPTION 'You are not the current holder of this link';
  END IF;

  IF v_link.status <> 'active' OR v_link.expires_at <= NOW() THEN
    RAISE EXCEPTION 'Cannot extend an expired or dead link';
  END IF;

  SELECT * INTO v_user
  FROM public.users
  WHERE id = v_uid
  FOR UPDATE;

  IF v_user.coins < v_cfg.life_extension_cost THEN
    RAISE EXCEPTION 'Insufficient coins (need %)', v_cfg.life_extension_cost;
  END IF;

  UPDATE public.users
  SET coins = coins - v_cfg.life_extension_cost,
      last_active_at = NOW()
  WHERE id = v_uid
  RETURNING * INTO v_user;

  UPDATE public.links
  SET expires_at = expires_at + make_interval(hours => v_cfg.life_extension_hours),
      bonus_hours = bonus_hours + v_cfg.life_extension_hours
  WHERE id = p_link_id
  RETURNING * INTO v_link;

  RETURN jsonb_build_object(
    'link', to_jsonb(v_link),
    'hours_added', v_cfg.life_extension_hours,
    'cost_coins', v_cfg.life_extension_cost,
    'coins_remaining', v_user.coins
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. apply_boomerang_shield(p_link_id uuid)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_boomerang_shield(
  p_link_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cfg public.game_config%ROWTYPE;
  v_link public.links%ROWTYPE;
  v_user public.users%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_cfg FROM public.game_config WHERE id = 1;

  SELECT * INTO v_link
  FROM public.links
  WHERE id = p_link_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Link not found';
  END IF;

  IF v_link.current_holder_id <> v_uid THEN
    RAISE EXCEPTION 'You are not the current holder of this link';
  END IF;

  IF v_link.status <> 'active' OR v_link.expires_at <= NOW() THEN
    RAISE EXCEPTION 'Cannot shield an expired or dead link';
  END IF;

  IF v_link.has_boomerang THEN
    RAISE EXCEPTION 'Boomerang shield is already active on this link';
  END IF;

  SELECT * INTO v_user
  FROM public.users
  WHERE id = v_uid
  FOR UPDATE;

  IF v_user.coins < v_cfg.boomerang_cost THEN
    RAISE EXCEPTION 'Insufficient coins (need %)', v_cfg.boomerang_cost;
  END IF;

  UPDATE public.users
  SET coins = coins - v_cfg.boomerang_cost,
      last_active_at = NOW()
  WHERE id = v_uid
  RETURNING * INTO v_user;

  UPDATE public.links
  SET has_boomerang = TRUE
  WHERE id = p_link_id
  RETURNING * INTO v_link;

  RETURN jsonb_build_object(
    'link', to_jsonb(v_link),
    'cost_coins', v_cfg.boomerang_cost,
    'coins_remaining', v_user.coins
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. create_invite_claim(p_link_id uuid) & claim_shared_link(p_short_code text)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_invite_claim(
  p_link_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_link public.links%ROWTYPE;
  v_claim public.link_claims%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_link
  FROM public.links
  WHERE id = p_link_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Link not found';
  END IF;

  IF v_link.current_holder_id <> v_uid THEN
    RAISE EXCEPTION 'You are not the current holder of this link';
  END IF;

  IF v_link.status <> 'active' OR v_link.expires_at <= NOW() THEN
    RAISE EXCEPTION 'Cannot share an expired or dead link';
  END IF;

  -- Return existing unclaimed invite if already generated by this holder
  SELECT * INTO v_claim
  FROM public.link_claims
  WHERE link_id = p_link_id
    AND from_user_id = v_uid
    AND claimed_by_user_id IS NULL
  LIMIT 1;

  IF FOUND THEN
    RETURN to_jsonb(v_claim);
  END IF;

  -- Remove any stale unclaimed invite left over from a previous holder
  DELETE FROM public.link_claims
  WHERE (link_id = p_link_id OR UPPER(short_code) = UPPER(v_link.short_code))
    AND claimed_by_user_id IS NULL;

  INSERT INTO public.link_claims (
    short_code,
    link_id,
    from_user_id
  ) VALUES (
    v_link.short_code,
    v_link.id,
    v_uid
  )
  RETURNING * INTO v_claim;

  RETURN to_jsonb(v_claim);
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_shared_link(
  p_short_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_claimer_id UUID := auth.uid();
  v_code TEXT := UPPER(LTRIM(TRIM(COALESCE(p_short_code, '')), '#'));
  v_cfg public.game_config%ROWTYPE;
  v_claim public.link_claims%ROWTYPE;
  v_link public.links%ROWTYPE;
  v_updated_link public.links%ROWTYPE;
  v_sender public.users%ROWTYPE;
  v_claimer public.users%ROWTYPE;
  v_user_row public.users%ROWTYPE;
  v_already_held BOOLEAN;
  v_is_new_holder BOOLEAN;
  v_is_new_country BOOLEAN := FALSE;
  v_is_new_city BOOLEAN := FALSE;
  v_points INTEGER;
  v_coins INTEGER;
  v_distance_km DOUBLE PRECISION;
  v_new_expires_at TIMESTAMPTZ;
  v_pass public.link_passes%ROWTYPE;
  v_friendship public.friendships%ROWTYPE;
  v_new_streak INTEGER;
BEGIN
  IF v_claimer_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to claim link';
  END IF;

  IF v_code = '' THEN
    RAISE EXCEPTION 'Short code is required';
  END IF;

  SELECT * INTO v_claim
  FROM public.link_claims
  WHERE UPPER(short_code) = v_code
    AND claimed_by_user_id IS NULL
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    IF EXISTS (SELECT 1 FROM public.link_claims WHERE UPPER(short_code) = v_code AND claimed_by_user_id IS NOT NULL) THEN
      RAISE EXCEPTION 'This invite link has already been claimed';
    END IF;
    RAISE EXCEPTION 'Invite claim not found for code %', v_code;
  END IF;

  IF v_claim.from_user_id = v_claimer_id THEN
    RAISE EXCEPTION 'You cannot claim your own invite link';
  END IF;

  SELECT * INTO v_link
  FROM public.links
  WHERE id = v_claim.link_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Link not found';
  END IF;

  IF v_link.status <> 'active' OR v_link.expires_at <= NOW() THEN
    RAISE EXCEPTION 'This link has already expired';
  END IF;

  IF v_link.current_holder_id <> v_claim.from_user_id THEN
    RAISE EXCEPTION 'This link was already passed to another player';
  END IF;

  SELECT * INTO v_cfg FROM public.game_config WHERE id = 1;

  -- Lock sender & claimer in consistent UUID order
  FOR v_user_row IN
    SELECT * FROM public.users
    WHERE id IN (v_claim.from_user_id, v_claimer_id)
    ORDER BY id ASC
    FOR UPDATE
  LOOP
    IF v_user_row.id = v_claim.from_user_id THEN
      v_sender := v_user_row;
    ELSIF v_user_row.id = v_claimer_id THEN
      v_claimer := v_user_row;
    END IF;
  END LOOP;

  IF v_sender.id IS NULL OR v_claimer.id IS NULL THEN
    RAISE EXCEPTION 'User profile missing for invite claim';
  END IF;

  SELECT (
    v_link.creator_id = v_claimer_id
    OR EXISTS (
      SELECT 1
      FROM public.link_passes lp
      WHERE lp.link_id = v_link.id
        AND lp.to_user_id = v_claimer_id
    )
  ) INTO v_already_held;

  v_is_new_holder := NOT v_already_held;

  IF v_already_held THEN
    v_points := v_cfg.pts_pass_repeat;
    v_coins := v_cfg.coins_pass_repeat;
  ELSE
    v_points := v_cfg.pts_pass_contact_new;
    v_coins := v_cfg.coins_pass_contact_new;
  END IF;

  IF v_claimer.country IS NOT NULL AND v_claimer.country <> '' AND v_claimer.country <> 'Unknown' THEN
    SELECT NOT EXISTS (
      SELECT 1
      FROM public.link_passes lp
      WHERE lp.link_id = v_link.id
        AND LOWER(lp.country) = LOWER(v_claimer.country)
    ) INTO v_is_new_country;
  END IF;

  IF v_claimer.city IS NOT NULL AND v_claimer.city <> '' AND v_claimer.city <> 'Unknown' THEN
    SELECT NOT EXISTS (
      SELECT 1
      FROM public.link_passes lp
      WHERE lp.link_id = v_link.id
        AND LOWER(lp.city) = LOWER(v_claimer.city)
        AND LOWER(lp.country) = LOWER(COALESCE(v_claimer.country, ''))
    ) INTO v_is_new_city;
  END IF;

  v_distance_km := ROUND(
    COALESCE(
      public.haversine_km(v_sender.lat, v_sender.lng, v_claimer.lat, v_claimer.lng),
      0
    )::NUMERIC,
    2
  )::DOUBLE PRECISION;

  v_new_expires_at := NOW() + make_interval(hours => (v_link.duration_hours + v_link.bonus_hours));

  UPDATE public.link_claims
  SET claimed_by_user_id = v_claimer_id,
      claimed_at = NOW()
  WHERE id = v_claim.id;

  UPDATE public.links
  SET previous_holder_id = v_claim.from_user_id,
      current_holder_id = v_claimer_id,
      expires_at = v_new_expires_at,
      bonus_hours = 0,
      unique_holders_count = unique_holders_count + CASE WHEN v_is_new_holder THEN 1 ELSE 0 END,
      unique_countries_count = unique_countries_count + CASE WHEN v_is_new_country THEN 1 ELSE 0 END,
      unique_cities_count = unique_cities_count + CASE WHEN v_is_new_city THEN 1 ELSE 0 END,
      total_distance_km = total_distance_km + v_distance_km
  WHERE id = v_link.id
  RETURNING * INTO v_updated_link;

  UPDATE public.users
  SET points = GREATEST(0, points + v_points),
      coins = coins + v_coins,
      links_passed_count = links_passed_count + 1,
      max_distance_km = GREATEST(max_distance_km, v_distance_km)
  WHERE id = v_claim.from_user_id
  RETURNING * INTO v_sender;

  UPDATE public.users
  SET last_active_at = NOW()
  WHERE id = v_claimer_id
  RETURNING * INTO v_claimer;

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
    v_claim.from_user_id,
    v_claimer_id,
    'invite_claim',
    v_claimer.city,
    v_claimer.country,
    v_claimer.country_code,
    v_claimer.lat,
    v_claimer.lng,
    v_distance_km
  )
  RETURNING * INTO v_pass;

  -- Auto-establish or accept friendship between inviter and claimer & update streak
  SELECT * INTO v_friendship
  FROM public.friendships
  WHERE LEAST(requester_id, addressee_id) = LEAST(v_claim.from_user_id, v_claimer_id)
    AND GREATEST(requester_id, addressee_id) = GREATEST(v_claim.from_user_id, v_claimer_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.friendships (
      requester_id,
      addressee_id,
      status,
      streak_count,
      last_pass_at
    ) VALUES (
      v_claim.from_user_id,
      v_claimer_id,
      'accepted',
      1,
      NOW()
    );
  ELSE
    IF v_friendship.last_pass_at IS NULL THEN
      v_new_streak := 1;
    ELSIF v_friendship.last_pass_at::DATE = CURRENT_DATE THEN
      v_new_streak := GREATEST(v_friendship.streak_count, 1);
    ELSIF v_friendship.last_pass_at::DATE = (CURRENT_DATE - 1) THEN
      v_new_streak := v_friendship.streak_count + 1;
    ELSE
      v_new_streak := 1;
    END IF;

    UPDATE public.friendships
    SET status = 'accepted',
        streak_count = v_new_streak,
        last_pass_at = NOW()
    WHERE id = v_friendship.id;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, link_code)
  VALUES
    (
      v_claim.from_user_id,
      'system',
      '@' || v_claimer.username || ' claimed #' || v_updated_link.short_code || '!',
      'Your invite worked! You earned +' || v_points || ' pts and +' || v_coins || ' coins.',
      v_updated_link.short_code
    ),
    (
      v_claimer_id,
      'link_received',
      'You caught link #' || v_updated_link.short_code || '!',
      'Passed from @' || v_sender.username || ' (' || v_sender.city || '). Keep it moving!',
      v_updated_link.short_code
    );

  RETURN jsonb_build_object(
    'link', to_jsonb(v_updated_link),
    'pass', to_jsonb(v_pass),
    'pass_type', 'invite_claim',
    'points_earned', v_points,
    'coins_earned', v_coins,
    'distance_km', v_distance_km,
    'from_user', jsonb_build_object(
      'id', v_sender.id,
      'username', v_sender.username,
      'display_name', v_sender.display_name,
      'avatar_url', v_sender.avatar_url,
      'city', v_sender.city,
      'country', v_sender.country
    )
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 7. expire_links()
--    Processes all expired active links: triggers Boomerang or marks dead +
--    applies configured expiration penalties from game_config.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.expire_links()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.game_config%ROWTYPE;
  v_link public.links%ROWTYPE;
  v_holder public.users%ROWTYPE;
  v_prev_holder public.users%ROWTYPE;
  v_distance_km DOUBLE PRECISION;
  v_expired_count INTEGER := 0;
  v_boomerang_count INTEGER := 0;
BEGIN
  SELECT * INTO v_cfg FROM public.game_config WHERE id = 1;

  FOR v_link IN
    SELECT *
    FROM public.links
    WHERE status = 'active'
      AND expires_at <= NOW()
    FOR UPDATE SKIP LOCKED
  LOOP
    IF v_link.has_boomerang AND v_link.previous_holder_id IS NOT NULL THEN
      SELECT * INTO v_holder FROM public.users WHERE id = v_link.current_holder_id;
      SELECT * INTO v_prev_holder FROM public.users WHERE id = v_link.previous_holder_id;

      v_distance_km := ROUND(
        COALESCE(
          public.haversine_km(v_holder.lat, v_holder.lng, v_prev_holder.lat, v_prev_holder.lng),
          0
        )::NUMERIC,
        2
      )::DOUBLE PRECISION;

      UPDATE public.links
      SET has_boomerang = FALSE,
          current_holder_id = v_link.previous_holder_id,
          previous_holder_id = v_link.current_holder_id,
          expires_at = NOW() + make_interval(hours => v_cfg.boomerang_return_hours),
          bonus_hours = 0,
          total_distance_km = total_distance_km + v_distance_km
      WHERE id = v_link.id;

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
        v_link.current_holder_id,
        v_link.previous_holder_id,
        'boomerang_return',
        COALESCE(v_prev_holder.city, 'Unknown'),
        COALESCE(v_prev_holder.country, 'Unknown'),
        COALESCE(v_prev_holder.country_code, 'XX'),
        COALESCE(v_prev_holder.lat, 0),
        COALESCE(v_prev_holder.lng, 0),
        v_distance_km
      );

      DELETE FROM public.link_claims
      WHERE link_id = v_link.id
        AND claimed_by_user_id IS NULL;

      INSERT INTO public.notifications (user_id, type, title, body, link_code)
      VALUES
        (
          v_link.previous_holder_id,
          'boomerang_returned',
          'Boomerang saved #' || v_link.short_code || '!',
          '@' || COALESCE(v_holder.username, 'player') || ' ran out of time, so #' || v_link.short_code || ' bounced back to you with +' || v_cfg.boomerang_return_hours || 'h!',
          v_link.short_code
        );

      v_boomerang_count := v_boomerang_count + 1;
    ELSE
      UPDATE public.links
      SET status = 'dead',
          has_boomerang = FALSE
      WHERE id = v_link.id;

      DELETE FROM public.link_claims
      WHERE link_id = v_link.id
        AND claimed_by_user_id IS NULL;

      -- Apply holder expiration penalty (clamped at >= 0 so new accounts never go negative)
      UPDATE public.users
      SET points = GREATEST(0, points + v_cfg.pts_expire_holder)
      WHERE id = v_link.current_holder_id;

      INSERT INTO public.notifications (user_id, type, title, body, link_code)
      VALUES (
        v_link.current_holder_id,
        'link_expired',
        'Link #' || v_link.short_code || ' burned out!',
        'The timer reached zero in your hands (' || v_cfg.pts_expire_holder || ' pts).',
        v_link.short_code
      );

      IF v_link.previous_holder_id IS NOT NULL AND v_link.previous_holder_id <> v_link.current_holder_id THEN
        UPDATE public.users
        SET points = GREATEST(0, points + v_cfg.pts_expire_prev_holder)
        WHERE id = v_link.previous_holder_id;

        INSERT INTO public.notifications (user_id, type, title, body, link_code)
        VALUES (
          v_link.previous_holder_id,
          'link_expired',
          'Bad pass: #' || v_link.short_code || ' died',
          'The player you passed #' || v_link.short_code || ' to let it expire (' || v_cfg.pts_expire_prev_holder || ' pts).',
          v_link.short_code
        );
      END IF;

      v_expired_count := v_expired_count + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'expired_count', v_expired_count,
    'boomerang_count', v_boomerang_count,
    'processed_at', NOW()
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 8. spawn_hourly_links() & client-safe claim_hourly_spawn()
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

    INSERT INTO public.notifications (user_id, type, title, body, link_code)
    VALUES (
      v_user.id,
      'spawn',
      'New ' || v_material::TEXT || ' link #' || v_code || '!',
      'A fresh ' || v_duration || 'h link just spawned in your inbox.',
      v_code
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

-- Safe authenticated client helper that enforces spawn_interval_minutes & cap
CREATE OR REPLACE FUNCTION public.claim_hourly_spawn()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cfg public.game_config%ROWTYPE;
  v_user public.users%ROWTYPE;
  v_held_count INTEGER;
  v_last_spawn TIMESTAMPTZ;
  v_next_spawn TIMESTAMPTZ;
  v_material public.link_material;
  v_duration INTEGER;
  v_code TEXT;
  v_link public.links%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_cfg FROM public.game_config WHERE id = 1;

  SELECT * INTO v_user
  FROM public.users
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found';
  END IF;

  SELECT COUNT(*) INTO v_held_count
  FROM public.links
  WHERE current_holder_id = v_uid
    AND status = 'active';

  IF v_held_count >= v_cfg.max_held_from_spawn THEN
    RETURN jsonb_build_object(
      'spawned', FALSE,
      'reason', 'max_held_reached',
      'held_count', v_held_count,
      'max_held', v_cfg.max_held_from_spawn
    );
  END IF;

  SELECT MAX(lp.passed_at) INTO v_last_spawn
  FROM public.link_passes lp
  WHERE lp.to_user_id = v_uid
    AND lp.pass_type = 'spawn';

  IF v_last_spawn IS NOT NULL THEN
    v_next_spawn := v_last_spawn + make_interval(mins => v_cfg.spawn_interval_minutes);
    IF v_next_spawn > NOW() THEN
      RETURN jsonb_build_object(
        'spawned', FALSE,
        'reason', 'cooldown_active',
        'next_spawn_at', v_next_spawn
      );
    END IF;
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

  RETURN jsonb_build_object(
    'spawned', TRUE,
    'link', to_jsonb(v_link),
    'next_spawn_at', NOW() + make_interval(mins => v_cfg.spawn_interval_minutes)
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 9. cheer_chain(p_link_id uuid)
--    1 cheer per user per chain per UTC day; grants pts_cheer from game_config.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cheer_chain(
  p_link_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cfg public.game_config%ROWTYPE;
  v_link public.links%ROWTYPE;
  v_user public.users%ROWTYPE;
  v_cheer_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_cfg FROM public.game_config WHERE id = 1;

  SELECT * INTO v_link
  FROM public.links
  WHERE id = p_link_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Link not found';
  END IF;

  INSERT INTO public.chain_cheers (link_id, user_id, cheered_on)
  VALUES (p_link_id, v_uid, CURRENT_DATE)
  ON CONFLICT (link_id, user_id, cheered_on) DO NOTHING
  RETURNING id INTO v_cheer_id;

  IF v_cheer_id IS NULL THEN
    RAISE EXCEPTION 'You already cheered this chain today';
  END IF;

  UPDATE public.links
  SET cheers_count = cheers_count + 1
  WHERE id = p_link_id
  RETURNING * INTO v_link;

  UPDATE public.users
  SET points = GREATEST(0, points + v_cfg.pts_cheer),
      last_active_at = NOW()
  WHERE id = v_uid
  RETURNING * INTO v_user;

  IF v_link.current_holder_id <> v_uid THEN
    INSERT INTO public.notifications (user_id, type, title, body, link_code)
    VALUES (
      v_link.current_holder_id,
      'cheer',
      'Someone cheered #' || v_link.short_code || '!',
      '@' || v_user.username || ' cheered your active chain (' || v_link.cheers_count || ' total cheers).',
      v_link.short_code
    );
  END IF;

  RETURN jsonb_build_object(
    'link_id', v_link.id,
    'cheers_count', v_link.cheers_count,
    'points_earned', v_cfg.pts_cheer,
    'user_points', v_user.points
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 10. Social RPCs: send_friend_request, respond_friend_request, nudge_friend
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.send_friend_request(
  p_target_user_id UUID DEFAULT NULL,
  p_target_username TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_target_id UUID := p_target_user_id;
  v_clean_username TEXT;
  v_sender public.users%ROWTYPE;
  v_target public.users%ROWTYPE;
  v_existing public.friendships%ROWTYPE;
  v_result public.friendships%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_target_id IS NULL AND p_target_username IS NOT NULL THEN
    v_clean_username := LOWER(LTRIM(TRIM(p_target_username), '@'));
    SELECT id INTO v_target_id
    FROM public.users
    WHERE LOWER(username) = v_clean_username;
  END IF;

  IF v_target_id IS NULL THEN
    RAISE EXCEPTION 'Target user not found';
  END IF;

  IF v_target_id = v_uid THEN
    RAISE EXCEPTION 'You cannot add yourself as a friend';
  END IF;

  SELECT * INTO v_sender FROM public.users WHERE id = v_uid;
  SELECT * INTO v_target FROM public.users WHERE id = v_target_id;

  IF v_target.id IS NULL THEN
    RAISE EXCEPTION 'Target user not found';
  END IF;

  SELECT * INTO v_existing
  FROM public.friendships
  WHERE LEAST(requester_id, addressee_id) = LEAST(v_uid, v_target_id)
    AND GREATEST(requester_id, addressee_id) = GREATEST(v_uid, v_target_id)
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.status = 'accepted' THEN
      RAISE EXCEPTION 'You are already friends with @%', v_target.username;
    ELSIF v_existing.status = 'pending' THEN
      -- If target already requested us, auto-accept!
      IF v_existing.requester_id = v_target_id AND v_existing.addressee_id = v_uid THEN
        UPDATE public.friendships
        SET status = 'accepted'
        WHERE id = v_existing.id
        RETURNING * INTO v_result;

        INSERT INTO public.notifications (user_id, type, title, body)
        VALUES (
          v_target_id,
          'friend_accepted',
          '@' || v_sender.username || ' accepted your friend request!',
          'You can now pass links back and forth to build a streak.'
        );

        RETURN to_jsonb(v_result);
      ELSE
        RETURN to_jsonb(v_existing);
      END IF;
    ELSE
      -- Previously rejected: allow re-sending request
      UPDATE public.friendships
      SET requester_id = v_uid,
          addressee_id = v_target_id,
          status = 'pending',
          created_at = NOW()
      WHERE id = v_existing.id
      RETURNING * INTO v_result;
    END IF;
  ELSE
    INSERT INTO public.friendships (requester_id, addressee_id, status)
    VALUES (v_uid, v_target_id, 'pending')
    RETURNING * INTO v_result;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body)
  VALUES (
    v_target_id,
    'friend_request',
    'New friend request from @' || v_sender.username,
    v_sender.display_name || ' (' || v_sender.city || ') wants to link up!'
  );

  RETURN to_jsonb(v_result);
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_friend_request(
  p_friendship_id UUID,
  p_accept BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_friendship public.friendships%ROWTYPE;
  v_accepter public.users%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_friendship
  FROM public.friendships
  WHERE id = p_friendship_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Friend request not found';
  END IF;

  IF v_friendship.addressee_id <> v_uid THEN
    RAISE EXCEPTION 'Only the recipient can respond to this friend request';
  END IF;

  IF v_friendship.status <> 'pending' THEN
    RAISE EXCEPTION 'Friend request has already been responded to';
  END IF;

  UPDATE public.friendships
  SET status = CASE WHEN p_accept THEN 'accepted'::public.friendship_status ELSE 'rejected'::public.friendship_status END
  WHERE id = p_friendship_id
  RETURNING * INTO v_friendship;

  IF p_accept THEN
    SELECT * INTO v_accepter FROM public.users WHERE id = v_uid;

    INSERT INTO public.notifications (user_id, type, title, body)
    VALUES (
      v_friendship.requester_id,
      'friend_accepted',
      '@' || v_accepter.username || ' accepted your request!',
      'Send them a link to start your daily streak.'
    );
  END IF;

  RETURN to_jsonb(v_friendship);
END;
$$;

CREATE OR REPLACE FUNCTION public.nudge_friend(
  p_friendship_id UUID DEFAULT NULL,
  p_friend_user_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cfg public.game_config%ROWTYPE;
  v_friendship public.friendships%ROWTYPE;
  v_sender public.users%ROWTYPE;
  v_friend_id UUID;
  v_next_nudge_at TIMESTAMPTZ;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_cfg FROM public.game_config WHERE id = 1;

  IF p_friendship_id IS NOT NULL THEN
    SELECT * INTO v_friendship
    FROM public.friendships
    WHERE id = p_friendship_id
      AND (requester_id = v_uid OR addressee_id = v_uid)
    FOR UPDATE;
  ELSIF p_friend_user_id IS NOT NULL THEN
    SELECT * INTO v_friendship
    FROM public.friendships
    WHERE LEAST(requester_id, addressee_id) = LEAST(v_uid, p_friend_user_id)
      AND GREATEST(requester_id, addressee_id) = GREATEST(v_uid, p_friend_user_id)
    FOR UPDATE;
  ELSE
    RAISE EXCEPTION 'Friendship ID or friend user ID is required';
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Friendship not found';
  END IF;

  IF v_friendship.status <> 'accepted' THEN
    RAISE EXCEPTION 'Can only nudge accepted friends';
  END IF;

  IF v_friendship.last_nudge_at IS NOT NULL THEN
    v_next_nudge_at := v_friendship.last_nudge_at + make_interval(hours => v_cfg.nudge_cooldown_hours);
    IF v_next_nudge_at > NOW() THEN
      RAISE EXCEPTION 'Nudge is on cooldown until %', v_next_nudge_at;
    END IF;
  END IF;

  v_friend_id := CASE
    WHEN v_friendship.requester_id = v_uid THEN v_friendship.addressee_id
    ELSE v_friendship.requester_id
  END;

  UPDATE public.friendships
  SET last_nudge_at = NOW()
  WHERE id = v_friendship.id
  RETURNING * INTO v_friendship;

  SELECT * INTO v_sender FROM public.users WHERE id = v_uid;

  INSERT INTO public.notifications (user_id, type, title, body)
  VALUES (
    v_friend_id,
    'nudge',
    'Boop! @' || v_sender.username || ' nudged you!',
    'Open LinkIt and pass a link to keep your ' || v_friendship.streak_count || '-day streak alive!'
  );

  RETURN jsonb_build_object(
    'friendship_id', v_friendship.id,
    'friend_id', v_friend_id,
    'last_nudge_at', v_friendship.last_nudge_at,
    'next_nudge_at', v_friendship.last_nudge_at + make_interval(hours => v_cfg.nudge_cooldown_hours)
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 11. Cosmetics Shop RPCs: buy_cosmetic, equip_cosmetic
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.buy_cosmetic(
  p_cosmetic_id TEXT,
  p_cosmetic_type TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_item public.cosmetics_catalog%ROWTYPE;
  v_user public.users%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_item
  FROM public.cosmetics_catalog
  WHERE id = p_cosmetic_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cosmetic item % not found', p_cosmetic_id;
  END IF;

  IF p_cosmetic_type IS NOT NULL AND v_item.type <> p_cosmetic_type THEN
    RAISE EXCEPTION 'Cosmetic type mismatch for %', p_cosmetic_id;
  END IF;

  SELECT * INTO v_user
  FROM public.users
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found';
  END IF;

  IF p_cosmetic_id = ANY(v_user.unlocked_cosmetics) THEN
    RETURN jsonb_build_object(
      'cosmetic_id', p_cosmetic_id,
      'type', v_item.type,
      'already_unlocked', TRUE,
      'cost_coins', 0,
      'coins', v_user.coins,
      'unlocked_cosmetics', v_user.unlocked_cosmetics
    );
  END IF;

  IF v_user.coins < v_item.cost_coins THEN
    RAISE EXCEPTION 'Insufficient coins (need %)', v_item.cost_coins;
  END IF;

  UPDATE public.users
  SET coins = coins - v_item.cost_coins,
      unlocked_cosmetics = array_append(unlocked_cosmetics, p_cosmetic_id),
      last_active_at = NOW()
  WHERE id = v_uid
  RETURNING * INTO v_user;

  RETURN jsonb_build_object(
    'cosmetic_id', p_cosmetic_id,
    'type', v_item.type,
    'already_unlocked', FALSE,
    'cost_coins', v_item.cost_coins,
    'coins', v_user.coins,
    'unlocked_cosmetics', v_user.unlocked_cosmetics
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.equip_cosmetic(
  p_cosmetic_id TEXT,
  p_cosmetic_type TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_item public.cosmetics_catalog%ROWTYPE;
  v_user public.users%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_item
  FROM public.cosmetics_catalog
  WHERE id = p_cosmetic_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cosmetic item % not found', p_cosmetic_id;
  END IF;

  IF p_cosmetic_type IS NOT NULL AND v_item.type <> p_cosmetic_type THEN
    RAISE EXCEPTION 'Cosmetic type mismatch for %', p_cosmetic_id;
  END IF;

  SELECT * INTO v_user
  FROM public.users
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found';
  END IF;

  IF NOT (p_cosmetic_id = ANY(v_user.unlocked_cosmetics) OR v_item.cost_coins = 0) THEN
    RAISE EXCEPTION 'You must unlock % before equipping it', v_item.name;
  END IF;

  -- Ensure free default items are persisted in unlocked_cosmetics if missing
  IF NOT (p_cosmetic_id = ANY(v_user.unlocked_cosmetics)) THEN
    UPDATE public.users
    SET unlocked_cosmetics = array_append(unlocked_cosmetics, p_cosmetic_id)
    WHERE id = v_uid;
  END IF;

  IF v_item.type = 'link_skin' THEN
    UPDATE public.users
    SET equipped_link_skin = p_cosmetic_id,
        last_active_at = NOW()
    WHERE id = v_uid
    RETURNING * INTO v_user;
  ELSE
    UPDATE public.users
    SET equipped_thread_color = p_cosmetic_id,
        last_active_at = NOW()
    WHERE id = v_uid
    RETURNING * INTO v_user;
  END IF;

  RETURN jsonb_build_object(
    'cosmetic_id', p_cosmetic_id,
    'type', v_item.type,
    'equipped_link_skin', v_user.equipped_link_skin,
    'equipped_thread_color', v_user.equipped_thread_color
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 12. get_leaderboard(p_scope, p_category, p_user_id)
--     Scopes: 'world' | 'country' | 'friends'
--     Categories: 'longest' | 'globetrotters' | 'top_players'
--     Country rules:
--       - 'longest': creator OR current_holder is in v_user_country.
--       - 'globetrotters' (Trotamundos Nacional): creator/holder in v_user_country
--         OR >= 2 distinct cities in v_user_country, ranked strictly by distinct
--         cities visited inside v_user_country.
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
        ORDER BY u.points DESC, u.links_passed_count DESC, u.created_at ASC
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
          (sl.status = 'active') DESC,
          sl.total_distance_km DESC,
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

-- -----------------------------------------------------------------------------
-- 13. Convenience Profile & Notification RPCs
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_user_profile(
  p_username TEXT DEFAULT NULL,
  p_display_name TEXT DEFAULT NULL,
  p_avatar_url TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_country TEXT DEFAULT NULL,
  p_country_code TEXT DEFAULT NULL,
  p_lat DOUBLE PRECISION DEFAULT NULL,
  p_lng DOUBLE PRECISION DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_clean_username TEXT;
  v_prev_city TEXT;
  v_prev_lat DOUBLE PRECISION;
  v_prev_lng DOUBLE PRECISION;
  v_user public.users%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT city, lat, lng
  INTO v_prev_city, v_prev_lat, v_prev_lng
  FROM public.users
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found';
  END IF;

  IF p_username IS NOT NULL THEN
    v_clean_username := LOWER(LTRIM(TRIM(p_username), '@'));
    IF char_length(v_clean_username) < 2 OR char_length(v_clean_username) > 32 THEN
      RAISE EXCEPTION 'Username must be between 2 and 32 characters';
    END IF;
    IF v_clean_username !~ '^[a-z0-9_]+$' THEN
      RAISE EXCEPTION 'Username can only contain lowercase letters, numbers, and underscores';
    END IF;
    IF EXISTS (SELECT 1 FROM public.users WHERE LOWER(username) = v_clean_username AND id <> v_uid) THEN
      RAISE EXCEPTION 'Username @% is already taken', v_clean_username;
    END IF;
  END IF;

  UPDATE public.users
  SET username = COALESCE(v_clean_username, username),
      display_name = COALESCE(NULLIF(TRIM(p_display_name), ''), display_name),
      avatar_url = COALESCE(NULLIF(TRIM(p_avatar_url), ''), avatar_url),
      city = COALESCE(NULLIF(TRIM(p_city), ''), city),
      country = COALESCE(NULLIF(TRIM(p_country), ''), country),
      country_code = COALESCE(NULLIF(UPPER(TRIM(p_country_code)), ''), country_code),
      lat = COALESCE(p_lat, lat),
      lng = COALESCE(p_lng, lng),
      last_active_at = NOW()
  WHERE id = v_uid
  RETURNING * INTO v_user;

  -- Backfill initial spawn pass coordinates if user signed up before geolocation resolved
  IF v_prev_city = 'Unknown' AND v_prev_lat = 0 AND v_prev_lng = 0
     AND v_user.city <> 'Unknown' AND (v_user.lat <> 0 OR v_user.lng <> 0) THEN
    UPDATE public.link_passes
    SET city = v_user.city,
        country = v_user.country,
        country_code = v_user.country_code,
        lat = v_user.lat,
        lng = v_user.lng
    WHERE to_user_id = v_uid
      AND pass_type = 'spawn'
      AND city = 'Unknown'
      AND lat = 0
      AND lng = 0;
  END IF;

  RETURN to_jsonb(v_user);
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_notifications_read(
  p_notification_ids UUID[] DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_updated INTEGER := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_notification_ids IS NULL OR ARRAY_LENGTH(p_notification_ids, 1) IS NULL THEN
    UPDATE public.notifications
    SET read = TRUE
    WHERE user_id = v_uid
      AND read = FALSE;
  ELSE
    UPDATE public.notifications
    SET read = TRUE
    WHERE user_id = v_uid
      AND id = ANY(p_notification_ids)
      AND read = FALSE;
  END IF;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated;
END;
$$;
