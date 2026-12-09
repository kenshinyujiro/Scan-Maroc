import React, { useState } from 'react';
import { AlertCircle, Download, Eye, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { MoroccanEmblem } from '../../components/MoroccanEmblem';
import { AndroidInstallModal } from '../../components/PWAInstallButton';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { TRANSLATIONS } from '../../i18n/translations';
import { authApi, type AuthUser } from '../../services/apiClient';
import type { Language } from '../../types/geospatial';

interface LoginScreenProps {
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  onAuthenticated: (user: AuthUser) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  lang,
  onLanguageChange,
  onAuthenticated,
}) => {
  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const pwaInstall = usePWAInstall();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg(t.authMissingFields);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await authApi.login(email.trim(), password);
      if (res.authenticated && res.user) {
        onAuthenticated(res.user);
      } else {
        setErrorMsg(t.authInvalidCredentials);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.authInvalidCredentials);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      data-testid="login-screen"
      className="relative min-h-screen tactical-grid-bg text-slate-100 flex flex-col justify-between p-4 sm:p-6"
    >
      {/* Sovereign top gold hairline */}
      <div aria-hidden="true" className="fixed inset-x-0 top-0 h-px gold-hairline pointer-events-none" />

      {/* Top Institutional Bar */}
      <header className="w-full max-w-6xl mx-auto flex items-center justify-between gap-4 pt-1">
        <div className="flex items-center gap-2.5 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-[#D4A43A] shrink-0" aria-hidden="true" />
          <span className="tracking-wide">{t.authSecurityBadge}</span>
        </div>

        <div
          role="group"
          aria-label="Language switcher"
          dir="ltr"
          className="flex items-center bg-[#0A0E15] border border-[#1E2A3D] rounded-sm p-0.5 shrink-0"
        >
          <button
            type="button"
            data-testid="login-lang-fr"
            onClick={() => onLanguageChange('fr')}
            aria-pressed={lang === 'fr'}
            className={`px-2.5 py-1 text-xs font-medium rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
              lang === 'fr'
                ? 'bg-[#D4A43A]/18 text-[#F0CC73] border border-[#D4A43A]/55'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Français
          </button>
          <button
            type="button"
            data-testid="login-lang-ar"
            onClick={() => onLanguageChange('ar')}
            aria-pressed={lang === 'ar'}
            className={`px-2.5 py-1 text-xs font-medium rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
              lang === 'ar'
                ? 'bg-[#D4A43A]/18 text-[#F0CC73] border border-[#D4A43A]/55'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            العربية
          </button>
        </div>
      </header>

      {/* Centered Sovereign Authentication Console */}
      <main className="w-full max-w-[440px] mx-auto my-8">
        <div className="relative bg-[#0A0E15]/95 border border-[#1E2A3D] rounded-sm p-7 sm:p-9 space-y-6 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
          {/* Corner optical registration brackets */}
          <span aria-hidden="true" className="pointer-events-none absolute -top-px -left-px w-4 h-4 border-t-2 border-l-2 border-[#D4A43A]/75" />
          <span aria-hidden="true" className="pointer-events-none absolute -top-px -right-px w-4 h-4 border-t-2 border-r-2 border-[#D4A43A]/75" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -left-px w-4 h-4 border-b-2 border-l-2 border-[#D4A43A]/75" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -right-px w-4 h-4 border-b-2 border-r-2 border-[#D4A43A]/75" />

          <div className="flex flex-col items-center text-center space-y-4">
            <MoroccanEmblem size="lg" alt={t.brand} />

            <div className="w-24 h-px gold-hairline" aria-hidden="true" />

            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-wide text-slate-50 text-balance">
                {t.brand}
              </h1>
              <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
                {t.authSubtitle}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300">
                {t.authEmailLabel}
              </label>
              <input
                id="auth-email"
                data-testid="auth-email-input"
                type="email"
                dir="ltr"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="operateur@atlas.ma"
                className="w-full bg-[#05070B] border border-[#223047] rounded-sm px-3.5 py-2.5 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus-visible:outline-none focus-visible:border-[#D4A43A] focus-visible:ring-1 focus-visible:ring-[#D4A43A] transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300">
                {t.authPasswordLabel}
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  data-testid="auth-password-input"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="••••••••••"
                  className="w-full bg-[#05070B] border border-[#223047] rounded-sm pl-3.5 pr-10 py-2.5 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus-visible:outline-none focus-visible:border-[#D4A43A] focus-visible:ring-1 focus-visible:ring-[#D4A43A] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t.authHidePassword : t.authShowPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                data-testid="auth-error-banner"
                className="p-2.5 bg-rose-950/60 border border-rose-800/80 rounded-sm text-xs text-rose-200 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              data-testid="auth-submit-btn"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-[#D4A43A] hover:bg-[#E1B44D] disabled:bg-slate-800 disabled:text-slate-500 text-[#05070B] font-semibold text-sm rounded-sm transition-colors flex items-center justify-center gap-2 cursor-pointer tracking-wide"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>{t.authSigningIn}</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>{t.authSignInBtn}</span>
                </>
              )}
            </button>
          </form>

          {!pwaInstall.isInstalled && (
            <button
              type="button"
              data-testid="login-install-android-btn"
              onClick={() => setInstallModalOpen(true)}
              className="w-full py-2 px-3 bg-[#121008] hover:bg-[#1C170B] border border-[#D4A43A]/50 text-[#F0CC73] text-xs font-semibold rounded-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isRtl
                  ? 'تحميل وتثبيت التطبيق على الهاتف (Android / iOS)'
                  : 'Télécharger l’application sur téléphone (Android / iOS)'}
              </span>
            </button>
          )}

          <div className="pt-4 border-t border-[#1A2333] text-[11px] text-slate-400 leading-relaxed text-center">
            {t.authCapabilitiesNote}
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto text-center text-[11px] text-slate-500 pb-1">
        {t.authFooterNotice}
      </footer>

      <AndroidInstallModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        lang={lang}
        isIOS={pwaInstall.isIOS}
        isInstallable={pwaInstall.isInstallable}
        onTriggerNativeInstall={pwaInstall.install}
      />
    </div>
  );
};
