# Risk Register

This register tracks the main risks to the Grade Tracker Milestone 3 release. The team should review it after major feature, deployment, or security changes and record meaningful status changes in the final report.

Last reviewed: November 30, 2026

| ID | Risk | Likelihood | Impact | Mitigation and response | Owner | Status |
|----|------|------------|--------|-------------------------|-------|--------|
| R1 | Public deployment or the CD pipeline is unavailable near the deadline. | Medium | High | Deploy before the final week, retain the reproducible local setup, verify health and readiness endpoints, and document a redeployment procedure. | Team | Open |
| R2 | Read-only sharing exposes another student's data or permits a guest to modify data. | Medium | High | Generate high-entropy tokens, store only token hashes, scope every lookup to one share, provide revocation, expose only read-only guest routes, and test unauthorized and mutation attempts. | Team | Open |
| R3 | Client and server coverage remain below the 70% final target. | High | Medium | Prioritize tests for authentication, course/category/assignment routes, `App.tsx`, editing forms, and the sharing workflow; measure coverage after each major testing PR. | Team | Open |
| R4 | Known dependency vulnerabilities remain in the v1.0 release. | High | High | Apply nonbreaking audit fixes on a dedicated branch, review forced or breaking upgrades separately, rerun lint/tests/build, and document any accepted residual risk. | Team | Mitigated - nonbreaking fixes reduced the audit from 13 advisories to 3 high-severity advisories in the Prisma development toolchain; npm's remaining fix is a breaking Prisma downgrade, so the residual risk is accepted pending a compatible upstream fix. |
| R5 | The production build, database migrations, sessions, or proxy configuration behave differently from local development. | Medium | High | Make Express serve the built client, test production environment variables and secure cookies, run committed migrations against staging/production, and execute the verification guide against the public URL. | Team | Open |
| R6 | A fresh local setup is not reproducible because only PostgreSQL is containerized. | Medium | High | Containerize the application service, keep `.env.example`, migrations, seed data, and demo credentials current, and test the documented process from a fresh clone. | Team | Open |
| R7 | Required evidence is lost or reconstructed inaccurately at the end of the semester. | Medium | Medium | Save CI/CD links, coverage results, deployment dates, AI-assistance decisions, reviews, and screenshots as the work occurs. | Team | Open |
| R8 | Work or review becomes unbalanced between the two team members. | Medium | Medium | Assign owners before work begins, use reviewed pull requests, update contribution statements, and discuss imbalances before the final week. | Team | Open |

## Rating guide

- **Low:** unlikely or limited effect on the final release.
- **Medium:** plausible or capable of delaying a deliverable.
- **High:** likely, security-sensitive, or capable of blocking the final release.

