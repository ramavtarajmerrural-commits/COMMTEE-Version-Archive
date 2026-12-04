import React, { useState } from 'react';
import {
  Clock,
  ArrowRight,
  CheckCircle2,
  BookOpen,
  X,
  AlertTriangle,
  Calendar,
  Copy,
  Check,
  QrCode,
  Landmark,
  Banknote,
  ShieldCheck,
} from 'lucide-react';
import { useCommtee } from '../context/CommteeContext';
import { usePermissions } from '../hooks/usePermissions';
import { PermissionGuard } from '../components/PermissionGuard';
import { DueInstallment } from '../types';
import { formatCurrency } from '../utils/format';

export const QuickPayView: React.FC = () => {
  const {
    state,
    payInstallment,
    approveVerification,
    flagVerification,
    setActiveView,
  } = useCommtee();
  const { assignment, accessibleGroupIds, hasPermission } = usePermissions();
  const { notation, dueInstallments, pendingVerifications, groups, activeGroupId } = state;

  const activeGroup =
    groups.find((g) => g.id === activeGroupId && accessibleGroupIds.includes(g.id)) ??
    groups.find((g) => accessibleGroupIds.includes(g.id)) ??
    groups[0];

  const scopedDueInstallments = dueInstallments.filter((d) =>
    accessibleGroupIds.includes(d.groupId)
  );
  const scopedVerifications = pendingVerifications.filter((v) =>
    accessibleGroupIds.includes(v.groupId)
  );
  const canSubmitInstallment = hasPermission('installment.submit');

  const [filter, setFilter] = useState<'all' | 'overdue' | 'paid'>('all');
  const [selected, setSelected] = useState<DueInstallment | null>(null);
  const [mode, setMode] = useState<'UPI' | 'IMPS' | 'Cash'>('UPI');
  const [utr, setUtr] = useState('');

  // Inline Payment Settlement Gateway tab
  const [gatewayTab, setGatewayTab] = useState<'upi' | 'bank' | 'cash'>('upi');
  const [gatewayAmount, setGatewayAmount] = useState(10000);
  const [gatewayRef, setGatewayRef] = useState('');
  const [copiedVpa, setCopiedVpa] = useState(false);
  const [gatewayFeedback, setGatewayFeedback] = useState<string | null>(null);
  const [rejectModalItem, setRejectModalItem] = useState<{ id: string; label: string } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const filtered = scopedDueInstallments.filter((d) => {
    if (filter === 'overdue') return d.status === 'Overdue';
    if (filter === 'paid') return d.status === 'Paid';
    return d.status !== 'Paid';
  });

  const activeCount = scopedDueInstallments.filter((d) => d.status !== 'Paid').length;
  const overdueCount = scopedDueInstallments.filter((d) => d.status === 'Overdue').length;
  const paidCount = scopedDueInstallments.filter((d) => d.status === 'Paid').length;
  const totalOutstanding = scopedDueInstallments
    .filter((d) => d.status !== 'Paid')
    .reduce((acc, d) => acc + d.baseAmount + d.lateFee, 0);

  const openCheckout = (item: DueInstallment) => {
    if (!canSubmitInstallment) return;
    setSelected(item);
    setMode('UPI');
    setUtr(`UTR${Math.floor(400000000000 + Math.random() * 599999999999)}`);
  };

  const handleConfirmPay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    payInstallment(selected.id, mode, utr.trim() || `UTR-${Date.now()}`, assignment);
    setSelected(null);
  };

  const handleCopyVpa = () => {
    if (!activeGroup) return;
    navigator.clipboard?.writeText(activeGroup.receiverUpi);
    setCopiedVpa(true);
    setTimeout(() => setCopiedVpa(false), 1800);
  };

  const handleInlineGatewaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetDue = scopedDueInstallments.find((d) => d.status !== 'Paid');
    const resolvedMode: 'UPI' | 'IMPS' | 'Cash' =
      gatewayTab === 'upi' ? 'UPI' : gatewayTab === 'bank' ? 'IMPS' : 'Cash';
    const ref = gatewayRef.trim() || `${resolvedMode}-${Math.floor(100000000 + Math.random() * 900000000)}`;
    if (targetDue) {
      payInstallment(targetDue.id, resolvedMode, ref, assignment);
      setGatewayFeedback(`Posted ${formatCurrency(targetDue.baseAmount + targetDue.lateFee, notation)} via ${resolvedMode} (${ref}).`);
    } else {
      setGatewayFeedback(`Voucher recorded for ${formatCurrency(gatewayAmount, notation)} via ${resolvedMode} (${ref}).`);
    }
    setGatewayRef('');
    setTimeout(() => setGatewayFeedback(null), 4000);
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalItem || rejectReason.trim().length < 3) return;
    flagVerification(rejectModalItem.id, rejectReason.trim(), assignment);
    setRejectModalItem(null);
    setRejectReason('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
        <div>
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span>Settlement &amp; Liquidity Gateway</span>
            <span aria-hidden="true">·</span>
            <span>Cycle Cut-off: 23:59 IST</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0B192C] tracking-tight mt-1">
            Quick Pay Installments
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveView('passbook')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Passbook Summary</span>
          </button>
        </div>
      </div>

      {/* Filter Bar & Aggregate Due Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center bg-[#F1F5F9] p-1 rounded border border-[#E2E8F0] self-start">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              filter === 'all' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            All Active Due ({activeCount})
          </button>
          <button
            onClick={() => setFilter('overdue')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              filter === 'overdue' ? 'bg-white text-[#E11D48] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Grace Expiring ({overdueCount})
          </button>
          <button
            onClick={() => setFilter('paid')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              filter === 'paid' ? 'bg-white text-[#00875A] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Settled ({paidCount})
          </button>
        </div>

        <div className="text-xs text-slate-600 flex items-center gap-2">
          <span>Aggregate Outstanding:</span>
          <span className="font-mono tabular-nums font-semibold text-sm text-[#0B192C]">
            {formatCurrency(totalOutstanding, notation)}
          </span>
        </div>
      </div>

      {/* Installment Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-8 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-[#00875A] mx-auto" />
          <h3 className="font-display font-semibold text-[#0B192C]">No installments in this queue</h3>
          <p className="text-sm text-slate-500">
            All scheduled payments for this filter have been cleared and reconciled in your Digital Passbook.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const total = item.baseAmount + item.lateFee;
            const isOverdue = item.status === 'Overdue';
            const isPaid = item.status === 'Paid';
            return (
              <div
                key={item.id}
                className="bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`font-semibold inline-flex items-center gap-1.5 ${
                        isOverdue
                          ? 'text-[#E11D48]'
                          : isPaid
                          ? 'text-[#00875A]'
                          : item.status === 'Due Soon'
                          ? 'text-[#D97706]'
                          : 'text-slate-600'
                      }`}
                    >
                      {isOverdue ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : isPaid ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      <span>{item.status}</span>
                    </span>
                    <span className="text-slate-500 font-mono text-[11px]">{item.dueDate}</span>
                  </div>

                  <div>
                    <h2 className="font-display font-semibold text-base text-[#0B192C]">
                      {item.groupName}
                    </h2>
                    <div className="text-xs text-slate-500 mt-0.5 font-mono">
                      {item.slotNumber} · {item.cycleLabel}
                    </div>
                  </div>

                  <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Base Installment</span>
                      <span className="font-mono tabular-nums text-[#0B192C]">
                        {formatCurrency(item.baseAmount, notation)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Late Surcharge</span>
                      <span
                        className={`font-mono tabular-nums ${
                          item.lateFee > 0 ? 'text-[#E11D48] font-medium' : 'text-[#00875A]'
                        }`}
                      >
                        {item.lateFee > 0 ? `+ ${formatCurrency(item.lateFee, notation)}` : 'Zero Late Fee'}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700">Total Payable</span>
                      <span className="font-mono tabular-nums text-lg font-bold text-[#0B192C]">
                        {formatCurrency(total, notation)}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 leading-relaxed">
                    {isPaid ? (
                      <div className="font-mono text-[11px] text-[#00875A]">
                        Paid via {item.paymentMode} · {item.utr} · {item.paidAt}
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{item.graceRemainingLabel}</span>
                        </div>
                        {isOverdue && (
                          <p className="text-[11px] text-[#E11D48] mt-1">
                            After cutoff, Tier-2 default penalty ({formatCurrency(item.tier2Penalty, notation)}) applies automatically.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {isPaid ? (
                  <button
                    onClick={() => setActiveView('passbook')}
                    className="w-full py-2.5 px-4 text-xs font-medium text-[#0B192C] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] rounded transition-colors"
                  >
                    View Passbook Receipt
                  </button>
                ) : (
                  <PermissionGuard
                    permission="installment.submit"
                    fallback={
                      <div className="w-full py-2 px-3 text-[11px] font-medium text-slate-500 bg-[#F8FAFC] border border-[#E2E8F0] rounded text-center">
                        Verification Role · Submission Disabled
                      </div>
                    }
                  >
                    <button
                      onClick={() => openCheckout(item)}
                      className={`w-full py-2.5 px-4 text-xs font-semibold text-white rounded flex items-center justify-center gap-2 transition-colors ${
                        isOverdue
                          ? 'bg-[#E11D48] hover:bg-rose-700'
                          : 'bg-[#0B192C] hover:bg-[#1E3E62]'
                      }`}
                    >
                      <span>Pay {formatCurrency(total, notation)} Now</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </PermissionGuard>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Payment Settlement Gateway Panel (Stitch 3-Method Gateway) */}
      <PermissionGuard
        permission="installment.submit"
        fallback={
          <div className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-5 py-4 flex items-start gap-2.5 text-xs text-slate-700">
            <ShieldCheck className="w-4 h-4 text-[#1E3E62] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#0B192C]">Operator Verification Mode:</span>{' '}
              Your Group Manager role verifies incoming installment UTR proofs below. Direct member payment submission is restricted to subscribing members and committee admins.
            </div>
          </div>
        }
      >
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
            <div>
              <h2 className="font-display font-semibold text-base text-[#0B192C]">
                Payment Settlement Gateway
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Maker-Checker Authorization Protocol · Submit UPI, NEFT/RTGS UTR, or Cash handover vouchers
              </p>
            </div>
            <div className="inline-flex items-center bg-[#F1F5F9] p-1 rounded border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setGatewayTab('upi')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                  gatewayTab === 'upi' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Instant UPI</span>
              </button>
              <button
                type="button"
                onClick={() => setGatewayTab('bank')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                  gatewayTab === 'bank' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600'
                }`}
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>NEFT / RTGS / UTR</span>
              </button>
              <button
                type="button"
                onClick={() => setGatewayTab('cash')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                  gatewayTab === 'cash' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600'
                }`}
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>Cash Handover</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleInlineGatewaySubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-xs">
            <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded p-4 space-y-2.5">
              <div className="font-semibold text-[#0B192C]">Escrow Collection Endpoint</div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
                <span className="text-slate-500">Committee</span>
                <span className="font-medium text-[#0B192C]">{activeGroup?.name ?? 'Authorized Group'}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
                <span className="text-slate-500">Fiduciary Beneficiary</span>
                <span className="font-medium text-[#0B192C]">{activeGroup?.receiverName ?? 'Escrow Custodian'}</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-500">Escrow UPI VPA</span>
                <button
                  type="button"
                  onClick={handleCopyVpa}
                  className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#1E3E62] hover:underline"
                >
                  <span>{activeGroup?.receiverUpi ?? 'escrow@commtee'}</span>
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
              {copiedVpa && <div className="text-[11px] text-[#00875A]">Escrow VPA copied to clipboard.</div>}
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Remittance Amount (₹) *</label>
                  <input
                    type="number"
                    min={500}
                    step={500}
                    required
                    value={gatewayAmount}
                    onChange={(e) => setGatewayAmount(Math.max(500, Number(e.target.value) || 500))}
                    className="w-full h-9 px-3 font-mono border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    {gatewayTab === 'cash' ? 'Collector Cash Voucher No. *' : '12-Digit UTR / Reference *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={gatewayRef}
                    onChange={(e) => setGatewayRef(e.target.value)}
                    placeholder={gatewayTab === 'cash' ? 'e.g. CR-2024-882' : 'e.g. 429901847521'}
                    className="w-full h-9 px-3 font-mono border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                  />
                </div>
              </div>

              {gatewayFeedback && (
                <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{gatewayFeedback}</span>
                </div>
              )}

              <button
                type="submit"
                className="px-4 py-2.5 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded"
              >
                {gatewayTab === 'cash'
                  ? 'Generate Physical Receipt Voucher'
                  : 'Submit Bank Transfer for Maker Approval'}
              </button>
            </div>
          </form>
        </div>
      </PermissionGuard>

      {/* Pending Maker-Checker Verification Desk Table (Admins & Managers ONLY — hidden from Members) */}
      <PermissionGuard permission="installment.verify">
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <div>
              <h2 className="font-display font-semibold text-base text-[#0B192C]">
                Pending Maker-Checker Verification Desk
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Single Operator Consensus (Any 1 Required) · 48h Statutory SLA Window
              </p>
            </div>
            <button
              onClick={() => setActiveView('dual-approval')}
              className="text-xs font-medium text-[#1E3E62] hover:underline whitespace-nowrap"
            >
              Open Full Approval Desk
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-5">Member &amp; Group</th>
                  <th className="py-2.5 px-4">Method / Reference</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4">Signatory Status (Any 1 Req)</th>
                  <th className="py-2.5 px-4">48h SLA</th>
                  <th className="py-2.5 px-5 text-right">Action Desk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {scopedVerifications.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-5">
                      <div className="font-semibold text-[#0B192C]">{item.memberName}</div>
                      <div className="text-[11px] text-slate-500">{item.groupName}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-700">{item.mode}</div>
                      <div className="font-mono text-[11px] text-slate-500">{item.reference}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0B192C]">
                      {formatCurrency(item.amount, notation)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          item.status === 'Approved'
                            ? 'text-[#00875A]'
                            : item.status === 'Flagged'
                            ? 'text-[#E11D48]'
                            : 'text-[#D97706]'
                        }`}
                      >
                        {item.status === 'Approved'
                          ? '1/1 Cleared'
                          : item.status === 'Flagged'
                          ? 'Flagged'
                          : '0/1 Awaiting'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {item.status === 'Pending' ? '34h 12m' : 'Closed'}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {item.status === 'Pending' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => approveVerification(item.id, assignment)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-[#00875A] hover:bg-emerald-700 rounded"
                          >
                            <Check className="w-3 h-3" />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() => {
                              setRejectModalItem({
                                id: item.id,
                                label: `${item.memberName} (${formatCurrency(item.amount, notation)})`,
                              });
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#E11D48] border border-rose-200 hover:bg-rose-50 rounded"
                          >
                            <X className="w-3 h-3" />
                            <span>Reject</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setActiveView('passbook')}
                          className="text-[11px] font-medium text-[#1E3E62] hover:underline"
                        >
                          View Receipt
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </PermissionGuard>

      {/* Payment Confirmation Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-lg shadow-lg w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <div>
                <h3 className="font-display font-semibold text-base text-[#0B192C]">
                  Confirm Installment Settlement
                </h3>
                <p className="text-xs text-slate-500">
                  {selected.groupName} · {selected.slotNumber}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close settlement dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPay} className="p-5 space-y-4">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded p-3.5 flex items-center justify-between">
                <span className="text-xs text-slate-600">Settlement Total</span>
                <span className="font-mono tabular-nums text-xl font-bold text-[#0B192C]">
                  {formatCurrency(selected.baseAmount + selected.lateFee, notation)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Payment Channel</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['UPI', 'IMPS', 'Cash'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={`py-2 text-xs font-medium rounded border transition-colors ${
                        mode === m
                          ? 'bg-[#0B192C] text-white border-[#0B192C]'
                          : 'bg-white text-slate-700 border-[#CBD5E1] hover:bg-slate-50'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="utr-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                  {mode === 'Cash' ? 'Collector Receipt Number' : 'NPCI UTR / Transaction Reference'}
                </label>
                <input
                  id="utr-input"
                  type="text"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  required
                  className="w-full h-9 px-3 font-mono text-xs border border-[#CBD5E1] rounded bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#CBD5E1] rounded hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#00875A] hover:bg-emerald-700 rounded"
                >
                  Authorize &amp; Post to Passbook
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Mandatory Rejection Reason Modal */}
      {rejectModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-lg shadow-lg w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-[#0B192C]">
                Reject Installment Proof
              </h3>
              <button
                onClick={() => setRejectModalItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close reject dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmReject} className="p-5 space-y-4 text-xs">
              <div className="text-slate-600">
                Proof: <strong className="text-[#0B192C]">{rejectModalItem.label}</strong>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Mandatory Rejection Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Provide reason for returning this payment proof..."
                  className="w-full p-2.5 border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectModalItem(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#CBD5E1] rounded hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#E11D48] hover:bg-rose-700 rounded"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
