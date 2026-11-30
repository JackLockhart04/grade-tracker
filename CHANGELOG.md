# Changelog

All notable changes to Grade Tracker are documented here. This project follows a simplified [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) structure.

## [Unreleased] - Milestone 3

### Added

- Deployment to Render: a `Dockerfile` that builds the client and server into one container and runs Prisma migrations on startup, and a `render.yaml` Blueprint for the web service plus a Render Postgres database.
- In production the Express server serves the built React app, with a fallback to `index.html` for app pages and a JSON 404 for unknown `/api` routes.
- Milestone 2 scope, Definition of Done, workflow conventions, and final coverage targets.
- Testable acceptance criteria for What-If and the planned revocable secret-link sharing stories.
- V8 coverage commands for the client and server workspaces.
- An authenticated, non-persistent What-If calculator for projecting one assignment's effect on a course grade and cumulative GPA.
- Calculation and What-If route tests covering grade boundaries, weighting, rounding, validation, authorization, and non-persistence.
- Per-IP rate limiting on login and registration (10 attempts per 15 minutes by default, configurable with `AUTH_RATE_LIMIT_MAX` and `AUTH_RATE_LIMIT_WINDOW_MS`) returning `429` with standard `RateLimit-*` headers.
- Helmet security headers on every API response.
- Auth rate-limit and security-header tests, a `scripts/security-evidence.mjs` check script, and recorded before-and-after evidence under `docs/evidence/milestone-2/`.
- A threat model, OWASP Top 10 review, and verification steps in `docs/security.md`.
- Authenticated controls to create, replace, copy, and revoke a secret sharing link while storing only its SHA-256 token hash.
- Guest viewing (US-07): an unauthenticated, read-only `GET /api/shared/:token` and a guest page at `#/share/<token>` showing the student's masked email, cumulative GPA, and course averages; revoked or invalid links show a friendly message.
- Server and client tests for sharing-link status, token storage, ownership, creation, and revocation.

### Changed

- Applied nonbreaking dependency security updates and documented the remaining Prisma development-tool audit risk.

## [milestone-1] - 2026-09-29

### Added

- React, Express, TypeScript, npm-workspace, Docker PostgreSQL, and Prisma application foundation.
- Secure student registration, login, persistent PostgreSQL sessions, and logout.
- Course, weighted-category, and assignment management with ownership enforcement and validation.
- Weighted course averages, letter grades, and credit-hour-weighted cumulative GPA.
- Responsive user interface, demonstration seed data, setup and verification guides, design records, and recorded quality checks.
- Health and database-readiness smoke tests.

## [milestone-0] - 2026-09-02

### Added

- Initial project definition, team and user scope, prioritized backlog, Definition of Done, and development plan.
- Initial architecture diagram and repository documentation for the proposed React, Express, and SQL application.

[Unreleased]: https://github.com/JackLockhart04/grade-tracker/compare/milestone-1...HEAD
[milestone-1]: https://github.com/JackLockhart04/grade-tracker/releases/tag/milestone-1
[milestone-0]: https://github.com/JackLockhart04/grade-tracker/releases/tag/milestone-0
