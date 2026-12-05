import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { MoroccanEmblem } from '../../components/MoroccanEmblem';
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
      className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col justify-between p-4 sm:p-6"
    >
      {/* Top Language Toggle Bar */}
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span>{t.authSecurityBadge}</span>
        </div>

        <div
          role="group"
          aria-label="Language switcher"
          dir="ltr"
          className="flex items-center bg-[#0B0F17] border border-slate-800 rounded-md p-0.5 shrink-0"
        >
          <button
            type="button"
            data-testid="login-lang-fr"
            onClick={() => onLanguageChange('fr')}
            aria-pressed={lang === 'fr'}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              lang === 'fr'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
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
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              lang === 'ar'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            العربية
          </button>
        </div>
      </div>

      {/* Centered Institutional Auth Card */}
      <main className="w-full max-w-md mx-auto my-8">
        <div className="bg-[#0B0F17] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <MoroccanEmblem size="lg" alt={t.brand} />
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-100 text-balance">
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
                placeholder="operateur@far.ma"
                className="w-full bg-[#07090E] border border-slate-700/80 rounded-md px-3 py-2 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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
                  className="w-full bg-[#07090E] border border-slate-700/80 rounded-md pl-3 pr-10 py-2 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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
                className="p-2.5 bg-rose-950/60 border border-rose-800/80 rounded-md text-xs text-rose-200 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              data-testid="auth-submit-btn"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-[#07090E] font-semibold text-sm rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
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

          <div className="pt-4 border-t border-slate-800/80 text-[11px] text-slate-400 leading-relaxed text-center">
            {t.authCapabilitiesNote}
          </div>
        </div>
      </main>

      <footer className="w-full max-w-5xl mx-auto text-center text-[11px] text-slate-500">
        {t.authFooterNotice}
      </footer>
    </div>
  );
};
