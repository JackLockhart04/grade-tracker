# Maintenance Plan

This plan explains how Grade Tracker is kept running after the v1.0 release. It covers the public deployment at <https://grade-tracker-4cgo.onrender.com>, the GitHub repository, and the local development setup.

Last reviewed: November 30, 2026

## Who maintains what

| Area | Primary | Backup |
|------|---------|--------|
| Application code, tests, and CI workflow | Jack Lockhart | Emanuel Melvin |
| Render web service, Render database, and deployment files (`Dockerfile`, `render.yaml`) | Emanuel Melvin | Jack Lockhart |
| Dependency updates and audit results | Jack Lockhart | Emanuel Melvin |
| Documentation, risk register, and metrics | Both | Both |

Jack owns the GitHub repository. Both members can push branches and open pull requests.

## Making changes

All changes go through a feature branch and a pull request into `main`, as described in the README. The CI workflow in `.github/workflows/ci.yml` runs on every pull request and on every push to `main`. It installs dependencies with `npm ci`, generates the Prisma client, and runs `npm run lint`, `npm test`, and `npm run build`.

## Dependency updates

Dependabot is not set up. Dependencies are checked by hand:

1. Run `npm audit` and `npm outdated` from the repository root about once a month and before any release.
2. Apply nonbreaking fixes with `npm audit fix` on a separate branch. Do not use `npm audit fix --force` without reviewing what it changes.
3. Run `npm run lint`, `npm test`, `npm run build`, and `npm run test:coverage`, then open a pull request.
4. Add a row to the dependency audit table in [metrics.md](metrics.md).

### Residual Prisma advisories

`npm audit` still reports 3 high-severity advisories that come in through Prisma (they also show with `npm audit --omit=dev`) (checked November 30, 2026). npm's only automatic fix is a breaking Prisma downgrade, so the risk is accepted (R4 in [risk-register.md](risk-register.md)). Recheck these advisories when a new Prisma release comes out, and upgrade once a compatible fix is available.

## Deployment

The app runs on Render as one Docker web service (`grade-tracker`, free plan) with a Render Postgres database (`grade-tracker-db`, free plan). The setup is described in the Deployment section of the README and in `render.yaml`.

- **Redeploy:** Render's own auto-deploy does not work for this service, because Render's GitHub connection cannot see the team repository. Deploys are started with the service's deploy hook instead. The `deploy` job in `ci.yml` calls the hook after the checks pass on `main`, using the `RENDER_DEPLOY_HOOK_URL` repository secret. As of November 30, 2026 that secret holds a wrong value (a Google redirect link instead of the Render link), so the job shows a warning and the hook is called by hand after CI passes. The repository owner can fix this by pasting the plain hook link from Render > Settings > Deploy Hook into the secret. A deploy can also be started from the Render dashboard with **Manual Deploy**.
- **CI and deploys:** the deploy job only runs after lint, tests, and the build pass on `main`, so a commit that fails CI is not deployed. CI must also pass on the pull request before it is merged.
- **Rollback:** there are two ways to roll back.
  1. In the Render dashboard, open the service's **Events** list, pick an earlier successful deploy, and choose **Rollback**. This is the fastest option.
  2. Revert the merge commit on a branch (`git revert -m 1 <merge-commit>`), open a pull request, and merge it. Render then deploys the reverted code. Use this so `main` matches what is running.
- A rollback does not undo database migrations. If a bad deploy included a migration, write a new migration that reverses it instead of editing an old one.

## Database migrations and backups

- Migrations are committed under `server/prisma/migrations`. The container runs `npm run db:deploy` (`prisma migrate deploy`) every time it starts, so a deploy applies any new migrations before the server starts.
- Create new migrations locally with `npm run db:migrate`, commit them, and never edit a migration that has already been deployed.
- The free Render Postgres database does not include backups.
- **The free Render database expires 30 days after creation.** It was created on November 30, 2026, so it expires on about December 30, 2026. After that the data is deleted. To keep the app running past that date, do one of the following before December 30:
  1. Upgrade the database to a paid Render plan, or
  2. Create a new free Render database, export the old one with `pg_dump` using its external connection string from the Render dashboard, load it into the new one with `psql` or `pg_restore`, and point the web service's `DATABASE_URL` at the new database.
- If the database is lost, a new empty database can be created and the demo account restored with `npm run db:seed` run against it. Student data cannot be recovered without a dump.

## Monitoring

- `GET /api/health` reports that the server process is running. Render uses it as the health check, so a deploy that does not start is not switched live.
- `GET /api/ready` checks the database connection and returns `{"status":"ready"}` when the database answers.
- Check both endpoints after each deploy and when the site looks broken. The Render dashboard also shows deploy events and service logs.
- There is no alerting. Problems are found by checking the endpoints and the dashboard.

## Free-tier limits

- The free web service sleeps after 15 minutes without traffic. The first request after that takes about a minute while the container starts. Open the site a minute before a demo.
- The free database has limited storage and expires as described above.

## Secret rotation

- `SESSION_SECRET` is stored only in the Render service's environment variables. It was generated by Render and is not in the repository.
- To rotate it, set a new long random value in the Render dashboard (Environment) and save. Render redeploys the service. Existing sessions stop being valid, so every user has to log in again.
- `DATABASE_URL` comes from the Render database. If the database password is reset in Render, update this variable too.
- Rotate the secret if it may have been exposed, and when a team member leaves the project.

## When CI fails

1. Open the failed run from the pull request's checks and find the failing step (install, Prisma generate, lint, test, or build).
2. Reproduce it locally with the same command, for example `npm run lint` or `npm test`.
3. Fix the problem on the same branch and push. CI runs again automatically.
4. Do not merge a pull request with a failing check. If CI fails on `main` after a merge, the deploy job does not run, so the live site stays on the last good version. Fix it or revert the merge before deploying.
