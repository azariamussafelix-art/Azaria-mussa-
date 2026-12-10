import React, { useState } from 'react';
import { TRANSLATIONS } from '../i18n';
import type { Language, NavTab, UserAccount, UserProfile } from '../types';
import {
  Briefcase,
  CheckSquare,
  Crown,
  Gamepad2,
  Home,
  LayoutGrid,
  Megaphone,
  PlaySquare,
  Shield,
  Users,
  User,
  Wallet,
  ClipboardList,
  X,
} from 'lucide-react';

interface ShellLayoutProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  user: UserAccount | null;
  profile: UserProfile | null;
  onOpenAuth: () => void;
  children: React.ReactNode;
}

export const ShellLayout: React.FC<ShellLayoutProps> = ({
  language,
  onLanguageChange,
  activeTab,
  onTabChange,
  user,
  profile,
  onOpenAuth,
  children,
}) => {
  const t = TRANSLATIONS[language];
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const primaryTabs: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'jobs', label: t.nav.jobs, icon: Briefcase },
    { id: 'videos', label: t.nav.videos, icon: PlaySquare },
    { id: 'tasks', label: t.nav.tasks, icon: CheckSquare },
    { id: 'wallet', label: t.nav.wallet, icon: Wallet },
  ];

  const secondaryTabs: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'freelance', label: t.nav.freelance, icon: Briefcase },
    { id: 'surveys', label: t.nav.surveys, icon: ClipboardList },
    { id: 'ads', label: t.nav.ads, icon: Megaphone },
    { id: 'referrals', label: t.nav.referrals, icon: Users },
    { id: 'games', label: t.nav.games, icon: Gamepad2 },
    { id: 'vip', label: t.nav.vip, icon: Crown },
    { id: 'admin', label: t.nav.admin, icon: Shield },
  ];

  const handleSelectTab = (tab: NavTab) => {
    onTabChange(tab);
    setMobileDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#09090D] text-[#FAFAFA] pb-20 md:pb-12">
      {/* Desktop Top Bar — Strictly 3 zones separated by gap-8 */}
      <header className="hidden md:flex sticky top-0 z-40 h-16 items-center justify-between gap-8 px-6 lg:px-10 bg-[#09090D]/90 backdrop-blur-md border-b border-white/10">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => handleSelectTab('home')}
          className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-amber-400 transition-colors cursor-pointer"
        >
          MAX WORK
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav className="flex items-center gap-6 text-sm font-medium">
          {primaryTabs.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'text-white border-amber-400'
                    : 'text-zinc-400 border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => handleSelectTab('profile')}
              className="px-4 py-2 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {profile?.username || t.nav.profile}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 text-xs font-semibold text-black bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.auth.signIn}
            </button>
          )}
        </div>
      </header>

      {/* Mobile Compact Top Header (<= 15% sticky height combined with bottom bar) */}
      <header className="md:hidden sticky top-0 z-30 h-14 flex items-center justify-between px-4 bg-[#09090D]/95 backdrop-blur-md border-b border-white/10">
        <button
          type="button"
          onClick={() => handleSelectTab('home')}
          className="text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          MAX WORK
        </button>
        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Language"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as Language)}
            className="h-9 px-2 rounded-lg bg-[#111118] border border-white/15 text-xs font-medium text-zinc-200"
          >
            <option value="en">EN</option>
            <option value="pt">PT</option>
            <option value="ny">NY</option>
          </select>
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Open Workspace Menu"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-[#111118] border border-white/10 text-zinc-200"
          >
            <LayoutGrid className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Workspace Sub-navigation & Language Switcher (Below Header inside Content Flow) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-4">
        <div className="hidden md:flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {secondaryTabs.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-purple-600/20 text-purple-200 border border-purple-500/40'
                      : 'text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#111118] border border-white/10 rounded-lg shrink-0">
            {(['en', 'pt', 'ny'] as Language[]).map((lng) => (
              <button
                key={lng}
                type="button"
                onClick={() => onLanguageChange(lng)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  language === lng
                    ? 'bg-amber-400 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {lng.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6">{children}</main>

      {/* Mobile Fixed Bottom Navigation Bar — Home, Jobs, Videos, Tasks, Wallet, Profile */}
      <nav
        aria-label="Primary Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#09090D]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-6 items-center px-1"
      >
        {[
          ...primaryTabs,
          { id: 'profile' as NavTab, label: t.nav.profile, icon: User },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-amber-400' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight truncate max-w-[54px]">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Secondary Modules Sheet */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end">
          <div className="w-full bg-[#111118] border-t border-white/15 rounded-t-3xl p-6 pb-8">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-xs font-semibold text-amber-400">{t.slogan}</p>
                <h3 className="text-base font-bold text-white">MAX WORK Hub</h3>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 text-zinc-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {secondaryTabs.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`min-h-[48px] px-3.5 rounded-xl flex items-center gap-2.5 text-sm font-medium border transition-colors ${
                      active
                        ? 'bg-purple-600/25 border-purple-500 text-white'
                        : 'bg-[#09090D] border-white/10 text-zinc-300'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
            {!user && (
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  onOpenAuth();
                }}
                className="mt-4 w-full h-12 rounded-xl bg-amber-400 text-black font-semibold text-sm"
              >
                {t.auth.signIn} / {t.auth.register}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
