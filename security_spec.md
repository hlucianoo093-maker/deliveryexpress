# Security Specification — Delivery Express Fleet Management

## 1. Data Invariants
1. Every document in `vehicles`, `drivers`, `maintenance`, and `fuelLogs` MUST belong to a verified authenticated user (`ownerId == request.auth.uid`) or be accessed by the bootstrapped verified admin (`hlucianoo093@gmail.com` with `email_verified == true`).
2. `ownerId` and `createdAt` are immutable on update.
3. Timestamps (`createdAt`, `updatedAt`) MUST equal `request.time` on creation and `updatedAt == request.time` on update.
4. Maintenance records and fuel logs cannot exist without referencing a valid, existing `/vehicles/{vehicleId}` owned by the same user (or admin).
5. `drivers` contains PII (`phone`, `licenseNumber`) and is strictly isolated to the owner or admin.
6. Document IDs MUST match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters long.
7. Completed maintenance records (`status == 'perfunduar'`) are terminal for non-admin owners and can only be adjusted by an admin.
8. Every `allow list` enforces `isAdmin() || resource.data.ownerId == request.auth.uid` server-side.
9. Unknown / shadow fields are strictly blocked using `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.
10. `/users/{userId}` forbids privilege escalation (no `role` or `isAdmin` fields allowed).

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read/list of `/vehicles` -> `PERMISSION_DENIED`.
2. Verified user creates vehicle with spoofed `ownerId` (another user's UID) -> `PERMISSION_DENIED`.
3. Unverified admin email (`email: 'hlucianoo093@gmail.com'`, `email_verified: false`) attempts global read -> `PERMISSION_DENIED`.
4. Shadow update on `/vehicles/{id}` injecting `isVerified: true` -> `PERMISSION_DENIED`.
5. Creating a vehicle with 500-char ID (ID poisoning) -> `PERMISSION_DENIED`.
6. Creating a vehicle with invalid `plate` regex (`"AB<script>"`) -> `PERMISSION_DENIED`.
7. Creating a vehicle with negative `odometerKm: -100` -> `PERMISSION_DENIED`.
8. Creating a vehicle with forged client `createdAt` timestamp != `request.time` -> `PERMISSION_DENIED`.
9. Creating a `/maintenance` record referencing a non-existent `vehicleId` -> `PERMISSION_DENIED`.
10. Non-owner reading another user's `/drivers/{id}` (PII leak) -> `PERMISSION_DENIED`.
11. Non-admin updating a `maintenance` record whose existing status is `'perfunduar'` -> `PERMISSION_DENIED`.
12. Value poisoning on `/vehicles/{id}` setting `status: 12345` or `notes` > 500 chars -> `PERMISSION_DENIED`.
