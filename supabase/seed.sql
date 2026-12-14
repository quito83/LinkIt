-- =============================================================================
-- LinkIt - Seed Data (Demo World, 15 Global Players, Active Chains & Streaks)
-- =============================================================================
-- Idempotent seed script for local development and Supabase SQL Editor testing.
-- Mirrors src/lib/data/seedData.ts (Alex, Sofia, Mateo, Hana, Lucas, Nina, Omar,
-- Kenji, Clara, Liam, Maya, Leo, Elena, Amara, Chloe) with clean separation
-- between World mega-chains, Friends chains, and My Country (US) chains.
-- =============================================================================

-- Ensure game_config singleton row is present with default balance values
INSERT INTO public.game_config (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 1. Seed Auth Users (trigger provisions public.users; skip_initial_link = true
--    prevents random onboarding links from colliding with deterministic seed)
-- -----------------------------------------------------------------------------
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
  ('11111111-1111-4111-8111-111111111101', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'alex@linkit.demo',  '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"alex_wander","full_name":"Alex Rivera","skip_initial_link":true}',        NOW() - INTERVAL '14 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111102', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sofia@linkit.demo', '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"sofia_ar","full_name":"Sofia Mendez","skip_initial_link":true}',          NOW() - INTERVAL '20 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111103', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mateo@linkit.demo', '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"mateo_es","full_name":"Mateo Ruiz","skip_initial_link":true}',            NOW() - INTERVAL '25 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111104', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hana@linkit.demo',  '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"hana_jp","full_name":"Hana Sato","skip_initial_link":true}',              NOW() - INTERVAL '22 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111105', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lucas@linkit.demo', '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"lucas_br","full_name":"Lucas Silva","skip_initial_link":true}',           NOW() - INTERVAL '18 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111106', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nina@linkit.demo',  '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"nina_de","full_name":"Nina Weber","skip_initial_link":true}',             NOW() - INTERVAL '12 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111107', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'omar@linkit.demo',  '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"omar_eg","full_name":"Omar Hassan","skip_initial_link":true}',            NOW() - INTERVAL '10 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111108', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kenji@linkit.demo', '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"kenji","full_name":"Kenji Takahashi","skip_initial_link":true}',          NOW() - INTERVAL '19 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111109', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'clara@linkit.demo', '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"clara_br","full_name":"Clara Oliveira","skip_initial_link":true}',        NOW() - INTERVAL '16 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111110', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'liam@linkit.demo',  '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"liam_uk","full_name":"Liam Murphy","skip_initial_link":true}',            NOW() - INTERVAL '15 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'maya@linkit.demo',  '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"maya_ny","full_name":"Maya Chen","skip_initial_link":true}',              NOW() - INTERVAL '11 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111112', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'leo@linkit.demo',   '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"leo_tx","full_name":"Leo Morales","skip_initial_link":true}',             NOW() - INTERVAL '9 days',  NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111113', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'elena@linkit.demo', '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"elena_gr","full_name":"Elena Papadopoulos","skip_initial_link":true}',   NOW() - INTERVAL '13 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111114', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'amara@linkit.demo', '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"amara_ng","full_name":"Amara Okafor","skip_initial_link":true}',         NOW() - INTERVAL '17 days', NOW(), '', '', '', ''),
  ('11111111-1111-4111-8111-111111111115', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'chloe@linkit.demo', '$2a$10$demoHashOnlyNotForPasswordLogin0000000000000000000000', NOW(), '{"provider":"email","providers":["email"]}', '{"username":"chloe_chi","full_name":"Chloe Bennett","skip_initial_link":true}',       NOW() - INTERVAL '10 days', NOW(), '', '', '', '')
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. Seed Public User Profiles (Full geolocation, stats & unlocked cosmetics)
-- -----------------------------------------------------------------------------
INSERT INTO public.users (
  id, username, display_name, avatar_url, points, coins,
  city, country, country_code, lat, lng,
  equipped_link_skin, equipped_thread_color, unlocked_cosmetics,
  links_passed_count, links_created_count, max_distance_km, last_active_at
)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'alex_wander', 'Alex Rivera',        '/assets/avatars/alex.png',  145, 50,  'San Francisco',  'United States',  'US',  37.7749, -122.4194, 'sky_crystal',   'classic_coral', ARRAY['sky_crystal', 'rustic_oak', 'classic_coral'],                         28, 6,  8274.6,  NOW() - INTERVAL '2 minutes'),
  ('11111111-1111-4111-8111-111111111102', 'sofia_ar',    'Sofia Mendez',       '/assets/avatars/sofia.png', 295, 92,  'Buenos Aires',   'Argentina',      'AR', -34.6037,  -58.3816, 'sunset_coral',  'golden_trail',  ARRAY['sky_crystal', 'sunset_coral', 'classic_coral', 'golden_trail'],       41, 9,  11104.2, NOW() - INTERVAL '5 minutes'),
  ('11111111-1111-4111-8111-111111111103', 'mateo_es',    'Mateo Ruiz',         '/assets/avatars/mateo.png', 410, 120, 'Madrid',         'Spain',          'ES',  40.4168,   -3.7038, 'royal_mint',    'mint_breeze',   ARRAY['sky_crystal', 'royal_mint', 'classic_coral', 'mint_breeze'],          64, 14, 10042.5, NOW() - INTERVAL '12 minutes'),
  ('11111111-1111-4111-8111-111111111104', 'hana_jp',     'Hana Sato',          '/assets/avatars/hana.png',  365, 85,  'Tokyo',          'Japan',          'JP',  35.6762,  139.6503, 'sky_crystal',   'rainbow_spark', ARRAY['sky_crystal', 'classic_coral', 'rainbow_spark'],                      55, 11, 9560.1,  NOW() - INTERVAL '4 minutes'),
  ('11111111-1111-4111-8111-111111111105', 'lucas_br',    'Lucas Silva',        '/assets/avatars/lucas.png', 190, 64,  'Sao Paulo',      'Brazil',         'BR', -23.5505,  -46.6333, 'rustic_oak',    'classic_coral', ARRAY['sky_crystal', 'rustic_oak', 'classic_coral'],                         32, 7,  9495.8,  NOW() - INTERVAL '25 minutes'),
  ('11111111-1111-4111-8111-111111111106', 'nina_de',     'Nina Weber',         '/assets/avatars/nina.png',  215, 70,  'Berlin',         'Germany',        'DE',  52.5200,   13.4050, 'sky_crystal',   'mint_breeze',   ARRAY['sky_crystal', 'classic_coral', 'mint_breeze'],                        37, 8,  8916.3,  NOW() - INTERVAL '1 hour'),
  ('11111111-1111-4111-8111-111111111107', 'omar_eg',     'Omar Hassan',        '/assets/avatars/omar.png',  175, 58,  'Cairo',          'Egypt',          'EG',  30.0444,   31.2357, 'rustic_oak',    'golden_trail',  ARRAY['sky_crystal', 'rustic_oak', 'classic_coral', 'golden_trail'],         29, 5,  9572.6,  NOW() - INTERVAL '3 hours'),
  ('11111111-1111-4111-8111-111111111108', 'kenji',       'Kenji Takahashi',    '/assets/avatars/kenji.png', 278, 76,  'Osaka',          'Japan',          'JP',  34.6937,  135.5023, 'royal_mint',    'classic_coral', ARRAY['sky_crystal', 'royal_mint', 'classic_coral'],                         44, 10, 9240.0,  NOW() - INTERVAL '18 minutes'),
  ('11111111-1111-4111-8111-111111111109', 'clara_br',    'Clara Oliveira',     '/assets/avatars/clara.png', 230, 68,  'Rio de Janeiro', 'Brazil',         'BR', -22.9068,  -43.1729, 'sunset_coral',  'classic_coral', ARRAY['sky_crystal', 'sunset_coral', 'classic_coral'],                       39, 8,  9264.1,  NOW() - INTERVAL '40 minutes'),
  ('11111111-1111-4111-8111-111111111110', 'liam_uk',     'Liam Murphy',        '/assets/avatars/liam.png',  260, 74,  'London',         'United Kingdom', 'GB',  51.5074,   -0.1278, 'sky_crystal',   'mint_breeze',   ARRAY['sky_crystal', 'classic_coral', 'mint_breeze'],                        46, 9,  9560.4,  NOW() - INTERVAL '8 minutes'),
  ('11111111-1111-4111-8111-111111111111', 'maya_ny',     'Maya Chen',          '/assets/avatars/clara.png', 185, 62,  'New York',       'United States',  'US',  40.7128,  -74.0060, 'sky_crystal',   'classic_coral', ARRAY['sky_crystal', 'classic_coral'],                                       26, 5,  5570.2,  NOW() - INTERVAL '30 minutes'),
  ('11111111-1111-4111-8111-111111111112', 'leo_tx',      'Leo Morales',        '/assets/avatars/mateo.png', 130, 48,  'Austin',         'United States',  'US',  30.2672,  -97.7431, 'sky_crystal',   'classic_coral', ARRAY['sky_crystal', 'classic_coral'],                                       19, 4,  4170.5,  NOW() - INTERVAL '2 hours'),
  ('11111111-1111-4111-8111-111111111113', 'elena_gr',    'Elena Papadopoulos', '/assets/avatars/sofia.png', 205, 60,  'Athens',         'Greece',         'GR',  37.9838,   23.7275, 'sky_crystal',   'classic_coral', ARRAY['sky_crystal', 'classic_coral'],                                       34, 7,  8420.0,  NOW() - INTERVAL '45 minutes'),
  ('11111111-1111-4111-8111-111111111114', 'amara_ng',    'Amara Okafor',       '/assets/avatars/clara.png', 248, 72,  'Lagos',          'Nigeria',        'NG',   6.5244,    3.3792, 'sunset_coral',  'golden_trail',  ARRAY['sky_crystal', 'sunset_coral', 'classic_coral', 'golden_trail'],       38, 8,  9810.0,  NOW() - INTERVAL '55 minutes'),
  ('11111111-1111-4111-8111-111111111115', 'chloe_chi',   'Chloe Bennett',      '/assets/avatars/nina.png',  162, 55,  'Chicago',        'United States',  'US',  41.8781,  -87.6298, 'sky_crystal',   'classic_coral', ARRAY['sky_crystal', 'classic_coral'],                                       22, 4,  3980.0,  NOW() - INTERVAL '35 minutes')
ON CONFLICT (id) DO UPDATE SET
  username              = EXCLUDED.username,
  display_name          = EXCLUDED.display_name,
  avatar_url            = EXCLUDED.avatar_url,
  points                = EXCLUDED.points,
  coins                 = EXCLUDED.coins,
  city                  = EXCLUDED.city,
  country               = EXCLUDED.country,
  country_code          = EXCLUDED.country_code,
  lat                   = EXCLUDED.lat,
  lng                   = EXCLUDED.lng,
  equipped_link_skin    = EXCLUDED.equipped_link_skin,
  equipped_thread_color = EXCLUDED.equipped_thread_color,
  unlocked_cosmetics    = EXCLUDED.unlocked_cosmetics,
  links_passed_count    = EXCLUDED.links_passed_count,
  links_created_count   = EXCLUDED.links_created_count,
  max_distance_km       = EXCLUDED.max_distance_km,
  last_active_at        = EXCLUDED.last_active_at;

-- -----------------------------------------------------------------------------
-- 3. Seed Active & Historical Chains (Links)
-- -----------------------------------------------------------------------------
INSERT INTO public.links (
  id, short_code, creator_id, current_holder_id, previous_holder_id,
  material, duration_hours, bonus_hours, status, has_boomerang, expires_at,
  unique_holders_count, unique_countries_count, unique_cities_count, total_distance_km, cheers_count, created_at
)
VALUES
  -- Alex holds #LNK-8492 (Diamond, healthy timer, 14 people / 4 countries / 4 cities)
  (
    '22222222-2222-4222-8222-222222222201',
    'LNK-8492',
    '11111111-1111-4111-8111-111111111102', -- sofia_ar
    '11111111-1111-4111-8111-111111111101', -- alex_wander
    '11111111-1111-4111-8111-111111111104', -- hana_jp
    'diamond', 24, 0, 'active', FALSE,
    NOW() + INTERVAL '23 hours 45 minutes',
    14, 4, 4, 14200.0, 14,
    NOW() - INTERVAL '18 hours'
  ),
  -- Alex holds #LNK-3041 (Wood, urgent < 20% timer)
  (
    '22222222-2222-4222-8222-222222222202',
    'LNK-3041',
    '11111111-1111-4111-8111-111111111103', -- mateo_es
    '11111111-1111-4111-8111-111111111101', -- alex_wander
    '11111111-1111-4111-8111-111111111103', -- mateo_es
    'wood', 1, 0, 'active', FALSE,
    NOW() + INTERVAL '8 minutes',
    2, 2, 2, 9318.0, 3,
    NOW() - INTERVAL '52 minutes'
  ),
  -- #LNK-7210 (Gold, World leader: 118 people, 12 countries, 18 cities; strictly non-friend & non-US)
  (
    '22222222-2222-4222-8222-222222222203',
    'LNK-7210',
    '11111111-1111-4111-8111-111111111108', -- kenji
    '11111111-1111-4111-8111-111111111109', -- clara_br
    '11111111-1111-4111-8111-111111111114', -- amara_ng
    'gold', 12, 0, 'active', TRUE,
    NOW() + INTERVAL '10 hours 15 minutes',
    118, 12, 18, 41306.8, 27,
    NOW() - INTERVAL '32 hours'
  ),
  -- #LNK-6845 (Platinum, World #2: 84 people, 10 countries; strictly non-friend & non-US)
  (
    '22222222-2222-4222-8222-222222222204',
    'LNK-6845',
    '11111111-1111-4111-8111-111111111109', -- clara_br
    '11111111-1111-4111-8111-111111111108', -- kenji
    '11111111-1111-4111-8111-111111111106', -- nina_de
    'platinum', 6, 0, 'active', FALSE,
    NOW() + INTERVAL '4 hours 30 minutes',
    84, 10, 14, 31420.5, 9,
    NOW() - INTERVAL '9 hours'
  ),
  -- #LNK-5931 (Diamond, Top Friends chain: @liam_uk -> @nina_de -> @elena_gr, zero US hops)
  (
    '22222222-2222-4222-8222-222222222205',
    'LNK-5931',
    '11111111-1111-4111-8111-111111111110', -- liam_uk
    '11111111-1111-4111-8111-111111111113', -- elena_gr
    '11111111-1111-4111-8111-111111111106', -- nina_de
    'diamond', 24, 0, 'active', FALSE,
    NOW() + INTERVAL '19 hours 20 minutes',
    76, 9, 12, 27890.2, 11,
    NOW() - INTERVAL '26 hours'
  ),
  -- #LNK-9104 (Platinum, Domestic US 4-city chain: SF -> NY -> Chicago -> Austin)
  (
    '22222222-2222-4222-8222-222222222206',
    'LNK-9104',
    '11111111-1111-4111-8111-111111111101', -- alex_wander
    '11111111-1111-4111-8111-111111111112', -- leo_tx
    '11111111-1111-4111-8111-111111111115', -- chloe_chi
    'platinum', 6, 0, 'active', FALSE,
    NOW() + INTERVAL '5 hours 10 minutes',
    4, 1, 4, 6812.4, 6,
    NOW() - INTERVAL '4 hours'
  ),
  -- #LNK-7721 (Gold, held by Sofia with an open WhatsApp invite claim for /claim/LNK-7721)
  (
    '22222222-2222-4222-8222-222222222207',
    'LNK-7721',
    '11111111-1111-4111-8111-111111111102', -- sofia_ar
    '11111111-1111-4111-8111-111111111102', -- sofia_ar
    NULL,
    'gold', 12, 0, 'active', FALSE,
    NOW() + INTERVAL '11 hours 30 minutes',
    1, 1, 1, 0, 2,
    NOW() - INTERVAL '30 minutes'
  ),
  -- #LNK-3189 (Platinum, World global chain: 49 people, 7 countries; strictly non-friend & non-US)
  (
    '22222222-2222-4222-8222-222222222208',
    'LNK-3189',
    '11111111-1111-4111-8111-111111111113', -- elena_gr
    '11111111-1111-4111-8111-111111111106', -- nina_de
    '11111111-1111-4111-8111-111111111107', -- omar_eg
    'platinum', 6, 0, 'active', FALSE,
    NOW() + INTERVAL '3 hours 50 minutes',
    49, 7, 9, 18450.0, 5,
    NOW() - INTERVAL '14 hours'
  ),
  -- #LNK-4402 (Gold, World global chain: 64 people, 8 countries; strictly non-friend & non-US)
  (
    '22222222-2222-4222-8222-222222222209',
    'LNK-4402',
    '11111111-1111-4111-8111-111111111114', -- amara_ng
    '11111111-1111-4111-8111-111111111107', -- omar_eg
    '11111111-1111-4111-8111-111111111113', -- elena_gr
    'gold', 12, 0, 'active', FALSE,
    NOW() + INTERVAL '8 hours 40 minutes',
    64, 8, 11, 24115.0, 8,
    NOW() - INTERVAL '21 hours'
  ),
  -- #LNK-9215 (Iron, Domestic US 2-city chain: NY -> Austin)
  (
    '22222222-2222-4222-8222-222222222210',
    'LNK-9215',
    '11111111-1111-4111-8111-111111111111', -- maya_ny
    '11111111-1111-4111-8111-111111111112', -- leo_tx
    '11111111-1111-4111-8111-111111111111', -- maya_ny
    'iron', 4, 0, 'active', FALSE,
    NOW() + INTERVAL '2 hours 40 minutes',
    2, 1, 2, 2431.6, 2,
    NOW() - INTERVAL '80 minutes'
  ),
  -- #LNK-2048 (Wood, dead historical chain: SF -> Berlin -> Cairo)
  (
    '22222222-2222-4222-8222-222222222211',
    'LNK-2048',
    '11111111-1111-4111-8111-111111111101', -- alex_wander
    '11111111-1111-4111-8111-111111111107', -- omar_eg
    '11111111-1111-4111-8111-111111111106', -- nina_de
    'wood', 1, 0, 'dead', FALSE,
    NOW() - INTERVAL '2 hours',
    3, 3, 3, 12611.9, 4,
    NOW() - INTERVAL '6 hours'
  )
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 4. Seed Link Passes (Full hop trails for Map Polylines & Chain Detail)
-- -----------------------------------------------------------------------------
INSERT INTO public.link_passes (
  id, link_id, from_user_id, to_user_id, pass_type,
  city, country, country_code, lat, lng, distance_km, passed_at
)
VALUES
  -- #LNK-8492: Buenos Aires -> Madrid -> Tokyo -> San Francisco
  ('33333333-3333-4333-8333-333333330101', '22222222-2222-4222-8222-222222222201', NULL,                                   '11111111-1111-4111-8111-111111111102', 'spawn',   'Buenos Aires',  'Argentina',      'AR', -34.6037,  -58.3816, 0,       NOW() - INTERVAL '18 hours'),
  ('33333333-3333-4333-8333-333333330102', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', '11111111-1111-4111-8111-111111111103', 'contact', 'Madrid',        'Spain',          'ES',  40.4168,   -3.7038, 10044.9, NOW() - INTERVAL '12 hours'),
  ('33333333-3333-4333-8333-333333330103', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111103', '11111111-1111-4111-8111-111111111104', 'contact', 'Tokyo',         'Japan',          'JP',  35.6762,  139.6503, 10762.8, NOW() - INTERVAL '4 hours'),
  ('33333333-3333-4333-8333-333333330104', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111104', '11111111-1111-4111-8111-111111111101', 'contact', 'San Francisco', 'United States',  'US',  37.7749, -122.4194, 8274.6,  NOW() - INTERVAL '15 minutes'),

  -- #LNK-3041: Madrid -> San Francisco (Urgent!)
  ('33333333-3333-4333-8333-333333330201', '22222222-2222-4222-8222-222222222202', NULL,                                   '11111111-1111-4111-8111-111111111103', 'spawn',   'Madrid',        'Spain',          'ES',  40.4168,   -3.7038, 0,       NOW() - INTERVAL '52 minutes'),
  ('33333333-3333-4333-8333-333333330202', '22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111103', '11111111-1111-4111-8111-111111111101', 'contact', 'San Francisco', 'United States',  'US',  37.7749, -122.4194, 9318.0,  NOW() - INTERVAL '52 minutes'),

  -- #LNK-7210: Osaka -> Cairo -> Berlin -> Athens -> Lagos -> Rio de Janeiro (non-friend, non-US global leaders)
  ('33333333-3333-4333-8333-333333330301', '22222222-2222-4222-8222-222222222203', NULL,                                   '11111111-1111-4111-8111-111111111108', 'spawn',   'Osaka',         'Japan',          'JP',  34.6937,  135.5023, 0,       NOW() - INTERVAL '32 hours'),
  ('33333333-3333-4333-8333-333333330302', '22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111108', '11111111-1111-4111-8111-111111111107', 'random',  'Cairo',         'Egypt',          'EG',  30.0444,   31.2357, 9308.0,  NOW() - INTERVAL '26 hours'),
  ('33333333-3333-4333-8333-333333330303', '22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111107', '11111111-1111-4111-8111-111111111106', 'random',  'Berlin',        'Germany',        'DE',  52.5200,   13.4050, 2891.8,  NOW() - INTERVAL '20 hours'),
  ('33333333-3333-4333-8333-333333330304', '22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111106', '11111111-1111-4111-8111-111111111113', 'contact', 'Athens',        'Greece',         'GR',  37.9838,   23.7275, 1802.9,  NOW() - INTERVAL '14 hours'),
  ('33333333-3333-4333-8333-333333330305', '22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111113', '11111111-1111-4111-8111-111111111114', 'random',  'Lagos',         'Nigeria',        'NG',   6.5244,    3.3792, 4055.5,  NOW() - INTERVAL '8 hours'),
  ('33333333-3333-4333-8333-333333330306', '22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111114', '11111111-1111-4111-8111-111111111109', 'contact', 'Rio de Janeiro','Brazil',         'BR', -22.9068,  -43.1729, 6025.4,  NOW() - INTERVAL '105 minutes'),

  -- #LNK-6845: Rio de Janeiro -> Lagos -> Berlin -> Osaka (non-friend, non-US global players)
  ('33333333-3333-4333-8333-333333330401', '22222222-2222-4222-8222-222222222204', NULL,                                   '11111111-1111-4111-8111-111111111109', 'spawn',   'Rio de Janeiro','Brazil',         'BR', -22.9068,  -43.1729, 0,       NOW() - INTERVAL '9 hours'),
  ('33333333-3333-4333-8333-333333330402', '22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111109', '11111111-1111-4111-8111-111111111114', 'random',  'Lagos',         'Nigeria',        'NG',   6.5244,    3.3792, 6025.4,  NOW() - INTERVAL '6 hours'),
  ('33333333-3333-4333-8333-333333330403', '22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111114', '11111111-1111-4111-8111-111111111106', 'random',  'Berlin',        'Germany',        'DE',  52.5200,   13.4050, 5195.7,  NOW() - INTERVAL '3 hours'),
  ('33333333-3333-4333-8333-333333330404', '22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111106', '11111111-1111-4111-8111-111111111108', 'contact', 'Osaka',         'Japan',          'JP',  34.6937,  135.5023, 8816.6,  NOW() - INTERVAL '90 minutes'),

  -- #LNK-5931: London (@liam_uk) -> Berlin (@nina_de) -> Athens (@elena_gr) (Top Friends chain, zero US hops)
  ('33333333-3333-4333-8333-333333330501', '22222222-2222-4222-8222-222222222205', NULL,                                   '11111111-1111-4111-8111-111111111110', 'spawn',   'London',        'United Kingdom', 'GB',  51.5074,   -0.1278, 0,       NOW() - INTERVAL '26 hours'),
  ('33333333-3333-4333-8333-333333330502', '22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111110', '11111111-1111-4111-8111-111111111106', 'contact', 'Berlin',        'Germany',        'DE',  52.5200,   13.4050, 931.6,   NOW() - INTERVAL '12 hours'),
  ('33333333-3333-4333-8333-333333330503', '22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111106', '11111111-1111-4111-8111-111111111113', 'random',  'Athens',        'Greece',         'GR',  37.9838,   23.7275, 1802.9,  NOW() - INTERVAL '280 minutes'),

  -- #LNK-9104: San Francisco -> New York -> Chicago -> Austin (Domestic US 4-city chain)
  ('33333333-3333-4333-8333-333333330601', '22222222-2222-4222-8222-222222222206', NULL,                                   '11111111-1111-4111-8111-111111111101', 'spawn',   'San Francisco', 'United States',  'US',  37.7749, -122.4194, 0,       NOW() - INTERVAL '4 hours'),
  ('33333333-3333-4333-8333-333333330602', '22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111111', 'contact', 'New York',      'United States',  'US',  40.7128,  -74.0060, 4129.1,  NOW() - INTERVAL '3 hours'),
  ('33333333-3333-4333-8333-333333330603', '22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111115', 'contact', 'Chicago',       'United States',  'US',  41.8781,  -87.6298, 1144.6,  NOW() - INTERVAL '2 hours'),
  ('33333333-3333-4333-8333-333333330604', '22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111115', '11111111-1111-4111-8111-111111111112', 'contact', 'Austin',        'United States',  'US',  30.2672,  -97.7431, 1538.7,  NOW() - INTERVAL '50 minutes'),

  -- #LNK-7721: Spawned in Buenos Aires, waiting for WhatsApp claim
  ('33333333-3333-4333-8333-333333330701', '22222222-2222-4222-8222-222222222207', NULL,                                   '11111111-1111-4111-8111-111111111102', 'spawn',   'Buenos Aires',  'Argentina',      'AR', -34.6037,  -58.3816, 0,       NOW() - INTERVAL '30 minutes'),

  -- #LNK-2048: San Francisco -> Berlin -> Cairo (dead)
  ('33333333-3333-4333-8333-333333330801', '22222222-2222-4222-8222-222222222211', NULL,                                   '11111111-1111-4111-8111-111111111101', 'spawn',   'San Francisco', 'United States',  'US',  37.7749, -122.4194, 0,       NOW() - INTERVAL '6 hours'),
  ('33333333-3333-4333-8333-333333330802', '22222222-2222-4222-8222-222222222211', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111106', 'random',  'Berlin',        'Germany',        'DE',  52.5200,   13.4050, 9720.1,  NOW() - INTERVAL '4 hours'),
  ('33333333-3333-4333-8333-333333330803', '22222222-2222-4222-8222-222222222211', '11111111-1111-4111-8111-111111111106', '11111111-1111-4111-8111-111111111107', 'random',  'Cairo',         'Egypt',          'EG',  30.0444,   31.2357, 2891.8,  NOW() - INTERVAL '3 hours'),

  -- #LNK-4402: Lagos -> Athens -> Cairo (non-friend, non-US global players)
  ('33333333-3333-4333-8333-333333330901', '22222222-2222-4222-8222-222222222209', NULL,                                   '11111111-1111-4111-8111-111111111114', 'spawn',   'Lagos',         'Nigeria',        'NG',   6.5244,    3.3792, 0,       NOW() - INTERVAL '21 hours'),
  ('33333333-3333-4333-8333-333333330902', '22222222-2222-4222-8222-222222222209', '11111111-1111-4111-8111-111111111114', '11111111-1111-4111-8111-111111111113', 'random',  'Athens',        'Greece',         'GR',  37.9838,   23.7275, 4055.5,  NOW() - INTERVAL '11 hours'),
  ('33333333-3333-4333-8333-333333330903', '22222222-2222-4222-8222-222222222209', '11111111-1111-4111-8111-111111111113', '11111111-1111-4111-8111-111111111107', 'contact', 'Cairo',         'Egypt',          'EG',  30.0444,   31.2357, 1120.8,  NOW() - INTERVAL '200 minutes'),

  -- #LNK-3189: Athens -> Cairo -> Berlin (non-friend, non-US global players)
  ('33333333-3333-4333-8333-333333331001', '22222222-2222-4222-8222-222222222208', NULL,                                   '11111111-1111-4111-8111-111111111113', 'spawn',   'Athens',        'Greece',         'GR',  37.9838,   23.7275, 0,       NOW() - INTERVAL '14 hours'),
  ('33333333-3333-4333-8333-333333331002', '22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111113', '11111111-1111-4111-8111-111111111107', 'contact', 'Cairo',         'Egypt',          'EG',  30.0444,   31.2357, 1120.8,  NOW() - INTERVAL '8 hours'),
  ('33333333-3333-4333-8333-333333331003', '22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111107', '11111111-1111-4111-8111-111111111106', 'contact', 'Berlin',        'Germany',        'DE',  52.5200,   13.4050, 2891.8,  NOW() - INTERVAL '130 minutes'),

  -- #LNK-9215: New York -> Austin (Domestic US 2-city chain)
  ('33333333-3333-4333-8333-333333331101', '22222222-2222-4222-8222-222222222210', NULL,                                   '11111111-1111-4111-8111-111111111111', 'spawn',   'New York',      'United States',  'US',  40.7128,  -74.0060, 0,       NOW() - INTERVAL '80 minutes'),
  ('33333333-3333-4333-8333-333333331102', '22222222-2222-4222-8222-222222222210', '11111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111112', 'contact', 'Austin',        'United States',  'US',  30.2672,  -97.7431, 2431.6,  NOW() - INTERVAL '40 minutes')
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 5. Seed Friendships & Pending Requests
-- -----------------------------------------------------------------------------
INSERT INTO public.friendships (
  id, requester_id, addressee_id, status, streak_count, last_pass_at, last_nudge_at
)
VALUES
  -- Accepted friends of Alex (@alex_wander) with active streaks
  ('44444444-4444-4444-8444-444444444401', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111102', 'accepted', 6,  NOW() - INTERVAL '1 day',    NULL),
  ('44444444-4444-4444-8444-444444444402', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111103', 'accepted', 4,  NOW() - INTERVAL '30 mins',  NULL),
  ('44444444-4444-4444-8444-444444444403', '11111111-1111-4111-8111-111111111104', '11111111-1111-4111-8111-111111111101', 'accepted', 11, NOW() - INTERVAL '1 hour',   NOW() - INTERVAL '6 hours'),
  ('44444444-4444-4444-8444-444444444404', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111105', 'accepted', 2,  NOW() - INTERVAL '2 days',   NULL),
  ('44444444-4444-4444-8444-444444444405', '11111111-1111-4111-8111-111111111110', '11111111-1111-4111-8111-111111111101', 'accepted', 3,  NOW() - INTERVAL '21 hours', NULL),
  ('44444444-4444-4444-8444-444444444406', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111111', 'accepted', 5,  NOW() - INTERVAL '2 hours',  NULL),
  -- 2 pending incoming requests for Alex (@nina_de and @omar_eg)
  ('44444444-4444-4444-8444-444444444407', '11111111-1111-4111-8111-111111111106', '11111111-1111-4111-8111-111111111101', 'pending',  0,  NULL, NULL),
  ('44444444-4444-4444-8444-444444444408', '11111111-1111-4111-8111-111111111107', '11111111-1111-4111-8111-111111111101', 'pending',  0,  NULL, NULL),
  -- Cross-friendships among other players
  ('44444444-4444-4444-8444-444444444409', '11111111-1111-4111-8111-111111111102', '11111111-1111-4111-8111-111111111103', 'accepted', 8,  NOW() - INTERVAL '12 hours', NULL),
  ('44444444-4444-4444-8444-444444444410', '11111111-1111-4111-8111-111111111105', '11111111-1111-4111-8111-111111111109', 'accepted', 7,  NOW() - INTERVAL '1 hour',   NULL),
  ('44444444-4444-4444-8444-444444444411', '11111111-1111-4111-8111-111111111104', '11111111-1111-4111-8111-111111111108', 'accepted', 9,  NOW() - INTERVAL '1 day',    NULL)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 6. Seed Open Invite Claim (/claim/LNK-7721) & Cheers & Notifications
-- -----------------------------------------------------------------------------
INSERT INTO public.link_claims (id, short_code, link_id, from_user_id)
VALUES (
  '55555555-5555-4555-8555-555555555501',
  'LNK-7721',
  '22222222-2222-4222-8222-222222222207',
  '11111111-1111-4111-8111-111111111102'
)
ON CONFLICT DO NOTHING;

INSERT INTO public.chain_cheers (link_id, user_id, cheered_on)
VALUES
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111101', CURRENT_DATE)
ON CONFLICT (link_id, user_id, cheered_on) DO NOTHING;

INSERT INTO public.notifications (id, user_id, type, title, body, link_code, read, created_at)
VALUES
  ('66666666-6666-4666-8666-666666666601', '11111111-1111-4111-8111-111111111101', 'link_received',  'Incoming link #LNK-3041!',        '@mateo_es passed you a wood link from Madrid. Hurry!', 'LNK-3041', FALSE, NOW() - INTERVAL '52 minutes'),
  ('66666666-6666-4666-8666-666666666602', '11111111-1111-4111-8111-111111111101', 'friend_request', 'New friend request from @nina_de', 'Nina Weber (Berlin) wants to link up!',               NULL,       FALSE, NOW() - INTERVAL '1 hour'),
  ('66666666-6666-4666-8666-666666666603', '11111111-1111-4111-8111-111111111101', 'cheer',          'Someone cheered #LNK-8492!',      '@sofia_ar cheered your active chain (14 total cheers).', 'LNK-8492', TRUE,  NOW() - INTERVAL '45 minutes')
ON CONFLICT (id) DO NOTHING;
