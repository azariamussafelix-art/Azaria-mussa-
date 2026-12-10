import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import type { UserAccount, VipPlan } from '../types';
import { Check, Crown } from 'lucide-react';

interface VipSectionProps {
  token: string | null;
  user: UserAccount | null;
  onRequireAuth: () => void;
}

export const VipSection: React.FC<VipSectionProps> = ({ token, user, onRequireAuth }) => {
  const [plans, setPlans] = useState<VipPlan[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<{ plans: VipPlan[] }>('/api/vip/plans').then((res) => setPlans(res.plans));
  }, []);

  const handleSelectPlan = async (planCode: string) => {
    if (!token) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ note: string }>(
        '/api/vip/subscribe',
        {
          method: 'POST',
          body: JSON.stringify({ planCode }),
        },
        token
      );
      setStatusMsg(res.note);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Subscription request failed');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">Optional VIP Membership</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Transparent workflow upgrades with manual renewal terms. VIP provides productivity tools only and never guarantees income.
        </p>
      </div>

      {errorMsg && <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">{errorMsg}</div>}
      {statusMsg && <div className="p-3 rounded-xl bg-purple-950/60 border border-purple-500/40 text-xs text-purple-100">{statusMsg}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {plans.map((plan) => (
          <div key={plan.code} className="bg-[#111118] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-amber-400">{plan.billingCycle}</p>
                  <h2 className="text-xl font-bold text-white mt-1">{plan.name}</h2>
                </div>
                <Crown className="w-5 h-5 text-amber-400 shrink-0" />
              </div>

              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold font-mono tabular-nums text-white">
                  ${plan.priceUsd.toFixed(2)}
                </span>
                <span className="text-xs font-mono text-zinc-400">
                  / month ({plan.priceMzn} MT approx.)
                </span>
              </div>

              <ul className="space-y-2.5 pt-2 border-t border-white/10">
                {plan.benefits.map((b, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-zinc-300">
                    <Check className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 pt-4 border-t border-white/10">
              <p className="text-xs text-zinc-400">{plan.disclaimer}</p>
              <button
                type="button"
                onClick={() => void handleSelectPlan(plan.code)}
                className="w-full h-11 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer"
              >
                {user ? 'Request VIP Activation (Requires Payment Gateway)' : 'Sign In to Select Plan'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
