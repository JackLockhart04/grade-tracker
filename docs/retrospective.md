# Semester Retrospective

Jack Lockhart and Emanuel Melvin, November 30, 2026

This looks back at Grade Tracker from Milestone 0 (September 2) to Milestone 3 (November 30). Dates and numbers come from the git history, the pull requests, and [metrics.md](metrics.md).

## What went well

- **The base app came together fast.** Milestone 1 was built on September 29 in about 27 commits and four pull requests: authentication, courses, weighted categories, assignments, and GPA. The design choices from the ADRs (React, Express, Prisma, PostgreSQL) held up all semester, and we never had to rewrite a layer.
- **The grade math stayed well tested.** `calculations.ts` has been at 98.18% line coverage since Milestone 2. It is the part where a bug would hurt a student the most.
- **Security was treated as a real feature.** Milestone 2 added rate limiting, Helmet headers, a threat model, and an OWASP review with before-and-after evidence. US-06 stores only hashes of sharing tokens.
- **Milestone 3 closed the gaps from Milestone 2.** ESLint, CI, the PR template, the risk register, and the metrics baseline went in on November 29 and 30. Coverage went from about 45% to about 77% in both workspaces, and the app went live on Render as one Docker container.
- **Splitting work by area worked.** Jack mostly owned features, tests, and tooling. Emanuel mostly owned security, QA, deployment, and the reports. Each person could finish an area end to end without waiting on the other.

## What did not go well

- **We worked in bursts.** Almost all commits landed on four days: September 2-3, September 29, November 2, and November 29-30. There was little steady work between milestones.
- **Milestone 2 missed its own targets.** Client and server coverage stayed near 45% against a 70% target, and US-06 and US-07 were pushed to Milestone 3.
- **Milestone 3 was a last-minute crunch.** Linting, CI, coverage, the audit fixes, US-06, and deployment were all done in the last two days. US-07 was still being built on the final day.
- **Code review was thin.** Most pull requests were merged within a few minutes of being opened. Only PRs #6 and #8 have a recorded GitHub approval, even though the README says every PR needs one.
- **Free tiers add limits.** The Render web service sleeps after 15 minutes idle, and the free database expires on about December 30, 2026. Some Prisma audit advisories also stayed open because the only automatic fix is a breaking downgrade.

## What we would change

- Set up CI, linting, and coverage reporting in Milestone 1 instead of Milestone 3, so every pull request is checked from the start.
- Deploy early, even a bare version, so deployment problems show up weeks before the deadline instead of on the last day.
- Turn on branch protection that requires one approval and a passing CI check before merging.
- Plan small weekly tasks between milestones instead of large bursts right before each deadline.
- Write coverage targets only when there is time set aside to meet them.

## Each member's view

- **Jack:** most of the feature and test work landed on him, often in one long session before a deadline. CI and the PR template helped, but they came late enough that most of the semester's code was never checked by them.
- **Emanuel:** his work (security, QA, deployment, reports) depended on features being finished first, so it was squeezed into the end of each milestone. Deploying on the last day left no room to fix anything that went wrong.

Both members should read and approve this section before submission.

## Lessons learned

- Tests are much cheaper to write while building a feature than all at once at the end.
- A short PR with a clear verification list is easier to review than a big one, but it still has to actually be reviewed.
- Serving the client and API from one origin avoided cookie and CORS problems in production.
- Recording metrics, AI use, and decisions as we went made the final report easier to write and more accurate.
- Free hosting is fine for a class demo, but its limits (sleep, database expiry, no backups) have to be written down so nobody is surprised.
