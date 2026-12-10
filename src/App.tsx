import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from './api';
import { initGoogleAuth, signOutGoogle } from './lib/firebaseAuth';
import { AuthPanel } from './components/AuthPanel';
import { ShellLayout } from './components/ShellLayout';
import { HomeDashboard } from './components/HomeDashboard';
import { JobsSection } from './components/JobsSection';
import { VideoCenterSection } from './components/VideoCenterSection';
import { TasksSection } from './components/TasksSection';
import { FreelanceSection } from './components/FreelanceSection';
import { SurveysSection } from './components/SurveysSection';
import { AdsSection } from './components/AdsSection';
import { ReferralsSection } from './components/ReferralsSection';
import { MaxGamesSection } from './components/MaxGamesSection';
import { WalletSection } from './components/WalletSection';
import { VipSection } from './components/VipSection';
import { ProfileSection } from './components/ProfileSection';
import { AdminPanelSection } from './components/AdminPanelSection';
import type {
  CampaignItem,
  JobPosting,
  Language,
  NavTab,
  NotificationItem,
  UserAccount,
  UserProfile,
  WalletRecord,
  WorkTask,
} from './types';

export default function App() {
  const [language, setLanguage] = useState<Language>('en');
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [wallet, setWallet] = useState<WalletRecord | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [referralParam] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('ref') || '';
  });

  const [dashboardData, setDashboardData] = useState<{
    latestJobs: JobPosting[];
    featuredCampaigns: CampaignItem[];
    dailyTasks: WorkTask[];
    userStats: {
      completedTasks: number;
      referralsTotal: number;
      referralsQualified: number;
      referralsPending: number;
    };
  }>({
    latestJobs: [],
    featuredCampaigns: [],
    dailyTasks: [],
    userStats: {
      completedTasks: 0,
      referralsTotal: 0,
      referralsQualified: 0,
      referralsPending: 0,
    },
  });

  const loadDashboard = useCallback(async (authToken: string | null) => {
    try {
      const res = await apiFetch<typeof dashboardData>('/api/dashboard', {}, authToken);
      setDashboardData(res);
    } catch {
      // keep previous dashboard state if transient error
    }
  }, []);

  const refreshMe = useCallback(async (authToken: string | null) => {
    if (!authToken) return;
    try {
      const res = await apiFetch<{
        user: UserAccount;
        profile: UserProfile;
        wallet: WalletRecord;
        notifications: NotificationItem[];
      }>('/api/me', {}, authToken);
      setUser(res.user);
      setProfile(res.profile);
      setWallet(res.wallet);
      setNotifications(res.notifications || []);
      if (res.profile?.language) {
        setLanguage(res.profile.language);
      }
    } catch {
      // session expired or invalid
      setToken(null);
      setUser(null);
      setProfile(null);
      setWallet(null);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initGoogleAuth();
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    void loadDashboard(token);
  }, [token, loadDashboard]);

  const handleAuthSuccess = (payload: {
    token: string;
    user: UserAccount;
    profile: UserProfile;
    wallet: WalletRecord;
    notice?: string;
  }) => {
    setToken(payload.token);
    setUser(payload.user);
    setProfile(payload.profile);
    setWallet(payload.wallet);
    if (payload.profile?.language) {
      setLanguage(payload.profile.language);
    }
    setAuthModalOpen(false);
    setAuthNotice(payload.notice || null);
    void refreshMe(payload.token);
    void loadDashboard(payload.token);
  };

  const handleLogout = () => {
    void signOutGoogle();
    setToken(null);
    setUser(null);
    setProfile(null);
    setWallet(null);
    setNotifications([]);
    setAuthNotice(null);
    setActiveTab('home');
  };

  const openAuth = () => {
    setAuthModalOpen(true);
  };

  return (
    <ShellLayout
      language={language}
      onLanguageChange={setLanguage}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      user={user}
      profile={profile}
      onOpenAuth={openAuth}
    >
      {authNotice && (
        <div className="mb-5 p-3.5 rounded-xl bg-purple-950/60 border border-purple-500/40 text-xs text-purple-100 flex items-center justify-between gap-4">
          <span>{authNotice}</span>
          <button
            type="button"
            onClick={() => setAuthNotice(null)}
            className="text-zinc-300 hover:text-white underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm p-4 overflow-y-auto flex items-center justify-center">
          <AuthPanel
            language={language}
            initialMode={referralParam ? 'register' : 'login'}
            initialReferralCode={referralParam}
            onSuccess={handleAuthSuccess}
            onCancel={() => setAuthModalOpen(false)}
          />
        </div>
      )}

      {activeTab === 'home' && (
        <HomeDashboard
          language={language}
          user={user}
          profile={profile}
          wallet={wallet}
          userStats={dashboardData.userStats}
          latestJobs={dashboardData.latestJobs}
          featuredCampaigns={dashboardData.featuredCampaigns}
          dailyTasks={dashboardData.dailyTasks}
          onNavigate={setActiveTab}
          onOpenAuth={openAuth}
        />
      )}

      {activeTab === 'jobs' && (
        <JobsSection token={token} user={user} onRequireAuth={openAuth} />
      )}

      {activeTab === 'videos' && (
        <VideoCenterSection token={token} user={user} onRequireAuth={openAuth} />
      )}

      {activeTab === 'tasks' && (
        <TasksSection
          token={token}
          user={user}
          onRequireAuth={openAuth}
          onBalanceChanged={() => {
            void refreshMe(token);
            void loadDashboard(token);
          }}
        />
      )}

      {activeTab === 'freelance' && (
        <FreelanceSection token={token} user={user} onRequireAuth={openAuth} />
      )}

      {activeTab === 'surveys' && <SurveysSection />}

      {activeTab === 'ads' && (
        <AdsSection token={token} user={user} onRequireAuth={openAuth} />
      )}

      {activeTab === 'referrals' && (
        <ReferralsSection token={token} user={user} onRequireAuth={openAuth} />
      )}

      {activeTab === 'games' && (
        <MaxGamesSection token={token} user={user} onRequireAuth={openAuth} />
      )}

      {activeTab === 'wallet' && (
        <WalletSection
          language={language}
          token={token}
          user={user}
          onRequireAuth={openAuth}
          onBalanceChanged={() => {
            void refreshMe(token);
            void loadDashboard(token);
          }}
        />
      )}

      {activeTab === 'vip' && (
        <VipSection token={token} user={user} onRequireAuth={openAuth} />
      )}

      {activeTab === 'profile' && (
        <ProfileSection
          language={language}
          token={token}
          user={user}
          profile={profile}
          notifications={notifications}
          onRequireAuth={openAuth}
          onUpdated={(u, p) => {
            setUser(u);
            setProfile(p);
            if (p?.language) setLanguage(p.language);
          }}
          onLogout={handleLogout}
        />
      )}

      {activeTab === 'admin' && (
        <AdminPanelSection
          token={token}
          user={user}
          onRequireAuth={openAuth}
          onElevated={(newToken, u, p) => {
            setToken(newToken);
            setUser(u);
            setProfile(p);
            void refreshMe(newToken);
          }}
        />
      )}
    </ShellLayout>
  );
}
