import { ApprovalRequirement } from './roles';

export type Permission =
  // Platform-level governance (Master App Creator only)
  | 'platform.master_panel.access'
  | 'platform.settings.manage'
  | 'platform.subscriptions.manage'
  | 'platform.ads.manage'
  | 'platform.stats.view'
  | 'platform.announcements.manage'
  | 'platform.support.manage'
  | 'platform.group_overview.view'
  | 'platform.audit.view'
  // Group dashboard & configuration
  | 'group.dashboard.view'
  | 'group.dashboard.limited_view'
  | 'group.create'
  | 'group.settings.manage'
  | 'group.financial_formula.manage'
  | 'group.calculation_engines.manage'
  | 'group.calculation_engines.readonly_view'
  // Members & joining workflow
  | 'member.list.view'
  | 'member.list.limited_view'
  | 'member.joining.request'
  | 'member.joining.review'
  | 'member.joining.approve'
  | 'member.remove.initiate'
  | 'member.remove.approve'
  // Group role changes (dual-admin required)
  | 'role.admin.change.initiate'
  | 'role.admin.change.approve'
  | 'role.manager.change.initiate'
  | 'role.manager.change.approve'
  // Installments & verification
  | 'installment.submit'
  | 'installment.verify'
  | 'installment.reject'
  | 'installment.status.own_view'
  // Passbook & ledgers
  | 'passbook.own.view'
  | 'ledger.group_all.view'
  | 'ledger.group_limited.view'
  // Withdrawals & payouts (dual-admin approval required)
  | 'withdrawal.initiate'
  | 'withdrawal.initiate_eligible_member'
  | 'withdrawal.approve'
  | 'withdrawal.reject'
  // Audit history
  | 'audit.group_history.view'
  | 'audit.group_history.limited_view'
  | 'audit.own_activity.view';

export interface PermissionCheckResult {
  allowed: boolean;
  reason: string;
  missingPermissions?: Permission[];
  requiredApproval?: ApprovalRequirement;
}
