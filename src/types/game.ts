export type MaterialType = 'wood' | 'iron' | 'platinum' | 'gold' | 'diamond';

export type LinkStatus = 'active' | 'dead';

export type PassType =
  | 'spawn'
  | 'contact'
  | 'random'
  | 'repeat'
  | 'boomerang_return'
  | 'invite_claim';

export type Language = 'es' | 'en';

export type AuthMode = 'guest' | 'oauth' | 'magic_link';

export type ShareMode = 'invite' | 'chain' | 'pass_result';

export type ShareChannel = 'native' | 'whatsapp' | 'x' | 'copy';

export type FriendStatus = 'pending' | 'accepted' | 'rejected';

export type LeaderboardScope = 'world' | 'country' | 'friends';

export type LeaderboardCategory = 'longest' | 'globetrotters' | 'top_players';

export type CosmeticType = 'link_skin' | 'thread_color';

export type NotificationType =
  | 'link_received'
  | 'link_expired'
  | 'boomerang_returned'
  | 'friend_request'
  | 'friend_accepted'
  | 'nudge'
  | 'cheer'
  | 'spawn'
  | 'system';

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  points: number;
  coins: number;
  city: string;
  country: string;
  countryCode: string;
  lat: number;
  lng: number;
  equippedLinkSkin: string;
  equippedThreadColor: string;
  unlockedCosmetics: string[];
  linksPassedCount: number;
  linksCreatedCount: number;
  maxDistanceKm: number;
  streakDays?: number;
  survivalRate?: number;
  isGuest?: boolean;
  lastActiveAt: string;
  createdAt: string;
}

export interface LinkPass {
  id: string;
  linkId: string;
  fromUserId: string | null;
  fromUsername?: string | null;
  fromDisplayName?: string | null;
  fromAvatarUrl?: string | null;
  toUserId: string;
  toUsername?: string;
  toDisplayName?: string;
  toAvatarUrl?: string;
  passType: PassType;
  city: string;
  country: string;
  countryCode: string;
  lat: number;
  lng: number;
  distanceKm: number;
  passedAt: string;
}

export interface GameLink {
  id: string;
  shortCode: string;
  creatorId: string;
  creatorUsername?: string;
  creatorCity?: string;
  creatorCountry?: string;
  creatorCountryCode?: string;
  currentHolderId: string;
  currentHolderUsername?: string;
  currentHolderDisplayName?: string;
  currentHolderAvatarUrl?: string;
  currentHolderCity?: string;
  currentHolderCountry?: string;
  currentHolderCountryCode?: string;
  previousHolderId: string | null;
  previousHolderUsername?: string | null;
  material: MaterialType;
  durationHours: number;
  bonusHours: number;
  status: LinkStatus;
  hasBoomerang: boolean;
  expiresAt: string;
  uniqueHoldersCount: number;
  uniqueCountriesCount: number;
  uniqueCitiesCount: number;
  totalDistanceKm: number;
  cheersCount: number;
  skinId?: string;
  threadColorId?: string;
  createdAt: string;
  passes?: LinkPass[];
}

export interface Friendship {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: FriendStatus;
  streakCount: number;
  lastPassAt: string | null;
  lastNudgeAt: string | null;
  createdAt: string;
  friend: UserProfile;
  isIncoming?: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  entryType: 'chain' | 'player';
  linkId?: string;
  shortCode?: string;
  material?: MaterialType;
  status?: LinkStatus;
  uniqueHoldersCount?: number;
  uniqueCountriesCount?: number;
  uniqueCitiesCount?: number;
  totalDistanceKm?: number;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  city: string;
  country: string;
  countryCode: string;
  points?: number;
  linksCreatedCount?: number;
  linksPassedCount?: number;
  metricValue: number;
  metricLabel: string;
}

export interface CosmeticItem {
  id: string;
  type: CosmeticType;
  name: string;
  label: Record<Language, string>;
  description: Record<Language, string>;
  costCoins: number;
  assetUrl?: string;
  colorValue?: string;
  gradientStops?: string[];
  unlockedByDefault: boolean;
}

export interface GameNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  linkCode: string | null;
  read: boolean;
  createdAt: string;
}

export interface ChainDetail {
  link: GameLink;
  passes: LinkPass[];
  creator: UserProfile | null;
  currentHolder: UserProfile | null;
  previousHolder: UserProfile | null;
  hasCheeredToday: boolean;
}

export interface PassResult {
  success: boolean;
  link: GameLink;
  pass: LinkPass;
  passType: PassType;
  pointsAwarded: number;
  coinsAwarded: number;
  distanceKm: number;
  isNewHolderInChain: boolean;
  isNewCountryInChain: boolean;
  targetUser: UserProfile;
  inviteClaimUrl?: string;
  message?: string;
}

export interface InviteClaimResult {
  shortCode: string;
  claimUrl: string;
  linkId: string;
}

export interface ExpirationSummary {
  expiredCount: number;
  boomerangedCount: number;
}

export type UpdateProfileInput = Partial<
  Pick<
    UserProfile,
    | 'username'
    | 'displayName'
    | 'avatarUrl'
    | 'city'
    | 'country'
    | 'countryCode'
    | 'lat'
    | 'lng'
  >
>;

export type GuestSignInInput = Partial<
  Pick<
    UserProfile,
    'username' | 'displayName' | 'avatarUrl' | 'city' | 'country' | 'countryCode' | 'lat' | 'lng'
  >
>;

export interface GameRepository {
  readonly mode: 'demo' | 'supabase';

  // Auth & Session
  getAuthMode(): AuthMode;
  getCurrentUser(): Promise<UserProfile | null>;
  signInAsGuest(profile?: GuestSignInInput): Promise<UserProfile>;
  signInWithOAuth(provider: 'google'): Promise<void>;
  signInWithMagicLink(email: string): Promise<{ sent: boolean; message?: string }>;
  signOut(): Promise<void>;

  // Profile & User Search
  updateProfile(input: UpdateProfileInput): Promise<UserProfile>;
  searchUsers(query: string): Promise<UserProfile[]>;

  // Links & Chains
  getHeldLinks(): Promise<GameLink[]>;
  getActiveChains(): Promise<GameLink[]>;
  getChainDetail(shortCodeOrId: string): Promise<ChainDetail | null>;
  createInitialLink(): Promise<GameLink>;
  passLinkToFriend(linkId: string, targetUserId: string): Promise<PassResult>;
  passLinkToRandom(linkId: string): Promise<PassResult>;
  createInviteClaim(linkId: string): Promise<InviteClaimResult>;
  claimSharedLink(shortCode: string): Promise<ChainDetail>;

  // Add-ons & Social Engagement
  applyLifeExtension(linkId: string): Promise<GameLink>;
  applyBoomerangShield(linkId: string): Promise<GameLink>;
  cheerChain(linkId: string): Promise<{ cheersCount: number; pointsAwarded: number }>;

  // Friends & Nudges
  getFriends(): Promise<Friendship[]>;
  sendFriendRequest(usernameOrUserId: string): Promise<Friendship>;
  respondFriendRequest(friendshipId: string, accept: boolean): Promise<Friendship | null>;
  nudgeFriend(friendshipId: string): Promise<{ nudgedAt: string }>;

  // Cosmetics
  buyCosmetic(cosmeticId: string): Promise<UserProfile>;
  equipCosmetic(cosmeticId: string): Promise<UserProfile>;

  // Leaderboards & Notifications
  getLeaderboard(
    scope: LeaderboardScope,
    category: LeaderboardCategory,
  ): Promise<LeaderboardEntry[]>;
  getNotifications(): Promise<GameNotification[]>;
  markNotificationRead(notificationId: string): Promise<void>;
  markAllNotificationsRead(): Promise<void>;

  // Lifecycle & Demo Utilities
  processExpirations(): Promise<ExpirationSummary>;
  triggerHourlySpawn(): Promise<GameLink | null>;
  resetDemo(): Promise<void>;
}
