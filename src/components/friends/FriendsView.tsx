'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  Clock,
  Copy,
  Flame,
  Hand,
  Link2,
  Search,
  Send,
  Share2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getGameConfig, MATERIAL_METADATA } from '@/config/gameConfig';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { countryFlagEmoji, formatCityLabel, formatDisplayName } from '@/lib/geo';
import { canUseNativeShare, copyToClipboard, nativeShare } from '@/lib/native';
import type { Friendship, GameLink, UserProfile } from '@/types/game';
import { AppShell } from '@/components/layout/AppShell';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { TactileButton } from '@/components/ui/TactileButton';

const ONLINE_WINDOW_MS = 30 * 60_000;

function formatCooldownShort(ms: number): string {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

function formatRemainingTime(expiresAtIso: string, nowMs: number): string {
  if (nowMs <= 0) return '--:--:--';
  const diff = Math.max(0, Date.parse(expiresAtIso) - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const h = Math.floor(totalSec / 3600)
    .toString()
    .padStart(2, '0');
  const m = Math.floor((totalSec % 3600) / 60)
    .toString()
    .padStart(2, '0');
  const s = (totalSec % 60).toString().padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function FriendsView() {
  const {
    user,
    friends,
    heldLinks,
    nowMs,
    loading,
    openTray,
    openAuthModal,
    passToFriend,
    nudgeFriend,
    searchUsers,
    sendFriendRequest,
    respondFriendRequest,
    createInviteClaim,
    signInAsGuest,
  } = useGame();
  const { language, t } = useI18n();
  const cfg = getGameConfig();

  const [circleQuery, setCircleQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [passTargetFriend, setPassTargetFriend] = useState<Friendship | null>(null);

  // Add-friend search state
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [pendingActionUserId, setPendingActionUserId] = useState<string | null>(null);

  // Invite link state inside Add Friend modal
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [supportsNativeShare, setSupportsNativeShare] = useState(false);

  // Action loading states
  const [nudgingId, setNudgingId] = useState<string | null>(null);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [passingLinkId, setPassingLinkId] = useState<string | null>(null);

  useEffect(() => {
    void canUseNativeShare().then(setSupportsNativeShare);
  }, []);

  const incomingRequests = useMemo(
    () => friends.filter((f) => f.status === 'pending' && f.isIncoming),
    [friends],
  );

  const outgoingRequests = useMemo(
    () => friends.filter((f) => f.status === 'pending' && !f.isIncoming),
    [friends],
  );

  const acceptedFriends = useMemo(
    () => friends.filter((f) => f.status === 'accepted'),
    [friends],
  );

  const filteredCircle = useMemo(() => {
    const q = circleQuery.trim().replace(/^@/, '').toLowerCase();
    if (!q) return acceptedFriends;
    return acceptedFriends.filter(
      (f) =>
        f.friend.username.toLowerCase().includes(q) ||
        f.friend.displayName.toLowerCase().includes(q) ||
        f.friend.city.toLowerCase().includes(q) ||
        f.friend.country.toLowerCase().includes(q),
    );
  }, [acceptedFriends, circleQuery]);

  const isFriendOnline = useCallback(
    (friend: UserProfile): boolean => {
      if (nowMs <= 0) return false;
      const last = Date.parse(friend.lastActiveAt);
      return Number.isFinite(last) && nowMs - last <= ONLINE_WINDOW_MS;
    },
    [nowMs],
  );

  const onlineCount = useMemo(() => {
    if (nowMs <= 0) return 0;
    return acceptedFriends.filter((f) => isFriendOnline(f.friend)).length;
  }, [acceptedFriends, isFriendOnline, nowMs]);

  const friendshipByUserId = useMemo(() => {
    const map = new Map<string, Friendship>();
    for (const f of friends) {
      map.set(f.friend.id, f);
    }
    return map;
  }, [friends]);

  // Search users when Add Friend modal is open
  useEffect(() => {
    if (!isAddModalOpen || !user) return;
    let cancelled = false;
    setSearchingUsers(true);

    const timer = window.setTimeout(() => {
      void searchUsers(userSearchQuery)
        .then((res) => {
          if (!cancelled) {
            setSearchResults(res);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSearchResults([]);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setSearchingUsers(false);
          }
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isAddModalOpen, searchUsers, user, userSearchQuery]);

  const handleOpenAddModal = () => {
    setInviteUrl(null);
    setCopiedInvite(false);
    setUserSearchQuery('');
    setIsAddModalOpen(true);
  };

  const handleSendFriendRequest = async (targetUser: UserProfile) => {
    setPendingActionUserId(targetUser.id);
    try {
      await sendFriendRequest(targetUser.username);
    } catch {
      // Toast handled in GameContext
    } finally {
      setPendingActionUserId(null);
    }
  };

  const handleRespondRequest = async (friendshipId: string, accept: boolean) => {
    setRespondingId(friendshipId);
    try {
      await respondFriendRequest(friendshipId, accept);
      if (incomingRequests.length <= 1) {
        setIsReviewModalOpen(false);
      }
    } catch {
      // Toast handled in GameContext
    } finally {
      setRespondingId(null);
    }
  };

  const handleNudge = async (friendshipId: string) => {
    setNudgingId(friendshipId);
    try {
      await nudgeFriend(friendshipId);
    } catch {
      // Toast handled in GameContext
    } finally {
      setNudgingId(null);
    }
  };

  const handleGenerateInviteLink = async () => {
    setCreatingInvite(true);
    try {
      if (heldLinks.length > 0) {
        const res = await createInviteClaim(heldLinks[0].id);
        setInviteUrl(res.claimUrl);
      } else if (typeof window !== 'undefined') {
        setInviteUrl(window.location.origin);
      }
    } catch {
      // Toast handled in GameContext
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleCopyInvite = async () => {
    const targetUrl =
      inviteUrl ?? (typeof window !== 'undefined' ? window.location.origin : 'https://linkit.app');
    const ok = await copyToClipboard(targetUrl);
    if (ok) {
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2000);
    }
  };

  const handlePassNow = async (link: GameLink, friendUser: UserProfile) => {
    setPassingLinkId(link.id);
    try {
      await passToFriend(link.id, friendUser.id);
      setPassTargetFriend(null);
    } catch {
      // Toast handled in GameContext
    } finally {
      setPassingLinkId(null);
    }
  };

  const requestNamesSummary = incomingRequests
    .slice(0, 3)
    .map((r) => `@${r.friend.username}`)
    .join(', ');

  return (
    <AppShell>
      <div className="flex flex-col gap-4 pb-2">
        {/* Header + Add Friend + Circle Filter */}
        <header className="flex flex-col gap-3 pt-1">
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-ink">
              {t('friends.title')}
            </h1>
            {user && (
              <TactileButton
                variant="mint"
                size="sm"
                onClick={handleOpenAddModal}
                className="!rounded-full"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t('friends.addFriend')}</span>
              </TactileButton>
            )}
          </div>

          {user && (
            <div className="relative w-full">
              <label htmlFor="circle-search" className="sr-only">
                {t('friends.searchPlaceholder')}
              </label>
              <Search
                className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="circle-search"
                type="search"
                value={circleQuery}
                onChange={(e) => setCircleQuery(e.target.value)}
                placeholder={t('friends.searchPlaceholder')}
                className="w-full bg-surface-card text-ink placeholder:text-ink-muted font-body text-body-sm rounded-full pl-10 pr-4 py-2.5 border border-border-soft border-b-4 focus:outline-none focus:ring-2 focus:ring-ink"
              />
            </div>
          )}
        </header>

        {/* Signed-out state */}
        {!loading && !user ? (
          <section className="bg-surface-card rounded-xl p-6 border border-border-soft border-b-4 shadow-card text-center flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-mint-pastel flex items-center justify-center border-2 border-mint-green">
              <Users className="w-7 h-7 text-mint-lip" />
            </div>
            <h2 className="font-headline text-headline-md text-ink">{t('auth.title')}</h2>
            <p className="font-body text-body-sm text-ink-muted max-w-xs">
              {t('friends.emptyBody')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              <TactileButton variant="coral" size="md" onClick={() => void signInAsGuest()}>
                {t('auth.guestButton')}
              </TactileButton>
              <TactileButton variant="cream" size="md" onClick={openAuthModal}>
                {t('profile.signInSave')}
              </TactileButton>
            </div>
          </section>
        ) : (
          <>
            {/* Pending Incoming Requests Warm Banner */}
            {incomingRequests.length > 0 && (
              <section
                aria-label={
                  incomingRequests.length === 1
                    ? t('friends.newRequestSingle')
                    : t('friends.newRequests', { count: incomingRequests.length })
                }
                className="w-full bg-yellow-tint rounded-xl p-3.5 border border-butter-yellow border-b-4 border-b-yellow-lip shadow-[0_8px_20px_rgba(255,209,102,0.22)] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-butter-yellow border-b-2 border-yellow-lip flex items-center justify-center shrink-0">
                    <Hand className="w-5 h-5 text-ink" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-sm text-ink leading-snug">
                      {incomingRequests.length === 1
                        ? t('friends.newRequestSingle')
                        : t('friends.newRequests', { count: incomingRequests.length })}
                    </span>
                    <span className="font-label text-label-sm text-ink-muted truncate">
                      {t('friends.requestsNames', {
                        names: `${requestNamesSummary}${
                          incomingRequests.length > 3
                            ? ` +${incomingRequests.length - 3}`
                            : ''
                        }`,
                      })}
                    </span>
                  </div>
                </div>

                <TactileButton
                  variant="cream"
                  size="sm"
                  onClick={() => setIsReviewModalOpen(true)}
                  className="!rounded-full shrink-0"
                >
                  {t('friends.review')}
                </TactileButton>
              </section>
            )}

            {/* Your Circle Header */}
            <section aria-label={t('friends.title')} className="flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-title text-title-sm text-ink">
                  {t('friends.yourCircle', { count: acceptedFriends.length })}
                </h2>
                <Badge variant="mint" className="tabular-nums">
                  <span className="w-2 h-2 rounded-full bg-mint-lip inline-block" />
                  {onlineCount === 1
                    ? t('friends.onlineNowSingle')
                    : t('friends.onlineNow', { count: onlineCount })}
                </Badge>
              </div>

              {loading ? (
                <div className="flex flex-col gap-2.5">
                  <div className="h-20 rounded-xl bg-surface-card border border-border-soft animate-pulse" />
                  <div className="h-20 rounded-xl bg-surface-card border border-border-soft animate-pulse" />
                </div>
              ) : filteredCircle.length === 0 ? (
                <div className="bg-surface-card rounded-xl p-6 border border-border-soft border-b-4 text-center flex flex-col items-center gap-2.5 shadow-card">
                  <Users className="w-9 h-9 text-mint-green" />
                  <p className="font-title text-title-sm text-ink">
                    {circleQuery.trim()
                      ? language === 'es'
                        ? 'Ningún amigo coincide con esa búsqueda'
                        : 'No friends match that filter'
                      : t('friends.emptyTitle')}
                  </p>
                  <p className="font-body text-body-sm text-ink-muted max-w-xs">
                    {t('friends.emptyBody')}
                  </p>
                  <TactileButton
                    variant="mint"
                    size="sm"
                    onClick={handleOpenAddModal}
                    className="mt-1"
                  >
                    <UserPlus className="w-4 h-4" />
                    {t('friends.addFriend')}
                  </TactileButton>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {filteredCircle.map((f) => {
                    const online = isFriendOnline(f.friend);
                    const flag = countryFlagEmoji(f.friend.countryCode);

                    const lastNudgeMs = f.lastNudgeAt ? Date.parse(f.lastNudgeAt) : 0;
                    const cooldownEndMs =
                      lastNudgeMs > 0
                        ? lastNudgeMs + cfg.nudgeCooldownHours * 3600_000
                        : 0;
                    const cooldownRemainingMs =
                      nowMs > 0 && cooldownEndMs > nowMs ? cooldownEndMs - nowMs : 0;
                    const isNudgeOnCooldown = cooldownRemainingMs > 0;

                    return (
                      <article
                        key={f.id}
                        className="w-full bg-surface-card rounded-xl p-3 border border-border-soft border-b-4 shadow-[0_8px_20px_rgba(50,48,46,0.06)] flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <Avatar
                            src={f.friend.avatarUrl}
                            alt={f.friend.displayName}
                            size="md"
                            online={online}
                          />

                          <div className="flex flex-col min-w-0 gap-0.5">
                            <div className="flex items-center gap-x-1.5 flex-wrap">
                              <span className="font-title text-title-sm text-ink leading-snug">
                                {formatDisplayName(f.friend.displayName, language)}
                              </span>
                              <span className="font-label text-label-sm text-ink-muted leading-snug">
                                @{f.friend.username}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-label text-label-sm text-ink-muted leading-snug">
                                {flag} {formatCityLabel(f.friend.city, language)}
                              </span>
                              {f.streakCount > 0 ? (
                                <Badge variant="yellow" className="text-[11px] py-0.5 px-2">
                                  <Flame className="w-3 h-3 text-soft-coral fill-soft-coral/40" />
                                  {f.streakCount === 1
                                    ? t('friends.dayStreakSingle')
                                    : t('friends.dayStreak', { count: f.streakCount })}
                                </Badge>
                              ) : (
                                <span className="font-label text-[11px] text-ink-muted">
                                  • {t('friends.noStreakYet')}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Actions: Pass (if holding links) + Nudge */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {heldLinks.length > 0 && (
                            <TactileButton
                              variant="coral"
                              size="sm"
                              onClick={() => setPassTargetFriend(f)}
                              className="!rounded-full !px-2.5 sm:!px-3"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>{t('friends.pass')}</span>
                            </TactileButton>
                          )}

                          <TactileButton
                            variant="cream"
                            size="sm"
                            disabled={isNudgeOnCooldown || nudgingId === f.id}
                            onClick={() => void handleNudge(f.id)}
                            title={
                              isNudgeOnCooldown
                                ? formatCooldownShort(cooldownRemainingMs)
                                : t('friends.nudge')
                            }
                            className={`!rounded-full !px-2.5 sm:!px-3 ${
                              isNudgeOnCooldown
                                ? '!bg-surface-subtle !text-ink-muted'
                                : '!bg-ocean-blue/70 hover:!bg-ocean-blue'
                            }`}
                          >
                            <BellRing className="w-3.5 h-3.5" />
                            <span>
                              {isNudgeOnCooldown
                                ? `${t('friends.nudged')} (${formatCooldownShort(cooldownRemainingMs)})`
                                : t('friends.nudge')}
                            </span>
                          </TactileButton>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Outgoing Pending Sent Requests */}
              {outgoingRequests.length > 0 && (
                <div className="mt-2 flex flex-col gap-2">
                  <h3 className="font-label text-label-sm text-ink-muted px-1">
                    {language === 'es'
                      ? `Solicitudes enviadas (${outgoingRequests.length})`
                      : `Sent requests (${outgoingRequests.length})`}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {outgoingRequests.map((req) => (
                      <div
                        key={req.id}
                        className="inline-flex items-center gap-2 bg-surface-card rounded-full px-3 py-1.5 border border-border-soft text-label-sm font-label text-ink"
                      >
                        <Avatar
                          src={req.friend.avatarUrl}
                          alt={req.friend.displayName}
                          size="xs"
                        />
                        <span>@{req.friend.username}</span>
                        <Badge variant="subtle" className="text-[10px] py-0 px-1.5">
                          {t('friends.pendingSent')}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Modal 1: Add Friend Search & Invite Link */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-friend-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 p-0 sm:p-4"
          onClick={() => setIsAddModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-warm-cream rounded-t-xl sm:rounded-xl border border-border-soft border-b-4 shadow-card p-4 sm:p-5 max-h-[85vh] flex flex-col gap-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="add-friend-title" className="font-headline text-headline-md text-ink">
                {t('friends.addModalTitle')}
              </h2>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setIsAddModalOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-card border border-border-soft flex items-center justify-center text-ink hover:bg-surface-subtle"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                autoFocus
                value={userSearchQuery}
                onChange={(e) => setUserSearchQuery(e.target.value)}
                placeholder={t('friends.addModalPlaceholder')}
                className="w-full bg-surface-card text-ink placeholder:text-ink-muted font-body text-body-sm rounded-full pl-10 pr-4 py-2.5 border border-border-soft border-b-4 focus:outline-none focus:ring-2 focus:ring-ink"
              />
            </div>

            {/* Invite via Direct Link Card */}
            <div className="bg-mint-pastel rounded-xl p-3 border border-mint-green flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Link2 className="w-4 h-4 text-mint-lip shrink-0" />
                  <div className="min-w-0">
                    <p className="font-title text-title-sm text-ink truncate">
                      {t('selectFriend.inviteTitle')}
                    </p>
                    <p className="font-body text-[12px] text-ink-muted truncate">
                      {t('selectFriend.inviteSubtitle')}
                    </p>
                  </div>
                </div>
                {!inviteUrl && (
                  <TactileButton
                    variant="mint"
                    size="sm"
                    disabled={creatingInvite}
                    onClick={() => void handleGenerateInviteLink()}
                    className="shrink-0"
                  >
                    {heldLinks.length > 0
                      ? language === 'es'
                        ? 'Crear Link'
                        : 'Get Link'
                      : t('share.copyLink')}
                  </TactileButton>
                )}
              </div>

              {inviteUrl && (
                <div className="flex items-center gap-2 pt-1">
                  <code className="flex-1 bg-surface-card px-2.5 py-1.5 rounded-lg border border-border-soft font-mono text-[11px] text-ink truncate">
                    {inviteUrl}
                  </code>
                  <TactileButton variant="yellow" size="sm" onClick={() => void handleCopyInvite()}>
                    {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedInvite ? t('share.copied') : t('share.copyLink')}</span>
                  </TactileButton>
                  {supportsNativeShare && (
                    <TactileButton
                      variant="cream"
                      size="sm"
                      onClick={() =>
                        void nativeShare({
                          title: 'LinkIt',
                          text: t('selectFriend.inviteSubtitle'),
                          url: inviteUrl,
                        })
                      }
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </TactileButton>
                  )}
                </div>
              )}
            </div>

            {/* Search Results */}
            <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
              {searchingUsers ? (
                <div className="py-6 text-center font-body text-body-sm text-ink-muted">
                  {t('common.loading')}
                </div>
              ) : searchResults.length === 0 ? (
                <div className="py-6 text-center font-body text-body-sm text-ink-muted">
                  {language === 'es'
                    ? 'No encontramos jugadores con esa búsqueda.'
                    : 'No players found matching that search.'}
                </div>
              ) : (
                searchResults.map((candidate) => {
                  const existing = friendshipByUserId.get(candidate.id);
                  const flag = countryFlagEmoji(candidate.countryCode);
                  const busy = pendingActionUserId === candidate.id;

                  return (
                    <div
                      key={candidate.id}
                      className="bg-surface-card rounded-xl p-2.5 border border-border-soft flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                          src={candidate.avatarUrl}
                          alt={candidate.displayName}
                          size="sm"
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-title-sm text-ink leading-snug">
                            {formatDisplayName(candidate.displayName, language)}
                          </span>
                          <span className="font-label text-label-sm text-ink-muted leading-snug break-words">
                            {flag} @{candidate.username} • {formatCityLabel(candidate.city, language)}
                          </span>
                        </div>
                      </div>

                      {existing?.status === 'accepted' ? (
                        <Badge variant="mint" className="shrink-0">
                          <UserCheck className="w-3.5 h-3.5" />
                          {t('friends.alreadyFriends')}
                        </Badge>
                      ) : existing?.status === 'pending' && !existing.isIncoming ? (
                        <Badge variant="subtle" className="shrink-0">
                          {t('friends.pendingSent')}
                        </Badge>
                      ) : existing?.status === 'pending' && existing.isIncoming ? (
                        <TactileButton
                          variant="mint"
                          size="sm"
                          disabled={respondingId === existing.id}
                          onClick={() => void handleRespondRequest(existing.id, true)}
                          className="shrink-0"
                        >
                          {t('friends.accept')}
                        </TactileButton>
                      ) : (
                        <TactileButton
                          variant="coral"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleSendFriendRequest(candidate)}
                          className="shrink-0"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          {t('friends.sendRequest')}
                        </TactileButton>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Review Pending Incoming Requests */}
      {isReviewModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-requests-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 p-0 sm:p-4"
          onClick={() => setIsReviewModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-warm-cream rounded-t-xl sm:rounded-xl border border-border-soft border-b-4 shadow-card p-4 sm:p-5 max-h-[80vh] flex flex-col gap-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="review-requests-title" className="font-headline text-headline-md text-ink">
                {incomingRequests.length === 1
                  ? t('friends.newRequestSingle')
                  : t('friends.newRequests', { count: incomingRequests.length })}
              </h2>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setIsReviewModalOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-card border border-border-soft flex items-center justify-center text-ink hover:bg-surface-subtle"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto flex flex-col gap-2.5">
              {incomingRequests.length === 0 ? (
                <p className="py-6 text-center font-body text-body-sm text-ink-muted">
                  {language === 'es'
                    ? '¡Ya respondiste todas las solicitudes!'
                    : 'All caught up on requests!'}
                </p>
              ) : (
                incomingRequests.map((req) => {
                  const flag = countryFlagEmoji(req.friend.countryCode);
                  const busy = respondingId === req.id;

                  return (
                    <div
                      key={req.id}
                      className="bg-surface-card rounded-xl p-3 border border-border-soft border-b-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                          src={req.friend.avatarUrl}
                          alt={req.friend.displayName}
                          size="md"
                        />
                        <div className="flex flex-col min-w-0 gap-0.5">
                          <span className="font-title text-title-sm text-ink leading-snug">
                            {req.friend.displayName}
                          </span>
                          <div className="flex flex-wrap items-center gap-x-1 font-label text-label-sm text-ink-muted leading-snug">
                            <span>
                              {flag} @{req.friend.username}
                            </span>
                            <span>•</span>
                            <span>
                              {req.friend.city}, {req.friend.country}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 sm:gap-1.5 shrink-0">
                        <TactileButton
                          variant="mint"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleRespondRequest(req.id, true)}
                          className="flex-1 sm:flex-initial"
                        >
                          {t('friends.accept')}
                        </TactileButton>
                        <TactileButton
                          variant="subtle"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleRespondRequest(req.id, false)}
                          className="flex-1 sm:flex-initial"
                        >
                          {t('friends.decline')}
                        </TactileButton>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Pick Held Link to Pass (or Open Tray) */}
      {passTargetFriend && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pick-link-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 p-0 sm:p-4"
          onClick={() => setPassTargetFriend(null)}
        >
          <div
            className="w-full max-w-md bg-warm-cream rounded-t-xl sm:rounded-xl border border-border-soft border-b-4 shadow-card p-4 sm:p-5 max-h-[80vh] flex flex-col gap-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 id="pick-link-title" className="font-headline text-headline-md text-ink truncate">
                  {language === 'es'
                    ? `Pasar a @${passTargetFriend.friend.username}`
                    : `Pass to @${passTargetFriend.friend.username}`}
                </h2>
                <p className="font-body text-[12px] text-ink-muted">
                  {language === 'es'
                    ? 'Elegí un eslabón para pasarlo ya o abrilo en la bandeja para usar mejoras.'
                    : 'Choose a held link to pass immediately or open it in the tray for add-ons.'}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setPassTargetFriend(null)}
                className="w-9 h-9 rounded-full bg-surface-card border border-border-soft flex items-center justify-center text-ink hover:bg-surface-subtle shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2.5 overflow-y-auto">
              {heldLinks.map((link) => {
                const mat = MATERIAL_METADATA[link.material];
                const alreadyHeld =
                  link.creatorId === passTargetFriend.friend.id ||
                  (link.passes ?? []).some((p) => p.toUserId === passTargetFriend.friend.id);
                const rewardPts = alreadyHeld
                  ? cfg.points.passRepeat
                  : cfg.points.passContactNew;

                const remainingMs =
                  nowMs > 0 ? Math.max(0, Date.parse(link.expiresAt) - nowMs) : 1;
                const totalMs = (link.durationHours + link.bonusHours) * 3600_000;
                const isUrgent =
                  nowMs > 0 && totalMs > 0 && remainingMs / totalMs < cfg.lowTimeThresholdRatio;

                return (
                  <div
                    key={link.id}
                    className={`rounded-xl p-3 border border-b-4 flex flex-col gap-2.5 ${
                      isUrgent
                        ? 'bg-terracotta-tint border-terracotta'
                        : 'bg-surface-card border-border-soft'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={mat.assetUrl}
                          alt={mat.label[language]}
                          className="w-10 h-10 rounded-lg object-contain bg-warm-cream border border-border-soft shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-title text-title-sm text-ink">
                              #{link.shortCode}
                            </span>
                            <Badge variant={isUrgent ? 'terracotta' : 'yellow'}>
                              {mat.label[language]}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-1.5 font-mono text-mono-sm text-ink-muted mt-0.5">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span className={isUrgent ? 'text-terracotta' : 'text-ink'}>
                              {formatRemainingTime(link.expiresAt, nowMs)}
                            </span>
                            <span>•</span>
                            <span className="font-label text-[11px]">
                              {alreadyHeld
                                ? t('selectFriend.alreadyHeld', { pts: rewardPts })
                                : t('selectFriend.newHolder', { pts: rewardPts })}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <TactileButton
                        variant="coral"
                        size="sm"
                        fullWidth
                        disabled={passingLinkId === link.id}
                        onClick={() => void handlePassNow(link, passTargetFriend.friend)}
                      >
                        <Send className="w-3.5 h-3.5" />
                        {passingLinkId === link.id
                          ? t('selectFriend.sending')
                          : t('friends.pass')}
                      </TactileButton>
                      <TactileButton
                        variant="cream"
                        size="sm"
                        onClick={() => {
                          setPassTargetFriend(null);
                          openTray(link.id);
                        }}
                        className="shrink-0"
                      >
                        {language === 'es' ? 'Bandeja' : 'Tray'}
                      </TactileButton>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
