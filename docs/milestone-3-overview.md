# Milestone 3 Development Overview

## Objective and deliverables

Milestone 3 finishes Grade Tracker as a v1.0 release. The app must be deployed at a public URL, reproducible from a fresh clone, checked by CI, and documented well enough for a TA to verify it both on the live site and locally. The submission is one team PDF on Gradescope plus this repository, tagged `milestone-3` with a `v1.0` release.

## Deliverables and where they live

| # | Rubric item | Where it lives |
|---|-------------|----------------|
| 1 | Working app, public URL, and GitHub link | Live app: <https://grade-tracker-4cgo.onrender.com>. Repository: <https://github.com/JackLockhart04/grade-tracker>. Demo account: `demo@example.com` / `DemoAccount2026!`. |
| 2 | Final report: completed features, architecture, testing, security, known limitations | Team PDF report. Supporting files: [BACKLOG.md](BACKLOG.md), [architecture-diagram.md](architecture-diagram.md), [adr/](adr/), [api-design.md](api-design.md), [security.md](security.md), [verification-guide.md](verification-guide.md), and [CHANGELOG.md](../CHANGELOG.md). |
| 3 | Reproducible local setup: environment, migrations, seed data, demo accounts, test commands | [README.md](../README.md) (setup, environment, migrations, seed, tests, and running the Docker image locally), [.env.example](../.env.example), and [local-database-development.md](local-database-development.md). |
| 4 | CI/CD pipeline, deployment, code quality, and coverage evidence | CI: [.github/workflows/ci.yml](../.github/workflows/ci.yml). CD: [Dockerfile](../Dockerfile), [render.yaml](../render.yaml), and Render auto-deploy on `main`. Coverage, lint, audit, and deployment trends: [metrics.md](metrics.md). |
| 5 | AI-assisted development record, risk register, maintenance plan | [ai-assistance.md](ai-assistance.md), [risk-register.md](risk-register.md), and [maintenance-plan.md](maintenance-plan.md). |
| 6 | Live demonstration of the final app | Given from the public URL using the demo account. Open the site a minute early because the free Render service sleeps when idle. |
| 7 | Semester retrospective and final contribution statement for every member | [retrospective.md](retrospective.md) and [contributions.md](contributions.md). |

## Scope

- Tooling: ESLint (PR #9), CI (PR #10), PR template (PR #11), risk register and metrics (PR #12). **Completed.**
- Coverage above the 70% target in both workspaces (PR #13). **Completed.**
- Nonbreaking dependency audit fixes (PR #14). **Completed**, with 3 accepted Prisma advisories.
- US-06: student sharing-link management (PR #15). **Completed.**
- Public deployment on Render with Docker (PR #16). **Completed.**
- US-07: read-only guest view reached through a sharing link. **In progress.** <!-- UPDATE AFTER US-07 MERGE -->

## Definition of Done

The Milestone 2 Definition of Done still applies (see [milestone-2-overview.md](milestone-2-overview.md)). In addition, a change is Done only when CI passes on its pull request and, once merged, the live site's `/api/health` and `/api/ready` checks still succeed.
