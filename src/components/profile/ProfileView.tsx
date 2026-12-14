'use client';

import { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Edit3,
  Flame,
  Globe,
  Languages,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  getGameConfig,
  LINK_SKINS,
  MATERIAL_METADATA,
  THREAD_COLORS,
} from '@/config/gameConfig';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import {
  countryFlagEmoji,
  detectApproxLocation,
  formatCityLabel,
  formatCountryLabel,
  formatDisplayName,
  formatDistanceKm,
} from '@/lib/geo';
import type { CosmeticItem, MaterialType } from '@/types/game';
import { AppShell } from '@/components/layout/AppShell';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { TactileButton } from '@/components/ui/TactileButton';

const AVATAR_OPTIONS = [
  '/assets/avatars/alex.png',
  '/assets/avatars/sofia.png',
  '/assets/avatars/mateo.png',
  '/assets/avatars/hana.png',
  '/assets/avatars/lucas.png',
  '/assets/avatars/nina.png',
  '/assets/avatars/omar.png',
  '/assets/avatars/kenji.png',
  '/assets/avatars/clara.png',
  '/assets/avatars/liam.png',
];

const PRESET_CITIES = [
  { city: 'San Francisco', country: 'United States', countryCode: 'US', lat: 37.7749, lng: -122.4194 },
  { city: 'New York', country: 'United States', countryCode: 'US', lat: 40.7128, lng: -74.006 },
  { city: 'Buenos Aires', country: 'Argentina', countryCode: 'AR', lat: -34.6037, lng: -58.3816 },
  { city: 'Madrid', country: 'Spain', countryCode: 'ES', lat: 40.4168, lng: -3.7038 },
  { city: 'Tokyo', country: 'Japan', countryCode: 'JP', lat: 35.6762, lng: 139.6503 },
  { city: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.5074, lng: -0.1278 },
  { city: 'Berlin', country: 'Germany', countryCode: 'DE', lat: 52.52, lng: 13.405 },
  { city: 'Sao Paulo', country: 'Brazil', countryCode: 'BR', lat: -23.5505, lng: -46.6333 },
  { city: 'Cairo', country: 'Egypt', countryCode: 'EG', lat: 30.0444, lng: 31.2357 },
  { city: 'Lagos', country: 'Nigeria', countryCode: 'NG', lat: 6.5244, lng: 3.3792 },
  { city: 'Athens', country: 'Greece', countryCode: 'GR', lat: 37.9838, lng: 23.7275 },
  { city: 'Mexico City', country: 'Mexico', countryCode: 'MX', lat: 19.4326, lng: -99.1332 },
  { city: 'Paris', country: 'France', countryCode: 'FR', lat: 48.8566, lng: 2.3522 },
  { city: 'Bogota', country: 'Colombia', countryCode: 'CO', lat: 4.711, lng: -74.0721 },
];

const MATERIAL_ORDER: MaterialType[] = ['wood', 'iron', 'platinum', 'gold', 'diamond'];

export function ProfileView() {
  const {
    user,
    activeChains,
    heldLinks,
    mode,
    authMode,
    loading,
    soundEnabled,
    hapticsEnabled,
    chainAlertsEnabled,
    toggleSound,
    toggleHaptics,
    toggleChainAlerts,
    buyCosmetic,
    equipCosmetic,
    updateProfile,
    openAuthModal,
    openTutorial,
    signInAsGuest,
    signOut,
    resetDemo,
  } = useGame();
  const { language, languagePreference, setLanguage, resetToAutoLanguage, t } = useI18n();
  const cfg = getGameConfig();

  const [storeTab, setStoreTab] = useState<'link_skin' | 'thread_color'>('link_skin');
  const [busyCosmeticId, setBusyCosmeticId] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  // Edit profile modal state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(AVATAR_OPTIONS[0]);
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [countryCode, setCountryCode] = useState('US');
  const [lat, setLat] = useState(0);
  const [lng, setLng] = useState(0);
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const openEditModal = () => {
    if (!user) return;
    setDisplayName(user.displayName);
    setUsername(user.username);
    setAvatarUrl(user.avatarUrl || AVATAR_OPTIONS[0]);
    setCity(user.city);
    setCountry(user.country);
    setCountryCode(user.countryCode);
    setLat(user.lat);
    setLng(user.lng);
    setEditError(null);
    setIsEditOpen(true);
  };

  const handleSelectPresetCity = (preset: (typeof PRESET_CITIES)[number]) => {
    setCity(preset.city);
    setCountry(preset.country);
    setCountryCode(preset.countryCode);
    setLat(preset.lat);
    setLng(preset.lng);
  };

  const handleAutoDetectLocation = async () => {
    setDetectingLoc(true);
    setEditError(null);
    try {
      const detected = await detectApproxLocation(3000);
      if (detected) {
        setCity(detected.city);
        setCountry(detected.country);
        setCountryCode(detected.countryCode);
        setLat(detected.lat);
        setLng(detected.lng);
      } else {
        setEditError(
          language === 'es'
            ? 'No pudimos detectar tu ubicación automática. Elegí una ciudad de la lista.'
            : 'Could not detect location automatically. Pick a preset city below.',
        );
      }
    } finally {
      setDetectingLoc(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setEditError(null);
    try {
      await updateProfile({
        displayName: displayName.trim(),
        username: username.trim().replace(/^@/, '').toLowerCase(),
        avatarUrl,
        city: city.trim(),
        country: country.trim(),
        countryCode: countryCode.trim().toUpperCase(),
        lat,
        lng,
      });
      setIsEditOpen(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : t('toast.errorTitle'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleBuyOrEquip = async (item: CosmeticItem, isOwned: boolean) => {
    setBusyCosmeticId(item.id);
    try {
      if (isOwned) {
        await equipCosmetic(item.id);
      } else {
        await buyCosmetic(item.id);
      }
    } catch {
      // Toast handled in GameContext
    } finally {
      setBusyCosmeticId(null);
    }
  };

  const countriesTouchedCount = useMemo(() => {
    if (!user) return 0;
    const set = new Set<string>();
    if (user.countryCode && user.countryCode !== 'XX') {
      set.add(user.countryCode.toUpperCase());
    }
    for (const link of [...activeChains, ...heldLinks]) {
      const passes = link.passes ?? [];
      const userInvolved =
        link.creatorId === user.id ||
        link.currentHolderId === user.id ||
        passes.some((p) => p.toUserId === user.id || p.fromUserId === user.id);
      if (userInvolved) {
        for (const p of passes) {
          if (p.countryCode && p.countryCode !== 'XX') {
            set.add(p.countryCode.toUpperCase());
          }
        }
      }
    }
    return Math.max(set.size, 1);
  }, [activeChains, heldLinks, user]);

  const aliveCreatedLinksCount = useMemo(() => {
    if (!user) return 0;
    const seen = new Set<string>();
    for (const link of [...activeChains, ...heldLinks]) {
      if (link.status === 'active' && link.creatorId === user.id) {
        seen.add(link.id);
      }
    }
    return seen.size;
  }, [activeChains, heldLinks, user]);

  const computedSurvivalRate = useMemo(() => {
    if (!user || user.linksCreatedCount <= 0) return 100;
    return Math.min(
      100,
      Math.max(0, Math.round((aliveCreatedLinksCount / user.linksCreatedCount) * 100)),
    );
  }, [aliveCreatedLinksCount, user]);

  const activeCosmetics = storeTab === 'link_skin' ? LINK_SKINS : THREAD_COLORS;

  const unlockedInActiveTab = useMemo(() => {
    if (!user) return 0;
    return activeCosmetics.filter(
      (item) =>
        item.unlockedByDefault ||
        item.costCoins === 0 ||
        user.unlockedCosmetics.includes(item.id),
    ).length;
  }, [activeCosmetics, user]);

  const isGuestSession = Boolean(user?.isGuest || authMode === 'guest');
  const combinedSoundsHapticsOn = soundEnabled && hapticsEnabled;

  const handleToggleSoundsAndHaptics = () => {
    if (combinedSoundsHapticsOn) {
      if (soundEnabled) toggleSound();
      if (hapticsEnabled) toggleHaptics();
    } else {
      if (!soundEnabled) toggleSound();
      if (!hapticsEnabled) toggleHaptics();
    }
  };

  return (
    <AppShell>
      <div className="flex flex-col gap-4 pb-2">
        {/* Top Title + Edit Profile Trigger */}
        <header className="flex items-center justify-between gap-3 pt-1">
          <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-ink">
            {t('profile.title')}
          </h1>
          {user && (
            <TactileButton
              variant="cream"
              size="sm"
              onClick={openEditModal}
              className="!rounded-full"
            >
              <Edit3 className="w-4 h-4" />
              <span>{t('profile.editProfile')}</span>
            </TactileButton>
          )}
        </header>

        {/* Signed-out state */}
        {!loading && !user ? (
          <section className="bg-surface-card rounded-xl p-6 border border-border-soft border-b-4 shadow-card text-center flex flex-col items-center gap-3">
            <div className="w-16 h-16 rounded-full bg-coral-tint border-2 border-soft-coral flex items-center justify-center">
              <LogIn className="w-7 h-7 text-coral-lip" />
            </div>
            <h2 className="font-headline text-headline-md text-ink">{t('auth.title')}</h2>
            <p className="font-body text-body-sm text-ink-muted max-w-xs">
              {language === 'es'
                ? 'Entrá como invitado o conectá tu cuenta para personalizar tu avatar, desbloquear skins y guardar tus cadenas.'
                : 'Jump in as a guest or sign in to customize your avatar, unlock cosmetics, and keep your chains synced.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              <TactileButton variant="coral" size="md" onClick={() => void signInAsGuest()}>
                {t('auth.guestButton')}
              </TactileButton>
              <TactileButton variant="yellow" size="md" onClick={openAuthModal}>
                {t('profile.signInSave')}
              </TactileButton>
            </div>
          </section>
        ) : loading || !user ? (
          <div className="flex flex-col gap-3">
            <div className="h-44 rounded-xl bg-surface-card border border-border-soft animate-pulse" />
            <div className="h-24 rounded-xl bg-surface-card border border-border-soft animate-pulse" />
          </div>
        ) : (
          <>
            {/* Player Identity Card */}
            <section
              aria-label={t('profile.title')}
              className="w-full bg-surface-card rounded-xl p-5 border border-border-soft border-b-4 shadow-card flex flex-col items-center text-center gap-3"
            >
              <button
                type="button"
                onClick={openEditModal}
                aria-label={t('profile.editProfile')}
                className="relative inline-flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink group"
              >
                <Avatar
                  src={user.avatarUrl}
                  alt={user.displayName}
                  size="xl"
                  ringColor="border-soft-coral"
                />
                <span
                  className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-butter-yellow border-2 border-surface-card shadow-sm flex items-center justify-center text-ink group-hover:scale-105 transition-transform"
                  aria-hidden="true"
                >
                  <Edit3 className="w-4 h-4" />
                </span>
              </button>

              <div className="flex flex-col items-center gap-0.5">
                <h2 className="font-headline text-headline-md text-ink">
                  {formatDisplayName(user.displayName, language)}
                </h2>
                <p className="font-body text-body-sm text-ink-muted">
                  @{user.username} • {countryFlagEmoji(user.countryCode)}{' '}
                  {formatCityLabel(user.city, language)},{' '}
                  {formatCountryLabel(user.country, user.countryCode, language)}
                </p>
              </div>

              {/* Points, Coins & Account Status Pills */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <div className="inline-flex items-center gap-1.5 bg-yellow-tint px-3.5 py-1.5 rounded-full border border-butter-yellow">
                  <Star className="w-4 h-4 text-yellow-lip fill-butter-yellow" />
                  <span className="font-label text-label-lg text-ink tabular-nums">
                    {user.points} {t('common.pts')}
                  </span>
                </div>

                <div className="inline-flex items-center gap-1.5 bg-surface-subtle px-3.5 py-1.5 rounded-full border-b-2 border-border-soft">
                  <Coins className="w-4 h-4 text-yellow-lip" />
                  <span className="font-label text-label-lg text-ink tabular-nums">
                    {user.coins} {t('common.coins')}
                  </span>
                </div>

                <Badge variant={isGuestSession ? 'subtle' : 'mint'}>
                  {isGuestSession
                    ? t('profile.guestBadge')
                    : language === 'es'
                      ? 'Conectado'
                      : 'Connected'}
                </Badge>
              </div>
            </section>

            {/* Stats Grid (6 cards in 2 rows of 3) */}
            <section
              aria-label="Player statistics"
              className="grid grid-cols-3 gap-2.5"
            >
              <StatCard
                value={String(user.linksPassedCount)}
                label={t('profile.linksPassed')}
                icon={<Sparkles className="w-4 h-4 text-soft-coral" />}
              />
              <StatCard
                value={String(countriesTouchedCount)}
                label={t('profile.countries')}
                icon={<Globe className="w-4 h-4 text-mint-lip" />}
              />
              <StatCard
                value={String(user.streakDays ?? 0)}
                label={t('profile.streaks')}
                icon={<Flame className="w-4 h-4 text-yellow-lip" />}
              />
              <StatCard
                value={formatDistanceKm(user.maxDistanceKm)}
                label={t('profile.maxDistance')}
                icon={<Compass className="w-4 h-4 text-coral-lip" />}
              />
              <StatCard
                value={`${computedSurvivalRate}%`}
                label={t('profile.survivalRate')}
                icon={<ShieldCheck className="w-4 h-4 text-mint-green" />}
              />
              <StatCard
                value={`${aliveCreatedLinksCount}/${user.linksCreatedCount}`}
                label={
                  language === 'es'
                    ? 'Creadas Vivas'
                    : 'Alive Created'
                }
                icon={<Award className="w-4 h-4 text-yellow-lip" />}
              />
            </section>

            {/* Cosmetics Store: My Link Skins & Map Thread Colors */}
            <section
              aria-label={t('profile.myLinkSkins')}
              className="w-full bg-surface-card rounded-xl p-4 border border-border-soft border-b-4 shadow-card flex flex-col gap-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-title-lg text-ink">
                  {storeTab === 'link_skin'
                    ? t('profile.myLinkSkins')
                    : t('profile.myThreadColors')}
                </h2>
                <Badge variant="yellow" className="tabular-nums">
                  {unlockedInActiveTab === 1
                    ? t('profile.unlockedCountSingle')
                    : t('profile.unlockedCount', { count: unlockedInActiveTab })}
                </Badge>
              </div>

              {/* Store Tabs */}
              <div className="bg-surface-subtle p-1 rounded-full border border-border-soft grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setStoreTab('link_skin')}
                  className={`py-2 px-3 rounded-full font-label text-label-sm transition-all duration-button-press ${
                    storeTab === 'link_skin'
                      ? 'bg-soft-coral text-ink border-b-2 border-coral-lip shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t('profile.myLinkSkins')}
                </button>
                <button
                  type="button"
                  onClick={() => setStoreTab('thread_color')}
                  className={`py-2 px-3 rounded-full font-label text-label-sm transition-all duration-button-press ${
                    storeTab === 'thread_color'
                      ? 'bg-mint-green text-ink border-b-2 border-mint-lip shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t('profile.myThreadColors')}
                </button>
              </div>

              {/* Cosmetic Items Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeCosmetics.map((item) => {
                  const isOwned =
                    item.unlockedByDefault ||
                    item.costCoins === 0 ||
                    user.unlockedCosmetics.includes(item.id);
                  const isEquipped =
                    item.type === 'link_skin'
                      ? user.equippedLinkSkin === item.id
                      : user.equippedThreadColor === item.id;
                  const canAfford = user.coins >= item.costCoins;
                  const busy = busyCosmeticId === item.id;

                  return (
                    <article
                      key={item.id}
                      className={`rounded-xl p-3 border border-b-4 flex flex-col justify-between gap-3 transition-colors ${
                        isEquipped
                          ? 'bg-mint-pastel/60 border-mint-green'
                          : 'bg-warm-cream border-border-soft'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {/* Visual Preview */}
                        {item.type === 'link_skin' ? (
                          <div className="w-14 h-14 rounded-lg bg-surface-card border border-border-soft overflow-hidden shrink-0 flex items-center justify-center p-1">
                            <img
                              src={item.assetUrl || '/assets/links/sky_crystal.png'}
                              alt={item.label[language]}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        ) : (
                          <div
                            className="w-14 h-14 rounded-lg bg-ocean-blue/40 border border-border-soft shrink-0 flex items-center justify-center p-1.5"
                            aria-hidden="true"
                          >
                            <ThreadSwatch item={item} />
                          </div>
                        )}

                        <div className="flex flex-col min-w-0 gap-0.5 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <h3 className="font-title text-title-sm text-ink truncate">
                              {item.label[language]}
                            </h3>
                            {isEquipped ? (
                              <Badge variant="mint" className="shrink-0 text-[10px] px-2 py-0.5">
                                {t('profile.equipped')}
                              </Badge>
                            ) : isOwned ? (
                              <Badge variant="subtle" className="shrink-0 text-[10px] px-2 py-0.5">
                                {t('profile.owned')}
                              </Badge>
                            ) : null}
                          </div>
                          <p className="font-body text-[12px] text-ink-muted leading-snug">
                            {item.description[language]}
                          </p>
                        </div>
                      </div>

                      {/* Equip / Unlock Action */}
                      {isEquipped ? (
                        <div className="w-full py-1.5 px-3 rounded-xl bg-mint-pastel border border-mint-green text-center font-label text-label-sm text-ink flex items-center justify-center gap-1.5">
                          <Check className="w-4 h-4 text-mint-lip" />
                          <span>{t('profile.equipped')}</span>
                        </div>
                      ) : isOwned ? (
                        <TactileButton
                          variant="mint"
                          size="sm"
                          fullWidth
                          disabled={busy}
                          onClick={() => void handleBuyOrEquip(item, true)}
                        >
                          {t('profile.equip')}
                        </TactileButton>
                      ) : (
                        <TactileButton
                          variant="yellow"
                          size="sm"
                          fullWidth
                          disabled={busy || !canAfford}
                          onClick={() => void handleBuyOrEquip(item, false)}
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            {t('profile.unlockFor', {
                              cost: `${item.costCoins} ${t('common.coins')}`,
                            })}
                          </span>
                        </TactileButton>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Settings & Bilingual Language Switcher */}
            <section
              aria-label="Settings and language"
              className="w-full flex flex-col gap-2.5"
            >
              {/* Language Switcher (ES / EN) */}
              <div className="bg-surface-card rounded-xl px-4 py-3 border border-border-soft border-b-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-ocean-blue/60 flex items-center justify-center shrink-0">
                    <Languages className="w-4 h-4 text-ink" />
                  </div>
                  <span className="font-label text-label-lg text-ink">
                    {t('profile.language')}
                  </span>
                </div>

                <div
                  role="group"
                  aria-label={t('profile.language')}
                  className="bg-surface-subtle p-1 rounded-full border border-border-soft flex items-center gap-1 shrink-0"
                >
                  <button
                    type="button"
                    aria-pressed={languagePreference === 'auto'}
                    onClick={resetToAutoLanguage}
                    className={`px-3 py-1 rounded-full font-label text-label-sm transition-all ${
                      languagePreference === 'auto'
                        ? 'bg-mint-green text-ink border-b-2 border-mint-lip shadow-sm'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {t('profile.languageAuto')}
                  </button>
                  <button
                    type="button"
                    aria-pressed={languagePreference === 'es'}
                    onClick={() => setLanguage('es')}
                    className={`px-3 py-1 rounded-full font-label text-label-sm transition-all ${
                      languagePreference === 'es'
                        ? 'bg-soft-coral text-ink border-b-2 border-coral-lip shadow-sm'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    ES
                  </button>
                  <button
                    type="button"
                    aria-pressed={languagePreference === 'en'}
                    onClick={() => setLanguage('en')}
                    className={`px-3 py-1 rounded-full font-label text-label-sm transition-all ${
                      languagePreference === 'en'
                        ? 'bg-soft-coral text-ink border-b-2 border-coral-lip shadow-sm'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>

              {/* Chain Alerts Toggle */}
              <div className="bg-surface-card rounded-xl px-4 py-3 border border-border-soft border-b-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-coral-tint flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4 text-soft-coral" />
                  </div>
                  <span className="font-label text-label-lg text-ink">
                    {t('profile.chainAlerts')}
                  </span>
                </div>

                <ToggleSwitch
                  checked={chainAlertsEnabled}
                  label={t('profile.chainAlerts')}
                  onToggle={toggleChainAlerts}
                />
              </div>

              {/* Sounds & Haptics Toggle */}
              <div className="bg-surface-card rounded-xl px-4 py-3 border border-border-soft border-b-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-mint-pastel flex items-center justify-center shrink-0">
                      <Volume2 className="w-4 h-4 text-mint-lip" />
                    </div>
                    <span className="font-label text-label-lg text-ink">
                      {t('profile.soundsAndHaptics')}
                    </span>
                  </div>

                  <ToggleSwitch
                    checked={combinedSoundsHapticsOn}
                    label={t('profile.soundsAndHaptics')}
                    onToggle={handleToggleSoundsAndHaptics}
                  />
                </div>

                <div className="flex items-center gap-2 pl-11 flex-wrap">
                  <button
                    type="button"
                    aria-pressed={soundEnabled}
                    onClick={toggleSound}
                    className={`px-2.5 py-1 rounded-full font-label text-[11px] border transition-colors ${
                      soundEnabled
                        ? 'bg-mint-pastel border-mint-green text-ink'
                        : 'bg-surface-subtle border-border-soft text-ink-muted'
                    }`}
                  >
                    {t('profile.soundEffects')}:{' '}
                    {soundEnabled ? t('profile.statusOn') : t('profile.statusOff')}
                  </button>
                  <button
                    type="button"
                    aria-pressed={hapticsEnabled}
                    onClick={toggleHaptics}
                    className={`px-2.5 py-1 rounded-full font-label text-[11px] border transition-colors ${
                      hapticsEnabled
                        ? 'bg-mint-pastel border-mint-green text-ink'
                        : 'bg-surface-subtle border-border-soft text-ink-muted'
                    }`}
                  >
                    {t('profile.haptics')}:{' '}
                    {hapticsEnabled ? t('profile.statusOn') : t('profile.statusOff')}
                  </button>
                </div>
              </div>
            </section>

            {/* Account Actions & Mode */}
            <section
              aria-label="Account controls"
              className="w-full bg-surface-card rounded-xl p-4 border border-border-soft border-b-4 shadow-card flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-title text-title-sm text-ink">
                    {language === 'es' ? 'Cuenta' : 'Account'}
                  </span>
                  <Badge variant={mode === 'demo' ? 'yellow' : 'mint'}>
                    {mode === 'demo' ? t('common.demoMode') : t('common.liveMode')}
                  </Badge>
                </div>
                <span className="font-label text-label-sm text-ink-muted">
                  {isGuestSession
                    ? t('profile.guestBadge')
                    : authMode === 'oauth'
                      ? 'Google'
                      : 'Magic Link'}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {isGuestSession && (
                  <TactileButton
                    variant="coral"
                    size="sm"
                    onClick={openAuthModal}
                    className="flex-1 min-w-[140px]"
                  >
                    <LogIn className="w-4 h-4" />
                    {t('profile.signInSave')}
                  </TactileButton>
                )}

                {mode === 'demo' && (
                  <TactileButton
                    variant="yellow"
                    size="sm"
                    onClick={() => void resetDemo()}
                    className="flex-1 min-w-[140px]"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {t('profile.resetDemo')}
                  </TactileButton>
                )}

                <TactileButton
                  variant="subtle"
                  size="sm"
                  onClick={() => void signOut()}
                  className="flex-1 min-w-[120px]"
                >
                  <LogOut className="w-4 h-4" />
                  {t('profile.signOut')}
                </TactileButton>
              </div>
            </section>

            {/* Collapsible "Game Rules & Balance" Accordion reading live from getGameConfig() */}
            <section
              aria-label={
                language === 'es' ? 'Reglas y Balance del Juego' : 'Game Rules & Balance'
              }
              className="w-full bg-surface-card rounded-xl border border-border-soft border-b-4 shadow-card overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={rulesOpen}
                onClick={() => setRulesOpen((prev) => !prev)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-surface-subtle/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-yellow-tint border border-butter-yellow flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4 text-yellow-lip" />
                  </div>
                  <span className="font-title text-title-sm text-ink">
                    {language === 'es'
                      ? 'Reglas y Balance del Juego'
                      : 'Game Rules & Balance'}
                  </span>
                </div>
                {rulesOpen ? (
                  <ChevronUp className="w-5 h-5 text-ink-muted shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-ink-muted shrink-0" />
                )}
              </button>

              {rulesOpen && (
                <div className="px-4 pb-4 pt-1 border-t border-border-soft flex flex-col gap-3 text-body-sm font-body text-ink">
                  <TactileButton
                    type="button"
                    variant="coral"
                    size="sm"
                    fullWidth
                    onClick={() => openTutorial()}
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>{t('profile.viewTutorial')}</span>
                  </TactileButton>

                  {/* Scoring & Coins */}
                  <div className="bg-warm-cream rounded-lg p-3 border border-border-soft flex flex-col gap-1.5">
                    <h3 className="font-title text-title-sm text-ink">
                      {language === 'es' ? 'Puntos y Monedas' : 'Scoring & Coins'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[12px]">
                      <RuleRow
                        label={
                          language === 'es'
                            ? 'Pasar a amigo nuevo'
                            : 'Pass to new friend'
                        }
                        value={`+${cfg.points.passContactNew} ${t('common.pts')} • +${cfg.coins.passContactNew} ${t('common.coins')}`}
                      />
                      <RuleRow
                        label={
                          language === 'es'
                            ? 'Pasar a random nuevo'
                            : 'Pass to new random'
                        }
                        value={`+${cfg.points.passRandomNew} ${t('common.pts')} • +${cfg.coins.passRandomNew} ${t('common.coins')}`}
                      />
                      <RuleRow
                        label={
                          language === 'es'
                            ? 'Pase repetido en cadena'
                            : 'Repeat holder in chain'
                        }
                        value={`+${cfg.points.passRepeat} ${t('common.pts')} • +${cfg.coins.passRepeat} ${t('common.coins')}`}
                      />
                      <RuleRow
                        label={
                          language === 'es'
                            ? 'Alentar cadena (1/día)'
                            : 'Cheer chain (1/day)'
                        }
                        value={`+${cfg.points.cheerChain} ${t('common.pts')}`}
                      />
                      <RuleRow
                        label={
                          language === 'es'
                            ? 'Dejar morir eslabón'
                            : 'Expire in your hand'
                        }
                        value={`${cfg.points.expireHolderPenalty} ${t('common.pts')}`}
                        accent="text-terracotta-ink"
                      />
                      <RuleRow
                        label={
                          language === 'es'
                            ? 'Mal pase (emisor anterior)'
                            : 'Bad pass penalty (prev)'
                        }
                        value={`${cfg.points.expirePreviousHolderPenalty} ${t('common.pts')}`}
                        accent="text-terracotta-ink"
                      />
                    </div>
                  </div>

                  {/* Materials & Spawn Odds */}
                  <div className="bg-warm-cream rounded-lg p-3 border border-border-soft flex flex-col gap-1.5">
                    <h3 className="font-title text-title-sm text-ink">
                      {language === 'es'
                        ? 'Materiales, Duración y Spawn'
                        : 'Materials, Lifespan & Spawn'}
                    </h3>
                    <div className="grid grid-cols-1 gap-1.5 text-[12px]">
                      {MATERIAL_ORDER.map((matKey) => {
                        const rule = cfg.materials[matKey];
                        const meta = MATERIAL_METADATA[matKey];
                        return (
                          <div
                            key={matKey}
                            className="flex items-center justify-between gap-2 bg-surface-card px-2.5 py-1.5 rounded-lg border border-border-soft"
                          >
                            <div className="flex items-center gap-2">
                              <img
                                src={meta.assetUrl}
                                alt={meta.label[language]}
                                className="w-5 h-5 object-contain"
                              />
                              <span className="font-label text-ink">
                                {meta.label[language]}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                              {rule.durationHours}h • {rule.spawnWeight}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-[12px] text-ink-muted mt-1">
                      {language === 'es'
                        ? `Nuevo eslabón automático cada ${cfg.spawn.intervalMinutes} min (máximo ${cfg.spawn.maxHeldFromSpawn} en mano). Monedas iniciales: ${cfg.initialCoins}.`
                        : `Auto-spawn every ${cfg.spawn.intervalMinutes} min (max ${cfg.spawn.maxHeldFromSpawn} held). Starting balance: ${cfg.initialCoins} ${t('common.coins')}.`}
                    </p>
                  </div>

                  {/* Tactical Add-ons & Cooldowns */}
                  <div className="bg-warm-cream rounded-lg p-3 border border-border-soft flex flex-col gap-1 text-[12px]">
                    <h3 className="font-title text-title-sm text-ink mb-0.5">
                      {t('tray.addOns')}
                    </h3>
                    <RuleRow
                      label={
                        language === 'es'
                          ? `Extensión +${cfg.addons.lifeExtensionHours}h`
                          : `Life Extension +${cfg.addons.lifeExtensionHours}h`
                      }
                      value={`${cfg.addons.lifeExtensionCostCoins} ${t('common.coins')}`}
                    />
                    <RuleRow
                      label={
                        language === 'es'
                          ? `Escudo Boomerang (vuelve +${cfg.addons.boomerangReturnHours}h)`
                          : `Boomerang Shield (returns +${cfg.addons.boomerangReturnHours}h)`
                      }
                      value={`${cfg.addons.boomerangCostCoins} ${t('common.coins')}`}
                    />
                    <RuleRow
                      label={
                        language === 'es'
                          ? 'Alerta urgente de tiempo'
                          : 'Urgent low-time alert'
                      }
                      value={`< ${Math.round(cfg.lowTimeThresholdRatio * 100)}%`}
                    />
                    <RuleRow
                      label={
                        language === 'es'
                          ? 'Espera entre toques (Nudge)'
                          : 'Friend Nudge cooldown'
                      }
                      value={`${cfg.nudgeCooldownHours}h`}
                    />
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Edit Profile Modal */}
      {isEditOpen && user && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 p-0 sm:p-4"
          onClick={() => setIsEditOpen(false)}
        >
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-warm-cream rounded-t-xl sm:rounded-xl border border-border-soft border-b-4 shadow-card p-4 sm:p-5 max-h-[88vh] overflow-y-auto flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="edit-profile-title" className="font-headline text-headline-md text-ink">
                {t('profile.editProfile')}
              </h2>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setIsEditOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-card border border-border-soft flex items-center justify-center text-ink hover:bg-surface-subtle"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="bg-terracotta-tint border border-terracotta rounded-xl px-3 py-2 font-body text-[12px] text-terracotta-ink">
                {editError}
              </div>
            )}

            {/* Avatar Picker */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-ink-muted">
                Avatar
              </span>
              <div className="grid grid-cols-5 gap-2">
                {AVATAR_OPTIONS.map((url) => {
                  const selected = avatarUrl === url;
                  return (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setAvatarUrl(url)}
                      className={`p-1 rounded-full border-2 transition-transform ${
                        selected
                          ? 'border-soft-coral bg-coral-tint scale-105'
                          : 'border-border-soft bg-surface-card hover:scale-105'
                      }`}
                    >
                      <Avatar src={url} alt="Avatar option" size="sm" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Display Name */}
            <div className="flex flex-col gap-1">
              <label htmlFor="edit-display-name" className="font-label text-label-sm text-ink">
                {t('profile.displayNameLabel')}
              </label>
              <input
                id="edit-display-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full bg-surface-card text-ink font-body text-body-sm rounded-xl px-3.5 py-2.5 border border-border-soft focus:outline-none focus:ring-2 focus:ring-ink"
              />
            </div>

            {/* Username */}
            <div className="flex flex-col gap-1">
              <label htmlFor="edit-username" className="font-label text-label-sm text-ink">
                {t('profile.usernameLabel')}
              </label>
              <input
                id="edit-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-surface-card text-ink font-body text-body-sm rounded-xl px-3.5 py-2.5 border border-border-soft focus:outline-none focus:ring-2 focus:ring-ink"
              />
            </div>

            {/* Location + Auto-detect + Preset City Picker */}
            <div className="bg-surface-card rounded-xl p-3 border border-border-soft flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-title text-title-sm text-ink flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-soft-coral" />
                  {t('profile.cityLabel')} &amp; {t('profile.countryLabel')}
                </span>
                <TactileButton
                  type="button"
                  variant="mint"
                  size="sm"
                  disabled={detectingLoc}
                  onClick={() => void handleAutoDetectLocation()}
                  className="!rounded-full"
                >
                  <Compass className="w-3.5 h-3.5" />
                  {detectingLoc
                    ? t('common.loading')
                    : language === 'es'
                      ? 'Auto-detectar'
                      : 'Auto-detect'}
                </TactileButton>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <label htmlFor="edit-city" className="font-label text-[11px] text-ink-muted">
                    {t('profile.cityLabel')}
                  </label>
                  <input
                    id="edit-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full bg-warm-cream text-ink font-body text-body-sm rounded-lg px-3 py-2 border border-border-soft focus:outline-none focus:ring-2 focus:ring-ink"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="edit-country" className="font-label text-[11px] text-ink-muted">
                    {t('profile.countryLabel')}
                  </label>
                  <input
                    id="edit-country"
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full bg-warm-cream text-ink font-body text-body-sm rounded-lg px-3 py-2 border border-border-soft focus:outline-none focus:ring-2 focus:ring-ink"
                  />
                </div>
              </div>

              {/* Preset City Chips */}
              <div className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-ink-muted">
                  {language === 'es' ? 'Ciudades rápidas:' : 'Quick city picker:'}
                </span>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {PRESET_CITIES.map((preset) => {
                    const selected =
                      city.toLowerCase() === preset.city.toLowerCase() &&
                      countryCode.toUpperCase() === preset.countryCode;
                    return (
                      <button
                        key={`${preset.city}-${preset.countryCode}`}
                        type="button"
                        onClick={() => handleSelectPresetCity(preset)}
                        className={`px-2.5 py-1 rounded-full font-label text-[11px] border transition-colors ${
                          selected
                            ? 'bg-soft-coral border-coral-lip text-ink'
                            : 'bg-warm-cream border-border-soft text-ink-muted hover:text-ink'
                        }`}
                      >
                        {countryFlagEmoji(preset.countryCode)} {preset.city}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <TactileButton
                type="button"
                variant="subtle"
                size="md"
                onClick={() => setIsEditOpen(false)}
                className="flex-1"
              >
                {t('common.cancel')}
              </TactileButton>
              <TactileButton
                type="submit"
                variant="coral"
                size="md"
                disabled={savingProfile}
                className="flex-1"
              >
                {savingProfile ? t('common.loading') : t('profile.saveProfile')}
              </TactileButton>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}

function StatCard({
  value,
  label,
  icon,
}: {
  value: string;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="h-full bg-surface-card rounded-xl p-3 border border-border-soft border-b-4 shadow-[0_6px_16px_rgba(50,48,46,0.05)] flex flex-col items-center justify-center text-center gap-0.5">
      <div className="mb-0.5">{icon}</div>
      <span className="font-headline text-headline-md text-ink tabular-nums leading-tight">
        {value}
      </span>
      <span className="font-label text-[11px] sm:text-label-sm text-ink-muted leading-tight">
        {label}
      </span>
    </div>
  );
}

function ThreadSwatch({ item }: { item: CosmeticItem }) {
  const gradId = `thread-grad-${item.id}`;
  const isGradient = Boolean(item.gradientStops && item.gradientStops.length > 1);
  return (
    <svg viewBox="0 0 48 48" className="w-full h-full">
      {isGradient && (
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            {item.gradientStops!.map((stop, idx) => (
              <stop
                key={stop}
                offset={`${Math.round((idx / (item.gradientStops!.length - 1)) * 100)}%`}
                stopColor={stop}
              />
            ))}
          </linearGradient>
        </defs>
      )}
      <path
        d="M6 34 Q 24 8 42 22"
        fill="none"
        stroke={isGradient ? `url(#${gradId})` : item.colorValue || '#FF7E67'}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray="6 5"
      />
      <circle cx="6" cy="34" r="4" fill="#FFFFFF" stroke="#32302E" strokeWidth="2" />
      <circle cx="42" cy="22" r="4.5" fill="#FFD166" stroke="#32302E" strokeWidth="2" />
    </svg>
  );
}

function ToggleSwitch({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`w-12 h-7 rounded-full p-1 transition-colors border-b-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
        checked
          ? 'bg-mint-green border-mint-lip'
          : 'bg-surface-subtle border-border-soft'
      }`}
    >
      <span
        className={`block w-5 h-5 rounded-full bg-surface-card shadow-sm transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

function RuleRow({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 bg-surface-card px-2.5 py-1.5 rounded-lg border border-border-soft">
      <span className="text-ink-muted">{label}</span>
      <span className={`font-label tabular-nums ${accent || 'text-ink'}`}>{value}</span>
    </div>
  );
}
