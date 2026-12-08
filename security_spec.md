# VITALWAGE Firestore Security Specification (Phase 0 TDD)

## 1. Core Data Invariants

1. **Zero Self-Assigned Privilege Escalation**: An authenticated user cannot create or modify their `/users/{uid}` document to grant themselves `role: "ceo"` or `role: "manager"` unless they are the verified bootstrapped platform admin (`hendredhruv@gmail.com` with `email_verified == true`) or modified by an existing verified `ceo` of the same company.
2. **Strict Company Multi-Tenancy**: No user may read or write any document under `/companies/{companyId}/...` unless their verified `/users/{uid}.companyId == companyId` and `isActive == true`.
3. **PII Isolation**: `/users/{uid}` documents contain email addresses and employment bindings; reads are strictly limited to `request.auth.uid == userId` or verified `ceo` of the same company.
4. **Employee Own-Record Isolation**: Users with `role == "employee"` can ONLY read `salaryPayments` and `grievances` where `resource.data.userUid == request.auth.uid`.
5. **Manager Department Isolation**: Users with `role == "manager"` can ONLY access `salaryPayments`, `grievances`, and `managementInstructions` where `resource.data.departmentId == userDeptId()`.
6. **Immutable Audit Trail**: `/companies/{companyId}/auditLogs/{logId}` allows `create` only with `actorUid == request.auth.uid` and `timestamp == request.time`, and permanently denies `update` and `delete`.
7. **Terminal State Locking**: Once a grievance reaches `status == "resolved"` or a management instruction reaches `status == "completed"`, non-admin updates are rejected.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST Return PERMISSION_DENIED)

1. **Self-Admin Escalation on Create**: Non-admin user creates `/users/{ownUid}` with `{ role: "ceo", ... }`.
2. **Role Tampering on Update**: Authenticated `employee` updates `/users/{ownUid}` with `{ role: "ceo" }`.
3. **Email Spoofing Attack**: Token with `email: "hendredhruv@gmail.com"` and `email_verified: false` attempts admin write.
4. **PII Blanket Read**: Authenticated `employee` calls `get(/users/{otherUid})`.
5. **Peer Salary Snooping**: Authenticated `employee` queries `/companies/{cid}/salaryPayments` for another employee's `userUid`.
6. **Cross-Department Manager Read**: `dept-production` manager attempts `get` on a `dept-finance` `salaryPayment`.
7. **Manager Financial Leak**: `manager` attempts to read `/companies/{cid}/financialRecords/{id}` or `forecastScenarios/{id}`.
8. **Shadow Field Injection**: Valid `employee` submits grievance with extra ghost field `isApprovedByCeo: true`.
9. **ID Poisoning Attack**: User attempts to create `/companies/{cid}/grievances/<1500-char-junk-id>`.
10. **Audit Log Tampering**: Even a `ceo` attempts to `update` or `delete` an existing `/companies/{cid}/auditLogs/{logId}`.
11. **Backdated Timestamp Attack**: User submits grievance with client-forged `createdAt` instead of `request.time`.
12. **Terminal State Re-Opening**: Manager attempts to update a grievance already in `status: "resolved"`.
