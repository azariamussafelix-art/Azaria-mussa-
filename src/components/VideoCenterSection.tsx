import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import type { CampaignItem, UserAccount, VideoSubmission } from '../types';
import { Film, PlaySquare, Upload } from 'lucide-react';

interface VideoCenterSectionProps {
  token: string | null;
  user: UserAccount | null;
  onRequireAuth: () => void;
}

export const VideoCenterSection: React.FC<VideoCenterSectionProps> = ({ token, user, onRequireAuth }) => {
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [videos, setVideos] = useState<VideoSubmission[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [durationSec, setDurationSec] = useState(45);
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const cRes = await apiFetch<{ campaigns: CampaignItem[] }>('/api/campaigns');
      setCampaigns(cRes.campaigns.filter((c) => c.campaign_type === 'video'));
      if (token) {
        const vRes = await apiFetch<{ videos: VideoSubmission[] }>('/api/videos', {}, token);
        setVideos(vRes.videos);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load Video Center');
    }
  };

  useEffect(() => {
    void loadData();
  }, [token]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch(
        '/api/videos',
        {
          method: 'POST',
          body: JSON.stringify({
            title,
            description,
            videoUrl,
            fileName,
            durationSec,
            campaignId: selectedCampaignId || undefined,
          }),
        },
        token
      );
      setStatusMsg(
        selectedCampaignId
          ? 'Video registered and submitted to the selected sponsored campaign for Admin approval.'
          : 'Original video registered in your Video Center library.'
      );
      setTitle('');
      setDescription('');
      setVideoUrl('');
      setFileName('');
      setSelectedCampaignId('');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to register video');
    }
  };

  const handleSubmitToCampaign = async (videoId: string, campaignId: string) => {
    if (!token || !campaignId) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch(
        `/api/videos/${videoId}/submit-campaign`,
        {
          method: 'POST',
          body: JSON.stringify({ campaignId }),
        },
        token
      );
      setStatusMsg('Video submitted to campaign for review.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit video');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">Video Center</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Register original creator videos, inspect sponsored campaign briefs, and track approval eligibility.
        </p>
      </div>

      <div className="p-4 rounded-xl bg-[#111118] border border-purple-500/30 text-xs text-zinc-300">
        Cloud Media Note: Video submissions record metadata, duration, and hosted media URLs in the database. Direct multi-megabyte binary video streaming requires configuring an external cloud object storage bucket (e.g., S3 or Cloudflare R2).
      </div>

      {errorMsg && <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">{errorMsg}</div>}
      {statusMsg && <div className="p-3 rounded-xl bg-purple-950/60 border border-purple-500/40 text-xs text-purple-100">{statusMsg}</div>}

      {/* Sponsored Video Campaigns */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">Active Sponsored Video Campaigns</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {campaigns.map((camp) => (
            <div key={camp.id} className="bg-[#111118] border border-white/10 rounded-2xl overflow-hidden flex flex-col">
              <div className="relative aspect-video bg-[#09090D]">
                {camp.thumbnail_url ? (
                  <img
                    src={camp.thumbnail_url}
                    alt={camp.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <PlaySquare className="w-10 h-10 text-purple-400" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#111118] via-black/30 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-200">{camp.brand_name}</span>
                  <span className="text-sm font-bold font-mono tabular-nums text-amber-400">
                    ${camp.reward_per_action.toFixed(2)} eligible
                  </span>
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-white">{camp.title}</h3>
                  <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">{camp.requirements}</p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-white/10">
                  <span className="text-xs font-mono tabular-nums text-zinc-400">
                    Pool: ${camp.budget_remaining.toFixed(2)} left
                  </span>
                  <button
                    type="button"
                    onClick={() => (user ? setSelectedCampaignId(camp.id) : onRequireAuth())}
                    className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Select Campaign
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Upload & Submission Form + Creator Library */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleUpload} className="lg:col-span-5 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-amber-400" />
            <h2 className="text-base font-bold text-white">Upload Original Video</h2>
          </div>

          <div>
            <label className="block text-xs text-zinc-300 mb-1.5">Video Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. PaySafe Wallet Security Guide"
              className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-300 mb-1.5">Description & Production Notes</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Language used, original recording confirmation..."
              className="w-full p-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-300 mb-1.5">Select Video File (Metadata)</label>
            <input
              type="file"
              accept="video/*"
              onChange={(e) => setFileName(e.target.files?.[0]?.name || '')}
              className="w-full text-xs text-zinc-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-purple-600 file:text-white file:text-xs file:font-semibold"
            />
            {fileName && <p className="text-xs text-zinc-400 mt-1 font-mono">Selected: {fileName}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-300 mb-1.5">Hosted Video URL</label>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full h-11 px-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-300 mb-1.5">Duration (sec)</label>
              <input
                type="number"
                min={5}
                max={3600}
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-xl bg-[#09090D] border border-white/15 text-sm font-mono text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-300 mb-1.5">Sponsored Campaign (Optional)</label>
            <select
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
            >
              <option value="">Save to personal library only</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} (${c.reward_per_action.toFixed(2)})
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-semibold cursor-pointer"
          >
            {user ? 'Register & Submit Video' : 'Sign In to Upload'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Your Video Submissions & Approval Status</h2>
            <Film className="w-4 h-4 text-purple-400" />
          </div>
          {!user ? (
            <p className="text-xs text-zinc-400">Sign in to upload original videos and track campaign approvals.</p>
          ) : videos.length === 0 ? (
            <p className="text-xs text-zinc-400">No videos uploaded yet.</p>
          ) : (
            <div className="divide-y divide-white/10">
              {videos.map((v) => (
                <div key={v.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-white">{v.title}</p>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {v.campaign_title ? `${v.brand_name} · ${v.campaign_title}` : 'Library Draft'} · {v.duration_sec}s
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-semibold text-amber-400 capitalize">{v.status}</p>
                      <p className="text-xs font-mono tabular-nums text-zinc-300">
                        Eligible: ${v.eligible_reward.toFixed(2)}
                      </p>
                    </div>
                  </div>
                  {v.reviewer_note && <p className="text-xs text-zinc-400">Moderator note: {v.reviewer_note}</p>}
                  {v.status === 'uploaded' && campaigns.length > 0 && (
                    <div className="flex items-center gap-2 pt-1">
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) void handleSubmitToCampaign(v.id, e.target.value);
                        }}
                        className="h-9 px-3 rounded-lg bg-[#09090D] border border-white/15 text-xs text-white"
                      >
                        <option value="" disabled>
                          Submit to campaign...
                        </option>
                        {campaigns.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title} (${c.reward_per_action.toFixed(2)})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
