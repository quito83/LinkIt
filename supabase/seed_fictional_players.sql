-- =============================================================================
-- LinkIt - Fictional Players Seed (Japan, USA & Spain)
-- =============================================================================
-- Idempotent seed script to populate 9 fictional global players (3 Japan,
-- 3 USA, 3 Spain) ready for Random Global passes and friend search without
-- creating fake starter chains or polluting the Top Players ranking.
--
-- Notes:
-- - `skip_initial_link: true` prevents the `handle_new_user` trigger from
--   spawning starter links for these accounts.
-- - `last_active_at` is set to `NOW() - INTERVAL '14 days'` so `spawn_hourly_links()`
--   (which spawns only for users active within the last 7 days) will not create
--   unwanted hourly bot chains, while `pass_link_random()` (Random Global) and
--   player search still pick them up with full city/country coordinates.
--
-- Run in Supabase Dashboard -> SQL Editor (or via `supabase db execute`).
-- =============================================================================

INSERT INTO auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change
)
VALUES
  -- Japan (JP)
  ('33333333-3333-4333-8333-333333333301', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hana.tokyo@linkit.demo',  '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"hana_tokyo","display_name":"Hana Sato","skip_initial_link":true}',       NOW() - INTERVAL '20 days', NOW(), '', '', '', ''),
  ('33333333-3333-4333-8333-333333333302', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kenji.osaka@linkit.demo', '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"kenji_osaka","display_name":"Kenji Takahashi","skip_initial_link":true}', NOW() - INTERVAL '20 days', NOW(), '', '', '', ''),
  ('33333333-3333-4333-8333-333333333303', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'yumi.kyoto@linkit.demo',  '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"yumi_kyoto","display_name":"Yumi Nakamura","skip_initial_link":true}',   NOW() - INTERVAL '20 days', NOW(), '', '', '', ''),

  -- United States (US)
  ('33333333-3333-4333-8333-333333333304', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'alex.sf@linkit.demo',     '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"alex_sf","display_name":"Alex Rivera","skip_initial_link":true}',         NOW() - INTERVAL '20 days', NOW(), '', '', '', ''),
  ('33333333-3333-4333-8333-333333333305', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'maya.nyc@linkit.demo',    '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"maya_nyc","display_name":"Maya Chen","skip_initial_link":true}',          NOW() - INTERVAL '20 days', NOW(), '', '', '', ''),
  ('33333333-3333-4333-8333-333333333306', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'leo.austin@linkit.demo',  '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"leo_austin","display_name":"Leo Morales","skip_initial_link":true}',      NOW() - INTERVAL '20 days', NOW(), '', '', '', ''),

  -- Spain (ES)
  ('33333333-3333-4333-8333-333333333307', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mateo.mad@linkit.demo',   '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"mateo_mad","display_name":"Mateo Ruiz","skip_initial_link":true}',        NOW() - INTERVAL '20 days', NOW(), '', '', '', ''),
  ('33333333-3333-4333-8333-333333333308', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lucia.bcn@linkit.demo',   '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"lucia_bcn","display_name":"Lucia Navarro","skip_initial_link":true}',     NOW() - INTERVAL '20 days', NOW(), '', '', '', ''),
  ('33333333-3333-4333-8333-333333333309', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'diego.svq@linkit.demo',   '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"diego_svq","display_name":"Diego Serrano","skip_initial_link":true}',     NOW() - INTERVAL '20 days', NOW(), '', '', '', '')
ON CONFLICT (id) DO NOTHING;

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
  lng,
  equipped_link_skin,
  equipped_thread_color,
  unlocked_cosmetics,
  links_passed_count,
  links_created_count,
  max_distance_km,
  last_active_at
)
VALUES
  -- Japan (JP)
  ('33333333-3333-4333-8333-333333333301', 'hana_tokyo',  'Hana Sato',       '/assets/avatars/hana.png',  0, 50, 'Tokyo',         'Japan',         'JP', 35.6762,  139.6503, 'sky_crystal',  'rainbow_spark', ARRAY['sky_crystal', 'classic_coral', 'rainbow_spark'], 0, 0, 0, NOW() - INTERVAL '14 days'),
  ('33333333-3333-4333-8333-333333333302', 'kenji_osaka', 'Kenji Takahashi', '/assets/avatars/kenji.png', 0, 50, 'Osaka',         'Japan',         'JP', 34.6937,  135.5023, 'royal_mint',   'classic_coral', ARRAY['sky_crystal', 'royal_mint', 'classic_coral'],    0, 0, 0, NOW() - INTERVAL '14 days'),
  ('33333333-3333-4333-8333-333333333303', 'yumi_kyoto',  'Yumi Nakamura',   '/assets/avatars/clara.png', 0, 50, 'Kyoto',         'Japan',         'JP', 35.0116,  135.7681, 'sunset_coral', 'golden_trail',  ARRAY['sky_crystal', 'sunset_coral', 'classic_coral'],  0, 0, 0, NOW() - INTERVAL '14 days'),

  -- United States (US)
  ('33333333-3333-4333-8333-333333333304', 'alex_sf',     'Alex Rivera',     '/assets/avatars/alex.png',  0, 50, 'San Francisco', 'United States', 'US', 37.7749, -122.4194, 'sky_crystal',  'classic_coral', ARRAY['sky_crystal', 'classic_coral'],                  0, 0, 0, NOW() - INTERVAL '14 days'),
  ('33333333-3333-4333-8333-333333333305', 'maya_nyc',    'Maya Chen',       '/assets/avatars/nina.png',  0, 50, 'New York',      'United States', 'US', 40.7128,  -74.0060, 'sky_crystal',  'mint_breeze',   ARRAY['sky_crystal', 'classic_coral', 'mint_breeze'],   0, 0, 0, NOW() - INTERVAL '14 days'),
  ('33333333-3333-4333-8333-333333333306', 'leo_austin',  'Leo Morales',     '/assets/avatars/lucas.png', 0, 50, 'Austin',        'United States', 'US', 30.2672,  -97.7431, 'rustic_oak',   'classic_coral', ARRAY['sky_crystal', 'rustic_oak', 'classic_coral'],    0, 0, 0, NOW() - INTERVAL '14 days'),

  -- Spain (ES)
  ('33333333-3333-4333-8333-333333333307', 'mateo_mad',   'Mateo Ruiz',      '/assets/avatars/mateo.png', 0, 50, 'Madrid',        'Spain',         'ES', 40.4168,   -3.7038, 'royal_mint',   'mint_breeze',   ARRAY['sky_crystal', 'royal_mint', 'classic_coral'],    0, 0, 0, NOW() - INTERVAL '14 days'),
  ('33333333-3333-4333-8333-333333333308', 'lucia_bcn',   'Lucia Navarro',   '/assets/avatars/sofia.png', 0, 50, 'Barcelona',     'Spain',         'ES', 41.3874,    2.1686, 'sunset_coral', 'golden_trail',  ARRAY['sky_crystal', 'sunset_coral', 'classic_coral'],  0, 0, 0, NOW() - INTERVAL '14 days'),
  ('33333333-3333-4333-8333-333333333309', 'diego_svq',   'Diego Serrano',   '/assets/avatars/liam.png',  0, 50, 'Sevilla',       'Spain',         'ES', 37.3891,   -5.9845, 'sky_crystal',  'classic_coral', ARRAY['sky_crystal', 'classic_coral'],                  0, 0, 0, NOW() - INTERVAL '14 days')
ON CONFLICT (id) DO UPDATE SET
  username              = EXCLUDED.username,
  display_name          = EXCLUDED.display_name,
  avatar_url            = EXCLUDED.avatar_url,
  city                  = EXCLUDED.city,
  country               = EXCLUDED.country,
  country_code          = EXCLUDED.country_code,
  lat                   = EXCLUDED.lat,
  lng                   = EXCLUDED.lng,
  equipped_link_skin    = EXCLUDED.equipped_link_skin,
  equipped_thread_color = EXCLUDED.equipped_thread_color,
  unlocked_cosmetics    = EXCLUDED.unlocked_cosmetics,
  last_active_at        = EXCLUDED.last_active_at;
