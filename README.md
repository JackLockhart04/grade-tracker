# Grade Tracker

CS 415-001 Software Design & Development, Fall 2026, University of Alabama.

A web app for students to enter their assignment grades, set category weights for each class, see their class averages and GPA update automatically, preview the effect of one hypothetical assignment, and share a read-only summary with a parent or advisor through a secret link.

**Team:** Jack Lockhart (jrlockhart2@crimson.ua.edu), Emanuel Melvin (emmelvin1@crimson.ua.edu)

## Status

Milestone 3 (v1.0), tagged `milestone-3`. US-01 through US-07 are done: accounts, courses and weighted categories, assignments, automatic averages and GPA, the What-If calculator, revocable sharing links, and the read-only guest view. US-08 and US-09 stay in the backlog.

- Live app: https://grade-tracker-4cgo.onrender.com (free Render plan, so the first load after 15 idle minutes takes about a minute)
- Demo account (live and after `npm run db:seed` locally): `demo@example.com` / `DemoAccount2026!`

## Technology stack

- Frontend: React
- Backend: Node.js + Express
- Database: PostgreSQL through Prisma ORM
- Hosting: Render (one Docker web service + Render Postgres)

## Files

- `CHANGELOG.md` - tagged milestone history and unreleased changes
- `docs/milestone-2-overview.md` - Milestone 2 scope, process, Definition of Done, and coverage targets
- `docs/milestone-1-overview.md` - updated product brief, MVP scope, process, and Definition of Done
- `docs/BACKLOG.md` - prioritized user stories
- `docs/architecture-diagram.md` - architecture diagram (Mermaid)
- `docs/use-cases.md` - implemented use cases and acceptance outcomes
- `docs/analysis-model.md` - domain entities, rules, states, and data flow
- `docs/api-design.md` - HTTP interface contract and examples
- `docs/component-designs.md` - detailed authentication, grade-entry, and What-If designs
- `docs/wireframes.md` - responsive, multi-screen UX wireframes
- `docs/design-patterns.md` - implemented design patterns and rationale
- `docs/verification-guide.md` - fresh-clone setup and current acceptance checks
- `docs/security.md` - threat model, OWASP Top 10 review, and the implemented security controls
- `docs/quality-checks.md` - Lighthouse, accessibility, responsive, and performance check procedure
- `docs/contributions.md` - team contribution statements for review before submission
- `docs/adr/` - accepted architecture decision records
- `docs/local-database-development.md` - shared Docker PostgreSQL development setup
- `LICENSE` - MIT license

## Setup

### Requirements

- Git
- Node.js 24 or newer, including npm
- Docker Desktop with Docker Compose

Run all commands from the repository root. Docker Desktop must be started manually and report that its engine is running before starting the project database.

### First-time setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create the untracked local environment file:

   PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

   macOS or Linux:

   ```bash
   cp .env.example .env
   ```

3. Replace the example `SESSION_SECRET` in `.env` with a long random value. Generate one with:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   The remaining variables can stay at their example values. `AUTH_RATE_LIMIT_MAX` (default `10`) and `AUTH_RATE_LIMIT_WINDOW_MS` (default `900000`, 15 minutes) control how many login or registration attempts one client IP may make per window; both are optional.

4. Confirm Docker is available, then start the local PostgreSQL container:

   ```bash
   docker --version
   docker compose version
   npm run db:start
   ```

5. Apply all committed database migrations:

   ```bash
   npm run db:migrate
   ```

6. Generate the Prisma client used by the Express server:

   ```bash
   npm run db:generate
   ```

   Prisma migrations update the database schema but do not generate the client in the current Prisma version.

7. Optional: load the demonstration account and sample courses:

   ```bash
   npm run db:seed
   ```

   This creates `demo@example.com` with password `DemoAccount2026!` and the three sample courses from the verification guide. Running it again resets only that account.

8. Start the React and Express development servers:

   ```bash
   npm run dev
   ```

Open `http://localhost:5173`. The React server proxies `/api` requests to the Express server at `http://localhost:3000`.

### Daily startup

After the first setup, the normal workflow is:

```bash
npm run db:start
npm run dev
```

The server workspace automatically regenerates the Prisma client before its development server starts, so the daily workflow does not need a separate generation command.

Stop the development servers with `Ctrl+C`. Use `npm run db:stop` when the local database is no longer needed; normal shutdown preserves its data.

Other root commands:

```bash
npm run build
npm test
npm run test:coverage
npm start
npm run preview
```

`npm run test:coverage` runs the workspace test suites with Vitest's V8 coverage provider and writes ignored coverage output within each workspace. `npm start` runs the compiled server and requires `npm run build` first. `npm start` serves the API and also the built React app at `http://localhost:3000`. `npm run preview` serves the compiled React client at `http://localhost:4173` and proxies `/api` to it. Verify the API at `GET /api/health`; a healthy server returns `{ "status": "ok" }`. `GET /api/ready` also checks the PostgreSQL connection and returns `{ "status": "ready" }` when the database is available.

The database contains users, courses, weighted categories, assignments, and server-side sessions. Registration and login use Argon2id password hashes and sessions stored in PostgreSQL. Follow the [local database development guide](docs/local-database-development.md) for migrations, shutdown, reset, and troubleshooting. Follow the [Milestone 1 verification guide](docs/verification-guide.md) for the exact sample workflow and expected grade calculations.

### Dependency install-script policy

npm blocks dependency install scripts unless the project explicitly approves them. The root `allowScripts` policy approves only the exact locked versions of `@prisma/engines`, `argon2`, `esbuild`, and `prisma`. Their scripts prepare Prisma's engine, build Argon2's native binding, select esbuild's platform binary, and validate Prisma's installation. Keeping these approvals version-pinned makes a fresh install reliable without enabling arbitrary dependency scripts. Review and update the approvals deliberately when upgrading one of these packages.

## Authentication API

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/api/auth/register` | Create an account and begin a session |
| `POST` | `/api/auth/login` | Log in with email and password |
| `POST` | `/api/auth/logout` | End the current session |
| `GET` | `/api/auth/me` | Return the current signed-in user |

Registration and login accept JSON containing `email` and `password`. Passwords must contain 12 to 128 characters. Authentication cookies are HTTP-only, use `SameSite=Lax`, and become secure cookies in production. Set a long, random `SESSION_SECRET` in every deployed environment.

## Course API

All course and category routes require an authenticated session.

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/api/courses` | List the signed-in student's courses |
| `POST` | `/api/courses` | Create a course |
| `GET` | `/api/courses/:courseId` | Read a course, its categories, and their assignments |
| `POST` | `/api/courses/:courseId/what-if` | Project one hypothetical assignment without saving it |
| `PATCH` | `/api/courses/:courseId` | Update a course |
| `DELETE` | `/api/courses/:courseId` | Delete a course and its categories |
| `POST` | `/api/courses/:courseId/categories` | Add a weighted category |
| `PATCH` | `/api/categories/:categoryId` | Update a category |
| `DELETE` | `/api/categories/:categoryId` | Delete a category |

A course can be saved while its category weights total less than 100%. The API rejects any category change that would make the total exceed 100%.

The What-If request accepts `categoryId`, `earnedPoints`, and `possiblePoints`. It returns projected course percentage, letter grade, grade points, cumulative GPA, and graded credit hours. The projection exists only in the response and React state; it never creates or updates an assignment.

## Assignment API

All assignment routes require an authenticated session and only expose assignments belonging to the signed-in student.

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/api/categories/:categoryId/assignments` | List a category's assignments |
| `POST` | `/api/categories/:categoryId/assignments` | Add an assignment to a category |
| `GET` | `/api/assignments/:assignmentId` | Read an assignment |
| `PATCH` | `/api/assignments/:assignmentId` | Update an assignment |
| `DELETE` | `/api/assignments/:assignmentId` | Delete an assignment |

Assignment names are required. Earned points must be zero or greater, possible points must be greater than zero, and both accept up to two decimal places. Earned points may exceed possible points for extra credit. Deleting a category or course also deletes all assignments beneath it.

## Sharing API

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/api/shares` | Report whether the signed-in student has an active sharing link |
| `POST` | `/api/shares` | Create or replace the sharing link and return its token once |
| `DELETE` | `/api/shares` | Revoke the sharing link |
| `GET` | `/api/shared/:token` | Guest view (no login): read-only GPA and course averages for the link's student |

The `/api/shares` routes require an authenticated session. `GET /api/shared/:token` does not: the secret token is the permission. The server hashes the token with SHA-256, looks up the stored hash, and returns `404` if the link is unknown, malformed, or revoked. The response contains only a masked email (for example `d***@example.com`), the cumulative GPA, graded credit hours, and each course's name, term, credit hours, current average, and letter grade. It never includes IDs, assignments, or the token hash. No other method exists on this path, so a guest cannot change data. The React app shows this summary when it is opened at `<origin>/#/share/<token>`.

## Grade calculations

Grade values are calculated when course data is requested; they are not stored separately in the database.

- A category average is `total earned points / total possible points × 100`.
- A current course average is the weighted average of categories containing assignments.
- Categories without assignments are excluded instead of being treated as zero. The remaining graded weights are normalized to 100% for the current average.
- The API returns each graded category's normalized `effectiveWeightPercentage` and its `currentGradeContribution` in percentage points.
- A course without graded assignments has no current average and is excluded from cumulative GPA.
- Cumulative GPA is `sum(grade points × credit hours) / graded credit hours`.

The standard grade-point scale is:

| Current average | Letter | Grade points |
|-----------------|--------|--------------|
| 90% or higher | A | 4.0 |
| 80–89.99% | B | 3.0 |
| 70–79.99% | C | 2.0 |
| 60–69.99% | D | 1.0 |
| Below 60% | F | 0.0 |

Extra credit can raise a course average above 100%, but grade points remain capped at 4.0. Displayed calculations are rounded to two decimal places. Until all work is entered, the interface labels the result as a current grade rather than a final grade.

## Security

- Passwords are hashed with Argon2id, the session id is regenerated at login, and session cookies are HTTP-only and `SameSite=Lax`.
- `POST /api/auth/login` and `POST /api/auth/register` are rate limited per client IP: 10 attempts per 15 minutes by default, then `429 { "error": "Too many attempts. Try again later." }` with `RateLimit-*` headers. Adjust with `AUTH_RATE_LIMIT_MAX` and `AUTH_RATE_LIMIT_WINDOW_MS`.
- Every API response carries the Helmet security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Content-Security-Policy`, `Referrer-Policy: no-referrer`, and others).
- All course, category, and assignment queries are scoped to the signed-in user.

Run `node scripts/security-evidence.mjs http://localhost:3000` against a running server to watch the rate limit trigger, or `npm test --workspace server` for the automated checks. The threat model, OWASP Top 10 review, and before-and-after evidence are in [docs/security.md](docs/security.md).

## Deployment

The app is deployed on [Render](https://render.com) as one Docker container. In production the Express server serves the API under `/api` and also serves the built React app, so the whole app runs at one address and the session cookie works without any cross-site setup.

Files:

- `Dockerfile` - installs packages, builds the client and server, and on startup runs `npm run db:deploy` (applies any new Prisma migrations) and then `npm start`.
- `render.yaml` - a Render Blueprint that creates the `grade-tracker` web service and the `grade-tracker-db` Postgres database, and connects them. `SESSION_SECRET` is generated by Render and `DATABASE_URL` comes from the database, so no secrets are in the repo.

First deploy: in the Render dashboard pick **New > Blueprint**, connect this GitHub repo, and click **Apply**. Render checks `/api/health` to know the new version started.

Continuous deployment: the `deploy` job in `.github/workflows/ci.yml` runs on every push to `main` (a merged pull request). It waits for lint, tests, and build to pass, then calls the Render deploy hook stored in the `RENDER_DEPLOY_HOOK_URL` repository secret (Render service > Settings > Deploy Hook). If the secret is missing, the job skips the deploy.

Run the same container locally:

```bash
docker build -t grade-tracker .
docker compose up -d --wait postgres
docker run --rm -p 3000:3000 \
  -e DATABASE_URL=postgresql://postgres:postgres@host.docker.internal:5432/grade_tracker \
  -e SESSION_SECRET=local-test-secret \
  grade-tracker
```

The image runs with `NODE_ENV=production`, which makes the login cookie HTTPS-only. Over plain `http://localhost` the browser drops that cookie and you can't stay logged in, so add `-e NODE_ENV=development` to the `docker run` command above when testing locally. On Linux, also add `--add-host=host.docker.internal:host-gateway`.

Then open http://localhost:3000.

Note: Render's free plan sleeps the service after 15 minutes without traffic, so the first request after that takes about a minute.

## Branching

`main` is production. Work goes on feature branches and gets merged with a pull request after the CI checks pass. The other team member reviews the pull request when possible (GitHub does not force an approval).

## Definition of Done

A backlog item is Done when:

- [ ] Its acceptance behavior works through the user interface and database
- [ ] Authenticated resources remain private to their owning user
- [ ] The production build and existing checks pass
- [ ] It runs locally using the committed setup instructions
- [ ] New setup steps, environment variables, database migrations, and affected designs are documented
- [ ] The change is committed with a descriptive message and is ready for teammate review

The completed Milestone 1 scope and process are documented in [docs/milestone-1-overview.md](docs/milestone-1-overview.md). Milestone 2 plans and targets are in [docs/milestone-2-overview.md](docs/milestone-2-overview.md), and release history is recorded in the [changelog](CHANGELOG.md).

## License

Grade Tracker is available under the [MIT License](LICENSE).
