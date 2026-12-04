# COMMTEE – SAFETY & CONSISTENCY PROPOSAL

**Project:** COMMTEE  
**Firebase Project ID:** `commtee`  
**Firestore Database ID:** `ai-studio-commtee-833a5dbf-fdcd-499c-a20b-b52be1a76052`  
**Storage Bucket:** `commtee.firebasestorage.app`  
**Audit Branch:** `audit/commtee-safety-proposal`  
**Document Status:** Proposed – Pending Owner Review  
**Scope:** Security, Data Integrity, Architecture Consistency and Operational Safety

---

## 1. PURPOSE

This document defines the proposed safety and consistency improvements for the COMMTEE application.

The purpose is to identify and resolve potential risks before proceeding with backend implementation, financial workflows, production deployment, or Android integration.

This document is a proposal only. It does not authorize implementation, deployment, database migration, or modification of existing project files.

## 2. NON-NEGOTIABLE PROJECT REQUIREMENTS

The following requirements must remain protected:

1. Existing Firebase project ID must remain `commtee`.
2. The application must use the specified named Firestore database.
3. The application must not silently fall back to the default Firestore database.
4. Existing web application screens and approved functionality must be preserved.
5. Android and Web applications must use the same approved Firebase backend.
6. Hindi and English language support must be retained.
7. Financial calculations and accounting transitions must be server-authoritative.
8. No user must be able to assign themselves privileged roles.
9. Master Creator oversight must not grant unauthorized group-level administrative powers.
10. Existing data must not be deleted, overwritten, or migrated without explicit owner approval.

## 3. NAMED FIRESTORE DATABASE SAFETY

### Current identified concern

The inspected Firebase initialization contains a fallback pattern:

`getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId)` when the ID exists, otherwise `getFirestore(firebaseApp)`.

This fallback can silently connect the application to the default database if the required database ID is missing.

### Proposed correction

- Require the named database ID at application initialization.
- Validate the exact database ID before initializing Firestore.
- Stop initialization with a clear configuration error if the ID is missing or incorrect.
- Do not silently use the default Firestore database.
- Verify that Firebase emulator configuration and automated tests target the intended database.
- Verify that deployment configuration targets the same named database.

**Acceptance criteria:** Missing or incorrect database configuration must fail safely. No application workflow may silently use the default database.

## 4. ROLE-BASED ACCESS CONTROL

The security model must follow server-verified authorization.

### Global roles

- `member`
- `master_creator`

### KYC states

- `pending`
- `verified`
- `blocked`

### Group membership

Group access must depend on verified membership records and their active status.

### Proposed safeguards

- Users must never assign themselves `master_creator`.
- Group creation and privileged membership changes must be backend-controlled.
- A master_creator must not automatically become a group administrator.
- Group administrators must only administer groups in which they have authorized active membership and permissions.
- Blocked or inactive users must not perform protected group operations.
- Client-side role switching must remain demonstration-only and must never provide real authorization.
- All privileged actions must be checked by trusted backend logic and Firestore security rules.

## 5. FINANCIAL DATA INTEGRITY

Financial records are sensitive and must be protected against unauthorized changes.

### Proposed backend-only operations

The following operations should be controlled by trusted Cloud Functions:

- Installment generation
- Payment confirmation
- Settlement processing
- Withdrawal approval
- Ledger posting
- Accounting entries
- Financial balance updates
- Refunds and reversals
- Dual approval transitions
- Audit record creation

### Required safeguards

1. Use Firebase Admin SDK transactions for financial state transitions.
2. Validate all callable payloads using Zod schemas.
3. Use idempotency keys to prevent duplicate financial operations.
4. Validate ownership and authorization on the server.
5. Prevent clients from directly editing balances or accounting records.
6. Maintain immutable audit history.
7. Record actor UID, action, target, timestamp and operation reference.
8. Use safe retry handling and transaction consistency.
9. Never trust client-calculated financial balances as authoritative.

**Important:** Existing financial formulas must not be changed or invented during security implementation. Any uncertain business formula requires explicit Product Owner confirmation.

## 6. FIRESTORE RULES AND SECURITY SPEC CONSISTENCY

The current Firestore rules and `security_spec.md` must be compared systematically.

The audit must verify:

- Parent group existence requirements.
- Active membership requirements.
- Group subcollection access.
- Member-specific data ownership.
- Ledger read permissions.
- Master Creator oversight permissions.
- Payment and withdrawal submission restrictions.
- Backend-only financial state transitions.
- Notification access restrictions.
- Audit log immutability.
- Default-deny behavior.

### Proposed rule

Every security rule must have a documented reason and a corresponding positive and negative test.

A security specification and its deployed rules must not contradict each other.

Any intentional exception must be documented and approved by the Product Owner.

## 7. LEDGER AND ACCOUNTING PRIVACY

Group and member financial information must remain isolated.

Proposed access principles:

- Members can access only their authorized personal financial information.
- Group administrators can access only information permitted for their group role.
- Unauthorized members cannot access other members' private financial records.
- Platform oversight must not automatically grant unrestricted financial access.
- Financial mutations must be backend-controlled.
- Audit records must be protected against client modification.

## 8. PAID ADVERTISEMENT REVENUE SEPARATION

The paid advertisement module must follow a separate platform-level financial model.

### Mandatory business requirement

All paid advertisement package fees must be received by the Master Creator / platform owner account only.

Group administrators and ordinary members must not receive advertisement package payments.

### Master Creator dashboard should include

- Advertisement package management.
- Campaign creation and approval.
- Advertisement upload and media management.
- Campaign status and validity.
- Payment status.
- Refund and adjustment records.
- Campaign-wise revenue reports.
- Date-wise revenue reports.
- Overall advertisement revenue reports.

### Privacy and accounting separation

- Advertisement revenue must remain separate from group and member ledgers.
- Only authorized Master Creator access may view platform advertisement revenue reports.
- Payment status and financial transitions must be verified by trusted backend logic.
- No group administrator may modify platform advertisement revenue.

The actual payment gateway and settlement workflow must be selected and approved before implementation.

## 9. CLOUD FUNCTIONS AND STORAGE REQUIREMENTS

The inspected archive does not establish that the complete Cloud Functions implementation or Storage security rules are present.

Before implementation, verify:

- Firebase Cloud Functions Gen 2 configuration.
- Supported Node.js runtime and TypeScript strict mode.
- Firebase Admin SDK initialization.
- Exact named Firestore database usage.
- Zod validation.
- Authentication and authorization checks.
- Idempotency protection.
- Rate limiting where appropriate.
- Audit logging.
- Storage security rules.
- File ownership and upload authorization.
- File type and size validation.
- Safe media access for advertisements and user uploads.

Do not claim these components are implemented until the actual source files and tests confirm it.

## 10. AUTOMATED TESTING REQUIREMENTS

The archive contains a Firestore rules test suite with 50 test cases in the latest inspected version.

The existence of 50 test cases does not establish that all tests pass.

Before approving a release, verify:

1. Correct Firebase project configuration.
2. Correct named Firestore database configuration.
3. Emulator configuration.
4. All security rules tests execute successfully.
5. Positive and negative authorization scenarios.
6. Cross-group data isolation.
7. Role escalation prevention.
8. Financial write restrictions.
9. Duplicate request and idempotency behavior.
10. Regression tests for existing application functionality.

A test report must distinguish between:

- Tests written
- Tests executed
- Tests passed
- Tests failed
- Tests skipped

No test result may be reported as passed without actual execution evidence.

## 11. VERSION ARCHIVE CONSISTENCY

The repository contains four archived application ZIP versions.

The previously inspected archive comparison identified:

- Version 1 and Version 2 have differences in Firestore rules and tests.
- Version 3 and Version 4 have identical extracted file trees.
- Version 3/4 include a 50-case Firestore rules test suite.

These observations do not establish which version is production-ready.

Before selecting a baseline:

- Compare all source files.
- Compare configuration files.
- Compare security rules and tests.
- Identify missing backend components.
- Verify named database consistency.
- Preserve all original archives.
- Document the selected baseline and reasons.

No archived version should automatically replace the current working project.

## 12. IMPLEMENTATION PHASE GATES

Implementation must proceed only after the Product Owner reviews and approves the relevant phase.

### Gate A – Read-only audit

- Complete source inventory.
- Security rules versus specification comparison.
- Named database verification.
- Missing backend and Storage component report.
- Version comparison report.

### Gate B – Architecture approval

- Final backend architecture.
- Role and permission matrix.
- Financial workflow design.
- Advertisement revenue architecture.
- Storage access design.

### Gate C – Controlled implementation

- Cloud Functions implementation.
- Named database enforcement.
- Security rules corrections.
- Storage security rules.
- Automated tests.

### Gate D – Verification

- Emulator test evidence.
- Regression test evidence.
- Security review.
- Financial workflow validation.
- Owner acceptance.

### Gate E – Deployment approval

Production deployment must remain blocked until the Product Owner gives explicit approval.

## 13. STRICT CHANGE CONTROL

The following actions are prohibited without explicit owner approval:

- Firebase production deployment.
- Firestore rules deployment.
- Storage rules deployment.
- Database migration.
- Existing data deletion.
- Financial record modification.
- Project ID change.
- Named database ID change.
- Replacing the current application baseline.
- Removing existing application screens or features.
- Changing approved financial formulas.

All proposed code changes must be reviewed and documented before merging.

## 14. REQUIRED AUDIT DELIVERABLES

The final audit should provide:

1. Complete file inventory.
2. Version comparison matrix.
3. Firestore rules versus security specification matrix.
4. Named database configuration verification.
5. Cloud Functions gap report.
6. Storage security gap report.
7. Role and permission matrix.
8. Financial integrity risk report.
9. Paid advertisement security and revenue separation report.
10. Automated test execution report.
11. Prioritized remediation plan.
12. Product Owner approval checklist.

Each finding must include:

- Finding ID
- File path
- Relevant code location
- Risk description
- Impact
- Recommended correction
- Test required
- Status

## 15. FINAL OWNER APPROVAL

This document is a proposed safety and consistency plan.

It is not an implementation instruction or deployment authorization.

The COMMTEE project must preserve its existing application features, Firebase project, named Firestore database, approved financial rules and data integrity.

**Final implementation decision:** Pending explicit Product Owner approval.

**Document status:** PROPOSAL – NOT APPROVED FOR IMPLEMENTATION.

---

**End of Document**
