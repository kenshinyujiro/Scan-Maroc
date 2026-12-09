# AtlasSat Maroc — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/scanArchives/{archiveId}` and `/signatureLibraries/{libraryId}` MUST have `ownerId == request.auth.uid`, and only the verified owner (`request.auth.token.email_verified == true`) can `get`, `list`, `create`, `update`, or `delete` it.
2. **Immortal Ownership & Creation Time**: `ownerId` and `createdAt` are immutable after creation; `createdAt` on create and `updatedAt` on update MUST equal `request.time`.
3. **Terminal State Lock**: Once `ScanArchive.status == 'archived'`, no further mutations are allowed on that document.
4. **No Shadow Fields / No Denial of Wallet**: Strict `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, `isValidId()` regex (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), bounded string lengths, and bounded arrays (`bbox.size() == 4`, `targets.size() <= 20`, `points.size() <= 40`).
5. **No Blanket List / No PII Exposure**: `allow list` strictly enforces `resource.data.ownerId == request.auth.uid`. No user PII collection is exposed.

## 2. The "Dirty Dozen" Attack Payloads (All Must Yield `PERMISSION_DENIED`)
1. **Unauthenticated Read/Write**: `request.auth == null` attempting `get` or `create` on `/scanArchives/s1`.
2. **Unverified Email Spoof**: `request.auth.token.email_verified == false` attempting `create` on `/scanArchives/s1`.
3. **Cross-Tenant Identity Spoof**: Authenticated user `uidA` creating `/scanArchives/s2` with `ownerId: "uidB"`.
4. **Cross-Tenant List Scraping**: User `uidA` listing `/scanArchives` without filtering to `ownerId == "uidA"`.
5. **Shadow Ghost Field Injection**: Creating `/scanArchives/s3` with extra field `isAdmin: true`.
6. **ID Poisoning Attack**: Creating `/scanArchives/../../../evil$id` or a 300-char document ID.
7. **Timestamp Forgery**: Creating `/scanArchives/s4` with client-forged `createdAt` != `request.time`.
8. **Ownership Hijack on Update**: Updating `ownerId` or `createdAt` on an existing `ScanArchive`.
9. **Terminal State Bypass**: Updating `notes` on a `ScanArchive` whose existing `status == "archived"`.
10. **Oversized String / Denial of Wallet**: Updating `notes` with a 5,000-char string (> 1200 max).
11. **Unbounded Array Injection**: Creating `/signatureLibraries/lib1` with 50 points (> 40 max) or invalid non-map element at index 0.
12. **Value Poisoning on Allowed Update Key**: Updating `status` on `/scanArchives/s1` to an invalid enum `"hacked"` or boolean `true`.
