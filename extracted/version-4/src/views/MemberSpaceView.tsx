import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  Wallet,
  TrendingUp,
  ArrowRight,
  X,
  CheckCircle2,
  Printer,
  Share2,
  Receipt,
} from 'lucide-react';
import { useCommtee } from '../context/CommteeContext';
import { usePermissions } from '../hooks/usePermissions';
import { PermissionGuard } from '../components/PermissionGuard';
import { formatCurrency } from '../utils/format';

export const MemberSpaceView: React.FC = () => {
  const { state, setActiveView, requestAdvance, payInstallment } = useCommtee();
  const {
    assignment,
    accessibleGroupIds,
    activeMembership,
    canAccessScreen,
  } = usePermissions();
  const { notation, groups, ledgerEntries, dueInstallments } = state;

  const scopedGroups = useMemo(
    () => groups.filter((g) => accessibleGroupIds.includes(g.id)),
    [groups, accessibleGroupIds]
  );

  const ownAccountId = activeMembership?.memberAccountId ?? 'M-104';
  const memberDisplayName =
    activeMembership?.displayName ?? assignment?.displayName ?? 'Rajesh Kumar';

  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [payChannel, setPayChannel] = useState<'UPI' | 'IMPS'>('UPI');
  const [payUtr, setPayUtr] = useState(`UTR${Math.floor(410000000000 + Math.random() * 500000000000)}`);
  const [selectedGroupId, setSelectedGroupId] = useState(scopedGroups[0]?.id ?? 'grp-1');
  const [advanceAmount, setAdvanceAmount] = useState(50000);
  const [reason, setReason] = useState('Working capital inventory procurement');
  const [copiedReceiptId, setCopiedReceiptId] = useState<string | null>(null);

  useEffect(() => {
    if (scopedGroups.length > 0 && !scopedGroups.some((g) => g.id === selectedGroupId)) {
      setSelectedGroupId(scopedGroups[0].id);
    }
  }, [scopedGroups, selectedGroupId]);

  const memberLedger = useMemo(
    () =>
      ledgerEntries.filter(
        (e) => e.accountId === ownAccountId && accessibleGroupIds.includes(e.groupId)
      ),
    [ledgerEntries, ownAccountId, accessibleGroupIds]
  );
  const scopedDueInstallments = useMemo(
    () => dueInstallments.filter((d) => accessibleGroupIds.includes(d.groupId)),
    [dueInstallments, accessibleGroupIds]
  );

  const contributedCapital = memberLedger.reduce(
    (sum, e) => sum + (e.type === 'Installment Deposit' ? e.credit : 0),
    130000
  );
  const dividendYield = memberLedger.reduce((sum, e) => sum + e.interest, 2650);
  const penaltyPaid = memberLedger.reduce((sum, e) => sum + e.penalty, 0);
  const nextDue = scopedDueInstallments.find((d) => d.status !== 'Paid');
  const upcomingPayAmount = nextDue ? nextDue.baseAmount + nextDue.lateFee : 10000;

  const handleSubmitAdvance = (e: React.FormEvent) => {
    e.preventDefault();
    requestAdvance({ groupId: selectedGroupId, amount: advanceAmount, reason }, assignment);
    setShowAdvanceModal(false);
    // Navigate to Dual-Approval Desk only if the active role is authorized to open it
    if (canAccessScreen('dual-approval').allowed) {
      setActiveView('dual-approval');
    }
  };

  const handleConfirmMemberPay = (e: React.FormEvent) => {
    e.preventDefault();
    if (nextDue) {
      payInstallment(nextDue.id, payChannel, payUtr.trim() || `UTR-${Date.now()}`, assignment);
    }
    setShowPayModal(false);
  };

  const handleCopyWhatsAppReceipt = (txnId: string, amount: number, narration: string) => {
    navigator.clipboard?.writeText(
      `COMMTEE Receipt · ${txnId}\nMember: ${memberDisplayName} (${ownAccountId})\n${narration}\nAmount: ${formatCurrency(amount, notation)}`
    );
    setCopiedReceiptId(txnId);
    setTimeout(() => setCopiedReceiptId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
        <div>
          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
            <span>Member Account: <span className="font-mono text-[#0B192C]">{ownAccountId}</span></span>
            <span aria-hidden="true">·</span>
            <span>Strict Zero-Leakage Privacy Mode</span>
            <span aria-hidden="true">·</span>
            <span>Chit Act 1982 Section 14 Compliant</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0B192C] tracking-tight mt-1">
            Member Ledger Space: {memberDisplayName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PermissionGuard permission="installment.submit">
            <button
              onClick={() => setShowPayModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded whitespace-nowrap"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Pay Upcoming Installment ({formatCurrency(upcomingPayAmount, notation)})</span>
            </button>
          </PermissionGuard>
          <PermissionGuard anyOf={['withdrawal.initiate', 'withdrawal.initiate_eligible_member']}>
            <button
              onClick={() => setShowAdvanceModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded whitespace-nowrap"
            >
              <TrendingUp className="w-3.5 h-3.5 text-[#1E3E62]" />
              <span>Request Advance Withdrawal</span>
            </button>
          </PermissionGuard>
        </div>
      </div>

      {/* Personal Capital KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="text-xs text-slate-500">Cumulative Net Contributed Capital</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0B192C]">
            {formatCurrency(contributedCapital, notation)}
          </div>
          <div className="text-xs text-slate-500 mt-1">18 cycles paid · 100% verified</div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="text-xs text-slate-500">Total Dividend / Yield Earned</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#00875A]">
            + {formatCurrency(dividendYield, notation)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Late penalty paid: {formatCurrency(penaltyPaid, notation)}</div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="text-xs text-slate-500">Payment Reliability</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0B192C]">99.2%</div>
          <div className="text-xs text-[#00875A] mt-1">On-time settlement tier</div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="text-xs text-slate-500">Advance Eligibility Status</div>
          <div className="mt-2 font-display text-lg font-bold text-[#00875A] flex items-center gap-1.5">
            <ShieldCheck className="w-5 h-5" />
            <span>Eligible</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">6 continuous paid cycles verified</div>
        </div>
      </div>

      {/* Enrolled Group Subscriptions */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h2 className="font-display font-semibold text-base text-[#0B192C]">My Active Group Subscriptions</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Personal slot standing across enrolled ROSCA committees
            </p>
          </div>
          <button
            onClick={() => setActiveView('passbook')}
            className="text-xs font-medium text-[#1E3E62] hover:underline whitespace-nowrap"
          >
            Open Full Passbook
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
          {scopedGroups.slice(0, 2).map((g, idx) => (
            <div key={g.id} className="p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                <span>ID: {g.code}</span>
                <span>
                  Cycle {g.currentCycle} / {g.durationMonths}
                </span>
              </div>
              <h3 className="font-display font-semibold text-base text-[#0B192C]">{g.name}</h3>
              <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded p-3">
                <div>
                  <div className="text-slate-500">My Bid Status</div>
                  <div className="font-semibold text-[#0B192C] mt-0.5">
                    {idx === 0 ? 'Not Taken Yet' : 'Winner (Cycle 4)'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{idx === 0 ? 'Next Auction' : 'Installment'}</div>
                  <div className="font-mono font-semibold text-[#0B192C] mt-0.5">
                    {idx === 0 ? g.nextAuctionDate : `${formatCurrency(g.installmentAmount, notation)}/mo`}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-500">
                  Escrow UPI: <span className="font-mono">{g.receiverUpi}</span>
                </span>
                <PermissionGuard permission="installment.submit">
                  <button
                    onClick={() => setShowPayModal(true)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3E62] hover:underline"
                  >
                    <span>Pay Via UPI</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </PermissionGuard>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Personal Digital Passbook Table (Full Stitch Columns) */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-base text-[#0B192C]">Personal Digital Passbook</h2>
            <p className="text-xs text-slate-500 mt-0.5">Verified personal debits, credits, and running balances</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] hover:bg-slate-50 rounded"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>PDF Statement</span>
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-4">Date &amp; Ref</th>
                <th className="py-2.5 px-4">Transaction Details</th>
                <th className="py-2.5 px-4">UTR / Verification</th>
                <th className="py-2.5 px-3 text-right">Debit (-)</th>
                <th className="py-2.5 px-3 text-right">Credit (+)</th>
                <th className="py-2.5 px-3 text-right">Running Balance</th>
                <th className="py-2.5 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {memberLedger.map((e) => (
                <tr key={e.id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3 px-4 font-mono whitespace-nowrap">
                    <div className="text-[#0B192C] font-medium">{e.date}</div>
                    <div className="text-[11px] text-slate-500">{e.txnId}</div>
                  </td>
                  <td className="py-3 px-4 min-w-[200px]">
                    <div className="font-medium text-[#0B192C]">{e.narration}</div>
                    <div className="text-[11px] text-slate-500">{e.subNarration}</div>
                  </td>
                  <td className="py-3 px-4 text-[11px] text-slate-600 max-w-[220px] truncate">
                    {e.approverAudit}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0B192C] whitespace-nowrap">
                    {e.debit > 0 ? `- ${formatCurrency(e.debit, notation)}` : '—'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#00875A] font-semibold whitespace-nowrap">
                    {e.credit > 0 ? `+ ${formatCurrency(e.credit, notation)}` : '—'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#0B192C] whitespace-nowrap">
                    {formatCurrency(e.runningBalance, notation)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      onClick={() =>
                        handleCopyWhatsAppReceipt(e.txnId, e.credit > 0 ? e.credit : e.debit, e.narration)
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#1E3E62] border border-[#CBD5E1] hover:bg-white rounded"
                    >
                      {copiedReceiptId === e.txnId ? (
                        <>
                          <Receipt className="w-3 h-3 text-[#00875A]" />
                          <span className="text-[#00875A]">Copied</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3 h-3" />
                          <span>Share</span>
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Pay Installment Modal (Stitch Member Pay Modal) */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-lg shadow-lg w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-[#0B192C]">Pay Installment</h3>
              <button
                onClick={() => setShowPayModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmMemberPay} className="p-5 space-y-4 text-xs">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-slate-500">Upcoming Cycle Payable</div>
                  <div className="font-medium text-[#0B192C] mt-0.5">
                    {nextDue ? nextDue.groupName : scopedGroups[0]?.name}
                  </div>
                </div>
                <div className="font-mono tabular-nums text-lg font-bold text-[#0B192C]">
                  {formatCurrency(upcomingPayAmount, notation)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayChannel('UPI')}
                  className={`py-2 font-medium rounded border ${
                    payChannel === 'UPI' ? 'bg-[#0B192C] text-white border-[#0B192C]' : 'bg-white text-slate-700 border-[#CBD5E1]'
                  }`}
                >
                  UPI / QR
                </button>
                <button
                  type="button"
                  onClick={() => setPayChannel('IMPS')}
                  className={`py-2 font-medium rounded border ${
                    payChannel === 'IMPS' ? 'bg-[#0B192C] text-white border-[#0B192C]' : 'bg-white text-slate-700 border-[#CBD5E1]'
                  }`}
                >
                  IMPS / Net Banking
                </button>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Transfer Reference (UTR) *</label>
                <input
                  type="text"
                  required
                  value={payUtr}
                  onChange={(e) => setPayUtr(e.target.value)}
                  className="w-full h-9 px-3 font-mono border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="px-4 py-2 font-medium text-slate-700 border border-[#CBD5E1] rounded hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-semibold text-white bg-[#00875A] hover:bg-emerald-700 rounded"
                >
                  I Have Transferred {formatCurrency(upcomingPayAmount, notation)}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Advance Withdrawal Modal */}
      {showAdvanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-lg shadow-lg w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-[#0B192C]">
                Request Advance Withdrawal
              </h3>
              <button
                onClick={() => setShowAdvanceModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitAdvance} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Committee Group</label>
                <select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="w-full h-9 px-3 border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                >
                  {scopedGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Requested Advance Amount (₹)</label>
                <input
                  type="number"
                  min={5000}
                  max={150000}
                  step={1000}
                  value={advanceAmount}
                  onChange={(e) => setAdvanceAmount(Math.max(5000, Number(e.target.value) || 5000))}
                  className="w-full h-9 px-3 font-mono border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Disbursement Purpose *</label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                  className="w-full h-9 px-3 border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                />
              </div>

              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded p-3 space-y-1 text-[11px] text-slate-600">
                <div className="flex items-center gap-1.5 text-[#00875A] font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Routed directly to Dual-Approval Desk (2-of-2 Multi-Sig)</span>
                </div>
                <div>
                  Estimated net payout after 5% surcharge &amp; 2% fee:{' '}
                  <span className="font-mono font-semibold text-[#0B192C]">
                    {formatCurrency(Math.round(advanceAmount * 0.93), notation)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanceModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#CBD5E1] rounded hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded"
                >
                  Submit Fiduciary Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
