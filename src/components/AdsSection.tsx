import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import type { CampaignItem, UserAccount } from '../types';
import { Megaphone, Plus } from 'lucide-react';

interface AdsSectionProps {
  token: string | null;
  user: UserAccount | null;
  onRequireAuth: () => void;
}

export const AdsSection: React.FC<AdsSectionProps> = ({ token, user, onRequireAuth }) => {
  const [myCampaigns, setMyCampaigns] = useState<CampaignItem[]>([]);
  const [title, setTitle] = useState('');
  const [brandName, setBrandName] = useState('');
  const [campaignType, setCampaignType] = useState<'ad_banner' | 'video' | 'sponsored_task'>('video');
  const [requirements, setRequirements] = useState('');
  const [budgetTotal, setBudgetTotal] = useState(50);
  const [rewardPerAction, setRewardPerAction] = useState(5);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCampaigns = async () => {
    if (!token) return;
    try {
      const res = await apiFetch<{ campaigns: CampaignItem[] }>('/api/ads/my-campaigns', {}, token);
      setMyCampaigns(res.campaigns);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load advertiser campaigns');
    }
  };

  useEffect(() => {
    void loadCampaigns();
  }, [token]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ ok: boolean; note: string }>(
        '/api/ads/campaigns',
        {
          method: 'POST',
          body: JSON.stringify({
            title,
            brandName,
            campaignType,
            requirements,
            budgetTotal,
            rewardPerAction,
          }),
        },
        token
      );
      setStatusMsg(res.note);
      setTitle('');
      setBrandName('');
      setRequirements('');
      await loadCampaigns();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create campaign');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">Company Advertising System</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Create sponsored video or ad campaigns, set verified action budgets, and monitor real performance metrics.
        </p>
      </div>

      {errorMsg && <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">{errorMsg}</div>}
      {statusMsg && <div className="p-3 rounded-xl bg-purple-950/60 border border-purple-500/40 text-xs text-purple-100">{statusMsg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreate} className="lg:col-span-5 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-amber-400" />
            <h2 className="text-base font-bold text-white">Create Campaign</h2>
          </div>

          <input
            required
            placeholder="Campaign title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
          />
          <input
            required
            placeholder="Company / Brand name"
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
          />
          <select
            value={campaignType}
            onChange={(e) => setCampaignType(e.target.value as 'ad_banner' | 'video' | 'sponsored_task')}
            className="w-full h-11 px-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
          >
            <option value="video">Sponsored Video Campaign</option>
            <option value="ad_banner">Brand Promotion / Ad Banner</option>
            <option value="sponsored_task">Sponsored Micro-Task</option>
          </select>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Total Budget (USD)</label>
              <input
                type="number"
                min={10}
                value={budgetTotal}
                onChange={(e) => setBudgetTotal(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-xl bg-[#09090D] border border-white/15 text-sm font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Reward / Action ($)</label>
              <input
                type="number"
                min={0.25}
                step="0.25"
                value={rewardPerAction}
                onChange={(e) => setRewardPerAction(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-xl bg-[#09090D] border border-white/15 text-sm font-mono text-white"
              />
            </div>
          </div>

          <textarea
            required
            rows={3}
            placeholder="Campaign brief, target countries, and deliverable rules..."
            value={requirements}
            onChange={(e) => setRequirements(e.target.value)}
            className="w-full p-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
          />

          <button type="submit" className="w-full h-11 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer">
            {user ? 'Submit Campaign (Pending Funding)' : 'Sign In to Advertise'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Your Campaigns & Performance</h2>
            <Megaphone className="w-4 h-4 text-purple-400" />
          </div>
          {!user ? (
            <p className="text-xs text-zinc-400">Sign in to manage company campaigns and monitor budgets.</p>
          ) : myCampaigns.length === 0 ? (
            <p className="text-xs text-zinc-400">No advertiser campaigns created yet.</p>
          ) : (
            <div className="divide-y divide-white/10">
              {myCampaigns.map((c) => (
                <div key={c.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-white">{c.title}</p>
                      <p className="text-xs text-zinc-400">
                        {c.brand_name} · {c.campaign_type} · Status: <span className="text-amber-400">{c.status}</span>
                      </p>
                    </div>
                    <p className="text-xs font-mono tabular-nums text-zinc-200">
                      ${c.budget_remaining.toFixed(2)} / ${c.budget_total.toFixed(2)}
                    </p>
                  </div>
                  <div className="flex items-center gap-6 text-xs font-mono tabular-nums text-zinc-400">
                    <span>Impressions: {c.impressions}</span>
                    <span>Verified Actions: {c.clicks}</span>
                    <span>Payout/Action: ${c.reward_per_action.toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
