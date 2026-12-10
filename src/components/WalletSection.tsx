import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import { TRANSLATIONS } from '../i18n';
import type {
  IntegrationStatusMap,
  Language,
  TransactionRecord,
  UserAccount,
  WalletRecord,
  WithdrawalRecord,
} from '../types';
import {
  ArrowDownToLine,
  CheckCircle2,
  Clock,
  Lock,
  Phone,
  ShieldCheck,
  Wallet,
} from 'lucide-react';

interface WalletSectionProps {
  language: Language;
  token: string | null;
  user: UserAccount | null;
  onRequireAuth: () => void;
  onBalanceChanged?: () => void;
}

const DEFAULT_MZN_PER_USD = 63.9;

export const WalletSection: React.FC<WalletSectionProps> = ({
  language,
  token,
  user,
  onRequireAuth,
  onBalanceChanged,
}) => {
  const t = TRANSLATIONS[language];
  const [wallet, setWallet] = useState<WalletRecord | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatusMap | null>(null);
  const [mznPerUsd, setMznPerUsd] = useState(DEFAULT_MZN_PER_USD);

  // 5-step M-Pesa Withdrawal Flow State
  const [selectedMethod] = useState<'mpesa'>('mpesa');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [amountMzn, setAmountMzn] = useState('500');
  const [confirmStep, setConfirmStep] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const loadWallet = async () => {
    try {
      const intStatus = await apiFetch<IntegrationStatusMap>('/api/integrations/status');
      setIntegrations(intStatus);
      if (token) {
        const res = await apiFetch<{
          wallet: WalletRecord;
          transactions: TransactionRecord[];
          withdrawals: WithdrawalRecord[];
          integrations: IntegrationStatusMap;
          rules?: { mznPerUsd?: number };
        }>('/api/wallet', {}, token);
        setWallet(res.wallet);
        setTransactions(res.transactions);
        setWithdrawals(res.withdrawals);
        setIntegrations(res.integrations);
        if (res.rules?.mznPerUsd) {
          setMznPerUsd(res.rules.mznPerUsd);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load wallet');
    }
  };

  useEffect(() => {
    void loadWallet();
  }, [token]);

  const parsedMzn = Math.max(0, Number(amountMzn) || 0);
  const estimatedUsd = Math.round((parsedMzn / mznPerUsd) * 100) / 100;
  const availableUsd = wallet?.available_balance ?? 0;
  const availableMzn = Math.round(availableUsd * mznPerUsd * 100) / 100;

  const isPhoneValid = (() => {
    const digits = phoneNumber.replace(/[\s\-().+]/g, '');
    const local = digits.startsWith('258') ? digits.slice(3) : digits;
    return /^8[45]\d{7}$/.test(local);
  })();

  const handleReviewStep = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isPhoneValid) {
      setErrorMsg(
        language === 'pt'
          ? 'Introduza um número M-Pesa válido de Moçambique (começa por 84 ou 85, ex: +258 84 123 4567).'
          : 'Enter a valid Mozambique M-Pesa phone number (starts with 84 or 85, e.g. +258 84 123 4567).'
      );
      return;
    }
    if (parsedMzn < 500) {
      setErrorMsg(
        language === 'pt'
          ? 'O levantamento mínimo por M-Pesa é de 500 MT.'
          : 'Minimum M-Pesa withdrawal is 500 MT.'
      );
      return;
    }
    if (availableUsd < estimatedUsd) {
      setErrorMsg(
        language === 'pt'
          ? `Saldo disponível insuficiente. ${parsedMzn.toFixed(2)} MT requer $${estimatedUsd.toFixed(2)} USD disponíveis (saldo atual: $${availableUsd.toFixed(2)} USD).`
          : `Insufficient available balance. ${parsedMzn.toFixed(2)} MT requires $${estimatedUsd.toFixed(2)} USD available (current balance: $${availableUsd.toFixed(2)} USD).`
      );
      return;
    }

    setConfirmStep(true);
  };

  const handleConfirmWithdrawal = async () => {
    if (!token) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        id: string;
        amountMzn: number;
        amountUsd: number;
        destinationMasked: string;
      }>(
        '/api/wallet/withdraw',
        {
          method: 'POST',
          body: JSON.stringify({
            paymentMethod: selectedMethod,
            phoneNumber,
            amount: parsedMzn,
          }),
        },
        token
      );
      setConfirmStep(false);
      setPhoneNumber('');
      setAmountMzn('500');
      setInfoMsg(
        language === 'pt'
          ? `Pedido confirmado (${res.amountMzn.toFixed(2)} MT para ${res.destinationMasked}). Aguarda aprovação e processamento do administrador.`
          : `Withdrawal confirmed (${res.amountMzn.toFixed(2)} MT to ${res.destinationMasked}). Awaiting Admin approval and processing.`
      );
      await loadWallet();
      onBalanceChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Withdrawal request failed');
      setConfirmStep(false);
    } finally {
      setSubmitting(false);
    }
  };

  const renderWithdrawalStatusLabel = (status: string) => {
    if (status === 'processed') {
      return language === 'pt' ? 'Pago / Processado' : 'Processed / Paid';
    }
    if (status === 'approved') {
      return language === 'pt' ? 'Aprovado (A processar)' : 'Approved (Processing)';
    }
    if (status === 'rejected') {
      return language === 'pt' ? 'Rejeitado (Reembolsado)' : 'Rejected (Refunded)';
    }
    return language === 'pt' ? 'Pendente de Aprovação' : 'Pending Review';
  };

  if (!user) {
    return (
      <div className="bg-[#111118] border border-white/10 rounded-2xl p-8 text-center space-y-4">
        <Wallet className="w-8 h-8 text-amber-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">{t.wallet.title}</h2>
        <p className="text-sm text-zinc-400 max-w-md mx-auto">
          {language === 'pt'
            ? 'Inicie sessão para ver o seu saldo real, solicitar levantamentos via M-Pesa e acompanhar o estado do pagamento.'
            : 'Sign in to inspect your real wallet balances, request M-Pesa withdrawals, and track payout status.'}
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-xl bg-amber-400 text-black text-xs font-semibold cursor-pointer"
        >
          {t.auth.signIn}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">{t.wallet.title}</h1>
        <p className="text-sm text-zinc-400 mt-1">{t.wallet.subtitle}</p>
      </div>

      {/* Balances */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#111118] border border-white/10 rounded-2xl p-5">
          <p className="text-xs text-zinc-400">{t.wallet.available}</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-white mt-1.5">
            ${availableUsd.toFixed(2)}
          </p>
          <p className="text-xs font-mono tabular-nums text-amber-400 mt-1">
            ≈ {availableMzn.toFixed(2)} MT
          </p>
        </div>
        <div className="bg-[#111118] border border-white/10 rounded-2xl p-5">
          <p className="text-xs text-zinc-400">{t.wallet.pending}</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-purple-300 mt-1.5">
            ${(wallet?.pending_balance ?? 0).toFixed(2)}
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            {language === 'pt' ? 'Tarefas em revisão' : 'Tasks awaiting review'}
          </p>
        </div>
        <div className="bg-[#111118] border border-white/10 rounded-2xl p-5">
          <p className="text-xs text-zinc-400">{t.wallet.totalEarned}</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-amber-400 mt-1.5">
            ${(wallet?.total_earnings ?? 0).toFixed(2)}
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            1 USD = {mznPerUsd.toFixed(2)} MT
          </p>
        </div>
      </div>

      {/* Policy Notice */}
      <div className="p-4 rounded-xl bg-[#111118] border border-purple-500/35 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs text-zinc-200 space-y-1">
          <p className="font-semibold text-amber-300">{t.wallet.mozambiqueRule}</p>
          <p className="text-zinc-400">{t.wallet.integrationWarning}</p>
        </div>
      </div>

      {/* Payment Methods & M-Pesa Withdrawal Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white">
            {language === 'pt' ? 'Métodos de Levantamento' : 'Withdrawal Methods'}
          </h2>
          <div className="space-y-3">
            {/* Active First Method: M-Pesa */}
            <div className="p-4 rounded-xl bg-purple-950/30 border border-purple-500/50 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-white">M-Pesa (Mozambique)</p>
                <p className="text-xs text-zinc-300 mt-0.5">
                  {language === 'pt'
                    ? 'Mínimo 500 MT · Aprovação e processamento pelo Admin'
                    : 'Min 500 MT · Admin approval & processing'}
                </p>
              </div>
              <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1 shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                {language === 'pt' ? 'Ativo' : 'Active'}
              </span>
            </div>

            {/* Upcoming Methods */}
            {[
              { label: integrations?.emola?.label || 'e-Mola (Mozambique)', note: language === 'pt' ? 'Disponível em breve' : 'Coming soon' },
              { label: integrations?.binanceUsdtBep20?.label || 'Binance USDT (BEP20)', note: language === 'pt' ? 'Disponível em breve' : 'Coming soon' },
            ].map((item, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-[#09090D] border border-white/10 flex items-center justify-between gap-3 opacity-75"
              >
                <div>
                  <p className="text-sm font-semibold text-zinc-300">{item.label}</p>
                  <p className="text-xs text-zinc-500">{item.note}</p>
                </div>
                <span className="text-xs font-medium text-zinc-500 flex items-center gap-1 shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                  {language === 'pt' ? 'Em breve' : 'Later'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">{t.wallet.withdrawHeading}</h2>
            <ArrowDownToLine className="w-4 h-4 text-amber-400" />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="p-3 rounded-xl bg-purple-950/60 border border-purple-500/40 text-xs text-purple-100">
              {infoMsg}
            </div>
          )}

          {!confirmStep ? (
            <form onSubmit={handleReviewStep} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-300 mb-1.5">
                  {language === 'pt' ? '1. Método de Levantamento' : '1. Withdrawal Method'}
                </label>
                <div className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-purple-500/40 text-sm text-white flex items-center justify-between">
                  <span>M-Pesa (Mozambique · 84 / 85)</span>
                  <span className="text-xs font-semibold text-amber-400">500 MT Min</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs text-zinc-300 mb-1.5">
                    {language === 'pt' ? '2. Número de Telefone M-Pesa' : '2. M-Pesa Phone Number'}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3.5" />
                    <input
                      type="tel"
                      required
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+258 84 123 4567"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm font-mono text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-zinc-300 mb-1.5">
                    {language === 'pt' ? '3. Valor a Levantar (MT)' : '3. Amount to Withdraw (MT)'}
                  </label>
                  <input
                    type="number"
                    min={500}
                    step="1"
                    required
                    value={amountMzn}
                    onChange={(e) => setAmountMzn(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/15 text-sm font-mono text-white"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#09090D] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-zinc-400">
                  {language === 'pt' ? 'Dedução estimada da carteira:' : 'Estimated wallet deduction:'}
                </span>
                <span className="font-mono tabular-nums font-bold text-amber-400">
                  ${estimatedUsd.toFixed(2)} USD ({parsedMzn.toFixed(2)} MT)
                </span>
              </div>

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-semibold cursor-pointer transition-colors"
              >
                {language === 'pt' ? '4. Rever e Confirmar Pedido' : '4. Review & Confirm Withdrawal'}
              </button>
            </form>
          ) : (
            <div className="p-5 rounded-2xl bg-[#09090D] border border-amber-400/40 space-y-4">
              <div>
                <p className="text-xs font-semibold text-amber-400">
                  {language === 'pt' ? 'Confirmar Pedido de Levantamento' : 'Confirm Withdrawal Request'}
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {language === 'pt'
                    ? 'Verifique os dados antes de enviar para aprovação do administrador.'
                    : 'Verify the payout details before submitting for Administrator review.'}
                </p>
              </div>

              <div className="space-y-2 text-xs border-y border-white/10 py-3">
                <div className="flex justify-between">
                  <span className="text-zinc-400">{language === 'pt' ? 'Método' : 'Method'}</span>
                  <span className="font-semibold text-white">M-Pesa (Mozambique)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">{language === 'pt' ? 'Telefone M-Pesa' : 'M-Pesa Phone'}</span>
                  <span className="font-mono text-white">{phoneNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">{language === 'pt' ? 'Valor' : 'Amount'}</span>
                  <span className="font-mono tabular-nums font-bold text-amber-400">
                    {parsedMzn.toFixed(2)} MT (${estimatedUsd.toFixed(2)} USD)
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmWithdrawal()}
                  className="flex-1 h-11 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? t.common.loading
                    : language === 'pt'
                    ? 'Confirmar Levantamento M-Pesa'
                    : 'Confirm M-Pesa Withdrawal'}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmStep(false)}
                  className="h-11 px-4 rounded-xl border border-white/15 text-xs text-zinc-300 cursor-pointer"
                >
                  {language === 'pt' ? 'Editar' : 'Edit'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Withdrawal Status Tracker & Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">{t.wallet.withdrawals}</h3>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          {withdrawals.length === 0 ? (
            <p className="text-xs text-zinc-400">
              {language === 'pt' ? 'Nenhum pedido de levantamento registado.' : 'No withdrawal requests recorded yet.'}
            </p>
          ) : (
            <div className="divide-y divide-white/10">
              {withdrawals.map((w) => (
                <div key={w.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        M-Pesa · {w.destination_masked}
                      </p>
                      <p className="text-xs text-zinc-400">
                        {w.created_at.slice(0, 10)} ·{' '}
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
                          {renderWithdrawalStatusLabel(w.status)}
                        </span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-sm font-bold font-mono tabular-nums text-white block">
                        {w.amount.toFixed(2)} {w.currency}
                      </span>
                      {w.amount_usd > 0 && (
                        <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                          ${w.amount_usd.toFixed(2)} USD
                        </span>
                      )}
                    </div>
                  </div>
                  {w.mpesa_reference && (
                    <p className="text-xs font-mono text-emerald-300">M-Pesa Ref: {w.mpesa_reference}</p>
                  )}
                  {w.admin_note && <p className="text-xs text-zinc-400">{w.admin_note}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-3">
          <h3 className="text-base font-bold text-white">{t.wallet.transactions}</h3>
          {transactions.length === 0 ? (
            <p className="text-xs text-zinc-400">{t.wallet.noTransactions}</p>
          ) : (
            <div className="divide-y divide-white/10">
              {transactions.map((tx) => (
                <div key={tx.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-white">{tx.note || tx.type}</p>
                    <p className="text-xs text-zinc-400 font-mono">
                      {tx.provider} · {tx.status} · {tx.created_at.slice(0, 10)}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-bold font-mono tabular-nums shrink-0 ${
                      tx.amount < 0 ? 'text-purple-300' : 'text-amber-400'
                    }`}
                  >
                    {tx.amount < 0 ? `-$${Math.abs(tx.amount).toFixed(2)}` : `+$${tx.amount.toFixed(2)}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
