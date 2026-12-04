import fs from 'node:fs';
import path from 'node:path';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  it,
} from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';

const PROJECT_ID = 'commtee';
const GROUP_ID = 'grp_gold_01';
const ORG_ID = 'org_commtee_01';

const UIDS = {
  MASTER: 'uid_master_creator',
  ADMIN_1: 'uid_main_admin',
  ADMIN_2: 'uid_co_admin',
  MANAGER_1: 'uid_manager_1',
  MEMBER_A: 'uid_member_a',
  MEMBER_B: 'uid_member_b',
  NON_MEMBER: 'uid_outsider',
  REMOVED: 'uid_removed_member',
  NEW_USER: 'uid_new_google_user',
  UNVERIFIED: 'uid_unverified_user',
} as const;

let testEnv: RulesTestEnvironment;

function authedDb(uid: string, email: string, emailVerified = true) {
  return testEnv
    .authenticatedContext(uid, {
      email,
      email_verified: emailVerified,
    })
    .firestore();
}

function unauthedDb() {
  return testEnv.unauthenticatedContext().firestore();
}

async function seedFixtureData() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const now = Timestamp.fromDate(new Date('2026-01-15T10:00:00Z'));

    // Users
    await setDoc(doc(db, 'users', UIDS.MASTER), {
      uid: UIDS.MASTER,
      email: 'master@commtee.test',
      displayName: 'Master Creator',
      photoURL: '',
      phone: '',
      globalRole: 'master_creator',
      kycStatus: 'verified',
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'users', UIDS.MEMBER_A), {
      uid: UIDS.MEMBER_A,
      email: 'member.a@commtee.test',
      displayName: 'Member A',
      photoURL: '',
      phone: '+919999990001',
      globalRole: 'member',
      kycStatus: 'verified',
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'users', UIDS.MEMBER_B), {
      uid: UIDS.MEMBER_B,
      email: 'member.b@commtee.test',
      displayName: 'Member B',
      photoURL: '',
      phone: '+919999990002',
      globalRole: 'member',
      kycStatus: 'verified',
      createdAt: now,
      updatedAt: now,
    });

    // Organization
    await setDoc(doc(db, 'organizations', ORG_ID), {
      name: 'Commtee Jaipur Trust',
      ownerUid: UIDS.ADMIN_1,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });

    // Group
    await setDoc(doc(db, 'groups', GROUP_ID), {
      orgId: ORG_ID,
      code: 'CMT-2026-01',
      inviteCode: 'GOLD-2026-JOIN',
      name: 'Gold Savings Committee',
      nameHi: 'गोल्ड सेविंग्स कमिटी',
      receiverName: 'Commtee Pool Account',
      receiverUpi: 'commtee@upi',
      maxMembers: 20,
      durationMonths: 20,
      currentCycle: 4,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });

    // Memberships
    const memberships: Array<{ uid: string; role: string; status: string }> = [
      { uid: UIDS.ADMIN_1, role: 'main_admin', status: 'active' },
      { uid: UIDS.ADMIN_2, role: 'co_admin', status: 'active' },
      { uid: UIDS.MANAGER_1, role: 'manager_1', status: 'active' },
      { uid: UIDS.MEMBER_A, role: 'member', status: 'active' },
      { uid: UIDS.MEMBER_B, role: 'member', status: 'active' },
      { uid: UIDS.REMOVED, role: 'member', status: 'removed' },
    ];

    for (const m of memberships) {
      await setDoc(doc(db, 'groups', GROUP_ID, 'memberships', m.uid), {
        uid: m.uid,
        groupId: GROUP_ID,
        role: m.role,
        status: m.status,
        memberAccountId: `ACC-${m.uid}`,
        displayName: m.uid,
        joinedAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Installment Schedule
    await setDoc(doc(db, 'groups', GROUP_ID, 'installmentSchedules', '4'), {
      groupId: GROUP_ID,
      cycleNo: 4,
      dueDate: '2026-02-05',
      baseAmount: 5000,
      lateFee: 250,
      graceDays: 3,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    });

    // Installments
    await setDoc(doc(db, 'groups', GROUP_ID, 'installments', 'inst_a_04'), {
      groupId: GROUP_ID,
      memberUid: UIDS.MEMBER_A,
      cycleNo: 4,
      baseAmount: 5000,
      lateFee: 0,
      totalAmount: 5000,
      status: 'due',
      dueDate: '2026-02-05',
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'groups', GROUP_ID, 'installments', 'inst_b_04'), {
      groupId: GROUP_ID,
      memberUid: UIDS.MEMBER_B,
      cycleNo: 4,
      baseAmount: 5000,
      lateFee: 0,
      totalAmount: 5000,
      status: 'due',
      dueDate: '2026-02-05',
      createdAt: now,
      updatedAt: now,
    });

    // Payments
    await setDoc(doc(db, 'groups', GROUP_ID, 'payments', 'pay_a_03'), {
      groupId: GROUP_ID,
      memberUid: UIDS.MEMBER_A,
      installmentId: 'inst_a_03',
      amount: 5000,
      mode: 'UPI',
      utrReference: 'UTR20260101001',
      status: 'approved',
      submittedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'groups', GROUP_ID, 'payments', 'pay_b_03'), {
      groupId: GROUP_ID,
      memberUid: UIDS.MEMBER_B,
      installmentId: 'inst_b_03',
      amount: 5000,
      mode: 'UPI',
      utrReference: 'UTR20260101002',
      status: 'pending_verification',
      submittedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    // Withdrawals
    await setDoc(doc(db, 'groups', GROUP_ID, 'withdrawals', 'wd_a_01'), {
      groupId: GROUP_ID,
      memberUid: UIDS.MEMBER_A,
      claimType: 'advance',
      requestedAmount: 15000,
      reason: 'Medical emergency',
      status: 'pending_dual_approval',
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'groups', GROUP_ID, 'withdrawals', 'wd_b_01'), {
      groupId: GROUP_ID,
      memberUid: UIDS.MEMBER_B,
      claimType: 'prized_payout',
      requestedAmount: 80000,
      reason: 'Cycle 4 prized draw',
      status: 'pending_dual_approval',
      createdAt: now,
      updatedAt: now,
    });

    // Approval Request
    await setDoc(doc(db, 'groups', GROUP_ID, 'approvalRequests', 'req_wd_01'), {
      requestId: 'req_wd_01',
      groupId: GROUP_ID,
      actionType: 'withdrawal_approval',
      initiatedByUid: UIDS.ADMIN_1,
      requestStatus: 'pending',
      createdAt: now,
      updatedAt: now,
    });

    // Accounting Entry
    await setDoc(doc(db, 'groups', GROUP_ID, 'accountingEntries', 'acct_a_01'), {
      entryId: 'acct_a_01',
      groupId: GROUP_ID,
      accountUid: UIDS.MEMBER_A,
      entryType: 'installment_receipt',
      debit: 0,
      credit: 5000,
      narration: 'Cycle 3 installment verified',
      createdAt: now,
    });

    // Ledgers / Passbooks
    await setDoc(doc(db, 'groups', GROUP_ID, 'ledgers', UIDS.MEMBER_A), {
      uid: UIDS.MEMBER_A,
      groupId: GROUP_ID,
      memberAccountId: 'ACC-A',
      totalCredits: 15000,
      totalDebits: 0,
      clearBalance: 15000,
      updatedAt: now,
    });

    await setDoc(doc(db, 'groups', GROUP_ID, 'ledgers', UIDS.MEMBER_B), {
      uid: UIDS.MEMBER_B,
      groupId: GROUP_ID,
      memberAccountId: 'ACC-B',
      totalCredits: 20000,
      totalDebits: 5000,
      clearBalance: 15000,
      updatedAt: now,
    });

    // Notification
    await setDoc(doc(db, 'notifications', 'notif_a_01'), {
      recipientUid: UIDS.MEMBER_A,
      title: 'Cycle 4 Installment Due',
      body: 'Please submit your Rs 5,000 installment before 5 Feb.',
      read: false,
      createdAt: now,
    });

    // Audit Log
    await setDoc(doc(db, 'auditLogs', 'audit_01'), {
      actorUid: UIDS.ADMIN_1,
      action: 'DUAL_APPROVAL_INITIATED',
      targetPath: `groups/${GROUP_ID}/approvalRequests/req_wd_01`,
      createdAt: now,
    });
  });
}

describe('COMMTEE Phase D1 – Firestore Security Rules Verification Suite', () => {
  beforeAll(async () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host: process.env.FIRESTORE_EMULATOR_HOST?.split(':')[0] || '127.0.0.1',
        port: Number(process.env.FIRESTORE_EMULATOR_HOST?.split(':')[1] || 8080),
      },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedFixtureData();
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  // =========================================================================
  // SECTION A: AUTHENTICATION TESTS (Tests 1–4)
  // =========================================================================
  describe('Authentication & User Profile Rules (Tests 1–4)', () => {
    it('Test 1: Unauthenticated user cannot read or write any collection', async () => {
      const db = unauthedDb();
      await assertFails(getDoc(doc(db, 'users', UIDS.MEMBER_A)));
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID)));
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'ledgers', UIDS.MEMBER_A)));
      await assertFails(setDoc(doc(db, 'users', 'anon_01'), { uid: 'anon_01' }));
      await assertFails(getDoc(doc(db, 'test', 'connection')));
    });

    it('Test 2: Authenticated user can read own users/{uid} profile', async () => {
      const db = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertSucceeds(getDoc(doc(db, 'users', UIDS.MEMBER_A)));
    });

    it('Test 3: Authenticated user cannot read another user profile (PII isolation)', async () => {
      const db = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertFails(getDoc(doc(db, 'users', UIDS.MEMBER_B)));
      await assertFails(getDocs(collection(db, 'users')));
    });

    it('Test 4: Authenticated verified user can initialize own safe profile with globalRole=member & kycStatus=pending', async () => {
      const db = authedDb(UIDS.NEW_USER, 'new.user@commtee.test');
      await assertSucceeds(
        setDoc(doc(db, 'users', UIDS.NEW_USER), {
          uid: UIDS.NEW_USER,
          email: 'new.user@commtee.test',
          displayName: 'New Member',
          photoURL: '',
          phone: '',
          globalRole: 'member',
          kycStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    });
  });

  // =========================================================================
  // SECTION B: MEMBERSHIP & PRIVILEGE ESCALATION TESTS (Tests 5–9)
  // =========================================================================
  describe('Membership & Privilege Escalation Prevention (Tests 5–9)', () => {
    it('Test 5: User cannot self-assign globalRole=master_creator on create or update', async () => {
      const newDb = authedDb(UIDS.NEW_USER, 'new.user@commtee.test');
      await assertFails(
        setDoc(doc(newDb, 'users', UIDS.NEW_USER), {
          uid: UIDS.NEW_USER,
          email: 'new.user@commtee.test',
          displayName: 'Escalator',
          photoURL: '',
          phone: '',
          globalRole: 'master_creator',
          kycStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );

      const memberDb = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertFails(
        updateDoc(doc(memberDb, 'users', UIDS.MEMBER_A), {
          globalRole: 'master_creator',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('Test 6: Member cannot self-promote to main_admin, co_admin, or manager_1 in memberships', async () => {
      const db = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID, 'memberships', UIDS.MEMBER_A), {
          role: 'main_admin',
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(
        setDoc(doc(db, 'groups', GROUP_ID, 'memberships', UIDS.NON_MEMBER), {
          uid: UIDS.NON_MEMBER,
          groupId: GROUP_ID,
          role: 'manager_1',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('Test 7: Non-member cannot read group details or subcollections', async () => {
      const db = authedDb(UIDS.NON_MEMBER, 'outsider@commtee.test');
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID)));
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'installmentSchedules', '4')));
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'ledgers', UIDS.MEMBER_A)));
    });

    it('Test 8: Removed member loses immediate synchronous access to group subcollections (Master Gate)', async () => {
      const db = authedDb(UIDS.REMOVED, 'removed@commtee.test');
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID)));
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'installmentSchedules', '4')));
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'ledgers', UIDS.REMOVED)));
    });

    it('Test 9: User can create own pending invitation with valid inviteCode and deterministic ID, but cannot approve it', async () => {
      const db = authedDb(UIDS.NON_MEMBER, 'outsider@commtee.test');
      const deterministicInviteId = `${GROUP_ID}_${UIDS.NON_MEMBER}`;
      await assertSucceeds(
        setDoc(doc(db, 'invitations', deterministicInviteId), {
          groupId: GROUP_ID,
          inviteCode: 'GOLD-2026-JOIN',
          requestedByUid: UIDS.NON_MEMBER,
          status: 'pending',
          createdAt: serverTimestamp(),
        }),
      );
      await assertFails(
        updateDoc(doc(db, 'invitations', deterministicInviteId), {
          status: 'approved',
        }),
      );
    });
  });

  // =========================================================================
  // SECTION C: PASSBOOK & MEMBER PRIVACY TESTS (Tests 10–14)
  // =========================================================================
  describe('Passbook & Member Financial Privacy (Tests 10–14)', () => {
    it('Test 10: Active member can read own passbook/ledger, own installment, own payment, and own withdrawal', async () => {
      const db = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertSucceeds(getDoc(doc(db, 'groups', GROUP_ID, 'ledgers', UIDS.MEMBER_A)));
      await assertSucceeds(getDoc(doc(db, 'groups', GROUP_ID, 'installments', 'inst_a_04')));
      await assertSucceeds(getDoc(doc(db, 'groups', GROUP_ID, 'payments', 'pay_a_03')));
      await assertSucceeds(getDoc(doc(db, 'groups', GROUP_ID, 'withdrawals', 'wd_a_01')));
    });

    it('Test 11: Member CANNOT read another member passbook/ledger or list ledgers', async () => {
      const db = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'ledgers', UIDS.MEMBER_B)));
      await assertFails(getDocs(collection(db, 'groups', GROUP_ID, 'ledgers')));
    });

    it('Test 12: Member CANNOT read another member installment, payment, withdrawal, or accounting entry', async () => {
      const db = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'installments', 'inst_b_04')));
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'payments', 'pay_b_03')));
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'withdrawals', 'wd_b_01')));
    });

    it('Test 13: Member can submit own pending payment proof and own pending withdrawal request', async () => {
      const db = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertSucceeds(
        setDoc(doc(db, 'groups', GROUP_ID, 'payments', 'pay_a_04'), {
          groupId: GROUP_ID,
          memberUid: UIDS.MEMBER_A,
          installmentId: 'inst_a_04',
          amount: 5000,
          mode: 'UPI',
          utrReference: 'UTR20260205001',
          status: 'pending_verification',
          submittedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
      await assertSucceeds(
        setDoc(doc(db, 'groups', GROUP_ID, 'withdrawals', 'wd_a_02'), {
          groupId: GROUP_ID,
          memberUid: UIDS.MEMBER_A,
          claimType: 'advance',
          requestedAmount: 10000,
          reason: 'Home repair advance',
          status: 'pending_dual_approval',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('Test 14: Member CANNOT self-approve payment, modify ledger balance, or create approved withdrawal', async () => {
      const db = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertFails(
        setDoc(doc(db, 'groups', GROUP_ID, 'payments', 'pay_spoof'), {
          groupId: GROUP_ID,
          memberUid: UIDS.MEMBER_A,
          installmentId: 'inst_a_04',
          amount: 5000,
          mode: 'UPI',
          utrReference: 'UTR999999999',
          status: 'approved',
          submittedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID, 'ledgers', UIDS.MEMBER_A), {
          clearBalance: 999999,
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(
        setDoc(doc(db, 'groups', GROUP_ID, 'withdrawals', 'wd_spoof'), {
          groupId: GROUP_ID,
          memberUid: UIDS.MEMBER_A,
          claimType: 'advance',
          requestedAmount: 50000,
          reason: 'Direct bypass',
          status: 'approved',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    });
  });

  // =========================================================================
  // SECTION D: MANAGER PERMISSION BOUNDARIES (Tests 15–18)
  // =========================================================================
  describe('Manager Scope & Isolation Boundaries (Tests 15–18)', () => {
    it('Test 15: Manager can read group installments, payments, and memberships for verification', async () => {
      const db = authedDb(UIDS.MANAGER_1, 'manager1@commtee.test');
      await assertSucceeds(getDoc(doc(db, 'groups', GROUP_ID, 'installments', 'inst_b_04')));
      await assertSucceeds(getDoc(doc(db, 'groups', GROUP_ID, 'payments', 'pay_b_03')));
      await assertSucceeds(getDoc(doc(db, 'groups', GROUP_ID, 'memberships', UIDS.MEMBER_B)));
    });

    it('Test 16: Manager CANNOT read another member private passbook ledger or private withdrawal', async () => {
      const db = authedDb(UIDS.MANAGER_1, 'manager1@commtee.test');
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'ledgers', UIDS.MEMBER_B)));
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'withdrawals', 'wd_b_01')));
    });

    it('Test 17: Manager CANNOT read or approve dual approval requests', async () => {
      const db = authedDb(UIDS.MANAGER_1, 'manager1@commtee.test');
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'approvalRequests', 'req_wd_01')));
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID, 'approvalRequests', 'req_wd_01'), {
          requestStatus: 'approved',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('Test 18: Manager CANNOT modify group config, installment schedules, or member roles', async () => {
      const db = authedDb(UIDS.MANAGER_1, 'manager1@commtee.test');
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID), {
          name: 'Tampered Group Name',
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(
        setDoc(doc(db, 'groups', GROUP_ID, 'installmentSchedules', '5'), {
          groupId: GROUP_ID,
          cycleNo: 5,
          dueDate: '2026-03-05',
          baseAmount: 5000,
          lateFee: 250,
          graceDays: 3,
          status: 'scheduled',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    });
  });

  // =========================================================================
  // SECTION E: ADMIN & DUAL APPROVAL PROTECTION (Tests 19–21)
  // =========================================================================
  describe('Admin Controls & Dual Approval Safeguards (Tests 19–21)', () => {
    it('Test 19: Group Admin can read ledgers, withdrawals, approvalRequests, and create valid installment schedule', async () => {
      const db = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      await assertSucceeds(getDoc(doc(db, 'groups', GROUP_ID, 'ledgers', UIDS.MEMBER_A)));
      await assertSucceeds(getDoc(doc(db, 'groups', GROUP_ID, 'withdrawals', 'wd_b_01')));
      await assertSucceeds(getDoc(doc(db, 'groups', GROUP_ID, 'approvalRequests', 'req_wd_01')));
      await assertSucceeds(
        setDoc(doc(db, 'groups', GROUP_ID, 'installmentSchedules', '5'), {
          groupId: GROUP_ID,
          cycleNo: 5,
          dueDate: '2026-03-05',
          baseAmount: 5000,
          lateFee: 250,
          graceDays: 3,
          status: 'scheduled',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('Test 20: Single Admin CANNOT directly approve dual approval request, disburse withdrawal, or mutate member roles', async () => {
      const db = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID, 'approvalRequests', 'req_wd_01'), {
          requestStatus: 'approved',
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID, 'withdrawals', 'wd_b_01'), {
          status: 'disbursed',
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID, 'memberships', UIDS.MEMBER_A), {
          role: 'co_admin',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('Test 21: Master Creator has platform oversight read-only access and CANNOT approve withdrawals or mutate group records', async () => {
      const db = authedDb(UIDS.MASTER, 'master@commtee.test');
      await assertSucceeds(getDoc(doc(db, 'groups', GROUP_ID)));
      await assertSucceeds(getDoc(doc(db, 'users', UIDS.MEMBER_A)));
      await assertSucceeds(getDoc(doc(db, 'auditLogs', 'audit_01')));
      // Must NOT have automatic group admin or approval privileges
      await assertFails(getDoc(doc(db, 'groups', GROUP_ID, 'approvalRequests', 'req_wd_01')));
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID, 'withdrawals', 'wd_b_01'), {
          status: 'approved',
          updatedAt: serverTimestamp(),
        }),
      );
    });
  });

  // =========================================================================
  // SECTION F: ACCOUNTING & AUDIT LOG IMMUTABILITY (Tests 22–24)
  // =========================================================================
  describe('Accounting Ledger & Audit Log Immutability (Tests 22–24)', () => {
    it('Test 22: Accounting entries cannot be created, updated, or deleted from any client (including Admin & Master)', async () => {
      const adminDb = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      const masterDb = authedDb(UIDS.MASTER, 'master@commtee.test');
      await assertSucceeds(getDoc(doc(adminDb, 'groups', GROUP_ID, 'accountingEntries', 'acct_a_01')));
      await assertFails(
        updateDoc(doc(adminDb, 'groups', GROUP_ID, 'accountingEntries', 'acct_a_01'), {
          credit: 999999,
        }),
      );
      await assertFails(deleteDoc(doc(adminDb, 'groups', GROUP_ID, 'accountingEntries', 'acct_a_01')));
      await assertFails(deleteDoc(doc(masterDb, 'groups', GROUP_ID, 'accountingEntries', 'acct_a_01')));
    });

    it('Test 23: Audit logs cannot be forged, updated, or deleted from any client; actor can list only own logs', async () => {
      const adminDb = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      await assertSucceeds(
        getDocs(query(collection(adminDb, 'auditLogs'), where('actorUid', '==', UIDS.ADMIN_1))),
      );
      await assertFails(getDocs(collection(adminDb, 'auditLogs')));
      await assertFails(
        setDoc(doc(adminDb, 'auditLogs', 'audit_forged'), {
          actorUid: UIDS.ADMIN_1,
          action: 'FAKE_ACTION',
          targetPath: 'groups/grp_gold_01',
          createdAt: serverTimestamp(),
        }),
      );
      await assertFails(
        updateDoc(doc(adminDb, 'auditLogs', 'audit_01'), { action: 'TAMPERED' }),
      );
      await assertFails(deleteDoc(doc(adminDb, 'auditLogs', 'audit_01')));
    });

    it('Test 24: Notifications allow own read and single mark-as-read transition; deny cross-user read & forgery', async () => {
      const memberADb = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      const memberBDb = authedDb(UIDS.MEMBER_B, 'member.b@commtee.test');
      await assertSucceeds(
        getDocs(query(collection(memberADb, 'notifications'), where('recipientUid', '==', UIDS.MEMBER_A))),
      );
      await assertFails(getDoc(doc(memberBDb, 'notifications', 'notif_a_01')));
      await assertSucceeds(updateDoc(doc(memberADb, 'notifications', 'notif_a_01'), { read: true }));
      // Terminal state lock: once read==true, cannot flip back to false
      await assertFails(updateDoc(doc(memberADb, 'notifications', 'notif_a_01'), { read: false }));
    });
  });

  // =========================================================================
  // SECTION G: DIRTY DOZEN RED-TEAM ADVERSARIAL PAYLOADS
  // =========================================================================
  describe('Red Team Dirty Dozen Adversarial Payloads', () => {
    it('DD-02: Shadow field injection on profile update is rejected', async () => {
      const db = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertFails(
        updateDoc(doc(db, 'users', UIDS.MEMBER_A), {
          displayName: 'Shadow Attacker',
          isVerified: true,
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('DD-03: Unverified email token write spoofing is rejected', async () => {
      const db = authedDb(UIDS.UNVERIFIED, 'unverified@commtee.test', false);
      await assertFails(
        setDoc(doc(db, 'users', UIDS.UNVERIFIED), {
          uid: UIDS.UNVERIFIED,
          email: 'unverified@commtee.test',
          displayName: 'Unverified User',
          photoURL: '',
          phone: '',
          globalRole: 'member',
          kycStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('DD-07: Payment submission referencing another member installment is rejected', async () => {
      const db = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertFails(
        setDoc(doc(db, 'groups', GROUP_ID, 'payments', 'pay_hijack_01'), {
          groupId: GROUP_ID,
          memberUid: UIDS.MEMBER_A,
          installmentId: 'inst_b_04',
          amount: 5000,
          mode: 'UPI',
          utrReference: 'UTR1122334455',
          status: 'pending_verification',
          submittedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('DD-11: Value poisoning (oversized string / invalid type) on whitelisted field is rejected', async () => {
      const db = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertFails(
        updateDoc(doc(db, 'users', UIDS.MEMBER_A), {
          displayName: 'A'.repeat(250),
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(
        updateDoc(doc(db, 'users', UIDS.MEMBER_A), {
          displayName: 12345 as unknown as string,
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('DD-12: Client-forged backdated timestamp on withdrawal creation is rejected', async () => {
      const db = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      const backdated = Timestamp.fromDate(new Date('2020-01-01T00:00:00Z'));
      await assertFails(
        setDoc(doc(db, 'groups', GROUP_ID, 'withdrawals', 'wd_backdated'), {
          groupId: GROUP_ID,
          memberUid: UIDS.MEMBER_A,
          claimType: 'advance',
          requestedAmount: 5000,
          reason: 'Backdate attack',
          status: 'pending_dual_approval',
          createdAt: backdated,
          updatedAt: backdated,
        }),
      );
    });
  });

  // =========================================================================
  // SECTION H: M-1 GROUP RECEIVER & CONFIG HARDENING TESTS (10 Tests)
  // =========================================================================
  describe('M-1 Hardening – Group Receiver UPI & Config Protection', () => {
    it('M1-1: Main Admin CANNOT directly change receiverName', async () => {
      const db = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID), {
          receiverName: 'Unauthorized Receiver',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('M1-2: Main Admin CANNOT directly change receiverUpi', async () => {
      const db = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID), {
          receiverUpi: 'attacker@upi',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('M1-3: Co-Admin CANNOT directly change receiverName', async () => {
      const db = authedDb(UIDS.ADMIN_2, 'admin2@commtee.test');
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID), {
          receiverName: 'Co-Admin Override Account',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('M1-4: Co-Admin CANNOT directly change receiverUpi', async () => {
      const db = authedDb(UIDS.ADMIN_2, 'admin2@commtee.test');
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID), {
          receiverUpi: 'coadmin.private@upi',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('M1-5: Main Admin CAN update permitted display metadata (name)', async () => {
      const db = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      await assertSucceeds(
        updateDoc(doc(db, 'groups', GROUP_ID), {
          name: 'Gold Savings Committee – Series A',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('M1-6: Main Admin CAN update permitted Hindi display metadata (nameHi)', async () => {
      const db = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      await assertSucceeds(
        updateDoc(doc(db, 'groups', GROUP_ID), {
          nameHi: 'गोल्ड सेविंग्स कमिटी – सीरीज ए',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('M1-7: Main Admin CANNOT directly update maxMembers', async () => {
      const db = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID), {
          maxMembers: 50,
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('M1-8: Main Admin CANNOT directly update inviteCode', async () => {
      const db = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID), {
          inviteCode: 'HACKED-2026',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('M1-9: Main Admin CANNOT directly update protected group status', async () => {
      const db = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      await assertFails(
        updateDoc(doc(db, 'groups', GROUP_ID), {
          status: 'closed',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('M1-10: Closed-group update restrictions block even permitted display metadata updates', async () => {
      const CLOSED_GROUP_ID = 'grp_closed_01';
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const adminSeedDb = context.firestore();
        const now = Timestamp.fromDate(new Date('2026-01-15T10:00:00Z'));

        await setDoc(doc(adminSeedDb, 'groups', CLOSED_GROUP_ID), {
          orgId: ORG_ID,
          code: 'CMT-2025-99',
          inviteCode: 'CLOSED-2025-01',
          name: 'Closed Legacy Committee',
          nameHi: 'बंद कमिटी',
          receiverName: 'Commtee Pool Account',
          receiverUpi: 'commtee@upi',
          maxMembers: 20,
          durationMonths: 20,
          currentCycle: 20,
          status: 'closed',
          createdAt: now,
          updatedAt: now,
        });

        await setDoc(doc(adminSeedDb, 'groups', CLOSED_GROUP_ID, 'memberships', UIDS.ADMIN_1), {
          uid: UIDS.ADMIN_1,
          groupId: CLOSED_GROUP_ID,
          role: 'main_admin',
          status: 'active',
          memberAccountId: `ACC-${UIDS.ADMIN_1}`,
          displayName: UIDS.ADMIN_1,
          joinedAt: now,
          createdAt: now,
          updatedAt: now,
        });

        await setDoc(doc(adminSeedDb, 'groups', CLOSED_GROUP_ID, 'memberships', UIDS.ADMIN_2), {
          uid: UIDS.ADMIN_2,
          groupId: CLOSED_GROUP_ID,
          role: 'co_admin',
          status: 'active',
          memberAccountId: `ACC-${UIDS.ADMIN_2}`,
          displayName: UIDS.ADMIN_2,
          joinedAt: now,
          createdAt: now,
          updatedAt: now,
        });
      });

      const mainAdminDb = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      const coAdminDb = authedDb(UIDS.ADMIN_2, 'admin2@commtee.test');

      await assertFails(
        updateDoc(doc(mainAdminDb, 'groups', CLOSED_GROUP_ID), {
          name: 'Attempted Rename After Closure',
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(
        updateDoc(doc(coAdminDb, 'groups', CLOSED_GROUP_ID), {
          nameHi: 'बंद कमिटी अपडेट',
          updatedAt: serverTimestamp(),
        }),
      );
    });
  });

  // =========================================================================
  // SECTION I: PHASE D1.1 HARDENING & EDGE-CASE SECURITY TESTS (11 Tests)
  // =========================================================================
  describe('Phase D1.1 – Active Group Guards, Invitation Abuse & Edge-Case Coverage', () => {
    it('D1.1-1: Organization read/list/update boundaries and suspended terminal-state lock', async () => {
      const SUSPENDED_ORG_ID = 'org_suspended_01';
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore();
        const now = Timestamp.fromDate(new Date('2026-01-15T10:00:00Z'));
        await setDoc(doc(db, 'organizations', SUSPENDED_ORG_ID), {
          name: 'Suspended Trust',
          ownerUid: UIDS.ADMIN_1,
          status: 'suspended',
          createdAt: now,
          updatedAt: now,
        });
      });

      const ownerDb = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      const memberDb = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');

      // Owner can read own org, list own orgs, and rename active org
      await assertSucceeds(getDoc(doc(ownerDb, 'organizations', ORG_ID)));
      await assertSucceeds(
        getDocs(query(collection(ownerDb, 'organizations'), where('ownerUid', '==', UIDS.ADMIN_1))),
      );
      await assertSucceeds(
        updateDoc(doc(ownerDb, 'organizations', ORG_ID), {
          name: 'Commtee Jaipur Trust Updated',
          updatedAt: serverTimestamp(),
        }),
      );

      // Non-owner cannot read org or list unfiltered orgs
      await assertFails(getDoc(doc(memberDb, 'organizations', ORG_ID)));
      await assertFails(getDocs(collection(memberDb, 'organizations')));

      // Owner cannot mutate ownerUid/status or update a suspended org (terminal lock)
      await assertFails(
        updateDoc(doc(ownerDb, 'organizations', ORG_ID), {
          ownerUid: UIDS.ADMIN_2,
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(
        updateDoc(doc(ownerDb, 'organizations', SUSPENDED_ORG_ID), {
          name: 'Attempted Rename On Suspended Org',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('D1.1-2: Closed installment schedule rejects all admin updates', async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore();
        const now = Timestamp.fromDate(new Date('2026-01-01T10:00:00Z'));
        await setDoc(doc(db, 'groups', GROUP_ID, 'installmentSchedules', '3'), {
          groupId: GROUP_ID,
          cycleNo: 3,
          dueDate: '2026-01-05',
          baseAmount: 5000,
          lateFee: 250,
          graceDays: 3,
          status: 'closed',
          createdAt: now,
          updatedAt: now,
        });
      });

      const adminDb = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      await assertFails(
        updateDoc(doc(adminDb, 'groups', GROUP_ID, 'installmentSchedules', '3'), {
          lateFee: 500,
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(
        updateDoc(doc(adminDb, 'groups', GROUP_ID, 'installmentSchedules', '3'), {
          status: 'open',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('D1.1-3: Mismatch between cycleNo document ID and data.cycleNo is rejected', async () => {
      const adminDb = authedDb(UIDS.ADMIN_1, 'admin1@commtee.test');
      await assertFails(
        setDoc(doc(adminDb, 'groups', GROUP_ID, 'installmentSchedules', '6'), {
          groupId: GROUP_ID,
          cycleNo: 7,
          dueDate: '2026-04-05',
          baseAmount: 5000,
          lateFee: 250,
          graceDays: 3,
          status: 'scheduled',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('D1.1-4: Invalid inviteCode invitation creation is rejected', async () => {
      const outsiderDb = authedDb(UIDS.NON_MEMBER, 'outsider@commtee.test');
      const deterministicInviteId = `${GROUP_ID}_${UIDS.NON_MEMBER}`;
      await assertFails(
        setDoc(doc(outsiderDb, 'invitations', deterministicInviteId), {
          groupId: GROUP_ID,
          inviteCode: 'WRONG-INVITE-99',
          requestedByUid: UIDS.NON_MEMBER,
          status: 'pending',
          createdAt: serverTimestamp(),
        }),
      );
    });

    it('D1.1-5: Cross-member accountingEntries read is denied while own entry read succeeds', async () => {
      const memberADb = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      const memberBDb = authedDb(UIDS.MEMBER_B, 'member.b@commtee.test');
      await assertSucceeds(getDoc(doc(memberADb, 'groups', GROUP_ID, 'accountingEntries', 'acct_a_01')));
      await assertFails(getDoc(doc(memberBDb, 'groups', GROUP_ID, 'accountingEntries', 'acct_a_01')));
    });

    it('D1.1-6: Invalid document IDs (forbidden chars or >128 chars) are rejected', async () => {
      const memberDb = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      const oversizedId = 'a'.repeat(129);
      const badCharsId = 'pay$bad!id@01';

      await assertFails(
        setDoc(doc(memberDb, 'groups', GROUP_ID, 'withdrawals', oversizedId), {
          groupId: GROUP_ID,
          memberUid: UIDS.MEMBER_A,
          claimType: 'advance',
          requestedAmount: 5000,
          reason: 'Oversized ID attack',
          status: 'pending_dual_approval',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(
        setDoc(doc(memberDb, 'groups', GROUP_ID, 'withdrawals', badCharsId), {
          groupId: GROUP_ID,
          memberUid: UIDS.MEMBER_A,
          claimType: 'advance',
          requestedAmount: 5000,
          reason: 'Invalid character ID attack',
          status: 'pending_dual_approval',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('D1.1-7: Payment creation is rejected when target installment is already verified', async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore();
        const now = Timestamp.fromDate(new Date('2026-01-05T10:00:00Z'));
        await setDoc(doc(db, 'groups', GROUP_ID, 'installments', 'inst_a_03'), {
          groupId: GROUP_ID,
          memberUid: UIDS.MEMBER_A,
          cycleNo: 3,
          baseAmount: 5000,
          lateFee: 0,
          totalAmount: 5000,
          status: 'verified',
          dueDate: '2026-01-05',
          createdAt: now,
          updatedAt: now,
        });
      });

      const memberDb = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      await assertFails(
        setDoc(doc(memberDb, 'groups', GROUP_ID, 'payments', 'pay_a_03_dup'), {
          groupId: GROUP_ID,
          memberUid: UIDS.MEMBER_A,
          installmentId: 'inst_a_03',
          amount: 5000,
          mode: 'UPI',
          utrReference: 'UTR20260105999',
          status: 'pending_verification',
          submittedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('D1.1-8: Blocked user (kycStatus=blocked) cannot update profile or self-unblock', async () => {
      const BLOCKED_UID = 'uid_blocked_member';
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore();
        const now = Timestamp.fromDate(new Date('2026-01-15T10:00:00Z'));
        await setDoc(doc(db, 'users', BLOCKED_UID), {
          uid: BLOCKED_UID,
          email: 'blocked@commtee.test',
          displayName: 'Blocked Member',
          photoURL: '',
          phone: '',
          globalRole: 'member',
          kycStatus: 'blocked',
          createdAt: now,
          updatedAt: now,
        });
      });

      const blockedDb = authedDb(BLOCKED_UID, 'blocked@commtee.test');
      await assertFails(
        updateDoc(doc(blockedDb, 'users', BLOCKED_UID), {
          displayName: 'Renamed While Blocked',
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(
        updateDoc(doc(blockedDb, 'users', BLOCKED_UID), {
          kycStatus: 'verified',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('D1.1-9: Blocked master_creator (kycStatus=blocked) loses all platform oversight reads', async () => {
      const BLOCKED_MASTER_UID = 'uid_blocked_master';
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore();
        const now = Timestamp.fromDate(new Date('2026-01-15T10:00:00Z'));
        await setDoc(doc(db, 'users', BLOCKED_MASTER_UID), {
          uid: BLOCKED_MASTER_UID,
          email: 'blocked.master@commtee.test',
          displayName: 'Blocked Master',
          photoURL: '',
          phone: '',
          globalRole: 'master_creator',
          kycStatus: 'blocked',
          createdAt: now,
          updatedAt: now,
        });
      });

      const blockedMasterDb = authedDb(BLOCKED_MASTER_UID, 'blocked.master@commtee.test');
      await assertFails(getDoc(doc(blockedMasterDb, 'users', UIDS.MEMBER_A)));
      await assertFails(getDoc(doc(blockedMasterDb, 'groups', GROUP_ID)));
      await assertFails(getDoc(doc(blockedMasterDb, 'organizations', ORG_ID)));
      await assertFails(getDoc(doc(blockedMasterDb, 'auditLogs', 'audit_01')));
    });

    it('D1.1-10: Inactive (draft/suspended/closed) groups reject new payments, withdrawals, and invitations', async () => {
      const CLOSED_GROUP_ID = 'grp_closed_guard';
      const DRAFT_GROUP_ID = 'grp_draft_guard';
      const SUSPENDED_GROUP_ID = 'grp_suspended_guard';

      await testEnv.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore();
        const now = Timestamp.fromDate(new Date('2026-01-15T10:00:00Z'));

        for (const cfg of [
          { id: CLOSED_GROUP_ID, status: 'closed', inviteCode: 'CLOSED-GUARD-01' },
          { id: DRAFT_GROUP_ID, status: 'draft', inviteCode: 'DRAFT-GUARD-01' },
          { id: SUSPENDED_GROUP_ID, status: 'suspended', inviteCode: 'SUSPEND-GUARD-01' },
        ]) {
          await setDoc(doc(db, 'groups', cfg.id), {
            orgId: ORG_ID,
            code: `CMT-${cfg.status.toUpperCase()}`,
            inviteCode: cfg.inviteCode,
            name: `Group ${cfg.status}`,
            maxMembers: 20,
            durationMonths: 20,
            currentCycle: 1,
            status: cfg.status,
            createdAt: now,
            updatedAt: now,
          });
          await setDoc(doc(db, 'groups', cfg.id, 'memberships', UIDS.MEMBER_A), {
            uid: UIDS.MEMBER_A,
            groupId: cfg.id,
            role: 'member',
            status: 'active',
            createdAt: now,
            updatedAt: now,
          });
          await setDoc(doc(db, 'groups', cfg.id, 'installments', 'inst_guard_01'), {
            groupId: cfg.id,
            memberUid: UIDS.MEMBER_A,
            cycleNo: 1,
            baseAmount: 5000,
            lateFee: 0,
            totalAmount: 5000,
            status: 'due',
            dueDate: '2026-02-05',
            createdAt: now,
            updatedAt: now,
          });
        }
      });

      const memberDb = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      const outsiderDb = authedDb(UIDS.NON_MEMBER, 'outsider@commtee.test');

      for (const cfg of [
        { id: CLOSED_GROUP_ID, inviteCode: 'CLOSED-GUARD-01' },
        { id: DRAFT_GROUP_ID, inviteCode: 'DRAFT-GUARD-01' },
        { id: SUSPENDED_GROUP_ID, inviteCode: 'SUSPEND-GUARD-01' },
      ]) {
        await assertFails(
          setDoc(doc(memberDb, 'groups', cfg.id, 'payments', 'pay_inactive_01'), {
            groupId: cfg.id,
            memberUid: UIDS.MEMBER_A,
            installmentId: 'inst_guard_01',
            amount: 5000,
            mode: 'UPI',
            utrReference: 'UTR2026INACTIVE1',
            status: 'pending_verification',
            submittedAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        );

        await assertFails(
          setDoc(doc(memberDb, 'groups', cfg.id, 'withdrawals', 'wd_inactive_01'), {
            groupId: cfg.id,
            memberUid: UIDS.MEMBER_A,
            claimType: 'advance',
            requestedAmount: 5000,
            reason: 'Attempt on inactive group',
            status: 'pending_dual_approval',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        );

        await assertFails(
          setDoc(doc(outsiderDb, 'invitations', `${cfg.id}_${UIDS.NON_MEMBER}`), {
            groupId: cfg.id,
            inviteCode: cfg.inviteCode,
            requestedByUid: UIDS.NON_MEMBER,
            status: 'pending',
            createdAt: serverTimestamp(),
          }),
        );
      }
    });

    it('D1.1-11: Invitations enforce deterministic ID (<groupId>_<uid>), block duplicates, and reject existing members', async () => {
      const outsiderDb = authedDb(UIDS.NON_MEMBER, 'outsider@commtee.test');
      const memberDb = authedDb(UIDS.MEMBER_A, 'member.a@commtee.test');
      const deterministicInviteId = `${GROUP_ID}_${UIDS.NON_MEMBER}`;

      // Non-deterministic arbitrary document ID must fail
      await assertFails(
        setDoc(doc(outsiderDb, 'invitations', 'inv_arbitrary_spam_01'), {
          groupId: GROUP_ID,
          inviteCode: 'GOLD-2026-JOIN',
          requestedByUid: UIDS.NON_MEMBER,
          status: 'pending',
          createdAt: serverTimestamp(),
        }),
      );

      // First deterministic invitation succeeds
      await assertSucceeds(
        setDoc(doc(outsiderDb, 'invitations', deterministicInviteId), {
          groupId: GROUP_ID,
          inviteCode: 'GOLD-2026-JOIN',
          requestedByUid: UIDS.NON_MEMBER,
          status: 'pending',
          createdAt: serverTimestamp(),
        }),
      );

      // Duplicate submission to same deterministic ID is blocked (treated as update -> denied)
      await assertFails(
        setDoc(doc(outsiderDb, 'invitations', deterministicInviteId), {
          groupId: GROUP_ID,
          inviteCode: 'GOLD-2026-JOIN',
          requestedByUid: UIDS.NON_MEMBER,
          status: 'pending',
          createdAt: serverTimestamp(),
        }),
      );

      // Existing group member cannot create a redundant invitation
      await assertFails(
        setDoc(doc(memberDb, 'invitations', `${GROUP_ID}_${UIDS.MEMBER_A}`), {
          groupId: GROUP_ID,
          inviteCode: 'GOLD-2026-JOIN',
          requestedByUid: UIDS.MEMBER_A,
          status: 'pending',
          createdAt: serverTimestamp(),
        }),
      );
    });
  });
});
