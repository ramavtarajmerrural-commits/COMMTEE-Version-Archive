import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  CommteeState,
  Language,
  NotationMode,
  NavView,
  SignerRole,
  CommitteeGroup,
  AuctionRoundRecord,
  BroadcastMessage,
} from '../types';
import {
  DualApprovalActionType,
  DualApprovalRecord,
  GroupRole,
  UserRoleAssignment,
} from '../types/roles';
import { INITIAL_COMMTEE_STATE } from '../data/initialState';
import { generateAuditHash } from '../utils/format';
import {
  canApproveInstallment,
  canApproveWithdrawal,
  canChangeRole,
  canRemoveMember,
  evaluateDualAdminApprovalAction,
  getActiveGroupMembership,
  hasPermission,
} from '../utils/permissionUtils';

const STORAGE_KEY = 'commtee_ledger_state_v1';

interface CommteeContextValue {
  state: CommteeState;
  toast: { message: string; type: 'success' | 'warning' | 'error' } | null;
  clearToast: () => void;
  setLanguage: (lang: Language) => void;
  setNotation: (notation: NotationMode) => void;
  setActiveGroupId: (id: string) => void;
  setActiveView: (view: NavView) => void;
  setCurrentSigner: (signer: SignerRole) => void;
  payInstallment: (
    installmentId: string,
    mode: 'UPI' | 'IMPS' | 'Cash',
    utr: string,
    actor?: UserRoleAssignment | null
  ) => void;
  approveVerification: (verificationId: string, actor?: UserRoleAssignment | null) => void;
  flagVerification: (
    verificationId: string,
    reason: string,
    actor?: UserRoleAssignment | null
  ) => void;
  signWithdrawal: (withdrawalId: string, actor?: UserRoleAssignment | null) => void;
  rejectWithdrawal: (
    withdrawalId: string,
    reason?: string,
    actor?: UserRoleAssignment | null
  ) => void;
  actOnDualApproval: (
    requestId: string,
    actor: UserRoleAssignment | null | undefined,
    decision: 'approve' | 'reject',
    rejectionReason?: string
  ) => { ok: boolean; reason: string };
  initiateDualApproval: (
    payload: {
      groupId: string;
      actionType: DualApprovalActionType;
      title: string;
      summary: string;
      targetUid?: string;
      targetDisplayName?: string;
      requestedRole?: GroupRole;
      amount?: number;
    },
    actor: UserRoleAssignment | null | undefined
  ) => { ok: boolean; reason: string; record?: DualApprovalRecord };
  createGroup: (
    group: Omit<CommitteeGroup, 'id' | 'collectedThisCycle' | 'currentCycle' | 'status'>,
    actor?: UserRoleAssignment | null
  ) => CommitteeGroup | null;
  joinGroupByCode: (
    inviteCode: string,
    actor?: UserRoleAssignment | null
  ) => { ok: boolean; message: string; group?: CommitteeGroup };
  requestAdvance: (
    payload: { groupId: string; amount: number; reason: string },
    actor?: UserRoleAssignment | null
  ) => void;
  sealAuctionRound: (
    record: Omit<AuctionRoundRecord, 'id'>,
    actor?: UserRoleAssignment | null
  ) => void;
  toggleMaintenanceMode: (actor?: UserRoleAssignment | null) => void;
  sendBroadcast: (
    title: string,
    audience: string,
    channel: BroadcastMessage['channel'],
    actor?: UserRoleAssignment | null
  ) => void;
  toggleBanner: (bannerId: string, actor?: UserRoleAssignment | null) => void;
  resetDemoData: () => void;
}

const CommteeContext = createContext<CommteeContextValue | null>(null);

function nowTimestamp(): string {
  const now = new Date();
  const d = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const t = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${d} · ${t} IST`;
}

function todayDmy(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export const CommteeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<CommteeState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<CommteeState>;
        return {
          ...INITIAL_COMMTEE_STATE,
          ...parsed,
          dualApprovalRecords:
            Array.isArray(parsed.dualApprovalRecords) && parsed.dualApprovalRecords.length > 0
              ? parsed.dualApprovalRecords
              : INITIAL_COMMTEE_STATE.dualApprovalRecords,
        };
      }
    } catch {
      // Ignore storage read errors
    }
    return INITIAL_COMMTEE_STATE;
  });

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'warning' | 'error' } | null>(null);

  const notify = useCallback((message: string, type: 'success' | 'warning' | 'error' = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage write errors
    }
  }, [state]);

  const clearToast = useCallback(() => setToast(null), []);

  const setLanguage = useCallback((language: Language) => {
    setState((prev) => ({ ...prev, language }));
  }, []);

  const setNotation = useCallback((notation: NotationMode) => {
    setState((prev) => ({ ...prev, notation }));
  }, []);

  const setActiveGroupId = useCallback((activeGroupId: string) => {
    setState((prev) => ({ ...prev, activeGroupId }));
  }, []);

  const setActiveView = useCallback((activeView: NavView) => {
    setState((prev) => ({ ...prev, activeView }));
  }, []);

  const setCurrentSigner = useCallback((currentSigner: SignerRole) => {
    setState((prev) => ({ ...prev, currentSigner }));
  }, []);

  const payInstallment = useCallback(
    (
      installmentId: string,
      mode: 'UPI' | 'IMPS' | 'Cash',
      utr: string,
      actor?: UserRoleAssignment | null
    ) => {
      if (state.maintenanceMode) {
        notify('Read-only Maintenance Mode is active. Disable it in Master Creator Panel to post transactions.', 'warning');
        return;
      }
      const targetCheck = state.dueInstallments.find((d) => d.id === installmentId);
      if (actor && targetCheck && !hasPermission(actor, 'installment.submit', targetCheck.groupId)) {
        notify('Current role is not authorized to submit installments for this committee.', 'error');
        return;
      }

      setState((prev) => {
        const target = prev.dueInstallments.find((d) => d.id === installmentId);
        if (!target || target.status === 'Paid') return prev;
        const totalPaid = target.baseAmount + target.lateFee;
        const ts = nowTimestamp();
        const txnId = `TXN-${Math.floor(99400 + Math.random() * 500)}`;

        const updatedInstallments = prev.dueInstallments.map((d) =>
          d.id === installmentId
            ? { ...d, status: 'Paid' as const, paidAt: ts, utr, paymentMode: mode }
            : d
        );

        const updatedGroups = prev.groups.map((g) =>
          g.id === target.groupId
            ? { ...g, collectedThisCycle: Math.min(g.grossPoolValue, g.collectedThisCycle + target.baseAmount) }
            : g
        );

        const prevRajBalance =
          prev.ledgerEntries.find((e) => e.accountId === 'M-104')?.runningBalance ?? 144750;

        const newLedgerEntry = {
          id: `led-${Date.now()}`,
          date: todayDmy(),
          txnId,
          accountId: 'M-104',
          accountName: 'Rajesh Kumar (M-104)',
          groupId: target.groupId,
          type: 'Installment Deposit' as const,
          narration: `${target.groupName} · ${target.cycleLabel} settlement`,
          subNarration: `${target.slotNumber} · Quick Pay ${mode}`,
          debit: 0,
          credit: totalPaid,
          penalty: target.lateFee,
          interest: 0,
          runningBalance: prevRajBalance + totalPaid,
          mode,
          status: 'Verified' as const,
          approverAudit: `Instant Gateway Verified (${utr})`,
        };

        return {
          ...prev,
          dueInstallments: updatedInstallments,
          groups: updatedGroups,
          ledgerEntries: [newLedgerEntry, ...prev.ledgerEntries],
        };
      });
      notify('Installment settled and posted to the Digital Passbook.');
    },
    [state.maintenanceMode, state.dueInstallments, notify]
  );

  const approveVerification = useCallback(
    (verificationId: string, actor?: UserRoleAssignment | null) => {
      if (state.maintenanceMode) {
        notify('Maintenance Mode is enabled. Ledger writes are locked.', 'warning');
        return;
      }
      const targetItem = state.pendingVerifications.find((v) => v.id === verificationId);
      if (!targetItem || targetItem.status !== 'Pending') return;

      if (actor) {
        const perm = canApproveInstallment(actor, targetItem.groupId, targetItem.submittedByUid);
        if (!perm.allowed) {
          notify(perm.reason, 'error');
          return;
        }
      }

      setState((prev) => {
        const item = prev.pendingVerifications.find((v) => v.id === verificationId);
        if (!item || item.status !== 'Pending') return prev;
        const membership = actor ? getActiveGroupMembership(actor, item.groupId) : null;
        const signerName = actor
          ? `${actor.displayName} (${membership?.role ?? actor.appRole})`
          : prev.currentSigner === 'admin1'
          ? 'Sunil Sharma (Admin 1)'
          : 'Vikram Verma (Admin 2)';
        const txnId = `TXN-${Math.floor(99500 + Math.random() * 400)}`;

        return {
          ...prev,
          pendingVerifications: prev.pendingVerifications.map((v) =>
            v.id === verificationId ? { ...v, status: 'Approved', approvedBy: signerName } : v
          ),
          groups: prev.groups.map((g) =>
            g.id === item.groupId
              ? { ...g, collectedThisCycle: Math.min(g.grossPoolValue, g.collectedThisCycle + item.amount) }
              : g
          ),
          ledgerEntries: [
            {
              id: `led-${Date.now()}`,
              date: todayDmy(),
              txnId,
              accountId: item.memberId,
              accountName: `${item.memberName} (${item.memberId})`,
              groupId: item.groupId,
              type: 'Installment Deposit',
              narration: `Verified ${item.mode} installment receipt`,
              subNarration: `${item.groupName} · Batch ${item.batchId}`,
              debit: 0,
              credit: item.amount,
              penalty: 0,
              interest: 0,
              runningBalance: item.amount + 125000,
              mode: item.mode === 'Cash Collection' ? 'Cash' : item.mode === 'UPI Transfer' ? 'UPI' : 'IMPS',
              status: 'Verified',
              approverAudit: `Approved by ${signerName} (${item.reference})`,
            },
            ...prev.ledgerEntries,
          ],
          signingLogs: [
            {
              id: `log-${Date.now()}`,
              timestamp: nowTimestamp(),
              signer: signerName,
              action: `Approved installment proof for ${item.memberName} (₹${item.amount.toLocaleString('en-IN')})`,
              targetId: item.id,
              hash: generateAuditHash(`${item.id}-${Date.now()}`),
            },
            ...prev.signingLogs,
          ],
        };
      });
      notify('Installment proof approved and credited to committee ledger.');
    },
    [state.maintenanceMode, state.pendingVerifications, notify]
  );

  const flagVerification = useCallback(
    (verificationId: string, reason: string, actor?: UserRoleAssignment | null) => {
      const cleanReason = reason.trim();
      if (cleanReason.length < 3) {
        notify('A mandatory rejection reason is required to reject an installment submission.', 'warning');
        return;
      }
      const targetItem = state.pendingVerifications.find((v) => v.id === verificationId);
      if (actor && targetItem) {
        const perm = canApproveInstallment(actor, targetItem.groupId, targetItem.submittedByUid);
        if (!perm.allowed) {
          notify(perm.reason, 'error');
          return;
        }
      }
      const actorLabel = actor ? actor.displayName : 'Compliance Reviewer';
      setState((prev) => ({
        ...prev,
        pendingVerifications: prev.pendingVerifications.map((v) =>
          v.id === verificationId ? { ...v, status: 'Flagged', note: cleanReason } : v
        ),
        signingLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: nowTimestamp(),
            signer: actorLabel,
            action: `Rejected installment proof ${verificationId}: ${cleanReason}`,
            targetId: verificationId,
            hash: generateAuditHash(`${verificationId}-${cleanReason}`),
          },
          ...prev.signingLogs,
        ],
      }));
      notify('Receipt rejected with compliance reason and recorded in audit log.', 'warning');
    },
    [state.pendingVerifications, notify]
  );

  const actOnDualApproval = useCallback(
    (
      requestId: string,
      actor: UserRoleAssignment | null | undefined,
      decision: 'approve' | 'reject',
      rejectionReason?: string
    ): { ok: boolean; reason: string } => {
      if (state.maintenanceMode) {
        const msg = 'Maintenance Mode is enabled. Governance approvals are paused.';
        notify(msg, 'warning');
        return { ok: false, reason: msg };
      }

      const existing = state.dualApprovalRecords.find((r) => r.requestId === requestId);
      if (!existing) {
        return { ok: false, reason: `Approval record ${requestId} not found.` };
      }

      const evaluation = evaluateDualAdminApprovalAction(
        existing,
        actor,
        decision,
        rejectionReason
      );

      if (!evaluation.ok || !evaluation.updatedRecord) {
        notify(evaluation.reason, 'error');
        return { ok: false, reason: evaluation.reason };
      }

      const updated = evaluation.updatedRecord;
      const membership = getActiveGroupMembership(actor, existing.groupId);
      const actorLabel = `${actor?.displayName ?? 'Authorized Admin'} (${membership?.role ?? 'admin'})`;
      const ts = nowTimestamp();

      setState((prev) => {
        const nextRecords = prev.dualApprovalRecords.map((r) =>
          r.requestId === requestId ? updated : r
        );

        // Keep linked withdrawal card synchronized if this record is linked to a withdrawal
        let nextWithdrawals = prev.withdrawalRequests;
        let extraLedger: CommteeState['ledgerEntries'] = [];

        if (existing.linkedEntityId) {
          const linkedWd = prev.withdrawalRequests.find((w) => w.id === existing.linkedEntityId);
          if (linkedWd) {
            const isMain = membership?.role === 'main_admin';
            const nextAdmin1 =
              updated.requestStatus === 'approved'
                ? true
                : decision === 'approve' && isMain
                ? true
                : linkedWd.admin1Signed;
            const nextAdmin2 =
              updated.requestStatus === 'approved'
                ? true
                : decision === 'approve' && !isMain
                ? true
                : linkedWd.admin2Signed;

            nextWithdrawals = prev.withdrawalRequests.map((w) =>
              w.id === linkedWd.id
                ? {
                    ...w,
                    admin1Signed: nextAdmin1,
                    admin1SignedAt: decision === 'approve' && isMain ? ts : w.admin1SignedAt,
                    admin2Signed: nextAdmin2,
                    admin2SignedAt: decision === 'approve' && !isMain ? ts : w.admin2SignedAt,
                    status:
                      updated.requestStatus === 'approved'
                        ? ('Disbursed' as const)
                        : updated.requestStatus === 'rejected'
                        ? ('Rejected' as const)
                        : ('Awaiting Dual-Sign' as const),
                    rejectionReason: updated.rejectionReason ?? undefined,
                  }
                : w
            );

            if (updated.requestStatus === 'approved') {
              extraLedger = [
                {
                  id: `led-${Date.now()}`,
                  date: todayDmy(),
                  txnId: `TXN-${Math.floor(99600 + Math.random() * 300)}`,
                  accountId: 'M-104',
                  accountName: `${linkedWd.memberName} (${linkedWd.memberId})`,
                  groupId: linkedWd.groupId,
                  type: 'Advance Withdrawal' as const,
                  narration: `${linkedWd.claimType} disbursed (${linkedWd.ruleCode})`,
                  subNarration: `${linkedWd.groupName} · ${linkedWd.cycleLabel}`,
                  debit: linkedWd.netPayout,
                  credit: 0,
                  penalty: 0,
                  interest: linkedWd.dividendAccrued,
                  runningBalance: Math.max(0, 144750 - linkedWd.netPayout),
                  mode: 'IMPS' as const,
                  status: 'Immutable Finalized' as const,
                  approverAudit: `Dual-Key Multi-Sig (2-of-2) · ${updated.firstApprovalUid} & ${updated.secondApprovalUid}`,
                },
              ];
            }
          }
        }

        const newLog = {
          id: `log-${Date.now()}`,
          timestamp: ts,
          signer: actorLabel,
          action:
            decision === 'reject'
              ? `Rejected ${existing.title || existing.actionType}: ${updated.rejectionReason}`
              : updated.requestStatus === 'approved'
              ? `2-of-2 Approved: ${existing.title || existing.actionType}`
              : `1-of-2 Approved: ${existing.title || existing.actionType} (awaiting 2nd distinct Admin)`,
          targetId: existing.requestId,
          hash: generateAuditHash(`${existing.requestId}-${actor?.uid}-${Date.now()}`),
        };

        return {
          ...prev,
          dualApprovalRecords: nextRecords,
          withdrawalRequests: nextWithdrawals,
          ledgerEntries: [...extraLedger, ...prev.ledgerEntries],
          signingLogs: [newLog, ...prev.signingLogs],
        };
      });

      notify(evaluation.reason, decision === 'reject' ? 'warning' : 'success');
      return { ok: true, reason: evaluation.reason };
    },
    [state.maintenanceMode, state.dualApprovalRecords, notify]
  );

  const initiateDualApproval = useCallback(
    (
      payload: {
        groupId: string;
        actionType: DualApprovalActionType;
        title: string;
        summary: string;
        targetUid?: string;
        targetDisplayName?: string;
        requestedRole?: GroupRole;
        amount?: number;
      },
      actor: UserRoleAssignment | null | undefined
    ): { ok: boolean; reason: string; record?: DualApprovalRecord } => {
      const membership = getActiveGroupMembership(actor, payload.groupId);
      if (!actor || !membership) {
        const reason = 'Active committee membership is required to initiate a governance request.';
        notify(reason, 'error');
        return { ok: false, reason };
      }

      if (payload.actionType === 'admin_role_change' || payload.actionType === 'manager_role_change') {
        const check = canChangeRole(
          actor,
          payload.groupId,
          payload.targetUid ?? '',
          payload.requestedRole ?? 'member'
        );
        if (!check.allowed) {
          notify(check.reason, 'error');
          return { ok: false, reason: check.reason };
        }
      }

      if (payload.actionType === 'member_removal') {
        const check = canRemoveMember(actor, payload.groupId, payload.targetUid);
        if (!check.allowed) {
          notify(check.reason, 'error');
          return { ok: false, reason: check.reason };
        }
      }

      const nowIso = new Date().toISOString();
      const record: DualApprovalRecord = {
        requestId: `dar-${Date.now()}`,
        groupId: payload.groupId,
        actionType: payload.actionType,
        initiatedByUid: actor.uid,
        initiatedByRole: membership.role,
        firstApprovalUid: null,
        firstApprovalStatus: 'pending',
        firstApprovalAt: null,
        secondApprovalUid: null,
        secondApprovalStatus: 'pending',
        secondApprovalAt: null,
        requestStatus: 'pending',
        rejectionReason: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        title: payload.title,
        summary: payload.summary,
        targetUid: payload.targetUid,
        targetDisplayName: payload.targetDisplayName,
        requestedRole: payload.requestedRole,
        amount: payload.amount,
      };

      setState((prev) => ({
        ...prev,
        dualApprovalRecords: [record, ...prev.dualApprovalRecords],
        signingLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: nowTimestamp(),
            signer: `${actor.displayName} (${membership.role})`,
            action: `Initiated dual-admin request: ${record.title}`,
            targetId: record.requestId,
            hash: generateAuditHash(`${record.requestId}-${actor.uid}`),
          },
          ...prev.signingLogs,
        ],
      }));

      notify('Dual-admin approval request created. Requires two distinct Admin approvals.');
      return { ok: true, reason: 'Dual-admin request queued.', record };
    },
    [notify]
  );

  const signWithdrawal = useCallback(
    (withdrawalId: string, actor?: UserRoleAssignment | null) => {
      const req = state.withdrawalRequests.find((w) => w.id === withdrawalId);
      if (!req) return;

      // Route through the strict DualApprovalRecord engine whenever an actor & linked record exist
      if (actor) {
        const linkedRecord = state.dualApprovalRecords.find(
          (r) => r.requestId === req.dualApprovalRequestId || r.linkedEntityId === req.id
        );
        const permCheck = canApproveWithdrawal(actor, req.groupId, linkedRecord);
        if (!permCheck.allowed) {
          notify(permCheck.reason, 'error');
          return;
        }
        if (linkedRecord) {
          actOnDualApproval(linkedRecord.requestId, actor, 'approve');
          return;
        }
      }

      if (state.maintenanceMode) {
        notify('Maintenance Mode is enabled. Multi-sig disbursements are paused.', 'warning');
        return;
      }

      notify('Dual-admin approval requires an authenticated group Admin record.', 'error');
    },
    [state.withdrawalRequests, state.dualApprovalRecords, state.maintenanceMode, actOnDualApproval, notify]
  );

  const rejectWithdrawal = useCallback(
    (withdrawalId: string, reason: string = 'Declined by authorized Admin', actor?: UserRoleAssignment | null) => {
      const req = state.withdrawalRequests.find((w) => w.id === withdrawalId);
      if (!req) return;

      if (actor) {
        const linkedRecord = state.dualApprovalRecords.find(
          (r) => r.requestId === req.dualApprovalRequestId || r.linkedEntityId === req.id
        );
        if (linkedRecord) {
          actOnDualApproval(linkedRecord.requestId, actor, 'reject', reason);
          return;
        }
      }

      setState((prev) => ({
        ...prev,
        withdrawalRequests: prev.withdrawalRequests.map((w) =>
          w.id === withdrawalId ? { ...w, status: 'Rejected', rejectionReason: reason } : w
        ),
      }));
      notify('Withdrawal request rejected and logged.', 'warning');
    },
    [state.withdrawalRequests, state.dualApprovalRecords, actOnDualApproval, notify]
  );

  const createGroup = useCallback(
    (
      groupInput: Omit<CommitteeGroup, 'id' | 'collectedThisCycle' | 'currentCycle' | 'status'>,
      actor?: UserRoleAssignment | null
    ): CommitteeGroup | null => {
      if (actor && !hasPermission(actor, 'group.create', state.activeGroupId)) {
        notify('Only authorized Committee Admins (Main Admin or Co-Admin) can create committees.', 'error');
        return null;
      }
      const created: CommitteeGroup = {
        ...groupInput,
        id: `grp-${Date.now()}`,
        currentCycle: 1,
        collectedThisCycle: 0,
        status: 'Active',
      };
      setState((prev) => ({
        ...prev,
        groups: [created, ...prev.groups],
        activeGroupId: created.id,
      }));
      notify(`Committee "${created.name}" deployed with invite code ${created.inviteCode}.`);
      return created;
    },
    [state.activeGroupId, notify]
  );

  const joinGroupByCode = useCallback(
    (
      inviteCode: string,
      actor?: UserRoleAssignment | null
    ): { ok: boolean; message: string; group?: CommitteeGroup } => {
      const normalized = inviteCode.trim().toUpperCase();
      const found = state.groups.find(
        (g) => g.inviteCode.toUpperCase() === normalized || g.code.toUpperCase() === normalized
      );
      if (!found) {
        return { ok: false, message: 'No committee matched that invite code. Try GANESH-8924 or BALAJI-1024.' };
      }

      // Queue a dual-admin joining approval record rather than bypassing Admin approval
      const nowIso = new Date().toISOString();
      const requesterUid = actor?.uid ?? 'demo-uid-rajesh';
      const requesterName = actor?.displayName ?? 'Rajesh Kumar';
      const joinRequest: DualApprovalRecord = {
        requestId: `dar-join-${Date.now()}`,
        groupId: found.id,
        actionType: 'member_joining_approval',
        initiatedByUid: requesterUid,
        initiatedByRole: 'member',
        firstApprovalUid: null,
        firstApprovalStatus: 'pending',
        firstApprovalAt: null,
        secondApprovalUid: null,
        secondApprovalStatus: 'pending',
        secondApprovalAt: null,
        requestStatus: 'pending',
        rejectionReason: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        title: `Joining Request · ${requesterName}`,
        summary: `Submitted invite code ${found.inviteCode} for ${found.name}. Requires 2-of-2 Admin approvals.`,
        targetUid: requesterUid,
        targetDisplayName: requesterName,
        requestedRole: 'member',
      };

      setState((prev) => ({
        ...prev,
        dualApprovalRecords: [joinRequest, ...prev.dualApprovalRecords],
        signingLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: nowTimestamp(),
            signer: requesterName,
            action: `Submitted joining request for ${found.name} (${found.code}) via invite code`,
            targetId: joinRequest.requestId,
            hash: generateAuditHash(`${joinRequest.requestId}-${requesterUid}`),
          },
          ...prev.signingLogs,
        ],
      }));
      notify(`Joining request submitted for ${found.name}. Pending Dual-Admin approval (2-of-2).`);
      return {
        ok: true,
        message: `Joining request queued for ${found.name} (awaiting Main Admin & Co-Admin approval).`,
        group: found,
      };
    },
    [state.groups, notify]
  );

  const requestAdvance = useCallback(
    (
      { groupId, amount, reason }: { groupId: string; amount: number; reason: string },
      actor?: UserRoleAssignment | null
    ) => {
      const group = state.groups.find((g) => g.id === groupId) ?? state.groups[0];
      const surcharge = Math.round(amount * (group.advanceSurchargePct / 100));
      const foremanFee = Math.round(amount * 0.02);
      const netPayout = Math.max(0, amount - surcharge - foremanFee);
      const wdId = `wd-${Date.now()}`;
      const darId = `dar-${wdId}`;
      const nowIso = new Date().toISOString();
      const requesterUid = actor?.uid ?? 'demo-uid-rajesh';
      const requesterName = actor?.displayName ?? 'Rajesh Kumar';
      const membership = actor ? getActiveGroupMembership(actor, group.id) : null;

      const newReq = {
        id: wdId,
        ruleCode: `Rule #CHIT-2024-W${Math.floor(20 + Math.random() * 70)}`,
        memberName: requesterName,
        memberId: membership?.memberAccountId ?? '#RK-99214',
        kycStatus: 'Aadhaar & PAN Linked',
        groupId: group.id,
        groupName: group.name,
        cycleLabel: `Cycle ${group.currentCycle} / ${group.durationMonths}M`,
        claimType: 'Advance Claim' as const,
        grossContributed: amount,
        dividendAccrued: 0,
        surchargeDeduction: surcharge,
        foremanFee,
        netPayout,
        requestedAt: nowTimestamp(),
        admin1Signed: false,
        admin2Signed: false,
        status: 'Awaiting Dual-Sign' as const,
        initiatedByUid: requesterUid,
        dualApprovalRequestId: darId,
      };

      const dualRecord: DualApprovalRecord = {
        requestId: darId,
        groupId: group.id,
        actionType: 'advance_withdrawal_approval',
        initiatedByUid: requesterUid,
        initiatedByRole: membership?.role ?? 'member',
        firstApprovalUid: null,
        firstApprovalStatus: 'pending',
        firstApprovalAt: null,
        secondApprovalUid: null,
        secondApprovalStatus: 'pending',
        secondApprovalAt: null,
        requestStatus: 'pending',
        rejectionReason: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        title: `Advance Claim · ${requesterName}`,
        summary: `${reason} (${group.name})`,
        targetUid: requesterUid,
        targetDisplayName: requesterName,
        amount: netPayout,
        linkedEntityId: wdId,
      };

      setState((prev) => ({
        ...prev,
        withdrawalRequests: [newReq, ...prev.withdrawalRequests],
        dualApprovalRecords: [dualRecord, ...prev.dualApprovalRecords],
        signingLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: nowTimestamp(),
            signer: `${requesterName} (${membership?.role ?? 'member'})`,
            action: `Submitted Advance Claim for ₹${netPayout.toLocaleString('en-IN')} (${reason})`,
            targetId: newReq.id,
            hash: generateAuditHash(`${newReq.id}-${reason}`),
          },
          ...prev.signingLogs,
        ],
      }));
      notify('Advance withdrawal submitted to Dual-Approval Desk (requires 2-of-2 distinct Admin approvals).');
    },
    [state.groups, notify]
  );

  const sealAuctionRound = useCallback(
    (record: Omit<AuctionRoundRecord, 'id'>, actor?: UserRoleAssignment | null) => {
      if (actor && !hasPermission(actor, 'group.calculation_engines.manage', record.groupId)) {
        notify('Only authorized Committee Admins can seal auction rounds or modify financial parameters.', 'error');
        return;
      }
      const full: AuctionRoundRecord = {
        ...record,
        id: `auc-${Date.now()}`,
      };
      const signerLabel = actor
        ? actor.displayName
        : state.currentSigner === 'admin1'
        ? 'Sunil Sharma (Admin 1)'
        : 'Vikram Verma (Admin 2)';

      setState((prev) => ({
        ...prev,
        auctionHistory: [full, ...prev.auctionHistory],
        groups: prev.groups.map((g) =>
          g.id === record.groupId
            ? { ...g, currentCycle: Math.min(g.durationMonths, g.currentCycle + 1) }
            : g
        ),
        signingLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: nowTimestamp(),
            signer: signerLabel,
            action: `Sealed Auction Cycle #${record.cycleNumber} · Winner ${record.winnerName} (${record.discountPct.toFixed(2)}% bid)`,
            targetId: full.id,
            hash: generateAuditHash(`${full.id}-${record.winnerName}`),
          },
          ...prev.signingLogs,
        ],
      }));
      notify(`Auction Round #${record.cycleNumber} sealed. Dividend ₹${record.perMemberDividend.toLocaleString('en-IN')} credited per unit.`);
    },
    [state.currentSigner, notify]
  );

  const toggleMaintenanceMode = useCallback(
    (actor?: UserRoleAssignment | null) => {
      if (actor && !hasPermission(actor, 'platform.settings.manage')) {
        notify('Only Master App Creator can toggle platform maintenance mode.', 'error');
        return;
      }
      setState((prev) => ({ ...prev, maintenanceMode: !prev.maintenanceMode }));
      notify('Maintenance read-only lock updated.', 'warning');
    },
    [notify]
  );

  const sendBroadcast = useCallback(
    (
      title: string,
      audience: string,
      channel: BroadcastMessage['channel'],
      actor?: UserRoleAssignment | null
    ) => {
      if (actor && !hasPermission(actor, 'platform.announcements.manage')) {
        notify('Only Master App Creator can dispatch platform announcements.', 'error');
        return;
      }
      const msg: BroadcastMessage = {
        id: `bc-${Date.now()}`,
        title,
        audience,
        sentAt: nowTimestamp(),
        channel,
      };
      setState((prev) => ({ ...prev, broadcasts: [msg, ...prev.broadcasts] }));
      notify(`Broadcast dispatched to ${audience}.`);
    },
    [notify]
  );

  const toggleBanner = useCallback(
    (bannerId: string, actor?: UserRoleAssignment | null) => {
      if (actor && !hasPermission(actor, 'platform.ads.manage')) {
        notify('Only Master App Creator can manage platform ad placements.', 'error');
        return;
      }
      setState((prev) => ({
        ...prev,
        banners: prev.banners.map((b) => (b.id === bannerId ? { ...b, active: !b.active } : b)),
      }));
    },
    [notify]
  );

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_COMMTEE_STATE);
    notify('Ledger restored to initial statutory baseline.');
  }, [notify]);

  return (
    <CommteeContext.Provider
      value={{
        state,
        toast,
        clearToast,
        setLanguage,
        setNotation,
        setActiveGroupId,
        setActiveView,
        setCurrentSigner,
        payInstallment,
        approveVerification,
        flagVerification,
        signWithdrawal,
        rejectWithdrawal,
        actOnDualApproval,
        initiateDualApproval,
        createGroup,
        joinGroupByCode,
        requestAdvance,
        sealAuctionRound,
        toggleMaintenanceMode,
        sendBroadcast,
        toggleBanner,
        resetDemoData,
      }}
    >
      {children}
    </CommteeContext.Provider>
  );
};

export function useCommtee(): CommteeContextValue {
  const ctx = useContext(CommteeContext);
  if (!ctx) throw new Error('useCommtee must be used within CommteeProvider');
  return ctx;
}

