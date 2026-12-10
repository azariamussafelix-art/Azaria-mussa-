import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import type { SurveyItem } from '../types';
import { ClipboardList, ExternalLink } from 'lucide-react';

export const SurveysSection: React.FC = () => {
  const [surveys, setSurveys] = useState<SurveyItem[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    void apiFetch<{ surveys: SurveyItem[]; note: string }>('/api/surveys').then((res) => {
      setSurveys(res.surveys);
      setNote(res.note);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">Market Research Surveys</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Connector directory for verified survey research partners with country eligibility and completion tracking.
        </p>
      </div>

      <div className="p-4 rounded-xl bg-[#111118] border border-amber-400/30 text-xs text-amber-100">
        <span className="font-semibold text-amber-400">External Integration Required:</span>{' '}
        {note || 'External survey provider API keys and server-to-server postback webhooks must be configured before live surveys can credit rewards.'}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {surveys.map((s) => (
          <div key={s.id} className="bg-[#111118] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                <span className="truncate">{s.provider_name}</span>
                <ClipboardList className="w-4 h-4 text-purple-400 shrink-0" />
              </div>
              <h3 className="text-base font-bold text-white">{s.title}</h3>
              <p className="text-xs text-zinc-400">
                {s.category} · {s.estimated_minutes} min est.
              </p>
              <p className="text-xs text-zinc-300">Eligibility: {s.eligibility_countries}</p>
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold font-mono tabular-nums text-amber-400">
                  ${s.reward_amount.toFixed(2)}
                </p>
                <p className="text-[11px] text-zinc-400">Awaiting provider SDK key</p>
              </div>
              <button
                type="button"
                disabled
                title="Requires external survey provider API integration"
                className="px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-medium text-zinc-400 flex items-center gap-1.5 cursor-not-allowed"
              >
                <span>Integration Pending</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
