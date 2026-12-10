import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import type { FreelanceOrder, FreelanceService, UserAccount } from '../types';
import { Briefcase, Plus } from 'lucide-react';

interface FreelanceSectionProps {
  token: string | null;
  user: UserAccount | null;
  onRequireAuth: () => void;
}

export const FreelanceSection: React.FC<FreelanceSectionProps> = ({ token, user, onRequireAuth }) => {
  const [services, setServices] = useState<FreelanceService[]>([]);
  const [orders, setOrders] = useState<FreelanceOrder[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newService, setNewService] = useState({
    title: '',
    category: 'Design & Creative',
    description: '',
    priceAmount: 25,
    deliveryDays: 3,
  });
  const [proposalTarget, setProposalTarget] = useState<FreelanceService | null>(null);
  const [proposalNote, setProposalNote] = useState('');
  const [deliverableNote, setDeliverableNote] = useState('');
  const [deliverableUrl, setDeliverableUrl] = useState('');
  const [activeDeliveryOrderId, setActiveDeliveryOrderId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const sRes = await apiFetch<{ services: FreelanceService[] }>('/api/freelance/services');
      setServices(sRes.services);
      if (token) {
        const oRes = await apiFetch<{ orders: FreelanceOrder[] }>('/api/freelance/orders', {}, token);
        setOrders(oRes.orders);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load Freelance Marketplace');
    }
  };

  useEffect(() => {
    void loadData();
  }, [token]);

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch(
        '/api/freelance/services',
        {
          method: 'POST',
          body: JSON.stringify(newService),
        },
        token
      );
      setStatusMsg('Freelance service listing created.');
      setShowCreate(false);
      setNewService({ title: '', category: 'Design & Creative', description: '', priceAmount: 25, deliveryDays: 3 });
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create service');
    }
  };

  const handleSendProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !proposalTarget) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch(
        '/api/freelance/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            serviceId: proposalTarget.id,
            proposalNote,
            agreedAmount: proposalTarget.price_amount,
          }),
        },
        token
      );
      setStatusMsg(`Proposal sent to @${proposalTarget.username}.`);
      setProposalTarget(null);
      setProposalNote('');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send proposal');
    }
  };

  const handleOrderAction = async (orderId: string, action: 'accept' | 'deliver' | 'complete') => {
    if (!token) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ ok: boolean; note?: string }>(
        `/api/freelance/orders/${orderId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            action,
            deliverableNote: action === 'deliver' ? deliverableNote : undefined,
            deliverableUrl: action === 'deliver' ? deliverableUrl : undefined,
          }),
        },
        token
      );
      setStatusMsg(res.note || `Order updated (${action}).`);
      setActiveDeliveryOrderId(null);
      setDeliverableNote('');
      setDeliverableUrl('');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update order');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Freelance Marketplace</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Publish services, submit client proposals, upload completed deliverables, and manage order milestones.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (user ? setShowCreate((v) => !v) : onRequireAuth())}
          className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-2 self-start cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Create Service Listing</span>
        </button>
      </div>

      {errorMsg && <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">{errorMsg}</div>}
      {statusMsg && <div className="p-3 rounded-xl bg-purple-950/60 border border-purple-500/40 text-xs text-purple-100">{statusMsg}</div>}

      {showCreate && (
        <form onSubmit={handleCreateService} className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white">New Freelance Service</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              required
              placeholder="Service title"
              value={newService.title}
              onChange={(e) => setNewService({ ...newService, title: e.target.value })}
              className="sm:col-span-2 h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
            />
            <input
              placeholder="Category"
              value={newService.category}
              onChange={(e) => setNewService({ ...newService, category: e.target.value })}
              className="h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
            />
          </div>
          <textarea
            required
            rows={3}
            placeholder="Describe deliverables, revisions, and scope..."
            value={newService.description}
            onChange={(e) => setNewService({ ...newService, description: e.target.value })}
            className="w-full p-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
          />
          <div className="grid grid-cols-2 gap-4 max-w-md">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Price (USD)</label>
              <input
                type="number"
                min={5}
                value={newService.priceAmount}
                onChange={(e) => setNewService({ ...newService, priceAmount: Number(e.target.value) })}
                className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Delivery Days</label>
              <input
                type="number"
                min={1}
                max={60}
                value={newService.deliveryDays}
                onChange={(e) => setNewService({ ...newService, deliveryDays: Number(e.target.value) })}
                className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm font-mono text-white"
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer">
              Publish Service
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2.5 rounded-xl border border-white/15 text-xs text-zinc-300 cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          {services.map((srv) => (
            <div key={srv.id} className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-zinc-400">
                    @{srv.username} · {srv.country} · {srv.category} · {srv.delivery_days}d delivery
                  </p>
                  <h3 className="text-lg font-bold text-white mt-1">{srv.title}</h3>
                </div>
                <span className="text-lg font-bold font-mono tabular-nums text-amber-400 shrink-0">
                  ${srv.price_amount.toFixed(2)}
                </span>
              </div>
              <p className="text-sm text-zinc-300">{srv.description}</p>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => (user ? setProposalTarget(srv) : onRequireAuth())}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Submit Proposal / Order
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 space-y-5">
          {proposalTarget && (
            <form onSubmit={handleSendProposal} className="bg-[#111118] border border-purple-500/40 rounded-2xl p-6 space-y-4">
              <h3 className="text-base font-bold text-white">Order Proposal: {proposalTarget.title}</h3>
              <p className="text-xs text-zinc-400">
                Freelancer: @{proposalTarget.username} · Rate: ${proposalTarget.price_amount.toFixed(2)}
              </p>
              <textarea
                required
                rows={4}
                value={proposalNote}
                onChange={(e) => setProposalNote(e.target.value)}
                placeholder="Outline project scope, timeline, and acceptance criteria..."
                className="w-full p-3 rounded-xl bg-[#09090D] border border-white/15 text-sm text-white"
              />
              <div className="flex items-center gap-2.5">
                <button type="submit" className="flex-1 h-11 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer">
                  Send Proposal
                </button>
                <button type="button" onClick={() => setProposalTarget(null)} className="h-11 px-4 rounded-xl border border-white/15 text-xs text-zinc-300 cursor-pointer">
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Active Orders & Proposals</h3>
              <Briefcase className="w-4 h-4 text-amber-400" />
            </div>
            {!user ? (
              <p className="text-xs text-zinc-400">Sign in to manage client proposals and deliverables.</p>
            ) : orders.length === 0 ? (
              <p className="text-xs text-zinc-400">No freelance orders yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {orders.map((ord) => {
                  const isFreelancer = ord.freelancer_id === user.id;
                  const isClient = ord.client_id === user.id;
                  return (
                    <div key={ord.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-white">{ord.service_title}</p>
                          <p className="text-xs text-zinc-400">
                            Client: @{ord.client_username} · Freelancer: @{ord.freelancer_username}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-amber-400 capitalize">{ord.status.replace('_', ' ')}</span>
                      </div>
                      <p className="text-xs text-zinc-300">{ord.proposal_note}</p>
                      {ord.deliverable_note && (
                        <p className="text-xs text-purple-300">Deliverable: {ord.deliverable_note}</p>
                      )}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {isFreelancer && ord.status === 'proposal' && (
                          <button
                            type="button"
                            onClick={() => void handleOrderAction(ord.id, 'accept')}
                            className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            Accept Proposal
                          </button>
                        )}
                        {isFreelancer && (ord.status === 'proposal' || ord.status === 'in_progress') && (
                          <button
                            type="button"
                            onClick={() => setActiveDeliveryOrderId(ord.id)}
                            className="px-3 py-1.5 rounded-lg bg-amber-400 text-black text-xs font-semibold cursor-pointer"
                          >
                            Upload Completed Work
                          </button>
                        )}
                        {isClient && ord.status === 'delivered' && (
                          <button
                            type="button"
                            onClick={() => void handleOrderAction(ord.id, 'complete')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500 text-black text-xs font-semibold cursor-pointer"
                          >
                            Approve Delivery
                          </button>
                        )}
                      </div>
                      {activeDeliveryOrderId === ord.id && (
                        <div className="mt-2 p-3 rounded-xl bg-[#09090D] border border-white/15 space-y-2">
                          <input
                            placeholder="Deliverable summary note"
                            value={deliverableNote}
                            onChange={(e) => setDeliverableNote(e.target.value)}
                            className="w-full h-10 px-3 rounded-lg bg-[#111118] border border-white/15 text-xs text-white"
                          />
                          <input
                            type="url"
                            placeholder="Deliverable URL (https://...)"
                            value={deliverableUrl}
                            onChange={(e) => setDeliverableUrl(e.target.value)}
                            className="w-full h-10 px-3 rounded-lg bg-[#111118] border border-white/15 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => void handleOrderAction(ord.id, 'deliver')}
                            className="px-3.5 py-2 rounded-lg bg-amber-400 text-black text-xs font-semibold cursor-pointer"
                          >
                            Submit Deliverable
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
