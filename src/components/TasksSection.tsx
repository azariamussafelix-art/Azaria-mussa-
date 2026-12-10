import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import type { TaskSubmission, UserAccount, WorkTask } from '../types';
import { CheckSquare, FileCheck2 } from 'lucide-react';

interface TasksSectionProps {
  token: string | null;
  user: UserAccount | null;
  onRequireAuth: () => void;
  onBalanceChanged: () => void;
}

export const TasksSection: React.FC<TasksSectionProps> = ({
  token,
  user,
  onRequireAuth,
  onBalanceChanged,
}) => {
  const [tasks, setTasks] = useState<WorkTask[]>([]);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [selectedTask, setSelectedTask] = useState<WorkTask | null>(null);
  const [proofText, setProofText] = useState('');
  const [proofFileName, setProofFileName] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const tRes = await apiFetch<{ tasks: WorkTask[] }>('/api/tasks');
      setTasks(tRes.tasks);
      if (token) {
        const sRes = await apiFetch<{ submissions: TaskSubmission[] }>('/api/tasks/my-submissions', {}, token);
        setSubmissions(sRes.submissions);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load tasks');
    }
  };

  useEffect(() => {
    void loadData();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedTask) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch(
        `/api/tasks/${selectedTask.id}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ proofText, proofFileName, proofUrl }),
        },
        token
      );
      setStatusMsg(`Proof submitted for "${selectedTask.title}". Pending Admin verification.`);
      setProofText('');
      setProofFileName('');
      setProofUrl('');
      setSelectedTask(null);
      await loadData();
      onBalanceChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit task proof');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">Online Task Marketplace</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Follow task instructions carefully, attach proof, and receive verified rewards upon Admin approval.
        </p>
      </div>

      {errorMsg && <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">{errorMsg}</div>}
      {statusMsg && <div className="p-3 rounded-xl bg-purple-950/60 border border-purple-500/40 text-xs text-purple-100">{statusMsg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          {tasks.map((task) => (
            <div key={task.id} className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-zinc-400">
                    {task.category} · {task.remaining_slots} slots remaining · Funded: ${task.funded_budget.toFixed(2)}
                  </p>
                  <h3 className="text-lg font-bold text-white mt-1">{task.title}</h3>
                </div>
                <span className="text-lg font-bold font-mono tabular-nums text-amber-400 shrink-0">
                  ${task.reward_amount.toFixed(2)}
                </span>
              </div>
              <p className="text-sm text-zinc-300">{task.description}</p>
              <div className="p-3.5 rounded-xl bg-[#09090D] border border-white/10">
                <p className="text-xs font-semibold text-purple-300 mb-1">Instructions</p>
                <p className="text-xs text-zinc-300 leading-relaxed">{task.instructions}</p>
              </div>
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => (user ? setSelectedTask(task) : onRequireAuth())}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Open Submission Form
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 space-y-5">
          {selectedTask && (
            <form onSubmit={handleSubmit} className="bg-[#111118] border border-purple-500/40 rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-amber-400" />
                <h3 className="text-base font-bold text-white">Submit Task Proof</h3>
              </div>
              <p className="text-xs text-zinc-400">
                Task: <span className="text-white font-semibold">{selectedTask.title}</span> · Reward: ${selectedTask.reward_amount.toFixed(2)}
              </p>
              <div>
                <label className="block text-xs text-zinc-300 mb-1.5">Completion Proof Details</label>
                <textarea
                  required
                  rows={4}
                  value={proofText}
                  onChange={(e) => setProofText(e.target.value)}
                  placeholder="Provide your audit summary, verified observations, or completion notes..."
                  className="w-full p-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-300 mb-1.5">Attach Proof Screenshot / Document</label>
                <input
                  type="file"
                  onChange={(e) => setProofFileName(e.target.files?.[0]?.name || '')}
                  className="w-full text-xs text-zinc-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-purple-600 file:text-white file:text-xs file:font-semibold"
                />
                {proofFileName && <p className="text-xs text-zinc-400 mt-1 font-mono">{proofFileName}</p>}
              </div>
              <div>
                <label className="block text-xs text-zinc-300 mb-1.5">Proof Link (Optional)</label>
                <input
                  type="url"
                  value={proofUrl}
                  onChange={(e) => setProofUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-11 px-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
                />
              </div>
              <div className="flex items-center gap-2.5">
                <button type="submit" className="flex-1 h-11 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer">
                  Submit for Verification
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTask(null)}
                  className="h-11 px-4 rounded-xl border border-white/15 text-xs text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Submission Status</h3>
              <FileCheck2 className="w-4 h-4 text-amber-400" />
            </div>
            {!user ? (
              <p className="text-xs text-zinc-400">Sign in to view pending, approved, and rejected submissions.</p>
            ) : submissions.length === 0 ? (
              <p className="text-xs text-zinc-400">No task submissions yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {submissions.map((sub) => (
                  <div key={sub.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white truncate">{sub.task_title}</p>
                      <span
                        className={`text-xs font-semibold capitalize shrink-0 ${
                          sub.status === 'approved'
                            ? 'text-emerald-400'
                            : sub.status === 'rejected'
                            ? 'text-red-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 font-mono tabular-nums">
                      Reward: ${sub.reward_amount.toFixed(2)} {sub.proof_file_name ? `· File: ${sub.proof_file_name}` : ''}
                    </p>
                    {sub.reviewer_note && <p className="text-xs text-zinc-400">Reviewer: {sub.reviewer_note}</p>}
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
