import { DualApprovalRecord, GroupMembership, UserRoleAssignment } from '../types/roles';

/**
 * Production build guard:
 * The Demo Role Switcher is enabled ONLY in Vite dev mode or when explicitly opted-in via
 * VITE_ENABLE_DEMO_RBAC=true. In standard production builds (vite build), it is disabled.
 */
export const IS_DEMO_ROLE_SWITCHER_ENABLED: boolean = Boolean(
  import.meta.env?.DEV || import.meta.env?.VITE_ENABLE_DEMO_RBAC === 'true'
);

export type DemoFixtureKey =
  | 'master_creator'
  | 'main_admin'
  | 'co_admin'
  | 'manager_1'
  | 'manager_2'
  | 'member'
  | 'no_membership';

export interface DemoRoleFixtureEntry {
  key: DemoFixtureKey;
  label: string;
  shortLabel: string;
  description: string;
  assignment: UserRoleAssignment;
}

/**
 * Group membership roster used across demo fixtures.
 * Respects strict group quotas: max 2 Admins (1 Main Admin + 1 Co-Admin)
 * and max 2 Managers (Manager 1 + Manager 2) per group.
 */
export const DEMO_GROUP_MEMBERSHIPS: readonly GroupMembership[] = [
  // grp-1: Shree Ganesh Laxmi Committee (#CMT-2024-89)
  {
    membershipId: 'mem-grp1-sunil',
    groupId: 'grp-1',
    uid: 'demo-uid-sunil',
    displayName: 'Sunil Kumar Sharma',
    memberAccountId: 'M-101',
    role: 'main_admin',
    status: 'active',
    assignedAt: '2024-04-01T09:00:00.000Z',
    eligibleForWithdrawal: true,
  },
  {
    membershipId: 'mem-grp1-vikram',
    groupId: 'grp-1',
    uid: 'demo-uid-vikram',
    displayName: 'Vikram Verma',
    memberAccountId: 'M-102',
    role: 'co_admin',
    status: 'active',
    assignedAt: '2024-04-01T09:05:00.000Z',
    eligibleForWithdrawal: true,
  },
  {
    membershipId: 'mem-grp1-amit',
    groupId: 'grp-1',
    uid: 'demo-uid-amit',
    displayName: 'Amit Singh (Manager #M01)',
    memberAccountId: 'M-103',
    role: 'manager_1',
    status: 'active',
    assignedAt: '2024-04-02T10:00:00.000Z',
  },
  {
    membershipId: 'mem-grp1-neha',
    groupId: 'grp-1',
    uid: 'demo-uid-neha',
    displayName: 'Neha Joshi (Manager #M02)',
    memberAccountId: 'M-107',
    role: 'manager_2',
    status: 'active',
    assignedAt: '2024-04-02T10:15:00.000Z',
  },
  {
    membershipId: 'mem-grp1-rajesh',
    groupId: 'grp-1',
    uid: 'demo-uid-rajesh',
    displayName: 'Rajesh Kumar',
    memberAccountId: 'M-104',
    role: 'member',
    status: 'active',
    assignedAt: '2024-04-03T11:00:00.000Z',
    eligibleForWithdrawal: true,
  },
  {
    membershipId: 'mem-grp1-sunita',
    groupId: 'grp-1',
    uid: 'demo-uid-sunita',
    displayName: 'Sunita Verma',
    memberAccountId: 'M-105',
    role: 'member',
    status: 'active',
    assignedAt: '2024-04-03T11:30:00.000Z',
    eligibleForWithdrawal: true,
  },

  // grp-2: Balaji Vyapar Committee (#BVC-102)
  // Demonstrates per-group role separation: Vikram is Main Admin here, Sunil is Co-Admin here.
  {
    membershipId: 'mem-grp2-vikram',
    groupId: 'grp-2',
    uid: 'demo-uid-vikram',
    displayName: 'Vikram Verma',
    memberAccountId: 'M-102',
    role: 'main_admin',
    status: 'active',
    assignedAt: '2024-07-01T09:00:00.000Z',
    eligibleForWithdrawal: true,
  },
  {
    membershipId: 'mem-grp2-sunil',
    groupId: 'grp-2',
    uid: 'demo-uid-sunil',
    displayName: 'Sunil Kumar Sharma',
    memberAccountId: 'M-101',
    role: 'co_admin',
    status: 'active',
    assignedAt: '2024-07-01T09:10:00.000Z',
    eligibleForWithdrawal: true,
  },
  {
    membershipId: 'mem-grp2-amit',
    groupId: 'grp-2',
    uid: 'demo-uid-amit',
    displayName: 'Amit Singh (Manager #M01)',
    memberAccountId: 'M-103',
    role: 'manager_1',
    status: 'active',
    assignedAt: '2024-07-02T10:00:00.000Z',
  },
  {
    membershipId: 'mem-grp2-rajesh',
    groupId: 'grp-2',
    uid: 'demo-uid-rajesh',
    displayName: 'Rajesh Kumar',
    memberAccountId: 'M-104',
    role: 'member',
    status: 'active',
    assignedAt: '2024-07-03T11:00:00.000Z',
    eligibleForWithdrawal: true,
  },

  // grp-3: Nav Durga Mitra Pool (#NV-TECH-02)
  // Notice: Sunil is Main Admin, Neha is Manager 1 here, Vikram & Rajesh are NOT members of grp-3.
  {
    membershipId: 'mem-grp3-sunil',
    groupId: 'grp-3',
    uid: 'demo-uid-sunil',
    displayName: 'Sunil Kumar Sharma',
    memberAccountId: 'M-101',
    role: 'main_admin',
    status: 'active',
    assignedAt: '2024-02-01T09:00:00.000Z',
    eligibleForWithdrawal: true,
  },
  {
    membershipId: 'mem-grp3-neha',
    groupId: 'grp-3',
    uid: 'demo-uid-neha',
    displayName: 'Neha Joshi (Manager #M02)',
    memberAccountId: 'M-107',
    role: 'manager_1',
    status: 'active',
    assignedAt: '2024-02-02T10:00:00.000Z',
  },
];

function membershipsForUid(uid: string): GroupMembership[] {
  return DEMO_GROUP_MEMBERSHIPS.filter((m) => m.uid === uid);
}

/**
 * Clearly isolated DEMO ROLE FIXTURES — NOT PRODUCTION.
 * Never modifies Firebase custom claims, Firestore profiles, or real user permissions.
 */
export const DEMO_ROLE_FIXTURES: Record<DemoFixtureKey, DemoRoleFixtureEntry> = {
  master_creator: {
    key: 'master_creator',
    label: 'Master App Creator',
    shortLabel: 'Master Creator',
    description: 'Platform-level super admin only (no automatic group admin or withdrawal approval rights).',
    assignment: {
      uid: 'demo-uid-master',
      displayName: 'Platform Governance Root (Demo)',
      email: 'master-demo@commtee.local',
      appRole: 'master_creator',
      memberships: [],
      isDemoFixture: true,
    },
  },
  main_admin: {
    key: 'main_admin',
    label: 'Main Admin',
    shortLabel: 'Main Admin',
    description: 'Main Admin in Shree Ganesh & Nav Durga; Co-Admin in Balaji Vyapar.',
    assignment: {
      uid: 'demo-uid-sunil',
      displayName: 'Sunil Kumar Sharma',
      email: 'sunil-demo@commtee.local',
      appRole: 'user',
      memberships: membershipsForUid('demo-uid-sunil'),
      isDemoFixture: true,
    },
  },
  co_admin: {
    key: 'co_admin',
    label: 'Co-Admin',
    shortLabel: 'Co-Admin',
    description: 'Co-Admin in Shree Ganesh; Main Admin in Balaji Vyapar (not enrolled in Nav Durga).',
    assignment: {
      uid: 'demo-uid-vikram',
      displayName: 'Vikram Verma',
      email: 'vikram-demo@commtee.local',
      appRole: 'user',
      memberships: membershipsForUid('demo-uid-vikram'),
      isDemoFixture: true,
    },
  },
  manager_1: {
    key: 'manager_1',
    label: 'Group Manager 1',
    shortLabel: 'Manager 1',
    description: 'Verifies installments in Shree Ganesh & Balaji; cannot approve withdrawals, joining, or roles.',
    assignment: {
      uid: 'demo-uid-amit',
      displayName: 'Amit Singh (Manager #M01)',
      email: 'amit-demo@commtee.local',
      appRole: 'user',
      memberships: membershipsForUid('demo-uid-amit'),
      isDemoFixture: true,
    },
  },
  manager_2: {
    key: 'manager_2',
    label: 'Group Manager 2',
    shortLabel: 'Manager 2',
    description: 'Independent Manager 2 in Shree Ganesh; Manager 1 in Nav Durga.',
    assignment: {
      uid: 'demo-uid-neha',
      displayName: 'Neha Joshi (Manager #M02)',
      email: 'neha-demo@commtee.local',
      appRole: 'user',
      memberships: membershipsForUid('demo-uid-neha'),
      isDemoFixture: true,
    },
  },
  member: {
    key: 'member',
    label: 'Group Member',
    shortLabel: 'Member',
    description: 'Member Rajesh Kumar (M-104) in Shree Ganesh & Balaji; own passbook & payment submission only.',
    assignment: {
      uid: 'demo-uid-rajesh',
      displayName: 'Rajesh Kumar',
      email: 'rajesh-demo@commtee.local',
      appRole: 'user',
      memberships: membershipsForUid('demo-uid-rajesh'),
      isDemoFixture: true,
    },
  },
  no_membership: {
    key: 'no_membership',
    label: 'Unassigned User (No Group)',
    shortLabel: 'No Group Role',
    description: 'Authenticated user with no active committee membership (fail-closed negative test).',
    assignment: {
      uid: 'demo-uid-unassigned',
      displayName: 'Unassigned Test Account',
      email: 'guest-demo@commtee.local',
      appRole: 'user',
      memberships: [],
      isDemoFixture: true,
    },
  },
};

export const DEMO_ROLE_FIXTURE_ORDER: readonly DemoFixtureKey[] = [
  'master_creator',
  'main_admin',
  'co_admin',
  'manager_1',
  'manager_2',
  'member',
  'no_membership',
];

export const INITIAL_DUAL_APPROVAL_RECORDS: DualApprovalRecord[] = [
  {
    requestId: 'dar-wd-1',
    groupId: 'grp-1',
    actionType: 'advance_withdrawal_approval',
    initiatedByUid: 'demo-uid-rajesh',
    initiatedByRole: 'member',
    firstApprovalUid: 'demo-uid-sunil',
    firstApprovalStatus: 'approved',
    firstApprovalAt: '2024-10-23T11:42:00.000Z',
    secondApprovalUid: null,
    secondApprovalStatus: 'pending',
    secondApprovalAt: null,
    requestStatus: 'first_approval_received',
    rejectionReason: null,
    createdAt: '2024-10-23T11:10:00.000Z',
    updatedAt: '2024-10-23T11:42:00.000Z',
    title: 'Advance Claim · Rajesh Kumar',
    summary: 'Cycle 7/10M advance liquidity claim (linked to wd-1)',
    targetUid: 'demo-uid-rajesh',
    targetDisplayName: 'Rajesh Kumar (#RK-99214)',
    amount: 69200,
    linkedEntityId: 'wd-1',
  },
  {
    requestId: 'dar-wd-2',
    groupId: 'grp-1',
    actionType: 'withdrawal_approval',
    initiatedByUid: 'demo-uid-sunita',
    initiatedByRole: 'member',
    firstApprovalUid: 'demo-uid-sunil',
    firstApprovalStatus: 'approved',
    firstApprovalAt: '2024-10-24T04:15:00.000Z',
    secondApprovalUid: null,
    secondApprovalStatus: 'pending',
    secondApprovalAt: null,
    requestStatus: 'first_approval_received',
    rejectionReason: null,
    createdAt: '2024-10-24T03:50:00.000Z',
    updatedAt: '2024-10-24T04:15:00.000Z',
    title: 'Prized Bid Payout · Vikramaditya Singhania',
    summary: 'Cycle 7/20M prized bid disbursement (linked to wd-2)',
    targetUid: 'demo-uid-vikramaditya',
    targetDisplayName: 'Vikramaditya Singhania (#VS-44019)',
    amount: 755000,
    linkedEntityId: 'wd-2',
  },
  {
    requestId: 'dar-join-1',
    groupId: 'grp-1',
    actionType: 'member_joining_approval',
    initiatedByUid: 'demo-uid-applicant-1',
    initiatedByRole: 'member',
    firstApprovalUid: null,
    firstApprovalStatus: 'pending',
    firstApprovalAt: null,
    secondApprovalUid: null,
    secondApprovalStatus: 'pending',
    secondApprovalAt: null,
    requestStatus: 'pending',
    rejectionReason: null,
    createdAt: '2024-10-24T06:10:00.000Z',
    updatedAt: '2024-10-24T06:10:00.000Z',
    title: 'New Member Joining · Deepika Agarwal',
    summary: 'Submitted invite code GANESH-8924 with verified Aadhaar & PAN KYC.',
    targetUid: 'demo-uid-applicant-1',
    targetDisplayName: 'Deepika Agarwal',
    requestedRole: 'member',
  },
  {
    requestId: 'dar-role-mgr-1',
    groupId: 'grp-1',
    actionType: 'manager_role_change',
    initiatedByUid: 'demo-uid-sunil',
    initiatedByRole: 'main_admin',
    firstApprovalUid: null,
    firstApprovalStatus: 'pending',
    firstApprovalAt: null,
    secondApprovalUid: null,
    secondApprovalStatus: 'pending',
    secondApprovalAt: null,
    requestStatus: 'pending',
    rejectionReason: null,
    createdAt: '2024-10-24T07:05:00.000Z',
    updatedAt: '2024-10-24T07:05:00.000Z',
    title: 'Manager Role Reassignment · Neha Joshi',
    summary: 'Confirm Manager 2 verification scope renewal (Main Admin initiated; requires Co-Admin & independent confirmation).',
    targetUid: 'demo-uid-neha',
    targetDisplayName: 'Neha Joshi (Manager #M02)',
    requestedRole: 'manager_2',
  },
  {
    requestId: 'dar-remove-1',
    groupId: 'grp-1',
    actionType: 'member_removal',
    initiatedByUid: 'demo-uid-vikram',
    initiatedByRole: 'co_admin',
    firstApprovalUid: null,
    firstApprovalStatus: 'pending',
    firstApprovalAt: null,
    secondApprovalUid: null,
    secondApprovalStatus: 'pending',
    secondApprovalAt: null,
    requestStatus: 'pending',
    rejectionReason: null,
    createdAt: '2024-10-24T08:00:00.000Z',
    updatedAt: '2024-10-24T08:00:00.000Z',
    title: 'Member Removal Request · Maheshwari Traders',
    summary: 'Proposed removal due to 3 consecutive unpaid cycles (requires 2 distinct Admin approvals).',
    targetUid: 'demo-uid-maheshwari',
    targetDisplayName: 'Maheshwari Traders',
  },
];
