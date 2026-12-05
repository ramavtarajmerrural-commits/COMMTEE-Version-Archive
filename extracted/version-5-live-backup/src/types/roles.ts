export type AppRole = 'master_creator' | 'user';

export type GroupRole =
  | 'main_admin'
  | 'co_admin'
  | 'manager_1'
  | 'manager_2'
  | 'member';

export type EffectiveRole = 'master_creator' | GroupRole | 'unassigned';

export type MembershipStatus =
  | 'active'
  | 'pending_approval'
  | 'suspended'
  | 'removed';

export const GROUP_ROLE_LIMITS = {
  MAX_ADMINS_PER_GROUP: 2,
  MAX_MAIN_ADMINS_PER_GROUP: 1,
  MAX_CO_ADMINS_PER_GROUP: 1,
  MAX_MANAGERS_PER_GROUP: 2,
  MAX_MANAGER_1_PER_GROUP: 1,
  MAX_MANAGER_2_PER_GROUP: 1,
} as const;

export interface GroupMembership {
  membershipId: string;
  groupId: string;
  uid: string;
  displayName: string;
  memberAccountId?: string;
  role: GroupRole;
  status: MembershipStatus;
  assignedAt: string;
  assignedByApprovalId?: string;
  eligibleForWithdrawal?: boolean;
}

export interface UserRoleAssignment {
  uid: string;
  displayName: string;
  email: string;
  appRole: AppRole;
  memberships: GroupMembership[];
  /**
   * Explicitly marks whether this assignment comes from local dev/demo fixtures.
   * Production role authority must come exclusively from trusted backend/Firestore records.
   */
  isDemoFixture: boolean;
}

export type DualApprovalActionType =
  | 'withdrawal_approval'
  | 'advance_withdrawal_approval'
  | 'member_joining_approval'
  | 'admin_role_change'
  | 'manager_role_change'
  | 'member_removal'
  | 'sensitive_group_config_change';

export type ApprovalVoteStatus = 'pending' | 'approved' | 'rejected';

export type DualApprovalRequestStatus =
  | 'pending'
  | 'first_approval_received'
  | 'approved'
  | 'rejected'
  | 'cancelled';

export interface DualApprovalRecord {
  requestId: string;
  groupId: string;
  actionType: DualApprovalActionType;
  initiatedByUid: string;
  initiatedByRole: GroupRole;
  firstApprovalUid: string | null;
  firstApprovalStatus: ApprovalVoteStatus;
  firstApprovalAt: string | null;
  secondApprovalUid: string | null;
  secondApprovalStatus: ApprovalVoteStatus;
  secondApprovalAt: string | null;
  requestStatus: DualApprovalRequestStatus;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  /** Optional display metadata for UI desks and audit logs */
  title?: string;
  summary?: string;
  targetUid?: string;
  targetDisplayName?: string;
  requestedRole?: GroupRole;
  amount?: number;
  linkedEntityId?: string;
}

export interface ApprovalRequirement {
  required: boolean;
  mode: 'none' | 'single_operator' | 'dual_admin';
  requiredApprovals: number;
  allowedApproverRoles: readonly GroupRole[];
  disallowSelfApproval: boolean;
  reason: string;
}
