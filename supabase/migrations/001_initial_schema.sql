-- =============================================================================
-- LinkIt - Migration 001: Initial Schema, Game Config Singleton & Helpers
-- =============================================================================
-- Safe to run on Supabase PostgreSQL 15+ (and compatible with local resets).
-- Every balance parameter lives in public.game_config (id = 1) so rules can be
-- tuned directly in Supabase Studio without redeploying SQL logic.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Enum Types
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  CREATE TYPE public.link_material AS ENUM (
    'wood',
    'iron',
    'platinum',
    'gold',
    'diamond'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.link_status AS ENUM (
    'active',
    'dead'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.pass_type_enum AS ENUM (
    'spawn',
    'contact',
    'random',
    'repeat',
    'boomerang_return',
    'invite_claim'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.friendship_status AS ENUM (
    'pending',
    'accepted',
    'rejected'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- -----------------------------------------------------------------------------
-- 2. Configurable Balance Singleton (public.game_config)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.game_config (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),

  -- Economy & Onboarding
  initial_coins INTEGER NOT NULL DEFAULT 50 CHECK (initial_coins >= 0),

  -- Points awarded per pass & action
  pts_pass_contact_new INTEGER NOT NULL DEFAULT 5,
  pts_pass_random_new INTEGER NOT NULL DEFAULT 2,
  pts_pass_repeat INTEGER NOT NULL DEFAULT 1,
  pts_expire_holder INTEGER NOT NULL DEFAULT -5,
  pts_expire_prev_holder INTEGER NOT NULL DEFAULT -2,
  pts_cheer INTEGER NOT NULL DEFAULT 1,

  -- Coins awarded per pass
  coins_pass_contact_new INTEGER NOT NULL DEFAULT 5 CHECK (coins_pass_contact_new >= 0),
  coins_pass_random_new INTEGER NOT NULL DEFAULT 3 CHECK (coins_pass_random_new >= 0),
  coins_pass_repeat INTEGER NOT NULL DEFAULT 1 CHECK (coins_pass_repeat >= 0),

  -- Weighted material spawn probabilities
  weight_wood INTEGER NOT NULL DEFAULT 40 CHECK (weight_wood >= 0),
  weight_iron INTEGER NOT NULL DEFAULT 30 CHECK (weight_iron >= 0),
  weight_platinum INTEGER NOT NULL DEFAULT 15 CHECK (weight_platinum >= 0),
  weight_gold INTEGER NOT NULL DEFAULT 10 CHECK (weight_gold >= 0),
  weight_diamond INTEGER NOT NULL DEFAULT 5 CHECK (weight_diamond >= 0),

  -- Material base durations (hours)
  hours_wood INTEGER NOT NULL DEFAULT 1 CHECK (hours_wood > 0),
  hours_iron INTEGER NOT NULL DEFAULT 4 CHECK (hours_iron > 0),
  hours_platinum INTEGER NOT NULL DEFAULT 6 CHECK (hours_platinum > 0),
  hours_gold INTEGER NOT NULL DEFAULT 12 CHECK (hours_gold > 0),
  hours_diamond INTEGER NOT NULL DEFAULT 24 CHECK (hours_diamond > 0),

  -- Spawner rules
  spawn_interval_minutes INTEGER NOT NULL DEFAULT 60 CHECK (spawn_interval_minutes > 0),
  max_held_from_spawn INTEGER NOT NULL DEFAULT 5 CHECK (max_held_from_spawn > 0),

  -- Tactical Add-ons
  life_extension_hours INTEGER NOT NULL DEFAULT 2 CHECK (life_extension_hours > 0),
  life_extension_cost INTEGER NOT NULL DEFAULT 10 CHECK (life_extension_cost >= 0),
  boomerang_cost INTEGER NOT NULL DEFAULT 25 CHECK (boomerang_cost >= 0),
  boomerang_return_hours INTEGER NOT NULL DEFAULT 1 CHECK (boomerang_return_hours > 0),

  -- UI/UX & Social thresholds
  low_time_threshold_ratio DOUBLE PRECISION NOT NULL DEFAULT 0.20
    CHECK (low_time_threshold_ratio > 0 AND low_time_threshold_ratio < 1),
  nudge_cooldown_hours INTEGER NOT NULL DEFAULT 4 CHECK (nudge_cooldown_hours >= 0),

  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure singleton row id = 1 always exists
INSERT INTO public.game_config (
  id,
  initial_coins,
  pts_pass_contact_new,
  pts_pass_random_new,
  pts_pass_repeat,
  pts_expire_holder,
  pts_expire_prev_holder,
  pts_cheer,
  coins_pass_contact_new,
  coins_pass_random_new,
  coins_pass_repeat,
  weight_wood,
  weight_iron,
  weight_platinum,
  weight_gold,
  weight_diamond,
  hours_wood,
  hours_iron,
  hours_platinum,
  hours_gold,
  hours_diamond,
  spawn_interval_minutes,
  max_held_from_spawn,
  life_extension_hours,
  life_extension_cost,
  boomerang_cost,
  boomerang_return_hours,
  low_time_threshold_ratio,
  nudge_cooldown_hours
) VALUES (
  1,
  50,
  5, 2, 1, -5, -2, 1,
  5, 3, 1,
  40, 30, 15, 10, 5,
  1, 4, 6, 12, 24,
  60, 5,
  2, 10, 25, 1,
  0.20, 4
)
ON CONFLICT (id) DO NOTHING;

-- Keep updated_at current when edited in Supabase Studio
CREATE OR REPLACE FUNCTION public.touch_game_config_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_game_config_updated_at ON public.game_config;
CREATE TRIGGER trg_game_config_updated_at
  BEFORE UPDATE ON public.game_config
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_game_config_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Cosmetics Catalog (Shop items & prices editable in Studio)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cosmetics_catalog (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('link_skin', 'thread_color')),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cost_coins INTEGER NOT NULL DEFAULT 0 CHECK (cost_coins >= 0),
  asset_url TEXT,
  color_value TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.cosmetics_catalog (id, type, name, description, cost_coins, asset_url, color_value, sort_order)
VALUES
  ('sky_crystal',   'link_skin',    'Sky Crystal',   'Sparkling pastel sky-blue crystal link.',                 0,  '/assets/links/sky_crystal.png',  '#BCE0FD', 1),
  ('rustic_oak',    'link_skin',    'Rustic Oak',    'Handcrafted warm oak link with brass pin accents.',      30, '/assets/links/rustic_oak.png',   '#C69C6D', 2),
  ('sunset_coral',  'link_skin',    'Sunset Coral',  'Glossy ceramic coral and peach gradient link.',          45, '/assets/links/sunset_coral.png', '#FF7E67', 3),
  ('royal_mint',    'link_skin',    'Royal Mint',    'Translucent mint jade-glass link with subtle gold trim.', 60, '/assets/links/royal_mint.png',   '#68C3A3', 4),
  ('classic_coral', 'thread_color', 'Classic Coral', 'Signature warm coral route arc.',                         0,  NULL, '#FF7E67', 1),
  ('mint_breeze',   'thread_color', 'Mint Breeze',   'Fresh pastel mint trail across the globe.',              25, NULL, '#68C3A3', 2),
  ('golden_trail',  'thread_color', 'Golden Trail',  'Luminous butter-gold thread.',                           40, NULL, '#FFD166', 3),
  ('rainbow_spark', 'thread_color', 'Rainbow Spark', 'Prismatic multi-stop pastel gradient thread.',           75, NULL, 'linear-gradient(90deg, #FF7E67, #FFD166, #68C3A3, #BCE0FD)', 4)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 4. Core Tables
-- -----------------------------------------------------------------------------

-- 4a. Users (matches auth.users UUID)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL CHECK (char_length(username) BETWEEN 2 AND 32),
  display_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '/assets/avatars/alex.png',
  points INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 50 CHECK (coins >= 0),
  city TEXT NOT NULL DEFAULT 'Unknown',
  country TEXT NOT NULL DEFAULT 'Unknown',
  country_code TEXT NOT NULL DEFAULT 'XX',
  lat DOUBLE PRECISION NOT NULL DEFAULT 0,
  lng DOUBLE PRECISION NOT NULL DEFAULT 0,
  equipped_link_skin TEXT NOT NULL DEFAULT 'sky_crystal',
  equipped_thread_color TEXT NOT NULL DEFAULT 'classic_coral',
  unlocked_cosmetics TEXT[] NOT NULL DEFAULT ARRAY['sky_crystal', 'classic_coral']::TEXT[],
  links_passed_count INTEGER NOT NULL DEFAULT 0 CHECK (links_passed_count >= 0),
  links_created_count INTEGER NOT NULL DEFAULT 0 CHECK (links_created_count >= 0),
  max_distance_km DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (max_distance_km >= 0),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_points_desc ON public.users (points DESC);
CREATE INDEX IF NOT EXISTS idx_users_country_lower ON public.users (LOWER(country));
CREATE INDEX IF NOT EXISTS idx_users_username_lower ON public.users (LOWER(username));
CREATE INDEX IF NOT EXISTS idx_users_last_active_at ON public.users (last_active_at DESC);

-- 4b. Links (Hot-potato chains)
CREATE TABLE IF NOT EXISTS public.links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  short_code TEXT UNIQUE NOT NULL,
  creator_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  current_holder_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  previous_holder_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  material public.link_material NOT NULL,
  duration_hours INTEGER NOT NULL CHECK (duration_hours > 0),
  bonus_hours INTEGER NOT NULL DEFAULT 0 CHECK (bonus_hours >= 0),
  status public.link_status NOT NULL DEFAULT 'active',
  has_boomerang BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  unique_holders_count INTEGER NOT NULL DEFAULT 1 CHECK (unique_holders_count >= 1),
  unique_countries_count INTEGER NOT NULL DEFAULT 1 CHECK (unique_countries_count >= 1),
  unique_cities_count INTEGER NOT NULL DEFAULT 1 CHECK (unique_cities_count >= 1),
  total_distance_km DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (total_distance_km >= 0),
  cheers_count INTEGER NOT NULL DEFAULT 0 CHECK (cheers_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_links_holder_status ON public.links (current_holder_id, status);
CREATE INDEX IF NOT EXISTS idx_links_status_expires ON public.links (status, expires_at);
CREATE INDEX IF NOT EXISTS idx_links_creator_status ON public.links (creator_id, status);
CREATE INDEX IF NOT EXISTS idx_links_unique_holders_desc ON public.links (unique_holders_count DESC);
CREATE INDEX IF NOT EXISTS idx_links_unique_countries_desc ON public.links (unique_countries_count DESC);
CREATE INDEX IF NOT EXISTS idx_links_unique_cities_desc ON public.links (unique_cities_count DESC);

-- 4c. Link Passes (Chain travel history)
CREATE TABLE IF NOT EXISTS public.link_passes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id UUID NOT NULL REFERENCES public.links(id) ON DELETE CASCADE,
  from_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  to_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  pass_type public.pass_type_enum NOT NULL,
  city TEXT NOT NULL DEFAULT 'Unknown',
  country TEXT NOT NULL DEFAULT 'Unknown',
  country_code TEXT NOT NULL DEFAULT 'XX',
  lat DOUBLE PRECISION NOT NULL DEFAULT 0,
  lng DOUBLE PRECISION NOT NULL DEFAULT 0,
  distance_km DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (distance_km >= 0),
  passed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_link_passes_link_id_passed ON public.link_passes (link_id, passed_at ASC);
CREATE INDEX IF NOT EXISTS idx_link_passes_to_user_id ON public.link_passes (to_user_id, passed_at DESC);
CREATE INDEX IF NOT EXISTS idx_link_passes_country_lower ON public.link_passes (LOWER(country));

-- 4d. Friendships
CREATE TABLE IF NOT EXISTS public.friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  addressee_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status public.friendship_status NOT NULL DEFAULT 'pending',
  streak_count INTEGER NOT NULL DEFAULT 0 CHECK (streak_count >= 0),
  last_pass_at TIMESTAMPTZ,
  last_nudge_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_friendships_not_self CHECK (requester_id <> addressee_id)
);

-- Prevent duplicate directional or inverse pairs
CREATE UNIQUE INDEX IF NOT EXISTS idx_friendships_unique_pair
  ON public.friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));
CREATE INDEX IF NOT EXISTS idx_friendships_requester ON public.friendships (requester_id, status);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON public.friendships (addressee_id, status);

-- 4e. Chain Cheers (1 cheer per user per chain per UTC day)
CREATE TABLE IF NOT EXISTS public.chain_cheers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id UUID NOT NULL REFERENCES public.links(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  cheered_on DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_chain_cheers_daily UNIQUE (link_id, user_id, cheered_on)
);

CREATE INDEX IF NOT EXISTS idx_chain_cheers_link_id ON public.chain_cheers (link_id);

-- 4f. Link Claims (WhatsApp / viral invite claim links)
CREATE TABLE IF NOT EXISTS public.link_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  short_code TEXT NOT NULL,
  link_id UUID NOT NULL REFERENCES public.links(id) ON DELETE CASCADE,
  from_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  claimed_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  claimed_at TIMESTAMPTZ
);

-- Only one unclaimed invite can be open per short_code at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_link_claims_open_short_code
  ON public.link_claims (UPPER(short_code))
  WHERE claimed_by_user_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_link_claims_link_id ON public.link_claims (link_id);

-- 4g. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link_code TEXT,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id, read, created_at DESC);

-- -----------------------------------------------------------------------------
-- 5. Great-Circle Distance Helper (public.haversine_km)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.haversine_km(
  lat1 DOUBLE PRECISION,
  lng1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION,
  lng2 DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN lat1 IS NULL OR lng1 IS NULL OR lat2 IS NULL OR lng2 IS NULL THEN 0.0::DOUBLE PRECISION
    WHEN lat1 = lat2 AND lng1 = lng2 THEN 0.0::DOUBLE PRECISION
    ELSE (
      2.0 * 6371.0 * ASIN(
        SQRT(
          LEAST(
            1.0::DOUBLE PRECISION,
            GREATEST(
              0.0::DOUBLE PRECISION,
              POWER(SIN(RADIANS(lat2 - lat1) / 2.0), 2)
              + COS(RADIANS(lat1)) * COS(RADIANS(lat2))
              * POWER(SIN(RADIANS(lng2 - lng1) / 2.0), 2)
            )
          )
        )
      )
    )
  END;
$$;
