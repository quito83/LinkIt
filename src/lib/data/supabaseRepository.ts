import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_LINK_SKIN_ID,
  DEFAULT_THREAD_COLOR_ID,
  getCosmeticById,
} from '@/config/gameConfig';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type {
  AuthMode,
  ChainDetail,
  ExpirationSummary,
  Friendship,
  GameLink,
  GameNotification,
  GameRepository,
  GuestSignInInput,
  InviteClaimResult,
  LeaderboardCategory,
  LeaderboardEntry,
  LeaderboardScope,
  LinkPass,
  MaterialType,
  NotificationType,
  PassResult,
  PassType,
  UpdateProfileInput,
  UserProfile,
} from '@/types/game';
import { normalizeShortCode } from './seedData';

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

interface DbFriendshipRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  streak_count: number;
  last_pass_at: string | null;
  last_nudge_at: string | null;
  created_at: string;
}

interface DbNotificationRow {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  link_code: string | null;
  read: boolean;
  created_at: string;
}

interface DbLeaderboardRow {
  rank: number;
  entry_type: 'chain' | 'player';
  link_id: string | null;
  short_code: string | null;
  material: MaterialType | null;
  status: 'active' | 'dead' | null;
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string;
  country: string;
  country_code: string;
  city: string;
  holder_id: string | null;
  holder_username: string | null;
  holder_avatar_url: string | null;
  metric_value: number;
  metric_label: string;
  unique_holders_count: number;
  unique_countries_count: number;
  unique_cities_count: number;
  total_distance_km: number;
  points: number;
  links_created_alive_count: number;
}

function mapUser(row: DbUserRow, isGuest = false): UserProfile {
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
    isGuest,
    lastActiveAt: row.last_active_at,
    createdAt: row.created_at,
  };
}

function mapPass(row: DbLinkPassRow, usersById: Map<string, UserProfile>): LinkPass {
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

function mapLink(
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

function mapNotification(row: DbNotificationRow): GameNotification {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type as NotificationType,
    title: row.title,
    body: row.body,
    linkCode: row.link_code,
    read: Boolean(row.read),
    createdAt: row.created_at,
  };
}

function buildShareBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return (
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    'https://linkit.app'
  ).replace(/\/$/, '');
}

export function createSupabaseRepository(clientOverride?: SupabaseClient): GameRepository {
  let cachedAuthMode: AuthMode = 'oauth';

  const client = (): SupabaseClient => clientOverride ?? createSupabaseBrowserClient();

  const fetchUsersByIds = async (ids: string[]): Promise<Map<string, UserProfile>> => {
    const unique = Array.from(new Set(ids.filter(Boolean)));
    const map = new Map<string, UserProfile>();
    if (unique.length === 0) return map;

    const { data, error } = await client()
      .from('users')
      .select('*')
      .in('id', unique);

    if (error) {
      throw new Error(error.message);
    }

    for (const row of (data ?? []) as DbUserRow[]) {
      map.set(row.id, mapUser(row));
    }
    return map;
  };

  const hydrateLinks = async (linkRows: DbLinkRow[]): Promise<GameLink[]> => {
    if (linkRows.length === 0) return [];
    const linkIds = linkRows.map((l) => l.id);

    const { data: passData, error: passError } = await client()
      .from('link_passes')
      .select('*')
      .in('link_id', linkIds)
      .order('passed_at', { ascending: true });

    if (passError) {
      throw new Error(passError.message);
    }

    const passRows = (passData ?? []) as DbLinkPassRow[];
    const userIds: string[] = [];
    for (const l of linkRows) {
      userIds.push(l.creator_id, l.current_holder_id);
      if (l.previous_holder_id) userIds.push(l.previous_holder_id);
    }
    for (const p of passRows) {
      if (p.from_user_id) userIds.push(p.from_user_id);
      userIds.push(p.to_user_id);
    }

    const usersById = await fetchUsersByIds(userIds);
    const passesByLink = new Map<string, LinkPass[]>();
    for (const p of passRows) {
      const list = passesByLink.get(p.link_id) ?? [];
      list.push(mapPass(p, usersById));
      passesByLink.set(p.link_id, list);
    }

    return linkRows.map((row) => mapLink(row, passesByLink.get(row.id) ?? [], usersById));
  };

  const requireAuthUser = async (): Promise<string> => {
    const { data, error } = await client().auth.getUser();
    if (error || !data.user) {
      throw new Error('Authentication required');
    }
    return data.user.id;
  };

  const repo: GameRepository = {
    mode: 'supabase',

    getAuthMode(): AuthMode {
      return cachedAuthMode;
    },

    async getCurrentUser(): Promise<UserProfile | null> {
      const sb = client();
      const { data: authData, error: authError } = await sb.auth.getUser();
      if (authError || !authData.user) {
        return null;
      }

      const authUser = authData.user;
      const isAnonymous = Boolean((authUser as { is_anonymous?: boolean }).is_anonymous);
      const provider = authUser.app_metadata?.provider;
      cachedAuthMode = isAnonymous ? 'guest' : provider === 'email' ? 'magic_link' : 'oauth';

      const { data: profileData, error: profileError } = await sb
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (profileError) {
        throw new Error(profileError.message);
      }

      if (!profileData) {
        return null;
      }

      return mapUser(profileData as DbUserRow, isAnonymous);
    },

    async signInAsGuest(profile?: GuestSignInInput): Promise<UserProfile> {
      const sb = client();
      const { data, error } = await sb.auth.signInAnonymously({
        options: {
          data: {
            username: profile?.username,
            display_name: profile?.displayName,
            avatar_url: profile?.avatarUrl,
            city: profile?.city,
            country: profile?.country,
            country_code: profile?.countryCode,
            lat: profile?.lat,
            lng: profile?.lng,
          },
        },
      });

      if (error || !data.user) {
        throw new Error(error?.message || 'Guest sign-in failed');
      }

      cachedAuthMode = 'guest';

      const current = await repo.getCurrentUser();
      if (current) {
        return current;
      }

      await new Promise((resolve) => setTimeout(resolve, 250));
      const retried = await repo.getCurrentUser();
      if (retried) {
        return retried;
      }

      throw new Error('User profile provisioning delayed; please retry');
    },

    async signInWithOAuth(provider: 'google'): Promise<void> {
      const redirectTo =
        typeof window !== 'undefined'
          ? `${window.location.origin}/auth/callback`
          : undefined;

      const { error } = await client().auth.signInWithOAuth({
        provider,
        options: redirectTo ? { redirectTo } : undefined,
      });

      if (error) {
        throw new Error(error.message);
      }
      cachedAuthMode = 'oauth';
    },

    async signInWithMagicLink(email: string): Promise<{ sent: boolean; message?: string }> {
      const emailRedirectTo =
        typeof window !== 'undefined'
          ? `${window.location.origin}/auth/callback`
          : undefined;

      const { error } = await client().auth.signInWithOtp({
        email: email.trim(),
        options: emailRedirectTo ? { emailRedirectTo } : undefined,
      });

      if (error) {
        throw new Error(error.message);
      }

      cachedAuthMode = 'magic_link';
      return { sent: true };
    },

    async signOut(): Promise<void> {
      const { error } = await client().auth.signOut();
      if (error) {
        throw new Error(error.message);
      }
      cachedAuthMode = 'guest';
    },

    async updateProfile(input: UpdateProfileInput): Promise<UserProfile> {
      const { data, error } = await client().rpc('update_user_profile', {
        p_username: input.username ?? null,
        p_display_name: input.displayName ?? null,
        p_avatar_url: input.avatarUrl ?? null,
        p_city: input.city ?? null,
        p_country: input.country ?? null,
        p_country_code: input.countryCode ?? null,
        p_lat: input.lat ?? null,
        p_lng: input.lng ?? null,
      });

      if (error) {
        throw new Error(error.message);
      }

      return mapUser(data as DbUserRow, cachedAuthMode === 'guest');
    },

    async searchUsers(query: string): Promise<UserProfile[]> {
      const clean = query.trim().replace(/^@/, '');
      const { data: authData } = await client().auth.getUser();
      const uid = authData.user?.id;

      let req = client()
        .from('users')
        .select('*')
        .order('points', { ascending: false })
        .limit(20);

      if (uid) {
        req = req.neq('id', uid);
      }
      if (clean) {
        req = req.or(
          `username.ilike.%${clean}%,display_name.ilike.%${clean}%,city.ilike.%${clean}%`,
        );
      }

      const { data, error } = await req;
      if (error) {
        throw new Error(error.message);
      }

      return ((data ?? []) as DbUserRow[]).map((row) => mapUser(row));
    },

    async getHeldLinks(): Promise<GameLink[]> {
      const uid = await requireAuthUser();
      const { data, error } = await client()
        .from('links')
        .select('*')
        .eq('current_holder_id', uid)
        .eq('status', 'active')
        .order('expires_at', { ascending: true });

      if (error) {
        throw new Error(error.message);
      }

      return hydrateLinks((data ?? []) as DbLinkRow[]);
    },

    async getActiveChains(): Promise<GameLink[]> {
      const { data, error } = await client()
        .from('links')
        .select('*')
        .eq('status', 'active')
        .order('unique_holders_count', { ascending: false })
        .limit(40);

      if (error) {
        throw new Error(error.message);
      }

      return hydrateLinks((data ?? []) as DbLinkRow[]);
    },

    async getChainDetail(shortCodeOrId: string): Promise<ChainDetail | null> {
      const clean = normalizeShortCode(shortCodeOrId);
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          shortCodeOrId.trim(),
        );

      const query = client().from('links').select('*');
      const { data, error } = isUuid
        ? await query.eq('id', shortCodeOrId.trim()).maybeSingle()
        : await query.ilike('short_code', clean).maybeSingle();

      if (error) {
        throw new Error(error.message);
      }
      if (!data) {
        return null;
      }

      const [hydrated] = await hydrateLinks([data as DbLinkRow]);
      const userIds = [
        hydrated.creatorId,
        hydrated.currentHolderId,
        hydrated.previousHolderId ?? '',
      ].filter(Boolean);
      const usersById = await fetchUsersByIds(userIds);

      let hasCheeredToday = false;
      const { data: authData } = await client().auth.getUser();
      if (authData.user) {
        const today = new Date().toISOString().slice(0, 10);
        const { data: cheerRow } = await client()
          .from('chain_cheers')
          .select('id')
          .eq('link_id', hydrated.id)
          .eq('user_id', authData.user.id)
          .eq('cheered_on', today)
          .maybeSingle();
        hasCheeredToday = Boolean(cheerRow);
      }

      return {
        link: hydrated,
        passes: hydrated.passes ?? [],
        creator: usersById.get(hydrated.creatorId) ?? null,
        currentHolder: usersById.get(hydrated.currentHolderId) ?? null,
        previousHolder: hydrated.previousHolderId
          ? usersById.get(hydrated.previousHolderId) ?? null
          : null,
        hasCheeredToday,
      };
    },

    async createInitialLink(): Promise<GameLink> {
      const uid = await requireAuthUser();
      const { data, error } = await client().rpc('create_initial_link', {
        p_user_id: uid,
      });

      if (error) {
        throw new Error(error.message);
      }

      const [hydrated] = await hydrateLinks([data as DbLinkRow]);
      return hydrated;
    },

    async passLinkToFriend(linkId: string, targetUserId: string): Promise<PassResult> {
      const { data, error } = await client().rpc('pass_link', {
        p_link_id: linkId,
        p_target_user_id: targetUserId,
        p_is_random: false,
      });

      if (error) {
        throw new Error(error.message);
      }

      const payload = data as {
        link: DbLinkRow;
        pass: DbLinkPassRow;
        pass_type: PassType;
        points_earned: number;
        coins_earned: number;
        distance_km: number;
        is_new_holder: boolean;
        is_new_country: boolean;
        target_user: DbUserRow;
      };

      const [hydratedLink] = await hydrateLinks([payload.link]);
      const usersById = await fetchUsersByIds([
        payload.pass.from_user_id ?? '',
        payload.pass.to_user_id,
      ]);

      return {
        success: true,
        link: hydratedLink,
        pass: mapPass(payload.pass, usersById),
        passType: payload.pass_type,
        pointsAwarded: Number(payload.points_earned),
        coinsAwarded: Number(payload.coins_earned),
        distanceKm: Number(payload.distance_km),
        isNewHolderInChain: Boolean(payload.is_new_holder),
        isNewCountryInChain: Boolean(payload.is_new_country),
        targetUser: mapUser(payload.target_user),
        inviteClaimUrl: `${buildShareBaseUrl()}/chain/${hydratedLink.shortCode}`,
      };
    },

    async passLinkToRandom(linkId: string): Promise<PassResult> {
      const { data, error } = await client().rpc('pass_link_random', {
        p_link_id: linkId,
      });

      if (error) {
        throw new Error(error.message);
      }

      const payload = data as {
        link: DbLinkRow;
        pass: DbLinkPassRow;
        pass_type: PassType;
        points_earned: number;
        coins_earned: number;
        distance_km: number;
        is_new_holder: boolean;
        is_new_country: boolean;
        target_user: DbUserRow;
      };

      const [hydratedLink] = await hydrateLinks([payload.link]);
      const usersById = await fetchUsersByIds([
        payload.pass.from_user_id ?? '',
        payload.pass.to_user_id,
      ]);

      return {
        success: true,
        link: hydratedLink,
        pass: mapPass(payload.pass, usersById),
        passType: payload.pass_type,
        pointsAwarded: Number(payload.points_earned),
        coinsAwarded: Number(payload.coins_earned),
        distanceKm: Number(payload.distance_km),
        isNewHolderInChain: Boolean(payload.is_new_holder),
        isNewCountryInChain: Boolean(payload.is_new_country),
        targetUser: mapUser(payload.target_user),
        inviteClaimUrl: `${buildShareBaseUrl()}/chain/${hydratedLink.shortCode}`,
      };
    },

    async createInviteClaim(linkId: string): Promise<InviteClaimResult> {
      const { data, error } = await client().rpc('create_invite_claim', {
        p_link_id: linkId,
      });

      if (error) {
        throw new Error(error.message);
      }

      const row = data as { short_code: string; link_id: string };
      return {
        shortCode: row.short_code,
        linkId: row.link_id,
        claimUrl: `${buildShareBaseUrl()}/claim/${row.short_code}`,
      };
    },

    async claimSharedLink(shortCode: string): Promise<ChainDetail> {
      const clean = normalizeShortCode(shortCode);
      const { data: authData } = await client().auth.getUser();
      if (!authData.user) {
        await repo.signInAsGuest();
      }

      const { error } = await client().rpc('claim_shared_link', {
        p_short_code: clean,
      });

      if (error) {
        throw new Error(error.message);
      }

      const detail = await repo.getChainDetail(clean);
      if (!detail) {
        throw new Error('Claimed link not found');
      }
      return detail;
    },

    async applyLifeExtension(linkId: string): Promise<GameLink> {
      const { data, error } = await client().rpc('apply_life_extension', {
        p_link_id: linkId,
      });

      if (error) {
        throw new Error(error.message);
      }

      const payload = data as { link: DbLinkRow };
      const [hydrated] = await hydrateLinks([payload.link]);
      return hydrated;
    },

    async applyBoomerangShield(linkId: string): Promise<GameLink> {
      const { data, error } = await client().rpc('apply_boomerang_shield', {
        p_link_id: linkId,
      });

      if (error) {
        throw new Error(error.message);
      }

      const payload = data as { link: DbLinkRow };
      const [hydrated] = await hydrateLinks([payload.link]);
      return hydrated;
    },

    async cheerChain(
      linkId: string,
    ): Promise<{ cheersCount: number; pointsAwarded: number }> {
      const { data, error } = await client().rpc('cheer_chain', {
        p_link_id: linkId,
      });

      if (error) {
        throw new Error(error.message);
      }

      const payload = data as { cheers_count: number; points_earned: number };
      return {
        cheersCount: Number(payload.cheers_count),
        pointsAwarded: Number(payload.points_earned),
      };
    },

    async getFriends(): Promise<Friendship[]> {
      const uid = await requireAuthUser();
      const { data, error } = await client()
        .from('friendships')
        .select('*')
        .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`)
        .neq('status', 'rejected');

      if (error) {
        throw new Error(error.message);
      }

      const rows = (data ?? []) as DbFriendshipRow[];
      const otherIds = rows.map((r) =>
        r.requester_id === uid ? r.addressee_id : r.requester_id,
      );
      const usersById = await fetchUsersByIds(otherIds);

      return rows
        .flatMap((r): Friendship[] => {
          const otherId = r.requester_id === uid ? r.addressee_id : r.requester_id;
          const friend = usersById.get(otherId);
          if (!friend) return [];
          return [
            {
              id: r.id,
              requesterId: r.requester_id,
              addresseeId: r.addressee_id,
              status: r.status,
              streakCount: Number(r.streak_count ?? 0),
              lastPassAt: r.last_pass_at,
              lastNudgeAt: r.last_nudge_at,
              createdAt: r.created_at,
              friend,
              isIncoming: r.status === 'pending' && r.addressee_id === uid,
            },
          ];
        })
        .sort((a, b) => {
          if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
          return b.streakCount - a.streakCount;
        });
    },

    async sendFriendRequest(usernameOrUserId: string): Promise<Friendship> {
      const uid = await requireAuthUser();
      const trimmed = usernameOrUserId.trim();
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed);

      const { data, error } = await client().rpc('send_friend_request', {
        p_target_user_id: isUuid ? trimmed : null,
        p_target_username: isUuid ? null : trimmed,
      });

      if (error) {
        throw new Error(error.message);
      }

      const row = data as DbFriendshipRow;
      const otherId = row.requester_id === uid ? row.addressee_id : row.requester_id;
      const usersById = await fetchUsersByIds([otherId]);
      const friend = usersById.get(otherId);
      if (!friend) {
        throw new Error('Friend profile missing');
      }

      return {
        id: row.id,
        requesterId: row.requester_id,
        addresseeId: row.addressee_id,
        status: row.status,
        streakCount: Number(row.streak_count ?? 0),
        lastPassAt: row.last_pass_at,
        lastNudgeAt: row.last_nudge_at,
        createdAt: row.created_at,
        friend,
        isIncoming: false,
      };
    },

    async respondFriendRequest(
      friendshipId: string,
      accept: boolean,
    ): Promise<Friendship | null> {
      const uid = await requireAuthUser();
      const { data, error } = await client().rpc('respond_friend_request', {
        p_friendship_id: friendshipId,
        p_accept: accept,
      });

      if (error) {
        throw new Error(error.message);
      }

      const row = data as DbFriendshipRow;
      if (!accept) {
        return null;
      }

      const otherId = row.requester_id === uid ? row.addressee_id : row.requester_id;
      const usersById = await fetchUsersByIds([otherId]);
      const friend = usersById.get(otherId);
      if (!friend) {
        return null;
      }

      return {
        id: row.id,
        requesterId: row.requester_id,
        addresseeId: row.addressee_id,
        status: row.status,
        streakCount: Number(row.streak_count ?? 0),
        lastPassAt: row.last_pass_at,
        lastNudgeAt: row.last_nudge_at,
        createdAt: row.created_at,
        friend,
        isIncoming: false,
      };
    },

    async nudgeFriend(friendshipId: string): Promise<{ nudgedAt: string }> {
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          friendshipId.trim(),
        );

      const { data, error } = await client().rpc('nudge_friend', {
        p_friendship_id: isUuid ? friendshipId : null,
        p_friend_user_id: null,
      });

      if (error) {
        throw new Error(error.message);
      }

      const payload = data as { last_nudge_at: string };
      return { nudgedAt: payload.last_nudge_at };
    },

    async buyCosmetic(cosmeticId: string): Promise<UserProfile> {
      const item = getCosmeticById(cosmeticId);
      const { error } = await client().rpc('buy_cosmetic', {
        p_cosmetic_id: cosmeticId,
        p_cosmetic_type: item?.type ?? null,
      });

      if (error) {
        throw new Error(error.message);
      }

      const updated = await repo.getCurrentUser();
      if (!updated) {
        throw new Error('User profile not found after purchase');
      }
      return updated;
    },

    async equipCosmetic(cosmeticId: string): Promise<UserProfile> {
      const item = getCosmeticById(cosmeticId);
      const { error } = await client().rpc('equip_cosmetic', {
        p_cosmetic_id: cosmeticId,
        p_cosmetic_type: item?.type ?? null,
      });

      if (error) {
        throw new Error(error.message);
      }

      const updated = await repo.getCurrentUser();
      if (!updated) {
        throw new Error('User profile not found after equip');
      }
      return updated;
    },

    async getLeaderboard(
      scope: LeaderboardScope,
      category: LeaderboardCategory,
    ): Promise<LeaderboardEntry[]> {
      const { data: authData } = await client().auth.getUser();
      const { data, error } = await client().rpc('get_leaderboard', {
        p_scope: scope,
        p_category: category,
        p_user_id: authData.user?.id ?? null,
      });

      if (error) {
        throw new Error(error.message);
      }

      return ((data ?? []) as DbLeaderboardRow[]).map((row) => ({
        rank: Number(row.rank),
        entryType: row.entry_type,
        linkId: row.link_id ?? undefined,
        shortCode: row.short_code ?? undefined,
        material: row.material ?? undefined,
        status: row.status ?? undefined,
        uniqueHoldersCount: row.unique_holders_count,
        uniqueCountriesCount: row.unique_countries_count,
        uniqueCitiesCount: row.unique_cities_count,
        totalDistanceKm: Number(row.total_distance_km ?? 0),
        userId: row.user_id,
        username: row.username,
        displayName: row.display_name || row.username,
        avatarUrl: row.avatar_url || '/assets/avatars/alex.png',
        city: row.city || 'Unknown',
        country: row.country || 'Unknown',
        countryCode: row.country_code || 'XX',
        points: Number(row.points ?? 0),
        linksCreatedCount: Number(row.links_created_alive_count ?? 0),
        metricValue: Number(row.metric_value ?? 0),
        metricLabel: row.metric_label,
      }));
    },

    async getNotifications(): Promise<GameNotification[]> {
      const uid = await requireAuthUser();
      const { data, error } = await client()
        .from('notifications')
        .select('*')
        .eq('user_id', uid)
        .order('created_at', { ascending: false })
        .limit(30);

      if (error) {
        throw new Error(error.message);
      }

      return ((data ?? []) as DbNotificationRow[]).map(mapNotification);
    },

    async markNotificationRead(notificationId: string): Promise<void> {
      const { error } = await client().rpc('mark_notifications_read', {
        p_notification_ids: [notificationId],
      });
      if (error) {
        throw new Error(error.message);
      }
    },

    async markAllNotificationsRead(): Promise<void> {
      const { error } = await client().rpc('mark_notifications_read', {
        p_notification_ids: null,
      });
      if (error) {
        throw new Error(error.message);
      }
    },

    async processExpirations(): Promise<ExpirationSummary> {
      const { data, error } = await client().rpc('expire_links');
      if (error) {
        return { expiredCount: 0, boomerangedCount: 0 };
      }
      const payload = data as { expired_count?: number; boomerang_count?: number };
      return {
        expiredCount: Number(payload.expired_count ?? 0),
        boomerangedCount: Number(payload.boomerang_count ?? 0),
      };
    },

    async triggerHourlySpawn(): Promise<GameLink | null> {
      const { data, error } = await client().rpc('claim_hourly_spawn');
      if (error) {
        return null;
      }
      const payload = data as { spawned?: boolean; link?: DbLinkRow };
      if (!payload.spawned || !payload.link) {
        return null;
      }
      const [hydrated] = await hydrateLinks([payload.link]);
      return hydrated ?? null;
    },

    async resetDemo(): Promise<void> {
      // No-op in live Supabase mode
    },
  };

  return repo;
}
