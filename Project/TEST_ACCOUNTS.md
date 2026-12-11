# Demo test accounts

Accounts now live in PostgreSQL and you sign in with a **username** and password. The old demo
accounts (Jane Doe, Maria Cruz, Ana Park, Sam Lee) were only ever in one browser's localStorage, so
they don't exist in the database. Create new ones from "Create an account" and list them here.

| Username | Name | Type | Password | Notes |
|----------|------|------|----------|-------|
| demo.maya  | Maya Lopez  | cycle   | demo-pass-1 | On her period (started yesterday). About 8 weeks of check-ins, habits and hourly pain; pain patterns are ready. Tracker: period days. Connected to Sam as her partner. |
| demo.priya | Priya Shah  | cycle   | demo-pass-1 | Between periods (30-day cycle). About 8 weeks of history. Tracker: any day, so "Log pain" shows every day. |
| demo.ellie | Ellie Chen  | cycle   | demo-pass-1 | New to the tracker: period started yesterday around 9 AM, a few hours of pain logged. Shows the "still learning" state. |
| demo.sam   | Sam Rivera  | support | demo-pass-1 | Maya's partner. Sees her estimated cycle, never her check-ins or hourly pain. |

Check-ins, habits and food groups you corrected by hand are saved in the database, so they follow
you to any browser you sign in on. An approved supporter sees your check-ins but never your habits
or food preferences. Calendar and reminders are switched off for now (see "Future projects" in
ARCHITECTURE.md).

To start over, run `npm run db:reset`. It deletes every account and everything they saved in the
dev database. The app itself no longer has a "delete all accounts" button.

To give a test account some history, sign up normally, then run
`npm run sample-history -- <username>`. It adds about 8 weeks of made-up check-ins and habits based
on that account's answers (add `--replace` if the account already has check-ins). This used to be a
"Load sample history" choice at sign-up; it's now a developer command so real users never see it.
