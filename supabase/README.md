# LinkIt — Supabase Backend & PostgreSQL Architecture

This directory contains the complete, server-authoritative PostgreSQL schema, game logic RPCs, Row Level Security (RLS), Supabase Realtime setup, `pg_cron` scheduled jobs, and demo seed data for **LinkIt**.

## Directory Contents

| File | Purpose |
| :--- | :--- |
| `migrations/001_initial_schema.sql` | Enums, `game_config` singleton (`id = 1`), `cosmetics_catalog`, core tables (`users`, `links`, `link_passes`, `friendships`, `chain_cheers`, `link_claims`, `notifications`), indexes, and `public.haversine_km()`. |
| `migrations/002_rpcs_and_game_logic.sql` | Auth signup trigger (`handle_new_user`), weighted material picker, short-code generator, and all game/social/shop/leaderboard RPCs reading dynamically from `game_config`. |
| `migrations/003_rls_realtime_cron.sql` | Strict RLS policies, column-level update grants, RPC execute grants, Supabase Realtime publication (`links`, `link_passes`, `users`, `friendships`, `notifications`), and `pg_cron` jobs. |
| `seed.sql` | Idempotent demo dataset with 12 global players, 8 chains (including `#LNK-8492`, urgent `#LNK-3041`, domestic multi-city `#LNK-9104`, and open invite `#LNK-7721`), friend streaks, pending requests, and notifications. |

---

## Quick Setup

### Option A: Supabase Dashboard (SQL Editor)
1. Create a new project in [Supabase](https://supabase.com/dashboard).
2. *(Recommended before Step 3)* Go to **Database → Extensions** and enable **`pg_cron`** (and `pgcrypto` if not already enabled).
3. Open **SQL Editor** and run the files strictly in order:
   1. `migrations/001_initial_schema.sql`
   2. `migrations/002_rpcs_and_game_logic.sql`
   3. `migrations/003_rls_realtime_cron.sql`
   4. *(Optional demo data)* `seed.sql`
4. Copy your **Project URL** and **anon public key** from **Project Settings → API** into `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   ```

### Option B: Supabase CLI (Local or Linked Remote)
```bash
# Start local Supabase stack and apply migrations + seed.sql
supabase start
supabase db reset

# Or push migrations to a linked remote project
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

### Auth Providers (Dashboard → Authentication → Providers)
- **Email (Magic Link / OTP):** Enabled by default.
- **Google OAuth:** Configure Client ID & Secret and add `https://YOUR_APP_DOMAIN/auth/callback` to Redirect URLs.
- **Anonymous Sign-Ins (Optional Guest Mode):** Enable *Allow anonymous sign-ins* so guests can play with persistent Supabase sessions and later link Google/Email.

---

## Tuning Game Balance in Supabase Studio (`game_config`)

All numeric balance parameters are stored in the singleton row **`public.game_config WHERE id = 1`**. Every RPC and cron function reads from this table at execution time, so you can tune the game live without redeploying SQL or frontend code.

### Via Supabase Studio UI
1. Open **Table Editor → `game_config`**.
2. Edit row `id = 1` directly and click **Save**.
3. Changes apply immediately on the next pass, spawn, expiration, cheer, nudge, or add-on purchase.

### Via SQL Editor
Example: double the Wood duration to 2 hours, raise Boomerang cost to 30 coins, and allow 8 held links from spawn:
```sql
UPDATE public.game_config
SET hours_wood = 2,
    boomerang_cost = 30,
    max_held_from_spawn = 8
WHERE id = 1;
```

### Configuration Columns Reference

| Column | Default | Description |
| :--- | :---: | :--- |
| `initial_coins` | `50` | Starting coins granted to new users on signup |
| `pts_pass_contact_new` | `5` | Points awarded when passing to a new contact (or invite claim) |
| `pts_pass_random_new` | `2` | Points awarded when passing to a new global random player |
| `pts_pass_repeat` | `1` | Points awarded when passing to someone who already held that chain |
| `pts_expire_holder` | `-5` | Penalty when a link dies in the current holder's hands |
| `pts_expire_prev_holder` | `-2` | "Bad pass" penalty for the previous holder when the recipient lets a link die |
| `pts_cheer` | `1` | Points awarded to a user for cheering a chain (max once per chain per UTC day) |
| `coins_pass_contact_new` | `5` | Coins awarded on new contact / invite pass |
| `coins_pass_random_new` | `3` | Coins awarded on new random pass |
| `coins_pass_repeat` | `1` | Coins awarded on repeat pass |
| `weight_wood` / `iron` / `platinum` / `gold` / `diamond` | `40 / 30 / 15 / 10 / 5` | Relative spawn weights for weighted random material selection |
| `hours_wood` / `iron` / `platinum` / `gold` / `diamond` | `1 / 4 / 6 / 12 / 24` | Base lifetime (and reset duration on pass) in hours per material |
| `spawn_interval_minutes` | `60` | Cooldown between automatic spawns (`claim_hourly_spawn`) |
| `max_held_from_spawn` | `5` | Maximum active links a user can hold before hourly spawns pause |
| `life_extension_hours` | `2` | Extra hours added to `expires_at` and next-pass `bonus_hours` |
| `life_extension_cost` | `10` | Coin cost for Life Extension |
| `boomerang_cost` | `25` | Coin cost for Boomerang Shield |
| `boomerang_return_hours` | `1` | Hours granted when Boomerang bounces a dying link back to sender |
| `low_time_threshold_ratio` | `0.20` | Ratio (`20%`) below which UI enters urgent warning mode |
| `nudge_cooldown_hours` | `4` | Hours between nudges to the same accepted friend |

To edit cosmetic item prices or add new skins/threads, edit **`public.cosmetics_catalog`** in Supabase Studio.

---

## Verifying `pg_cron` Jobs

Migration `003` schedules two jobs automatically when `pg_cron` is enabled:
- `linkit-expire-links` (`* * * * *`) → `SELECT public.expire_links();`
- `linkit-spawn-hourly-links` (`0 * * * *`) → `SELECT public.spawn_hourly_links();`

Verify active jobs and recent runs in SQL Editor:
```sql
SELECT jobid, jobname, schedule, command, active
FROM cron.job
ORDER BY jobid;

SELECT *
FROM cron.job_run_details
ORDER BY start_time DESC
LIMIT 20;
```

> **Note:** If you are on a Supabase plan or local environment without `pg_cron`, authenticated clients can safely call `expire_links()` and `claim_hourly_spawn()` directly—both enforce server-side timestamps and caps.

---

## RPC API Summary

All player mutations run inside `SECURITY DEFINER` PostgreSQL functions with row-level locking (`FOR UPDATE`) and strict `auth.uid()` checks:

- `create_initial_link(p_user_id uuid DEFAULT NULL)` → `jsonb` (idempotent onboarding link)
- `pass_link(p_link_id uuid, p_target_user_id uuid, p_is_random boolean DEFAULT false)` → `jsonb`
- `pass_link_random(p_link_id uuid)` → `jsonb`
- `apply_life_extension(p_link_id uuid)` → `jsonb`
- `apply_boomerang_shield(p_link_id uuid)` → `jsonb`
- `create_invite_claim(p_link_id uuid)` → `jsonb`
- `claim_shared_link(p_short_code text)` → `jsonb`
- `expire_links()` → `jsonb`
- `spawn_hourly_links()` → `jsonb` *(service_role / cron only)*
- `claim_hourly_spawn()` → `jsonb` *(client-safe hourly spawn respecting cooldown & cap)*
- `cheer_chain(p_link_id uuid)` → `jsonb`
- `send_friend_request(p_target_user_id uuid DEFAULT NULL, p_target_username text DEFAULT NULL)` → `jsonb`
- `respond_friend_request(p_friendship_id uuid, p_accept boolean)` → `jsonb`
- `nudge_friend(p_friendship_id uuid DEFAULT NULL, p_friend_user_id uuid DEFAULT NULL)` → `jsonb`
- `buy_cosmetic(p_cosmetic_id text, p_cosmetic_type text DEFAULT NULL)` → `jsonb`
- `equip_cosmetic(p_cosmetic_id text, p_cosmetic_type text DEFAULT NULL)` → `jsonb`
- `get_leaderboard(p_scope text DEFAULT 'world', p_category text DEFAULT 'longest', p_user_id uuid DEFAULT NULL)` → `table`
- `update_user_profile(p_username, p_display_name, p_avatar_url, p_city, p_country, p_country_code, p_lat, p_lng)` → `jsonb`
- `mark_notifications_read(p_notification_ids uuid[] DEFAULT NULL)` → `integer`
- `haversine_km(lat1, lng1, lat2, lng2)` → `double precision`
