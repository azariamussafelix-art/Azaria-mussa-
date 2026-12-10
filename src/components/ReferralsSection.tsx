import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import type { ReferralRecord, UserAccount } from '../types';
import { Check, Copy, ShieldAlert, Users } from 'lucide-react';

interface ReferralsSectionProps {
  token: string | null;
  user: UserAccount | null;
  onRequireAuth: () => void;
}

export const ReferralsSection: React.FC<ReferralsSectionProps> = ({ token, user, onRequireAuth }) => {
  const [referralCode, setReferralCode] = useState('');
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;
    void apiFetch<{ referralCode: string; referrals: ReferralRecord[] }>('/api/referrals', {}, token).then((res) => {
      setReferralCode(res.referralCode);
      setReferrals(res.referrals);
    });
  }, [token]);

  const referralUrl =
    typeof window !== 'undefined' && referralCode
      ? `${window.location.origin}/?ref=${referralCode}`
      : '';

  const handleCopy = async () => {
    if (!referralUrl) return;
    await navigator.clipboard.writeText(referralUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!user) {
    return (
      <div className="bg-[#111118] border border-white/10 rounded-2xl p-8 text-center space-y-4">
        <Users className="w-8 h-8 text-amber-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">Verified Referral Program</h2>
        <p className="text-sm text-zinc-400 max-w-md mx-auto">
          Sign in to generate your unique MAX WORK referral link and track verified invitations.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">Referral System</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Rewards are granted only after an invited member verifies their email and completes their first Admin-approved task.
        </p>
      </div>

      <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
        <p className="text-xs font-semibold text-amber-400">Your Unique Referral Link</p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            readOnly
            value={referralUrl}
            className="flex-1 h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-xs font-mono text-zinc-200"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="h-11 px-5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4 text-amber-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied' : 'Copy Referral Link'}</span>
          </button>
        </div>
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#09090D] border border-white/10 text-xs text-zinc-400">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p>
            Anti-Fraud Policy: Self-referrals, duplicate IP clusters, and unverified accounts are automatically flagged and excluded from bonus eligibility.
          </p>
        </div>
      </div>

      <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-bold text-white">Tracked Referrals ({referrals.length})</h2>
        {referrals.length === 0 ? (
          <p className="text-xs text-zinc-400">No invited users have registered using your link yet.</p>
        ) : (
          <div className="divide-y divide-white/10">
            {referrals.map((r) => (
              <div key={r.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-white">@{r.referred_username}</p>
                  <p className="text-xs text-zinc-400">
                    {r.referred_country} · Email {r.email_verified ? 'Verified' : 'Unverified'} · Status: {r.condition_status}
                    {r.anti_fraud_flag === 1 ? ' · Flagged (Duplicate IP Check)' : ''}
                  </p>
                </div>
                <span className="text-sm font-bold font-mono tabular-nums text-amber-400">
                  ${r.reward_amount.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
