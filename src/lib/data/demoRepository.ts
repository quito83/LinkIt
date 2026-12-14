import {
  DEFAULT_LINK_SKIN_ID,
  DEFAULT_THREAD_COLOR_ID,
  getCosmeticById,
  getGameConfig,
  type GameBalanceConfig,
  type GameConfigOverrides,
} from '@/config/gameConfig';
import { haversineKm } from '@/lib/geo';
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
  PassResult,
  PassType,
  UpdateProfileInput,
  UserProfile,
} from '@/types/game';
import {
  buildSeedState,
  DEMO_CURRENT_USER_ID,
  enrichLink,
  enrichPass,
  normalizeShortCode,
  type DemoWorldState,
} from './seedData';

export const DEMO_STORAGE_KEY = 'linkit_demo_state_v1';

const HOUR_MS = 3600_000;
const MINUTE_MS = 60_000;

export interface DemoRepositoryOptions {
  nowFn?: () => number;
  randomFn?: () => number;
  storageKey?: string;
  disableStorage?: boolean;
}

export function pickWeightedMaterial(
  config: GameBalanceConfig,
  randomFn: () => number = Math.random,
): { material: MaterialType; durationHours: number } {
  const entries: Array<{ material: MaterialType; weight: number; durationHours: number }> = [
    {
      material: 'wood',
      weight: Math.max(0, config.materials.wood.spawnWeight),
      durationHours: config.materials.wood.durationHours,
    },
    {
      material: 'iron',
      weight: Math.max(0, config.materials.iron.spawnWeight),
      durationHours: config.materials.iron.durationHours,
    },
    {
      material: 'platinum',
      weight: Math.max(0, config.materials.platinum.spawnWeight),
      durationHours: config.materials.platinum.durationHours,
    },
    {
      material: 'gold',
      weight: Math.max(0, config.materials.gold.spawnWeight),
      durationHours: config.materials.gold.durationHours,
    },
    {
      material: 'diamond',
      weight: Math.max(0, config.materials.diamond.spawnWeight),
      durationHours: config.materials.diamond.durationHours,
    },
  ];

  const totalWeight = entries.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) {
    return {
      material: 'wood',
      durationHours: config.materials.wood.durationHours,
    };
  }

  const roll = Math.min(0.999999999, Math.max(0, randomFn())) * totalWeight;
  let acc = 0;
  for (const item of entries) {
    acc += item.weight;
    if (roll < acc) {
      return {
        material: item.material,
        durationHours: item.durationHours,
      };
    }
  }

  const last = entries[entries.length - 1];
  return {
    material: last.material,
    durationHours: last.durationHours,
  };
}

function makeUuid(randomFn: () => number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const hex = () => Math.floor(randomFn() * 0x10000).toString(16).padStart(4, '0');
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-8${hex().slice(1)}-${hex()}${hex()}${hex()}`;
}

function generateShortCode(existingCodes: Set<string>, randomFn: () => number): string {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const num = Math.floor(randomFn() * 10000)
      .toString()
      .padStart(4, '0');
    const code = `LNK-${num}`;
    if (!existingCodes.has(code)) {
      return code;
    }
  }
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 5; i += 1) {
    suffix += chars[Math.floor(randomFn() * chars.length) % chars.length];
  }
  return `LNK-${suffix}`;
}

function utcDateKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function cloneState(state: DemoWorldState): DemoWorldState {
  return JSON.parse(JSON.stringify(state)) as DemoWorldState;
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

export function createDemoRepository(
  overrides?: GameConfigOverrides,
  options?: DemoRepositoryOptions,
): GameRepository & { getLastSpawnAt(userId?: string): string | null } {
  const nowFn = options?.nowFn ?? (() => Date.now());
  const randomFn = options?.randomFn ?? (() => Math.random());
  const storageKey = options?.storageKey ?? DEMO_STORAGE_KEY;
  const useBrowserStorage =
    !options?.disableStorage &&
    typeof window !== 'undefined' &&
    typeof window.localStorage !== 'undefined';

  let memoryState: DemoWorldState | null = null;

  const getConfig = (): GameBalanceConfig => getGameConfig(overrides);

  const loadState = (): DemoWorldState => {
    if (useBrowserStorage) {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as DemoWorldState;
          if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.links)) {
            memoryState = parsed;
            return parsed;
          }
        }
      } catch {
        // Fall through to seed rebuild
      }
    }

    if (memoryState) {
      return memoryState;
    }

    const seeded = buildSeedState(nowFn(), overrides);
    memoryState = seeded;
    saveState(seeded);
    return seeded;
  };

  const saveState = (state: DemoWorldState): void => {
    memoryState = state;
    if (useBrowserStorage) {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(state));
      } catch {
        // Ignore storage quota errors
      }
    }
  };

  const usersMap = (state: DemoWorldState): Map<string, UserProfile> =>
    new Map(state.users.map((u) => [u.id, u]));

  const requireCurrentUser = (state: DemoWorldState): UserProfile => {
    if (!state.currentUserId) {
      throw new Error('Authentication required');
    }
    const user = state.users.find((u) => u.id === state.currentUserId);
    if (!user) {
      throw new Error('Current user profile not found');
    }
    return user;
  };

  const computeSurvivalRate = (state: DemoWorldState, userId: string): number => {
    const createdOrTouched = state.links.filter(
      (l) =>
        l.creatorId === userId ||
        state.passes.some((p) => p.linkId === l.id && p.toUserId === userId),
    );
    if (createdOrTouched.length === 0) return 100;
    const alive = createdOrTouched.filter((l) => l.status === 'active').length;
    return Math.round((alive / createdOrTouched.length) * 100);
  };

  const enrichUserStats = (state: DemoWorldState, user: UserProfile): UserProfile => {
    const userFriendships = state.friendships.filter(
      (f) =>
        f.status === 'accepted' &&
        (f.requesterId === user.id || f.addresseeId === user.id),
    );
    const maxStreak = userFriendships.reduce(
      (max, f) => Math.max(max, f.streakCount),
      user.streakDays ?? 0,
    );

    return {
      ...user,
      streakDays: maxStreak,
      survivalRate: computeSurvivalRate(state, user.id),
      isGuest: state.authMode === 'guest',
    };
  };

  const processExpirationsInternal = (state: DemoWorldState): ExpirationSummary => {
    const cfg = getConfig();
    const now = nowFn();
    const usersById = usersMap(state);
    let expiredCount = 0;
    let boomerangedCount = 0;
    let mutated = false;

    for (const link of state.links) {
      if (link.status !== 'active') continue;
      if (Date.parse(link.expiresAt) > now) continue;

      mutated = true;
      const currentHolder = usersById.get(link.currentHolderId);

      if (link.hasBoomerang && link.previousHolderId) {
        const previousHolder = usersById.get(link.previousHolderId);
        const distanceKm =
          currentHolder && previousHolder
            ? Math.round(
                haversineKm(
                  currentHolder.lat,
                  currentHolder.lng,
                  previousHolder.lat,
                  previousHolder.lng,
                ) * 100,
              ) / 100
            : 0;

        const oldHolderId = link.currentHolderId;
        const returnToId = link.previousHolderId;

        link.hasBoomerang = false;
        link.currentHolderId = returnToId;
        link.previousHolderId = oldHolderId;
        link.expiresAt = new Date(now + cfg.addons.boomerangReturnHours * HOUR_MS).toISOString();
        link.bonusHours = 0;
        link.totalDistanceKm = Math.round((link.totalDistanceKm + distanceKm) * 100) / 100;

        state.passes.push({
          id: makeUuid(randomFn),
          linkId: link.id,
          fromUserId: oldHolderId,
          toUserId: returnToId,
          passType: 'boomerang_return',
          city: previousHolder?.city ?? 'Unknown',
          country: previousHolder?.country ?? 'Unknown',
          countryCode: previousHolder?.countryCode ?? 'XX',
          lat: previousHolder?.lat ?? 0,
          lng: previousHolder?.lng ?? 0,
          distanceKm,
          passedAt: new Date(now).toISOString(),
        });

        state.inviteClaims = state.inviteClaims.filter(
          (c) => !(c.linkId === link.id && c.claimedByUserId === null),
        );

        state.notifications.unshift({
          id: makeUuid(randomFn),
          userId: returnToId,
          type: 'boomerang_returned',
          title: `Boomerang saved #${link.shortCode}!`,
          body: `@${currentHolder?.username ?? 'player'} ran out of time, so #${link.shortCode} bounced back to you with +${cfg.addons.boomerangReturnHours}h!`,
          linkCode: link.shortCode,
          read: false,
          createdAt: new Date(now).toISOString(),
        });

        boomerangedCount += 1;
      } else {
        link.status = 'dead';
        link.hasBoomerang = false;

        if (currentHolder) {
          currentHolder.points = Math.max(
            0,
            currentHolder.points + cfg.points.expireHolderPenalty,
          );
        }

        state.notifications.unshift({
          id: makeUuid(randomFn),
          userId: link.currentHolderId,
          type: 'link_expired',
          title: `Link #${link.shortCode} burned out!`,
          body: `The timer reached zero in your hands (${cfg.points.expireHolderPenalty} pts).`,
          linkCode: link.shortCode,
          read: false,
          createdAt: new Date(now).toISOString(),
        });

        if (link.previousHolderId && link.previousHolderId !== link.currentHolderId) {
          const prevHolder = usersById.get(link.previousHolderId);
          if (prevHolder) {
            prevHolder.points = Math.max(
              0,
              prevHolder.points + cfg.points.expirePreviousHolderPenalty,
            );
          }

          state.notifications.unshift({
            id: makeUuid(randomFn),
            userId: link.previousHolderId,
            type: 'link_expired',
            title: `Bad pass: #${link.shortCode} died`,
            body: `The player you passed #${link.shortCode} to let it expire (${cfg.points.expirePreviousHolderPenalty} pts).`,
            linkCode: link.shortCode,
            read: false,
            createdAt: new Date(now).toISOString(),
          });
        }

        state.inviteClaims = state.inviteClaims.filter(
          (c) => !(c.linkId === link.id && c.claimedByUserId === null),
        );

        expiredCount += 1;
      }
    }

    if (mutated) {
      saveState(state);
    }

    return { expiredCount, boomerangedCount };
  };

  const executePass = (
    state: DemoWorldState,
    linkId: string,
    senderId: string,
    targetUserId: string,
    mode: 'contact' | 'random' | 'invite_claim',
  ): PassResult => {
    const cfg = getConfig();
    const now = nowFn();
    const nowIso = new Date(now).toISOString();

    const link = state.links.find((l) => l.id === linkId);
    if (!link) {
      throw new Error('Link not found');
    }

    if (link.currentHolderId !== senderId) {
      throw new Error('You are not the current holder of this link');
    }

    if (link.status !== 'active' || Date.parse(link.expiresAt) <= now) {
      processExpirationsInternal(state);
      throw new Error('This link has expired');
    }

    if (targetUserId === senderId) {
      throw new Error('Cannot pass a link to yourself');
    }

    const sender = state.users.find((u) => u.id === senderId);
    const target = state.users.find((u) => u.id === targetUserId);
    if (!sender || !target) {
      throw new Error('Target user not found');
    }

    const linkPasses = state.passes.filter((p) => p.linkId === link.id);
    const alreadyHeld =
      link.creatorId === targetUserId ||
      linkPasses.some((p) => p.toUserId === targetUserId);

    const isNewHolderInChain = !alreadyHeld;
    let passType: PassType;
    let pointsAwarded: number;
    let coinsAwarded: number;

    if (alreadyHeld) {
      passType = mode === 'invite_claim' ? 'invite_claim' : 'repeat';
      pointsAwarded = cfg.points.passRepeat;
      coinsAwarded = cfg.coins.passRepeat;
    } else if (mode === 'random') {
      passType = 'random';
      pointsAwarded = cfg.points.passRandomNew;
      coinsAwarded = cfg.coins.passRandomNew;
    } else if (mode === 'invite_claim') {
      passType = 'invite_claim';
      pointsAwarded = cfg.points.passContactNew;
      coinsAwarded = cfg.coins.passContactNew;
    } else {
      passType = 'contact';
      pointsAwarded = cfg.points.passContactNew;
      coinsAwarded = cfg.coins.passContactNew;
    }

    const hasValidCountry =
      Boolean(target.country) && target.country !== 'Unknown' && target.countryCode !== 'XX';
    const isNewCountryInChain =
      hasValidCountry &&
      !linkPasses.some(
        (p) =>
          p.country.toLowerCase() === target.country.toLowerCase() ||
          (p.countryCode !== 'XX' &&
            p.countryCode.toUpperCase() === target.countryCode.toUpperCase()),
      );

    const hasValidCity = Boolean(target.city) && target.city !== 'Unknown';
    const isNewCityInChain =
      hasValidCity &&
      !linkPasses.some(
        (p) =>
          p.city.toLowerCase() === target.city.toLowerCase() &&
          p.country.toLowerCase() === target.country.toLowerCase(),
      );

    const distanceKm =
      Math.round(haversineKm(sender.lat, sender.lng, target.lat, target.lng) * 100) / 100;

    // Reset timer to durationHours + accumulated bonusHours, then clear bonusHours
    const totalHours = link.durationHours + link.bonusHours;
    link.previousHolderId = sender.id;
    link.currentHolderId = target.id;
    link.expiresAt = new Date(now + totalHours * HOUR_MS).toISOString();
    link.bonusHours = 0;
    if (isNewHolderInChain) {
      link.uniqueHoldersCount += 1;
    }
    if (isNewCountryInChain) {
      link.uniqueCountriesCount += 1;
    }
    if (isNewCityInChain) {
      link.uniqueCitiesCount += 1;
    }
    link.totalDistanceKm = Math.round((link.totalDistanceKm + distanceKm) * 100) / 100;

    sender.points = Math.max(0, sender.points + pointsAwarded);
    sender.coins += coinsAwarded;
    sender.linksPassedCount += 1;
    sender.maxDistanceKm = Math.max(sender.maxDistanceKm, distanceKm);
    sender.lastActiveAt = nowIso;
    target.lastActiveAt = nowIso;

    const passRecord: LinkPass = {
      id: makeUuid(randomFn),
      linkId: link.id,
      fromUserId: sender.id,
      toUserId: target.id,
      passType,
      city: target.city,
      country: target.country,
      countryCode: target.countryCode,
      lat: target.lat,
      lng: target.lng,
      distanceKm,
      passedAt: nowIso,
    };
    state.passes.push(passRecord);

    // Clear open invite claims on this link
    state.inviteClaims = state.inviteClaims.filter(
      (c) => !(c.linkId === link.id && c.claimedByUserId === null),
    );

    // Update friendship streak if accepted friends (or auto-create on invite_claim)
    const existingFriendship = state.friendships.find(
      (f) =>
        (f.requesterId === sender.id && f.addresseeId === target.id) ||
        (f.requesterId === target.id && f.addresseeId === sender.id),
    );

    const today = utcDateKey(now);
    const yesterday = utcDateKey(now - 24 * HOUR_MS);

    if (existingFriendship && existingFriendship.status === 'accepted') {
      const lastDay = existingFriendship.lastPassAt
        ? existingFriendship.lastPassAt.slice(0, 10)
        : null;
      if (!lastDay) {
        existingFriendship.streakCount = 1;
      } else if (lastDay === today) {
        existingFriendship.streakCount = Math.max(existingFriendship.streakCount, 1);
      } else if (lastDay === yesterday) {
        existingFriendship.streakCount += 1;
      } else {
        existingFriendship.streakCount = 1;
      }
      existingFriendship.lastPassAt = nowIso;
    } else if (mode === 'invite_claim') {
      if (existingFriendship) {
        existingFriendship.status = 'accepted';
        existingFriendship.streakCount = Math.max(existingFriendship.streakCount, 1);
        existingFriendship.lastPassAt = nowIso;
      } else {
        state.friendships.push({
          id: makeUuid(randomFn),
          requesterId: sender.id,
          addresseeId: target.id,
          status: 'accepted',
          streakCount: 1,
          lastPassAt: nowIso,
          lastNudgeAt: null,
          createdAt: nowIso,
        });
      }
    }

    state.notifications.unshift({
      id: makeUuid(randomFn),
      userId: target.id,
      type: 'link_received',
      title: `Incoming link #${link.shortCode}!`,
      body: `@${sender.username} passed you a ${link.material} link from ${sender.city}.`,
      linkCode: link.shortCode,
      read: false,
      createdAt: nowIso,
    });

    if (mode === 'invite_claim') {
      state.notifications.unshift({
        id: makeUuid(randomFn),
        userId: sender.id,
        type: 'system',
        title: `@${target.username} claimed #${link.shortCode}!`,
        body: `Your invite worked! You earned +${pointsAwarded} pts and +${coinsAwarded} coins.`,
        linkCode: link.shortCode,
        read: false,
        createdAt: nowIso,
      });
    }

    saveState(state);

    const map = usersMap(state);
    const enrichedLink = enrichLink(link, state.passes, map);
    const enrichedPass = enrichPass(passRecord, map);

    return {
      success: true,
      link: enrichedLink,
      pass: enrichedPass,
      passType,
      pointsAwarded,
      coinsAwarded,
      distanceKm,
      isNewHolderInChain,
      isNewCountryInChain,
      targetUser: { ...target },
      inviteClaimUrl: `${buildShareBaseUrl()}/chain/${link.shortCode}`,
    };
  };

  const createLinkForUser = (
    state: DemoWorldState,
    user: UserProfile,
    emitNotification = true,
  ): GameLink => {
    const cfg = getConfig();
    const now = nowFn();
    const nowIso = new Date(now).toISOString();
    const { material, durationHours } = pickWeightedMaterial(cfg, randomFn);
    const existingCodes = new Set(state.links.map((l) => l.shortCode));
    const shortCode = generateShortCode(existingCodes, randomFn);
    const linkId = makeUuid(randomFn);

    const newLink: GameLink = {
      id: linkId,
      shortCode,
      creatorId: user.id,
      currentHolderId: user.id,
      previousHolderId: null,
      material,
      durationHours,
      bonusHours: 0,
      status: 'active',
      hasBoomerang: false,
      expiresAt: new Date(now + durationHours * HOUR_MS).toISOString(),
      uniqueHoldersCount: 1,
      uniqueCountriesCount: 1,
      uniqueCitiesCount: 1,
      totalDistanceKm: 0,
      cheersCount: 0,
      skinId: user.equippedLinkSkin,
      threadColorId: user.equippedThreadColor,
      createdAt: nowIso,
    };

    const spawnPass: LinkPass = {
      id: makeUuid(randomFn),
      linkId,
      fromUserId: null,
      toUserId: user.id,
      passType: 'spawn',
      city: user.city,
      country: user.country,
      countryCode: user.countryCode,
      lat: user.lat,
      lng: user.lng,
      distanceKm: 0,
      passedAt: nowIso,
    };

    state.links.unshift(newLink);
    state.passes.push(spawnPass);
    user.linksCreatedCount += 1;
    user.lastActiveAt = nowIso;
    state.lastSpawnAtByUser[user.id] = nowIso;

    if (emitNotification) {
      state.notifications.unshift({
        id: makeUuid(randomFn),
        userId: user.id,
        type: 'spawn',
        title: `New ${material} link #${shortCode}!`,
        body: `A fresh ${durationHours}h link appeared in your tray.`,
        linkCode: shortCode,
        read: false,
        createdAt: nowIso,
      });
    }

    return newLink;
  };

  const repo: GameRepository & { getLastSpawnAt(userId?: string): string | null } = {
    mode: 'demo',

    getAuthMode(): AuthMode {
      const state = loadState();
      return state.authMode;
    },

    getLastSpawnAt(userId?: string): string | null {
      const state = loadState();
      const targetId = userId ?? state.currentUserId;
      if (!targetId) return null;
      return state.lastSpawnAtByUser[targetId] ?? null;
    },

    async getCurrentUser(): Promise<UserProfile | null> {
      const state = loadState();
      processExpirationsInternal(state);
      if (!state.currentUserId) return null;
      const user = state.users.find((u) => u.id === state.currentUserId);
      return user ? enrichUserStats(state, user) : null;
    },

    async signInAsGuest(profile?: GuestSignInInput): Promise<UserProfile> {
      const state = loadState();
      const cfg = getConfig();
      const nowIso = new Date(nowFn()).toISOString();

      // If already signed in and profile update is passed, or creating fresh guest after signOut
      if (state.currentUserId) {
        const existing = state.users.find((u) => u.id === state.currentUserId);
        if (existing) {
          if (profile) {
            if (profile.username) existing.username = profile.username.toLowerCase().replace(/^@/, '');
            if (profile.displayName) existing.displayName = profile.displayName;
            if (profile.avatarUrl) existing.avatarUrl = profile.avatarUrl;
            if (profile.city) existing.city = profile.city;
            if (profile.country) existing.country = profile.country;
            if (profile.countryCode) existing.countryCode = profile.countryCode.toUpperCase();
            if (typeof profile.lat === 'number') existing.lat = profile.lat;
            if (typeof profile.lng === 'number') existing.lng = profile.lng;
          }
          state.authMode = 'guest';
          saveState(state);
          return enrichUserStats(state, existing);
        }
      }

      // If no custom username/profile requested and Alex exists, sign back in as Alex for instant demo
      const alex = state.users.find((u) => u.id === DEMO_CURRENT_USER_ID);
      if (!profile && alex) {
        state.currentUserId = alex.id;
        state.authMode = 'guest';
        alex.lastActiveAt = nowIso;
        saveState(state);
        return enrichUserStats(state, alex);
      }

      const id = makeUuid(randomFn);
      const baseUsername = (profile?.username || `traveler_${id.slice(0, 4)}`)
        .toLowerCase()
        .replace(/^@/, '')
        .replace(/[^a-z0-9_]/g, '_');

      const guestUser: UserProfile = {
        id,
        username: state.users.some((u) => u.username.toLowerCase() === baseUsername)
          ? `${baseUsername}_${id.slice(0, 4)}`
          : baseUsername,
        displayName: profile?.displayName?.trim() || 'Guest Traveler',
        avatarUrl: profile?.avatarUrl || '/assets/avatars/alex.png',
        points: 0,
        coins: cfg.initialCoins,
        city: profile?.city || 'San Francisco',
        country: profile?.country || 'United States',
        countryCode: (profile?.countryCode || 'US').toUpperCase(),
        lat: profile?.lat ?? 37.7749,
        lng: profile?.lng ?? -122.4194,
        equippedLinkSkin: DEFAULT_LINK_SKIN_ID,
        equippedThreadColor: DEFAULT_THREAD_COLOR_ID,
        unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, DEFAULT_THREAD_COLOR_ID],
        linksPassedCount: 0,
        linksCreatedCount: 0,
        maxDistanceKm: 0,
        streakDays: 0,
        survivalRate: 100,
        isGuest: true,
        lastActiveAt: nowIso,
        createdAt: nowIso,
      };

      state.users.push(guestUser);
      state.currentUserId = guestUser.id;
      state.authMode = 'guest';
      createLinkForUser(state, guestUser, true);
      saveState(state);

      return enrichUserStats(state, guestUser);
    },

    async signInWithOAuth(): Promise<void> {
      const state = loadState();
      const nowIso = new Date(nowFn()).toISOString();
      if (!state.currentUserId) {
        state.currentUserId = DEMO_CURRENT_USER_ID;
      }
      const user = state.users.find((u) => u.id === state.currentUserId);
      if (user) {
        user.isGuest = false;
        user.lastActiveAt = nowIso;
      }
      state.authMode = 'oauth';
      saveState(state);
    },

    async signInWithMagicLink(email: string): Promise<{ sent: boolean; message?: string }> {
      const state = loadState();
      const cleanEmail = email.trim();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('Please enter a valid email address');
      }
      if (!state.currentUserId) {
        state.currentUserId = DEMO_CURRENT_USER_ID;
      }
      state.authMode = 'magic_link';
      saveState(state);
      return {
        sent: true,
        message: `Demo magic link verified for ${cleanEmail}`,
      };
    },

    async signOut(): Promise<void> {
      const state = loadState();
      state.currentUserId = null;
      state.authMode = 'guest';
      saveState(state);
    },

    async updateProfile(input: UpdateProfileInput): Promise<UserProfile> {
      const state = loadState();
      const user = requireCurrentUser(state);
      const prevCity = user.city;
      const prevLat = user.lat;
      const prevLng = user.lng;

      if (input.username !== undefined) {
        const clean = input.username.trim().replace(/^@/, '').toLowerCase();
        if (clean.length < 2 || clean.length > 32) {
          throw new Error('Username must be between 2 and 32 characters');
        }
        if (!/^[a-z0-9_]+$/.test(clean)) {
          throw new Error('Username can only contain lowercase letters, numbers, and underscores');
        }
        if (state.users.some((u) => u.id !== user.id && u.username.toLowerCase() === clean)) {
          throw new Error(`Username @${clean} is already taken`);
        }
        user.username = clean;
      }

      if (input.displayName !== undefined && input.displayName.trim()) {
        user.displayName = input.displayName.trim();
      }
      if (input.avatarUrl !== undefined && input.avatarUrl.trim()) {
        user.avatarUrl = input.avatarUrl.trim();
      }
      if (input.city !== undefined && input.city.trim()) {
        user.city = input.city.trim();
      }
      if (input.country !== undefined && input.country.trim()) {
        user.country = input.country.trim();
      }
      if (input.countryCode !== undefined && input.countryCode.trim()) {
        user.countryCode = input.countryCode.trim().toUpperCase();
      }
      if (typeof input.lat === 'number' && Number.isFinite(input.lat)) {
        user.lat = input.lat;
      }
      if (typeof input.lng === 'number' && Number.isFinite(input.lng)) {
        user.lng = input.lng;
      }
      user.lastActiveAt = new Date(nowFn()).toISOString();

      // Backfill Unknown spawn pass coordinates
      if (
        prevCity === 'Unknown' &&
        prevLat === 0 &&
        prevLng === 0 &&
        user.city !== 'Unknown' &&
        (user.lat !== 0 || user.lng !== 0)
      ) {
        for (const p of state.passes) {
          if (p.toUserId === user.id && p.passType === 'spawn' && p.city === 'Unknown') {
            p.city = user.city;
            p.country = user.country;
            p.countryCode = user.countryCode;
            p.lat = user.lat;
            p.lng = user.lng;
          }
        }
      }

      saveState(state);
      return enrichUserStats(state, user);
    },

    async searchUsers(query: string): Promise<UserProfile[]> {
      const state = loadState();
      const q = query.trim().replace(/^@/, '').toLowerCase();
      const currentId = state.currentUserId;

      return state.users
        .filter((u) => {
          if (u.id === currentId) return false;
          if (!q) return true;
          return (
            u.username.toLowerCase().includes(q) ||
            u.displayName.toLowerCase().includes(q) ||
            u.city.toLowerCase().includes(q) ||
            u.country.toLowerCase().includes(q)
          );
        })
        .slice(0, 20)
        .map((u) => ({ ...u }));
    },

    async getHeldLinks(): Promise<GameLink[]> {
      const state = loadState();
      processExpirationsInternal(state);
      if (!state.currentUserId) return [];

      const map = usersMap(state);
      return state.links
        .filter((l) => l.status === 'active' && l.currentHolderId === state.currentUserId)
        .sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt))
        .map((l) => enrichLink(l, state.passes, map));
    },

    async getActiveChains(): Promise<GameLink[]> {
      const state = loadState();
      processExpirationsInternal(state);

      const map = usersMap(state);
      return state.links
        .filter((l) => l.status === 'active')
        .sort((a, b) => b.uniqueHoldersCount - a.uniqueHoldersCount)
        .map((l) => enrichLink(l, state.passes, map));
    },

    async getChainDetail(shortCodeOrId: string): Promise<ChainDetail | null> {
      const state = loadState();
      processExpirationsInternal(state);

      const clean = normalizeShortCode(shortCodeOrId);
      const found = state.links.find(
        (l) => l.id.toUpperCase() === clean || normalizeShortCode(l.shortCode) === clean,
      );
      if (!found) return null;

      const map = usersMap(state);
      const enrichedLink = enrichLink(found, state.passes, map);
      const creator = map.get(found.creatorId) ?? null;
      const currentHolder = map.get(found.currentHolderId) ?? null;
      const previousHolder = found.previousHolderId
        ? map.get(found.previousHolderId) ?? null
        : null;

      const today = utcDateKey(nowFn());
      const hasCheeredToday = Boolean(
        state.currentUserId &&
          state.cheers.some(
            (c) =>
              c.linkId === found.id &&
              c.userId === state.currentUserId &&
              c.dateKey === today,
          ),
      );

      return {
        link: enrichedLink,
        passes: enrichedLink.passes ?? [],
        creator: creator ? { ...creator } : null,
        currentHolder: currentHolder ? { ...currentHolder } : null,
        previousHolder: previousHolder ? { ...previousHolder } : null,
        hasCheeredToday,
      };
    },

    async createInitialLink(): Promise<GameLink> {
      const state = loadState();
      const user = requireCurrentUser(state);

      const existing = state.links
        .filter((l) => l.creatorId === user.id)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))[0];

      if (existing) {
        return enrichLink(existing, state.passes, usersMap(state));
      }

      const created = createLinkForUser(state, user, true);
      saveState(state);
      return enrichLink(created, state.passes, usersMap(state));
    },

    async passLinkToFriend(linkId: string, targetUserId: string): Promise<PassResult> {
      const state = loadState();
      processExpirationsInternal(state);
      const user = requireCurrentUser(state);
      return executePass(state, linkId, user.id, targetUserId, 'contact');
    },

    async passLinkToRandom(linkId: string): Promise<PassResult> {
      const state = loadState();
      processExpirationsInternal(state);
      const user = requireCurrentUser(state);

      const link = state.links.find((l) => l.id === linkId);
      if (!link) {
        throw new Error('Link not found');
      }

      const heldSet = new Set<string>([link.creatorId]);
      for (const pass of state.passes) {
        if (pass.linkId === link.id) {
          heldSet.add(pass.toUserId);
        }
      }

      const others = state.users.filter((u) => u.id !== user.id);
      if (others.length === 0) {
        throw new Error('No other players available for random pass');
      }

      const rankCandidate = (u: UserProfile): number => {
        const visited = heldSet.has(u.id) ? 1 : 0;
        const missingCoords = u.lat === 0 && u.lng === 0 ? 1 : 0;
        const sameCountry =
          u.countryCode && user.countryCode && u.countryCode.toLowerCase() === user.countryCode.toLowerCase()
            ? 1
            : 0;
        const sameArea = haversineKm(user.lat, user.lng, u.lat, u.lng) < 10 ? 1 : 0;
        return visited * 8 + missingCoords * 4 + sameCountry * 2 + sameArea;
      };

      const scored = others.map((candidate) => ({
        candidate,
        tier: rankCandidate(candidate),
      }));
      const bestTier = Math.min(...scored.map((s) => s.tier));
      const pool = scored.filter((s) => s.tier === bestTier).map((s) => s.candidate);
      const picked = pool[Math.floor(randomFn() * pool.length) % pool.length];

      return executePass(state, linkId, user.id, picked.id, 'random');
    },

    async createInviteClaim(linkId: string): Promise<InviteClaimResult> {
      const state = loadState();
      processExpirationsInternal(state);
      const user = requireCurrentUser(state);
      const now = nowFn();

      const link = state.links.find((l) => l.id === linkId);
      if (!link) {
        throw new Error('Link not found');
      }
      if (link.currentHolderId !== user.id) {
        throw new Error('You are not the current holder of this link');
      }
      if (link.status !== 'active' || Date.parse(link.expiresAt) <= now) {
        throw new Error('Cannot share an expired or dead link');
      }

      const existing = state.inviteClaims.find(
        (c) =>
          c.linkId === link.id &&
          c.fromUserId === user.id &&
          c.claimedByUserId === null,
      );

      if (!existing) {
        state.inviteClaims = state.inviteClaims.filter(
          (c) =>
            !(
              (c.linkId === link.id ||
                normalizeShortCode(c.shortCode) === normalizeShortCode(link.shortCode)) &&
              c.claimedByUserId === null
            ),
        );

        state.inviteClaims.push({
          id: makeUuid(randomFn),
          shortCode: link.shortCode,
          linkId: link.id,
          fromUserId: user.id,
          claimedByUserId: null,
          createdAt: new Date(now).toISOString(),
          claimedAt: null,
        });
        saveState(state);
      }

      return {
        shortCode: link.shortCode,
        claimUrl: `${buildShareBaseUrl()}/claim/${link.shortCode}`,
        linkId: link.id,
      };
    },

    async claimSharedLink(shortCode: string): Promise<ChainDetail> {
      const state = loadState();
      processExpirationsInternal(state);
      const clean = normalizeShortCode(shortCode);
      if (!clean) {
        throw new Error('Short code is required');
      }

      // Automatically provision a guest player if user arrived cold via invite link
      if (!state.currentUserId) {
        await repo.signInAsGuest({
          displayName: 'New LinkCatcher',
        });
      }

      const reloaded = loadState();
      const claimer = requireCurrentUser(reloaded);
      const now = nowFn();

      const openClaim = reloaded.inviteClaims.find(
        (c) => normalizeShortCode(c.shortCode) === clean && c.claimedByUserId === null,
      );

      const link = openClaim
        ? reloaded.links.find((l) => l.id === openClaim.linkId)
        : reloaded.links.find((l) => normalizeShortCode(l.shortCode) === clean);

      if (!link) {
        throw new Error(`Link #${clean} not found`);
      }

      if (link.status !== 'active' || Date.parse(link.expiresAt) <= now) {
        throw new Error('This link has already expired');
      }

      if (link.currentHolderId === claimer.id) {
        throw new Error('You cannot claim your own invite link');
      }

      if (openClaim && link.currentHolderId !== openClaim.fromUserId) {
        throw new Error('This link was already passed to another player');
      }

      const senderId = openClaim ? openClaim.fromUserId : link.currentHolderId;

      if (openClaim) {
        openClaim.claimedByUserId = claimer.id;
        openClaim.claimedAt = new Date(now).toISOString();
      }

      executePass(reloaded, link.id, senderId, claimer.id, 'invite_claim');

      const detail = await repo.getChainDetail(link.shortCode);
      if (!detail) {
        throw new Error('Failed to load claimed chain');
      }
      return detail;
    },

    async applyLifeExtension(linkId: string): Promise<GameLink> {
      const state = loadState();
      processExpirationsInternal(state);
      const user = requireCurrentUser(state);
      const cfg = getConfig();
      const now = nowFn();

      const link = state.links.find((l) => l.id === linkId);
      if (!link) {
        throw new Error('Link not found');
      }
      if (link.currentHolderId !== user.id) {
        throw new Error('You are not the current holder of this link');
      }
      if (link.status !== 'active' || Date.parse(link.expiresAt) <= now) {
        throw new Error('Cannot extend an expired or dead link');
      }
      if (user.coins < cfg.addons.lifeExtensionCostCoins) {
        throw new Error(`Insufficient coins (need ${cfg.addons.lifeExtensionCostCoins})`);
      }

      user.coins -= cfg.addons.lifeExtensionCostCoins;
      user.lastActiveAt = new Date(now).toISOString();

      link.expiresAt = new Date(
        Date.parse(link.expiresAt) + cfg.addons.lifeExtensionHours * HOUR_MS,
      ).toISOString();
      link.bonusHours += cfg.addons.lifeExtensionHours;

      saveState(state);
      return enrichLink(link, state.passes, usersMap(state));
    },

    async applyBoomerangShield(linkId: string): Promise<GameLink> {
      const state = loadState();
      processExpirationsInternal(state);
      const user = requireCurrentUser(state);
      const cfg = getConfig();
      const now = nowFn();

      const link = state.links.find((l) => l.id === linkId);
      if (!link) {
        throw new Error('Link not found');
      }
      if (link.currentHolderId !== user.id) {
        throw new Error('You are not the current holder of this link');
      }
      if (link.status !== 'active' || Date.parse(link.expiresAt) <= now) {
        throw new Error('Cannot shield an expired or dead link');
      }
      if (link.hasBoomerang) {
        throw new Error('Boomerang shield is already active on this link');
      }
      if (user.coins < cfg.addons.boomerangCostCoins) {
        throw new Error(`Insufficient coins (need ${cfg.addons.boomerangCostCoins})`);
      }

      user.coins -= cfg.addons.boomerangCostCoins;
      user.lastActiveAt = new Date(now).toISOString();
      link.hasBoomerang = true;

      saveState(state);
      return enrichLink(link, state.passes, usersMap(state));
    },

    async cheerChain(linkId: string): Promise<{ cheersCount: number; pointsAwarded: number }> {
      const state = loadState();
      const user = requireCurrentUser(state);
      const cfg = getConfig();
      const now = nowFn();
      const today = utcDateKey(now);

      const link = state.links.find((l) => l.id === linkId);
      if (!link) {
        throw new Error('Link not found');
      }

      const alreadyCheered = state.cheers.some(
        (c) => c.linkId === link.id && c.userId === user.id && c.dateKey === today,
      );
      if (alreadyCheered) {
        throw new Error('You already cheered this chain today');
      }

      state.cheers.push({ linkId: link.id, userId: user.id, dateKey: today });
      link.cheersCount += 1;
      user.points = Math.max(0, user.points + cfg.points.cheerChain);
      user.lastActiveAt = new Date(now).toISOString();

      if (link.currentHolderId !== user.id) {
        state.notifications.unshift({
          id: makeUuid(randomFn),
          userId: link.currentHolderId,
          type: 'cheer',
          title: `Someone cheered #${link.shortCode}!`,
          body: `@${user.username} cheered your active chain (${link.cheersCount} total cheers).`,
          linkCode: link.shortCode,
          read: false,
          createdAt: new Date(now).toISOString(),
        });
      }

      saveState(state);
      return {
        cheersCount: link.cheersCount,
        pointsAwarded: cfg.points.cheerChain,
      };
    },

    async getFriends(): Promise<Friendship[]> {
      const state = loadState();
      if (!state.currentUserId) return [];
      const uid = state.currentUserId;
      const map = usersMap(state);

      return state.friendships
        .filter(
          (f) =>
            (f.requesterId === uid || f.addresseeId === uid) &&
            f.status !== 'rejected',
        )
        .flatMap((f): Friendship[] => {
          const otherId = f.requesterId === uid ? f.addresseeId : f.requesterId;
          const friendProfile = map.get(otherId);
          if (!friendProfile) return [];
          return [
            {
              ...f,
              friend: { ...friendProfile },
              isIncoming: f.status === 'pending' && f.addresseeId === uid,
            },
          ];
        })
        .sort((a, b) => {
          if (a.status !== b.status) {
            return a.status === 'pending' ? -1 : 1;
          }
          return b.streakCount - a.streakCount;
        });
    },

    async sendFriendRequest(usernameOrUserId: string): Promise<Friendship> {
      const state = loadState();
      const user = requireCurrentUser(state);
      const nowIso = new Date(nowFn()).toISOString();
      const clean = usernameOrUserId.trim().replace(/^@/, '').toLowerCase();

      const target = state.users.find(
        (u) => u.id.toLowerCase() === clean || u.username.toLowerCase() === clean,
      );
      if (!target) {
        throw new Error('Target user not found');
      }
      if (target.id === user.id) {
        throw new Error('You cannot add yourself as a friend');
      }

      let record = state.friendships.find(
        (f) =>
          (f.requesterId === user.id && f.addresseeId === target.id) ||
          (f.requesterId === target.id && f.addresseeId === user.id),
      );

      if (record) {
        if (record.status === 'accepted') {
          throw new Error(`You are already friends with @${target.username}`);
        }
        if (record.status === 'pending') {
          // If target previously requested us, auto-accept
          if (record.requesterId === target.id && record.addresseeId === user.id) {
            record.status = 'accepted';
            state.notifications.unshift({
              id: makeUuid(randomFn),
              userId: target.id,
              type: 'friend_accepted',
              title: `@${user.username} accepted your friend request!`,
              body: 'You can now pass links back and forth to build a streak.',
              linkCode: null,
              read: false,
              createdAt: nowIso,
            });
            saveState(state);
            return { ...record, friend: { ...target }, isIncoming: false };
          }
          return { ...record, friend: { ...target }, isIncoming: false };
        }
        // Previously rejected
        record.requesterId = user.id;
        record.addresseeId = target.id;
        record.status = 'pending';
        record.createdAt = nowIso;
      } else {
        record = {
          id: makeUuid(randomFn),
          requesterId: user.id,
          addresseeId: target.id,
          status: 'pending',
          streakCount: 0,
          lastPassAt: null,
          lastNudgeAt: null,
          createdAt: nowIso,
        };
        state.friendships.push(record);
      }

      state.notifications.unshift({
        id: makeUuid(randomFn),
        userId: target.id,
        type: 'friend_request',
        title: `New friend request from @${user.username}`,
        body: `${user.displayName} (${user.city}) wants to link up!`,
        linkCode: null,
        read: false,
        createdAt: nowIso,
      });

      saveState(state);
      return { ...record, friend: { ...target }, isIncoming: false };
    },

    async respondFriendRequest(
      friendshipId: string,
      accept: boolean,
    ): Promise<Friendship | null> {
      const state = loadState();
      const user = requireCurrentUser(state);
      const nowIso = new Date(nowFn()).toISOString();

      const record = state.friendships.find((f) => f.id === friendshipId);
      if (!record) {
        throw new Error('Friend request not found');
      }
      if (record.addresseeId !== user.id) {
        throw new Error('Only the recipient can respond to this friend request');
      }
      if (record.status !== 'pending') {
        throw new Error('Friend request has already been responded to');
      }

      record.status = accept ? 'accepted' : 'rejected';

      const requester = state.users.find((u) => u.id === record.requesterId);
      if (accept) {
        state.notifications.unshift({
          id: makeUuid(randomFn),
          userId: record.requesterId,
          type: 'friend_accepted',
          title: `@${user.username} accepted your request!`,
          body: 'Send them a link to start your daily streak.',
          linkCode: null,
          read: false,
          createdAt: nowIso,
        });
      }

      saveState(state);

      if (!accept || !requester) {
        return null;
      }

      return {
        ...record,
        friend: { ...requester },
        isIncoming: false,
      };
    },

    async nudgeFriend(friendshipId: string): Promise<{ nudgedAt: string }> {
      const state = loadState();
      const user = requireCurrentUser(state);
      const cfg = getConfig();
      const now = nowFn();
      const nowIso = new Date(now).toISOString();

      const record = state.friendships.find(
        (f) =>
          (f.id === friendshipId ||
            (f.requesterId === user.id && f.addresseeId === friendshipId) ||
            (f.addresseeId === user.id && f.requesterId === friendshipId)) &&
          (f.requesterId === user.id || f.addresseeId === user.id),
      );

      if (!record) {
        throw new Error('Friendship not found');
      }
      if (record.status !== 'accepted') {
        throw new Error('Can only nudge accepted friends');
      }

      if (record.lastNudgeAt) {
        const nextAllowedMs =
          Date.parse(record.lastNudgeAt) + cfg.nudgeCooldownHours * HOUR_MS;
        if (nextAllowedMs > now) {
          throw new Error(
            `Nudge is on cooldown (${cfg.nudgeCooldownHours}h between nudges)`,
          );
        }
      }

      const friendId =
        record.requesterId === user.id ? record.addresseeId : record.requesterId;
      record.lastNudgeAt = nowIso;

      state.notifications.unshift({
        id: makeUuid(randomFn),
        userId: friendId,
        type: 'nudge',
        title: `Boop! @${user.username} nudged you!`,
        body: `Open LinkIt and pass a link to keep your ${record.streakCount}-day streak alive!`,
        linkCode: null,
        read: false,
        createdAt: nowIso,
      });

      saveState(state);
      return { nudgedAt: nowIso };
    },

    async buyCosmetic(cosmeticId: string): Promise<UserProfile> {
      const state = loadState();
      const user = requireCurrentUser(state);
      const item = getCosmeticById(cosmeticId);
      if (!item) {
        throw new Error(`Cosmetic ${cosmeticId} not found`);
      }

      if (user.unlockedCosmetics.includes(cosmeticId)) {
        return enrichUserStats(state, user);
      }

      if (user.coins < item.costCoins) {
        throw new Error(`Insufficient coins (need ${item.costCoins})`);
      }

      user.coins -= item.costCoins;
      user.unlockedCosmetics = [...user.unlockedCosmetics, cosmeticId];
      user.lastActiveAt = new Date(nowFn()).toISOString();

      saveState(state);
      return enrichUserStats(state, user);
    },

    async equipCosmetic(cosmeticId: string): Promise<UserProfile> {
      const state = loadState();
      const user = requireCurrentUser(state);
      const item = getCosmeticById(cosmeticId);
      if (!item) {
        throw new Error(`Cosmetic ${cosmeticId} not found`);
      }

      const isUnlocked =
        user.unlockedCosmetics.includes(cosmeticId) || item.costCoins === 0;
      if (!isUnlocked) {
        throw new Error(`You must unlock ${item.name} before equipping it`);
      }

      if (!user.unlockedCosmetics.includes(cosmeticId)) {
        user.unlockedCosmetics = [...user.unlockedCosmetics, cosmeticId];
      }

      if (item.type === 'link_skin') {
        user.equippedLinkSkin = item.id;
      } else {
        user.equippedThreadColor = item.id;
      }
      user.lastActiveAt = new Date(nowFn()).toISOString();

      saveState(state);
      return enrichUserStats(state, user);
    },

    async getLeaderboard(
      scope: LeaderboardScope,
      category: LeaderboardCategory,
    ): Promise<LeaderboardEntry[]> {
      const state = loadState();
      processExpirationsInternal(state);

      const map = usersMap(state);
      const currentUser = state.currentUserId ? map.get(state.currentUserId) : undefined;
      const userCountry = currentUser?.country || 'United States';
      const userCountryCode = currentUser?.countryCode || 'US';

      const friendCircleIds = new Set<string>();
      if (currentUser) {
        friendCircleIds.add(currentUser.id);
        for (const f of state.friendships) {
          if (f.status !== 'accepted') continue;
          if (f.requesterId === currentUser.id) friendCircleIds.add(f.addresseeId);
          if (f.addresseeId === currentUser.id) friendCircleIds.add(f.requesterId);
        }
      }

      if (category === 'top_players') {
        const filteredUsers = state.users.filter((u) => {
          if (scope === 'world') return true;
          if (scope === 'country') {
            return (
              (u.country !== '' &&
                u.country !== 'Unknown' &&
                userCountry !== 'Unknown' &&
                u.country.toLowerCase() === userCountry.toLowerCase()) ||
              (u.countryCode !== '' &&
                u.countryCode !== 'XX' &&
                userCountryCode !== 'XX' &&
                u.countryCode.toUpperCase() === userCountryCode.toUpperCase())
            );
          }
          return friendCircleIds.has(u.id);
        });

        const sortedUsers = [...filteredUsers].sort((a, b) => {
          if (b.points !== a.points) return b.points - a.points;
          return b.linksPassedCount - a.linksPassedCount;
        });

        return sortedUsers.slice(0, 50).map((u, idx) => ({
          rank: idx + 1,
          entryType: 'player',
          userId: u.id,
          username: u.username,
          displayName: u.displayName,
          avatarUrl: u.avatarUrl,
          city: u.city,
          country: u.country,
          countryCode: u.countryCode,
          points: u.points,
          linksCreatedCount: u.linksCreatedCount,
          linksPassedCount: u.linksPassedCount,
          totalDistanceKm: u.maxDistanceKm,
          metricValue: u.points,
          metricLabel: 'points',
        }));
      }

      // Chain leaderboards: 'longest' and 'globetrotters'
      const matchesCountry = (country: string, countryCode: string): boolean =>
        (country !== '' &&
          country !== 'Unknown' &&
          userCountry !== 'Unknown' &&
          country.toLowerCase() === userCountry.toLowerCase()) ||
        (countryCode !== '' &&
          countryCode !== 'XX' &&
          userCountryCode !== 'XX' &&
          countryCode.toUpperCase() === userCountryCode.toUpperCase());

      const getDistinctCountryCities = (link: GameLink): number => {
        const linkPasses = state.passes.filter((p) => p.linkId === link.id);
        const countryCities = new Set<string>();
        for (const p of linkPasses) {
          if (
            matchesCountry(p.country, p.countryCode) &&
            p.city &&
            p.city !== 'Unknown'
          ) {
            countryCities.add(p.city.trim().toLowerCase());
          }
        }
        return countryCities.size;
      };

      const scopedLinks = state.links.filter((link) => {
        const creator = map.get(link.creatorId);
        const holder = map.get(link.currentHolderId);
        const linkPasses = state.passes.filter((p) => p.linkId === link.id);

        if (scope === 'world') return true;
        if (scope === 'country') {
          const inCountryCreatorOrHolder =
            Boolean(creator && matchesCountry(creator.country, creator.countryCode)) ||
            Boolean(holder && matchesCountry(holder.country, holder.countryCode));

          if (category === 'longest') {
            return inCountryCreatorOrHolder;
          }

          // 'globetrotters' (Trotamundos Nacional): created/held in userCountry OR >= 2 distinct cities in userCountry
          return inCountryCreatorOrHolder || getDistinctCountryCities(link) >= 2;
        }

        // friends
        if (friendCircleIds.has(link.creatorId)) return true;
        if (friendCircleIds.has(link.currentHolderId)) return true;
        return linkPasses.some(
          (p) =>
            friendCircleIds.has(p.toUserId) ||
            Boolean(p.fromUserId && friendCircleIds.has(p.fromUserId)),
        );
      });

      const getMetric = (link: GameLink): number => {
        if (category === 'longest') return link.uniqueHoldersCount;
        if (scope === 'country') return getDistinctCountryCities(link);
        return link.uniqueCountriesCount;
      };

      const sortedLinks = [...scopedLinks].sort((a, b) => {
        const metricDiff = getMetric(b) - getMetric(a);
        if (metricDiff !== 0) return metricDiff;
        if (b.totalDistanceKm !== a.totalDistanceKm) return b.totalDistanceKm - a.totalDistanceKm;
        if (b.uniqueCountriesCount !== a.uniqueCountriesCount) {
          return b.uniqueCountriesCount - a.uniqueCountriesCount;
        }
        if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
        return Date.parse(a.createdAt) - Date.parse(b.createdAt);
      });

      return sortedLinks.slice(0, 50).map((link, idx) => {
        const creator = map.get(link.creatorId);
        const metricValue = getMetric(link);
        const metricLabel =
          category === 'longest'
            ? 'people'
            : scope === 'country'
              ? 'cities'
              : 'countries';

        return {
          rank: idx + 1,
          entryType: 'chain',
          linkId: link.id,
          shortCode: link.shortCode,
          material: link.material,
          status: link.status,
          uniqueHoldersCount: link.uniqueHoldersCount,
          uniqueCountriesCount: link.uniqueCountriesCount,
          uniqueCitiesCount:
            scope === 'country' && category === 'globetrotters'
              ? metricValue
              : link.uniqueCitiesCount,
          totalDistanceKm: link.totalDistanceKm,
          userId: creator?.id ?? link.creatorId,
          username: creator?.username ?? 'player',
          displayName: creator?.displayName ?? 'Player',
          avatarUrl: creator?.avatarUrl ?? '/assets/avatars/alex.png',
          city: creator?.city ?? 'Unknown',
          country: creator?.country ?? 'Unknown',
          countryCode: creator?.countryCode ?? 'XX',
          points: creator?.points ?? 0,
          metricValue,
          metricLabel,
        };
      });
    },

    async getNotifications(): Promise<GameNotification[]> {
      const state = loadState();
      if (!state.currentUserId) return [];
      return state.notifications
        .filter((n) => n.userId === state.currentUserId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((n) => ({ ...n }));
    },

    async markNotificationRead(notificationId: string): Promise<void> {
      const state = loadState();
      if (!state.currentUserId) return;
      for (const n of state.notifications) {
        if (n.id === notificationId && n.userId === state.currentUserId) {
          n.read = true;
        }
      }
      saveState(state);
    },

    async markAllNotificationsRead(): Promise<void> {
      const state = loadState();
      if (!state.currentUserId) return;
      for (const n of state.notifications) {
        if (n.userId === state.currentUserId) {
          n.read = true;
        }
      }
      saveState(state);
    },

    async processExpirations(): Promise<ExpirationSummary> {
      const state = loadState();
      return processExpirationsInternal(state);
    },

    async triggerHourlySpawn(): Promise<GameLink | null> {
      const state = loadState();
      processExpirationsInternal(state);
      const user = requireCurrentUser(state);
      const cfg = getConfig();
      const now = nowFn();

      const heldActiveCount = state.links.filter(
        (l) => l.status === 'active' && l.currentHolderId === user.id,
      ).length;

      if (heldActiveCount >= cfg.spawn.maxHeldFromSpawn) {
        return null;
      }

      const lastSpawnIso = state.lastSpawnAtByUser[user.id];
      if (lastSpawnIso) {
        const nextAllowedMs =
          Date.parse(lastSpawnIso) + cfg.spawn.intervalMinutes * MINUTE_MS;
        if (nextAllowedMs > now) {
          return null;
        }
      }

      const spawned = createLinkForUser(state, user, true);
      saveState(state);
      return enrichLink(spawned, state.passes, usersMap(state));
    },

    async resetDemo(): Promise<void> {
      const fresh = cloneState(buildSeedState(nowFn(), overrides));
      saveState(fresh);
    },
  };

  return repo;
}

export const demoRepository = createDemoRepository();
