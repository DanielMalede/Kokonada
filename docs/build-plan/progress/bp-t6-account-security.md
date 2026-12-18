# Track 6 · account and security — progress

Branch `feat/bp-t6-account-security` · PR #382 · slot M09 · contracts: `docs/contracts/` on #375 (H-30…H-53, S-17,
S-18, handshake, D-10…D-15, R-29…R-34, P-21…P-31).

## Status

| Item | State |
|---|---|
| Mail interface (no-op transport in production, memory transport in tests only) | done (8e4bf41) |
| Typed access tokens with `ep`/`did`; Bearer, requireToken and the socket accept only `access` at the current epoch (R-29) | done (2c61a94) |
| Epoch bump, revoke-others, `auth_revoked` over `kokonada:auth`, 60 s sweep (H-42, R-33, S-17) | done (9086213) |
| Codes as keyed hashes, limits counted in MongoDB (D-12, P-25) | done (871d289) |
| Installation nonce and signature, devices, one active phone, known after 24 h (D-11, H-34) | done (c73fd69) |
| Email signup, verify, resend, login, reset (H-30…H-37), behind `EMAIL_ACCOUNTS_ENABLED` | done (1a6e8d3) |
| Login throttle per (email, IP) and per IP, capped at 15 min, no hard lock (H-33) | done (872c7f5, test) |
| Step-up, erase token, delete with receipt, deletion status, export mail (H-43…H-49, D-14, R-32) | done (70fa8a0) |
| Password change, email change with a 7-day undo, not-me reset (H-38…H-42, D-13) | done (71333e2) |
| Google: `email_verified`, no second account, installation, no push tokens, no 7-day token (H-51, R-30, R-31) | done (943d77c) |
| Mobile `handleRevoked(reason)` for S-17 | done (c89618e) |
| Mobile apiClient `send()` (headers, public/other bearer, typed error codes) and `put()` | done (450fd18) |
| Mobile account API (H-30…H-48), session install, erase token to `Outbox.setEraseToken` | done (c8c58fd) |
| Mobile account code-entry logic and route table | done (7cd3dfc) |
| Mobile account screens (sign-in by email, signup, code, reset, change password, change email, step-up, sessions) | NOT BUILT: screens go through `/page`; route table is behind the flag |
| Account copy (`src/pages/account/copy/`) | NOT BUILT: with the screens |

## Flags

- `EMAIL_ACCOUNTS_ENABLED` (server env, off): H-30…H-40 answer 404 `NOT_FOUND` while off. H-41 (undo) stays public.
- `EMAIL_ACCOUNTS_ENABLED` (mobile constant in `src/pages/account/routes.ts`, false): the route table offers no email screen.
- Mail transport: no-op in every environment except `NODE_ENV=test`. No provider is wired (a new recipient, owner (c)).
- `LEGACY_UNTYPED_ACCESS` (from #376) still accepts untyped access tokens, read as epoch 0, until the account's first epoch bump.

## Deviations

- `AuthCode` TTL is on `createdAt` (1 day), not on `expiresAt`; `AuthCode` gains `action` and `cancelledAt`.
- `EmailChange` gains `confirmedAt`.
- R-31 partial: `User.pushTokens` stays in the schema (the wave4 and userFieldCrypto guard suites read it); nothing writes it.
- R-34 (remove `/apple`) deferred until its DEC exists.
- Account routes live in `routes/auth.js`; `routes/mounts.d/account.js` stays `[]`.
- Account deletion is still synchronous; no `Idempotency-Key` handling on the server yet (the phone sends one).
- The unverified-account 24 h purge is not built (a T5 index/retention decision).
- `isMinorAt` stays the #376 stub (OPEN-23).
- The login throttle falls back to process memory when Redis is absent.
- Installation is optional on login and Google sign-in: there is no native installation-key facade in `native.md`, so
  one active phone is dormant for the tester path until a contract PR adds one.

## For the security-auditor

- H-31 carries no password: before verification, a later signup for the same address replaces the password, and the
  address owner verifies whichever was set last. Recommend a contract change.
- Single use of the nonce and of the step-up token rests on the Redis denylist, which fails open without Redis.
- Step-up is skipped when the mail is not deliverable (always, today) and for a token with no `did` (legacy clients),
  so deletion and export stay possible.
- An unverified password account squatting an address is deleted when its owner signs in with Google.
- `Device`, `AuthCode` and `EmailChange` rows are not yet in track 4's erasure cascade (D-17).
- New indexes and TTLs (T5, owner (b)) and new User fields `authEpoch`, `emailVerified`, `emailVerifiedAt`,
  `activeDeviceId` (T4).
- Mobile: the erase token's expiry is read from its unverified `exp` claim, only to tell the outbox when to drop it.

## Security round (security-auditor BLOCK at 5680ebb)

| ID | State |
|---|---|
| SEC-382-1 legacy password account deleted by a first SSO sign-in | FIXED (029e3aa) |
| SEC-382-2 re-signup replaced an unverified password | FIXED (2d645d0); the H-31 note above no longer applies |
| SEC-382-3 Device, EmailChange, AuthCode missing from the erasure cascade | FIXED (0d8a089); export and gdpr-delete.js are BE-470, the orphan sweep list and its count pins BE-474, the declarations BE-471 |
| SEC-382-4 a did-less session skipped step-up | FIXED (3edac5b) |
| SEC-382-5 X-Step-Up-Token reached Sentry | FIXED (675cd80) |
| SEC-382-7 no daily cap on signup, reset and email-change guesses | FIXED (d58d358) |
| SEC-382-9 the login throttle failed open on a Redis error | FIXED (217b674); per-instance bound is BE-473 |
| SEC-382-10 a revoked device's erase token still worked | FIXED (bd194e1); the contract note is BE-472 |
| mobile install() refused a null erase token | FIXED (b0db975) |
| SEC-382-6, SEC-382-8, S3 notes, leads | the coordinator files them |

## Security round 3 (delta review BLOCK at 0bdb0b7)

| ID | State |
|---|---|
| SEC-382-1 a default `emailVerified: false` written on save() made legacy accounts look like squatters | FIXED (84aa08a): no default on User or Identity; the positive marker `signupPendingAt` (User and Identity), set by signup, cleared on verify or reset |
| SEC-382-2 H-31 carried no password | FIXED (84aa08a, 8d47014): verify checks the password before anything is verified; a wrong or missing one is a counted wrong code |
| S3 an old erase token of a re-activated device | FIXED (f5781df): activate clears `eraseJti` |
| `src/__tests__/seams.wire.test.ts:102` builds a `VerifyBody` without `password` (tsc 15 vs 14) | OPEN: outside the claim; a one-line fixture change after a rescope |

New schema paths (T4): `User.signupPendingAt`, `Identity.signupPendingAt`; `emailVerified` lost its default on both.
