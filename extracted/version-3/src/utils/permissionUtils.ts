import { NavView } from '../types';
import {
  ApprovalRequirement,
  DualApprovalActionType,
  DualApprovalRecord,
  EffectiveRole,
  GROUP_ROLE_LIMITS,
  GroupMembership,
  GroupRole,
  UserRoleAssignment,
} from '../types/roles';
import { Permission, PermissionCheckResult } from '../types/permissions';
import {
  GROUP_ROLE_PERMISSIONS,
  PLATFORM_ROLE_PERMISSIONS,
  SCREEN_ACCESS_POLICY,
} from '../config/rolePermissions';

const ADMIN_GROUP_ROLES: readonly GroupRole[] = ['main_admin', 'co_admin'];
const MANAGER_GROUP_ROLES: readonly GroupRole[] = ['manager_1', 'manager_2'];

export function isAdminGroupRole(role: GroupRole | null | undefined): boolean {
  return Boolean(role && ADMIN_GROUP_ROLES.includes(role));
}

export function isManagerGroupRole(role: GroupRole | null | undefined): boolean {
  return Boolean(role && MANAGER_GROUP_ROLES.includes(role));
}

/**
 * Fail-closed group membership lookup.
 * Returns null if assignment is missing, groupId is missing, or membership is not active.
 */
export function getActiveGroupMembership(
  assignment: UserRoleAssignment | null | undefined,
  groupId: string | null | undefined
): GroupMembership | null {
  if (!assignment || !groupId) return null;
  const found = assignment.memberships.find(
    (m) => m.groupId === groupId && m.uid === assignment.uid && m.status === 'active'
  );
  return found ?? null;
}

export function getAccessibleGroupIds(
  assignment: UserRoleAssignment | null | undefined
): string[] {
  if (!assignment) return [];
  return Array.from(
    new Set(
      assignment.memberships
        .filter((m) => m.uid === assignment.uid && m.status === 'active')
        .map((m) => m.groupId)
    )
  );
}

export function getEffectiveRoleForGroup(
  assignment: UserRoleAssignment | null | undefined,
  groupId?: string | null
): EffectiveRole {
  if (!assignment) return 'unassigned';
  const membership = getActiveGroupMembership(assignment, groupId);
  if (membership) return membership.role;
  if (assignment.appRole === 'master_creator') return 'master_creator';
  return 'unassigned';
}

/**
 * Resolves the exact permission set for an assignment in an optional group context.
 * Platform permissions (appRole) and group permissions (active membership in groupId)
 * are strictly separated so Master Creator never inherits private group admin rights.
 */
export function getEffectivePermissions(
  assignment: UserRoleAssignment | null | undefined,
  groupId?: string | null
): ReadonlySet<Permission> {
  if (!assignment) return new Set<Permission>();

  const perms = new Set<Permission>();
  const platformPerms = PLATFORM_ROLE_PERMISSIONS[assignment.appRole] ?? [];
  platformPerms.forEach((p) => perms.add(p));

  if (groupId) {
    const membership = getActiveGroupMembership(assignment, groupId);
    if (membership) {
      const groupPerms = GROUP_ROLE_PERMISSIONS[membership.role] ?? [];
      groupPerms.forEach((p) => perms.add(p));
    }
  }

  return perms;
}

export function hasPermission(
  assignment: UserRoleAssignment | null | undefined,
  permission: Permission | undefined,
  groupId?: string | null
): boolean {
  if (!assignment || !permission) return false;
  return getEffectivePermissions(assignment, groupId).has(permission);
}

export function hasAnyPermission(
  assignment: UserRoleAssignment | null | undefined,
  permissions: readonly Permission[] | undefined,
  groupId?: string | null
): boolean {
  if (!assignment || !permissions || permissions.length === 0) return false;
  const effective = getEffectivePermissions(assignment, groupId);
  return permissions.some((p) => effective.has(p));
}

export function hasAllPermissions(
  assignment: UserRoleAssignment | null | undefined,
  permissions: readonly Permission[] | undefined,
  groupId?: string | null
): boolean {
  if (!assignment || !permissions || permissions.length === 0) return false;
  const effective = getEffectivePermissions(assignment, groupId);
  return permissions.every((p) => effective.has(p));
}

export function checkPermission(
  assignment: UserRoleAssignment | null | undefined,
  permission: Permission | undefined,
  groupId?: string | null
): PermissionCheckResult {
  if (!assignment) {
    return {
      allowed: false,
      reason: 'No authenticated role assignment is active (fail-closed denial).',
      missingPermissions: permission ? [permission] : undefined,
    };
  }
  if (!permission) {
    return {
      allowed: false,
      reason: 'Undefined permission requested (fail-closed denial).',
    };
  }
  if (hasPermission(assignment, permission, groupId)) {
    return {
      allowed: true,
      reason: `Authorized for permission "${permission}".`,
    };
  }
  return {
    allowed: false,
    reason: `Missing required permission "${permission}" for the active role and group scope.`,
    missingPermissions: [permission],
  };
}

export function requiresDualAdminApproval(
  actionType: DualApprovalActionType | 'installment_verification'
): ApprovalRequirement {
  if (actionType === 'installment_verification') {
    return {
      required: true,
      mode: 'single_operator',
      requiredApprovals: 1,
      allowedApproverRoles: ['main_admin', 'co_admin', 'manager_1', 'manager_2'],
      disallowSelfApproval: true,
      reason: 'Installment verification requires 1 authorized Admin or Manager (no self-approval).',
    };
  }

  const labelMap: Record<DualApprovalActionType, string> = {
    withdrawal_approval: 'Withdrawal disbursement',
    advance_withdrawal_approval: 'Advance withdrawal disbursement',
    member_joining_approval: 'New member joining approval',
    admin_role_change: 'Admin role change',
    manager_role_change: 'Manager role change',
    member_removal: 'Member removal',
    sensitive_group_config_change: 'Sensitive group configuration change',
  };

  return {
    required: true,
    mode: 'dual_admin',
    requiredApprovals: 2,
    allowedApproverRoles: ['main_admin', 'co_admin'],
    disallowSelfApproval: true,
    reason: `${labelMap[actionType]} requires approvals from two distinct authorized Admins (Main Admin and Co-Admin).`,
  };
}

export function canAccessGroup(
  assignment: UserRoleAssignment | null | undefined,
  groupId: string | null | undefined
): PermissionCheckResult {
  if (!assignment) {
    return { allowed: false, reason: 'No authenticated user assignment found.' };
  }
  if (!groupId) {
    return { allowed: false, reason: 'Target committee group ID is missing.' };
  }
  const membership = getActiveGroupMembership(assignment, groupId);
  if (!membership) {
    return {
      allowed: false,
      reason: 'Access denied: user does not hold an active membership in this committee group.',
    };
  }
  return {
    allowed: true,
    reason: `Active ${membership.role} membership verified for group ${groupId}.`,
  };
}

export function canManageMembers(
  assignment: UserRoleAssignment | null | undefined,
  groupId: string | null | undefined
): PermissionCheckResult {
  const groupCheck = canAccessGroup(assignment, groupId);
  if (!groupCheck.allowed) return groupCheck;

  const membership = getActiveGroupMembership(assignment, groupId);
  if (!isAdminGroupRole(membership?.role)) {
    return {
      allowed: false,
      reason: 'Only Main Admin or Co-Admin can manage group members.',
      missingPermissions: ['member.joining.approve', 'member.remove.initiate'],
    };
  }

  return {
    allowed: true,
    reason: 'Authorized group Admin may manage member workflows (sensitive actions require dual-admin approval).',
  };
}

export function canApproveInstallment(
  assignment: UserRoleAssignment | null | undefined,
  groupId: string | null | undefined,
  submitterUid?: string | null
): PermissionCheckResult {
  const groupCheck = canAccessGroup(assignment, groupId);
  if (!groupCheck.allowed) return groupCheck;

  if (!hasPermission(assignment, 'installment.verify', groupId)) {
    return {
      allowed: false,
      reason: 'Current role is not permitted to verify or approve installment payments.',
      missingPermissions: ['installment.verify'],
    };
  }

  if (submitterUid && assignment?.uid === submitterUid) {
    return {
      allowed: false,
      reason: 'Self-approval is prohibited: a user cannot approve their own installment submission.',
    };
  }

  return {
    allowed: true,
    reason: 'Authorized to verify installment payments for this committee.',
    requiredApproval: requiresDualAdminApproval('installment_verification'),
  };
}

export function canApproveJoining(
  assignment: UserRoleAssignment | null | undefined,
  groupId: string | null | undefined
): PermissionCheckResult {
  const groupCheck = canAccessGroup(assignment, groupId);
  if (!groupCheck.allowed) return groupCheck;

  if (!hasPermission(assignment, 'member.joining.approve', groupId)) {
    return {
      allowed: false,
      reason: 'Managers and Members cannot approve new member joining requests. Dual-Admin approval is required.',
      missingPermissions: ['member.joining.approve'],
      requiredApproval: requiresDualAdminApproval('member_joining_approval'),
    };
  }

  return {
    allowed: true,
    reason: 'Authorized Admin may cast 1 of 2 required approvals for member joining.',
    requiredApproval: requiresDualAdminApproval('member_joining_approval'),
  };
}

export function canRequestWithdrawal(
  assignment: UserRoleAssignment | null | undefined,
  groupId: string | null | undefined
): PermissionCheckResult {
  const groupCheck = canAccessGroup(assignment, groupId);
  if (!groupCheck.allowed) return groupCheck;

  if (hasPermission(assignment, 'withdrawal.initiate', groupId)) {
    return {
      allowed: true,
      reason: 'Authorized Admin may initiate a withdrawal request (requires 2 other/distinct Admin approvals before release).',
      requiredApproval: requiresDualAdminApproval('withdrawal_approval'),
    };
  }

  const membership = getActiveGroupMembership(assignment, groupId);
  if (
    hasPermission(assignment, 'withdrawal.initiate_eligible_member', groupId) &&
    membership?.eligibleForWithdrawal !== false
  ) {
    return {
      allowed: true,
      reason: 'Eligible member may submit a withdrawal request for Dual-Admin review.',
      requiredApproval: requiresDualAdminApproval('withdrawal_approval'),
    };
  }

  return {
    allowed: false,
    reason: 'Current role is not permitted to initiate a withdrawal request in this committee.',
    missingPermissions: ['withdrawal.initiate'],
  };
}

export function canApproveWithdrawal(
  assignment: UserRoleAssignment | null | undefined,
  groupId: string | null | undefined,
  record?: DualApprovalRecord | null
): PermissionCheckResult {
  const requirement = requiresDualAdminApproval('withdrawal_approval');
  const groupCheck = canAccessGroup(assignment, groupId);
  if (!groupCheck.allowed) {
    return { ...groupCheck, requiredApproval: requirement };
  }

  const membership = getActiveGroupMembership(assignment, groupId);
  if (!isAdminGroupRole(membership?.role) || !hasPermission(assignment, 'withdrawal.approve', groupId)) {
    return {
      allowed: false,
      reason: 'Only authorized Main Admin or Co-Admin of this group can approve withdrawals. Managers, Members, and Master Creator cannot approve group withdrawals.',
      missingPermissions: ['withdrawal.approve'],
      requiredApproval: requirement,
    };
  }

  if (record) {
    if (record.groupId !== groupId) {
      return {
        allowed: false,
        reason: 'Approval request does not belong to the selected committee group.',
        requiredApproval: requirement,
      };
    }
    if (record.requestStatus === 'approved' || record.requestStatus === 'rejected' || record.requestStatus === 'cancelled') {
      return {
        allowed: false,
        reason: `Request is already finalized with status "${record.requestStatus}".`,
        requiredApproval: requirement,
      };
    }
    if (record.initiatedByUid === assignment!.uid) {
      return {
        allowed: false,
        reason: 'Self-approval blocked: the Admin who initiated a withdrawal request cannot approve their own request.',
        requiredApproval: requirement,
      };
    }
    if (record.firstApprovalUid === assignment!.uid || record.secondApprovalUid === assignment!.uid) {
      return {
        allowed: false,
        reason: 'Duplicate approval blocked: the same Admin UID cannot provide both approvals.',
        requiredApproval: requirement,
      };
    }
  }

  return {
    allowed: true,
    reason: 'Authorized Admin may cast 1 distinct signature toward the required 2-of-2 Dual-Admin approval.',
    requiredApproval: requirement,
  };
}

export function validateGroupRoleQuotas(
  memberships: readonly GroupMembership[],
  groupId: string
): { valid: boolean; reason: string } {
  const active = memberships.filter((m) => m.groupId === groupId && m.status === 'active');
  const mainAdmins = active.filter((m) => m.role === 'main_admin').length;
  const coAdmins = active.filter((m) => m.role === 'co_admin').length;
  const totalAdmins = mainAdmins + coAdmins;
  const manager1 = active.filter((m) => m.role === 'manager_1').length;
  const manager2 = active.filter((m) => m.role === 'manager_2').length;
  const totalManagers = manager1 + manager2;

  if (mainAdmins > GROUP_ROLE_LIMITS.MAX_MAIN_ADMINS_PER_GROUP) {
    return { valid: false, reason: 'Maximum 1 Main Admin is allowed per group.' };
  }
  if (coAdmins > GROUP_ROLE_LIMITS.MAX_CO_ADMINS_PER_GROUP) {
    return { valid: false, reason: 'Maximum 1 Co-Admin is allowed per group.' };
  }
  if (totalAdmins > GROUP_ROLE_LIMITS.MAX_ADMINS_PER_GROUP) {
    return { valid: false, reason: 'Maximum 2 Admins (1 Main Admin + 1 Co-Admin) are allowed per group.' };
  }
  if (manager1 > GROUP_ROLE_LIMITS.MAX_MANAGER_1_PER_GROUP) {
    return { valid: false, reason: 'Maximum 1 Group Manager 1 is allowed per group.' };
  }
  if (manager2 > GROUP_ROLE_LIMITS.MAX_MANAGER_2_PER_GROUP) {
    return { valid: false, reason: 'Maximum 1 Group Manager 2 is allowed per group.' };
  }
  if (totalManagers > GROUP_ROLE_LIMITS.MAX_MANAGERS_PER_GROUP) {
    return { valid: false, reason: 'Maximum 2 Managers (Manager 1 + Manager 2) are allowed per group.' };
  }

  return { valid: true, reason: 'Group Admin and Manager role limits are satisfied.' };
}

export function canChangeRole(
  assignment: UserRoleAssignment | null | undefined,
  groupId: string | null | undefined,
  targetUid: string,
  nextRole: GroupRole | 'master_creator',
  existingGroupMemberships?: readonly GroupMembership[]
): PermissionCheckResult {
  if (nextRole === 'master_creator') {
    return {
      allowed: false,
      reason: 'Master App Creator cannot be assigned or modified through the application UI.',
    };
  }

  const groupCheck = canAccessGroup(assignment, groupId);
  if (!groupCheck.allowed) return groupCheck;

  if (!targetUid || assignment!.uid === targetUid) {
    return {
      allowed: false,
      reason: 'Self role-change is strictly prohibited. Users cannot modify their own role.',
    };
  }

  const isTargetAdminChange = isAdminGroupRole(nextRole);
  const actionType: DualApprovalActionType = isTargetAdminChange
    ? 'admin_role_change'
    : 'manager_role_change';
  const requirement = requiresDualAdminApproval(actionType);
  const requiredPerm: Permission = isTargetAdminChange
    ? 'role.admin.change.initiate'
    : 'role.manager.change.initiate';

  if (!hasPermission(assignment, requiredPerm, groupId)) {
    return {
      allowed: false,
      reason: 'Only Main Admin or Co-Admin can initiate group role changes (requires Dual-Admin approval).',
      missingPermissions: [requiredPerm],
      requiredApproval: requirement,
    };
  }

  if (existingGroupMemberships && groupId) {
    const simulated: GroupMembership[] = [
      ...existingGroupMemberships.filter((m) => !(m.groupId === groupId && m.uid === targetUid)),
      {
        membershipId: `sim-${targetUid}`,
        groupId,
        uid: targetUid,
        displayName: targetUid,
        role: nextRole,
        status: 'active',
        assignedAt: new Date().toISOString(),
      },
    ];
    const quotaCheck = validateGroupRoleQuotas(simulated, groupId);
    if (!quotaCheck.valid) {
      return {
        allowed: false,
        reason: quotaCheck.reason,
        requiredApproval: requirement,
      };
    }
  }

  return {
    allowed: true,
    reason: 'Authorized Admin may initiate a role-change request subject to Dual-Admin approval.',
    requiredApproval: requirement,
  };
}

export function canRemoveMember(
  assignment: UserRoleAssignment | null | undefined,
  groupId: string | null | undefined,
  targetUid?: string
): PermissionCheckResult {
  const requirement = requiresDualAdminApproval('member_removal');
  const groupCheck = canAccessGroup(assignment, groupId);
  if (!groupCheck.allowed) {
    return { ...groupCheck, requiredApproval: requirement };
  }

  if (!hasPermission(assignment, 'member.remove.initiate', groupId)) {
    return {
      allowed: false,
      reason: 'Managers and Members cannot remove committee members. Dual-Admin approval is required.',
      missingPermissions: ['member.remove.initiate'],
      requiredApproval: requirement,
    };
  }

  if (targetUid && assignment!.uid === targetUid) {
    return {
      allowed: false,
      reason: 'An Admin cannot unilaterally remove themselves without formal dual-admin handover.',
      requiredApproval: requirement,
    };
  }

  return {
    allowed: true,
    reason: 'Authorized Admin may initiate a member removal request subject to 2-of-2 Dual-Admin approval.',
    requiredApproval: requirement,
  };
}

export function canViewMemberPassbook(
  assignment: UserRoleAssignment | null | undefined,
  groupId: string | null | undefined,
  targetAccountId: string
): PermissionCheckResult {
  const groupCheck = canAccessGroup(assignment, groupId);
  if (!groupCheck.allowed) return groupCheck;

  if (hasPermission(assignment, 'ledger.group_all.view', groupId)) {
    return {
      allowed: true,
      reason: 'Group Admin authorized to inspect committee passbooks.',
    };
  }

  const membership = getActiveGroupMembership(assignment, groupId);
  if (membership?.memberAccountId && membership.memberAccountId === targetAccountId) {
    return {
      allowed: true,
      reason: 'Member authorized to view their own personal passbook.',
    };
  }

  if (hasPermission(assignment, 'ledger.group_limited.view', groupId)) {
    return {
      allowed: false,
      reason: 'Managers have limited payment-verification ledger visibility and cannot browse unrelated private passbooks.',
    };
  }

  return {
    allowed: false,
    reason: 'Privacy boundary: a Member cannot view another member’s private passbook.',
    missingPermissions: ['ledger.group_all.view'],
  };
}

export function canAccessScreen(
  assignment: UserRoleAssignment | null | undefined,
  view: NavView,
  groupId?: string | null
): PermissionCheckResult {
  const policy = SCREEN_ACCESS_POLICY[view];
  if (!policy) {
    return { allowed: false, reason: 'Unknown view requested (fail-closed denial).' };
  }

  if (!assignment) {
    return {
      allowed: false,
      reason: 'Authentication and a valid role assignment are required.',
    };
  }

  if (policy.requiresGroupMembership) {
    const groupCheck = canAccessGroup(assignment, groupId);
    if (!groupCheck.allowed) {
      return {
        allowed: false,
        reason: `${policy.denialMessage} (${groupCheck.reason})`,
      };
    }
  }

  if (!hasAnyPermission(assignment, policy.anyOf, groupId)) {
    return {
      allowed: false,
      reason: policy.denialMessage,
      missingPermissions: [...policy.anyOf],
    };
  }

  return {
    allowed: true,
    reason: `Authorized to open ${policy.label}.`,
  };
}

export function getDefaultAuthorizedView(
  assignment: UserRoleAssignment | null | undefined,
  groupId?: string | null
): NavView {
  if (!assignment) return 'dashboard';
  if (assignment.appRole === 'master_creator' && !getActiveGroupMembership(assignment, groupId)) {
    return 'master-panel';
  }
  const membership = getActiveGroupMembership(assignment, groupId);
  if (membership?.role === 'member') {
    return 'member-space';
  }
  if (membership) {
    return 'dashboard';
  }
  return 'dashboard';
}

/**
 * Pure, fail-closed Dual-Admin Approval state machine.
 * Enforces all Section 5 invariants:
 * - Only active main_admin / co_admin of the exact request's group may approve/reject
 * - Initiator cannot approve their own request
 * - Duplicate approval from the same UID never counts twice
 * - Single admin approval moves status to first_approval_received (never approved)
 * - Two distinct Admin UIDs are strictly required to reach approved
 * - Rejection requires an explicit non-empty reason
 */
export function evaluateDualAdminApprovalAction(
  record: DualApprovalRecord,
  actor: UserRoleAssignment | null | undefined,
  decision: 'approve' | 'reject',
  rejectionReason?: string,
  timestampIso: string = new Date().toISOString()
): { ok: boolean; reason: string; updatedRecord?: DualApprovalRecord } {
  if (!actor) {
    return { ok: false, reason: 'No authenticated actor provided.' };
  }

  const membership = getActiveGroupMembership(actor, record.groupId);
  if (!membership || !isAdminGroupRole(membership.role)) {
    return {
      ok: false,
      reason: 'Only an active Main Admin or Co-Admin of this committee group can act on dual-admin requests.',
    };
  }

  if (
    record.requestStatus === 'approved' ||
    record.requestStatus === 'rejected' ||
    record.requestStatus === 'cancelled'
  ) {
    return {
      ok: false,
      reason: `Request ${record.requestId} is already closed (${record.requestStatus}).`,
    };
  }

  if (decision === 'reject') {
    const cleanReason = (rejectionReason ?? '').trim();
    if (cleanReason.length < 3) {
      return {
        ok: false,
        reason: 'A rejection reason (at least 3 characters) is mandatory.',
      };
    }

    const isFirstSlot = !record.firstApprovalUid;
    return {
      ok: true,
      reason: `Request rejected by ${actor.displayName}.`,
      updatedRecord: {
        ...record,
        firstApprovalUid: isFirstSlot ? actor.uid : record.firstApprovalUid,
        firstApprovalStatus: isFirstSlot ? 'rejected' : record.firstApprovalStatus,
        firstApprovalAt: isFirstSlot ? timestampIso : record.firstApprovalAt,
        secondApprovalUid: !isFirstSlot ? actor.uid : record.secondApprovalUid,
        secondApprovalStatus: !isFirstSlot ? 'rejected' : record.secondApprovalStatus,
        secondApprovalAt: !isFirstSlot ? timestampIso : record.secondApprovalAt,
        requestStatus: 'rejected',
        rejectionReason: cleanReason,
        updatedAt: timestampIso,
      },
    };
  }

  // Approve decision checks
  if (record.initiatedByUid === actor.uid) {
    return {
      ok: false,
      reason: 'Self-approval denied: the Admin who initiated this request cannot approve their own request.',
    };
  }

  if (record.firstApprovalUid === actor.uid || record.secondApprovalUid === actor.uid) {
    return {
      ok: false,
      reason: 'Duplicate approval denied: this Admin UID has already approved this request.',
    };
  }

  if (record.requestStatus === 'pending' && !record.firstApprovalUid) {
    return {
      ok: true,
      reason: 'First Admin approval recorded (1 of 2). Awaiting second distinct Admin signature.',
      updatedRecord: {
        ...record,
        firstApprovalUid: actor.uid,
        firstApprovalStatus: 'approved',
        firstApprovalAt: timestampIso,
        requestStatus: 'first_approval_received',
        updatedAt: timestampIso,
      },
    };
  }

  if (record.requestStatus === 'first_approval_received' && record.firstApprovalUid && !record.secondApprovalUid) {
    if (record.firstApprovalUid === actor.uid) {
      return {
        ok: false,
        reason: 'Two distinct Admin UIDs are required; the same Admin cannot provide both approvals.',
      };
    }
    return {
      ok: true,
      reason: 'Second distinct Admin approval recorded (2 of 2). Request is now approved.',
      updatedRecord: {
        ...record,
        secondApprovalUid: actor.uid,
        secondApprovalStatus: 'approved',
        secondApprovalAt: timestampIso,
        requestStatus: 'approved',
        updatedAt: timestampIso,
      },
    };
  }

  return {
    ok: false,
    reason: 'Request state cannot accept another approval.',
  };
}
