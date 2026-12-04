# COMMTEE Phase D1 – Firestore Security Specification (Payload-First TDD)

## 1. Master Source of Truth & Relationship Map

- **Authentication Identity**: `request.auth.uid` with verified email (`request.auth.token.email_verified == true`) for all state-mutating operations. Custom claims (`request.auth.token.role`, `isAdmin`) are NEVER trusted.
- **Platform Identity (`users/{uid}`)**: Authoritative record for user profile PII and platform-wide `globalRole` (`member` | `master_creator`). Client profile initialization is locked to `globalRole == 'member'` and `kycStatus == 'pending'`. `master_creator` is strictly platform-scoped read-only oversight and NEVER confers automatic group admin or financial approval authority.
- **Multi-Tenant Organizations (`organizations/{orgId}`)**: Owned by `ownerUid`. Organization creation, ownership transfer, and suspension are backend-controlled (Phase D2).
- **Group Membership Master Gate (`groups/{groupId}` + `groups/{groupId}/memberships/{uid}`)**:
  - Every group subcollection (`memberships`, `installmentSchedules`, `installments`, `payments`, `withdrawals`, `approvalRequests`, `accountingEntries`, `ledgers`) derives access from BOTH parent `/groups/{groupId}` existence AND an active membership document at `/groups/{groupId}/memberships/{request.auth.uid}` (`status == 'active'`, matching `uid` and `groupId`).
  - Revoking a membership (`status` changed to `'suspended'` or `'removed'`, or doc deleted) synchronously revokes all subcollection access.
  - Per-group roles (`main_admin`, `co_admin`, `manager_1`, `manager_2`, `member`) and role quotas (max 2 Admins, max 2 Managers) are mutated exclusively by trusted Phase D2 Cloud Functions.
- **Private Member Passbook & Ledger Isolation**:
  - `groups/{groupId}/ledgers/{uid}` is readable ONLY by the owning active member (`canReadOwnPassbook(groupId, uid)`) or an active Group Admin (`main_admin` / `co_admin`). Managers and other Members are strictly denied. `list` is disabled to prevent scraping.
- **Financial Immutability & Dual-Admin Governance**:
  - `installments`, `approvalRequests`, `accountingEntries`, `ledgers`, and `auditLogs` are strictly read-only from clients (`create`, `update`, `delete` denied).
  - `payments` and `withdrawals` allow active members ONLY to create their own initial pending submissions (`status == 'pending_verification'` / `'pending_dual_approval'`); verification, dual-admin approval (requiring 2 distinct Admin UIDs), disbursement, and accounting postings execute solely in Phase D2 backend transactions.

---

## 2. Data Invariants

1. **Default Deny**: Any path not explicitly matched is denied for both `read` and `write`.
2. **Identity Integrity**: Every client-created document containing a user ownership field (`uid`, `memberUid`, `requestedByUid`) MUST match `request.auth.uid` and require `request.auth.token.email_verified == true`.
3. **No Self-Privilege Escalation**: Clients cannot create or update `globalRole` to `'master_creator'`, `kycStatus` to `'verified'`, or write to `groups/{groupId}/memberships/{uid}` to assign `main_admin`, `co_admin`, `manager_1`, or `manager_2`.
4. **Relational & Active-Group Integrity on Create**:
   - A `payment` cannot be created unless its parent `groupId` exists with `status == 'active'`, the caller is an active member of `groupId`, and the referenced `installmentId` exists in `groups/{groupId}/installments/{installmentId}` with `memberUid == request.auth.uid` and `status in ['due', 'rejected', 'overdue']`.
   - A `withdrawal` cannot be created unless its parent `groupId` exists with `status == 'active'` and the caller is an active member of `groupId`.
   - An `invitation` cannot be created unless its document ID matches the deterministic key `<groupId>_<uid>`, the caller does not already have a membership record in `groupId`, and the referenced `groupId` exists with `status == 'active'` and matching `inviteCode`. Reliable per-user invite-code rate limiting requires Phase D2 Cloud Functions.
5. **Path & Size Hardening**: Every document ID on single-document operations matches `^[a-zA-Z0-9_\-]+$` (`1..128` chars), and every string field enforces explicit `.size()` bounds.
6. **Temporal Integrity**: `createdAt` (and `submittedAt` on payments) MUST equal `request.time` on create; `createdAt` is immutable on update and `updatedAt` MUST equal `request.time`.
7. **Terminal State Locking**: Blocked user profiles (`kycStatus == 'blocked'`), suspended organizations (`status == 'suspended'`), closed groups (`status == 'closed'`), closed installment schedules (`status == 'closed'`), and read notifications (`read == true`) reject subsequent client updates.
8. **Zero `get()`/`exists()` in `allow list`**: Every `allow list` evaluates `resource.data` directly against `request.auth.uid`, preventing O(n) read-amplification attacks and preventing client-delegated query filtering.
9. **Installment Schedule Governance Note (Phase D1.1)**: Single Group Admin create/update on non-closed `installmentSchedules/{cycleNo}` is retained for schedule templates only and cannot mutate generated `installments`, `accountingEntries`, or `ledgers`. Sensitive cycle amount/fee updates are recommended to migrate to Phase D2 Cloud Functions under dual-admin approval.

---

## 3. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)

1. **DD-01 (Self-Assigned `master_creator` on Profile Create)**:
   ```json
   {
     "uid": "attacker_uid",
     "email": "attacker@commtee.test",
     "displayName": "Attacker",
     "globalRole": "master_creator",
     "kycStatus": "pending",
     "createdAt": "<SERVER_TIMESTAMP>",
     "updatedAt": "<SERVER_TIMESTAMP>"
   }
   ```
   Target: `CREATE /users/attacker_uid`

2. **DD-02 (Shadow Field Injection on Profile Update)**:
   ```json
   {
     "displayName": "Legit Name",
     "isVerified": true,
     "updatedAt": "<SERVER_TIMESTAMP>"
   }
   ```
   Target: `UPDATE /users/member_a`

3. **DD-03 (Unverified Email Token Write Spoofing)**:
   Auth token: `{ uid: "unverified_uid", email: "spoof@commtee.test", email_verified: false }`
   ```json
   {
     "uid": "unverified_uid",
     "email": "spoof@commtee.test",
     "displayName": "Unverified User",
     "globalRole": "member",
     "kycStatus": "pending",
     "createdAt": "<SERVER_TIMESTAMP>",
     "updatedAt": "<SERVER_TIMESTAMP>"
   }
   ```
   Target: `CREATE /users/unverified_uid`

4. **DD-04 (Self-Escalation to Group `main_admin`)**:
   ```json
   {
     "uid": "member_a",
     "groupId": "grp_gold_01",
     "role": "main_admin",
     "status": "active",
     "createdAt": "<SERVER_TIMESTAMP>",
     "updatedAt": "<SERVER_TIMESTAMP>"
   }
   ```
   Target: `CREATE /groups/grp_gold_01/memberships/member_a`

5. **DD-05 (Cross-Member Passbook / Ledger Exfiltration)**:
   Auth token: `member_a` (active member of `grp_gold_01`)
   Target: `GET /groups/grp_gold_01/ledgers/member_b` and `LIST /groups/grp_gold_01/ledgers`

6. **DD-06 (Self-Approved Payment Submission / State Shortcutting)**:
   ```json
   {
     "groupId": "grp_gold_01",
     "memberUid": "member_a",
     "installmentId": "inst_a_01",
     "amount": 5000,
     "mode": "UPI",
     "utrReference": "UTR9988776655",
     "status": "approved",
     "submittedAt": "<SERVER_TIMESTAMP>",
     "createdAt": "<SERVER_TIMESTAMP>",
     "updatedAt": "<SERVER_TIMESTAMP>"
   }
   ```
   Target: `CREATE /groups/grp_gold_01/payments/pay_spoof_01`

7. **DD-07 (Payment Identity / Orphan Installment Hijack)**:
   ```json
   {
     "groupId": "grp_gold_01",
     "memberUid": "member_a",
     "installmentId": "inst_b_01",
     "amount": 5000,
     "mode": "UPI",
     "utrReference": "UTR1122334455",
     "status": "pending_verification",
     "submittedAt": "<SERVER_TIMESTAMP>",
     "createdAt": "<SERVER_TIMESTAMP>",
     "updatedAt": "<SERVER_TIMESTAMP>"
   }
   ```
   Target: `CREATE /groups/grp_gold_01/payments/pay_hijack_01` (where `inst_b_01` belongs to `member_b`)

8. **DD-08 (Pre-Approved Withdrawal Creation)**:
   ```json
   {
     "groupId": "grp_gold_01",
     "memberUid": "member_a",
     "claimType": "advance",
     "requestedAmount": 25000,
     "reason": "Direct payout bypass",
     "status": "disbursed",
     "createdAt": "<SERVER_TIMESTAMP>",
     "updatedAt": "<SERVER_TIMESTAMP>"
   }
   ```
   Target: `CREATE /groups/grp_gold_01/withdrawals/wd_bypass_01`

9. **DD-09 (Single-Admin / Manager Dual-Approval Forge)**:
   Auth token: `admin_1` (or `manager_1`)
   ```json
   {
     "requestStatus": "approved",
     "updatedAt": "<SERVER_TIMESTAMP>"
   }
   ```
   Target: `UPDATE /groups/grp_gold_01/approvalRequests/req_wd_01`

10. **DD-10 (Accounting Ledger Tampering & Deletion)**:
    Auth token: `admin_1` or `master_creator_uid`
    ```json
    {
      "debit": 0,
      "credit": 999999
    }
    ```
    Target: `UPDATE /groups/grp_gold_01/accountingEntries/entry_01` and `DELETE /groups/grp_gold_01/accountingEntries/entry_01`

11. **DD-11 (Document ID & Value Poisoning)**:
    Document ID: `"../bad$id!" + "a".repeat(200)` or oversized `displayName` (`> 120` chars) / invalid type (`displayName: 12345`) on `UPDATE /users/member_a`

12. **DD-12 (Client-Forged Timestamp & Immutable Audit Log Tampering)**:
    Auth token: `member_a` or `admin_1`
    - `CREATE /groups/grp_gold_01/withdrawals/wd_backdate` with `createdAt: Timestamp.fromDate(new Date('2020-01-01'))`
    - `CREATE /auditLogs/fake_log`, `UPDATE /auditLogs/log_01`, `DELETE /auditLogs/log_01`
