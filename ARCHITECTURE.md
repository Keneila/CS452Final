# Menstrual Manager: how the code is organized

The app uses **model-view-presenter**. Storage sits behind a **DAO factory** with **DAO interfaces**.

```
View (src/view)            turns a view model into HTML; never loads or saves
  ↑ view model
Presenter (src/presenter)  one per screen: handles taps, asks services for data, builds the view model
  ↓ calls
Services (src/service)     app rules: accounts, connections, check-ins, content, sessions
Model (src/model)          pure logic: cycle prediction, the "AI" text readers, relationship rules
  ↓ calls
DAO interfaces (src/dao/interfaces)  what storage must do (abstract classes, all methods return Promises)
  ↑ implemented by
DAO factory (src/dao)      createDAOFactory() picks hybrid (each person chooses: this device only, or the beta server), the API only, or localStorage only
```

Only services and `PredictionService` use DAOs. Presenters and views never see storage.

## Running it

The app is served by a small Node server (`server/`) that also reads PostgreSQL. First time only:

```
npm install
docker run --name mm-postgres -e POSTGRES_PASSWORD=devpassword -e POSTGRES_DB=menstrual_manager -p 5432:5432 -v mm-pgdata:/var/lib/postgresql/data -d postgres:17
npm run db:reset        # creates the tables and loads the content
npm run db:reset:test   # the same for a separate test database, so tests never touch your data
```

Then, each time:

```
docker start mm-postgres   # if the database isn't already running
npm start                  # node server/index.js, then open http://localhost:5173
npm test                   # unit tests (Node 18+); database tests are skipped if PostgreSQL is down
npm run seed:sql           # rebuild db/postgres/seed-content.sql after editing content
npm run db:reset           # rebuild the dev database: DELETES ALL ACCOUNTS AND DATA in it
npm run sample-history -- <username>   # development only: ~6 months of made-up check-ins, habits and pain for one account (turns the pain tracker on)
                                       #   --replace to overwrite, --weeks N, --on-period (today is period day 2), --period-soon (period in 3 days)
npm run build:pages    # a copy in dist/pages/ that needs no server (browser-only storage), for GitHub Pages
```

After changing `schema.sql`, run `npm run db:reset` and `npm run db:reset:test`.

Set `DATABASE_URL` (and `TEST_DATABASE_URL`) to use different databases. `devpassword` is for local development only.

In production set `NODE_ENV=production`: the server then refuses to start without `DATABASE_URL` (it never falls back to the development database) and sends the sign-in cookie over https only (`SECURE_COOKIES=0` turns that off; `SECURE_COOKIES=1` turns it on anywhere). Behind a host's proxy, also set `TRUST_PROXY=1`. `npm run sample-history` refuses to run in production.

The font, Figtree, is served from `fonts/` (SIL Open Font License, `fonts/OFL.txt`; `@font-face` rules at the top of `style.css`), not Google Fonts, so opening the app contacts no one else. The phone app ships the same font (`@expo-google-fonts/figtree`, `mobile/ui/Text.js`).

Without the server, `npm run start:static` still works: people who choose "On this device only" never need it, and beta accounts work from their offline copy. To force browser-only storage for everyone, set `STORAGE = 'localStorage'` in `src/dao/createDAOFactory.js`.

## Where to make common changes

| I want to change...                          | Edit                                                        |
|----------------------------------------------|-------------------------------------------------------------|
| Which prediction approach is used, and its numbers | `src/model/prediction/config.js`                     |
| How an approach works (cycle length, habits…) | `src/model/prediction/<step>/<approach>.js`                |
| Expectations from sign-up answers            | `src/model/prediction/startingPoint/answerRules.js`         |
| Which symptoms are expected in which phase   | `src/model/prediction/symptomPatterns.js`                   |
| Library articles, topic pages, phase tips    | `src/data/contentSeed.js`, then `npm run seed:sql`          |
| What each relationship (partner, parent…) sees | `src/model/relationships.js`                              |
| How a check-in note or food note is read     | `src/model/ai/symptomReader.js`, `src/model/ai/foodReader.js` |
| What a screen shows / its layout             | `src/view/<Screen>View.js`                                  |
| What happens when a button is tapped         | `src/presenter/<Screen>Presenter.js` (`actions`)            |
| Where data is stored                         | `src/dao/` (see below)                                      |
| Turn a switched-off feature back on          | `src/features.js`                                           |

### Prediction

Predictions start from the sign-up answers and are refined by logged periods, check-ins and habits. Each step (starting point, cycle length, period length, symptom notes, habit patterns) is one small file, and `src/model/prediction/config.js` picks which one is used and holds every tuning number. See [src/model/prediction/README.md](src/model/prediction/README.md) for how it fits together and how to try new approaches.

The optional **hourly pain tracker** has its own predictor, `PainPredictor` (from `PredictionService.painFrom`).

- **Saving:** entries are saved per half-hour. A second entry in the same half-hour replaces the first; the other half-hour keeps both. Outside the period window, "any day" mode saves one number instead, the day's worst pain, under the day's `peak` key (table `pain_peak` in Postgres). The rules for an entry are in `src/model/pain.js`, and saving goes through `PainService`.
- **Learning:** patterns go by the hour. Unlogged hours are assumed to stay at the last logged level for up to 24 hours (`PainPredictor.timeline`). Periods are lined up by hours since each one started; the start hour is logged with the first day's check-in. The usual pain at each of those hours is learned in `pain/hoursSinceStart.js`, and the screens get calendar days and clock hours: `usualDays`, `usualFor(day)`, `forecast`, `compareDay`, `progress` and `offeredOn`. Patterns show once 2 periods have at least 3 hours logged on at least 2 days (`settings.pain`). A day's worst (`peak`) is not used for the hourly patterns.
- **Setting:** the tracker is off until turned on in Profile (`account.painTracker`). `'period'` shows it once a period is logged as started, through the period and 2 days after; `'any'` shows it every day; null turns it off. `PainPredictor.logKindOn(day, when)` says what a day takes: `'hourly'` in the period window, `'peak'` on other days in `'any'` mode, or null.
- **Screens** (`PainPresenter`, `view/PainView.js`): a floating "Log pain" button on Today, only on days logged by the hour. On other days in `'any'` mode there is no button: the daily check-in asks "What was the peak of your pain today?" once the period question is answered No (`PainPresenter.peakAsked`, saved with the check-in). On an hourly day it opens a sheet with the 0–10 scale (0 on its own row, then 1–5 and 6–10), "When" and what they took. "When" is now by default; "Change" shows phone-alarm style scroll wheels for the day (today and the earlier days of this period), hour, :00 or :30 and AM/PM. A time still to come moves back to now, an hour with something logged has a dot, and the wheel's value is picked once scrolling settles (the scroll listener is in `AppPresenter`). On a peak day (tapped in the month view) the sheet asks only that one question. Insights has a "Pain" tab with two views: By hour (`#/insights/pain`), full-width 24-hour line charts with Mild/Moderate/Severe bands, labels every 6 hours, a Night/Morning/Afternoon/Evening strip and a readout of the tapped hour above the chart; and Month (`#/insights/pain/month`), a calendar of each day's worst pain, colored by band, with period days and hourly days marked. Tapping a day the tracker covers opens the sheet for that day, to back-log it. When the tracker is on, the check-in asks what time the period started on its first day. None of it is shown to close relationships.

Screens only use `CyclePredictor`'s methods (`dayInfo`, `stageOn`, `isPaused`, `isUncertain`, `symptomOutlook`, `habitTip`, `learned`), so changing an approach doesn't affect them. `tests/prediction.test.js` covers each step.

### Health check

`model/healthCheck.js` looks at the last 6 logged periods for things worth mentioning to a doctor: a late period (more than 7 days past the expected start, with a check-in since then saying no period), pain (worst 7+ around 2 or more periods, or rising 3 periods in a row), heavy flow on 3+ days, periods longer than 7 days, cycles outside 21–35 days or more than 9 days apart, and spotting between periods. The thresholds are in `LIMITS`. Periods come from `model/periods.js`, shared with the report, which bridges up to 2 unlogged days inside a period and counts a short spotting-only run as bleeding between periods rather than a new period.

- **Insights > Your patterns** has a "Health check" dropdown, second after the cycle card. Closed, it shows a one-line summary and a badge ("1 to mention", "All typical" or "Not enough yet"); open, it lists every check as Typical, Worth mentioning or Not enough yet.
- **Today** shows one card only when a pattern has *changed* (the latest period or cycle differs from the ones before it), so someone whose periods have always been painful sees it in the list but gets no card. "Not now" stores the change's key (e.g. `flow-heavy:2026-12-01`) in `account.dismissedFlags` (`dismissed_flags` column), so it stays hidden for that period on every device.
- **The report** starts with a "Worth discussing" list of the same items.

It doesn't run while predictions are paused, or for someone you support. `tests/healthCheck.test.js` covers each check.

### Editing period days

Calendar has an "Edit period days" button. In edit mode every past day can be tapped on or off (changes are kept across months until Save or Cancel); Save calls `CheckinService.setPeriodDays`, which only changes the period answer: a day already checked in keeps its symptoms and note (taking the period off clears its flow), and a new day gets a check-in with just the period answer. `tests/periodEdit.test.js` covers it.

### Food and symptom log

`#/report/food`, opened from Profile and from Insights > Your patterns. A printable log of 1, 2 or 3 months, built by `model/foodReport.js` and `ReportPresenter.foodModel`:
- **At a glance:** the most eaten foods, most logged symptoms and pain.
- **Patterns found:** every habit pattern (not just the top 5 in Insights), grouped by food or habit, with the numbers. These come from all of the person's logs.
- **Day by day:** every logged day, oldest first: foods eaten (bold when listed under Worth watching), sleep and exercise, symptoms with their level, the note, and the worst pain.

`tests/foodReport.test.js` covers it.

### Habit log

`#/report/habits`, next to the food and symptom log (the two share one 1, 2 or 3 month range and switch between each other at the top), opened from the same Profile card and Insights link. Built by `model/habitReport.js` and `ReportPresenter.habitModel`:
- **At a glance:** average sleep and its range, nights with 8+ hours, days exercised and minutes, the usual types, and medicines with how many days each.
- **Patterns found:** every sleep, exercise and medicine pattern, worded like the food ones.
- **Week by week:** Monday to Sunday: average sleep, full nights, exercise days and minutes, days with symptoms and average worst pain.
- **Day by day:** sleep (short nights in bold), exercise with minutes and type, medicines, symptoms and the worst pain.

`tests/habitReport.test.js` covers it.

### Report for a doctor

Profile has a "Report for your doctor" card that opens `#/report` (`ReportPresenter`, `view/ReportView.js`). `model/report.js` (`buildReport`) sums up the last 3, 6 or 12 months of the person's own logs: each period's start, cycle length, period length (bridging up to 2 unlogged days between period days), heaviest flow and worst pain; worst pain by day of the period and on other days; what was taken for pain; how often each symptom came up; medicines from daily habits; and background from the sign-up answers. It only counts and averages what was logged, apart from the predictor's expected next start. "Print or save as PDF" opens the browser's print window; `@media print` in `style.css` hides the app around it. Only the account holder sees it. `tests/report.test.js` covers it.

### Content

Content is served by the `ContentDAO`. With the server, it comes from PostgreSQL (`PostgresContentDAO`, through `ApiContentDAO`). Browser-only, `InMemoryContentDAO` reads `src/data/contentSeed.js`. In PostgreSQL the same content lives in tables (`topic`, `library_category`, `article`, `stage`, `stage_tip`, …), filled by `db/postgres/seed-content.sql`, which is generated from the same seed file.

## Where data is kept: this device only, or the beta

Each person tracking their cycle chooses at sign-up (the `storage` step, right after "Who is this account for?"), and can switch later in Profile > "Where your data is kept":

| Choice | Factory | What happens |
|--------|---------|--------------|
| **On this device only** | `LocalStorageDAOFactory` | Everything stays in this browser's localStorage. Nothing is sent to the server: not sign-in (passwords are checked in the browser), not content (the Library comes from `src/data/contentSeed.js`), not even a health check. Works fully offline. No close relationships, no other devices; Profile hides those sections and offers "Join the beta" instead. |
| **Join the beta** | `SyncedDAOFactory` over `ApiDAOFactory` | Kept on the server, presented as helping refine predictions in this beta and letting close relationships connect both ways. Also works offline (below). |

Close relationship (`support`) accounts always use the beta, since they exist to connect.

`HybridDAOFactory` (`src/dao/hybrid/`, the default `STORAGE`) holds both sides and hands services *routing* DAOs that pass each call to the active side, so services are built once and never know which side they use. The active side is the one with someone signed in; with nobody signed in, the side used last (`menstrual-manager-storage` in localStorage), and the beta on a new device. A device-only person's app never starts the beta side at all.

**Signing in** (`HybridSessionDAO`): if the last account used here was device-only, the start screen only checks accounts kept on this device, so a mistyped username never sends a password to the server; "Signing in to a beta account? Sign in online" then checks the server too. Otherwise it checks this device first, then the server. Signing in on one side signs the other side out.

**Switching** (`StorageService`):
- *Join the beta* (`joinBeta`): checks the password on the device, checks the username is free on the server, creates the account there, copies answers, check-ins, habits, hourly pain, food corrections and settings (one day per request, under the server's 200 kb limit), then deletes the device-only copy. If copying fails, the half-made server account is deleted and the device copy is untouched.
- *Keep my data on this device only* (`leaveBeta`, cycle accounts only): needs the server and no unsent offline changes; checks the password, copies everything to the device, then deletes the server account (which ends its connections). A wrong password or failure undoes the device copy.

### Offline use of beta accounts

`SyncedDAOFactory` (`src/dao/sync/`) wraps the server DAOs:

- **Online**, calls go to the server, and every read is also written into an offline copy (`menstrual-manager-offline-v1`: the same Local DAOs, in their own localStorage entry). Changes are made on the server and then in the copy.
- **Offline** (no network, a timeout after 15 s, or 502/503/504), reads come from the copy. Everyday changes (`queued` in `SPECS`: check-ins, habits, hourly pain, answers, food corrections, account settings) go into the copy and an outbox (`menstrual-manager-outbox-v1`) and are sent in order once the server answers. Before any later server call the outbox is sent first, so the server sees changes in order. Changes the server refuses (4xx other than 401/403) are dropped with a console warning; 401/403 keeps them until that account signs in again.
- Anything involving other people or the server's checks (sign-in, connection requests and approvals, sharing choices, invite codes, deleting the account, signing out other devices) throws `OfflineError`, whose message `AppPresenter.run` shows as a toast.
- **Privacy:** signing out wipes the copy and the outbox (the sign-out dialog warns when unsent changes would be lost). Offline, the server session is ended the next time the server can be reached. When the server reports a different person (or nobody) signed in, the copy is wiped before anything is shown, and another person's unsent changes are dropped.
- The app shows a strip at the top while a beta account is offline, and Profile shows how many changes are waiting with a "Try again now" button. It rechecks on the browser's `online` event, when the tab comes back into view, and every 30 seconds.
- **App files:** `sw.js` (a service worker, registered from `src/main.js`, needs https or localhost) keeps the HTML, CSS and JavaScript on the device, network first with a 4-second fallback to the saved copy, so the app opens offline. It never stores `/api` responses: personal data offline is only in the copies above, which signing out clears. After a deploy, bump `CACHE` in `sw.js` to drop old files.

`tests/storageModes.test.js` covers both choices, offline reads and queued changes, sign-out, a second person on the same device, and switching both ways, with an in-memory server that can be switched off.

## Storage

| Interface            | Holds                                        | Browser implementation   |
|----------------------|----------------------------------------------|--------------------------|
| `AccountDAO`         | accounts, usernames, invite codes            | `LocalAccountDAO`        |
| `ProfileDAO`         | sign-up answers                              | `LocalProfileDAO`        |
| `CheckinDAO`         | daily check-ins                              | `LocalCheckinDAO`        |
| `HabitDAO`           | daily habits surveys                         | `LocalHabitDAO`          |
| `PainDAO`            | hourly pain (optional tracker)               | `LocalPainDAO`           |
| `ReminderDAO`        | calendar reminders (switched off, see Future projects) | `LocalReminderDAO` |
| `FoodPreferenceDAO`  | food groups the user corrected               | `LocalFoodPreferenceDAO` |
| `LinkDAO`            | close-relationship connections               | `LocalLinkDAO`           |
| `SessionDAO`         | who is signed in                             | `LocalSessionDAO`        |
| `ContentDAO`         | Library, topics, phase tips                  | `InMemoryContentDAO`     |

`LocalStore` keeps all user data in one localStorage entry (`menstrual-manager-v3`), laid out like the tables in `db/postgres/schema.sql`. Data saved by the first prototype (`cycle-proto-v2`) is moved over automatically the first time the app loads, and its plain-text passwords are replaced with salted PBKDF2 hashes.

### PostgreSQL

A browser can't connect to PostgreSQL directly, so the data goes through a server:

```
browser: ApiDAOFactory ──HTTP /api/...──▶ server/app.js ──▶ PostgresDAOFactory ──SQL──▶ PostgreSQL
```

| Interface    | Server side             | Browser side      | Routes |
|--------------|-------------------------|-------------------|--------|
| `ContentDAO` | `PostgresContentDAO`    | `ApiContentDAO`   | `GET /api/content/topics`, `library`, `stages`, `tip-links` |
| `AccountDAO` | `PostgresAccountDAO`    | `ApiAccountDAO`   | `POST /api/accounts` (sign-up), `GET`/`PATCH`/`DELETE /api/accounts/:id` (delete needs the password), `GET /api/invite-codes/:code`, `GET /api/usernames/:u` |
| `SessionDAO` | `server/sessions.js`    | `ApiSessionDAO`   | `GET`/`POST`/`DELETE /api/session`, `DELETE /api/session/others` |
| `ProfileDAO` | `PostgresProfileDAO`    | `ApiProfileDAO`   | `GET`/`PUT /api/profiles/:id` |
| `LinkDAO`    | `PostgresLinkDAO`       | `ApiLinkDAO`      | `GET /api/links?owner=` or `?supporter=`, `POST /api/links`, `GET`/`PATCH`/`DELETE /api/links/:owner/:supporter` |
| `CheckinDAO` | `PostgresCheckinDAO`    | `ApiCheckinDAO`   | `GET`/`PUT /api/checkins/:id` (all days; `PUT` replaces them), `GET`/`PUT /api/checkins/:id/:day` |
| `HabitDAO`   | `PostgresHabitDAO`      | `ApiHabitDAO`     | `GET`/`PUT /api/habits/:id` (all days; `PUT` replaces them), `GET`/`PUT /api/habits/:id/:day` |
| `PainDAO`    | `PostgresPainDAO`       | `ApiPainDAO`      | `GET`/`PUT /api/pain/:id` (all days; `PUT` replaces them), `GET`/`PUT /api/pain/:id/:day` (the hour grid), `PUT`/`DELETE /api/pain/:id/:day/:slot` (one half-hour, e.g. `9:30`, or `peak` for the day's worst) |
| `SharedViewDAO` | `ComposedSharedViewDAO` (built from the DAOs above) | `ApiSharedViewDAO` | `GET /api/shared/:ownerId` (approved supporters only) |
| `FoodPreferenceDAO` | `PostgresFoodPreferenceDAO` | `ApiFoodPreferenceDAO` | `GET /api/food-preferences/:id`, `PUT`/`DELETE /api/food-preferences/:id/:food` |
| `ReminderDAO` | not moved (feature switched off) | `LocalReminderDAO` (localStorage) | none |

The browser Api DAOs are in `src/dao/api/`; the routes are in `server/routes/people.js` (accounts, sign-in, answers, connections) `server/routes/checkins.js`, `server/routes/habits.js`, `server/routes/pain.js` and `server/routes/foodPreferences.js`.

#### Sign-in and permissions

- Sign-in is by **username** and password. Passwords are hashed (PBKDF2-SHA-256 with 600,000 rounds, `src/util/passwords.js`) and checked on the server only; no route ever returns a hash. Stored hashes record their rounds (`pbkdf2$600000$...`); older ones still work and are re-hashed at the next sign-in.
- New passwords need at least 8 characters, can't be the username, and can't be one of the most common passwords (`passwordProblem`, used by the sign-up screen and the server).
- Wrong passwords are limited (`server/limits.js`): 5 per username (or per account, for the delete-account check) and 30 per network address in 15 minutes; after that the server answers `429` with a "wait N minutes" message until the window ends. The counts are in memory, so they reset when the server restarts. Behind a host's proxy, set `TRUST_PROXY=1` so each visitor's address is seen.
- Profile > Signed-in devices > "Sign out on other devices" ends every other session of the account (`DELETE /api/session/others`).
- Signing in (or signing up) sets an `mm_session` cookie: HttpOnly (page scripts can't read it), SameSite=Lax, 30 days. The `session` table keeps only the SHA-256 of the token. Signing out deletes the row.
- Changes must be sent as JSON (`415` otherwise), which together with SameSite stops other sites from acting as a signed-in person.
- The server decides what each person may see (`server/routes/people.js`):
  - your own account and answers: only you
  - someone else's name: only people you have a connection or request with
  - your sign-up answers, check-ins, habits, hourly pain and food preferences: only you, even for approved supporters
  - hourly pain is never used for what supporters see either: their summary comes from check-ins only
  - approved supporters get a **summary** instead (`GET /api/shared/:ownerId`, built by `src/model/sharing.js`); see below
  - a connection: only its two people; the owner approves or declines, the supporter can only mark an answer as seen
- There is no "delete everyone" route. To start over in development, run `npm run db:reset`.
- **Your data** (Profile): "Save a copy of my data" saves everything stored about you (`DataService.exportData`; no password hash or internal ids) as one file, locked with a passphrase by default (`BackupService.saveCopy`, `src/util/backupCrypto.js`: PBKDF2-SHA-256 with 200,000 rounds, recorded in the file, then AES-256-GCM, which also detects any change to the file). Passphrases need 10+ characters and can't be a common password. A plain, readable file is still offered, with a warning. "Delete my account" asks for the password again; the server deletes the account row and the tables cascade, removing answers, check-ins, habits, hourly pain, food preferences, connections and sign-in sessions.
- **Set up from a saved copy** (start screen; `RestorePresenter`, `view/RestoreView.js`): choose the file (read on the device), enter its passphrase, check what's in it, choose where to keep the data, a username and a new password (copies have no password). `model/backup.js` checks the whole file first with the server's own rules (`model/records.js`, `model/pain.js`), so an edited or damaged file is refused before anything is saved; if saving fails part way, the new account is deleted again. Connections aren't restored (they belong to the other person too). The phone app reads the file with the system file picker and does the same steps; its AES comes from the phone's native crypto through `mobile/ui/core/polyfills.js`. `tests/backup.test.js` covers both kinds of file, wrong passphrases, edited files, and restoring on this device and into the beta.

#### What close relationships see

Supporters' screens are built from a summary, never from the person's data. The summary is made where the data is (on the server, or in the browser in localStorage mode) by `buildSharedSummary` in `src/model/sharing.js`, and holds only:

- the latest period start, average cycle and period length, whether dates are rough, whether predictions are paused (not why), and whether the fertile window may be shown
- `likely`: shared symptoms expected on each day **from today on** (60 days), only for relationships whose view includes "how they might feel" (`relationships.js`)

How `likely` is worked out (`src/model/prediction/sharedSymptoms/repeatedInCycles.js`, numbers in `config.js` under `settings.shared`):

- a logged symptom counts only if it was logged around that cycle day in at least 2 different cycles, so a single check-in never shows
- usual symptoms from sign-up are added for the stages research ties them to
- only symptoms the person shares **with that connection**. Each connection has its own list (`support_link.shared_symptoms`), chosen on the request before tapping Approve (on the Today banner or in Profile) and changeable later under each person in Profile > Close relationships. The list starts from "Symptoms new connections may see coming" (`account.shared_symptoms`): the usual physical symptoms on, mood and symptoms the person typed in off. Every mood (sad, irritable...) is shared only as "Mood changes". Supporters can't see or change these lists; the server leaves them out of the connection it sends a supporter
- screens word it softly ("Based on past cycles, Jane may notice cramps."), with no counts, and past days show only the general phase text

The supporter's browser builds a `SharedCyclePredictor` from the summary, so screens call the same methods as for the person's own view.

`ApiDAOFactory` extends `LocalStorageDAOFactory`, so any DAO not moved yet still uses localStorage. To move one:

1. Write `src/dao/postgres/Postgres<Name>DAO.js` (extends the interface, runs SQL) and return it from `PostgresDAOFactory`.
2. Add its routes (in `server/routes/`), checking `req.me` for who may read or change each row.
3. Write `src/dao/api/Api<Name>DAO.js` (calls the routes) and override its getter in `ApiDAOFactory`.
4. Add a test to `tests/postgres.test.js`, including one where a second browser is refused. Services, presenters and views stay the same.

## Phone app (mobile/)

An Expo (React Native) app that reuses `src/` for everything except the screens: model, prediction, services, DAOs and presenters. See [mobile/README.md](mobile/README.md) for running it.

- **Presenters are shared.** Each screen's presenter has `model(ctx)`, which builds the screen's data, and `present(ctx)`, which turns it into HTML for the website. The phone's React screens render `model(ctx)` and run the same `actions`. Presenters never touch the browser directly: they call `app.go(route)`, `app.saveFile(name, text)`, `app.copyText(text)`, `app.focusId(id)` and check `app.root` before using the DOM. `AppPresenter` implements these for the website, `mobile/ui/core/MobileApp.js` for the phone. Form submits take their values as arguments (`submitSignin(where, username, pw)`, `submitDelete(pw)`, ...) and read the page only when called without them (`field()` in `presenter/shared.js`).
- **Storage** is `HybridDAOFactory` over an encrypted, localStorage-shaped store (`mobile/ui/core/secureStorage.js`), so device-only accounts and the offline copy of beta accounts are encrypted on the phone with a key that never leaves it.
- `tests/mobileFlow.test.js` runs the presenters through `AppHost` (the phone's app object without Expo code), so changing a presenter in a way that would break the phone fails `npm test`.
- The phone has every screen the website has. Library and Insights are stacks inside their tabs (`mobile/app/(tabs)/library`, `insights`), and the reports open over the tabs (`mobile/app/report/[kind].js`). Website routes map to phone screens in `openRoute` (`mobile/app/_layout.js`); Insights keeps its view in `app.ui.insRoute`.
- Shared models: `InsightsPresenter.model(ctx, route)` (the Pain tab as data: `PainPresenter.insightsData`), `PainPresenter.sheetModel()` / `settingModel()` / `fabShown()`, `LibraryPresenter.model(ctx, route)`, and `ReportPresenter.model` / `foodModel` / `habitModel`. The report views also export the report alone (`reportArticle`, `foodReportArticle`, `habitReportArticle`); `src/view/reportStyles.js` wraps one in a printable document for the phone.

## Future projects

These are kept in the code but switched off with `FEATURES.calendar = false` in `src/features.js`. With it off, the sign-up has no calendar step, Profile has no Calendar line, the Calendar and Insights screens show no events or event tips, and there is no "Add a reminder" button. Setting it to `true` brings all of that back as it was. The `calendar_connected` column and the `reminder` table stay in the schema, unused.

**Calendar.** Today the "connection" is simulated: `CalendarService` makes up four events relative to today. A real version could read Google Calendar read-only, without writing anything back:

- Sign in with Google in the browser and ask only for `calendar.events.readonly` (or `calendar.freebusy`, which gives busy times without titles). Keep the events in memory instead of storing them.
- Needs a Google Cloud project, an OAuth client ID and a consent screen; testing mode allows up to 100 listed testers.
- Other options: paste the calendar's secret iCal address (read by the server; the address must be kept secret), or upload an exported `.ics` file.
- Google sees which app was approved, so register it under a neutral name.

**Reminders.** Today "Add a reminder" only saves an on/off mark for a date; nothing reminds anyone. Before building it, decide:

1. What a reminder is attached to: an event, a day, or something like "2 days before my period".
2. When it fires, and how it reaches the person (in-app note, browser push notification, email).
3. What it says, and whether it updates when the prediction changes.
4. Whether it needs a calendar at all, and whether supporters can get reminders too.

Note: the sample events move forward one day every day, but reminder marks stay on their date, so marks and events drift apart. A real version needs events with fixed dates.

