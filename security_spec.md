# CipherPol Security Specification

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: A `/users/{userId}` document may only be read, created, or updated by the authenticated, email-verified user whose `request.auth.uid == userId`. Listing `/users` is strictly forbidden.
2. **Master Gate on Reports**: A `/users/{userId}/reports/{reportId}` document may only exist under an existing `/users/{userId}` parent document owned by `request.auth.uid`.
3. **Immutable Identity & Timestamps**: `uid`, `ownerId`, `id`, `createdAt`, and `savedAt` cannot be modified after creation. Server timestamps (`request.time`) are required on writes.
4. **No Shadow Fields or Base64 Blobs**: Exact key allowlists prevent shadow fields (`isAdmin`, `role`, `plan`). `mediaUrl` cannot contain inline `data:` blobs and must be `<= 1000` characters.
5. **Bounded Volumetric Limits**: Every string and array enforces explicit upper bounds matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Attack Payloads
1. Unauthenticated read of `/users/userA`: expects `PERMISSION_DENIED`.
2. Unauthenticated list of `/users/userA/reports`: expects `PERMISSION_DENIED`.
3. Cross-user read of `/users/userA` by `userB`: expects `PERMISSION_DENIED`.
4. Cross-user write to `/users/userA/reports/rep1` by `userB`: expects `PERMISSION_DENIED`.
5. Spoofed `ownerId` (writing `ownerId: "userB"` under `/users/userA/reports/rep1`): expects `PERMISSION_DENIED`.
6. Shadow field injection on profile create (`role: "admin"`): expects `PERMISSION_DENIED`.
7. Unverified email attempting profile write (`email_verified: false`): expects `PERMISSION_DENIED`.
8. Oversized ID poisoning (`/users/userA/reports/<129-char-id>`): expects `PERMISSION_DENIED`.
9. Out-of-bounds score (`aiScore: 150` or `misinformationScore: -5`): expects `PERMISSION_DENIED`.
10. Client-forged timestamp (`createdAt != request.time` on user profile create): expects `PERMISSION_DENIED`.
11. Data URL base64 injection in `mediaUrl` (`"data:image/png;base64,..."`): expects `PERMISSION_DENIED`.
12. Mutating immutable `ownerId` or `savedAt` on report update: expects `PERMISSION_DENIED`.

## 3. Verification Queries
- `getDoc(doc(db, 'users', uid))` — owner only.
- `getDocs(query(collection(db, 'users', uid, 'reports'), where('ownerId', '==', uid), limit(50)))` — owner only, explicitly scoped.
