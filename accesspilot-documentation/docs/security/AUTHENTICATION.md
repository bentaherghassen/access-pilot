# Authentication

## Requirements
- Hash passwords using a modern password-hashing algorithm and safe parameters.
- Use generic login and recovery responses where needed to reduce account enumeration.
- Verify email addresses before enabling sensitive account actions, according to product policy.
- Use short-lived access tokens.
- Rotate refresh tokens and detect reuse.
- Support server-side refresh-token revocation and logout.
- Rate-limit login, registration, verification, and recovery endpoints.
- Record security events without logging credentials or tokens.

## Sessions
Define token expiry, rotation, revocation, device/session listing, and recovery behavior before implementation. Store only token hashes or equivalent non-replayable identifiers where feasible.

## Recovery
Use single-use, expiring recovery tokens. Do not disclose whether an account exists in public responses.
