'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Globe,
  Hourglass,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { TactileButton } from '@/components/ui/TactileButton';
import { getGameConfig, MATERIAL_METADATA } from '@/config/gameConfig';
import { TUTORIAL_SEEN_KEY, useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';
import { playTap } from '@/lib/audio';
import { hapticImpact } from '@/lib/native';
import type { MaterialType } from '@/types/game';

const MATERIAL_ORDER: MaterialType[] = ['wood', 'iron', 'platinum', 'gold', 'diamond'];

export function OnboardingTutorialModal() {
  const pathname = usePathname();
  const {
    isTutorialOpen,
    openTutorial,
    closeTutorial,
    loading,
    soundEnabled,
    hapticsEnabled,
  } = useGame();
  const { t } = useI18n();
  const cfg = getGameConfig();

  const [step, setStep] = useState(0);
  const autoCheckedRef = useRef(false);

  // Auto-open once for first-time visitors on the home map after initial load
  useEffect(() => {
    if (loading || autoCheckedRef.current) return;
    if (pathname !== '/') return;
    autoCheckedRef.current = true;
    try {
      const seen = window.localStorage.getItem(TUTORIAL_SEEN_KEY);
      if (seen !== 'true') {
        openTutorial(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [loading, openTutorial, pathname]);

  // Reset to step 0 whenever modal opens
  useEffect(() => {
    if (isTutorialOpen) {
      setStep(0);
    }
  }, [isTutorialOpen]);

  // Escape key dismisses tutorial
  useEffect(() => {
    if (!isTutorialOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeTutorial();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeTutorial, isTutorialOpen]);

  const totalSteps = 3;

  const goStep = (next: number) => {
    playTap(soundEnabled);
    void hapticImpact('light', hapticsEnabled);
    setStep(Math.max(0, Math.min(totalSteps - 1, next)));
  };

  return (
    <AnimatePresence>
      {isTutorialOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tutorial-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closeTutorial}
            className="fixed inset-0 bg-ink/45 backdrop-blur-[2px]"
          />

          {/* Main 3-part Responsive Modal Card */}
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative z-10 w-full max-w-md max-h-[calc(100dvh-20px)] sm:max-h-[min(calc(100dvh-32px),660px)] overflow-hidden rounded-t-[28px] sm:rounded-[28px] bg-warm-cream border border-border-soft shadow-card flex flex-col"
          >
            {/* Fixed Header */}
            <header className="shrink-0 flex items-center justify-between gap-2 px-4 pt-3.5 pb-2 sm:px-5 sm:pt-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-coral-tint border border-soft-coral/50 px-3 py-1 font-label text-label-sm text-terracotta-ink">
                <Sparkles className="w-3.5 h-3.5 text-coral-lip" aria-hidden="true" />
                {t('tutorial.stepCounter', { step: step + 1, total: totalSteps })}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeTutorial}
                  className="font-label text-label-sm text-ink-muted hover:text-ink px-2 py-1 rounded-full hover:bg-surface-subtle transition-colors"
                >
                  {t('tutorial.skip')}
                </button>
                <button
                  type="button"
                  onClick={closeTutorial}
                  aria-label={t('common.close')}
                  className="w-9 h-9 rounded-full bg-surface-card border border-border-soft border-b-2 flex items-center justify-center text-ink hover:bg-surface-subtle active:translate-y-0.5 transition-all"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* Scrollable Middle Step Content */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-2">
              {step === 0 && (
                <div className="flex flex-col gap-3">
                  <div className="rounded-xl bg-surface-card border border-border-soft border-b-4 p-4 flex flex-col items-center text-center gap-2.5 shadow-sm">
                    <div className="w-14 h-14 rounded-full bg-coral-tint border-2 border-soft-coral flex items-center justify-center shadow-sm">
                      <Sparkles className="w-7 h-7 text-coral-lip" aria-hidden="true" />
                    </div>
                    <h2
                      id="tutorial-modal-title"
                      className="font-headline text-headline-md text-ink"
                    >
                      {t('tutorial.step1Title')}
                    </h2>
                    <p className="font-body text-body-sm text-ink-muted leading-relaxed">
                      {t('tutorial.step1Body')}
                    </p>
                  </div>

                  <div className="rounded-xl bg-surface-card border border-border-soft p-3.5 flex flex-col gap-2">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-soft-coral shrink-0" aria-hidden="true" />
                      <h3 className="font-title text-title-sm text-ink">
                        {t('tutorial.step1RarityTitle')}
                      </h3>
                    </div>
                    <p className="font-body text-label-sm text-ink-muted leading-snug">
                      {t('tutorial.step1RarityDesc')}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {MATERIAL_ORDER.map((mat) => {
                        const meta = MATERIAL_METADATA[mat];
                        const hours = cfg.materials[mat].durationHours;
                        return (
                          <span
                            key={mat}
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 border border-border-soft/80 font-label text-[11px] ${meta.badgeBgClass} ${meta.badgeTextClass}`}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: meta.accentHex }}
                              aria-hidden="true"
                            />
                            <span>
                              {t(`materials.${mat}`)} ({hours}
                              {t('common.hours')})
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="flex flex-col gap-3">
                  <div className="rounded-xl bg-terracotta-tint/65 border border-terracotta/50 border-b-4 p-4 flex flex-col items-center text-center gap-2 shadow-sm">
                    <div className="w-14 h-14 rounded-full bg-surface-card border-2 border-terracotta flex items-center justify-center shadow-sm">
                      <Clock className="w-7 h-7 text-terracotta" aria-hidden="true" />
                    </div>
                    <h2
                      id="tutorial-modal-title"
                      className="font-headline text-headline-md text-ink"
                    >
                      {t('tutorial.step2Title')}
                    </h2>
                    <p className="font-body text-body-sm text-ink leading-relaxed">
                      {t('tutorial.step2Body', {
                        penalty: cfg.points.expireHolderPenalty,
                      })}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="rounded-xl bg-yellow-tint border border-butter-yellow border-b-4 p-3 flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-surface-card border border-butter-yellow flex items-center justify-center shrink-0">
                        <Hourglass className="w-4 h-4 text-yellow-lip" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-title text-title-sm text-ink leading-tight">
                          {t('tutorial.step2ExtendTitle', {
                            hours: cfg.addons.lifeExtensionHours,
                            cost: cfg.addons.lifeExtensionCostCoins,
                          })}
                        </h3>
                        <p className="font-body text-label-sm text-ink-muted mt-0.5 leading-snug">
                          {t('tutorial.step2ExtendBody', {
                            hours: cfg.addons.lifeExtensionHours,
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-mint-pastel border border-mint-green border-b-4 p-3 flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-surface-card border border-mint-green flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4 text-light-secondary" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-title text-title-sm text-ink leading-tight">
                          {t('tutorial.step2BoomerangTitle', {
                            cost: cfg.addons.boomerangCostCoins,
                          })}
                        </h3>
                        <p className="font-body text-label-sm text-ink-muted mt-0.5 leading-snug">
                          {t('tutorial.step2BoomerangBody', {
                            hours: cfg.addons.boomerangReturnHours,
                          })}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="flex flex-col gap-3">
                  <div className="rounded-xl bg-surface-card border border-border-soft border-b-4 p-4 flex flex-col items-center text-center gap-2 shadow-sm">
                    <div className="w-14 h-14 rounded-full bg-mint-pastel border-2 border-mint-green flex items-center justify-center shadow-sm">
                      <Globe className="w-7 h-7 text-light-secondary" aria-hidden="true" />
                    </div>
                    <h2
                      id="tutorial-modal-title"
                      className="font-headline text-headline-md text-ink"
                    >
                      {t('tutorial.step3Title')}
                    </h2>
                    <p className="font-body text-body-sm text-ink-muted leading-relaxed">
                      {t('tutorial.step3Body')}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="rounded-xl bg-mint-pastel border border-mint-green border-b-4 p-3 flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-surface-card border border-mint-green flex items-center justify-center shrink-0">
                        <UserPlus className="w-4 h-4 text-light-secondary" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-title text-title-sm text-ink leading-tight">
                          {t('tutorial.step3FriendTitle', {
                            pts: cfg.points.passContactNew,
                          })}
                        </h3>
                        <p className="font-body text-label-sm text-ink-muted mt-0.5 leading-snug">
                          {t('tutorial.step3FriendBody')}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-coral-tint border border-soft-coral border-b-4 p-3 flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-surface-card border border-soft-coral flex items-center justify-center shrink-0">
                        <Globe className="w-4 h-4 text-coral-lip" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-title text-title-sm text-ink leading-tight">
                          {t('tutorial.step3RandomTitle', {
                            pts: cfg.points.passRandomNew,
                          })}
                        </h3>
                        <p className="font-body text-label-sm text-ink-muted mt-0.5 leading-snug">
                          {t('tutorial.step3RandomBody')}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Fixed Bottom Controls */}
            <footer className="shrink-0 px-4 sm:px-5 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom,16px))] sm:pb-4 bg-warm-cream border-t border-border-soft/60 flex flex-col gap-2.5">
              {/* Step Dots */}
              <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
                {Array.from({ length: totalSteps }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goStep(idx)}
                    aria-label={t('tutorial.stepCounter', {
                      step: idx + 1,
                      total: totalSteps,
                    })}
                    className={`h-2 rounded-full transition-all ${
                      idx === step
                        ? 'w-5 bg-soft-coral'
                        : 'w-2 bg-border-soft hover:bg-ink-muted/40'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                {step > 0 && (
                  <TactileButton
                    type="button"
                    variant="cream"
                    size="md"
                    onClick={() => goStep(step - 1)}
                    className="flex items-center justify-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>{t('tutorial.back')}</span>
                  </TactileButton>
                )}

                {step < totalSteps - 1 ? (
                  <TactileButton
                    type="button"
                    variant="coral"
                    size="md"
                    fullWidth
                    onClick={() => goStep(step + 1)}
                    className="flex items-center justify-center gap-1.5"
                  >
                    <span>{t('tutorial.next')}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </TactileButton>
                ) : (
                  <TactileButton
                    type="button"
                    variant="mint"
                    size="md"
                    fullWidth
                    onClick={() => {
                      playTap(soundEnabled);
                      void hapticImpact('medium', hapticsEnabled);
                      closeTutorial();
                    }}
                    className="flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>{t('tutorial.play')}</span>
                  </TactileButton>
                )}
              </div>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default OnboardingTutorialModal;
