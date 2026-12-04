import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  Check,
  X,
  FileSignature,
  History,
  Flag,
  KeyRound,
  Lock,
  CheckCheck,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import { useCommtee } from '../context/CommteeContext';
import { usePermissions } from '../hooks/usePermissions';
import { PermissionGuard } from '../components/PermissionGuard';
import { ROLE_DISPLAY_META } from '../config/rolePermissions';
import { evaluateDualAdminApprovalAction } from '../utils/permissionUtils';
import { formatCurrency } from '../utils/format';

export const DualApprovalView: React.FC = () => {
  const {
    state,
    signWithdrawal,
    rejectWithdrawal,
    approveVerification,
    flagVerification,
    actOnDualApproval,
    initiateDualApproval,
  } = useCommtee();
  const {
    assignment,
    activeGroupId,
    accessibleGroupIds,
    effectiveRole,
    hasPermission,
  } = usePermissions();
  const {
    notation,
    withdrawalRequests,
    dualApprovalRecords,
    pendingVerifications,
    signingLogs,
  } = state;

  const canApproveWithdrawals = hasPermission('withdrawal.approve');
  const canVerifyInstallments = hasPermission('installment.verify');
  const roleMeta = ROLE_DISPLAY_META[effectiveRole];

  const [activeTab, setActiveTab] = useState<'withdrawals' | 'governance' | 'installments' | 'logs'>(
    canApproveWithdrawals ? 'withdrawals' : 'installments'
  );
  const [declineTarget, setDeclineTarget] = useState<{
    kind: 'withdrawal' | 'installment' | 'governance';
    id: string;
    label: string;
  } | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [govFeedback, setGovFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  // Ensure non-Admin roles (e.g. Managers) are automatically kept on allowed tabs
  useEffect(() => {
    if (!canApproveWithdrawals && (activeTab === 'withdrawals' || activeTab === 'governance')) {
      setActiveTab('installments');
    }
  }, [canApproveWithdrawals, activeTab]);

  const scopedWithdrawals = useMemo(
    () => withdrawalRequests.filter((w) => accessibleGroupIds.includes(w.groupId)),
    [withdrawalRequests, accessibleGroupIds]
  );
  const scopedVerifications = useMemo(
    () => pendingVerifications.filter((v) => accessibleGroupIds.includes(v.groupId)),
    [pendingVerifications, accessibleGroupIds]
  );
  const scopedGovernanceRecords = useMemo(
    () =>
      dualApprovalRecords.filter(
        (r) =>
          accessibleGroupIds.includes(r.groupId) &&
          r.actionType !== 'withdrawal_approval'
      ),
    [dualApprovalRecords, accessibleGroupIds]
  );

  const pendingWithdrawalsCount = scopedWithdrawals.filter(
    (w) => w.status === 'Awaiting Dual-Sign'
  ).length;
  const pendingGovernanceCount = scopedGovernanceRecords.filter(
    (r) => r.requestStatus === 'pending' || r.requestStatus === 'first_approval_received'
  ).length;
  const pendingInstallments = scopedVerifications.filter((v) => v.status === 'Pending');

  const handleBatchApprove = () => {
    pendingInstallments.forEach((item) => approveVerification(item.id, assignment));
  };

  const handleConfirmDecline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!declineTarget || declineReason.trim().length < 3) return;
    if (declineTarget.kind === 'withdrawal') {
      rejectWithdrawal(declineTarget.id, declineReason.trim(), assignment);
    } else if (declineTarget.kind === 'governance') {
      const res = actOnDualApproval(declineTarget.id, assignment, 'reject', declineReason.trim());
      setGovFeedback({ ok: res.ok, message: res.reason });
    } else {
      flagVerification(declineTarget.id, declineReason.trim(), assignment);
    }
    setDeclineTarget(null);
    setDeclineReason('');
  };

  const handleTriggerSampleGovernance = (kind: 'manager_role_change' | 'member_removal') => {
    const targetGroupId = activeGroupId ?? accessibleGroupIds[0] ?? 'grp-1';
    const res =
      kind === 'manager_role_change'
        ? initiateDualApproval(
            {
              groupId: targetGroupId,
              actionType: 'manager_role_change',
              title: 'Reassign Manager 2 Desk Duty',
              summary: 'Reassign Neha Gupta from Manager 2 to Manager 1 backup slot.',
              targetUid: 'demo-uid-neha',
              targetDisplayName: 'Neha Gupta',
              requestedRole: 'manager_2',
            },
            assignment
          )
        : initiateDualApproval(
            {
              groupId: targetGroupId,
              actionType: 'member_removal',
              title: 'Member Exit Settlement Removal',
              summary: 'Remove inactive member slot after cycle clearance verification.',
              targetUid: 'demo-uid-inactive-99',
              targetDisplayName: 'Kailash Timber (Slot #04)',
            },
            assignment
          );
    setGovFeedback({ ok: res.ok, message: res.reason });
  };

  return (
    <div className="space-y-6">
      {/* Header & Signer Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
        <div>
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span>Dual-Key Governance Protocol</span>
            <span aria-hidden="true">·</span>
            <span>Compliance SLA: 48h Hard Deadline</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0B192C] tracking-tight mt-1">
            Dual-Approval Desk
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Installments execute on Single Operator Consensus (1-of-4), whereas Capital Withdrawals and Prized Payouts mandate Dual Admin Multi-Sig (2-of-2).
          </p>
        </div>

        {/* Authenticated RBAC Signer Identity (Read-Only — No Self-Impersonation) */}
        <div className="bg-white border border-[#CBD5E1] rounded-lg p-3 flex items-center gap-3 shrink-0">
          <KeyRound className="w-4 h-4 text-[#1E3E62] shrink-0" />
          <div className="text-xs">
            <div className="text-slate-500">Active RBAC Signer Identity</div>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <span className="font-semibold text-[#0B192C]">
                {assignment?.displayName ?? 'Unassigned User'}
              </span>
              <span
                className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${roleMeta.accentClass}`}
              >
                {roleMeta.label}
              </span>
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              2nd Admin signature requires a distinct Admin UID (no self-approval).
            </div>
          </div>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg w-fit">
        <PermissionGuard permission="withdrawal.approve">
          <button
            onClick={() => setActiveTab('withdrawals')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              activeTab === 'withdrawals' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Withdrawal Requests ({pendingWithdrawalsCount} · Requires Both Admins)
          </button>
          <button
            onClick={() => setActiveTab('governance')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              activeTab === 'governance' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Governance Approvals ({pendingGovernanceCount} · Joining / Roles / Removal)
          </button>
        </PermissionGuard>
        <PermissionGuard permission="installment.verify">
          <button
            onClick={() => setActiveTab('installments')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              activeTab === 'installments' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Pending Installments ({pendingInstallments.length} · Any 1 Approver)
          </button>
        </PermissionGuard>
        <button
          onClick={() => setActiveTab('logs')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
            activeTab === 'logs' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
          }`}
        >
          Signing Logs ({signingLogs.length})
        </button>
      </div>

      {/* Tab 1: Dual-Sign Withdrawal Requests (Main Admin & Co-Admin Only) */}
      {activeTab === 'withdrawals' && canApproveWithdrawals && (
        <div className="space-y-5">
          {scopedWithdrawals.map((req) => {
            const linkedRecord = dualApprovalRecords.find(
              (r) => r.requestId === req.dualApprovalRequestId
            );
            const signedCount = (req.admin1Signed ? 1 : 0) + (req.admin2Signed ? 1 : 0);
            const approvalEvaluation = linkedRecord
              ? evaluateDualAdminApprovalAction(linkedRecord, assignment, 'approve')
              : null;
            const canCurrentAdminSign = approvalEvaluation
              ? approvalEvaluation.ok
              : req.status === 'Awaiting Dual-Sign';
            const isComplete = req.status !== 'Awaiting Dual-Sign';

            return (
              <div key={req.id} className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
                <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 font-mono">
                      {req.ruleCode} · {req.claimType} · {req.cycleLabel}
                    </div>
                    <h2 className="font-display font-bold text-lg text-[#0B192C] mt-0.5">
                      {req.memberName}
                    </h2>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Member ID: <span className="font-mono">{req.memberId}</span> · Committee: {req.groupName} · KYC: {req.kycStatus}
                    </div>
                  </div>

                  <div className="md:text-right">
                    <div className="text-xs text-slate-500">Net Payout Requested</div>
                    <div className="font-mono tabular-nums text-2xl font-bold text-[#0B192C]">
                      {formatCurrency(req.netPayout, notation)}
                    </div>
                    <div
                      className={`text-xs font-semibold mt-0.5 ${
                        req.status === 'Disbursed'
                          ? 'text-[#00875A]'
                          : req.status === 'Rejected'
                          ? 'text-[#E11D48]'
                          : 'text-[#D97706]'
                      }`}
                    >
                      {req.status === 'Disbursed'
                        ? '2 of 2 Signed · Disbursed'
                        : req.status === 'Rejected'
                        ? 'Declined & Returned'
                        : `${signedCount} of 2 Signed · Awaiting Counter-Sign`}
                    </div>
                  </div>
                </div>

                {/* Transparent Payout Formula & Signatory Custody */}
                <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 space-y-3">
                    <div className="text-xs font-semibold text-[#0B192C]">
                      Transparent Payout Formula (Statutory ROSCA Schedule)
                    </div>
                    <div className="border border-[#E2E8F0] rounded divide-y divide-[#E2E8F0] text-xs">
                      <div className="px-4 py-2.5 flex items-center justify-between">
                        <span className="text-slate-600">Gross Entitlement / Contributed Capital</span>
                        <span className="font-mono tabular-nums font-medium text-[#0B192C]">
                          {formatCurrency(req.grossContributed, notation)}
                        </span>
                      </div>
                      <div className="px-4 py-2.5 flex items-center justify-between">
                        <span className="text-slate-600">Accrued Pro-Rata Dividend Credit</span>
                        <span className="font-mono tabular-nums font-medium text-[#00875A]">
                          + {formatCurrency(req.dividendAccrued, notation)}
                        </span>
                      </div>
                      <div className="px-4 py-2.5 flex items-center justify-between">
                        <span className="text-slate-600">Statutory Discount / Advance Surcharge</span>
                        <span className="font-mono tabular-nums text-[#E11D48]">
                          - {formatCurrency(req.surchargeDeduction, notation)}
                        </span>
                      </div>
                      <div className="px-4 py-2.5 flex items-center justify-between">
                        <span className="text-slate-600">Foreman Statutory Remuneration</span>
                        <span className="font-mono tabular-nums text-[#E11D48]">
                          - {formatCurrency(req.foremanFee, notation)}
                        </span>
                      </div>
                      <div className="px-4 py-3 bg-[#F8FAFC] flex items-center justify-between font-semibold">
                        <span className="text-[#0B192C]">Net Disbursement Payable</span>
                        <span className="font-mono tabular-nums text-sm text-[#0B192C]">
                          {formatCurrency(req.netPayout, notation)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Signatory Verification & Immediate Settlement Desk */}
                  <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-[#0B192C]">
                        Cryptographic Signatory Verification Desk (Dual-Key Mandatory)
                      </div>
                      <div className="space-y-2.5 text-xs">
                        <div className="p-3 border border-[#E2E8F0] rounded flex items-center justify-between">
                          <div>
                            <div className="font-medium text-[#0B192C]">Sunil Sharma (Admin 1)</div>
                            <div className="text-[11px] text-slate-500">
                              {req.admin1Signed ? `Signed · ${req.admin1SignedAt}` : 'Pending primary signature'}
                            </div>
                          </div>
                          <span
                            className={`font-semibold ${
                              req.admin1Signed ? 'text-[#00875A]' : 'text-[#D97706]'
                            }`}
                          >
                            {req.admin1Signed ? 'Signed' : 'Pending'}
                          </span>
                        </div>

                        <div className="p-3 border border-[#E2E8F0] rounded flex items-center justify-between">
                          <div>
                            <div className="font-medium text-[#0B192C]">Vikram Verma (Admin 2)</div>
                            <div className="text-[11px] text-slate-500">
                              {req.admin2Signed ? `Signed · ${req.admin2SignedAt}` : 'Pending counter-signature'}
                            </div>
                          </div>
                          <span
                            className={`font-semibold ${
                              req.admin2Signed ? 'text-[#00875A]' : 'text-[#D97706]'
                            }`}
                          >
                            {req.admin2Signed ? 'Signed' : 'Pending'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {!isComplete ? (
                      <div className="space-y-2 pt-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => signWithdrawal(req.id, assignment)}
                            disabled={!canCurrentAdminSign}
                            title={!canCurrentAdminSign ? approvalEvaluation?.reason : undefined}
                            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded transition-colors ${
                              !canCurrentAdminSign
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'bg-[#00875A] hover:bg-emerald-700 text-white'
                            }`}
                          >
                            <FileSignature className="w-4 h-4" />
                            <span>
                              {!canCurrentAdminSign
                                ? 'Awaiting Second Distinct Admin'
                                : signedCount === 1
                                ? `Counter-Sign & Release (${roleMeta.shortLabel})`
                                : `Authorize & Sign (${roleMeta.shortLabel})`}
                            </span>
                          </button>
                          <button
                            onClick={() =>
                              setDeclineTarget({
                                kind: 'withdrawal',
                                id: req.id,
                                label: `${req.memberName} (${formatCurrency(req.netPayout, notation)})`,
                              })
                            }
                            className="inline-flex items-center gap-1 px-3.5 py-2.5 text-xs font-medium text-[#E11D48] border border-rose-200 hover:bg-rose-50 rounded"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>

                        {!canCurrentAdminSign && approvalEvaluation?.reason && (
                          <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-800 flex items-center gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{approvalEvaluation.reason}</span>
                          </div>
                        )}

                        <div className="px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            Status: <span className="font-mono font-semibold text-[#0B192C]">{linkedRecord?.requestStatus ?? 'pending'}</span> · Locked until 2 distinct Admin UIDs approve
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="px-3 py-2.5 bg-emerald-50 border border-emerald-200 rounded text-xs text-[#00875A] font-medium text-center">
                        {req.status === 'Disbursed'
                          ? `Released ${formatCurrency(req.netPayout, notation)} via IMPS & posted to passbook`
                          : `Voucher declined${req.rejectionReason ? `: ${req.rejectionReason}` : ' and logged in audit trail'}`}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 1B: Governance Dual-Admin Approvals (Joining, Role Changes, Member Removals) */}
      {activeTab === 'governance' && canApproveWithdrawals && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-semibold text-base text-[#0B192C]">
                Dual-Admin Governance Queue (Joining · Role Changes · Member Removal)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                All sensitive group actions require 2 distinct Committee Admin approvals. Single-admin approval transitions status to first_approval_received only.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleTriggerSampleGovernance('manager_role_change')}
                className="px-3 py-1.5 text-xs font-medium text-[#0B192C] bg-white border border-[#CBD5E1] hover:bg-slate-50 rounded whitespace-nowrap"
              >
                + Request Role Change
              </button>
              <button
                onClick={() => handleTriggerSampleGovernance('member_removal')}
                className="px-3 py-1.5 text-xs font-medium text-[#E11D48] bg-white border border-rose-200 hover:bg-rose-50 rounded whitespace-nowrap"
              >
                + Request Member Removal
              </button>
            </div>
          </div>

          {govFeedback && (
            <div
              className={`px-5 py-2.5 text-xs border-b border-[#E2E8F0] flex items-center justify-between ${
                govFeedback.ok ? 'bg-emerald-50 text-[#00875A]' : 'bg-rose-50 text-[#E11D48]'
              }`}
            >
              <span>{govFeedback.message}</span>
              <button onClick={() => setGovFeedback(null)} className="text-[11px] underline">
                Dismiss
              </button>
            </div>
          )}

          <div className="divide-y divide-[#E2E8F0]">
            {scopedGovernanceRecords.map((rec) => {
              const evalApprove = evaluateDualAdminApprovalAction(rec, assignment, 'approve');
              const isOpen =
                rec.requestStatus === 'pending' || rec.requestStatus === 'first_approval_received';
              const displayTitle = rec.title ?? rec.actionType;
              return (
                <div
                  key={rec.requestId}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-slate-500">{rec.requestId}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-[#0B192C] font-mono text-[10px]">
                        {rec.actionType}
                      </span>
                      <span
                        className={`font-semibold font-mono text-[11px] ${
                          rec.requestStatus === 'approved'
                            ? 'text-[#00875A]'
                            : rec.requestStatus === 'rejected' || rec.requestStatus === 'cancelled'
                            ? 'text-[#E11D48]'
                            : 'text-[#D97706]'
                        }`}
                      >
                        {rec.requestStatus}
                      </span>
                    </div>
                    <div className="font-semibold text-sm text-[#0B192C]">{displayTitle}</div>
                    {rec.summary && <div className="text-slate-600">{rec.summary}</div>}
                    <div className="text-[11px] text-slate-500 font-mono">
                      Initiated by: {rec.initiatedByUid} ({rec.initiatedByRole}) · 1st Admin:{' '}
                      {rec.firstApprovalUid ? `${rec.firstApprovalUid} (${rec.firstApprovalStatus})` : 'Pending'} · 2nd Admin:{' '}
                      {rec.secondApprovalUid ? `${rec.secondApprovalUid} (${rec.secondApprovalStatus})` : 'Pending'}
                    </div>
                    {rec.rejectionReason && (
                      <div className="text-[11px] text-[#E11D48]">
                        Rejection reason: {rec.rejectionReason}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isOpen ? (
                      <>
                        <button
                          onClick={() => {
                            const res = actOnDualApproval(rec.requestId, assignment, 'approve');
                            setGovFeedback({ ok: res.ok, message: res.reason });
                          }}
                          disabled={!evalApprove.ok}
                          title={!evalApprove.ok ? evalApprove.reason : undefined}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded ${
                            evalApprove.ok
                              ? 'bg-[#00875A] hover:bg-emerald-700 text-white'
                              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>
                            {evalApprove.ok
                              ? rec.requestStatus === 'first_approval_received'
                                ? 'Counter-Sign (2/2)'
                                : 'Approve (1/2)'
                              : 'Awaiting 2nd Admin'}
                          </span>
                        </button>
                        <button
                          onClick={() =>
                            setDeclineTarget({
                              kind: 'governance',
                              id: rec.requestId,
                              label: displayTitle,
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#E11D48] border border-rose-200 hover:bg-rose-50 rounded"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    ) : (
                      <span className="font-mono text-[11px] text-slate-500">Closed ({rec.requestStatus})</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Pending Installments (Single Operator 1-of-4: Admins & Managers) */}
      {activeTab === 'installments' && canVerifyInstallments && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-semibold text-base text-[#0B192C]">
                Installment Proof Verification Queue
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Single Operator Consensus (1-of-4) clears UPI, IMPS, and Cash receipts directly into member passbooks.
              </p>
            </div>
            {pendingInstallments.length > 0 && (
              <button
                onClick={handleBatchApprove}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#00875A] hover:bg-emerald-700 rounded whitespace-nowrap self-start sm:self-auto"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Batch Approve Visible ({pendingInstallments.length})</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-5">Member &amp; Batch</th>
                  <th className="py-2.5 px-4">Method &amp; UTR</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4">48h SLA Countdown</th>
                  <th className="py-2.5 px-4">Consensus</th>
                  <th className="py-2.5 px-5 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {scopedVerifications.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-[#0B192C]">{item.memberName}</div>
                      <div className="text-xs text-slate-500 font-mono">
                        {item.batchId} · {item.groupName}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-xs font-medium text-slate-700">{item.mode}</div>
                      <div className="font-mono text-[11px] text-slate-500">{item.reference}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#0B192C]">
                      {formatCurrency(item.amount, notation)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {item.status === 'Pending' ? '34h 12m left' : 'Completed'}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium">
                      <span
                        className={
                          item.status === 'Approved'
                            ? 'text-[#00875A]'
                            : item.status === 'Flagged'
                            ? 'text-[#E11D48]'
                            : 'text-[#D97706]'
                        }
                      >
                        {item.status === 'Approved' ? '1/1 Approved' : item.status === 'Flagged' ? 'Flagged' : '0/1 Pending'}
                      </span>
                      {item.approvedBy && (
                        <div className="text-[11px] text-slate-500 mt-0.5">{item.approvedBy}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {item.status === 'Pending' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => approveVerification(item.id, assignment)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#00875A] hover:bg-emerald-700 rounded"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() =>
                              setDeclineTarget({
                                kind: 'installment',
                                id: item.id,
                                label: `${item.memberName} (${formatCurrency(item.amount, notation)})`,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#E11D48] border border-rose-200 hover:bg-rose-50 rounded"
                          >
                            <Flag className="w-3.5 h-3.5" />
                            <span>Decline</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Logged</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Immutable Signing Logs */}
      {activeTab === 'logs' && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center gap-2">
            <History className="w-4 h-4 text-[#1E3E62]" />
            <h2 className="font-display font-semibold text-base text-[#0B192C]">
              Cryptographic Signatory Audit Trail
            </h2>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {signingLogs.map((log) => (
              <div key={log.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-medium text-[#0B192C]">{log.action}</div>
                  <div className="text-slate-500 mt-0.5">
                    {log.signer} · {log.timestamp}
                  </div>
                </div>
                <div className="font-mono text-[11px] text-slate-500 flex items-center gap-1.5 shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00875A]" />
                  <span>{log.hash}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Decline & Return Voucher Modal */}
      {declineTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-lg shadow-lg w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-[#0B192C]">
                Decline &amp; Return Voucher
              </h3>
              <button
                onClick={() => setDeclineTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmDecline} className="p-5 space-y-4 text-xs">
              <div className="text-slate-600">
                Voucher: <strong className="text-[#0B192C]">{declineTarget.label}</strong>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Compliance Decline Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  placeholder="Specify UTR mismatch, incomplete KYC, or policy breach..."
                  className="w-full p-2.5 border border-[#CBD5E1] rounded bg-white text-[#0B192C]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeclineTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#CBD5E1] rounded hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#E11D48] hover:bg-rose-700 rounded"
                >
                  Decline Voucher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
