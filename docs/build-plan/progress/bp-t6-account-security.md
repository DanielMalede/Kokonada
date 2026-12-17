# Track 6 · account and security — progress

Branch `feat/bp-t6-account-security` · PR #382 · slot M09 · contracts: `docs/contracts/` on #375 (H-30…H-53, S-17,
S-18, handshake, D-10…D-15, R-29…R-34, P-21…P-31).

## Status

| Item | State |
|---|---|
| Mail interface (no-op transport in production, memory transport in tests) | in progress |
| Typed access tokens with `ep`/`did`; Bearer + socket accept only `access` with a current epoch (R-29) | todo |
| Epoch bump, revoke-others, `auth_revoked`, 60 s sweep (R-33, S-17) | todo |
| Codes (D-12, P-25) | todo |
| Installation, nonce, devices, one active phone (D-11, H-34) | todo |
| Email signup, verify, resend, login, reset (H-30…H-37), behind `EMAIL_ACCOUNTS_ENABLED` | todo |
| Password change, email change + 7-day undo (H-38…H-41, D-13) | todo |
| Step-up, erase token, delete with receipt, export mail (H-43…H-49, D-14, R-32) | todo |
| Google: `email_verified`, no second account, no push tokens, no 7-day token (H-51, R-30, R-31) | todo |
| Mobile: account API, `handleRevoked`, apiClient headers, account pages | todo |

## Flags

## Deviations

## For the security-auditor
