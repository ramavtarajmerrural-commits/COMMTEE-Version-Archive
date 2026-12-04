import { useCallback } from 'react';
import { NavView } from '../types';
import {
  DualApprovalActionType,
  DualApprovalRecord,
  GroupMembership,
  GroupRole,
} from '../types/roles';
import { Permission, PermissionCheckResult } from '../types/permissions';
import { useRbac } from '../context/RbacContext';
import {
  canAccessGroup,
  canAccessScreen,
  canApproveInstallment,
  canApproveJoining,
  canApproveWithdrawal,
  canChangeRole,
  canManageMembers,
  canRemoveMember,
  canRequestWithdrawal,
  canViewMemberPassbook,
  checkPermission,
  getActiveGroupMembership,
  getDefaultAuthorizedView,
  getEffectiveRoleForGroup,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  requiresDualAdminApproval,
} from '../utils/permissionUtils';

/**
 * Reusable React hook binding centralized fail-closed RBAC helpers
 * to the active user role assignment and selected committee group.
 */
export function usePermissions(groupIdOverride?: string | null) {
  const rbac = useRbac();
  const targetGroupId = groupIdOverride !== undefined ? groupIdOverride : rbac.activeGroupId;

  const activeMembership = getActiveGroupMembership(rbac.assignment, targetGroupId);
  const effectiveRole = getEffectiveRoleForGroup(rbac.assignment, targetGroupId);

  const checkHasPermission = useCallback(
    (permission: Permission, gid?: string | null) =>
      hasPermission(rbac.assignment, permission, gid ?? targetGroupId),
    [rbac.assignment, targetGroupId]
  );

  const checkHasAnyPermission = useCallback(
    (permissions: readonly Permission[], gid?: string | null) =>
      hasAnyPermission(rbac.assignment, permissions, gid ?? targetGroupId),
    [rbac.assignment, targetGroupId]
  );

  const checkHasAllPermissions = useCallback(
    (permissions: readonly Permission[], gid?: string | null) =>
      hasAllPermissions(rbac.assignment, permissions, gid ?? targetGroupId),
    [rbac.assignment, targetGroupId]
  );

  const evaluatePermission = useCallback(
    (permission: Permission, gid?: string | null): PermissionCheckResult =>
      checkPermission(rbac.assignment, permission, gid ?? targetGroupId),
    [rbac.assignment, targetGroupId]
  );

  const checkGroupAccess = useCallback(
    (gid?: string | null) => canAccessGroup(rbac.assignment, gid ?? targetGroupId),
    [rbac.assignment, targetGroupId]
  );

  const checkManageMembers = useCallback(
    (gid?: string | null) => canManageMembers(rbac.assignment, gid ?? targetGroupId),
    [rbac.assignment, targetGroupId]
  );

  const checkApproveInstallment = useCallback(
    (submitterUid?: string | null, gid?: string | null) =>
      canApproveInstallment(rbac.assignment, gid ?? targetGroupId, submitterUid),
    [rbac.assignment, targetGroupId]
  );

  const checkApproveJoining = useCallback(
    (gid?: string | null) => canApproveJoining(rbac.assignment, gid ?? targetGroupId),
    [rbac.assignment, targetGroupId]
  );

  const checkRequestWithdrawal = useCallback(
    (gid?: string | null) => canRequestWithdrawal(rbac.assignment, gid ?? targetGroupId),
    [rbac.assignment, targetGroupId]
  );

  const checkApproveWithdrawal = useCallback(
    (record?: DualApprovalRecord | null, gid?: string | null) =>
      canApproveWithdrawal(rbac.assignment, gid ?? targetGroupId, record),
    [rbac.assignment, targetGroupId]
  );

  const checkChangeRole = useCallback(
    (
      targetUid: string,
      nextRole: GroupRole | 'master_creator',
      existingMemberships?: readonly GroupMembership[],
      gid?: string | null
    ) =>
      canChangeRole(rbac.assignment, gid ?? targetGroupId, targetUid, nextRole, existingMemberships),
    [rbac.assignment, targetGroupId]
  );

  const checkRemoveMember = useCallback(
    (targetUid?: string, gid?: string | null) =>
      canRemoveMember(rbac.assignment, gid ?? targetGroupId, targetUid),
    [rbac.assignment, targetGroupId]
  );

  const checkViewPassbook = useCallback(
    (targetAccountId: string, gid?: string | null) =>
      canViewMemberPassbook(rbac.assignment, gid ?? targetGroupId, targetAccountId),
    [rbac.assignment, targetGroupId]
  );

  const checkScreenAccess = useCallback(
    (view: NavView, gid?: string | null) =>
      canAccessScreen(rbac.assignment, view, gid ?? targetGroupId),
    [rbac.assignment, targetGroupId]
  );

  const checkDualApprovalRequirement = useCallback(
    (actionType: DualApprovalActionType | 'installment_verification') =>
      requiresDualAdminApproval(actionType),
    []
  );

  return {
    assignment: rbac.assignment,
    activeGroupId: targetGroupId,
    activeMembership,
    effectiveRole,
    accessibleGroupIds: rbac.accessibleGroupIds,
    defaultAuthorizedView: getDefaultAuthorizedView(rbac.assignment, targetGroupId),
    hasPermission: checkHasPermission,
    hasAnyPermission: checkHasAnyPermission,
    hasAllPermissions: checkHasAllPermissions,
    checkPermission: evaluatePermission,
    canAccessGroup: checkGroupAccess,
    canManageMembers: checkManageMembers,
    canApproveInstallment: checkApproveInstallment,
    canApproveJoining: checkApproveJoining,
    canRequestWithdrawal: checkRequestWithdrawal,
    canApproveWithdrawal: checkApproveWithdrawal,
    canChangeRole: checkChangeRole,
    canRemoveMember: checkRemoveMember,
    canViewMemberPassbook: checkViewPassbook,
    canAccessScreen: checkScreenAccess,
    requiresDualAdminApproval: checkDualApprovalRequirement,
  };
}
