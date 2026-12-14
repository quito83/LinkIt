import {
  DEFAULT_LINK_SKIN_ID,
  DEFAULT_THREAD_COLOR_ID,
} from '@/config/gameConfig';
import { getCanonicalChainByCode, normalizeShortCode } from '@/lib/data/seedData';
import { isSupabaseEnvConfigured } from '@/lib/supabase/client';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type {
  ChainDetail,
  GameLink,
  LinkPass,
  MaterialType,
  PassType,
  UserProfile,
} from '@/types/game';

interface DbUserRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string;
  points: number;
  coins: number;
  city: string;
  country: string;
  country_code: string;
  lat: number;
  lng: number;
  equipped_link_skin: string;
  equipped_thread_color: string;
  unlocked_cosmetics: string[];
  links_passed_count: number;
  links_created_count: number;
  max_distance_km: number;
  last_active_at: string;
  created_at: string;
}

interface DbLinkRow {
  id: string;
  short_code: string;
  creator_id: string;
  current_holder_id: string;
  previous_holder_id: string | null;
  material: MaterialType;
  duration_hours: number;
  bonus_hours: number;
  status: 'active' | 'dead';
  has_boomerang: boolean;
  expires_at: string;
  unique_holders_count: number;
  unique_countries_count: number;
  unique_cities_count: number;
  total_distance_km: number;
  cheers_count: number;
  created_at: string;
}

interface DbLinkPassRow {
  id: string;
  link_id: string;
  from_user_id: string | null;
  to_user_id: string;
  pass_type: PassType;
  city: string;
  country: string;
  country_code: string;
  lat: number;
  lng: number;
  distance_km: number;
  passed_at: string;
}

function mapUserRow(row: DbUserRow): UserProfile {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name || row.username,
    avatarUrl: row.avatar_url || '/assets/avatars/alex.png',
    points: Number(row.points ?? 0),
    coins: Number(row.coins ?? 0),
    city: row.city || 'Unknown',
    country: row.country || 'Unknown',
    countryCode: row.country_code || 'XX',
    lat: Number(row.lat ?? 0),
    lng: Number(row.lng ?? 0),
    equippedLinkSkin: row.equipped_link_skin || DEFAULT_LINK_SKIN_ID,
    equippedThreadColor: row.equipped_thread_color || DEFAULT_THREAD_COLOR_ID,
    unlockedCosmetics: Array.isArray(row.unlocked_cosmetics)
      ? row.unlocked_cosmetics
      : [DEFAULT_LINK_SKIN_ID, DEFAULT_THREAD_COLOR_ID],
    linksPassedCount: Number(row.links_passed_count ?? 0),
    linksCreatedCount: Number(row.links_created_count ?? 0),
    maxDistanceKm: Number(row.max_distance_km ?? 0),
    lastActiveAt: row.last_active_at,
    createdAt: row.created_at,
  };
}

function mapPassRow(row: DbLinkPassRow, usersById: Map<string, UserProfile>): LinkPass {
  const fromUser = row.from_user_id ? usersById.get(row.from_user_id) : undefined;
  const toUser = usersById.get(row.to_user_id);

  return {
    id: row.id,
    linkId: row.link_id,
    fromUserId: row.from_user_id,
    fromUsername: fromUser?.username ?? null,
    fromDisplayName: fromUser?.displayName ?? null,
    fromAvatarUrl: fromUser?.avatarUrl ?? null,
    toUserId: row.to_user_id,
    toUsername: toUser?.username,
    toDisplayName: toUser?.displayName,
    toAvatarUrl: toUser?.avatarUrl,
    passType: row.pass_type,
    city: row.city,
    country: row.country,
    countryCode: row.country_code,
    lat: Number(row.lat ?? 0),
    lng: Number(row.lng ?? 0),
    distanceKm: Number(row.distance_km ?? 0),
    passedAt: row.passed_at,
  };
}

function mapLinkRow(
  row: DbLinkRow,
  passes: LinkPass[],
  usersById: Map<string, UserProfile>,
): GameLink {
  const creator = usersById.get(row.creator_id);
  const holder = usersById.get(row.current_holder_id);
  const prev = row.previous_holder_id ? usersById.get(row.previous_holder_id) : undefined;

  return {
    id: row.id,
    shortCode: row.short_code,
    creatorId: row.creator_id,
    creatorUsername: creator?.username,
    creatorCity: creator?.city,
    creatorCountry: creator?.country,
    creatorCountryCode: creator?.countryCode,
    currentHolderId: row.current_holder_id,
    currentHolderUsername: holder?.username,
    currentHolderDisplayName: holder?.displayName,
    currentHolderAvatarUrl: holder?.avatarUrl,
    currentHolderCity: holder?.city,
    currentHolderCountry: holder?.country,
    currentHolderCountryCode: holder?.countryCode,
    previousHolderId: row.previous_holder_id,
    previousHolderUsername: prev?.username ?? null,
    material: row.material,
    durationHours: Number(row.duration_hours),
    bonusHours: Number(row.bonus_hours ?? 0),
    status: row.status,
    hasBoomerang: Boolean(row.has_boomerang),
    expiresAt: row.expires_at,
    uniqueHoldersCount: Number(row.unique_holders_count ?? 1),
    uniqueCountriesCount: Number(row.unique_countries_count ?? 1),
    uniqueCitiesCount: Number(row.unique_cities_count ?? 1),
    totalDistanceKm: Number(row.total_distance_km ?? 0),
    cheersCount: Number(row.cheers_count ?? 0),
    skinId: holder?.equippedLinkSkin ?? creator?.equippedLinkSkin ?? DEFAULT_LINK_SKIN_ID,
    threadColorId:
      creator?.equippedThreadColor ?? holder?.equippedThreadColor ?? DEFAULT_THREAD_COLOR_ID,
    createdAt: row.created_at,
    passes,
  };
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Fetches full chain detail on the server for SSR pages (`/chain/[code]`, `/claim/[code]`)
 * and dynamic Open Graph generation (`/api/og`).
 *
 * Uses Supabase when environment credentials are configured; otherwise (or when a canonical
 * demo chain code is queried against an unseeded DB) falls back cleanly to `getCanonicalChainByCode`.
 */
export async function getServerChainDetail(code: string): Promise<ChainDetail | null> {
  const raw = (code || '').trim();
  const cleanCode = normalizeShortCode(raw);
  if (!cleanCode) return null;

  const demoForced = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

  if (!demoForced && isSupabaseEnvConfigured()) {
    try {
      const sb = await createSupabaseServerClient();
      if (sb) {
        const isUuid = UUID_PATTERN.test(raw);
        let linkRow: DbLinkRow | null = null;

        const { data: directLink, error: linkError } = isUuid
          ? await sb.from('links').select('*').eq('id', raw).maybeSingle()
          : await sb.from('links').select('*').ilike('short_code', cleanCode).maybeSingle();

        if (!linkError && directLink) {
          linkRow = directLink as DbLinkRow;
        } else if (!isUuid) {
          // Also check link_claims by short_code in case the claim code differs
          const { data: claimRow } = await sb
            .from('link_claims')
            .select('link_id')
            .ilike('short_code', cleanCode)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (claimRow?.link_id) {
            const { data: claimedLink } = await sb
              .from('links')
              .select('*')
              .eq('id', claimRow.link_id)
              .maybeSingle();
            if (claimedLink) {
              linkRow = claimedLink as DbLinkRow;
            }
          }
        }

        if (linkRow) {
          const { data: passData } = await sb
            .from('link_passes')
            .select('*')
            .eq('link_id', linkRow.id)
            .order('passed_at', { ascending: true });

          const passRows = (passData ?? []) as DbLinkPassRow[];

          const userIdSet = new Set<string>([
            linkRow.creator_id,
            linkRow.current_holder_id,
          ]);
          if (linkRow.previous_holder_id) {
            userIdSet.add(linkRow.previous_holder_id);
          }
          for (const pass of passRows) {
            if (pass.from_user_id) userIdSet.add(pass.from_user_id);
            if (pass.to_user_id) userIdSet.add(pass.to_user_id);
          }

          const usersById = new Map<string, UserProfile>();
          const userIds = Array.from(userIdSet);
          if (userIds.length > 0) {
            const { data: userRows } = await sb
              .from('users')
              .select('*')
              .in('id', userIds);

            for (const u of (userRows ?? []) as DbUserRow[]) {
              usersById.set(u.id, mapUserRow(u));
            }
          }

          const mappedPasses = passRows.map((p) => mapPassRow(p, usersById));
          const hydratedLink = mapLinkRow(linkRow, mappedPasses, usersById);

          let hasCheeredToday = false;
          try {
            const { data: authData } = await sb.auth.getUser();
            if (authData?.user) {
              const today = new Date().toISOString().slice(0, 10);
              const { data: cheerRow } = await sb
                .from('chain_cheers')
                .select('id')
                .eq('link_id', hydratedLink.id)
                .eq('user_id', authData.user.id)
                .eq('cheered_on', today)
                .maybeSingle();
              hasCheeredToday = Boolean(cheerRow);
            }
          } catch {
            // Public crawlers have no user session; keep false
          }

          return {
            link: hydratedLink,
            passes: mappedPasses,
            creator: usersById.get(linkRow.creator_id) ?? null,
            currentHolder: usersById.get(linkRow.current_holder_id) ?? null,
            previousHolder: linkRow.previous_holder_id
              ? usersById.get(linkRow.previous_holder_id) ?? null
              : null,
            hasCheeredToday,
          };
        }
      }
    } catch {
      // Fall through cleanly to canonical seed fallback
    }
  }

  return getCanonicalChainByCode(cleanCode);
}
