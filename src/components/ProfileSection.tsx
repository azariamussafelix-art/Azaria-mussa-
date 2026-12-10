import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import { COUNTRIES, TRANSLATIONS } from '../i18n';
import type { Language, NotificationItem, UserAccount, UserProfile } from '../types';
import { Bell, LogOut, MailCheck, ShieldCheck, User } from 'lucide-react';

interface ProfileSectionProps {
  language: Language;
  token: string | null;
  user: UserAccount | null;
  profile: UserProfile | null;
  notifications: NotificationItem[];
  onRequireAuth: () => void;
  onUpdated: (user: UserAccount, profile: UserProfile) => void;
  onLogout: () => void;
}

export const ProfileSection: React.FC<ProfileSectionProps> = ({
  language,
  token,
  user,
  profile,
  notifications,
  onRequireAuth,
  onUpdated,
  onLogout,
}) => {
  const t = TRANSLATIONS[language];
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [country, setCountry] = useState(profile?.country || 'Mozambique');
  const [prefLang, setPrefLang] = useState<Language>(profile?.language || language);
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [skillsText, setSkillsText] = useState((profile?.skills || []).join(', '));
  const [verifyCode, setVerifyCode] = useState('');
  const [previewVerifyNote, setPreviewVerifyNote] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setCountry(profile.country || 'Mozambique');
      setPrefLang(profile.language || language);
      setAvatarUrl(profile.avatar_url || '');
      setBio(profile.bio || '');
      setSkillsText((profile.skills || []).join(', '));
    }
  }, [profile, language]);

  if (!user || !profile) {
    return (
      <div className="bg-[#111118] border border-white/10 rounded-2xl p-8 text-center space-y-4">
        <User className="w-8 h-8 text-amber-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">{t.nav.profile}</h2>
        <p className="text-sm text-zinc-400 max-w-md mx-auto">
          Sign in or register to view your unique MAX WORK ID, verify your email, and customize your international work profile.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer"
        >
          {t.auth.signIn} / {t.auth.register}
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiFetch<{ user: UserAccount; profile: UserProfile }>(
        '/api/profile',
        {
          method: 'PATCH',
          body: JSON.stringify({
            fullName,
            country,
            language: prefLang,
            avatarUrl,
            bio,
            skills,
          }),
        },
        token
      );
      onUpdated(res.user, res.profile);
      setStatusMsg('Profile updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleRequestVerifyCode = async () => {
    if (!token) return;
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ message: string; previewCode?: string }>(
        '/api/auth/verify-email/request',
        { method: 'POST' },
        token
      );
      setPreviewVerifyNote(
        res.previewCode ? `${res.message} ${res.previewCode}` : res.message
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to request code');
    }
  };

  const handleConfirmVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ user: UserAccount; profile: UserProfile }>(
        '/api/auth/verify-email/confirm',
        {
          method: 'POST',
          body: JSON.stringify({ code: verifyCode }),
        },
        token
      );
      onUpdated(res.user, res.profile);
      setPreviewVerifyNote(null);
      setStatusMsg('Email verified successfully.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#111118] border border-white/10 rounded-2xl p-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#09090D] border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.username}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xl font-bold text-amber-400">
                {profile.username.slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
          <div>
            <p className="text-xs font-mono text-amber-400">
              {user.unique_user_id} · @{profile.username}
            </p>
            <h1 className="text-xl font-bold text-white">{profile.full_name}</h1>
            <p className="text-xs text-zinc-400">
              {user.email} · {profile.country} · Role: {user.role}
              {user.auth_provider === 'google'
                ? ' · Google Account'
                : user.auth_provider === 'password_and_google'
                  ? ' · Google & Email'
                  : ' · Email & Password'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="px-4 py-2 rounded-xl border border-white/15 hover:border-red-400/60 text-xs font-semibold text-zinc-300 hover:text-white flex items-center gap-2 self-start cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{t.auth.signOut}</span>
        </button>
      </div>

      {errorMsg && <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">{errorMsg}</div>}
      {statusMsg && <div className="p-3 rounded-xl bg-purple-950/60 border border-purple-500/40 text-xs text-purple-100">{statusMsg}</div>}

      {/* Email Verification */}
      <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {user.email_verified === 1 ? (
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            ) : (
              <MailCheck className="w-5 h-5 text-amber-400" />
            )}
            <h2 className="text-base font-bold text-white">
              {user.email_verified === 1 ? t.auth.verifiedBadge : t.auth.verifyEmail}
            </h2>
          </div>
          {user.email_verified === 0 && (
            <button
              type="button"
              onClick={() => void handleRequestVerifyCode()}
              className="px-4 py-2 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer"
            >
              Generate Verification Code
            </button>
          )}
        </div>
        {user.email_verified === 0 && (
          <>
            <p className="text-xs text-zinc-400">{t.auth.unverifiedNotice}</p>
            {previewVerifyNote && (
              <p className="p-3 rounded-xl bg-[#09090D] border border-purple-500/40 text-xs font-mono text-purple-200">
                {previewVerifyNote}
              </p>
            )}
            <form onSubmit={handleConfirmVerify} className="flex flex-wrap gap-2.5 pt-1">
              <input
                required
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="6-digit code"
                className="h-10 px-3 rounded-xl bg-[#09090D] border border-white/15 text-xs font-mono text-white"
              />
              <button type="submit" className="h-10 px-4 rounded-xl bg-purple-600 text-white text-xs font-semibold cursor-pointer">
                Confirm Code
              </button>
            </form>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSaveProfile} className="lg:col-span-7 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white">Edit Profile & Localization</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-300 mb-1.5">{t.auth.fullName}</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-300 mb-1.5">{t.auth.country}</label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c} className="bg-[#111118]">
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-300 mb-1.5">{t.auth.language}</label>
              <select
                value={prefLang}
                onChange={(e) => setPrefLang(e.target.value as Language)}
                className="w-full h-11 px-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
              >
                <option value="en">English</option>
                <option value="pt">Português</option>
                <option value="ny">Chichewa</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-zinc-300 mb-1.5">Profile Picture URL</label>
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-300 mb-1.5">Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-300 mb-1.5">Skills (comma separated)</label>
            <input
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="Translation, Video Editing, QA Testing"
              className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
            />
          </div>

          <button type="submit" className="px-5 py-2.5 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer">
            {t.common.save}
          </button>
        </form>

        <div className="lg:col-span-5 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Notifications</h2>
            <Bell className="w-4 h-4 text-purple-400" />
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-zinc-400">No notifications yet.</p>
          ) : (
            <div className="divide-y divide-white/10">
              {notifications.map((n) => (
                <div key={n.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm font-semibold text-white">{n.title}</p>
                  <p className="text-xs text-zinc-400 mt-0.5">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
