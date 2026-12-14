'use client';

import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Globe2, Mail, Sparkles, UserCheck, X } from 'lucide-react';
import { TactileButton } from '@/components/ui/TactileButton';
import { Badge } from '@/components/ui/Badge';
import { useGame } from '@/context/GameContext';
import { useI18n } from '@/i18n';

export function AuthModal() {
  const {
    isAuthModalOpen,
    closeAuthModal,
    mode,
    signInAsGuest,
    signInWithGoogle,
    signInWithMagicLink,
  } = useGame();
  const { t } = useI18n();

  const [email, setEmail] = useState('');
  const [magicSentMessage, setMagicSentMessage] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'guest' | 'google' | 'magic' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleClose = () => {
    setErrorMsg(null);
    setMagicSentMessage(null);
    closeAuthModal();
  };

  const handleGuestPlay = async () => {
    setBusyAction('guest');
    setErrorMsg(null);
    try {
      await signInAsGuest();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusyAction('google');
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleMagicSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim()) return;
    setBusyAction('magic');
    setErrorMsg(null);
    setMagicSentMessage(null);
    try {
      const res = await signInWithMagicLink(email.trim());
      if (res.sent) {
        setMagicSentMessage(res.message || t('auth.magicLinkSent'));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <AnimatePresence>
      {isAuthModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-ink/40"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative w-full max-w-md bg-warm-cream rounded-xl border-2 border-border-soft border-b-4 shadow-card p-6 z-10 max-h-[90dvh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={handleClose}
              aria-label={t('common.close')}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-surface-card border border-border-soft flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-full bg-coral-tint border-2 border-soft-coral flex items-center justify-center mb-3 shadow-sm">
                <Globe2 className="w-7 h-7 text-coral-lip" aria-hidden="true" />
              </div>

              <h2
                id="auth-modal-title"
                className="font-display text-headline-md text-ink"
              >
                {t('auth.title')}
              </h2>
              <p className="font-body text-body-sm text-ink-muted mt-1 max-w-xs">
                {t('auth.subtitle')}
              </p>
            </div>

            {mode === 'demo' && (
              <div className="mt-4 rounded-lg bg-yellow-tint border border-butter-yellow p-3 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-light-tertiary shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-left">
                  <Badge variant="yellow" className="mb-1">
                    {t('common.demoMode')}
                  </Badge>
                  <p className="font-body text-label-sm text-ink">
                    {t('auth.demoAuthNote')}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-col gap-3">
              {/* Instant 1-tap Guest Play */}
              <div className="rounded-lg bg-surface-card border border-border-soft p-3.5">
                <p className="font-label text-label-sm text-ink-muted mb-2 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-coral-lip" aria-hidden="true" />
                  {t('auth.guestTitle')}
                </p>
                <TactileButton
                  variant="coral"
                  size="md"
                  fullWidth
                  disabled={busyAction !== null}
                  onClick={() => void handleGuestPlay()}
                >
                  {busyAction === 'guest' ? t('common.loading') : t('auth.guestButton')}
                </TactileButton>
              </div>

              {/* Google OAuth */}
              <TactileButton
                variant="cream"
                size="md"
                fullWidth
                disabled={busyAction !== null}
                onClick={() => void handleGoogleSignIn()}
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
                  />
                  <path
                    fill="#34A853"
                    d="M3.3 7.5l3.2 2.3C7.4 7.7 9.5 6.1 12 6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 8.2 2.2 4.9 4.4 3.3 7.5z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M12 21.8c2.6 0 4.8-.9 6.4-2.4l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5C4.8 19.5 8.1 21.8 12 21.8z"
                  />
                  <path
                    fill="#4285F4"
                    d="M21.4 12.2c0-.7-.1-1.3-.2-2H12v3.9h5.4c-.3 1.4-1.1 2.5-2 3.2l3 2.5c1.8-1.6 3-4.1 3-7.6z"
                  />
                </svg>
                <span>
                  {busyAction === 'google' ? t('common.loading') : t('auth.googleButton')}
                </span>
              </TactileButton>

              {/* Magic Link Email */}
              <form
                onSubmit={(e) => void handleMagicSubmit(e)}
                className="rounded-lg bg-surface-card border border-border-soft p-3.5 flex flex-col gap-2.5"
              >
                <label
                  htmlFor="magic-link-email"
                  className="font-label text-label-sm text-ink-muted flex items-center gap-1.5"
                >
                  <Mail className="w-4 h-4 text-mint-lip" aria-hidden="true" />
                  {t('auth.magicLinkLabel')}
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="magic-link-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('auth.magicLinkPlaceholder')}
                    className="flex-1 min-w-0 rounded-lg border-2 border-border-soft bg-warm-cream px-3 py-2 font-body text-body-sm text-ink placeholder:text-ink-muted/60 focus:outline-none focus:border-mint-green"
                  />
                  <TactileButton
                    type="submit"
                    variant="mint"
                    size="sm"
                    disabled={busyAction !== null || !email.trim()}
                    className="shrink-0"
                  >
                    {t('auth.magicLinkButton')}
                  </TactileButton>
                </div>

                {magicSentMessage && (
                  <p className="font-body text-label-sm text-light-secondary bg-mint-pastel rounded-sm px-2.5 py-1.5">
                    {magicSentMessage}
                  </p>
                )}
              </form>

              {errorMsg && (
                <p className="font-body text-label-sm text-terracotta-ink bg-terracotta-tint border border-terracotta/40 rounded-sm px-3 py-2">
                  {errorMsg}
                </p>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default AuthModal;
