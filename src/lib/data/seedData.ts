import {
  DEFAULT_LINK_SKIN_ID,
  DEFAULT_THREAD_COLOR_ID,
  getGameConfig,
  type GameConfigOverrides,
} from '@/config/gameConfig';
import type {
  ChainDetail,
  Friendship,
  GameLink,
  GameNotification,
  LinkPass,
  UserProfile,
} from '@/types/game';

export const DEMO_CURRENT_USER_ID = '11111111-1111-4111-8111-111111111101';

export interface DemoInviteClaimRecord {
  id: string;
  shortCode: string;
  linkId: string;
  fromUserId: string;
  claimedByUserId: string | null;
  createdAt: string;
  claimedAt: string | null;
}

export interface DemoWorldState {
  currentUserId: string | null;
  authMode: 'guest' | 'oauth' | 'magic_link';
  users: UserProfile[];
  links: GameLink[];
  passes: LinkPass[];
  friendships: Omit<Friendship, 'friend' | 'isIncoming'>[];
  notifications: GameNotification[];
  inviteClaims: DemoInviteClaimRecord[];
  cheers: Array<{ linkId: string; userId: string; dateKey: string }>;
  lastSpawnAtByUser: Record<string, string>;
}

const HOUR_MS = 3600_000;
const MINUTE_MS = 60_000;
const DAY_MS = 24 * HOUR_MS;

function isoAt(baseMs: number, offsetMs: number): string {
  return new Date(baseMs + offsetMs).toISOString();
}

export function buildSeedUsers(nowMs = Date.now(), overrides?: GameConfigOverrides): UserProfile[] {
  const cfg = getGameConfig(overrides);

  return [
    {
      id: DEMO_CURRENT_USER_ID,
      username: 'alex_wander',
      displayName: 'Alex Rivera',
      avatarUrl: '/assets/avatars/alex.png',
      points: 145,
      coins: cfg.initialCoins,
      city: 'San Francisco',
      country: 'United States',
      countryCode: 'US',
      lat: 37.7749,
      lng: -122.4194,
      equippedLinkSkin: DEFAULT_LINK_SKIN_ID,
      equippedThreadColor: DEFAULT_THREAD_COLOR_ID,
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, 'rustic_oak', DEFAULT_THREAD_COLOR_ID],
      linksPassedCount: 28,
      linksCreatedCount: 6,
      maxDistanceKm: 8274.6,
      streakDays: 6,
      survivalRate: 88,
      isGuest: true,
      lastActiveAt: isoAt(nowMs, -2 * MINUTE_MS),
      createdAt: isoAt(nowMs, -14 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      username: 'sofia_ar',
      displayName: 'Sofia Mendez',
      avatarUrl: '/assets/avatars/sofia.png',
      points: 295,
      coins: 92,
      city: 'Buenos Aires',
      country: 'Argentina',
      countryCode: 'AR',
      lat: -34.6037,
      lng: -58.3816,
      equippedLinkSkin: 'sunset_coral',
      equippedThreadColor: 'golden_trail',
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, 'sunset_coral', DEFAULT_THREAD_COLOR_ID, 'golden_trail'],
      linksPassedCount: 41,
      linksCreatedCount: 9,
      maxDistanceKm: 11104.2,
      streakDays: 9,
      survivalRate: 92,
      lastActiveAt: isoAt(nowMs, -5 * MINUTE_MS),
      createdAt: isoAt(nowMs, -20 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      username: 'mateo_es',
      displayName: 'Mateo Ruiz',
      avatarUrl: '/assets/avatars/mateo.png',
      points: 410,
      coins: 120,
      city: 'Madrid',
      country: 'Spain',
      countryCode: 'ES',
      lat: 40.4168,
      lng: -3.7038,
      equippedLinkSkin: 'royal_mint',
      equippedThreadColor: 'mint_breeze',
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, 'royal_mint', DEFAULT_THREAD_COLOR_ID, 'mint_breeze'],
      linksPassedCount: 64,
      linksCreatedCount: 14,
      maxDistanceKm: 10042.5,
      streakDays: 12,
      survivalRate: 94,
      lastActiveAt: isoAt(nowMs, -12 * MINUTE_MS),
      createdAt: isoAt(nowMs, -25 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      username: 'hana_jp',
      displayName: 'Hana Sato',
      avatarUrl: '/assets/avatars/hana.png',
      points: 365,
      coins: 85,
      city: 'Tokyo',
      country: 'Japan',
      countryCode: 'JP',
      lat: 35.6762,
      lng: 139.6503,
      equippedLinkSkin: DEFAULT_LINK_SKIN_ID,
      equippedThreadColor: 'rainbow_spark',
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, DEFAULT_THREAD_COLOR_ID, 'rainbow_spark'],
      linksPassedCount: 55,
      linksCreatedCount: 11,
      maxDistanceKm: 9560.1,
      streakDays: 11,
      survivalRate: 91,
      lastActiveAt: isoAt(nowMs, -4 * MINUTE_MS),
      createdAt: isoAt(nowMs, -22 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111105',
      username: 'lucas_br',
      displayName: 'Lucas Silva',
      avatarUrl: '/assets/avatars/lucas.png',
      points: 190,
      coins: 64,
      city: 'Sao Paulo',
      country: 'Brazil',
      countryCode: 'BR',
      lat: -23.5505,
      lng: -46.6333,
      equippedLinkSkin: 'rustic_oak',
      equippedThreadColor: DEFAULT_THREAD_COLOR_ID,
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, 'rustic_oak', DEFAULT_THREAD_COLOR_ID],
      linksPassedCount: 32,
      linksCreatedCount: 7,
      maxDistanceKm: 9495.8,
      streakDays: 4,
      survivalRate: 85,
      lastActiveAt: isoAt(nowMs, -25 * MINUTE_MS),
      createdAt: isoAt(nowMs, -18 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111106',
      username: 'nina_de',
      displayName: 'Nina Weber',
      avatarUrl: '/assets/avatars/nina.png',
      points: 215,
      coins: 70,
      city: 'Berlin',
      country: 'Germany',
      countryCode: 'DE',
      lat: 52.52,
      lng: 13.405,
      equippedLinkSkin: DEFAULT_LINK_SKIN_ID,
      equippedThreadColor: 'mint_breeze',
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, DEFAULT_THREAD_COLOR_ID, 'mint_breeze'],
      linksPassedCount: 37,
      linksCreatedCount: 8,
      maxDistanceKm: 8916.3,
      streakDays: 5,
      survivalRate: 89,
      lastActiveAt: isoAt(nowMs, -60 * MINUTE_MS),
      createdAt: isoAt(nowMs, -12 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111107',
      username: 'omar_eg',
      displayName: 'Omar Hassan',
      avatarUrl: '/assets/avatars/omar.png',
      points: 175,
      coins: 58,
      city: 'Cairo',
      country: 'Egypt',
      countryCode: 'EG',
      lat: 30.0444,
      lng: 31.2357,
      equippedLinkSkin: 'rustic_oak',
      equippedThreadColor: 'golden_trail',
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, 'rustic_oak', DEFAULT_THREAD_COLOR_ID, 'golden_trail'],
      linksPassedCount: 29,
      linksCreatedCount: 5,
      maxDistanceKm: 9572.6,
      streakDays: 3,
      survivalRate: 82,
      lastActiveAt: isoAt(nowMs, -3 * HOUR_MS),
      createdAt: isoAt(nowMs, -10 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111108',
      username: 'kenji',
      displayName: 'Kenji Takahashi',
      avatarUrl: '/assets/avatars/kenji.png',
      points: 278,
      coins: 76,
      city: 'Osaka',
      country: 'Japan',
      countryCode: 'JP',
      lat: 34.6937,
      lng: 135.5023,
      equippedLinkSkin: 'royal_mint',
      equippedThreadColor: DEFAULT_THREAD_COLOR_ID,
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, 'royal_mint', DEFAULT_THREAD_COLOR_ID],
      linksPassedCount: 44,
      linksCreatedCount: 10,
      maxDistanceKm: 9240.0,
      streakDays: 8,
      survivalRate: 90,
      lastActiveAt: isoAt(nowMs, -18 * MINUTE_MS),
      createdAt: isoAt(nowMs, -19 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111109',
      username: 'clara_br',
      displayName: 'Clara Oliveira',
      avatarUrl: '/assets/avatars/clara.png',
      points: 230,
      coins: 68,
      city: 'Rio de Janeiro',
      country: 'Brazil',
      countryCode: 'BR',
      lat: -22.9068,
      lng: -43.1729,
      equippedLinkSkin: 'sunset_coral',
      equippedThreadColor: DEFAULT_THREAD_COLOR_ID,
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, 'sunset_coral', DEFAULT_THREAD_COLOR_ID],
      linksPassedCount: 39,
      linksCreatedCount: 8,
      maxDistanceKm: 9264.1,
      streakDays: 7,
      survivalRate: 87,
      lastActiveAt: isoAt(nowMs, -40 * MINUTE_MS),
      createdAt: isoAt(nowMs, -16 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111110',
      username: 'liam_uk',
      displayName: 'Liam Murphy',
      avatarUrl: '/assets/avatars/liam.png',
      points: 260,
      coins: 74,
      city: 'London',
      country: 'United Kingdom',
      countryCode: 'GB',
      lat: 51.5074,
      lng: -0.1278,
      equippedLinkSkin: DEFAULT_LINK_SKIN_ID,
      equippedThreadColor: 'mint_breeze',
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, DEFAULT_THREAD_COLOR_ID, 'mint_breeze'],
      linksPassedCount: 46,
      linksCreatedCount: 9,
      maxDistanceKm: 9560.4,
      streakDays: 6,
      survivalRate: 90,
      lastActiveAt: isoAt(nowMs, -8 * MINUTE_MS),
      createdAt: isoAt(nowMs, -15 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111111',
      username: 'maya_ny',
      displayName: 'Maya Chen',
      avatarUrl: '/assets/avatars/clara.png',
      points: 185,
      coins: 62,
      city: 'New York',
      country: 'United States',
      countryCode: 'US',
      lat: 40.7128,
      lng: -74.006,
      equippedLinkSkin: DEFAULT_LINK_SKIN_ID,
      equippedThreadColor: DEFAULT_THREAD_COLOR_ID,
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, DEFAULT_THREAD_COLOR_ID],
      linksPassedCount: 26,
      linksCreatedCount: 5,
      maxDistanceKm: 5570.2,
      streakDays: 5,
      survivalRate: 86,
      lastActiveAt: isoAt(nowMs, -30 * MINUTE_MS),
      createdAt: isoAt(nowMs, -11 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111112',
      username: 'leo_tx',
      displayName: 'Leo Morales',
      avatarUrl: '/assets/avatars/mateo.png',
      points: 130,
      coins: 48,
      city: 'Austin',
      country: 'United States',
      countryCode: 'US',
      lat: 30.2672,
      lng: -97.7431,
      equippedLinkSkin: DEFAULT_LINK_SKIN_ID,
      equippedThreadColor: DEFAULT_THREAD_COLOR_ID,
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, DEFAULT_THREAD_COLOR_ID],
      linksPassedCount: 19,
      linksCreatedCount: 4,
      maxDistanceKm: 4170.5,
      streakDays: 3,
      survivalRate: 84,
      lastActiveAt: isoAt(nowMs, -2 * HOUR_MS),
      createdAt: isoAt(nowMs, -9 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111113',
      username: 'elena_gr',
      displayName: 'Elena Papadopoulos',
      avatarUrl: '/assets/avatars/sofia.png',
      points: 205,
      coins: 60,
      city: 'Athens',
      country: 'Greece',
      countryCode: 'GR',
      lat: 37.9838,
      lng: 23.7275,
      equippedLinkSkin: DEFAULT_LINK_SKIN_ID,
      equippedThreadColor: DEFAULT_THREAD_COLOR_ID,
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, DEFAULT_THREAD_COLOR_ID],
      linksPassedCount: 34,
      linksCreatedCount: 7,
      maxDistanceKm: 8420.0,
      streakDays: 4,
      survivalRate: 88,
      lastActiveAt: isoAt(nowMs, -45 * MINUTE_MS),
      createdAt: isoAt(nowMs, -13 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111114',
      username: 'amara_ng',
      displayName: 'Amara Okafor',
      avatarUrl: '/assets/avatars/clara.png',
      points: 248,
      coins: 72,
      city: 'Lagos',
      country: 'Nigeria',
      countryCode: 'NG',
      lat: 6.5244,
      lng: 3.3792,
      equippedLinkSkin: 'sunset_coral',
      equippedThreadColor: 'golden_trail',
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, 'sunset_coral', DEFAULT_THREAD_COLOR_ID, 'golden_trail'],
      linksPassedCount: 38,
      linksCreatedCount: 8,
      maxDistanceKm: 9810.0,
      streakDays: 6,
      survivalRate: 89,
      lastActiveAt: isoAt(nowMs, -55 * MINUTE_MS),
      createdAt: isoAt(nowMs, -17 * DAY_MS),
    },
    {
      id: '11111111-1111-4111-8111-111111111115',
      username: 'chloe_chi',
      displayName: 'Chloe Bennett',
      avatarUrl: '/assets/avatars/nina.png',
      points: 162,
      coins: 55,
      city: 'Chicago',
      country: 'United States',
      countryCode: 'US',
      lat: 41.8781,
      lng: -87.6298,
      equippedLinkSkin: DEFAULT_LINK_SKIN_ID,
      equippedThreadColor: DEFAULT_THREAD_COLOR_ID,
      unlockedCosmetics: [DEFAULT_LINK_SKIN_ID, DEFAULT_THREAD_COLOR_ID],
      linksPassedCount: 22,
      linksCreatedCount: 4,
      maxDistanceKm: 3980.0,
      streakDays: 4,
      survivalRate: 86,
      lastActiveAt: isoAt(nowMs, -35 * MINUTE_MS),
      createdAt: isoAt(nowMs, -10 * DAY_MS),
    },
  ];
}

export function buildSeedState(
  nowMs = Date.now(),
  overrides?: GameConfigOverrides,
): DemoWorldState {
  const cfg = getGameConfig(overrides);
  const users = buildSeedUsers(nowMs, overrides);

  const link8492Id = '22222222-2222-4222-8222-222222222201';
  const link3041Id = '22222222-2222-4222-8222-222222222202';
  const link7210Id = '22222222-2222-4222-8222-222222222203';
  const link6845Id = '22222222-2222-4222-8222-222222222204';
  const link5931Id = '22222222-2222-4222-8222-222222222205';
  const link9104Id = '22222222-2222-4222-8222-222222222206';
  const link7721Id = '22222222-2222-4222-8222-222222222207';
  const link3189Id = '22222222-2222-4222-8222-222222222208';
  const link4402Id = '22222222-2222-4222-8222-222222222209';
  const link9215Id = '22222222-2222-4222-8222-222222222210';
  const link2048Id = '22222222-2222-4222-8222-222222222211';

  const links: GameLink[] = [
    {
      id: link8492Id,
      shortCode: 'LNK-8492',
      creatorId: '11111111-1111-4111-8111-111111111102', // @sofia_ar
      currentHolderId: DEMO_CURRENT_USER_ID, // @alex_wander
      previousHolderId: '11111111-1111-4111-8111-111111111104', // @hana_jp
      material: 'diamond',
      durationHours: cfg.materials.diamond.durationHours,
      bonusHours: 0,
      status: 'active',
      hasBoomerang: false,
      expiresAt: isoAt(nowMs, 23 * HOUR_MS + 45 * MINUTE_MS),
      uniqueHoldersCount: 14,
      uniqueCountriesCount: 4,
      uniqueCitiesCount: 4,
      totalDistanceKm: 14200,
      cheersCount: 14,
      skinId: 'sky_crystal',
      threadColorId: 'classic_coral',
      createdAt: isoAt(nowMs, -18 * HOUR_MS),
    },
    {
      id: link3041Id,
      shortCode: 'LNK-3041',
      creatorId: '11111111-1111-4111-8111-111111111103', // @mateo_es
      currentHolderId: DEMO_CURRENT_USER_ID, // @alex_wander
      previousHolderId: '11111111-1111-4111-8111-111111111103', // @mateo_es
      material: 'wood',
      durationHours: cfg.materials.wood.durationHours,
      bonusHours: 0,
      status: 'active',
      hasBoomerang: false,
      expiresAt: isoAt(nowMs, 8 * MINUTE_MS), // Urgent (< 20% of 1h)
      uniqueHoldersCount: 2,
      uniqueCountriesCount: 2,
      uniqueCitiesCount: 2,
      totalDistanceKm: 9318,
      cheersCount: 3,
      skinId: 'rustic_oak',
      threadColorId: 'classic_coral',
      createdAt: isoAt(nowMs, -52 * MINUTE_MS),
    },
    {
      id: link7210Id,
      shortCode: 'LNK-7210',
      creatorId: '11111111-1111-4111-8111-111111111108', // @kenji
      currentHolderId: '11111111-1111-4111-8111-111111111109', // @clara_br
      previousHolderId: '11111111-1111-4111-8111-111111111114', // @amara_ng
      material: 'gold',
      durationHours: cfg.materials.gold.durationHours,
      bonusHours: 0,
      status: 'active',
      hasBoomerang: true,
      expiresAt: isoAt(nowMs, 10 * HOUR_MS + 15 * MINUTE_MS),
      uniqueHoldersCount: 118,
      uniqueCountriesCount: 12,
      uniqueCitiesCount: 18,
      totalDistanceKm: 41306.8,
      cheersCount: 27,
      skinId: 'royal_mint',
      threadColorId: 'rainbow_spark',
      createdAt: isoAt(nowMs, -32 * HOUR_MS),
    },
    {
      id: link6845Id,
      shortCode: 'LNK-6845',
      creatorId: '11111111-1111-4111-8111-111111111109', // @clara_br
      currentHolderId: '11111111-1111-4111-8111-111111111108', // @kenji
      previousHolderId: '11111111-1111-4111-8111-111111111106', // @nina_de
      material: 'platinum',
      durationHours: cfg.materials.platinum.durationHours,
      bonusHours: 0,
      status: 'active',
      hasBoomerang: false,
      expiresAt: isoAt(nowMs, 4 * HOUR_MS + 30 * MINUTE_MS),
      uniqueHoldersCount: 84,
      uniqueCountriesCount: 10,
      uniqueCitiesCount: 14,
      totalDistanceKm: 31420.5,
      cheersCount: 9,
      skinId: 'sunset_coral',
      threadColorId: 'classic_coral',
      createdAt: isoAt(nowMs, -9 * HOUR_MS),
    },
    {
      id: link5931Id,
      shortCode: 'LNK-5931',
      creatorId: '11111111-1111-4111-8111-111111111110', // @liam_uk
      currentHolderId: '11111111-1111-4111-8111-111111111113', // @elena_gr
      previousHolderId: '11111111-1111-4111-8111-111111111106', // @nina_de
      material: 'diamond',
      durationHours: cfg.materials.diamond.durationHours,
      bonusHours: 0,
      status: 'active',
      hasBoomerang: false,
      expiresAt: isoAt(nowMs, 19 * HOUR_MS + 20 * MINUTE_MS),
      uniqueHoldersCount: 76,
      uniqueCountriesCount: 9,
      uniqueCitiesCount: 12,
      totalDistanceKm: 27890.2,
      cheersCount: 11,
      skinId: 'sky_crystal',
      threadColorId: 'mint_breeze',
      createdAt: isoAt(nowMs, -26 * HOUR_MS),
    },
    {
      id: link4402Id,
      shortCode: 'LNK-4402',
      creatorId: '11111111-1111-4111-8111-111111111114', // @amara_ng
      currentHolderId: '11111111-1111-4111-8111-111111111107', // @omar_eg
      previousHolderId: '11111111-1111-4111-8111-111111111113', // @elena_gr
      material: 'gold',
      durationHours: cfg.materials.gold.durationHours,
      bonusHours: 0,
      status: 'active',
      hasBoomerang: false,
      expiresAt: isoAt(nowMs, 8 * HOUR_MS + 40 * MINUTE_MS),
      uniqueHoldersCount: 64,
      uniqueCountriesCount: 8,
      uniqueCitiesCount: 11,
      totalDistanceKm: 24115,
      cheersCount: 8,
      skinId: 'sunset_coral',
      threadColorId: 'golden_trail',
      createdAt: isoAt(nowMs, -21 * HOUR_MS),
    },
    {
      id: link3189Id,
      shortCode: 'LNK-3189',
      creatorId: '11111111-1111-4111-8111-111111111113', // @elena_gr
      currentHolderId: '11111111-1111-4111-8111-111111111106', // @nina_de
      previousHolderId: '11111111-1111-4111-8111-111111111107', // @omar_eg
      material: 'platinum',
      durationHours: cfg.materials.platinum.durationHours,
      bonusHours: 0,
      status: 'active',
      hasBoomerang: false,
      expiresAt: isoAt(nowMs, 3 * HOUR_MS + 50 * MINUTE_MS),
      uniqueHoldersCount: 49,
      uniqueCountriesCount: 7,
      uniqueCitiesCount: 9,
      totalDistanceKm: 18450,
      cheersCount: 5,
      skinId: 'royal_mint',
      threadColorId: 'mint_breeze',
      createdAt: isoAt(nowMs, -14 * HOUR_MS),
    },
    {
      id: link9104Id,
      shortCode: 'LNK-9104',
      creatorId: DEMO_CURRENT_USER_ID, // @alex_wander
      currentHolderId: '11111111-1111-4111-8111-111111111112', // @leo_tx
      previousHolderId: '11111111-1111-4111-8111-111111111115', // @chloe_chi
      material: 'platinum',
      durationHours: cfg.materials.platinum.durationHours,
      bonusHours: 0,
      status: 'active',
      hasBoomerang: false,
      expiresAt: isoAt(nowMs, 5 * HOUR_MS + 10 * MINUTE_MS),
      uniqueHoldersCount: 4,
      uniqueCountriesCount: 1,
      uniqueCitiesCount: 4,
      totalDistanceKm: 6812.4,
      cheersCount: 6,
      skinId: 'sky_crystal',
      threadColorId: 'classic_coral',
      createdAt: isoAt(nowMs, -4 * HOUR_MS),
    },
    {
      id: link9215Id,
      shortCode: 'LNK-9215',
      creatorId: '11111111-1111-4111-8111-111111111111', // @maya_ny
      currentHolderId: '11111111-1111-4111-8111-111111111112', // @leo_tx
      previousHolderId: '11111111-1111-4111-8111-111111111111', // @maya_ny
      material: 'iron',
      durationHours: cfg.materials.iron.durationHours,
      bonusHours: 0,
      status: 'active',
      hasBoomerang: false,
      expiresAt: isoAt(nowMs, 2 * HOUR_MS + 40 * MINUTE_MS),
      uniqueHoldersCount: 2,
      uniqueCountriesCount: 1,
      uniqueCitiesCount: 2,
      totalDistanceKm: 2431.6,
      cheersCount: 2,
      skinId: 'sky_crystal',
      threadColorId: 'classic_coral',
      createdAt: isoAt(nowMs, -80 * MINUTE_MS),
    },
    {
      id: link7721Id,
      shortCode: 'LNK-7721',
      creatorId: '11111111-1111-4111-8111-111111111102', // @sofia_ar
      currentHolderId: '11111111-1111-4111-8111-111111111102', // @sofia_ar
      previousHolderId: null,
      material: 'gold',
      durationHours: cfg.materials.gold.durationHours,
      bonusHours: 0,
      status: 'active',
      hasBoomerang: false,
      expiresAt: isoAt(nowMs, 11 * HOUR_MS + 30 * MINUTE_MS),
      uniqueHoldersCount: 1,
      uniqueCountriesCount: 1,
      uniqueCitiesCount: 1,
      totalDistanceKm: 0,
      cheersCount: 2,
      skinId: 'sunset_coral',
      threadColorId: 'golden_trail',
      createdAt: isoAt(nowMs, -30 * MINUTE_MS),
    },
    {
      id: link2048Id,
      shortCode: 'LNK-2048',
      creatorId: DEMO_CURRENT_USER_ID, // @alex_wander
      currentHolderId: '11111111-1111-4111-8111-111111111107', // @omar_eg
      previousHolderId: '11111111-1111-4111-8111-111111111106', // @nina_de
      material: 'wood',
      durationHours: cfg.materials.wood.durationHours,
      bonusHours: 0,
      status: 'dead',
      hasBoomerang: false,
      expiresAt: isoAt(nowMs, -2 * HOUR_MS),
      uniqueHoldersCount: 3,
      uniqueCountriesCount: 3,
      uniqueCitiesCount: 3,
      totalDistanceKm: 12611.9,
      cheersCount: 4,
      skinId: 'rustic_oak',
      threadColorId: 'classic_coral',
      createdAt: isoAt(nowMs, -6 * HOUR_MS),
    },
  ];

  const passes: LinkPass[] = [
    // #LNK-8492: Buenos Aires -> Madrid -> Tokyo -> San Francisco
    {
      id: '33333333-3333-4333-8333-333333330101',
      linkId: link8492Id,
      fromUserId: null,
      toUserId: '11111111-1111-4111-8111-111111111102',
      passType: 'spawn',
      city: 'Buenos Aires',
      country: 'Argentina',
      countryCode: 'AR',
      lat: -34.6037,
      lng: -58.3816,
      distanceKm: 0,
      passedAt: isoAt(nowMs, -18 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330102',
      linkId: link8492Id,
      fromUserId: '11111111-1111-4111-8111-111111111102',
      toUserId: '11111111-1111-4111-8111-111111111103',
      passType: 'contact',
      city: 'Madrid',
      country: 'Spain',
      countryCode: 'ES',
      lat: 40.4168,
      lng: -3.7038,
      distanceKm: 10044.9,
      passedAt: isoAt(nowMs, -12 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330103',
      linkId: link8492Id,
      fromUserId: '11111111-1111-4111-8111-111111111103',
      toUserId: '11111111-1111-4111-8111-111111111104',
      passType: 'contact',
      city: 'Tokyo',
      country: 'Japan',
      countryCode: 'JP',
      lat: 35.6762,
      lng: 139.6503,
      distanceKm: 10762.8,
      passedAt: isoAt(nowMs, -4 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330104',
      linkId: link8492Id,
      fromUserId: '11111111-1111-4111-8111-111111111104',
      toUserId: DEMO_CURRENT_USER_ID,
      passType: 'contact',
      city: 'San Francisco',
      country: 'United States',
      countryCode: 'US',
      lat: 37.7749,
      lng: -122.4194,
      distanceKm: 8274.6,
      passedAt: isoAt(nowMs, -15 * MINUTE_MS),
    },

    // #LNK-3041: Madrid -> San Francisco (Urgent!)
    {
      id: '33333333-3333-4333-8333-333333330201',
      linkId: link3041Id,
      fromUserId: null,
      toUserId: '11111111-1111-4111-8111-111111111103',
      passType: 'spawn',
      city: 'Madrid',
      country: 'Spain',
      countryCode: 'ES',
      lat: 40.4168,
      lng: -3.7038,
      distanceKm: 0,
      passedAt: isoAt(nowMs, -52 * MINUTE_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330202',
      linkId: link3041Id,
      fromUserId: '11111111-1111-4111-8111-111111111103',
      toUserId: DEMO_CURRENT_USER_ID,
      passType: 'contact',
      city: 'San Francisco',
      country: 'United States',
      countryCode: 'US',
      lat: 37.7749,
      lng: -122.4194,
      distanceKm: 9318,
      passedAt: isoAt(nowMs, -52 * MINUTE_MS),
    },

    // #LNK-7210: Osaka -> Cairo -> Berlin -> Athens -> Lagos -> Rio de Janeiro (non-friend, non-US global leaders)
    {
      id: '33333333-3333-4333-8333-333333330301',
      linkId: link7210Id,
      fromUserId: null,
      toUserId: '11111111-1111-4111-8111-111111111108',
      passType: 'spawn',
      city: 'Osaka',
      country: 'Japan',
      countryCode: 'JP',
      lat: 34.6937,
      lng: 135.5023,
      distanceKm: 0,
      passedAt: isoAt(nowMs, -32 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330302',
      linkId: link7210Id,
      fromUserId: '11111111-1111-4111-8111-111111111108',
      toUserId: '11111111-1111-4111-8111-111111111107',
      passType: 'random',
      city: 'Cairo',
      country: 'Egypt',
      countryCode: 'EG',
      lat: 30.0444,
      lng: 31.2357,
      distanceKm: 9308,
      passedAt: isoAt(nowMs, -26 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330303',
      linkId: link7210Id,
      fromUserId: '11111111-1111-4111-8111-111111111107',
      toUserId: '11111111-1111-4111-8111-111111111106',
      passType: 'random',
      city: 'Berlin',
      country: 'Germany',
      countryCode: 'DE',
      lat: 52.52,
      lng: 13.405,
      distanceKm: 2891.8,
      passedAt: isoAt(nowMs, -20 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330304',
      linkId: link7210Id,
      fromUserId: '11111111-1111-4111-8111-111111111106',
      toUserId: '11111111-1111-4111-8111-111111111113',
      passType: 'contact',
      city: 'Athens',
      country: 'Greece',
      countryCode: 'GR',
      lat: 37.9838,
      lng: 23.7275,
      distanceKm: 1802.9,
      passedAt: isoAt(nowMs, -14 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330305',
      linkId: link7210Id,
      fromUserId: '11111111-1111-4111-8111-111111111113',
      toUserId: '11111111-1111-4111-8111-111111111114',
      passType: 'random',
      city: 'Lagos',
      country: 'Nigeria',
      countryCode: 'NG',
      lat: 6.5244,
      lng: 3.3792,
      distanceKm: 4055.5,
      passedAt: isoAt(nowMs, -8 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330306',
      linkId: link7210Id,
      fromUserId: '11111111-1111-4111-8111-111111111114',
      toUserId: '11111111-1111-4111-8111-111111111109',
      passType: 'contact',
      city: 'Rio de Janeiro',
      country: 'Brazil',
      countryCode: 'BR',
      lat: -22.9068,
      lng: -43.1729,
      distanceKm: 6025.4,
      passedAt: isoAt(nowMs, -105 * MINUTE_MS),
    },

    // #LNK-6845: Rio de Janeiro -> Lagos -> Berlin -> Osaka (non-friend, non-US global players)
    {
      id: '33333333-3333-4333-8333-333333330401',
      linkId: link6845Id,
      fromUserId: null,
      toUserId: '11111111-1111-4111-8111-111111111109',
      passType: 'spawn',
      city: 'Rio de Janeiro',
      country: 'Brazil',
      countryCode: 'BR',
      lat: -22.9068,
      lng: -43.1729,
      distanceKm: 0,
      passedAt: isoAt(nowMs, -9 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330402',
      linkId: link6845Id,
      fromUserId: '11111111-1111-4111-8111-111111111109',
      toUserId: '11111111-1111-4111-8111-111111111114',
      passType: 'random',
      city: 'Lagos',
      country: 'Nigeria',
      countryCode: 'NG',
      lat: 6.5244,
      lng: 3.3792,
      distanceKm: 6025.4,
      passedAt: isoAt(nowMs, -6 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330403',
      linkId: link6845Id,
      fromUserId: '11111111-1111-4111-8111-111111111114',
      toUserId: '11111111-1111-4111-8111-111111111106',
      passType: 'random',
      city: 'Berlin',
      country: 'Germany',
      countryCode: 'DE',
      lat: 52.52,
      lng: 13.405,
      distanceKm: 5195.7,
      passedAt: isoAt(nowMs, -3 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330404',
      linkId: link6845Id,
      fromUserId: '11111111-1111-4111-8111-111111111106',
      toUserId: '11111111-1111-4111-8111-111111111108',
      passType: 'contact',
      city: 'Osaka',
      country: 'Japan',
      countryCode: 'JP',
      lat: 34.6937,
      lng: 135.5023,
      distanceKm: 8816.6,
      passedAt: isoAt(nowMs, -90 * MINUTE_MS),
    },

    // #LNK-5931: London (@liam_uk) -> Berlin (@nina_de) -> Athens (@elena_gr) (Top Friends chain, zero US hops)
    {
      id: '33333333-3333-4333-8333-333333330501',
      linkId: link5931Id,
      fromUserId: null,
      toUserId: '11111111-1111-4111-8111-111111111110',
      passType: 'spawn',
      city: 'London',
      country: 'United Kingdom',
      countryCode: 'GB',
      lat: 51.5074,
      lng: -0.1278,
      distanceKm: 0,
      passedAt: isoAt(nowMs, -26 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330502',
      linkId: link5931Id,
      fromUserId: '11111111-1111-4111-8111-111111111110',
      toUserId: '11111111-1111-4111-8111-111111111106',
      passType: 'contact',
      city: 'Berlin',
      country: 'Germany',
      countryCode: 'DE',
      lat: 52.52,
      lng: 13.405,
      distanceKm: 931.6,
      passedAt: isoAt(nowMs, -12 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330503',
      linkId: link5931Id,
      fromUserId: '11111111-1111-4111-8111-111111111106',
      toUserId: '11111111-1111-4111-8111-111111111113',
      passType: 'random',
      city: 'Athens',
      country: 'Greece',
      countryCode: 'GR',
      lat: 37.9838,
      lng: 23.7275,
      distanceKm: 1802.9,
      passedAt: isoAt(nowMs, -280 * MINUTE_MS),
    },

    // #LNK-4402: Lagos -> Athens -> Cairo (non-friend, non-US global players)
    {
      id: '33333333-3333-4333-8333-333333330901',
      linkId: link4402Id,
      fromUserId: null,
      toUserId: '11111111-1111-4111-8111-111111111114',
      passType: 'spawn',
      city: 'Lagos',
      country: 'Nigeria',
      countryCode: 'NG',
      lat: 6.5244,
      lng: 3.3792,
      distanceKm: 0,
      passedAt: isoAt(nowMs, -21 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330902',
      linkId: link4402Id,
      fromUserId: '11111111-1111-4111-8111-111111111114',
      toUserId: '11111111-1111-4111-8111-111111111113',
      passType: 'random',
      city: 'Athens',
      country: 'Greece',
      countryCode: 'GR',
      lat: 37.9838,
      lng: 23.7275,
      distanceKm: 4055.5,
      passedAt: isoAt(nowMs, -11 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330903',
      linkId: link4402Id,
      fromUserId: '11111111-1111-4111-8111-111111111113',
      toUserId: '11111111-1111-4111-8111-111111111107',
      passType: 'contact',
      city: 'Cairo',
      country: 'Egypt',
      countryCode: 'EG',
      lat: 30.0444,
      lng: 31.2357,
      distanceKm: 1120.8,
      passedAt: isoAt(nowMs, -200 * MINUTE_MS),
    },

    // #LNK-3189: Athens -> Cairo -> Berlin (non-friend, non-US global players)
    {
      id: '33333333-3333-4333-8333-333333331001',
      linkId: link3189Id,
      fromUserId: null,
      toUserId: '11111111-1111-4111-8111-111111111113',
      passType: 'spawn',
      city: 'Athens',
      country: 'Greece',
      countryCode: 'GR',
      lat: 37.9838,
      lng: 23.7275,
      distanceKm: 0,
      passedAt: isoAt(nowMs, -14 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333331002',
      linkId: link3189Id,
      fromUserId: '11111111-1111-4111-8111-111111111113',
      toUserId: '11111111-1111-4111-8111-111111111107',
      passType: 'contact',
      city: 'Cairo',
      country: 'Egypt',
      countryCode: 'EG',
      lat: 30.0444,
      lng: 31.2357,
      distanceKm: 1120.8,
      passedAt: isoAt(nowMs, -8 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333331003',
      linkId: link3189Id,
      fromUserId: '11111111-1111-4111-8111-111111111107',
      toUserId: '11111111-1111-4111-8111-111111111106',
      passType: 'contact',
      city: 'Berlin',
      country: 'Germany',
      countryCode: 'DE',
      lat: 52.52,
      lng: 13.405,
      distanceKm: 2891.8,
      passedAt: isoAt(nowMs, -130 * MINUTE_MS),
    },

    // #LNK-9104: San Francisco -> New York -> Chicago -> Austin (US 4-city domestic chain)
    {
      id: '33333333-3333-4333-8333-333333330601',
      linkId: link9104Id,
      fromUserId: null,
      toUserId: DEMO_CURRENT_USER_ID,
      passType: 'spawn',
      city: 'San Francisco',
      country: 'United States',
      countryCode: 'US',
      lat: 37.7749,
      lng: -122.4194,
      distanceKm: 0,
      passedAt: isoAt(nowMs, -4 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330602',
      linkId: link9104Id,
      fromUserId: DEMO_CURRENT_USER_ID,
      toUserId: '11111111-1111-4111-8111-111111111111',
      passType: 'contact',
      city: 'New York',
      country: 'United States',
      countryCode: 'US',
      lat: 40.7128,
      lng: -74.006,
      distanceKm: 4129.1,
      passedAt: isoAt(nowMs, -3 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330603',
      linkId: link9104Id,
      fromUserId: '11111111-1111-4111-8111-111111111111',
      toUserId: '11111111-1111-4111-8111-111111111115',
      passType: 'contact',
      city: 'Chicago',
      country: 'United States',
      countryCode: 'US',
      lat: 41.8781,
      lng: -87.6298,
      distanceKm: 1144.6,
      passedAt: isoAt(nowMs, -2 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330604',
      linkId: link9104Id,
      fromUserId: '11111111-1111-4111-8111-111111111115',
      toUserId: '11111111-1111-4111-8111-111111111112',
      passType: 'contact',
      city: 'Austin',
      country: 'United States',
      countryCode: 'US',
      lat: 30.2672,
      lng: -97.7431,
      distanceKm: 1538.7,
      passedAt: isoAt(nowMs, -50 * MINUTE_MS),
    },

    // #LNK-9215: New York -> Austin (US 2-city domestic chain)
    {
      id: '33333333-3333-4333-8333-333333331101',
      linkId: link9215Id,
      fromUserId: null,
      toUserId: '11111111-1111-4111-8111-111111111111',
      passType: 'spawn',
      city: 'New York',
      country: 'United States',
      countryCode: 'US',
      lat: 40.7128,
      lng: -74.006,
      distanceKm: 0,
      passedAt: isoAt(nowMs, -80 * MINUTE_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333331102',
      linkId: link9215Id,
      fromUserId: '11111111-1111-4111-8111-111111111111',
      toUserId: '11111111-1111-4111-8111-111111111112',
      passType: 'contact',
      city: 'Austin',
      country: 'United States',
      countryCode: 'US',
      lat: 30.2672,
      lng: -97.7431,
      distanceKm: 2431.6,
      passedAt: isoAt(nowMs, -40 * MINUTE_MS),
    },

    // #LNK-7721: Buenos Aires (open claim link)
    {
      id: '33333333-3333-4333-8333-333333330701',
      linkId: link7721Id,
      fromUserId: null,
      toUserId: '11111111-1111-4111-8111-111111111102',
      passType: 'spawn',
      city: 'Buenos Aires',
      country: 'Argentina',
      countryCode: 'AR',
      lat: -34.6037,
      lng: -58.3816,
      distanceKm: 0,
      passedAt: isoAt(nowMs, -30 * MINUTE_MS),
    },

    // #LNK-2048: San Francisco -> Berlin -> Cairo (dead)
    {
      id: '33333333-3333-4333-8333-333333330801',
      linkId: link2048Id,
      fromUserId: null,
      toUserId: DEMO_CURRENT_USER_ID,
      passType: 'spawn',
      city: 'San Francisco',
      country: 'United States',
      countryCode: 'US',
      lat: 37.7749,
      lng: -122.4194,
      distanceKm: 0,
      passedAt: isoAt(nowMs, -6 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330802',
      linkId: link2048Id,
      fromUserId: DEMO_CURRENT_USER_ID,
      toUserId: '11111111-1111-4111-8111-111111111106',
      passType: 'random',
      city: 'Berlin',
      country: 'Germany',
      countryCode: 'DE',
      lat: 52.52,
      lng: 13.405,
      distanceKm: 9720.1,
      passedAt: isoAt(nowMs, -4 * HOUR_MS),
    },
    {
      id: '33333333-3333-4333-8333-333333330803',
      linkId: link2048Id,
      fromUserId: '11111111-1111-4111-8111-111111111106',
      toUserId: '11111111-1111-4111-8111-111111111107',
      passType: 'random',
      city: 'Cairo',
      country: 'Egypt',
      countryCode: 'EG',
      lat: 30.0444,
      lng: 31.2357,
      distanceKm: 2891.8,
      passedAt: isoAt(nowMs, -3 * HOUR_MS),
    },
  ];

  const friendships: DemoWorldState['friendships'] = [
    // Accepted friends for Alex
    {
      id: '44444444-4444-4444-8444-444444444401',
      requesterId: DEMO_CURRENT_USER_ID,
      addresseeId: '11111111-1111-4111-8111-111111111102', // @sofia_ar
      status: 'accepted',
      streakCount: 6,
      lastPassAt: isoAt(nowMs, -1 * DAY_MS),
      lastNudgeAt: null,
      createdAt: isoAt(nowMs, -14 * DAY_MS),
    },
    {
      id: '44444444-4444-4444-8444-444444444402',
      requesterId: DEMO_CURRENT_USER_ID,
      addresseeId: '11111111-1111-4111-8111-111111111103', // @mateo_es
      status: 'accepted',
      streakCount: 4,
      lastPassAt: isoAt(nowMs, -30 * MINUTE_MS),
      lastNudgeAt: null,
      createdAt: isoAt(nowMs, -12 * DAY_MS),
    },
    {
      id: '44444444-4444-4444-8444-444444444403',
      requesterId: '11111111-1111-4111-8111-111111111104', // @hana_jp
      addresseeId: DEMO_CURRENT_USER_ID,
      status: 'accepted',
      streakCount: 11,
      lastPassAt: isoAt(nowMs, -1 * HOUR_MS),
      lastNudgeAt: isoAt(nowMs, -6 * HOUR_MS),
      createdAt: isoAt(nowMs, -18 * DAY_MS),
    },
    {
      id: '44444444-4444-4444-8444-444444444404',
      requesterId: DEMO_CURRENT_USER_ID,
      addresseeId: '11111111-1111-4111-8111-111111111105', // @lucas_br
      status: 'accepted',
      streakCount: 2,
      lastPassAt: isoAt(nowMs, -2 * DAY_MS),
      lastNudgeAt: null,
      createdAt: isoAt(nowMs, -9 * DAY_MS),
    },
    {
      id: '44444444-4444-4444-8444-444444444405',
      requesterId: '11111111-1111-4111-8111-111111111110', // @liam_uk
      addresseeId: DEMO_CURRENT_USER_ID,
      status: 'accepted',
      streakCount: 3,
      lastPassAt: isoAt(nowMs, -21 * HOUR_MS),
      lastNudgeAt: null,
      createdAt: isoAt(nowMs, -10 * DAY_MS),
    },
    {
      id: '44444444-4444-4444-8444-444444444406',
      requesterId: DEMO_CURRENT_USER_ID,
      addresseeId: '11111111-1111-4111-8111-111111111111', // @maya_ny
      status: 'accepted',
      streakCount: 5,
      lastPassAt: isoAt(nowMs, -2 * HOUR_MS),
      lastNudgeAt: null,
      createdAt: isoAt(nowMs, -8 * DAY_MS),
    },
    // 2 incoming pending requests matching Stitch (@nina_de & @omar_eg)
    {
      id: '44444444-4444-4444-8444-444444444407',
      requesterId: '11111111-1111-4111-8111-111111111106', // @nina_de
      addresseeId: DEMO_CURRENT_USER_ID,
      status: 'pending',
      streakCount: 0,
      lastPassAt: null,
      lastNudgeAt: null,
      createdAt: isoAt(nowMs, -1 * HOUR_MS),
    },
    {
      id: '44444444-4444-4444-8444-444444444408',
      requesterId: '11111111-1111-4111-8111-111111111107', // @omar_eg
      addresseeId: DEMO_CURRENT_USER_ID,
      status: 'pending',
      streakCount: 0,
      lastPassAt: null,
      lastNudgeAt: null,
      createdAt: isoAt(nowMs, -2 * HOUR_MS),
    },
  ];

  const notifications: GameNotification[] = [
    {
      id: '66666666-6666-4666-8666-666666666601',
      userId: DEMO_CURRENT_USER_ID,
      type: 'link_received',
      title: 'Incoming link #LNK-3041!',
      body: '@mateo_es passed you a wood link from Madrid. Hurry!',
      linkCode: 'LNK-3041',
      read: false,
      createdAt: isoAt(nowMs, -52 * MINUTE_MS),
    },
    {
      id: '66666666-6666-4666-8666-666666666602',
      userId: DEMO_CURRENT_USER_ID,
      type: 'friend_request',
      title: 'New friend request from @nina_de',
      body: 'Nina Weber (Berlin) wants to link up!',
      linkCode: null,
      read: false,
      createdAt: isoAt(nowMs, -1 * HOUR_MS),
    },
    {
      id: '66666666-6666-4666-8666-666666666603',
      userId: DEMO_CURRENT_USER_ID,
      type: 'cheer',
      title: 'Someone cheered #LNK-8492!',
      body: '@sofia_ar cheered your active chain (14 total cheers).',
      linkCode: 'LNK-8492',
      read: true,
      createdAt: isoAt(nowMs, -45 * MINUTE_MS),
    },
  ];

  const inviteClaims: DemoInviteClaimRecord[] = [
    {
      id: '55555555-5555-4555-8555-555555555501',
      shortCode: 'LNK-7721',
      linkId: link7721Id,
      fromUserId: '11111111-1111-4111-8111-111111111102', // @sofia_ar
      claimedByUserId: null,
      createdAt: isoAt(nowMs, -30 * MINUTE_MS),
      claimedAt: null,
    },
  ];

  const todayKey = new Date(nowMs).toISOString().slice(0, 10);

  return {
    currentUserId: DEMO_CURRENT_USER_ID,
    authMode: 'guest',
    users,
    links,
    passes,
    friendships,
    notifications,
    inviteClaims,
    cheers: [
      {
        linkId: link7210Id,
        userId: DEMO_CURRENT_USER_ID,
        dateKey: todayKey,
      },
    ],
    lastSpawnAtByUser: {
      // Seed Alex's last spawn 26 minutes ago so countdown starts around ~34:00 (matching Stitch/UI doc)
      [DEMO_CURRENT_USER_ID]: isoAt(nowMs, -26 * MINUTE_MS),
    },
  };
}

export function normalizeShortCode(raw: string): string {
  return raw.trim().replace(/^#/, '').toUpperCase();
}

export function enrichPass(pass: LinkPass, usersById: Map<string, UserProfile>): LinkPass {
  const fromUser = pass.fromUserId ? usersById.get(pass.fromUserId) : undefined;
  const toUser = usersById.get(pass.toUserId);

  return {
    ...pass,
    fromUsername: pass.fromUsername ?? fromUser?.username ?? null,
    fromDisplayName: pass.fromDisplayName ?? fromUser?.displayName ?? null,
    fromAvatarUrl: pass.fromAvatarUrl ?? fromUser?.avatarUrl ?? null,
    toUsername: pass.toUsername ?? toUser?.username,
    toDisplayName: pass.toDisplayName ?? toUser?.displayName,
    toAvatarUrl: pass.toAvatarUrl ?? toUser?.avatarUrl,
  };
}

export function enrichLink(
  link: GameLink,
  passes: LinkPass[],
  usersById: Map<string, UserProfile>,
): GameLink {
  const creator = usersById.get(link.creatorId);
  const holder = usersById.get(link.currentHolderId);
  const prev = link.previousHolderId ? usersById.get(link.previousHolderId) : undefined;
  const linkPasses = passes
    .filter((p) => p.linkId === link.id)
    .sort((a, b) => Date.parse(a.passedAt) - Date.parse(b.passedAt))
    .map((p) => enrichPass(p, usersById));

  return {
    ...link,
    creatorUsername: link.creatorUsername ?? creator?.username,
    creatorCity: link.creatorCity ?? creator?.city,
    creatorCountry: link.creatorCountry ?? creator?.country,
    creatorCountryCode: link.creatorCountryCode ?? creator?.countryCode,
    currentHolderUsername: link.currentHolderUsername ?? holder?.username,
    currentHolderDisplayName: link.currentHolderDisplayName ?? holder?.displayName,
    currentHolderAvatarUrl: link.currentHolderAvatarUrl ?? holder?.avatarUrl,
    currentHolderCity: link.currentHolderCity ?? holder?.city,
    currentHolderCountry: link.currentHolderCountry ?? holder?.country,
    currentHolderCountryCode: link.currentHolderCountryCode ?? holder?.countryCode,
    previousHolderUsername: link.previousHolderUsername ?? prev?.username ?? null,
    skinId: link.skinId ?? holder?.equippedLinkSkin ?? creator?.equippedLinkSkin ?? DEFAULT_LINK_SKIN_ID,
    threadColorId:
      link.threadColorId ??
      creator?.equippedThreadColor ??
      holder?.equippedThreadColor ??
      DEFAULT_THREAD_COLOR_ID,
    passes: linkPasses,
  };
}

/**
 * Returns a canonical ChainDetail by short code (e.g. "LNK-8492" or "#LNK-8492") or ID.
 * Used by server-side OG metadata & public /chain/[code] + /claim/[code] SSR views.
 */
export function getCanonicalChainByCode(
  codeOrId: string,
  nowMs = Date.now(),
): ChainDetail | null {
  const clean = normalizeShortCode(codeOrId);
  if (!clean) return null;

  const seed = buildSeedState(nowMs);
  const usersById = new Map(seed.users.map((u) => [u.id, u]));
  const found = seed.links.find(
    (link) => link.id.toUpperCase() === clean || normalizeShortCode(link.shortCode) === clean,
  );

  if (!found) {
    return null;
  }

  const enrichedLink = enrichLink(found, seed.passes, usersById);
  const creator = usersById.get(found.creatorId) ?? null;
  const currentHolder = usersById.get(found.currentHolderId) ?? null;
  const previousHolder = found.previousHolderId
    ? usersById.get(found.previousHolderId) ?? null
    : null;

  return {
    link: enrichedLink,
    passes: enrichedLink.passes ?? [],
    creator,
    currentHolder,
    previousHolder,
    hasCheeredToday: false,
  };
}
