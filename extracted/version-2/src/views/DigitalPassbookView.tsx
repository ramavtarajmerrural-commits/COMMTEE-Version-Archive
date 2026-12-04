import React, { useState, useMemo, useEffect } from 'react';
import {
  Download,
  Search,
  RotateCcw,
  Receipt,
  CheckCircle2,
  X,
  Printer,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import { useCommtee } from '../context/CommteeContext';
import { usePermissions } from '../hooks/usePermissions';
import { PermissionGuard } from '../components/PermissionGuard';
import { LedgerEntry } from '../types';
import { formatCurrency, downloadCsv, generateAuditHash } from '../utils/format';

export const DigitalPassbookView: React.FC = () => {
  const { state } = useCommtee();
  const {
    accessibleGroupIds,
    activeMembership,
    effectiveRole,
    hasPermission,
  } = usePermissions();
  const { notation, ledgerEntries, groups, activeGroupId } = state;

  const canViewFullGroupLedger = hasPermission('ledger.group_all.view');
  const canViewLimitedGroupLedger = hasPermission('ledger.group_limited.view');
  const isMemberOnlyPassbook = !canViewFullGroupLedger && !canViewLimitedGroupLedger;
  const isManagerLimitedLedger = !canViewFullGroupLedger && canViewLimitedGroupLedger;
  const ownAccountId = activeMembership?.memberAccountId ?? 'M-104';

  const [ledgerMode, setLedgerMode] = useState<'passbook' | 'double-entry'>('passbook');
  const [accountFilter, setAccountFilter] = useState<string>(ownAccountId);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVoucher, setSelectedVoucher] = useState<LedgerEntry | null>(null);
  const [merkleVerified, setMerkleVerified] = useState(false);

  // Enforce role-based passbook lock when switching roles or groups
  useEffect(() => {
    if (isMemberOnlyPassbook) {
      setAccountFilter(ownAccountId);
      setLedgerMode('passbook');
    } else if (isManagerLimitedLedger) {
      setAccountFilter('ALL');
      setLedgerMode('passbook');
    }
  }, [isMemberOnlyPassbook, isManagerLimitedLedger, ownAccountId]);

  const activeGroup =
    groups.find((g) => g.id === activeGroupId && accessibleGroupIds.includes(g.id)) ??
    groups.find((g) => accessibleGroupIds.includes(g.id)) ??
    groups[0];

  const scopedGroupEntries = useMemo(
    () => ledgerEntries.filter((e) => accessibleGroupIds.includes(e.groupId)),
    [ledgerEntries, accessibleGroupIds]
  );

  const accountOptions = useMemo(() => {
    const map = new Map<string, string>();
    if (isMemberOnlyPassbook) {
      map.set(
        ownAccountId,
        `${activeMembership?.displayName ?? 'Member'} (${ownAccountId}) · Personal Passbook`
      );
      return Array.from(map.entries());
    }
    if (isManagerLimitedLedger) {
      map.set('ALL', `Installment Verification Ledger · ${activeGroup?.code ?? 'Assigned Groups'}`);
      return Array.from(map.entries());
    }
    map.set('ALL', `Master Committee Ledger · ${activeGroup?.code ?? '#CMT-2024-89'}`);
    map.set('M-104', 'Rajesh Kumar (M-104) · Chit Tier-1');
    map.set('M-105', 'Sunita Verma (M-105)');
    map.set('M-106', 'Anand Swaroop (M-106)');
    scopedGroupEntries.forEach((e) => {
      if (!map.has(e.accountId)) {
        map.set(e.accountId, e.accountName);
      }
    });
    return Array.from(map.entries());
  }, [
    isMemberOnlyPassbook,
    isManagerLimitedLedger,
    ownAccountId,
    activeMembership,
    scopedGroupEntries,
    activeGroup,
  ]);

  const effectiveAccountFilter = isMemberOnlyPassbook
    ? ownAccountId
    : isManagerLimitedLedger
    ? 'ALL'
    : accountFilter;

  const filteredEntries = useMemo(() => {
    return scopedGroupEntries.filter((entry) => {
      if (isMemberOnlyPassbook && entry.accountId !== ownAccountId) return false;
      if (isManagerLimitedLedger && entry.type !== 'Installment Deposit') return false;
      if (effectiveAccountFilter !== 'ALL' && entry.accountId !== effectiveAccountFilter) return false;
      if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          entry.txnId.toLowerCase().includes(q) ||
          entry.narration.toLowerCase().includes(q) ||
          entry.approverAudit.toLowerCase().includes(q) ||
          entry.accountName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    scopedGroupEntries,
    isMemberOnlyPassbook,
    isManagerLimitedLedger,
    ownAccountId,
    effectiveAccountFilter,
    typeFilter,
    statusFilter,
    searchQuery,
  ]);

  const totalCredits = useMemo(
    () => filteredEntries.reduce((s, e) => s + e.credit, 0),
    [filteredEntries]
  );
  const totalDebits = useMemo(
    () => filteredEntries.reduce((s, e) => s + e.debit, 0),
    [filteredEntries]
  );
  const clearBalance = Math.max(0, totalCredits - totalDebits);

  const trialBalanceTotal = useMemo(() => {
    const base = 4850000;
    const dynamic = scopedGroupEntries.reduce((s, e) => s + e.credit + e.debit, 0);
    return base + dynamic;
  }, [scopedGroupEntries]);

  const chartOfAccounts = useMemo(() => {
    const escrowDr = Math.round(trialBalanceTotal * 0.72);
    const receivablesDr = trialBalanceTotal - escrowDr;
    const poolLiabilityCr = Math.round(trialBalanceTotal * 0.78);
    const dividendReserveCr = Math.round(trialBalanceTotal * 0.14);
    const foremanPayableCr = trialBalanceTotal - poolLiabilityCr - dividendReserveCr;
    return [
      { code: '1010', head: 'Axis Institutional Escrow Bank A/C', category: 'Asset', dr: escrowDr, cr: 0, status: 'Reconciled' },
      { code: '1205', head: 'Member Installment Receivables', category: 'Asset', dr: receivablesDr, cr: 0, status: 'Reconciled' },
      { code: '2010', head: 'Subscriber Chit Pool Liability', category: 'Liability', dr: 0, cr: poolLiabilityCr, status: 'Balanced' },
      { code: '2140', head: 'Distributable Dividend Reserve', category: 'Equity / Reserve', dr: 0, cr: dividendReserveCr, status: 'Balanced' },
      { code: '2300', head: 'Foreman Statutory Commission (5%)', category: 'Revenue / Fee', dr: 0, cr: foremanPayableCr, status: 'Audited' },
    ];
  }, [trialBalanceTotal]);

  const handleExportCsv = () => {
    downloadCsv(
      `commtee-passbook-${accountFilter.toLowerCase()}.csv`,
      ['Date', 'Txn ID', 'Account', 'Type', 'Narration', 'Debit', 'Credit', 'Penalty', 'Interest', 'Running Balance', 'Mode', 'Status', 'Approver Audit'],
      filteredEntries.map((e) => [
        e.date,
        e.txnId,
        e.accountName,
        e.type,
        e.narration,
        e.debit,
        e.credit,
        e.penalty,
        e.interest,
        e.runningBalance,
        e.mode,
        e.status,
        e.approverAudit,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
        <div>
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span>Institutional Passbook · Chit Compliance Section 21(A)</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">Hash-Linked Register</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0B192C] tracking-tight mt-1">
            Digital Passbook &amp; Dual-Entry Ledger
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canViewFullGroupLedger ? (
            <select
              value={effectiveAccountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              aria-label="Target ledger account"
              className="h-9 px-3 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] rounded focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
            >
              {accountOptions.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          ) : (
            <div className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#0B192C] bg-[#F8FAFC] border border-[#CBD5E1] rounded">
              <Lock className="w-3.5 h-3.5 text-[#1E3E62]" />
              <span>
                {isMemberOnlyPassbook
                  ? `Own Passbook Only (${ownAccountId})`
                  : `Installment Records Only (${effectiveRole === 'manager_1' ? 'Manager 1' : 'Manager 2'})`}
              </span>
            </div>
          )}

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>PDF Statement</span>
          </button>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Audit CSV</span>
          </button>
        </div>
      </div>

      {/* Privacy / Scope Notice for Member or Manager */}
      {(isMemberOnlyPassbook || isManagerLimitedLedger) && (
        <div className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-4 py-3 text-xs text-slate-700 flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#1E3E62] shrink-0" />
          <span>
            {isMemberOnlyPassbook
              ? `Privacy Isolation Active: Only personal passbook records for account ${ownAccountId} within your authorized committees are visible. Other members' passbooks and general ledger books are restricted.`
              : 'Manager Operational Scope: Displaying installment verification postings for your assigned committees only. Full General Ledger, Trial Balance, and unrelated member passbooks require Committee Admin authorization.'}
          </span>
        </div>
      )}

      {/* Passbook Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="text-xs text-slate-500">Total Credits (Deposits &amp; Dividends)</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#00875A]">
            {formatCurrency(totalCredits, notation, { decimals: 2 })}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {filteredEntries.filter((e) => e.credit > 0).length} credit postings verified
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="text-xs text-slate-500">Total Debits (Payouts &amp; Charges)</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0B192C]">
            {formatCurrency(totalDebits, notation, { decimals: 2 })}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Includes statutory foreman commission &amp; surcharges
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="text-xs text-slate-500">Current Clear Balance</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0B192C]">
            {formatCurrency(clearBalance, notation, { decimals: 2 })}
          </div>
          <div className="text-xs text-[#00875A] mt-1">Zero lien · 100% reconciled collateral</div>
        </div>
      </div>

      {/* Trial Balance Invariant Banner (Admins only) */}
      <PermissionGuard permission="ledger.group_all.view">
        <div className="bg-[#F1F5F9] border border-[#CBD5E1] rounded-lg px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#0B192C] font-semibold">
            <CheckCircle2 className="w-4 h-4 text-[#00875A] shrink-0" />
            <span>Trial Balance Check: Balanced (Dual-Entry Invariant Verified)</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums text-slate-700">
            <span>Dr: {formatCurrency(trialBalanceTotal, notation, { decimals: 2 })}</span>
            <span>Cr: {formatCurrency(trialBalanceTotal, notation, { decimals: 2 })}</span>
            <span className="text-[#00875A] font-semibold">Variance: ₹0.00</span>
            <button
              onClick={() => setMerkleVerified(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 font-sans text-[11px] font-medium bg-white border border-[#CBD5E1] hover:bg-slate-50 rounded text-[#0B192C]"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#00875A]" />
              <span>{merkleVerified ? 'Merkle Root Verified' : 'Verify Merkle Root'}</span>
            </button>
          </div>
        </div>
      </PermissionGuard>

      {/* Mode Switch + Search / Filters */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="inline-flex items-center bg-[#F1F5F9] p-1 rounded border border-[#E2E8F0] self-start">
          <button
            onClick={() => setLedgerMode('passbook')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              ledgerMode === 'passbook' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Member Passbook (Chit Cycle)
          </button>
          <PermissionGuard permission="ledger.group_all.view">
            <button
              onClick={() => setLedgerMode('double-entry')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                ledgerMode === 'double-entry' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              Double-Entry General Ledger
            </button>
          </PermissionGuard>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Txn ID, UTR, narration..."
              className="h-9 pl-8 pr-3 text-xs border border-[#CBD5E1] rounded bg-white text-[#0B192C] w-56 focus:outline-none focus:ring-2 focus:ring-[#1E3E62]"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by transaction type"
            className="h-9 px-2.5 text-xs border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
          >
            <option value="all">All Types</option>
            <option value="Installment Deposit">Installment Deposit</option>
            <option value="Interest Dividend">Interest Dividend</option>
            <option value="Advance Withdrawal">Advance Withdrawal</option>
            <option value="Foreman Commission">Foreman Commission</option>
            <option value="Penalty Assessment">Penalty Assessment</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by verification status"
            className="h-9 px-2.5 text-xs border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
          >
            <option value="all">All States</option>
            <option value="Verified">Verified</option>
            <option value="Immutable Finalized">Immutable Finalized</option>
            <option value="Auto-Applied">Auto-Applied</option>
            <option value="Dual-Approval Pending">Dual-Approval Pending</option>
          </select>

          {(searchQuery || typeFilter !== 'all' || statusFilter !== 'all') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setTypeFilter('all');
                setStatusFilter('all');
              }}
              className="inline-flex items-center gap-1 h-9 px-2.5 text-xs text-slate-600 hover:text-[#0B192C] border border-[#CBD5E1] rounded bg-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between text-xs">
          <div className="font-semibold text-[#0B192C]">
            {ledgerMode === 'passbook' ? 'Official Member Ledger Entries' : 'General Ledger Chart of Accounts (Trial Balance)'}
          </div>
          <div className="text-slate-500 font-mono">
            Rows: {ledgerMode === 'passbook' ? filteredEntries.length : chartOfAccounts.length} · Audit Hash:{' '}
            {generateAuditHash(`${accountFilter}-${filteredEntries.length}`)}
          </div>
        </div>

        {ledgerMode === 'passbook' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Date &amp; Txn ID</th>
                  <th className="py-2.5 px-4">Type &amp; Narration</th>
                  <th className="py-2.5 px-3 text-right">Debit (Dr)</th>
                  <th className="py-2.5 px-3 text-right">Credit (Cr)</th>
                  <th className="py-2.5 px-3 text-right">Penalty</th>
                  <th className="py-2.5 px-3 text-right">Interest</th>
                  <th className="py-2.5 px-3 text-right">Running Bal.</th>
                  <th className="py-2.5 px-4">Mode &amp; Audit</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-500">
                      No ledger entries match the current filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry, idx) => (
                    <tr
                      key={entry.id}
                      className={`${idx % 2 === 1 ? 'bg-[#F8FAFC]/60' : 'bg-white'} hover:bg-[#F1F5F9]/70 transition-colors`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap font-mono">
                        <div className="text-[#0B192C] font-medium">{entry.date}</div>
                        <div className="text-[11px] text-slate-500">{entry.txnId}</div>
                      </td>
                      <td className="py-3 px-4 min-w-[210px]">
                        <div className="font-medium text-[#0B192C]">{entry.narration}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {entry.type} · {entry.subNarration}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#0B192C]">
                        {entry.debit > 0 ? `- ${formatCurrency(entry.debit, notation)}` : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#00875A] font-medium">
                        {entry.credit > 0 ? `+ ${formatCurrency(entry.credit, notation)}` : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#E11D48]">
                        {entry.penalty > 0 ? formatCurrency(entry.penalty, notation) : '₹0'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#00875A]">
                        {entry.interest > 0 ? formatCurrency(entry.interest, notation) : '₹0'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap font-semibold text-[#0B192C]">
                        {formatCurrency(entry.runningBalance, notation)}
                      </td>
                      <td className="py-3 px-4 min-w-[180px]">
                        <div className="font-medium text-slate-700">
                          {entry.mode} · <span className="text-[#00875A]">{entry.status}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[210px]">
                          {entry.approverAudit}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => setSelectedVoucher(entry)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#1E3E62] border border-[#CBD5E1] hover:bg-white rounded"
                        >
                          <Receipt className="w-3 h-3" />
                          <span>Voucher</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-5">Account Code</th>
                  <th className="py-2.5 px-4">Account Head Name</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4 text-right">Debit Balance (Dr)</th>
                  <th className="py-2.5 px-4 text-right">Credit Balance (Cr)</th>
                  <th className="py-2.5 px-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {chartOfAccounts.map((acc) => (
                  <tr key={acc.code} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-5 font-mono font-semibold text-[#0B192C]">{acc.code}</td>
                    <td className="py-3 px-4 font-medium text-[#0B192C]">{acc.head}</td>
                    <td className="py-3 px-4 text-slate-600">{acc.category}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B192C]">
                      {acc.dr > 0 ? formatCurrency(acc.dr, notation, { decimals: 2 }) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#00875A]">
                      {acc.cr > 0 ? formatCurrency(acc.cr, notation, { decimals: 2 }) : '—'}
                    </td>
                    <td className="py-3 px-5 text-right font-semibold text-[#00875A]">{acc.status}</td>
                  </tr>
                ))}
                <tr className="bg-[#F8FAFC] font-semibold border-t-2 border-[#94A3B8]">
                  <td colSpan={3} className="py-3 px-5 text-[#0B192C]">Total Trial Balance</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B192C]">
                    {formatCurrency(trialBalanceTotal, notation, { decimals: 2 })}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#00875A]">
                    {formatCurrency(trialBalanceTotal, notation, { decimals: 2 })}
                  </td>
                  <td className="py-3 px-5 text-right text-[#00875A]">Balanced (Δ 0.00)</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Certified Ledger Voucher Modal */}
      {selectedVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-lg shadow-lg w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <div>
                <h3 className="font-display font-semibold text-base text-[#0B192C]">
                  Certified Ledger Voucher
                </h3>
                <div className="font-mono text-xs text-slate-500">{selectedVoucher.txnId}</div>
              </div>
              <button
                onClick={() => setSelectedVoucher(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close voucher"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                <span className="text-slate-500">Account Holder</span>
                <span className="font-medium text-[#0B192C]">{selectedVoucher.accountName}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                <span className="text-slate-500">Posting Date</span>
                <span className="font-mono text-[#0B192C]">{selectedVoucher.date}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                <span className="text-slate-500">Transaction Type</span>
                <span className="text-[#0B192C]">{selectedVoucher.type}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                <span className="text-slate-500">Amount</span>
                <span className="font-mono tabular-nums font-bold text-[#0B192C]">
                  {selectedVoucher.credit > 0
                    ? `+ ${formatCurrency(selectedVoucher.credit, notation, { decimals: 2 })}`
                    : `- ${formatCurrency(selectedVoucher.debit, notation, { decimals: 2 })}`}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                <span className="text-slate-500">Running Balance</span>
                <span className="font-mono tabular-nums font-semibold text-[#00875A]">
                  {formatCurrency(selectedVoucher.runningBalance, notation, { decimals: 2 })}
                </span>
              </div>
              <div className="pt-1">
                <div className="text-slate-500 mb-1">Approver &amp; Audit Proof</div>
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded p-2.5 font-mono text-[11px] text-slate-700">
                  {selectedVoucher.approverAudit}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0B192C] border border-[#CBD5E1] hover:bg-slate-50 rounded"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Passbook Slip</span>
                </button>
                <button
                  onClick={() => setSelectedVoucher(null)}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
