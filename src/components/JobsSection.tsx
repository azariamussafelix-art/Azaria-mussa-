import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import type { JobApplication, JobPosting, UserAccount } from '../types';
import { Briefcase, MapPin, Plus, Send } from 'lucide-react';

interface JobsSectionProps {
  token: string | null;
  user: UserAccount | null;
  onRequireAuth: () => void;
}

export const JobsSection: React.FC<JobsSectionProps> = ({ token, user, onRequireAuth }) => {
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [selectedJob, setSelectedJob] = useState<JobPosting | null>(null);
  const [coverNote, setCoverNote] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [showPostForm, setShowPostForm] = useState(false);
  const [newJob, setNewJob] = useState({
    title: '',
    company: '',
    category: 'Digital Operations',
    locationType: 'Remote',
    countryScope: 'Mozambique & International',
    payDisplay: '',
    description: '',
    requirements: '',
  });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const res = await apiFetch<{ jobs: JobPosting[] }>('/api/jobs');
      setJobs(res.jobs);
      if (token) {
        const apps = await apiFetch<{ applications: JobApplication[] }>('/api/jobs/my-applications', {}, token);
        setApplications(apps.applications);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load jobs');
    }
  };

  useEffect(() => {
    void loadData();
  }, [token]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedJob) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch(
        `/api/jobs/${selectedJob.id}/apply`,
        {
          method: 'POST',
          body: JSON.stringify({ coverNote, portfolioUrl }),
        },
        token
      );
      setStatusMsg(`Application submitted for ${selectedJob.title}.`);
      setCoverNote('');
      setPortfolioUrl('');
      setSelectedJob(null);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit application');
    }
  };

  const handlePostJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch(
        '/api/jobs',
        {
          method: 'POST',
          body: JSON.stringify(newJob),
        },
        token
      );
      setStatusMsg('Job listing published.');
      setShowPostForm(false);
      setNewJob({
        title: '',
        company: '',
        category: 'Digital Operations',
        locationType: 'Remote',
        countryScope: 'Mozambique & International',
        payDisplay: '',
        description: '',
        requirements: '',
      });
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to post job');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">International Jobs Board</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Remote roles, localization contracts, and digital operations positions across Mozambique and global teams.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (user ? setShowPostForm((v) => !v) : onRequireAuth())}
          className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-2 self-start cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Post a Job</span>
        </button>
      </div>

      {errorMsg && <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">{errorMsg}</div>}
      {statusMsg && <div className="p-3 rounded-xl bg-purple-950/60 border border-purple-500/40 text-xs text-purple-100">{statusMsg}</div>}

      {showPostForm && (
        <form onSubmit={handlePostJob} className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white">Create Job Listing</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              placeholder="Job title"
              value={newJob.title}
              onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
              className="h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
            />
            <input
              required
              placeholder="Company / Organization"
              value={newJob.company}
              onChange={(e) => setNewJob({ ...newJob, company: e.target.value })}
              className="h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
            />
            <input
              placeholder="Category (e.g. Localization)"
              value={newJob.category}
              onChange={(e) => setNewJob({ ...newJob, category: e.target.value })}
              className="h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
            />
            <input
              placeholder="Pay display (e.g. $15/hr or 25,000 MT/mo)"
              value={newJob.payDisplay}
              onChange={(e) => setNewJob({ ...newJob, payDisplay: e.target.value })}
              className="h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
            />
          </div>
          <textarea
            required
            rows={3}
            placeholder="Role description"
            value={newJob.description}
            onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
            className="w-full p-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
          />
          <textarea
            rows={2}
            placeholder="Key requirements"
            value={newJob.requirements}
            onChange={(e) => setNewJob({ ...newJob, requirements: e.target.value })}
            className="w-full p-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
          />
          <div className="flex items-center gap-3">
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer">
              Publish Listing
            </button>
            <button
              type="button"
              onClick={() => setShowPostForm(false)}
              className="px-4 py-2.5 rounded-xl border border-white/15 text-zinc-300 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {jobs.map((job) => (
            <div key={job.id} className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-zinc-400">
                    {job.company} · {job.category} · {job.location_type}
                  </p>
                  <h3 className="text-lg font-bold text-white mt-1">{job.title}</h3>
                </div>
                <span className="text-sm font-bold font-mono tabular-nums text-amber-400">
                  {job.pay_display}
                </span>
              </div>
              <p className="text-sm text-zinc-300 leading-relaxed">{job.description}</p>
              <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-zinc-400 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-purple-400" />
                  {job.country_scope}
                </span>
                <button
                  type="button"
                  onClick={() => (user ? setSelectedJob(job) : onRequireAuth())}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Apply Now
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          {selectedJob && (
            <form onSubmit={handleApply} className="bg-[#111118] border border-purple-500/40 rounded-2xl p-6 space-y-4">
              <div>
                <p className="text-xs text-amber-400 font-semibold">Application Form</p>
                <h3 className="text-base font-bold text-white mt-0.5">{selectedJob.title}</h3>
              </div>
              <div>
                <label className="block text-xs text-zinc-300 mb-1.5">Cover Note & Experience</label>
                <textarea
                  required
                  rows={4}
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                  placeholder="Describe your relevant skills and availability..."
                  className="w-full p-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-300 mb-1.5">Portfolio / CV Link (Optional)</label>
                <input
                  type="url"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-11 px-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
                />
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="submit"
                  className="flex-1 h-11 rounded-xl bg-amber-400 text-black text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit Application</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="h-11 px-4 rounded-xl border border-white/15 text-xs text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Your Applications</h3>
              <Briefcase className="w-4 h-4 text-amber-400" />
            </div>
            {!user ? (
              <p className="text-xs text-zinc-400">Sign in to track submitted job applications.</p>
            ) : applications.length === 0 ? (
              <p className="text-xs text-zinc-400">You have not applied to any job listings yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {applications.map((app) => (
                  <div key={app.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold text-white">{app.job_title}</p>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {app.company} · Status: <span className="text-amber-400 font-medium">{app.status}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
