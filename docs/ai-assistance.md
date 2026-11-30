# AI Assistance Record

This record covers AI-assisted work in Milestone 3. Each entry lists the tool, what was asked, and what the team accepted, edited, rejected, or deferred. Smaller AI use is also disclosed in the AI assistance section of each pull request (for example PRs #12, #13, and #14).

## US-06: Student sharing-link management

**Date:** November 30, 2026

**Tool:** OpenAI Codex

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

## Deployment to Render (PR #16)

**Date:** November 30, 2026

**Tool:** Claude (Anthropic)

### Request

The AI was asked to make the app deployable on Render as one service: have Express serve the built React app, add a `Dockerfile` and a `render.yaml` Blueprint, write the README deployment section, and add tests. It was also asked to help set up the Render web service and database.

### Accepted

- Express serves `client/dist` in production and sends `index.html` for app pages, while unknown `/api` routes return a JSON 404.
- A single `Dockerfile` that builds the client and server and runs `npm run db:deploy` before `npm start`.
- A `render.yaml` Blueprint with a free Docker web service, a free Render Postgres database, a Render-generated `SESSION_SECRET`, and `DATABASE_URL` taken from the database.
- Two new server tests in `app.test.ts`, the README deployment section, and a changelog entry.

### Edited

- None of note in the code. Before the pull request was opened, the image was built and run locally in Docker against a `postgres:17-alpine` container to confirm that migrations applied, `/api/ready` returned ready, the React app and its assets loaded, and registration worked.

### Rejected or deferred

- A separate static site and API service were rejected because the session cookie needs the client and API on the same site.
- Supabase was rejected in favor of Render Postgres to keep the app and database with one provider.
- Paid plans were not used. The free plan's 15-minute sleep and the free database's 30-day expiry are documented in [maintenance-plan.md](maintenance-plan.md).

### Review status

Jack merged PR #16 on November 30, 2026. CI passed on the pull request and on `main`, the local Docker check passed, and after the first Render deploy `/api/health` and `/api/ready` succeeded on the live site. No formal GitHub review approval was recorded on the pull request.
