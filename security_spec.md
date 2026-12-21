# Hayah Gadida Firestore Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections belongs exclusively to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. No user can list `/users` or read/write another user's profile or subcollections.
3. All document IDs (`userId`, `habitId`, `cravingId`, `dateKey`, `goalId`, `txId`) must satisfy `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
4. Subcollection records require the parent `/users/{userId}` document to exist on create (Master Gate), except when created atomically inside a batch alongside `/users/{userId}` via `existsAfter()`.
5. All `uid` / `ownerId` / `createdAt` fields are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. Every string and array is strictly size-bounded; unexpected ghost fields are rejected on create (`hasOnly`) and update (`affectedKeys().hasOnly`).
7. No PII (`email`, `phone`, `address`) is stored in Firestore documents.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Cross-user read**: Authenticated User B attempts `GET /users/userA`.
2. **Cross-user list**: Authenticated User B attempts `LIST /users`.
3. **Cross-user subcollection write**: User B attempts `CREATE /users/userA/habits/h1`.
4. **Spoofed ownerId on create**: User A attempts `CREATE /users/userA/goals/g1` with `ownerId: "userB"`.
5. **Shadow/ghost field injection**: User A attempts `CREATE /users/userA` with extra field `isAdmin: true`.
6. **ID poisoning**: User A attempts `CREATE /users/userA/habits/<150-char-invalid-id!>`.
7. **Unverified email write**: Token with `email_verified: false` attempts `CREATE /users/userA`.
8. **Immutable timestamp tampering**: User A attempts `UPDATE /users/userA` changing `createdAt`.
9. **Client-forged updatedAt**: User A attempts `UPDATE /users/userA` with `updatedAt` not equal to `request.time`.
10. **Value poisoning (type/size)**: User A attempts `UPDATE /users/userA/journals/2026-12-21` with `text` length > 4000 or `level: "999"`.
11. **Invalid prayer allowlist**: User A attempts `CREATE /users/userA/dailyLogs/2026-12-21` with `prayers: ["invalid"]`.
12. **Unauthenticated read/write**: Unauthenticated client attempts any operation on `/users/userA`.
