import React from 'react';
import { TRANSLATIONS } from '../i18n';
import type {
  CampaignItem,
  JobPosting,
  Language,
  NavTab,
  UserAccount,
  UserProfile,
  WalletRecord,
  WorkTask,
} from '../types';
import { ArrowUpRight, Briefcase, CheckCircle2, Play, Users, Wallet } from 'lucide-react';

interface HomeDashboardProps {
  language: Language;
  user: UserAccount | null;
  profile: UserProfile | null;
  wallet: WalletRecord | null;
  userStats: {
    completedTasks: number;
    referralsTotal: number;
    referralsQualified: number;
    referralsPending: number;
  };
  latestJobs: JobPosting[];
  featuredCampaigns: CampaignItem[];
  dailyTasks: WorkTask[];
  onNavigate: (tab: NavTab) => void;
  onOpenAuth: () => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  language,
  user,
  profile,
  wallet,
  userStats,
  latestJobs,
  featuredCampaigns,
  dailyTasks,
  onNavigate,
  onOpenAuth,
}) => {
  const t = TRANSLATIONS[language];

  const available = wallet?.available_balance ?? 0;
  const total = wallet?.total_earnings ?? 0;
  const pending = wallet?.pending_balance ?? 0;

  return (
    <div className="space-y-8">
      {/* Hero Split — Focal Anchor with Brand Backdrop */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-[#111118] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-amber-400 mb-3">
              {t.slogan} · {profile ? `${profile.country} · ${user?.unique_user_id}` : 'Mozambique & International'}
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight max-w-2xl [text-wrap:balance]">
              {t.dashboard.heroTitle}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-zinc-300 leading-relaxed max-w-xl">
              {t.dashboard.heroSubtitle}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {!user ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-semibold text-sm transition-colors cursor-pointer"
              >
                {t.auth.createAccount}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="px-5 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                {t.dashboard.dailyOpportunities}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('wallet')}
              className="px-5 py-3 rounded-xl bg-[#09090D] border border-white/15 hover:border-amber-400/60 text-white font-medium text-sm transition-colors cursor-pointer"
            >
              {t.nav.wallet}
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-white/10 min-h-[220px] bg-[#111118]">
          <img
            src="/src/assets/images/maxwork_hero_studio_1796843688547.jpg"
            alt="MAX WORK Digital Workspace"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/40 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-amber-300">MAX WORK</p>
              <p className="text-sm font-semibold text-white">
                {user
                  ? user.email_verified === 1
                    ? t.auth.verifiedBadge
                    : t.auth.unverifiedNotice
                  : 'Web & Mobile Ready · EN / PT / NY'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Financial & Performance KPI Strip (Real DB Values Only — Never Invented) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111118] border border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span>{t.dashboard.availableBalance}</span>
            <Wallet className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
            ${available.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Verified ledger balance</p>
        </div>

        <div className="bg-[#111118] border border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span>{t.dashboard.pendingEarnings}</span>
            <Wallet className="w-4 h-4 text-purple-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
            ${pending.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Awaiting submission review</p>
        </div>

        <div className="bg-[#111118] border border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span>{t.dashboard.totalEarnings}</span>
            <CheckCircle2 className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-amber-400">
            ${total.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {t.dashboard.completedTasks}: <span className="font-mono tabular-nums text-zinc-300">{userStats.completedTasks}</span>
          </p>
        </div>

        <div className="bg-[#111118] border border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span>{t.dashboard.referralStats}</span>
            <Users className="w-4 h-4 text-purple-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
            {userStats.referralsQualified} / {userStats.referralsTotal}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Qualified · {userStats.referralsPending} pending verification
          </p>
        </div>
      </section>

      {/* Featured Video Campaigns */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white tracking-tight">{t.dashboard.featuredVideos}</h2>
          <button
            type="button"
            onClick={() => onNavigate('videos')}
            className="text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
          >
            <span>{t.common.viewAll}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {featuredCampaigns.slice(0, 2).map((camp) => (
            <div
              key={camp.id}
              onClick={() => onNavigate('videos')}
              className="group bg-[#111118] border border-white/10 hover:border-purple-500/60 rounded-2xl overflow-hidden transition-colors cursor-pointer"
            >
              <div className="relative aspect-video bg-[#09090D]">
                {camp.thumbnail_url ? (
                  <img
                    src={camp.thumbnail_url}
                    alt={camp.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-purple-950/60 to-black">
                    <Play className="w-10 h-10 text-amber-400" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#111118] via-black/30 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-zinc-200">
                    {camp.brand_name} · {camp.campaign_type}
                  </span>
                  <span className="text-sm font-bold font-mono tabular-nums text-amber-400">
                    ${camp.reward_per_action.toFixed(2)}
                  </span>
                </div>
              </div>
              <div className="p-5">
                <h3 className="text-base font-bold text-white group-hover:text-amber-300 transition-colors">
                  {camp.title}
                </h3>
                <p className="mt-1.5 text-xs text-zinc-400 line-clamp-2">{camp.requirements}</p>
                <p className="mt-3 text-xs text-zinc-500 font-mono tabular-nums">
                  Funded Pool: ${camp.budget_remaining.toFixed(2)} / ${camp.budget_total.toFixed(2)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Daily Opportunities (Tasks) & Latest Jobs */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">{t.dashboard.dailyOpportunities}</h2>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-semibold text-purple-400 hover:text-purple-300 flex items-center gap-1 cursor-pointer"
            >
              <span>{t.common.viewAll}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-white/10">
            {dailyTasks.slice(0, 4).map((task) => (
              <div
                key={task.id}
                onClick={() => onNavigate('tasks')}
                className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4 cursor-pointer group"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white group-hover:text-amber-300 transition-colors truncate">
                    {task.title}
                  </p>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {task.category} · {task.remaining_slots} slots open
                  </p>
                </div>
                <span className="text-sm font-bold font-mono tabular-nums text-amber-400 shrink-0">
                  +${task.reward_amount.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">{t.dashboard.latestJobs}</h2>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="text-xs font-semibold text-purple-400 hover:text-purple-300 flex items-center gap-1 cursor-pointer"
            >
              <span>{t.common.viewAll}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-white/10">
            {latestJobs.slice(0, 4).map((job) => (
              <div
                key={job.id}
                onClick={() => onNavigate('jobs')}
                className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4 cursor-pointer group"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white group-hover:text-purple-300 transition-colors truncate">
                    {job.title}
                  </p>
                  <p className="text-xs text-zinc-400 mt-0.5 truncate">
                    {job.company} · {job.location_type} · {job.country_scope}
                  </p>
                </div>
                <span className="text-xs font-mono text-zinc-200 shrink-0 flex items-center gap-1">
                  <Briefcase className="w-3.5 h-3.5 text-amber-400" />
                  {job.pay_display}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
