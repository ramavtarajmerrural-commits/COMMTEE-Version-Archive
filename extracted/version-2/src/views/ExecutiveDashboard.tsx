import React, { useState, useMemo } from 'react';
import {
  Download,
  ShieldCheck,
  Check,
  Flag,
  ArrowUpRight,
  Landmark,
  Wallet,
  Scale,
  Clock,
  Search,
  Printer,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useCommtee } from '../context/CommteeContext';
import { usePermissions } from '../hooks/usePermissions';
import { PermissionGuard } from '../components/PermissionGuard';
import { formatCurrency, downloadCsv, t } from '../utils/format';

const CYCLE_FLOW_DATA = [
  { cycle: 'C-02', collected: 980000, disbursed: 720000 },
  { cycle: 'C-03', collected: 1000000, disbursed: 740000 },
  { cycle: 'C-04', collected: 950000, disbursed: 760000 },
  { cycle: 'C-05', collected: 1000000, disbursed: 750000 },
  { cycle: 'C-06', collected: 1000000, disbursed: 780000 },
  { cycle: 'C-07', collected: 850000, disbursed: 755000 },
];

export const ExecutiveDashboard: React.FC = () => {
  const {
    state,
    setActiveView,
    setActiveGroupId,
    approveVerification,
    flagVerification,
  } = useCommtee();
  const { language, notation, groups, pendingVerifications, withdrawalRequests } = state;
  const {
    assignment,
    accessibleGroupIds,
    effectiveRole,
    hasPermission,
    canAccessGroup,
    canAccessScreen,
  } = usePermissions();

  const [showBatchDrawer, setShowBatchDrawer] = useState(true);
  const [rosterSearch, setRosterSearch] = useState('');
  const [flagModalItem, setFlagModalItem] = useState<{ id: string; label: string } | null>(null);
  const [flagReason, setFlagReason] = useState('');

  const isPlatformReadOnlyOverview =
    hasPermission('platform.group_overview.view') && accessibleGroupIds.length === 0;
  const canVerifyInstallments = hasPermission('installment.verify');
  const canApproveWithdrawals = hasPermission('withdrawal.approve');

  const scopedGroups = useMemo(() => {
    if (accessibleGroupIds.length > 0) {
      return groups.filter((g) => accessibleGroupIds.includes(g.id));
    }
    if (isPlatformReadOnlyOverview) {
      return groups;
    }
    return [];
  }, [groups, accessibleGroupIds, isPlatformReadOnlyOverview]);

  const totalPool = scopedGroups.reduce((acc, g) => acc + g.grossPoolValue, 0);
  const totalCollected = scopedGroups.reduce((acc, g) => acc + g.collectedThisCycle, 0);
  const collectionPct = totalPool > 0 ? (totalCollected / totalPool) * 100 : 0;

  const pendingReceipts = useMemo(
    () =>
      canVerifyInstallments
        ? pendingVerifications.filter(
            (v) => v.status === 'Pending' && accessibleGroupIds.includes(v.groupId)
          )
        : [],
    [canVerifyInstallments, pendingVerifications, accessibleGroupIds]
  );

  const pendingWithdrawals = useMemo(
    () =>
      canApproveWithdrawals
        ? withdrawalRequests.filter(
            (w) => w.status === 'Awaiting Dual-Sign' && accessibleGroupIds.includes(w.groupId)
          )
        : [],
    [canApproveWithdrawals, withdrawalRequests, accessibleGroupIds]
  );

  const totalPendingActions = pendingReceipts.length + pendingWithdrawals.length;

  const filteredGroups = scopedGroups.filter((g) => {
    if (!rosterSearch.trim()) return true;
    const q = rosterSearch.toLowerCase();
    return (
      g.name.toLowerCase().includes(q) ||
      g.code.toLowerCase().includes(q) ||
      g.receiverUpi.toLowerCase().includes(q)
    );
  });

  const handleConfirmFlag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!flagModalItem || flagReason.trim().length < 3) return;
    flagVerification(flagModalItem.id, flagReason.trim(), assignment);
    setFlagModalItem(null);
    setFlagReason('');
  };

  const handleExportDossier = () => {
    downloadCsv(
      'commtee-reconciliation-dossier.csv',
      ['Committee Code', 'Committee Name', 'Members', 'Cycle', 'Collection UPI', 'Next Due', 'Monthly Installment', 'Total Pool (INR)', 'Collected (INR)', 'Status'],
      scopedGroups.map((g) => [
        g.code,
        g.name,
        `${g.membersCount}/${g.maxMembers}`,
        `${g.currentCycle}/${g.durationMonths}`,
        g.receiverUpi,
        g.nextAuctionDate,
        g.installmentAmount,
        g.grossPoolValue,
        g.collectedThisCycle,
        g.status,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
        <div>
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span>Institutional Ledger Management</span>
            <span aria-hidden="true">·</span>
            <span>Valuation Date: 24 Oct 2024 (IST)</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0B192C] tracking-tight mt-1">
            {t('fiduciaryOversight', language)}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
          <PermissionGuard permission="ledger.group_all.view">
            <button
              onClick={handleExportDossier}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('reconciliationDossier', language)}</span>
            </button>
          </PermissionGuard>
          <PermissionGuard permission="group.calculation_engines.manage">
            <button
              onClick={() => setActiveView('calculation-engines')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded transition-colors whitespace-nowrap shrink-0"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              <span>{t('disburseBids', language)}</span>
            </button>
          </PermissionGuard>
          {effectiveRole === 'member' && (
            <button
              onClick={() => setActiveView('member-space')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded transition-colors whitespace-nowrap shrink-0"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Open My Passbook</span>
            </button>
          )}
        </div>
      </div>

      {/* Role Scope Notice for Member / Platform Read-Only */}
      {isPlatformReadOnlyOverview && (
        <div className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-4 py-3 text-xs text-slate-700">
          <span className="font-semibold text-[#0B192C]">Platform Read-Only Aggregate View:</span>{' '}
          Master App Creator sees high-level committee summaries only. Private group installment approvals, dual-admin payouts, and member passbooks are hidden.
        </div>
      )}
      {effectiveRole === 'member' && (
        <div className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-700">
          <div>
            <span className="font-semibold text-[#0B192C]">Member Overview Mode:</span>{' '}
            Showing summary standing for your enrolled committees only. Use Quick Pay or Member Personal Passbook for your private transactions.
          </div>
          <button
            onClick={() => setActiveView('member-space')}
            className="text-xs font-semibold text-[#1E3E62] hover:underline whitespace-nowrap self-start sm:self-auto"
          >
            Go to Member Passbook →
          </button>
        </div>
      )}

      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{t('totalPoolValue', language)}</span>
            <Landmark className="w-4 h-4 text-[#1E3E62]" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0B192C]">
            {formatCurrency(totalPool, notation)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {scopedGroups.length} authorized committees · {scopedGroups.reduce((s, g) => s + g.membersCount, 0)} seats
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{t('cycleCollection', language)}</span>
            <Scale className="w-4 h-4 text-[#00875A]" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#00875A]">
            {collectionPct.toFixed(1)}%
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {formatCurrency(totalCollected, notation)} collected this cycle
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{t('pendingApprovals', language)}</span>
            <Clock className="w-4 h-4 text-[#D97706]" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0B192C]">
            {totalPendingActions}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {canVerifyInstallments ? `${pendingReceipts.length} UTR proofs` : 'No verification role'}
            {canApproveWithdrawals ? ` · ${pendingWithdrawals.length} dual-sign payouts` : ''}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{t('accruedDividends', language)}</span>
            <ShieldCheck className="w-4 h-4 text-[#1E3E62]" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0B192C]">
            {formatCurrency(195000, notation)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Cycle #07 projected rebate · Balanced Dr = Cr
          </div>
        </div>
      </div>

      {/* Immediate Compliance Sign-offs Strip (Admins & Managers only) */}
      {(canVerifyInstallments || canApproveWithdrawals) && totalPendingActions > 0 && (
        <div className="bg-white border border-[#CBD5E1] rounded-lg overflow-hidden">
          <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#D97706]">
                {t('pendingSignOffs', language)} · {totalPendingActions} Pending
              </div>
              <p className="text-sm text-slate-700 mt-0.5">
                {pendingReceipts.length} installment proofs awaiting operator verification
                {canApproveWithdrawals
                  ? ` and ${pendingWithdrawals.length} advance/bid drawdowns awaiting second signatory clearance.`
                  : '.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {canVerifyInstallments && pendingReceipts.length > 0 && (
                <button
                  onClick={() => setShowBatchDrawer((v) => !v)}
                  className="px-3 py-1.5 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded whitespace-nowrap"
                >
                  {showBatchDrawer ? 'Hide UTR Batch' : 'Inspect UTR Receipts'}
                </button>
              )}
              <PermissionGuard permission="withdrawal.approve">
                <button
                  onClick={() => setActiveView('dual-approval')}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#1E3E62] hover:bg-[#0B192C] rounded whitespace-nowrap"
                >
                  Authorize Payouts
                </button>
              </PermissionGuard>
            </div>
          </div>

          <PermissionGuard permission="installment.verify">
            {showBatchDrawer && pendingReceipts.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-[11px] font-semibold text-slate-500 bg-white">
                      <th className="py-2.5 px-5">Member &amp; Committee</th>
                      <th className="py-2.5 px-4">Mode</th>
                      <th className="py-2.5 px-4">UTR / Receipt Reference</th>
                      <th className="py-2.5 px-4 text-right">Amount</th>
                      <th className="py-2.5 px-5 text-right">Verification Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-sm">
                    {pendingReceipts.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3 px-5">
                          <div className="font-medium text-[#0B192C]">{item.memberName}</div>
                          <div className="text-xs text-slate-500">
                            {item.groupName} · {item.submittedAt}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">{item.mode}</td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600">{item.reference}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0B192C] whitespace-nowrap">
                          {formatCurrency(item.amount, notation)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => approveVerification(item.id, assignment)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#00875A] hover:bg-emerald-700 rounded"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                            <button
                              onClick={() => {
                                setFlagModalItem({
                                  id: item.id,
                                  label: `${item.memberName} (${formatCurrency(item.amount, notation)})`,
                                });
                                setFlagReason('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#E11D48] border border-rose-200 hover:bg-rose-50 rounded"
                            >
                              <Flag className="w-3.5 h-3.5" />
                              <span>Flag</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </PermissionGuard>
        </div>
      )}

      {/* Monthly Realization Velocity Chart + Advance Drawdown Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-semibold text-base text-[#0B192C]">
                Monthly Realization Velocity vs. Collection Targets
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Shree Ganesh Laxmi (#CMT-2024-89) · Cycles 02 to 07
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600 shrink-0">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0B192C]" />
                Collected
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#00875A]" />
                Disbursed
              </span>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={CYCLE_FLOW_DATA} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="cycle" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`}
                />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value, notation)}
                  contentStyle={{
                    borderRadius: 6,
                    border: '1px solid #CBD5E1',
                    fontSize: 12,
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />
                <Bar dataKey="collected" name="Collected" fill="#0B192C" radius={[3, 3, 0, 0]} />
                <Bar dataKey="disbursed" name="Disbursed" fill="#00875A" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pending Dual-Sign Drawdown Queue Summary (Main Admin & Co-Admin only) */}
        <PermissionGuard
          permission="withdrawal.approve"
          fallback={
            <div className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <h2 className="font-display font-semibold text-base text-[#0B192C]">
                  Dual-Sign Payout Governance
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Capital withdrawals and prized payouts strictly require two distinct Committee Admin signatories (Main Admin + Co-Admin). Your active role does not have withdrawal approval authority.
                </p>
              </div>
              {canVerifyInstallments && (
                <button
                  onClick={() => setActiveView('dual-approval')}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#1E3E62] hover:bg-[#0B192C] rounded transition-colors"
                >
                  Open Installment Verification Queue
                </button>
              )}
              {effectiveRole === 'member' && (
                <button
                  onClick={() => setActiveView('quick-pay')}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded transition-colors"
                >
                  Open Quick Pay Installments
                </button>
              )}
            </div>
          }
        >
          <div className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-base text-[#0B192C]">
                  Dual-Sign Payout Queue
                </h2>
                <span className="font-mono text-xs text-[#D97706] font-semibold">
                  {pendingWithdrawals.length} Open
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Capital drawdowns requiring cryptographic counter-signature from Main Admin and Co-Admin.
              </p>

              <div className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
                {pendingWithdrawals.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500">
                    All withdrawal requests have been cleared.
                  </div>
                ) : (
                  pendingWithdrawals.map((wd) => (
                    <div key={wd.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-semibold text-[#0B192C]">{wd.memberName}</div>
                        <div className="text-[11px] text-slate-500">
                          {wd.claimType} · {(wd.admin1Signed ? 1 : 0) + (wd.admin2Signed ? 1 : 0)}/2 signed
                        </div>
                      </div>
                      <div className="font-mono tabular-nums font-bold text-[#0B192C]">
                        {formatCurrency(wd.netPayout, notation)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              onClick={() => setActiveView('dual-approval')}
              className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#1E3E62] hover:bg-[#0B192C] rounded transition-colors"
            >
              Inspect &amp; Authorize in Dual-Sign Desk
            </button>
          </div>
        </PermissionGuard>
      </div>

      {/* Active Committee Master Roster (Full Stitch Column Alignment) */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-base text-[#0B192C]">
              Active Committee Master Roster
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any committee row to inspect its digital passbook and double-entry register
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                placeholder="Filter by code, name, UPI..."
                className="h-8 pl-8 pr-3 text-xs border border-[#CBD5E1] rounded bg-white text-[#0B192C] w-52 focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
              />
            </div>
            <PermissionGuard permission="ledger.group_all.view">
              <button
                onClick={handleExportDossier}
                className="inline-flex items-center gap-1 h-8 px-3 text-xs font-medium text-[#0B192C] border border-[#CBD5E1] hover:bg-slate-50 rounded whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV Export</span>
              </button>
            </PermissionGuard>
            <PermissionGuard permission="group.create">
              <button
                onClick={() => setActiveView('create-group')}
                className="h-8 px-3 text-xs font-medium text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded whitespace-nowrap"
              >
                + New Committee
              </button>
            </PermissionGuard>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[11px] font-semibold text-slate-500 bg-[#F8FAFC]">
                <th className="py-2.5 px-5">Group Identifier</th>
                <th className="py-2.5 px-3">Duration &amp; Cycle</th>
                <th className="py-2.5 px-3">Members</th>
                <th className="py-2.5 px-3">Collection Account / UPI</th>
                <th className="py-2.5 px-3">Next Due Date</th>
                <th className="py-2.5 px-3 text-right">Monthly / Total Pool</th>
                <th className="py-2.5 px-3 text-right">Status Ledger</th>
                <th className="py-2.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {filteredGroups.map((g) => {
                const pct = Math.round((g.collectedThisCycle / Math.max(1, g.grossPoolValue)) * 100);
                return (
                  <tr key={g.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#0B192C]">
                        {language === 'hi' ? g.nameHi : g.name}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {g.code} · {g.modelType}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      Cycle {g.currentCycle} / {g.durationMonths}M
                    </td>
                    <td className="py-3.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {g.membersCount} / {g.maxMembers}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {g.receiverUpi}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                      {g.nextAuctionDate}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="font-semibold text-[#0B192C]">
                        {formatCurrency(g.grossPoolValue, notation, { compact: true })}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatCurrency(g.installmentAmount, notation)} / mo
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <div
                        className={`font-semibold ${
                          g.status === 'Auction Live'
                            ? 'text-[#D97706]'
                            : g.status === 'Active'
                            ? 'text-[#00875A]'
                            : 'text-slate-500'
                        }`}
                      >
                        {g.status}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">{pct}% collected</div>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {canAccessGroup(g.id).allowed && canAccessScreen('passbook', g.id).allowed ? (
                        <button
                          onClick={() => {
                            setActiveGroupId(g.id);
                            setActiveView('passbook');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#1E3E62] border border-[#CBD5E1] hover:bg-white rounded"
                        >
                          <span>Ledger</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Overview only</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mandatory Reason Modal for Flagging Installment Verification */}
      {flagModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-lg shadow-lg w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-[#0B192C]">
                Flag Installment Proof
              </h3>
              <button
                onClick={() => setFlagModalItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmFlag} className="p-5 space-y-4 text-xs">
              <div className="text-slate-600">
                Receipt: <strong className="text-[#0B192C]">{flagModalItem.label}</strong>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Mandatory Rejection / Flag Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  placeholder="Specify UTR mismatch, unreadable receipt, or amount variance..."
                  className="w-full p-2.5 border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFlagModalItem(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#CBD5E1] rounded hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#E11D48] hover:bg-rose-700 rounded"
                >
                  Flag Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
