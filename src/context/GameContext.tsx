'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getCosmeticById, getGameConfig } from '@/config/gameConfig';
import { useI18n } from '@/i18n';
import {
  playBoomerang,
  playCheer,
  playCoin,
  playError,
  playPass,
  playSpawn,
  playSuccess,
  playTap,
  setSoundEnabled as syncAudioEnabled,
} from '@/lib/audio';
import {
  demoRepository,
  getGameRepository,
  setForceDemoMode,
} from '@/lib/data';
import { detectApproxLocation } from '@/lib/geo';
import {
  hapticImpact,
  hapticNotification,
  initNativeStatusBar,
  setHapticsEnabled as syncHapticsEnabled,
} from '@/lib/native';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type {
  AuthMode,
  ChainDetail,
  Friendship,
  GameLink,
  GameNotification,
  GameRepository,
  GuestSignInInput,
  InviteClaimResult,
  LeaderboardCategory,
  LeaderboardEntry,
  LeaderboardScope,
  PassResult,
  UpdateProfileInput,
  UserProfile,
} from '@/types/game';

const SOUND_PREF_KEY = 'linkit_sound_enabled';
const HAPTICS_PREF_KEY = 'linkit_haptics_enabled';
const ALERTS_PREF_KEY = 'linkit_chain_alerts_enabled';
export const TUTORIAL_SEEN_KEY = 'linkit_tutorial_seen_v1';

export interface GameToast {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

export interface GameContextValue {
  user: UserProfile | null;
  heldLinks: GameLink[];
  activeChains: GameLink[];
  friends: Friendship[];
  notifications: GameNotification[];
  unreadCount: number;
  loading: boolean;
  mode: 'demo' | 'supabase';
  authMode: AuthMode;
  nowMs: number;
  nextSpawnSeconds: number;
  isTrayOpen: boolean;
  activeTrayLinkId: string | null;
  openTray: (linkId?: string) => void;
  closeTray: () => void;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  isTutorialOpen: boolean;
  openTutorial: (silent?: boolean) => void;
  closeTutorial: () => void;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  chainAlertsEnabled: boolean;
  toggleSound: () => void;
  toggleHaptics: () => void;
  toggleChainAlerts: () => void;
  toasts: GameToast[];
  showToast: (toast: Omit<GameToast, 'id'>) => void;
  dismissToast: (id: string) => void;
  passToFriend: (linkId: string, targetUserId: string) => Promise<PassResult>;
  passToRandom: (linkId: string) => Promise<PassResult>;
  createInviteClaim: (linkId: string) => Promise<InviteClaimResult>;
  claimLink: (shortCode: string) => Promise<ChainDetail>;
  extendLife: (linkId: string) => Promise<GameLink>;
  activateBoomerang: (linkId: string) => Promise<GameLink>;
  cheerChain: (linkId: string) => Promise<{ cheersCount: number; pointsAwarded: number }>;
  sendFriendRequest: (usernameOrUserId: string) => Promise<Friendship>;
  respondFriendRequest: (friendshipId: string, accept: boolean) => Promise<Friendship | null>;
  nudgeFriend: (friendshipId: string) => Promise<{ nudgedAt: string }>;
  buyCosmetic: (cosmeticId: string) => Promise<UserProfile>;
  equipCosmetic: (cosmeticId: string) => Promise<UserProfile>;
  updateProfile: (input: UpdateProfileInput) => Promise<UserProfile>;
  searchUsers: (query: string) => Promise<UserProfile[]>;
  getChainDetail: (shortCodeOrId: string) => Promise<ChainDetail | null>;
  getLeaderboard: (
    scope: LeaderboardScope,
    category: LeaderboardCategory,
  ) => Promise<LeaderboardEntry[]>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  triggerSpawn: () => Promise<GameLink | null>;
  signInAsGuest: (profile?: GuestSignInInput) => Promise<UserProfile>;
  signInWithGoogle: () => Promise<void>;
  signInWithMagicLink: (email: string) => Promise<{ sent: boolean; message?: string }>;
  signOut: () => Promise<void>;
  resetDemo: () => Promise<void>;
  refreshAll: () => Promise<void>;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const { language, t } = useI18n();
  const cfg = getGameConfig();

  const [repo, setRepo] = useState<GameRepository>(() => demoRepository);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [heldLinks, setHeldLinks] = useState<GameLink[]>([]);
  const [activeChains, setActiveChains] = useState<GameLink[]>([]);
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [notifications, setNotifications] = useState<GameNotification[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [authMode, setAuthMode] = useState<AuthMode>('guest');

  // Must remain deterministic (0) during SSR & first render so hydration never mismatches
  const [nowMs, setNowMs] = useState<number>(0);
  const [lastSpawnAtIso, setLastSpawnAtIso] = useState<string | null>(null);

  const [isTrayOpen, setIsTrayOpen] = useState<boolean>(false);
  const [activeTrayLinkId, setActiveTrayLinkId] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(false);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(true);
  const [chainAlertsEnabled, setChainAlertsEnabled] = useState<boolean>(true);

  const [toasts, setToasts] = useState<GameToast[]>([]);
  const geoAttemptedRef = useRef<boolean>(false);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<GameToast, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          dismissToast(id);
        }, 4200);
      }
    },
    [dismissToast],
  );

  const loadSnapshot = useCallback(async (activeRepo: GameRepository) => {
    const currentUser = await activeRepo.getCurrentUser();
    setUser(currentUser);
    setAuthMode(activeRepo.getAuthMode());

    const chains = await activeRepo.getActiveChains();
    setActiveChains(chains);

    if (currentUser) {
      const [held, friendList, notifList] = await Promise.all([
        activeRepo.getHeldLinks(),
        activeRepo.getFriends(),
        activeRepo.getNotifications(),
      ]);
      setHeldLinks(held);
      setFriends(friendList);
      setNotifications(notifList);

      if (activeRepo.mode === 'demo' && 'getLastSpawnAt' in activeRepo) {
        const getter = activeRepo as typeof activeRepo & {
          getLastSpawnAt: (userId?: string) => string | null;
        };
        setLastSpawnAtIso(getter.getLastSpawnAt(currentUser.id));
      } else {
        // Estimate last spawn from most recent spawn pass across active/held chains
        const spawnPasses = [...held, ...chains]
          .flatMap((l) => l.passes ?? [])
          .filter((p) => p.passType === 'spawn' && p.toUserId === currentUser.id)
          .sort((a, b) => Date.parse(b.passedAt) - Date.parse(a.passedAt));
        setLastSpawnAtIso(spawnPasses[0]?.passedAt ?? null);
      }
    } else {
      setHeldLinks([]);
      setFriends([]);
      setNotifications([]);
      setLastSpawnAtIso(null);
    }

    return currentUser;
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      await loadSnapshot(repo);
    } catch {
      // Errors handled silently on background refresh
    }
  }, [loadSnapshot, repo]);

  // Initial client mount: resolve repository, hydrate preferences, start 1s clock & Capacitor status bar
  useEffect(() => {
    let cancelled = false;
    setNowMs(Date.now());

    try {
      const savedSound = window.localStorage.getItem(SOUND_PREF_KEY);
      if (savedSound !== null) {
        const val = savedSound === 'true';
        setSoundEnabled(val);
        syncAudioEnabled(val);
      }
      const savedHaptics = window.localStorage.getItem(HAPTICS_PREF_KEY);
      if (savedHaptics !== null) {
        const val = savedHaptics === 'true';
        setHapticsEnabled(val);
        syncHapticsEnabled(val);
      }
      const savedAlerts = window.localStorage.getItem(ALERTS_PREF_KEY);
      if (savedAlerts !== null) {
        setChainAlertsEnabled(savedAlerts === 'true');
      }
    } catch {
      // Ignore storage access errors
    }

    void initNativeStatusBar();

    const activeRepo = getGameRepository();
    setRepo(activeRepo);

    (async () => {
      try {
        await loadSnapshot(activeRepo);
      } catch {
        // Fallback cleanly to Demo repo if remote session fails during boot
        if (activeRepo.mode === 'supabase') {
          setRepo(demoRepository);
          try {
            await loadSnapshot(demoRepository);
          } catch {
            // Ignore
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    const clockTimer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => {
      cancelled = true;
      window.clearInterval(clockTimer);
    };
  }, [loadSnapshot]);

  // Background IP geolocation enrichment when profile city is 'Unknown'
  useEffect(() => {
    if (!user || geoAttemptedRef.current) return;
    if (user.city !== 'Unknown' && (user.lat !== 0 || user.lng !== 0)) {
      return;
    }

    geoAttemptedRef.current = true;
    void (async () => {
      const loc = await detectApproxLocation(2500);
      if (!loc) return;
      try {
        const updated = await repo.updateProfile({
          city: loc.city,
          country: loc.country,
          countryCode: loc.countryCode,
          lat: loc.lat,
          lng: loc.lng,
        });
        setUser(updated);
      } catch {
        // Never block UI if background location update fails
      }
    })();
  }, [repo, user]);

  // Periodic expiration & spawn checks every 30s (only run authenticated RPCs when signed in or in demo)
  useEffect(() => {
    if (loading) return;
    if (repo.mode === 'supabase' && !user) return;
    const lifecycleTimer = window.setInterval(() => {
      void (async () => {
        try {
          const exp = await repo.processExpirations();
          let spawned: GameLink | null = null;
          if (user && heldLinks.length < cfg.spawn.maxHeldFromSpawn) {
            spawned = await repo.triggerHourlySpawn();
          }
          if (exp.expiredCount > 0 || exp.boomerangedCount > 0 || spawned) {
            if (spawned) {
              playSpawn(soundEnabled);
              void hapticNotification('success', hapticsEnabled);
              showToast({
                type: 'info',
                title: t('toast.spawnedTitle'),
                message: t('toast.spawnedBody', {
                  material: t(`materials.${spawned.material}`),
                  code: spawned.shortCode,
                }),
              });
            }
            await loadSnapshot(repo);
          }
        } catch {
          // Ignore periodic background check errors
        }
      })();
    }, 30_000);

    return () => {
      window.clearInterval(lifecycleTimer);
    };
  }, [
    cfg.spawn.maxHeldFromSpawn,
    hapticsEnabled,
    heldLinks.length,
    loadSnapshot,
    loading,
    repo,
    showToast,
    soundEnabled,
    t,
    user,
  ]);

  // Supabase Realtime subscription when running in live mode
  useEffect(() => {
    if (repo.mode !== 'supabase' || !user) return;
    let sb;
    try {
      sb = createSupabaseBrowserClient();
    } catch {
      return;
    }

    let debounceId: number | null = null;
    const scheduleRefresh = () => {
      if (debounceId !== null) window.clearTimeout(debounceId);
      debounceId = window.setTimeout(() => {
        void loadSnapshot(repo);
      }, 300);
    };

    const channel = sb
      .channel(`linkit-live-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'links' }, scheduleRefresh)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'link_passes' },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friendships' },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'users',
          filter: `id=eq.${user.id}`,
        },
        scheduleRefresh,
      )
      .subscribe();

    return () => {
      if (debounceId !== null) window.clearTimeout(debounceId);
      void sb.removeChannel(channel);
    };
  }, [loadSnapshot, repo, user]);

  const nextSpawnSeconds = useMemo(() => {
    const intervalSeconds = cfg.spawn.intervalMinutes * 60;
    if (nowMs === 0) return intervalSeconds;
    if (!lastSpawnAtIso) return 0;
    const nextMs = Date.parse(lastSpawnAtIso) + cfg.spawn.intervalMinutes * 60_000;
    return Math.max(0, Math.ceil((nextMs - nowMs) / 1000));
  }, [cfg.spawn.intervalMinutes, lastSpawnAtIso, nowMs]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const openTray = useCallback(
    (linkId?: string) => {
      playTap(soundEnabled);
      void hapticImpact('light', hapticsEnabled);
      if (linkId) {
        setActiveTrayLinkId(linkId);
      } else if (heldLinks.length > 0) {
        setActiveTrayLinkId(heldLinks[0].id);
      } else {
        setActiveTrayLinkId(null);
      }
      setIsTrayOpen(true);
    },
    [hapticsEnabled, heldLinks, soundEnabled],
  );

  const closeTray = useCallback(() => {
    setIsTrayOpen(false);
  }, []);

  const openAuthModal = useCallback(() => {
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  const openTutorial = useCallback((silent = false) => {
    if (silent !== true) {
      playTap(soundEnabled);
      void hapticImpact('light', hapticsEnabled);
    }
    setIsTutorialOpen(true);
  }, [hapticsEnabled, soundEnabled]);

  const closeTutorial = useCallback(() => {
    setIsTutorialOpen(false);
    try {
      window.localStorage.setItem(TUTORIAL_SEEN_KEY, 'true');
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      syncAudioEnabled(next);
      try {
        window.localStorage.setItem(SOUND_PREF_KEY, String(next));
      } catch {
        // Ignore
      }
      if (next) playTap(true);
      return next;
    });
  }, []);

  const toggleHaptics = useCallback(() => {
    setHapticsEnabled((prev) => {
      const next = !prev;
      syncHapticsEnabled(next);
      try {
        window.localStorage.setItem(HAPTICS_PREF_KEY, String(next));
      } catch {
        // Ignore
      }
      if (next) void hapticImpact('light', true);
      return next;
    });
  }, []);

  const toggleChainAlerts = useCallback(() => {
    setChainAlertsEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(ALERTS_PREF_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const handleActionError = useCallback(
    (err: unknown): never => {
      playError(soundEnabled);
      void hapticNotification('error', hapticsEnabled);
      const message = err instanceof Error ? err.message : String(err);
      showToast({
        type: 'error',
        title: t('toast.errorTitle'),
        message,
      });
      throw err instanceof Error ? err : new Error(message);
    },
    [hapticsEnabled, showToast, soundEnabled, t],
  );

  const passToFriend = useCallback(
    async (linkId: string, targetUserId: string): Promise<PassResult> => {
      try {
        const result = await repo.passLinkToFriend(linkId, targetUserId);
        playPass(soundEnabled);
        playCoin(soundEnabled);
        void hapticNotification('success', hapticsEnabled);
        showToast({
          type: 'success',
          title: t('toast.passedTitle'),
          message: t('toast.passedBody', {
            code: result.link.shortCode,
            username: result.targetUser.username,
            pts: result.pointsAwarded,
            coins: result.coinsAwarded,
          }),
        });
        await loadSnapshot(repo);
        return result;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [handleActionError, hapticsEnabled, loadSnapshot, repo, showToast, soundEnabled, t],
  );

  const passToRandom = useCallback(
    async (linkId: string): Promise<PassResult> => {
      try {
        const result = await repo.passLinkToRandom(linkId);
        playPass(soundEnabled);
        playCoin(soundEnabled);
        void hapticNotification('success', hapticsEnabled);
        showToast({
          type: 'success',
          title: t('toast.passedTitle'),
          message: t('toast.passedBody', {
            code: result.link.shortCode,
            username: result.targetUser.username,
            pts: result.pointsAwarded,
            coins: result.coinsAwarded,
          }),
        });
        await loadSnapshot(repo);
        return result;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [handleActionError, hapticsEnabled, loadSnapshot, repo, showToast, soundEnabled, t],
  );

  const createInviteClaim = useCallback(
    async (linkId: string): Promise<InviteClaimResult> => {
      try {
        playTap(soundEnabled);
        return await repo.createInviteClaim(linkId);
      } catch (err) {
        return handleActionError(err);
      }
    },
    [handleActionError, repo, soundEnabled],
  );

  const claimLink = useCallback(
    async (shortCode: string): Promise<ChainDetail> => {
      try {
        const detail = await repo.claimSharedLink(shortCode);
        playSuccess(soundEnabled);
        void hapticNotification('success', hapticsEnabled);
        await loadSnapshot(repo);
        return detail;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [handleActionError, hapticsEnabled, loadSnapshot, repo, soundEnabled],
  );

  const extendLife = useCallback(
    async (linkId: string): Promise<GameLink> => {
      try {
        const updated = await repo.applyLifeExtension(linkId);
        playSuccess(soundEnabled);
        void hapticImpact('medium', hapticsEnabled);
        showToast({
          type: 'success',
          title: t('toast.extendedTitle', { hours: cfg.addons.lifeExtensionHours }),
          message: t('toast.extendedBody', {
            hours: cfg.addons.lifeExtensionHours,
            code: updated.shortCode,
          }),
        });
        await loadSnapshot(repo);
        return updated;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [
      cfg.addons.lifeExtensionHours,
      handleActionError,
      hapticsEnabled,
      loadSnapshot,
      repo,
      showToast,
      soundEnabled,
      t,
    ],
  );

  const activateBoomerang = useCallback(
    async (linkId: string): Promise<GameLink> => {
      try {
        const updated = await repo.applyBoomerangShield(linkId);
        playBoomerang(soundEnabled);
        void hapticImpact('medium', hapticsEnabled);
        showToast({
          type: 'success',
          title: t('toast.boomerangTitle'),
          message: t('toast.boomerangBody', { code: updated.shortCode }),
        });
        await loadSnapshot(repo);
        return updated;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [handleActionError, hapticsEnabled, loadSnapshot, repo, showToast, soundEnabled, t],
  );

  const cheerChain = useCallback(
    async (linkId: string): Promise<{ cheersCount: number; pointsAwarded: number }> => {
      try {
        const res = await repo.cheerChain(linkId);
        playCheer(soundEnabled);
        void hapticNotification('success', hapticsEnabled);
        const targetChain = activeChains.find((c) => c.id === linkId);
        showToast({
          type: 'success',
          title: t('toast.cheeredTitle'),
          message: t('toast.cheeredBody', {
            code: targetChain?.shortCode ?? '',
            pts: res.pointsAwarded,
          }),
        });
        await loadSnapshot(repo);
        return res;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [activeChains, handleActionError, hapticsEnabled, loadSnapshot, repo, showToast, soundEnabled, t],
  );

  const sendFriendRequest = useCallback(
    async (usernameOrUserId: string): Promise<Friendship> => {
      try {
        const res = await repo.sendFriendRequest(usernameOrUserId);
        playSuccess(soundEnabled);
        void hapticImpact('light', hapticsEnabled);
        showToast({
          type: 'success',
          title: t('toast.friendRequested', { username: res.friend.username }),
        });
        await loadSnapshot(repo);
        return res;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [handleActionError, hapticsEnabled, loadSnapshot, repo, showToast, soundEnabled, t],
  );

  const respondFriendRequest = useCallback(
    async (friendshipId: string, accept: boolean): Promise<Friendship | null> => {
      try {
        const res = await repo.respondFriendRequest(friendshipId, accept);
        if (accept && res) {
          playSuccess(soundEnabled);
          void hapticNotification('success', hapticsEnabled);
          showToast({
            type: 'success',
            title: t('toast.friendAccepted', { username: res.friend.username }),
          });
        } else {
          playTap(soundEnabled);
        }
        await loadSnapshot(repo);
        return res;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [handleActionError, hapticsEnabled, loadSnapshot, repo, showToast, soundEnabled, t],
  );

  const nudgeFriend = useCallback(
    async (friendshipId: string): Promise<{ nudgedAt: string }> => {
      try {
        const res = await repo.nudgeFriend(friendshipId);
        playTap(soundEnabled);
        void hapticImpact('medium', hapticsEnabled);
        const friendItem = friends.find(
          (f) => f.id === friendshipId || f.friend.id === friendshipId,
        );
        showToast({
          type: 'info',
          title: t('toast.nudgedTitle'),
          message: t('toast.nudgedBody', {
            username: friendItem?.friend.username ?? 'friend',
          }),
        });
        await loadSnapshot(repo);
        return res;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [friends, handleActionError, hapticsEnabled, loadSnapshot, repo, showToast, soundEnabled, t],
  );

  const buyCosmetic = useCallback(
    async (cosmeticId: string): Promise<UserProfile> => {
      try {
        const updated = await repo.buyCosmetic(cosmeticId);
        playCoin(soundEnabled);
        playSuccess(soundEnabled);
        void hapticNotification('success', hapticsEnabled);
        const item = getCosmeticById(cosmeticId);
        showToast({
          type: 'success',
          title: t('toast.cosmeticBought', {
            name: item?.label[language] ?? item?.name ?? cosmeticId,
          }),
        });
        await loadSnapshot(repo);
        return updated;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [handleActionError, hapticsEnabled, language, loadSnapshot, repo, showToast, soundEnabled, t],
  );

  const equipCosmetic = useCallback(
    async (cosmeticId: string): Promise<UserProfile> => {
      try {
        const updated = await repo.equipCosmetic(cosmeticId);
        playTap(soundEnabled);
        void hapticImpact('light', hapticsEnabled);
        const item = getCosmeticById(cosmeticId);
        showToast({
          type: 'success',
          title: t('toast.cosmeticEquipped', {
            name: item?.label[language] ?? item?.name ?? cosmeticId,
          }),
        });
        await loadSnapshot(repo);
        return updated;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [handleActionError, hapticsEnabled, language, loadSnapshot, repo, showToast, soundEnabled, t],
  );

  const updateProfile = useCallback(
    async (input: UpdateProfileInput): Promise<UserProfile> => {
      try {
        const updated = await repo.updateProfile(input);
        playSuccess(soundEnabled);
        void hapticNotification('success', hapticsEnabled);
        showToast({
          type: 'success',
          title: t('toast.profileSaved'),
        });
        await loadSnapshot(repo);
        return updated;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [handleActionError, hapticsEnabled, loadSnapshot, repo, showToast, soundEnabled, t],
  );

  const searchUsers = useCallback(
    async (query: string): Promise<UserProfile[]> => {
      return repo.searchUsers(query);
    },
    [repo],
  );

  const getChainDetail = useCallback(
    async (shortCodeOrId: string): Promise<ChainDetail | null> => {
      return repo.getChainDetail(shortCodeOrId);
    },
    [repo],
  );

  const getLeaderboard = useCallback(
    async (
      scope: LeaderboardScope,
      category: LeaderboardCategory,
    ): Promise<LeaderboardEntry[]> => {
      return repo.getLeaderboard(scope, category);
    },
    [repo],
  );

  const markNotificationRead = useCallback(
    async (notificationId: string): Promise<void> => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n)),
      );
      try {
        await repo.markNotificationRead(notificationId);
      } catch {
        // Keep optimistic read state so badge clears immediately
      }
    },
    [repo],
  );

  const markAllNotificationsRead = useCallback(async (): Promise<void> => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await repo.markAllNotificationsRead();
    } catch {
      // Keep optimistic read state so badge clears immediately
    }
  }, [repo]);

  const triggerSpawn = useCallback(async (): Promise<GameLink | null> => {
    try {
      const spawned = await repo.triggerHourlySpawn();
      if (spawned) {
        playSpawn(soundEnabled);
        void hapticNotification('success', hapticsEnabled);
        showToast({
          type: 'info',
          title: t('toast.spawnedTitle'),
          message: t('toast.spawnedBody', {
            material: t(`materials.${spawned.material}`),
            code: spawned.shortCode,
          }),
        });
        await loadSnapshot(repo);
      }
      return spawned;
    } catch (err) {
      return handleActionError(err);
    }
  }, [handleActionError, hapticsEnabled, loadSnapshot, repo, showToast, soundEnabled, t]);

  const signInAsGuest = useCallback(
    async (profile?: GuestSignInInput): Promise<UserProfile> => {
      let enrichedProfile = profile;
      if (!enrichedProfile?.city || (enrichedProfile.lat === undefined && enrichedProfile.lng === undefined)) {
        const approx = await detectApproxLocation(1200);
        if (approx) {
          enrichedProfile = {
            ...enrichedProfile,
            city: enrichedProfile?.city ?? approx.city,
            country: enrichedProfile?.country ?? approx.country,
            countryCode: enrichedProfile?.countryCode ?? approx.countryCode,
            lat: enrichedProfile?.lat ?? approx.lat,
            lng: enrichedProfile?.lng ?? approx.lng,
          };
        }
      }

      try {
        const signedIn = await repo.signInAsGuest(enrichedProfile);
        playSuccess(soundEnabled);
        setIsAuthModalOpen(false);
        await loadSnapshot(repo);
        return signedIn;
      } catch (err) {
        // If anonymous auth is disabled on Supabase project, gracefully switch to Demo mode
        if (repo.mode === 'supabase') {
          setForceDemoMode(true);
          setRepo(demoRepository);
          const fallbackUser = await demoRepository.signInAsGuest(enrichedProfile);
          setIsAuthModalOpen(false);
          await loadSnapshot(demoRepository);
          return fallbackUser;
        }
        return handleActionError(err);
      }
    },
    [handleActionError, loadSnapshot, repo, soundEnabled],
  );

  const signInWithGoogle = useCallback(async (): Promise<void> => {
    try {
      await repo.signInWithOAuth('google');
      if (repo.mode === 'demo') {
        setIsAuthModalOpen(false);
        await loadSnapshot(repo);
      }
    } catch (err) {
      handleActionError(err);
    }
  }, [handleActionError, loadSnapshot, repo]);

  const signInWithMagicLink = useCallback(
    async (email: string): Promise<{ sent: boolean; message?: string }> => {
      try {
        const res = await repo.signInWithMagicLink(email);
        playSuccess(soundEnabled);
        if (repo.mode === 'demo') {
          setIsAuthModalOpen(false);
          await loadSnapshot(repo);
        }
        return res;
      } catch (err) {
        return handleActionError(err);
      }
    },
    [handleActionError, loadSnapshot, repo, soundEnabled],
  );

  const signOut = useCallback(async (): Promise<void> => {
    await repo.signOut();
    await loadSnapshot(repo);
  }, [loadSnapshot, repo]);

  const resetDemo = useCallback(async (): Promise<void> => {
    await demoRepository.resetDemo();
    playTap(soundEnabled);
    showToast({
      type: 'info',
      title: t('toast.demoReset'),
    });
    if (repo.mode === 'demo') {
      await loadSnapshot(repo);
    }
  }, [loadSnapshot, repo, showToast, soundEnabled, t]);

  const value = useMemo<GameContextValue>(
    () => ({
      user,
      heldLinks,
      activeChains,
      friends,
      notifications,
      unreadCount,
      loading,
      mode: repo.mode,
      authMode,
      nowMs,
      nextSpawnSeconds,
      isTrayOpen,
      activeTrayLinkId,
      openTray,
      closeTray,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
      isTutorialOpen,
      openTutorial,
      closeTutorial,
      soundEnabled,
      hapticsEnabled,
      chainAlertsEnabled,
      toggleSound,
      toggleHaptics,
      toggleChainAlerts,
      toasts,
      showToast,
      dismissToast,
      passToFriend,
      passToRandom,
      createInviteClaim,
      claimLink,
      extendLife,
      activateBoomerang,
      cheerChain,
      sendFriendRequest,
      respondFriendRequest,
      nudgeFriend,
      buyCosmetic,
      equipCosmetic,
      updateProfile,
      searchUsers,
      getChainDetail,
      getLeaderboard,
      markNotificationRead,
      markAllNotificationsRead,
      triggerSpawn,
      signInAsGuest,
      signInWithGoogle,
      signInWithMagicLink,
      signOut,
      resetDemo,
      refreshAll,
    }),
    [
      user,
      heldLinks,
      activeChains,
      friends,
      notifications,
      unreadCount,
      loading,
      repo.mode,
      authMode,
      nowMs,
      nextSpawnSeconds,
      isTrayOpen,
      activeTrayLinkId,
      openTray,
      closeTray,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
      isTutorialOpen,
      openTutorial,
      closeTutorial,
      soundEnabled,
      hapticsEnabled,
      chainAlertsEnabled,
      toggleSound,
      toggleHaptics,
      toggleChainAlerts,
      toasts,
      showToast,
      dismissToast,
      passToFriend,
      passToRandom,
      createInviteClaim,
      claimLink,
      extendLife,
      activateBoomerang,
      cheerChain,
      sendFriendRequest,
      respondFriendRequest,
      nudgeFriend,
      buyCosmetic,
      equipCosmetic,
      updateProfile,
      searchUsers,
      getChainDetail,
      getLeaderboard,
      markNotificationRead,
      markAllNotificationsRead,
      triggerSpawn,
      signInAsGuest,
      signInWithGoogle,
      signInWithMagicLink,
      signOut,
      resetDemo,
      refreshAll,
    ],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGame must be used inside <GameProvider>');
  }
  return ctx;
}
