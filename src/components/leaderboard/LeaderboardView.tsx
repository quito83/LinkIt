'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Crown,
  Flame,
  Globe,
  MapPin,
  RefreshCw,
  Star,
  Users,
} from 'lucide-react';
import { MATERIAL_METADATA } from '@/config/gameConfig';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { playTap } from '@/lib/audio';
import {
  countryFlagEmoji,
  formatCityLabel,
  formatCountryLabel,
  formatDisplayName,
  formatDistanceKm,
} from '@/lib/geo';
import { hapticImpact } from '@/lib/native';
import type {
  Language,
  LeaderboardCategory,
  LeaderboardEntry,
  LeaderboardScope,
} from '@/types/game';
import { AppShell } from '@/components/layout/AppShell';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { TactileButton } from '@/components/ui/TactileButton';

export function LeaderboardView() {
  const { user, activeChains, getLeaderboard, openAuthModal } = useGame();
  const { language, t } = useI18n();

  const [scope, setScope] = useState<LeaderboardScope>('world');
  const [category, setCategory] = useState<LeaderboardCategory>('longest');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadLeaderboard = useCallback(async () => {
    setLoadingEntries(true);
    setErrorMsg(null);
    try {
      const data = await getLeaderboard(scope, category);
      setEntries(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('toast.errorTitle'));
      setEntries([]);
    } finally {
      setLoadingEntries(false);
    }
  }, [category, getLeaderboard, scope, t]);

  useEffect(() => {
    let cancelled = false;
    setLoadingEntries(true);
    setErrorMsg(null);

    void getLeaderboard(scope, category)
      .then((data) => {
        if (!cancelled) {
          setEntries(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : t('toast.errorTitle'));
          setEntries([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingEntries(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeChains.length, category, getLeaderboard, scope, t, user?.countryCode, user?.id, user?.points]);

  const formatMetric = useCallback(
    (entry: LeaderboardEntry): string => {
      if (category === 'longest') {
        return entry.metricValue === 1
          ? t('leaderboard.peopleSingle')
          : t('leaderboard.people', { count: entry.metricValue });
      }
      if (category === 'globetrotters') {
        if (scope === 'country') {
          return entry.metricValue === 1
            ? t('leaderboard.citiesSingle')
            : t('leaderboard.cities', { count: entry.metricValue });
        }
        return entry.metricValue === 1
          ? t('leaderboard.countriesSingle')
          : t('leaderboard.countries', { count: entry.metricValue });
      }
      return t('leaderboard.points', { count: entry.metricValue });
    },
    [category, scope, t],
  );

  const formatSubMetric = useCallback(
    (entry: LeaderboardEntry): string | null => {
      if (entry.entryType === 'player') {
        const aliveCount = entry.linksCreatedCount ?? 0;
        if (aliveCount > 0) {
          return aliveCount === 1
            ? t('leaderboard.aliveChainsSingle')
            : t('leaderboard.aliveChains', { count: aliveCount });
        }
        const dist = entry.totalDistanceKm ?? 0;
        if (dist > 0) {
          return formatDistanceKm(dist);
        }
        return null;
      }

      const distText = formatDistanceKm(entry.totalDistanceKm ?? 0);
      if (category === 'longest') {
        return `${distText} · ${entry.uniqueCountriesCount ?? 0} 🌍`;
      }
      if (category === 'globetrotters') {
        return `${distText} · ${entry.uniqueHoldersCount ?? 0} 👥`;
      }
      return distText;
    },
    [category, t],
  );

  const categorySubtitle = (() => {
    if (category === 'globetrotters') {
      if (scope === 'country') {
        return t('leaderboard.nationalCitiesHint');
      }
      return language === 'es'
        ? 'Cadenas ordenadas por países distintos visitados alrededor del mundo'
        : 'Chains ranked by distinct countries visited across the globe';
    }
    if (category === 'longest') {
      return language === 'es'
        ? 'Cadenas con más personas únicas (desempate: km recorridos y países)'
        : 'Chains with the most unique holders (tie-breaker: distance km & countries)';
    }
    return language === 'es'
      ? 'Jugadores con más puntos por pasar eslabones y mantener cadenas activas'
      : 'Top players ranked by points earned passing and protecting chains';
  })();

  const topThree = entries.slice(0, 3);
  const restEntries = entries.slice(3);

  const first = topThree[0] ?? null;
  const second = topThree[1] ?? null;
  const third = topThree[2] ?? null;

  const userCountryFlag = user?.countryCode ? countryFlagEmoji(user.countryCode) : '🏳️';

  return (
    <AppShell>
      <div className="flex flex-col gap-4 pb-2">
        {/* Title & Scope Segmented Control */}
        <header className="flex flex-col gap-3 pt-1">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-ink">
              {t('leaderboard.title')}
            </h1>
            {user?.countryCode && (
              <Badge variant="subtle" className="shrink-0">
                <span>{userCountryFlag}</span>
                <span>{formatCountryLabel(user.country, user.countryCode, language)}</span>
              </Badge>
            )}
          </div>

          {/* Segmented Scope Selector: World | My Country | Friends */}
          <div
            role="tablist"
            aria-label={t('leaderboard.title')}
            className="w-full bg-surface-card p-1.5 rounded-full border border-border-soft border-b-4 shadow-pill grid grid-cols-3 gap-1"
          >
            {(
              [
                { id: 'world', label: t('leaderboard.scopes.world'), icon: 'globe' },
                { id: 'country', label: t('leaderboard.scopes.country'), icon: 'flag' },
                { id: 'friends', label: t('leaderboard.scopes.friends'), icon: 'users' },
              ] as const
            ).map((item) => {
              const active = scope === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setScope(item.id)}
                  className={`min-w-0 py-2 px-1.5 sm:px-2 rounded-full font-label text-[11px] sm:text-label-sm tracking-tight flex items-center justify-center gap-1 transition-all duration-button-press ease-button-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                    active
                      ? 'bg-soft-coral text-ink border-b-2 border-coral-lip shadow-sm'
                      : 'text-ink-muted hover:bg-surface-subtle'
                  }`}
                >
                  {item.icon === 'globe' && <Globe className="w-3.5 h-3.5 shrink-0" />}
                  {item.icon === 'flag' && (
                    <span className="text-xs leading-none shrink-0" aria-hidden="true">
                      {userCountryFlag}
                    </span>
                  )}
                  {item.icon === 'users' && <Users className="w-3.5 h-3.5 shrink-0" />}
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Category Filter Pills */}
          <div
            role="group"
            aria-label={t('leaderboard.title')}
            className="w-full flex flex-wrap items-center justify-center gap-2"
          >
            <button
              type="button"
              aria-pressed={category === 'longest'}
              onClick={() => setCategory('longest')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-sm border border-b-2 transition-all duration-button-press active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                category === 'longest'
                  ? 'bg-yellow-tint text-ink border-butter-yellow border-b-yellow-lip'
                  : 'bg-surface-card text-ink-muted border-border-soft hover:bg-surface-subtle'
              }`}
            >
              <Flame className="w-4 h-4 text-soft-coral fill-soft-coral/30 shrink-0" />
              <span>{t('leaderboard.categories.longest')}</span>
            </button>

            <button
              type="button"
              aria-pressed={category === 'globetrotters'}
              onClick={() => setCategory('globetrotters')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-sm border border-b-2 transition-all duration-button-press active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                category === 'globetrotters'
                  ? 'bg-yellow-tint text-ink border-butter-yellow border-b-yellow-lip'
                  : 'bg-surface-card text-ink-muted border-border-soft hover:bg-surface-subtle'
              }`}
            >
              <Globe className="w-4 h-4 text-mint-green shrink-0" />
              <span>{t('leaderboard.categories.globetrotters')}</span>
            </button>

            <button
              type="button"
              aria-pressed={category === 'top_players'}
              onClick={() => setCategory('top_players')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-sm border border-b-2 transition-all duration-button-press active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                category === 'top_players'
                  ? 'bg-yellow-tint text-ink border-butter-yellow border-b-yellow-lip'
                  : 'bg-surface-card text-ink-muted border-border-soft hover:bg-surface-subtle'
              }`}
            >
              <Star className="w-4 h-4 text-yellow-lip fill-butter-yellow shrink-0" />
              <span>{t('leaderboard.categories.top_players')}</span>
            </button>
          </div>

          {/* Scope + Category Clarification Banner */}
          <div
            className={`w-full rounded-xl px-3 py-2 border text-center flex items-center justify-center gap-2 ${
              category === 'globetrotters' && scope === 'country'
                ? 'bg-mint-pastel border-mint-green text-ink'
                : 'bg-surface-subtle border-border-soft text-ink-muted'
            }`}
          >
            {category === 'globetrotters' && scope === 'country' ? (
              <MapPin className="w-4 h-4 text-mint-lip shrink-0" />
            ) : null}
            <p className="font-body text-label-sm leading-snug">{categorySubtitle}</p>
          </div>
        </header>

        {/* Sign-in Prompt for Friends/Country if Signed Out */}
        {!user && (scope === 'friends' || scope === 'country') && (
          <div className="bg-yellow-tint rounded-xl p-4 border border-butter-yellow border-b-4 flex items-center justify-between gap-3">
            <p className="font-body text-body-sm text-ink">
              {language === 'es'
                ? 'Iniciá sesión como invitado para ver rankings de tu país y amigos.'
                : 'Start a guest session to view your country and friends rankings.'}
            </p>
            <TactileButton variant="yellow" size="sm" onClick={openAuthModal}>
              {t('profile.signInSave')}
            </TactileButton>
          </div>
        )}

        {/* Loading State */}
        {loadingEntries ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <div className="h-52 rounded-xl bg-surface-card border border-border-soft animate-pulse" />
            <div className="h-16 rounded-xl bg-surface-card border border-border-soft animate-pulse" />
            <div className="h-16 rounded-xl bg-surface-card border border-border-soft animate-pulse" />
          </div>
        ) : errorMsg ? (
          <div className="bg-terracotta-tint rounded-xl p-5 border border-terracotta border-b-4 text-center flex flex-col items-center gap-3">
            <p className="font-body text-body-sm text-terracotta-ink">{errorMsg}</p>
            <TactileButton variant="coral" size="sm" onClick={loadLeaderboard}>
              <RefreshCw className="w-4 h-4" />
              {t('common.retry')}
            </TactileButton>
          </div>
        ) : entries.length === 0 ? (
          <div className="bg-surface-card rounded-xl p-8 border border-border-soft border-b-4 text-center flex flex-col items-center gap-2 shadow-card">
            <Globe className="w-10 h-10 text-ocean-blue" />
            <p className="font-title text-title-sm text-ink">{t('leaderboard.empty')}</p>
            {scope === 'friends' && (
              <Link
                href="/friends"
                onClick={() => {
                  playTap();
                  void hapticImpact('light');
                }}
                className="mt-2 inline-flex items-center justify-center font-title rounded-xl select-none active:translate-y-0.5 active:border-b-2 transition-all duration-button-press ease-button-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-warm-cream bg-mint-green text-ink border-b-4 border-mint-lip shadow-[0_8px_20px_rgba(104,195,163,0.25)] hover:brightness-[1.03] px-3.5 py-2 text-label-sm gap-1.5 min-h-[36px]"
              >
                {t('friends.addFriend')}
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Visual Top 3 Podium */}
            <section
              aria-label={t('leaderboard.title')}
              className="w-full bg-surface-card rounded-xl px-3 sm:px-4 pt-5 pb-0 border border-border-soft border-b-4 shadow-card overflow-hidden"
            >
              <div className="grid grid-cols-3 items-end gap-2 sm:gap-3">
                {/* #2 Left */}
                <PodiumColumn
                  entry={second}
                  place={2}
                  metricText={second ? formatMetric(second) : ''}
                  subMetricText={second ? formatSubMetric(second) : null}
                  isSelf={Boolean(second && user && second.userId === user.id)}
                  youLabel={language === 'es' ? 'Vos' : 'You'}
                  language={language}
                />

                {/* #1 Center Elevated */}
                <PodiumColumn
                  entry={first}
                  place={1}
                  metricText={first ? formatMetric(first) : ''}
                  subMetricText={first ? formatSubMetric(first) : null}
                  isSelf={Boolean(first && user && first.userId === user.id)}
                  youLabel={language === 'es' ? 'Vos' : 'You'}
                  language={language}
                />

                {/* #3 Right */}
                <PodiumColumn
                  entry={third}
                  place={3}
                  metricText={third ? formatMetric(third) : ''}
                  subMetricText={third ? formatSubMetric(third) : null}
                  isSelf={Boolean(third && user && third.userId === user.id)}
                  youLabel={language === 'es' ? 'Vos' : 'You'}
                  language={language}
                />
              </div>
            </section>

            {/* Ranks #4..#N List */}
            {restEntries.length > 0 && (
              <section
                aria-label="Ranks 4 and below"
                className="w-full flex flex-col gap-2.5"
              >
                {restEntries.map((entry) => {
                  const isSelf = Boolean(user && entry.userId === user.id);
                  const flag = countryFlagEmoji(entry.countryCode);

                  if (entry.entryType === 'chain' && entry.shortCode) {
                    const matMeta = entry.material ? MATERIAL_METADATA[entry.material] : null;
                    return (
                      <article
                        key={entry.linkId ?? `${entry.rank}-${entry.shortCode}`}
                        className="w-full bg-surface-card rounded-xl px-3.5 py-3 border border-border-soft border-b-4 shadow-[0_6px_16px_rgba(50,48,46,0.05)] flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-title text-title-sm text-ink-muted w-7 text-center tabular-nums shrink-0">
                            #{entry.rank}
                          </span>
                          <div className="flex flex-col min-w-0 gap-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-label text-label-lg text-ink">
                                #{entry.shortCode}
                              </span>
                              {matMeta && (
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[11px] font-label ${matMeta.badgeBgClass} ${matMeta.badgeTextClass}`}
                                >
                                  {matMeta.label[language]}
                                </span>
                              )}
                              <span className="font-body text-body-sm text-ink-muted truncate">
                                {flag} @{entry.username}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-label-sm font-label text-ink-muted">
                              <span className="text-ink tabular-nums">
                                {formatMetric(entry)}
                              </span>
                              {typeof entry.totalDistanceKm === 'number' &&
                                entry.totalDistanceKm > 0 && (
                                  <span className="tabular-nums">
                                    • {formatDistanceKm(entry.totalDistanceKm)}
                                  </span>
                                )}
                              {entry.status === 'dead' && (
                                <Badge variant="terracotta" className="text-[10px] py-0 px-1.5">
                                  {t('chain.dead')}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>

                        <Link
                          href={`/chain/${encodeURIComponent(entry.shortCode)}`}
                          onClick={() => {
                            playTap();
                            void hapticImpact('light');
                          }}
                          className="shrink-0 inline-flex items-center justify-center font-title select-none active:translate-y-0.5 active:border-b-2 transition-all duration-button-press ease-button-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-warm-cream text-label-sm gap-1.5 min-h-[36px] py-2 bg-ocean-blue text-ink border border-border-soft border-b-4 shadow-sm hover:brightness-[1.03] rounded-full px-3 whitespace-nowrap"
                        >
                          {t('leaderboard.viewMap')}
                        </Link>
                      </article>
                    );
                  }

                  // Player card for Top Players
                  return (
                    <article
                      key={`${entry.rank}-${entry.userId}`}
                      className={`w-full rounded-xl px-3.5 py-3 border border-b-4 shadow-[0_6px_16px_rgba(50,48,46,0.05)] flex items-center justify-between gap-2.5 ${
                        isSelf
                          ? 'bg-coral-tint border-soft-coral'
                          : 'bg-surface-card border-border-soft'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-title text-title-sm text-ink-muted w-7 text-center tabular-nums shrink-0">
                          #{entry.rank}
                        </span>
                        <Avatar
                          src={entry.avatarUrl}
                          alt={entry.displayName}
                          size="sm"
                        />
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-title text-title-sm text-ink truncate">
                              {formatDisplayName(entry.displayName, language)}
                            </span>
                            {isSelf && (
                              <Badge variant="coral" className="text-[10px] py-0 px-1.5">
                                {language === 'es' ? 'Vos' : 'You'}
                              </Badge>
                            )}
                          </div>
                          <span className="font-label text-label-sm text-ink-muted truncate">
                            {flag} @{entry.username} • {formatCityLabel(entry.city, language)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <Badge variant="yellow" className="tabular-nums">
                          {formatMetric(entry)}
                        </Badge>
                        {typeof entry.linksCreatedCount === 'number' && (
                          <span className="font-label text-[11px] text-ink-muted tabular-nums">
                            {entry.linksCreatedCount === 1
                              ? t('leaderboard.aliveChainsSingle')
                              : t('leaderboard.aliveChains', { count: entry.linksCreatedCount })}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

function PodiumColumn({
  entry,
  place,
  metricText,
  subMetricText,
  isSelf,
  youLabel,
  language,
}: {
  entry: LeaderboardEntry | null;
  place: 1 | 2 | 3;
  metricText: string;
  subMetricText: string | null;
  isSelf: boolean;
  youLabel: string;
  language: Language;
}) {
  if (!entry) {
    return <div className="min-h-[84px]" aria-hidden="true" />;
  }

  const flag = countryFlagEmoji(entry.countryCode);
  const isChain = entry.entryType === 'chain' && Boolean(entry.shortCode);

  const ringClass =
    place === 1
      ? 'border-butter-yellow'
      : place === 2
        ? 'border-mint-green'
        : 'border-soft-coral';

  const pedestalClass =
    place === 1
      ? 'min-h-[112px] bg-butter-yellow border-t-4 border-yellow-lip'
      : place === 2
        ? 'min-h-[84px] bg-mint-green border-t-4 border-mint-lip'
        : 'min-h-[68px] bg-coral-tint border-t-4 border-soft-coral';

  const avatarContent = (
    <div className="relative flex flex-col items-center">
      {place === 1 && (
        <Crown
          className="w-6 h-6 text-yellow-lip fill-butter-yellow mb-0.5 drop-shadow-sm"
          aria-hidden="true"
        />
      )}
      <div className="relative">
        <Avatar
          src={entry.avatarUrl}
          alt={entry.displayName}
          size={place === 1 ? 'lg' : 'md'}
          ringColor={ringClass}
        />
        <span
          className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-surface-card border border-border-soft flex items-center justify-center text-[11px] shadow-sm"
          title={formatCountryLabel(entry.country, entry.countryCode, language)}
        >
          {flag}
        </span>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col items-center gap-1.5 min-w-0">
      {isChain && entry.shortCode ? (
        <Link
          href={`/chain/${encodeURIComponent(entry.shortCode)}`}
          className="flex flex-col items-center gap-1 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink rounded-xl"
        >
          {avatarContent}
          <span className="font-label text-[11px] px-2 py-0.5 rounded-full bg-ocean-blue/70 text-ink border border-border-soft group-hover:bg-ocean-blue transition-colors">
            #{entry.shortCode}
          </span>
        </Link>
      ) : (
        avatarContent
      )}

      <div className="flex items-center justify-center gap-1 max-w-full px-1">
        <span className="font-label text-label-sm text-ink truncate">
          @{entry.username}
        </span>
        {isSelf && (
          <span className="text-[10px] font-label px-1.5 rounded-full bg-soft-coral text-ink shrink-0">
            {youLabel}
          </span>
        )}
      </div>

      <div
        className={`w-full rounded-t-lg flex flex-col items-center justify-center px-1.5 py-2 text-center ${pedestalClass}`}
      >
        <span
          className={`text-ink tabular-nums leading-none ${
            place === 1 ? 'font-display text-display-lg-mobile' : 'font-headline text-headline-md'
          }`}
        >
          {place}
        </span>
        <span className="font-label text-[11px] sm:text-label-sm text-ink tabular-nums leading-tight mt-0.5">
          {metricText}
        </span>
        {subMetricText && (
          <span className="font-mono text-[10px] text-ink/75 tabular-nums leading-tight mt-0.5 truncate max-w-full">
            {subMetricText}
          </span>
        )}
      </div>
    </div>
  );
}
