import React from 'react';
import { NavView } from '../types';
import { Permission } from '../types/permissions';
import { usePermissions } from '../hooks/usePermissions';
import { AccessDenied } from './AccessDenied';

interface PermissionGuardProps {
  /** Single required permission (e.g. "withdrawal.approve"). */
  permission?: Permission;
  /** User must hold at least one of these permissions. */
  anyOf?: readonly Permission[];
  /** User must hold every listed permission. */
  allOf?: readonly Permission[];
  /** Optional screen-level policy check (enforces group membership & view policy). */
  view?: NavView;
  /** Optional group ID override instead of the currently active group. */
  groupId?: string | null;
  /**
   * "hide" (default): hides unauthorized controls cleanly.
   * "page": renders AccessDenied screen for restricted full-page views.
   */
  mode?: 'hide' | 'page';
  /** Custom fallback rendered when unauthorized. */
  fallback?: React.ReactNode;
  /** Label shown on AccessDenied when mode="page". */
  resourceLabel?: string;
  children: React.ReactNode;
}

export const PermissionGuard: React.FC<PermissionGuardProps> = ({
  permission,
  anyOf,
  allOf,
  view,
  groupId,
  mode = 'hide',
  fallback = null,
  resourceLabel,
  children,
}) => {
  const {
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    canAccessScreen,
    checkPermission,
  } = usePermissions(groupId);

  let allowed = true;
  let denialReason: string | undefined;

  // Fail-closed: if no constraint was provided at all, deny by default
  if (!view && !permission && (!anyOf || anyOf.length === 0) && (!allOf || allOf.length === 0)) {
    allowed = false;
    denialReason = 'No permission policy specified for this protected resource.';
  }

  if (allowed && view) {
    const viewCheck = canAccessScreen(view, groupId);
    if (!viewCheck.allowed) {
      allowed = false;
      denialReason = viewCheck.reason;
    }
  }

  if (allowed && permission) {
    const permCheck = checkPermission(permission, groupId);
    if (!permCheck.allowed) {
      allowed = false;
      denialReason = permCheck.reason;
    }
  }

  if (allowed && anyOf && anyOf.length > 0) {
    if (!hasAnyPermission(anyOf, groupId)) {
      allowed = false;
      denialReason = 'Your active role does not hold any of the permissions required for this area.';
    }
  }

  if (allowed && allOf && allOf.length > 0) {
    if (!hasAllPermissions(allOf, groupId)) {
      allowed = false;
      denialReason = 'Your active role is missing one or more required permissions for this action.';
    }
  }

  // Sanity guard for single permission prop
  if (allowed && permission && !hasPermission(permission, groupId)) {
    allowed = false;
  }

  if (allowed) {
    return <>{children}</>;
  }

  if (fallback !== null) {
    return <>{fallback}</>;
  }

  if (mode === 'page') {
    return <AccessDenied resourceLabel={resourceLabel} reason={denialReason} />;
  }

  return null;
};
