# Menstrual Manager: failover, scaling, performance, authentication and concurrency

How the app works today:
- **Website:** plain JavaScript, built as model-view-presenter (MVP) with a factory that picks how data is stored (a data access object, or DAO, factory).
- **Phone app:** built with Expo / React Native. It reuses the website's model, service and DAO code.
- **Server:** one Node.js/Express server.
- **Database:** one PostgreSQL 17 database running in Docker.

Each person chooses where their data is kept:
- **"On this device only":** nothing is sent to the server.
- **"Join the beta":** data is kept on the server, with an offline copy on the device.

The sections below describe what is built. Where something would need to change for real production use, it says so.

## Failover strategy

There is one server and one database, so the backend has no automatic failover. The app handles failure on the client side instead, so a server or network outage doesn't stop people from logging.

- **The app's files work offline.** A service worker (`sw.js`) keeps the HTML, CSS, JavaScript and fonts on the device. It tries the network first, then uses the saved copy if the network fails or takes more than 4 seconds. It never stores `/api` responses.
- **Beta accounts keep working offline.** This is handled by `src/dao/sync/SyncedDAOFactory.js`.
  - Each read is copied into an offline copy on the device.
  - If the server can't be reached, reads come from that copy. Everyday changes are saved to the copy and to an *outbox*. These include check-ins, habits, pain entries, sign-up answers, food-group fixes and settings.
  - When the server answers again, the outbox is sent in order.
  - These errors count as "server unreachable": no network, 502/503/504 from a proxy, or a 15-second timeout (`src/dao/api/http.js`).
- **Some actions only work online.** These are sign-in, connection requests and approvals, invite codes and deleting the account. They need the server's checks, or they change what someone else sees. They fail with a clear "you're offline" message instead of being queued.
- **Device-only accounts** never contact the server, so a server outage doesn't affect them.
- **Data safety:**
  - Multi-row writes run in a database transaction (`src/dao/postgres/transaction.js`), so a crash never leaves a day half-saved.
  - Foreign keys with `ON DELETE CASCADE` mean deleting an account leaves no orphaned rows.
  - People can export an encrypted saved copy of their data and set up a new device from it. Encryption is AES-GCM with a key derived from a passphrase.
- **On startup and shutdown,** the server refuses to start if it can't reach PostgreSQL, and it closes cleanly on SIGINT/SIGTERM (it finishes open requests, then closes the pool).

**What production would add:**
- A managed PostgreSQL with a hot standby (streaming replication) and automatic promotion.
- Point-in-time recovery backups.
- Two or more app servers behind a load balancer that checks the existing `GET /api/health` route.

The app servers keep no state in memory except the wrong-password counter (see Scaling). That means a failed server can be replaced without anyone losing their session.

## Scaling

- **Stateless app servers.** Sessions are stored in PostgreSQL (the `session` table), not in server memory, so more Express servers can be added behind a load balancer. The one exception is the wrong-password limiter (`server/limits.js`), which counts in memory per process. With several servers it would move to Redis or the database. The code comment already says this.
- **Database connections.** Each server uses a `pg` pool of up to 10 connections (`server/db.js`), which keeps a burst of traffic from opening too many connections to PostgreSQL.
- **Much of the work runs on the user's device.**
  - Cycle predictions, phases, habit and pain patterns and health flags are calculated on the device (`src/model/prediction`). They aren't stored or calculated on the server.
  - The "AI" note readers also run on the device.

  So the server mostly stores and returns rows, and its load grows slowly as users are added.
- **Device-only users** put no load on the server at all.
- **Content** (library, topics, tips) is the same for everyone. It is sent with `Cache-Control: public, max-age=300`, so browsers or a CDN can serve it.
- **Data is split by account.** Every user-data table is keyed by `account_id` (daily tables by `(account_id, day)`). This would make it straightforward to split the data across database servers (sharding) or to read from replicas later.
- **Not needed yet:** read replicas, a CDN for the static files, and a cache like Redis.

## Performance

- **Indexes.** Lookups use primary keys that start with `account_id`, for example `(account_id, day)` and `(account_id, day, hour, minute)`. Extra indexes cover the other common lookups: `support_link(supporter_id)` and `session(account_id)`. Unique constraints on `username` and `invite_code` also act as indexes.
- **Fewer requests.**
  - The page and the API are served from the same address, so the browser makes no extra cross-origin (CORS) checks before each request.
  - Content is cached for 5 minutes.
  - The service worker serves app files from the device when the network is slow.
  - The offline copy lets the app show screens without waiting on the network.
- **Bounded work per request.**
  - JSON bodies are limited to 200 KB.
  - Requests time out after 15 seconds and fall back to offline mode, so one hanging request doesn't freeze the app.
  - Expired sessions are cleared when the server starts.
- **Deliberately slow password hashing.** PBKDF2 with 600,000 rounds makes each sign-in cost some CPU time on purpose, which protects passwords if the database leaks.
  - On the phone, PBKDF2 runs as plain JavaScript, so device-only phone accounts use 50,000 rounds. There the hash is also stored inside encrypted storage whose key never leaves the phone.
  - Older hashes are upgraded automatically at the next sign-in (`needsRehash`).
- **Fonts** are self-hosted woff2 files, with no third-party request.

## Authentication

- **Usernames and passwords.** Each person signs in with a unique username. There is no account picker, which keeps it private which accounts exist on the device.
  - Passwords are hashed with salted PBKDF2-SHA-256 at 600,000 rounds, following OWASP's guidance (`src/util/passwords.js`).
  - Hashes are stored as `pbkdf2$<rounds>$<hex>`, so the number of rounds can go up later without locking anyone out.
  - New passwords must be 8–200 characters, can't match the username, and can't be one of the most common passwords.
- **Sessions.**
  - After sign-in, the server creates a random 32-byte token and sends it in an `HttpOnly` cookie with `SameSite=Lax`, which page scripts can't read. In production the cookie is also `Secure` (sent over HTTPS only).
  - The database stores only the token's SHA-256 hash, so a leaked `session` table can't be used to sign in.
  - Sessions last 30 days, and "sign out other devices" deletes the account's other sessions (`server/sessions.js`).
- **Brute-force protection.** A username is locked for 15 minutes after 5 wrong passwords. One network address is locked after 30 wrong passwords across all usernames. The same limits apply when deleting an account, which needs the password.
- **Cross-site request protection.** Every change must be sent as JSON (`415` otherwise). Combined with the `SameSite` cookie, this stops other websites from making changes as a signed-in person.
- **Authorization runs on the server**, in every route (`server/routes/*.js`):
  - Check-ins, habits, pain entries, food preferences and sign-up answers can be read and changed only by their owner (`403` otherwise).
  - Close relationships never get raw entries. They get a summary written by the server, and only after the owner approves them and chooses which symptoms to share.
  - Pain data is never shared.
  - Only the person who received a request can answer it.
- **Device-only accounts** sign in on the device only, and their password is never sent to the server.
  - On the phone, data is encrypted with AES-GCM, with the key kept in the phone's secure storage for this device only.
  - An optional app lock (Face ID, fingerprint or passcode) can be turned on in Profile.
- **Production settings.** The server won't start in production without a real `DATABASE_URL`. `TRUST_PROXY` lets the attempt limits see each visitor's real address behind a hosting proxy.

## Concurrency

- **Database transactions.** Writes that touch several rows run in a single transaction:
  - saving a day's check-in and its symptoms
  - saving a day's habits and its foods
  - replacing pain entries
  - replacing all of an account's records

  Another request never sees a half-written day, and a failure rolls back cleanly.
- **Upserts instead of read-then-write.** Single-row writes use `INSERT ... ON CONFLICT DO UPDATE`, so two saves arriving at the same moment can't both insert and fail. Examples: pain per half-hour, daily pain peaks, food-group fixes and sign-up answers.
- **Unique constraints settle races.** If two people choose the same username, or two accounts get the same invite code at the same moment, PostgreSQL's unique constraint rejects the second one. The server turns that into `409 That already exists.`
- **Conflicts between devices** are resolved by "last write wins" per day. Each save replaces that day's whole record, so the last version to arrive is kept. That fits this app, because a person normally edits their own day on one device at a time.
- **Offline changes are sent in order.**
  - Only one send of the outbox runs at a time; the code reuses the running `flushing` promise instead of starting a second.
  - Changes are sent oldest first, and each is removed only after the server accepts it, so nothing is lost or reordered if the network drops partway through.
  - Before an online read, anything waiting in the outbox is sent first, so the server has the latest changes before answering.
  - Changes are only sent while the same account is signed in. A change the server refuses (for example, invalid data) is dropped with a warning instead of blocking everything after it.
- **Many users at once.** Node.js handles many requests at the same time on one thread. The pool lets up to 10 database queries run at once per server, and PostgreSQL's row-level locking keeps different accounts from blocking each other.
