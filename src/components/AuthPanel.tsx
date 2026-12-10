import React, { useState } from 'react';
import { apiFetch } from '../api';
import { COUNTRIES, TRANSLATIONS } from '../i18n';
import { signInWithGooglePopup } from '../lib/firebaseAuth';
import type { Language, UserAccount, UserProfile, WalletRecord } from '../types';
import { ArrowRight, KeyRound, MailCheck, ShieldCheck } from 'lucide-react';

interface AuthPanelProps {
  language: Language;
  initialMode?: 'login' | 'register' | 'forgot';
  initialReferralCode?: string;
  onSuccess: (payload: {
    token: string;
    user: UserAccount;
    profile: UserProfile;
    wallet: WalletRecord;
    notice?: string;
  }) => void;
  onCancel?: () => void;
}

export const AuthPanel: React.FC<AuthPanelProps> = ({
  language,
  initialMode = 'login',
  initialReferralCode = '',
  onSuccess,
  onCancel,
}) => {
  const t = TRANSLATIONS[language];
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [country, setCountry] = useState('Mozambique');
  const [prefLang, setPrefLang] = useState<Language>(language);
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleGoogleAuth = async () => {
    setError(null);
    setInfoMessage(null);
    setGoogleLoading(true);
    try {
      const { idToken } = await signInWithGooglePopup();
      const res = await apiFetch<{
        token: string;
        isNewUser?: boolean;
        notice?: string;
        user: UserAccount;
        profile: UserProfile;
        wallet: WalletRecord;
      }>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({
          idToken,
          country,
          language: prefLang,
          referralCode,
        }),
      });
      onSuccess({
        token: res.token,
        user: res.user,
        profile: res.profile,
        wallet: res.wallet,
        notice: res.notice,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google authentication failed');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiFetch<{
          token: string;
          user: UserAccount;
          profile: UserProfile;
          wallet: WalletRecord;
        }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier, password }),
        });
        onSuccess({ token: res.token, user: res.user, profile: res.profile, wallet: res.wallet });
      } else if (mode === 'register') {
        const res = await apiFetch<{
          token: string;
          user: UserAccount;
          profile: UserProfile;
          wallet: WalletRecord;
          emailVerificationNotice?: string;
        }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email,
            username,
            fullName,
            password,
            country,
            language: prefLang,
            referralCode,
          }),
        });
        onSuccess({
          token: res.token,
          user: res.user,
          profile: res.profile,
          wallet: res.wallet,
          notice: res.emailVerificationNotice,
        });
      } else {
        const res = await apiFetch<{ ok: boolean; message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setInfoMessage(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 sm:p-8 max-w-lg w-full mx-auto">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-medium tracking-wider text-amber-400 mb-1">{t.slogan}</p>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            {mode === 'login' ? t.auth.signIn : mode === 'register' ? t.auth.register : t.auth.forgotPassword}
          </h2>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-xs text-zinc-400 hover:text-white px-3 py-1.5 border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {t.common.cancel}
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#09090D] border border-white/10 rounded-xl mb-6">
        <button
          type="button"
          onClick={() => { setMode('login'); setError(null); setInfoMessage(null); }}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'login' ? 'bg-purple-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          {t.auth.signIn}
        </button>
        <button
          type="button"
          onClick={() => { setMode('register'); setError(null); setInfoMessage(null); }}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'register' ? 'bg-purple-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          {t.auth.register}
        </button>
        <button
          type="button"
          onClick={() => { setMode('forgot'); setError(null); setInfoMessage(null); }}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'forgot' ? 'bg-purple-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          {t.auth.forgotPassword}
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">
          {error}
        </div>
      )}
      {infoMessage && (
        <div className="mb-4 p-3 rounded-xl bg-purple-950/50 border border-purple-500/40 text-xs text-purple-100">
          {infoMessage}
        </div>
      )}

      {mode !== 'forgot' && (
        <div className="mb-5 space-y-3">
          <button
            type="button"
            onClick={() => void handleGoogleAuth()}
            disabled={googleLoading || loading}
            className="w-full h-12 px-4 rounded-xl bg-white hover:bg-zinc-100 active:bg-zinc-200 text-[#1F1F1F] font-semibold text-sm flex items-center justify-center gap-3 border border-zinc-300 shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>{googleLoading ? t.common.loading : t.auth.continueWithGoogle}</span>
          </button>

          {mode === 'register' && (
            <p className="text-[11px] text-zinc-400 text-center leading-relaxed">
              {t.auth.googleAutoProfileNote}
            </p>
          )}

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-white/10" />
            <span className="shrink-0 px-3 text-[11px] font-medium text-zinc-400">
              {t.auth.orUseEmailPassword}
            </span>
            <div className="flex-grow border-t border-white/10" />
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'login' && (
          <>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                {t.auth.email} / {t.auth.username}
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com or username"
                className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-purple-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">{t.auth.password}</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-purple-500"
              />
            </div>
          </>
        )}

        {mode === 'register' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">{t.auth.username}</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="azaria_m"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">{t.auth.fullName}</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Azaria Felix"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">{t.auth.email}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">{t.auth.password}</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-purple-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">{t.auth.country}</label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white focus:outline-none focus:border-purple-500"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c} className="bg-[#111118] text-white">
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">{t.auth.language}</label>
                <select
                  value={prefLang}
                  onChange={(e) => setPrefLang(e.target.value as Language)}
                  className="w-full h-11 px-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="en" className="bg-[#111118]">English</option>
                  <option value="pt" className="bg-[#11118]">Português</option>
                  <option value="ny" className="bg-[#11118]">Chichewa</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">{t.auth.referralOptional}</label>
              <input
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                placeholder="MWXXXX"
                className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-purple-500"
              />
            </div>
          </>
        )}

        {mode === 'forgot' && (
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">{t.auth.email}</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-purple-500"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-xl bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-500 hover:to-purple-600 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50"
        >
          {mode === 'login' ? (
            <>
              <KeyRound className="w-4 h-4" />
              <span>{loading ? t.common.loading : t.auth.signIn}</span>
            </>
          ) : mode === 'register' ? (
            <>
              <ShieldCheck className="w-4 h-4" />
              <span>{loading ? t.common.loading : t.auth.createAccount}</span>
            </>
          ) : (
            <>
              <MailCheck className="w-4 h-4" />
              <span>{loading ? t.common.loading : t.auth.sendReset}</span>
            </>
          )}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
