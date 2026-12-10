import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import type { UserAccount, UserProfile } from '../types';
import { Shield, ShieldAlert, Check, X, Plus } from 'lucide-react';

interface AdminPanelSectionProps {
  token: string | null;
  user: UserAccount | null;
  onRequireAuth: () => void;
  onElevated: (token: string, user: UserAccount, profile: UserProfile) => void;
}

interface AdminOverviewData {
  stats: {
    totalUsers: number;
    pendingSubmissions: number;
    pendingVideos: number;
    pendingWithdrawals: number;
    activeCampaigns: number;
  };
  users: Array<{
    id: string;
    unique_user_id: string;
    email: string;
    username: string;
    country: string;
    role: string;
    status: string;
    email_verified: number;
    available_balance: number;
  }>;
  taskSubmissions: Array<{
    id: string;
    task_title: string;
    username: string;
    proof_text: string;
    proof_file_name: string;
    proof_url: string;
    reward_amount: number;
    status: string;
  }>;
  videos: Array<{
    id: string;
    title: string;
    username: string;
    campaign_title: string | null;
    eligible_reward: number;
    status: string;
  }>;
  campaigns: Array<{
    id: string;
    title: string;
    brand_name: string;
    budget_total: number;
    budget_remaining: number;
    status: string;
  }>;
  withdrawals: Array<{
    id: string;
    username: string;
    email: string;
    unique_user_id: string;
    amount: number;
    amount_usd: number;
    currency: string;
    payment_method: string;
    destination_masked: string;
    destination_full: string;
    mpesa_reference: string;
    status: string;
    admin_note: string;
    created_at: string;
  }>;
  transactions: Array<{
    id: string;
    type: string;
    amount: number;
    currency: string;
    status: string;
    note: string;
    created_at: string;
  }>;
  games: Array<{
    id: string;
    title: string;
    sponsor_name: string;
    reward_pool_funded: number;
  }>;
  adminLogs: Array<{
    id: string;
    admin_user_id: string;
    action: string;
    target_type: string;
    target_id: string;
    details: string;
    created_at: string;
  }>;
}

export const AdminPanelSection: React.FC<AdminPanelSectionProps> = ({
  token,
  user,
  onRequireAuth,
  onElevated,
}) => {
  const [bootstrapStatus, setBootstrapStatus] = useState<{
    needsBootstrap: boolean;
    hasEnvPasscode: boolean;
    hasClaimedAdmin: boolean;
  } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [adminTab, setAdminTab] = useState<'submissions' | 'withdrawals' | 'videos' | 'users' | 'campaigns' | 'ledger' | 'logs'>('submissions');
  const [processingWithdrawalId, setProcessingWithdrawalId] = useState<string | null>(null);
  const [mpesaRefInput, setMpesaRefInput] = useState('');
  const [withdrawalNoteInput, setWithdrawalNoteInput] = useState('');
  const [newTask, setNewTask] = useState({
    title: '',
    category: 'Digital Work',
    description: '',
    instructions: '',
    rewardAmount: 2,
    slots: 10,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadBootstrap = async () => {
    const res = await apiFetch<{ needsBootstrap: boolean; hasEnvPasscode: boolean; hasClaimedAdmin: boolean }>(
      '/api/admin/bootstrap-status'
    );
    setBootstrapStatus(res);
  };

  const loadOverview = async () => {
    if (!token || user?.role !== 'admin') return;
    try {
      const res = await apiFetch<AdminOverviewData>('/api/admin/overview', {}, token);
      setOverview(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load admin overview');
    }
  };

  useEffect(() => {
    void loadBootstrap();
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [token, user?.role]);

  const handleBootstrapOrElevate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    try {
      const endpoint = bootstrapStatus?.needsBootstrap ? '/api/admin/bootstrap' : '/api/admin/elevate';
      const res = await apiFetch<{ token: string; user: UserAccount; profile: UserProfile }>(
        endpoint,
        {
          method: 'POST',
          body: JSON.stringify({ passcode }),
        },
        token
      );
      setPasscode('');
      onElevated(res.token, res.user, res.profile);
      await loadBootstrap();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Admin verification failed');
    }
  };

  const handleReviewSubmission = async (id: string, decision: 'approved' | 'rejected') => {
    if (!token) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch(
        `/api/admin/submissions/${id}/review`,
        {
          method: 'POST',
          body: JSON.stringify({ decision, note: decision === 'approved' ? 'Verified by moderator' : 'Proof incomplete' }),
        },
        token
      );
      setStatusMsg(`Task submission ${decision}.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Review failed');
    }
  };

  const handleReviewVideo = async (id: string, decision: 'approved' | 'rejected') => {
    if (!token) return;
    try {
      await apiFetch(
        `/api/admin/videos/${id}/review`,
        {
          method: 'POST',
          body: JSON.stringify({ decision, note: decision === 'approved' ? 'Meets campaign guidelines' : 'Does not match brief' }),
        },
        token
      );
      setStatusMsg(`Video ${decision}.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Video review failed');
    }
  };

  const handleUserStatus = async (userId: string, status: 'active' | 'suspended') => {
    if (!token) return;
    try {
      await apiFetch(
        `/api/admin/users/${userId}/status`,
        { method: 'POST', body: JSON.stringify({ status }) },
        token
      );
      setStatusMsg(`User account marked ${status}.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update user');
    }
  };

  const handleCampaignAction = async (campId: string, status: string, fundBudget = false) => {
    if (!token) return;
    try {
      await apiFetch(
        `/api/admin/campaigns/${campId}/status`,
        { method: 'POST', body: JSON.stringify({ status, fundBudget }) },
        token
      );
      setStatusMsg(`Campaign updated to ${status}.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update campaign');
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      await apiFetch(
        '/api/admin/tasks',
        { method: 'POST', body: JSON.stringify(newTask) },
        token
      );
      setStatusMsg('New funded task published.');
      setNewTask({ title: '', category: 'Digital Work', description: '', instructions: '', rewardAmount: 2, slots: 10 });
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create task');
    }
  };

  const handleReviewWithdrawal = async (
    id: string,
    action: 'approve' | 'process' | 'reject',
    mpesaReference?: string,
    adminNote?: string
  ) => {
    if (!token) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch(
        `/api/admin/withdrawals/${id}/review`,
        {
          method: 'POST',
          body: JSON.stringify({ action, mpesaReference, adminNote }),
        },
        token
      );
      setProcessingWithdrawalId(null);
      setMpesaRefInput('');
      setWithdrawalNoteInput('');
      setStatusMsg(
        action === 'approve'
          ? 'Withdrawal approved and queued for M-Pesa disbursement.'
          : action === 'process'
          ? 'M-Pesa withdrawal marked as processed / paid.'
          : 'Withdrawal rejected and funds refunded to user wallet.'
      );
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update withdrawal');
    }
  };

  if (!user) {
    return (
      <div className="bg-[#111118] border border-white/10 rounded-2xl p-8 text-center space-y-4">
        <Shield className="w-8 h-8 text-amber-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">MAX WORK Admin Console</h2>
        <p className="text-sm text-zinc-400 max-w-md mx-auto">
          Sign in with your account first, then verify or claim administrator access.
        </p>
        <button type="button" onClick={onRequireAuth} className="px-5 py-2.5 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer">
          Sign In First
        </button>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto bg-[#111118] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-5 h-5 text-amber-400" />
          <h2 className="text-lg font-bold text-white">
            {bootstrapStatus?.needsBootstrap ? 'First-Run Admin Setup' : 'Administrator Verification'}
          </h2>
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed">
          {bootstrapStatus?.needsBootstrap
            ? 'No ADMIN_PASSCODE secret is set yet. Claim administrator privileges by setting an initial server-hashed passcode (minimum 8 characters). This setup locks automatically after completion.'
            : 'Enter the server ADMIN_PASSCODE to elevate your verified session to Administrator.'}
        </p>
        {errorMsg && <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">{errorMsg}</div>}
        <form onSubmit={handleBootstrapOrElevate} className="space-y-3">
          <input
            type="password"
            required
            minLength={8}
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder={bootstrapStatus?.needsBootstrap ? 'Choose admin passcode (8+ chars)' : 'Enter admin passcode'}
            className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
          />
          <button type="submit" className="w-full h-11 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer">
            {bootstrapStatus?.needsBootstrap ? 'Claim First-Run Admin Access' : 'Verify Admin Passcode'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">Administrator Control Panel</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Moderate submissions, verify campaigns, monitor ledger transactions, suspend fraudulent accounts, and audit logs.
        </p>
      </div>

      {errorMsg && <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">{errorMsg}</div>}
      {statusMsg && <div className="p-3 rounded-xl bg-purple-950/60 border border-purple-500/40 text-xs text-purple-100">{statusMsg}</div>}

      {overview && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-4">
              <p className="text-xs text-zinc-400">Registered Users</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1">{overview.stats.totalUsers}</p>
            </div>
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-4">
              <p className="text-xs text-zinc-400">Pending Task Proofs</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-400 mt-1">{overview.stats.pendingSubmissions}</p>
            </div>
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-4">
              <p className="text-xs text-zinc-400">Pending M-Pesa Payouts</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-400 mt-1">{overview.stats.pendingWithdrawals}</p>
            </div>
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-4">
              <p className="text-xs text-zinc-400">Pending Video Reviews</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-purple-300 mt-1">{overview.stats.pendingVideos}</p>
            </div>
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-4">
              <p className="text-xs text-zinc-400">Active Campaigns</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1">{overview.stats.activeCampaigns}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 p-1 bg-[#111118] border border-white/10 rounded-xl w-fit">
            {(['submissions', 'withdrawals', 'videos', 'users', 'campaigns', 'ledger', 'logs'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setAdminTab(tab)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  adminTab === tab ? 'bg-purple-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {adminTab === 'submissions' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
                <h2 className="text-base font-bold text-white">Task Proof Review Queue</h2>
                {overview.taskSubmissions.length === 0 ? (
                  <p className="text-xs text-zinc-400">No task submissions yet.</p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {overview.taskSubmissions.map((s) => (
                      <div key={s.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-white">{s.task_title}</p>
                            <p className="text-xs text-zinc-400">@{s.username} · Reward: ${s.reward_amount.toFixed(2)} · {s.status}</p>
                          </div>
                          {s.status === 'pending' && (
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleReviewSubmission(s.id, 'approved')}
                                className="px-3 py-1.5 rounded-lg bg-emerald-500 text-black text-xs font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleReviewSubmission(s.id, 'rejected')}
                                className="px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-zinc-300 bg-[#09090D] p-2.5 rounded-lg border border-white/10">{s.proof_text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form onSubmit={handleCreateTask} className="lg:col-span-5 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-3.5">
                <div className="flex items-center gap-2">
                  <Plus className="w-4 h-4 text-amber-400" />
                  <h2 className="text-base font-bold text-white">Publish Funded Task</h2>
                </div>
                <input
                  required
                  placeholder="Task title"
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#09090D] border border-white/15 text-xs text-white"
                />
                <textarea
                  required
                  rows={2}
                  placeholder="Task description"
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                  className="w-full p-3 rounded-xl bg-[#09090D] border border-white/15 text-xs text-white"
                />
                <textarea
                  required
                  rows={2}
                  placeholder="Step-by-step instructions"
                  value={newTask.instructions}
                  onChange={(e) => setNewTask({ ...newTask, instructions: e.target.value })}
                  className="w-full p-3 rounded-xl bg-[#09090D] border border-white/15 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    step="0.25"
                    min={0.25}
                    value={newTask.rewardAmount}
                    onChange={(e) => setNewTask({ ...newTask, rewardAmount: Number(e.target.value) })}
                    placeholder="Reward USD"
                    className="h-10 px-3 rounded-xl bg-[#09090D] border border-white/15 text-xs font-mono text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    value={newTask.slots}
                    onChange={(e) => setNewTask({ ...newTask, slots: Number(e.target.value) })}
                    placeholder="Slots"
                    className="h-10 px-3 rounded-xl bg-[#09090D] border border-white/15 text-xs font-mono text-white"
                  />
                </div>
                <button type="submit" className="w-full h-10 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer">
                  Create Task
                </button>
              </form>
            </div>
          )}

          {adminTab === 'videos' && (
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-white">Video Campaign Submissions</h2>
              {overview.videos.length === 0 ? (
                <p className="text-xs text-zinc-400">No creator video submissions yet.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {overview.videos.map((v) => (
                    <div key={v.id} className="py-3.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-bold text-white">{v.title}</p>
                        <p className="text-xs text-zinc-400">
                          @{v.username} · {v.campaign_title || 'Unassigned'} · Eligible: ${v.eligible_reward.toFixed(2)} · {v.status}
                        </p>
                      </div>
                      {v.status === 'submitted' && (
                        <div className="flex gap-2">
                          <button type="button" onClick={() => void handleReviewVideo(v.id, 'approved')} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-black text-xs font-semibold cursor-pointer">
                            Approve
                          </button>
                          <button type="button" onClick={() => void handleReviewVideo(v.id, 'rejected')} className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-200 text-xs font-semibold cursor-pointer">
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {adminTab === 'users' && (
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4 overflow-x-auto">
              <h2 className="text-base font-bold text-white">User Moderation & Anti-Fraud Controls</h2>
              <table className="w-full text-left text-xs">
                <thead className="text-zinc-400 border-b border-white/10">
                  <tr>
                    <th className="py-2 pr-4">User ID</th>
                    <th className="py-2 pr-4">Username / Email</th>
                    <th className="py-2 pr-4">Country</th>
                    <th className="py-2 pr-4">Balance</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {overview.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 pr-4 font-mono text-amber-400">{u.unique_user_id}</td>
                      <td className="py-3 pr-4 text-white">@{u.username} · {u.email}</td>
                      <td className="py-3 pr-4 text-zinc-300">{u.country}</td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-white">${(u.available_balance ?? 0).toFixed(2)}</td>
                      <td className="py-3 pr-4">{u.status}</td>
                      <td className="py-3">
                        {u.id !== user.id && (
                          <button
                            type="button"
                            onClick={() => void handleUserStatus(u.id, u.status === 'active' ? 'suspended' : 'active')}
                            className="px-3 py-1 rounded-lg border border-white/15 text-xs text-zinc-200 hover:border-amber-400 cursor-pointer"
                          >
                            {u.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {adminTab === 'campaigns' && (
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-white">Campaigns & Sponsor Budgets</h2>
              <div className="divide-y divide-white/10">
                {overview.campaigns.map((c) => (
                  <div key={c.id} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-white">{c.title}</p>
                      <p className="text-xs text-zinc-400 font-mono tabular-nums">
                        {c.brand_name} · Status: {c.status} · Remaining: ${c.budget_remaining.toFixed(2)} / ${c.budget_total.toFixed(2)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {c.status !== 'active' && (
                        <button type="button" onClick={() => void handleCampaignAction(c.id, 'active', true)} className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold cursor-pointer">
                          Activate & Fund
                        </button>
                      )}
                      {c.status === 'active' && (
                        <button type="button" onClick={() => void handleCampaignAction(c.id, 'paused', false)} className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-zinc-300 cursor-pointer">
                          Pause
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {adminTab === 'withdrawals' && (
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="text-base font-bold text-white">M-Pesa Withdrawal Approvals & Processing</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Review requested M-Pesa payouts, approve requests, record the M-Pesa transaction reference after transfer, or reject to automatically refund the user wallet.
                </p>
              </div>
              {overview.withdrawals.length === 0 ? (
                <p className="text-xs text-zinc-400">No withdrawal requests submitted yet.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {overview.withdrawals.map((w) => (
                    <div key={w.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-bold text-white">
                            @{w.username} ({w.unique_user_id}) · M-Pesa: <span className="font-mono text-amber-400">{w.destination_full || w.destination_masked}</span>
                          </p>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            {w.email} · {w.created_at.slice(0, 16).replace('T', ' ')} · Status:{' '}
                            <span
                              className={`font-semibold ${
                                w.status === 'processed'
                                  ? 'text-emerald-400'
                                  : w.status === 'approved'
                                  ? 'text-purple-300'
                                  : w.status === 'rejected'
                                  ? 'text-red-400'
                                  : 'text-amber-400'
                              }`}
                            >
                              {w.status}
                            </span>
                          </p>
                          {w.mpesa_reference && (
                            <p className="text-xs font-mono text-emerald-300 mt-1">M-Pesa Ref: {w.mpesa_reference}</p>
                          )}
                          {w.admin_note && <p className="text-xs text-zinc-400 mt-0.5">Note: {w.admin_note}</p>}
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-lg font-bold font-mono tabular-nums text-white">
                            {w.amount.toFixed(2)} {w.currency}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-zinc-400">
                            ${(w.amount_usd || 0).toFixed(2)} USD reserved
                          </p>
                        </div>
                      </div>

                      {(w.status === 'pending_review' || w.status === 'approved') && (
                        <div className="flex flex-wrap items-center gap-2">
                          {w.status === 'pending_review' && (
                            <button
                              type="button"
                              onClick={() => void handleReviewWithdrawal(w.id, 'approve')}
                              className="px-3.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer"
                            >
                              Approve Request
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setProcessingWithdrawalId(w.id);
                              setMpesaRefInput('');
                              setWithdrawalNoteInput('');
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-semibold cursor-pointer"
                          >
                            Process M-Pesa Payment
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReviewWithdrawal(w.id, 'reject', undefined, 'Rejected by administrator')}
                            className="px-3.5 py-1.5 rounded-lg bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-semibold cursor-pointer"
                          >
                            Reject & Refund
                          </button>
                        </div>
                      )}

                      {processingWithdrawalId === w.id && (
                        <div className="p-4 rounded-xl bg-[#09090D] border border-emerald-500/40 space-y-3 max-w-lg">
                          <p className="text-xs font-semibold text-emerald-300">
                            Confirm M-Pesa Transfer to {w.destination_full || w.destination_masked} ({w.amount.toFixed(2)} {w.currency})
                          </p>
                          <input
                            required
                            placeholder="Enter M-Pesa Transaction Reference (e.g. MP241210A1B)"
                            value={mpesaRefInput}
                            onChange={(e) => setMpesaRefInput(e.target.value)}
                            className="w-full h-10 px-3 rounded-lg bg-[#111118] border border-white/15 text-xs font-mono text-white"
                          />
                          <input
                            placeholder="Optional admin note"
                            value={withdrawalNoteInput}
                            onChange={(e) => setWithdrawalNoteInput(e.target.value)}
                            className="w-full h-10 px-3 rounded-lg bg-[#111118] border border-white/15 text-xs text-white"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleReviewWithdrawal(w.id, 'process', mpesaRefInput, withdrawalNoteInput)}
                              className="px-4 py-2 rounded-lg bg-emerald-500 text-black text-xs font-semibold cursor-pointer"
                            >
                              Mark Paid & Processed
                            </button>
                            <button
                              type="button"
                              onClick={() => setProcessingWithdrawalId(null)}
                              className="px-3 py-2 rounded-lg border border-white/15 text-xs text-zinc-300 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {adminTab === 'ledger' && (
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-white">Platform Ledger Transactions ({overview.transactions.length})</h2>
              {overview.transactions.length === 0 ? (
                <p className="text-xs text-zinc-400">No verified ledger transactions recorded yet.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {overview.transactions.map((tx) => (
                    <div key={tx.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm text-white">{tx.note}</p>
                        <p className="text-xs font-mono text-zinc-400">{tx.type} · {tx.status} · {tx.created_at}</p>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-bold text-amber-400">${tx.amount.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {adminTab === 'logs' && (
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-white">Security & Audit Logs</h2>
              <div className="divide-y divide-white/10">
                {overview.adminLogs.map((l) => (
                  <div key={l.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-xs font-mono text-amber-400">
                      {l.action} · {l.target_type}:{l.target_id}
                    </p>
                    <p className="text-xs text-zinc-300 mt-0.5">{l.details} · {l.created_at}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
