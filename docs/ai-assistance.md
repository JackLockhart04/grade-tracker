# AI Assistance Record

## US-06: Student sharing-link management

**Date:** November 30, 2026

**Tool:** OpenAI Codex

**Human requester:** Jack Lockhart

### Request

The AI was asked to implement all of US-06 on a branch using the simplest acceptable design, perform necessary verification, create appropriate commits, and push the branch.

### Accepted

- One active share-link record per student.
- A token generated from 32 cryptographically random bytes.
- SHA-256 storage so the usable token is returned only when created and never stored.
- Authenticated status, create-or-replace, and revoke endpoints.
- Minimal dashboard controls and focused client/server tests.
- A committed Prisma migration and updates to the relevant project documentation.

These choices satisfy US-06 without adding dependencies or building features reserved for US-07.

### Edited

- Two generated client-test assertions initially used DOM matchers that this repository does not install. They were replaced with the existing plain Vitest assertion style instead of adding a testing dependency.

### Rejected or deferred

- Multiple simultaneous links, link names, expiration dates, and revocation history were rejected because US-06 requires only a revocable secret link.
- A new token or authentication library was rejected because Node's built-in `crypto` module provides the required primitives.
- React Router and the guest summary screen were deferred because guest viewing belongs to US-07.

### Review status

The generated implementation is subject to the normal pull-request review. The team should verify the test evidence, migration, token-handling design, and documentation before merging.
