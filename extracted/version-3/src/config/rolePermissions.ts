import { NavView } from '../types';
import { AppRole, EffectiveRole, GroupRole } from '../types/roles';
import { Permission } from '../types/permissions';

/**
 * Platform-level role permissions.
 * Master App Creator receives ONLY platform-scope capabilities — never automatic
 * Admin privileges over private group transactions, withdrawals, or dual-admin approvals.
 */
export const PLATFORM_ROLE_PERMISSIONS: Record<AppRole, readonly Permission[]> = {
  master_creator: [
    'platform.master_panel.access',
    'platform.settings.manage',
    'platform.subscriptions.manage',
    'platform.ads.manage',
    'platform.stats.view',
    'platform.announcements.manage',
    'platform.support.manage',
    'platform.group_overview.view',
    'platform.audit.view',
  ],
  user: [],
};

const MANAGER_PERMISSIONS: readonly Permission[] = [
  'group.dashboard.view',
  'member.list.view',
  'installment.verify',
  'installment.reject',
  'installment.status.own_view',
  'passbook.own.view',
  'ledger.group_limited.view',
  'group.calculation_engines.readonly_view',
  'audit.group_history.limited_view',
  'audit.own_activity.view',
];

const ADMIN_PERMISSIONS: readonly Permission[] = [
  'group.dashboard.view',
  'group.create',
  'group.settings.manage',
  'group.financial_formula.manage',
  'group.calculation_engines.manage',
  'group.calculation_engines.readonly_view',
  'member.list.view',
  'member.joining.review',
  'member.joining.approve',
  'member.remove.initiate',
  'member.remove.approve',
  'role.admin.change.initiate',
  'role.admin.change.approve',
  'role.manager.change.initiate',
  'role.manager.change.approve',
  'installment.submit',
  'installment.verify',
  'installment.reject',
  'installment.status.own_view',
  'passbook.own.view',
  'ledger.group_all.view',
  'ledger.group_limited.view',
  'withdrawal.initiate',
  'withdrawal.approve',
  'withdrawal.reject',
  'audit.group_history.view',
  'audit.group_history.limited_view',
  'audit.own_activity.view',
];

/**
 * Group-scoped role permissions.
 * A user may hold different GroupRoles in different committees.
 */
export const GROUP_ROLE_PERMISSIONS: Record<GroupRole, readonly Permission[]> = {
  main_admin: ADMIN_PERMISSIONS,
  co_admin: ADMIN_PERMISSIONS,
  manager_1: MANAGER_PERMISSIONS,
  manager_2: MANAGER_PERMISSIONS,
  member: [
    'group.dashboard.limited_view',
    'member.list.limited_view',
    'member.joining.request',
    'installment.submit',
    'installment.status.own_view',
    'passbook.own.view',
    'withdrawal.initiate_eligible_member',
    'audit.own_activity.view',
  ],
};

export interface ScreenAccessPolicy {
  view: NavView;
  label: string;
  anyOf: readonly Permission[];
  requiresGroupMembership: boolean;
  denialMessage: string;
}

/**
 * Centralized access policy for all 8 COMMTEE screens.
 * Fail-closed: if a user lacks every listed permission or required group membership,
 * direct or menu navigation renders AccessDenied.
 */
export const SCREEN_ACCESS_POLICY: Record<NavView, ScreenAccessPolicy> = {
  'master-panel': {
    view: 'master-panel',
    label: 'Master Creator Panel',
    anyOf: ['platform.master_panel.access'],
    requiresGroupMembership: false,
    denialMessage:
      'Only the platform-level Master App Creator can access the Master Creator Panel.',
  },
  dashboard: {
    view: 'dashboard',
    label: 'Executive Dashboard',
    anyOf: ['group.dashboard.view', 'group.dashboard.limited_view', 'platform.group_overview.view'],
    requiresGroupMembership: false,
    denialMessage:
      'Active group membership or platform oversight authorization is required to view the dashboard.',
  },
  'create-group': {
    view: 'create-group',
    label: 'Group Scheme Creation',
    anyOf: ['group.create'],
    requiresGroupMembership: true,
    denialMessage:
      'Only authorized Committee Admins (Main Admin or Co-Admin) can create or configure committee schemes.',
  },
  'quick-pay': {
    view: 'quick-pay',
    label: 'Quick Pay Installments',
    anyOf: ['installment.submit', 'installment.verify'],
    requiresGroupMembership: true,
    denialMessage:
      'Active committee membership is required to submit or verify installment payments.',
  },
  passbook: {
    view: 'passbook',
    label: 'Digital Passbook & Ledger',
    anyOf: ['passbook.own.view', 'ledger.group_all.view', 'ledger.group_limited.view'],
    requiresGroupMembership: true,
    denialMessage:
      'Active committee membership is required to access digital passbooks or group ledgers.',
  },
  'dual-approval': {
    view: 'dual-approval',
    label: 'Dual-Approval Desk',
    anyOf: ['withdrawal.approve', 'member.joining.approve', 'installment.verify'],
    requiresGroupMembership: true,
    denialMessage:
      'Only authorized Committee Admins or Managers can access the Approval & Verification Desk.',
  },
  'member-space': {
    view: 'member-space',
    label: 'Member Personal Passbook',
    anyOf: ['passbook.own.view'],
    requiresGroupMembership: true,
    denialMessage:
      'An active committee membership is required to open Member Personal Passbook.',
  },
  'calculation-engines': {
    view: 'calculation-engines',
    label: 'Calculation Engines & Accounting Desk',
    anyOf: ['group.calculation_engines.manage', 'group.calculation_engines.readonly_view'],
    requiresGroupMembership: true,
    denialMessage:
      'Only authorized Committee Admins (full access) or Managers (read-only) can open the Accounting Desk.',
  },
};

export interface RoleDisplayMeta {
  label: string;
  shortLabel: string;
  scope: 'Platform' | 'Group Admin' | 'Group Operations' | 'Group Member' | 'No Access';
  accentClass: string;
}

export const ROLE_DISPLAY_META: Record<EffectiveRole, RoleDisplayMeta> = {
  master_creator: {
    label: 'Master App Creator',
    shortLabel: 'Master Creator',
    scope: 'Platform',
    accentClass: 'bg-[#0B192C] text-amber-300 border-[#0B192C]',
  },
  main_admin: {
    label: 'Main Admin',
    shortLabel: 'Main Admin',
    scope: 'Group Admin',
    accentClass: 'bg-[#0B192C] text-emerald-300 border-[#0B192C]',
  },
  co_admin: {
    label: 'Co-Admin',
    shortLabel: 'Co-Admin',
    scope: 'Group Admin',
    accentClass: 'bg-[#1E3E62] text-emerald-200 border-[#1E3E62]',
  },
  manager_1: {
    label: 'Group Manager 1',
    shortLabel: 'Manager 1',
    scope: 'Group Operations',
    accentClass: 'bg-amber-50 text-[#D97706] border-amber-300',
  },
  manager_2: {
    label: 'Group Manager 2',
    shortLabel: 'Manager 2',
    scope: 'Group Operations',
    accentClass: 'bg-amber-50 text-[#D97706] border-amber-300',
  },
  member: {
    label: 'Group Member',
    shortLabel: 'Member',
    scope: 'Group Member',
    accentClass: 'bg-slate-100 text-[#0B192C] border-[#CBD5E1]',
  },
  unassigned: {
    label: 'No Group Membership',
    shortLabel: 'Unassigned',
    scope: 'No Access',
    accentClass: 'bg-rose-50 text-[#E11D48] border-rose-200',
  },
};
