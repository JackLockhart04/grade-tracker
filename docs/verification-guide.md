# Grade Tracker Setup and Verification Guide

This guide gives a teaching assistant or teammate a repeatable way to run and verify the current application, including the original workflow, the US-05 What-If calculator, and US-06 sharing-link management. The full check below creates its data through the interface. For a quick look, `npm run db:seed` loads `demo@example.com` (password `DemoAccount2026!`) with the same three courses already entered; that account should show Software Engineering at 86.25% (B), Databases at 110.00% (A), History with no grade, and a cumulative GPA of 3.25.

## 1. Required software

- Git
- Node.js 24 or newer with npm
- Docker Desktop with Docker Compose
- A current desktop browser such as Chrome, Edge, or Firefox

Docker Desktop must be started manually. Wait until it reports that the Docker engine is running.

## 2. Fresh-clone setup

Run from a terminal:

```bash
git clone https://github.com/JackLockhart04/grade-tracker.git
cd grade-tracker
npm install
```

Create the local environment file.

PowerShell:

```powershell
Copy-Item .env.example .env
```

macOS or Linux:

```bash
cp .env.example .env
```

Generate a local session secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste that value after `SESSION_SECRET=` in `.env`. Keep the existing local `DATABASE_URL`, `NODE_ENV`, and `PORT` values.

Confirm Docker and start PostgreSQL:

```bash
docker --version
docker compose version
npm run db:start
npm run db:migrate
npm run db:generate
```

Expected results:

- `npm run db:start` reports that the `postgres` service is healthy.
- `npm run db:migrate` reports that the database schema is up to date after applying any pending committed migrations.
- `npm run db:generate` creates the Prisma client required by the Express server.

## 3. Build and automated smoke checks

```bash
npm run build
npm test
npm run test:coverage
```

Expected results:

- The React client and Express server compile successfully.
- The server suites pass all 109 tests, including guest-link, sharing-link authentication, hashing, status, and revocation checks.
- The client suites pass all 39 tests, including the guest summary page, sharing controls and What-If stale-response and non-persistence behavior.
- Coverage reports are written to ignored `client/coverage` and `server/coverage` folders, and `server/src/grades/calculations.ts` reports at least 90% line coverage.

## 4. Start and verify the services

Start both development servers:

```bash
npm run dev
```

Keep this command running. Verify these addresses:

| Address | Expected result |
|---------|-----------------|
| `http://localhost:5173` | Grade Tracker authentication screen |
| `http://localhost:3000/api/health` | `{ "status": "ok" }` |
| `http://localhost:3000/api/ready` | `{ "status": "ready" }` |

If readiness reports `503`, check Docker and the database troubleshooting steps in [local-database-development.md](local-database-development.md).

## 5. Verify authentication

Register this disposable local account through the browser:

| Field | Sample value |
|-------|--------------|
| Email | `ta.milestone1@example.com` |
| Password | `Milestone1Demo!` |

Verify:

1. Registration opens the course dashboard.
2. Log out, then attempt an incorrect password. The application displays a generic invalid-credentials error.
3. Log in with the sample password.
4. Refresh the browser. The authenticated session and saved data remain available.

## 6. Verify course, category, and assignment management

### Course A: Software Engineering

Create this course:

| Field | Value |
|-------|-------|
| Course name | `Software Engineering` |
| Term | `Fall 2026` |
| Credit hours | `3` |

Add these categories:

| Category | Weight |
|----------|--------|
| Homework | 30% |
| Exams | 50% |
| Projects | 20% |

The course should report a 100% category configuration.

Add these assignments:

| Category | Assignment | Earned | Possible | Expected category average |
|----------|------------|--------|----------|---------------------------|
| Homework | Homework 1 | 8 | 10 | 80.00% |
| Exams | Exam 1 | 90 | 100 | 90.00% |

Leave Projects empty. Verify the course displays:

- Homework current-grade share: 37.50%.
- Homework contribution: 30.00 percentage points.
- Exams current-grade share: 62.50%.
- Exams contribution: 56.25 percentage points.
- Projects: no grade and no contribution.
- Current course average: **86.25%**.
- Letter grade: **B**.
- Dashboard GPA with only this graded course: **3.00**, based on 3 graded credit hours.

The calculation is:

```text
(80 x 30 + 90 x 50) / (30 + 50) = 86.25
```

The empty Projects category is excluded rather than treated as zero.

### Course B: Databases

Create a second course:

| Field | Value |
|-------|-------|
| Course name | `Databases` |
| Term | `Fall 2026` |
| Credit hours | `1` |

Add one category named `Labs` at 100%. Add `Bonus Lab` with 110 earned points out of 100 possible points.

Verify:

- Databases average: **110.00%**.
- Letter grade: **A**.
- Grade points remain capped at **4.0**.
- Cumulative GPA becomes **3.25**, based on 4 graded credit hours.

```text
((3.0 x 3 credits) + (4.0 x 1 credit)) / 4 credits = 3.25
```

### Course C: History

Create `History`, `Fall 2026`, with 4 credit hours, but do not add an assignment.

Verify:

- History displays “No grade yet.”
- The cumulative GPA remains **3.25**.
- Graded credit hours remain **4**, because ungraded courses are excluded.

## 7. Verify automatic recalculation and CRUD

1. Edit Homework 1 from 8/10 to 10/10.
2. Confirm Software Engineering updates immediately to **93.75%**, letter **A**.
3. Confirm cumulative GPA updates to **4.00**.
4. Edit an assignment name and confirm the new name remains after a browser refresh.
5. Add a temporary assignment, delete it, and confirm it disappears.
6. Add a temporary category containing an assignment, delete the category, and confirm its assignments disappear with it.

The updated Software Engineering calculation is:

```text
(100 x 30 + 90 x 50) / (30 + 50) = 93.75
```

## 8. Verify the What-If calculator

1. Open Software Engineering and find the What-If calculator.
2. Select Homework and enter 92 earned points out of 100 possible points.
3. Calculate the projection and confirm it shows a projected course grade of **91.02%**, letter **A**, and projected cumulative GPA **4.00** after the real Homework edit in Section 7.
4. Confirm the result is labeled as a projection and states that nothing is saved.
5. Select Clear and confirm the projected values disappear.
6. Calculate the same projection again, return to the course list, and reopen the course.
7. Confirm the projection is gone and no hypothetical assignment appears in Homework.
8. Change a real assignment or category and confirm any displayed projection is cleared.
9. Resize to a phone-width viewport and confirm the calculator fields and results stack without page-level horizontal scrolling.

## 9. Verify sharing-link management

1. From the dashboard, select **Share access** and confirm sharing is initially inactive.
2. Select **Create sharing link** and confirm a complete secret URL appears.
3. Copy the link, then close and reopen the sharing panel. Confirm the application reports that sharing is active without redisplaying the secret.
4. Select **Replace sharing link** and confirm a different URL appears. The previous token is no longer stored.
5. Select **Revoke sharing** and confirm sharing returns to the inactive state.
6. Optionally inspect `share_links` in PostgreSQL and confirm it contains a 64-character token hash, never the token shown in the browser.

### Guest view of a sharing link (US-07)

1. Create a sharing link as above and copy it.
2. Open it in a private/incognito window (no session). Confirm the **Shared grade summary** page shows a masked email such as `d***@example.com`, the cumulative GPA, and a table of courses with term, credit hours, current average, and letter grade, with no buttons or form fields.
3. In that private window, open `/api/courses` and confirm it returns `401`. The link only grants the summary.
4. Back in the student's window, select **Revoke sharing**, then reload the guest window. Confirm it says the link is invalid or has been revoked.

With curl, `curl -i <origin>/api/shared/<token>` with no cookies returns the JSON summary while the link is active and `404` after it is revoked; `POST`, `PATCH`, or `DELETE` to the same path never changes data.

## 10. Verify the security control

The API limits each client IP to 10 login attempts and 10 registration attempts per 15 minutes and sends Helmet security headers on every response.

1. With `npm run dev` still running, open a second terminal at the repository root and run:

   ```bash
   node scripts/security-evidence.mjs http://localhost:3000
   ```

2. Confirm the table shows attempts 1-10 with status `401` and `RateLimit-Remaining` counting down from 9 to 0, then attempts 11 and 12 with status `429` and the body `{"error":"Too many attempts. Try again later."}`.
3. Try to log in through the browser with any password. The form should show the "Too many attempts" message until the window expires or the server restarts.
4. Run `curl -i http://localhost:3000/api/health` and confirm the response includes `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and `Content-Security-Policy`.
5. Restart the server (`Ctrl+C`, then `npm run dev`) to clear the in-memory counter before continuing.

Registration and login each keep their own counter, so a blocked login does not block registration of a new account. The recorded before-and-after outputs are in `docs/evidence/milestone-2/`, and `docs/security.md` explains the threat model and the controls.

## 11. Verify privacy between users

1. Log out of the demonstration account.
2. Register `ta.second@example.com` with a different valid password.
3. Confirm the new account has an empty dashboard and cannot see the first account's courses.
4. Log out and return to the first account to confirm its data remains unchanged.

## 12. Verify persistence and responsive behavior

1. Stop `npm run dev` with `Ctrl+C`.
2. Start it again with `npm run dev`.
3. Log in and confirm the courses, categories, assignments, and calculations remain.
4. Resize the browser to a phone-width viewport.
5. Confirm forms and cards stack vertically and the grade-breakdown table scrolls horizontally.
6. Use the keyboard to tab through forms and buttons; focus should remain visible and every input should have a readable label.

Run and record the more complete Lighthouse, accessibility, zoom, and performance procedure in [quality-checks.md](quality-checks.md) against the final Milestone 3 commit.

## 13. Stop the local environment

Stop the development servers with `Ctrl+C`, then stop PostgreSQL:

```bash
npm run db:stop
```

Normal shutdown preserves the local demonstration data. Database reset instructions are in [local-database-development.md](local-database-development.md).

## Verification checklist

- [ ] Fresh dependencies install successfully.
- [ ] PostgreSQL becomes healthy and migrations apply.
- [ ] Production build succeeds.
- [ ] Automated health, calculation, and What-If route tests pass.
- [ ] Registration, logout, failed login, and valid login work.
- [ ] Course/category/assignment create, edit, and delete work.
- [ ] Course averages and contribution breakdown match the expected values.
- [ ] Extra credit is supported and grade points remain capped at 4.0.
- [ ] Cumulative GPA is weighted by graded credit hours.
- [ ] A What-If score updates projected course grade and GPA without saving an assignment.
- [ ] Clearing, leaving, refreshing, or changing real course data discards the projection.
- [ ] A student can create, replace, copy, and revoke a secret sharing link.
- [ ] Only a token hash is stored, and reopening the sharing panel does not reveal the token.
- [ ] A guest link shows the read-only summary without logging in and stops working after revoke.
- [ ] The eleventh login attempt returns `429` and `/api/health` carries the security headers.
- [ ] A second user cannot see the first user's data.
- [ ] Data persists after restarting the application.
- [ ] The interface remains usable at a phone-width viewport and by keyboard.
- [ ] Lighthouse and manual accessibility/performance checks are recorded for the final commit.
