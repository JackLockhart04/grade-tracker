# Team Contributions

This file records each team member's contributions to the Milestone 3 and Milestone 2 submissions. The Milestone 1 statements are in the Milestone 1 report.

## Milestone 3

### Jack Lockhart

- Added the ESLint configuration for the client, server, Prisma, and repository scripts (PR #9).
- Added the GitHub Actions CI workflow that runs lint, tests, and the build on every pull request and on `main` (PR #10).
- Added the pull request template (PR #11).
- Wrote the risk register and the metrics baseline (PR #12).
- Expanded the client and server tests, raising line coverage from about 45% to about 76% in both workspaces (PR #13).
- Applied the nonbreaking dependency audit fixes and documented the remaining Prisma advisories (PR #14).
- Built US-06 sharing-link management: the migration, API, dashboard controls, and tests (PR #15).
- Merged PRs #16 through #20 and added the `RENDER_DEPLOY_HOOK_URL` repository secret.

### Emanuel Melvin

- Made the app deployable as one service: Express serves the client build, plus the `Dockerfile`, `render.yaml`, README deployment section, and tests (PR #16).
- Created the Render web service and database, and seeded the demo account on the live site.
- Checked the live site after deployment (`/api/health`, `/api/ready`, and the demo login).
- Built US-07 guest viewing: the read-only `GET /api/shared/:token` route, the guest summary page, and their tests (PR #17).
- Added the `deploy` job to the CI workflow that calls the Render deploy hook after the checks pass on `main` (PR #19).
- Wrote the Milestone 3 documents: overview, maintenance plan, retrospective, and updates to the AI record, risk register, metrics, and contributions (PRs #18, #20, #21, #23).
- Made the deploy job show Render's reply so a wrong hook secret is visible (PR #22).
- Fixed the README and verification guide for the final release, collected the evidence, and wrote the Milestone 3 report.

## Milestone 2

### Jack Lockhart

- Set up the Milestone 2 baseline: the milestone overview, changelog, backlog acceptance criteria, and the coverage tooling for both workspaces (PR #5).
- Built the US-05 What-If calculator end to end: the calculation function, the route, the React section, and the styles, with its client and server tests (PR #6).
- Updated the use-case, API, component-design, analysis-model, and verification documents for the What-If feature.

### Emanuel Melvin

- Added the login and registration rate limiting and the HTTP security headers with their tests (PR #7).
- Wrote the threat model and OWASP Top 10 review in [security.md](security.md) and produced the before-and-after security evidence in `docs/evidence/milestone-2/`.
- Ran the QA checklist, coverage, Lighthouse, and cross-viewport checks in fresh worktrees of the Milestone 2 branches, and reviewed and approved the What-If pull request.
- Wrote the Milestone 2 report.

## Shared responsibility

Both team members are responsible for reviewing the submitted scope, running the application on their own development environment, verifying the final demonstration workflow, and approving the accuracy of the final contribution statements.
