'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Flame,
  Loader2,
  Repeat,
  Search,
  Send,
  Share2,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { ShareCardModal } from '@/components/share/ShareCardModal';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { TactileButton } from '@/components/ui/TactileButton';
import { getGameConfig } from '@/config/gameConfig';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { countryFlagEmoji, formatCityLabel, formatDisplayName } from '@/lib/geo';
import type { GameLink, PassResult, ShareMode } from '@/types/game';

export interface SelectFriendSheetProps {
  open: boolean;
  link: GameLink | null;
  onClose: () => void;
  onPassed?: (result: PassResult) => void;
  onOpenShare?: (shareUrl: string, mode: ShareMode) => void;
}

const ONLINE_WINDOW_MS = 30 * 60_000;

export function SelectFriendSheet({
  open,
  link,
  onClose,
  onPassed,
  onOpenShare,
}: SelectFriendSheetProps) {
  const { friends, passToFriend, createInviteClaim, nowMs } = useGame();
  const { t, language } = useI18n();
  const cfg = getGameConfig();

  const [query, setQuery] = useState('');
  const [sendingFriendId, setSendingFriendId] = useState<string | null>(null);
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [fallbackShareUrl, setFallbackShareUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSendingFriendId(null);
      setCreatingInvite(false);
      setFallbackShareUrl(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open || fallbackShareUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sendingFriendId) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, fallbackShareUrl, sendingFriendId, onClose]);

  const acceptedFriends = useMemo(
    () => friends.filter((f) => f.status === 'accepted'),
    [friends],
  );

  const filteredFriends = useMemo(() => {
    const clean = query.trim().replace(/^@/, '').toLowerCase();
    if (!clean) return acceptedFriends;
    return acceptedFriends.filter((f) => {
      const u = f.friend;
      return (
        u.username.toLowerCase().includes(clean) ||
        u.displayName.toLowerCase().includes(clean) ||
        u.city.toLowerCase().includes(clean) ||
        u.country.toLowerCase().includes(clean)
      );
    });
  }, [acceptedFriends, query]);

  const previousHolderIds = useMemo(() => {
    const ids = new Set<string>();
    if (!link) return ids;
    ids.add(link.creatorId);
    for (const pass of link.passes ?? []) {
      ids.add(pass.toUserId);
    }
    return ids;
  }, [link]);

  const handlePassToFriend = async (friendUserId: string) => {
    if (!link || sendingFriendId || creatingInvite) return;
    setSendingFriendId(friendUserId);
    try {
      const result = await passToFriend(link.id, friendUserId);
      onPassed?.(result);
    } catch {
      // Error toast & sound are handled inside GameContext
    } finally {
      setSendingFriendId(null);
    }
  };

  const handleInviteViaLink = async () => {
    if (!link || creatingInvite || sendingFriendId) return;
    setCreatingInvite(true);
    try {
      const claim = await createInviteClaim(link.id);
      if (onOpenShare) {
        onOpenShare(claim.claimUrl, 'invite');
      } else {
        setFallbackShareUrl(claim.claimUrl);
      }
    } catch {
      // Error toast & sound are handled inside GameContext
    } finally {
      setCreatingInvite(false);
    }
  };

  return (
    <>
      <AnimatePresence>
        {open && link && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="select-friend-title"
          >
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => {
                if (!sendingFriendId) onClose();
              }}
              className="fixed inset-0 bg-ink/45 backdrop-blur-[2px]"
            />

            {/* Sheet Container */}
            <motion.div
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 28 }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
              className="relative z-10 w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-warm-cream border border-border-soft shadow-card overflow-hidden pb-safe"
            >
              {/* Top Header: Back Button, Title, Page Dots (2 of 2) */}
              <header className="w-full flex items-center justify-between gap-2 px-4 pt-4 pb-3 border-b border-border-soft/70 bg-warm-cream shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={Boolean(sendingFriendId)}
                  aria-label={t('common.back')}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-card text-ink border border-border-soft border-b-4 shadow-sm transition-transform duration-button-press ease-button-press active:translate-y-0.5 disabled:opacity-50 shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>

                <div className="flex flex-col items-center min-w-0">
                  <h2
                    id="select-friend-title"
                    className="font-headline text-headline-md text-ink text-center leading-tight truncate"
                  >
                    {t('selectFriend.title')}
                  </h2>
                  <span className="font-mono text-[11px] font-bold text-ink-muted">
                    #{link.shortCode}
                  </span>
                </div>

                <div
                  className="flex items-center gap-1 bg-surface-card px-2.5 py-1.5 rounded-full border border-border-soft shadow-sm shrink-0"
                  aria-label="Step 2 of 2"
                >
                  <span className="w-2 h-2 rounded-full bg-border-soft" aria-hidden="true" />
                  <span className="w-4 h-2 rounded-full bg-mint-green" aria-hidden="true" />
                </div>
              </header>

              {/* Scrollable Sheet Body */}
              <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-3">
                {/* Search Bar */}
                <div className="w-full relative">
                  <label htmlFor="select-friend-search" className="sr-only">
                    {t('selectFriend.searchPlaceholder')}
                  </label>
                  <Search
                    className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="select-friend-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t('selectFriend.searchPlaceholder')}
                    className="w-full bg-surface-card text-ink placeholder:text-ink-muted font-body text-body-sm rounded-full pl-10 pr-9 py-2.5 border border-border-soft border-b-4 shadow-sm focus:outline-none focus:ring-2 focus:ring-mint-green focus:border-mint-green"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label={t('common.close')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-surface-subtle flex items-center justify-center text-ink-muted hover:text-ink"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Highlighted Viral Invite Card */}
                <button
                  type="button"
                  onClick={handleInviteViaLink}
                  disabled={creatingInvite || Boolean(sendingFriendId)}
                  className="w-full bg-mint-pastel rounded-xl p-3.5 border border-mint-green border-b-4 border-b-mint-lip shadow-[0_8px_22px_rgba(104,195,163,0.18)] flex items-center justify-between gap-3 text-left transition-transform duration-button-press ease-button-press active:translate-y-0.5 hover:brightness-[0.99] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-mint-green border-b-2 border-mint-lip flex items-center justify-center shrink-0 shadow-sm">
                      {creatingInvite ? (
                        <Loader2 className="w-5 h-5 text-ink animate-spin" aria-hidden="true" />
                      ) : (
                        <Share2 className="w-5 h-5 text-ink" aria-hidden="true" />
                      )}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-title-sm text-ink leading-snug">
                        {t('selectFriend.inviteTitle')}
                      </span>
                      <span className="font-label text-label-sm text-ink-muted leading-snug">
                        {t('selectFriend.inviteSubtitle')}
                      </span>
                    </div>
                  </div>
                  <Badge variant="yellow" className="shrink-0">
                    +{cfg.points.passContactNew} {t('common.pts')}
                  </Badge>
                </button>

                {/* Accepted Friends List */}
                {acceptedFriends.length === 0 ? (
                  <div className="rounded-xl bg-surface-card border border-border-soft p-6 text-center flex flex-col items-center gap-2">
                    <Sparkles className="w-8 h-8 text-soft-coral" aria-hidden="true" />
                    <h3 className="font-title text-title-sm text-ink">
                      {t('selectFriend.noFriendsTitle')}
                    </h3>
                    <p className="font-body text-body-sm text-ink-muted max-w-xs">
                      {t('selectFriend.noFriendsBody')}
                    </p>
                  </div>
                ) : filteredFriends.length === 0 ? (
                  <div className="rounded-xl bg-surface-card border border-border-soft p-5 text-center">
                    <p className="font-body text-body-sm text-ink-muted">
                      {t('selectFriend.noMatches', { query: query.trim().replace(/^@/, '') })}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5" aria-label="Friends list">
                    {filteredFriends.map((friendship) => {
                      const friend = friendship.friend;
                      const isSendingThis = sendingFriendId === friend.id;
                      const alreadyHeld = previousHolderIds.has(friend.id);
                      const isOnline =
                        nowMs > 0 &&
                        nowMs - Date.parse(friend.lastActiveAt) <= ONLINE_WINDOW_MS;

                      return (
                        <article
                          key={friendship.id}
                          className="w-full bg-surface-card rounded-xl p-3 border border-border-soft border-b-4 shadow-sm flex items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar
                              src={friend.avatarUrl}
                              alt={friend.displayName}
                              size="md"
                              online={isOnline}
                              className="shrink-0"
                            />

                            <div className="flex flex-col min-w-0 gap-0.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-title text-title-sm text-ink truncate">
                                  {formatDisplayName(friend.displayName, language)}
                                </span>
                                <span className="font-label text-label-sm text-ink-muted truncate">
                                  @{friend.username}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="inline-flex items-center gap-1 font-label text-label-sm text-ink-muted">
                                  <span aria-hidden="true">
                                    {countryFlagEmoji(friend.countryCode)}
                                  </span>
                                  <span className="truncate">
                                    {formatCityLabel(friend.city, language)}
                                    {friend.countryCode && friend.countryCode !== 'XX'
                                      ? `, ${friend.countryCode}`
                                      : ''}
                                  </span>
                                </span>

                                {isOnline && (
                                  <span className="font-label text-[11px] text-light-secondary">
                                    • {t('selectFriend.onlineRecently')}
                                  </span>
                                )}
                              </div>

                              {/* Streak + Repeat/New Points Pills */}
                              <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                {friendship.streakCount > 0 && (
                                  <Badge variant="yellow" className="text-[11px] px-2 py-0.5">
                                    <Flame
                                      className="w-3 h-3 text-soft-coral inline mr-0.5"
                                      aria-hidden="true"
                                    />
                                    {t('friends.dayStreak', {
                                      count: friendship.streakCount,
                                    })}
                                  </Badge>
                                )}

                                {alreadyHeld ? (
                                  <Badge
                                    variant="terracotta"
                                    className="text-[11px] px-2 py-0.5 inline-flex items-center gap-1"
                                  >
                                    <Repeat className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    <span>
                                      {t('selectFriend.alreadyHeld', {
                                        pts: cfg.points.passRepeat,
                                      })}
                                    </span>
                                  </Badge>
                                ) : (
                                  <Badge
                                    variant="mint"
                                    className="text-[11px] px-2 py-0.5 inline-flex items-center gap-1"
                                  >
                                    <UserCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    <span>
                                      {t('selectFriend.newHolder', {
                                        pts: cfg.points.passContactNew,
                                      })}
                                    </span>
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>

                          <TactileButton
                            type="button"
                            variant={alreadyHeld ? 'yellow' : 'mint'}
                            size="sm"
                            disabled={Boolean(sendingFriendId) || creatingInvite}
                            onClick={() => handlePassToFriend(friend.id)}
                            className="shrink-0 flex items-center gap-1.5"
                          >
                            {isSendingThis ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                <span>{t('selectFriend.sending')}</span>
                              </>
                            ) : (
                              <>
                                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{t('selectFriend.send')}</span>
                              </>
                            )}
                          </TactileButton>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Standalone fallback ShareCardModal if parent did not supply onOpenShare */}
      {!onOpenShare && (
        <ShareCardModal
          open={Boolean(fallbackShareUrl)}
          onClose={() => setFallbackShareUrl(null)}
          link={link}
          shareUrl={fallbackShareUrl ?? undefined}
          mode="invite"
        />
      )}
    </>
  );
}
