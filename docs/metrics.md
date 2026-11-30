# Milestone 3 Metrics

This document records the required Milestone 3 coverage trend, code-quality indicator, and deployment frequency. Add a dated row after meaningful testing or deployment changes instead of replacing earlier measurements.

## Baseline

Baseline date: November 29, 2026

| Metric | Baseline | Target or interpretation | Command or source |
|--------|----------|--------------------------|-------------------|
| Client line coverage | 45.56% (108/237) | At least 70% by v1.0 | `npm run test:coverage` |
| Server line coverage | 44.28% (213/481) | At least 70% by v1.0 | `npm run test:coverage` |
| Grade-calculation line coverage | 98.18% | At least 90%; target met | `npm run test:coverage` |
| Code-quality indicator | 0 ESLint errors | Keep at zero on every pull request | `npm run lint` |
| Automated tests | 65 passing (17 client, 48 server) | All tests must pass | `npm test` |
| Production build | Passing | Must pass on every pull request | `npm run build` |
| Deployment frequency | 0 public deployments | Record each successful public deployment | CD provider and GitHub Actions history |

## Coverage trend

| Date | Version or commit | Client lines | Server lines | Calculation lines | Notes |
|------|-------------------|--------------|--------------|-------------------|-------|
| 2026-11-29 | Milestone 3 baseline | 45.56% | 44.28% | 98.18% | Existing Milestone 2 suites; sharing and broader CRUD/UI tests remain to be added. |
| 2026-11-30 | Coverage expansion | 76.79% | 76.50% | 98.18% | Added authentication, course, assignment, and client interaction tests; 30 client and 91 server tests pass. |
| 2026-11-30 | US-06 sharing links | 76.36% | 76.98% | 98.18% | Added sharing-link management and focused tests; 32 client and 96 server tests pass. |
| 2026-11-30 | PR #16 Render deployment (`d8c71b5`) | 77.09% (212/275) | 77.10% (394/511) | 98.18% | Measured on `main` after the merge. Added production static-file and `/api` 404 tests; 32 client and 98 server tests pass. |

## Code-quality trend

ESLint errors are the selected code-quality indicator because the CI workflow measures them consistently on every pull request and blocks a merge when linting fails.

| Date | Version or commit | ESLint errors | Result | Notes |
|------|-------------------|---------------|--------|-------|
| 2026-11-29 | Milestone 3 baseline | 0 | Pass | Root lint command covers client, server, Prisma, and repository scripts. |
| 2026-11-30 | Coverage expansion | 0 | Pass | The expanded test suites pass the existing repository lint configuration. |
| 2026-11-30 | US-06 sharing links | 0 | Pass | Sharing API, client controls, tests, and migration pass the existing lint configuration. |
| 2026-11-30 | PR #16 Render deployment (`d8c71b5`) | 0 | Pass | Measured on `main` after the merge; CI passed on the pull request and on the push to `main`. |

## Deployment frequency

Count a deployment when the CD pipeline successfully publishes a new application version to the public environment. Local runs and preview servers do not count.

| Date | Version or commit | Environment | Result | Evidence |
|------|-------------------|-------------|--------|----------|
| 2026-11-29 | Milestone 3 baseline | Public production | Not deployed | No public deployment exists yet. |
| 2026-11-30 | PR #16 merge (`d8c71b5`) | Public production (Render, <https://grade-tracker-4cgo.onrender.com>) | Live | First public deployment. Render deploy list shows 1 successful deploy (status `live`, started manually when the service was created, finished 20:09 UTC). `/api/health` returns 200 and `/api/ready` returns ready. |
| 2026-11-30 | PR #18 merge (`d6bf469`) | Public production | Live | Includes US-07. Started through the Render API because Render's own auto-deploy did not fire (Render's GitHub connection cannot see the team repository). |
| 2026-11-30 | PR #20 merge (`f18215d`) | Public production | Live | Started with the Render deploy hook. After this, the `RENDER_DEPLOY_HOOK_URL` secret was added so the CI `deploy` job runs the hook automatically after the checks pass on `main`. |
| 2026-11-30 | PR #21 merge (`1fc283f`) | Public production | Live | Started with the deploy hook by hand. The CI `deploy` job ran but the hook secret held a Google redirect link instead of the Render link, so no deploy started from CI. |
| 2026-11-30 | v1.0 (`milestone-3`) | Public production | Live | Started with the deploy hook by hand after CI passed on `main`. |

## Dependency audit trend

| Date | Version or commit | Findings | Result | Notes |
|------|-------------------|----------|--------|-------|
| 2026-11-29 | Milestone 3 baseline | 13 (5 moderate, 6 high, 2 critical) | Fail | Initial `npm audit` result. |
| 2026-11-30 | Nonbreaking dependency updates | 3 high | Residual risk accepted | No critical or moderate findings remain. The remaining Prisma advisories require a breaking downgrade; see the risk register. |
| 2026-11-30 | PR #16 Render deployment (`d8c71b5`) | 3 high | Residual risk accepted | Unchanged; the same Prisma advisories remain. |

## Collection procedure

1. Run `npm run test:coverage` after each major testing change and append the three line-coverage values.
2. Use the CI result for `npm run lint` and record any change from zero errors.
3. Record each successful production deployment with its date, exact commit or tag, environment, result, and workflow or provider link.
4. Preserve failed results when they explain a later improvement; do not overwrite earlier rows.

