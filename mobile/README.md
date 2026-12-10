# Menstrual Manager: phone app

An Expo (React Native) app that shares its logic with the website. Only the screens are written for
the phone: the model, prediction, services, DAOs and presenters all come from `../src`.

## Try it on your phone

1. Install **Expo Go** from the App Store or Google Play.
2. On the computer, once: `cd mobile` then `npm install`.
3. `npx expo start`, then scan the QR code (iPhone: with the Camera app; Android: from Expo Go).
   Saving a file updates the app on the phone within a second or two.

People who choose **On this phone only** need nothing else. To use **the beta** (server, close
relationships), also run the server from the project folder (`docker start mm-postgres`, then
`npm start`). The phone and the computer must be on the same Wi-Fi; the app finds the server at
the computer's address, port 5173 (`ui/core/config.js`). Windows may ask to let Node through the
firewall: allow it on private networks. For a real server, set `extra.apiUrl` in `app.json`.

Android emulator (needs Android Studio): press `a` in the `npx expo start` terminal.

## How it fits together

```
app/                 screens by route (Expo Router): _layout, welcome, (tabs)/today, calendar, library, insights, profile
ui/screens/          the screens themselves, built from presenter.model(ctx) like the website's views
ui/components.js     buttons, chips, cards, icons (the website's SVG icons)
ui/Text.js           Figtree text: the font ships with the app; picks the font file for each weight
ui/core/AppHost.js   the shared presenters' "app" (ui state, render, actions), with no Expo code; tests use it
ui/core/MobileApp.js AppHost + saving files through the share sheet and the clipboard
ui/core/AppContext.js  starts everything: encrypted storage -> HybridDAOFactory -> services -> MobileApp
ui/core/secureStorage.js  encrypted storage (see below)
ui/core/appLock.js   optional Face ID / fingerprint / passcode lock (Profile > App lock)
ui/core/polyfills.js PBKDF2 and random bytes for the shared password code
```

A screen reads `app.ctx` and `app.presenters.<screen>.model(app.ctx)`, and a tap calls
`app.act('actionName', { 'data-v': value })`, the same actions the website's buttons run.
`tests/mobileFlow.test.js` (in the main project) drives `AppHost` through sign-up, check-ins,
habits, the calendar and profile, so presenter changes that would break the phone show up in `npm test`.

## Privacy on the phone

- **Encrypted storage.** Everything the app keeps (device-only accounts, and the offline copy and
  outbox of beta accounts) is encrypted with AES-256-GCM before it's written to the app's private
  SQLite store. The key is made on the phone and kept in the iOS Keychain / Android Keystore as
  "this device only", so it's never backed up or moved; a copy of the app's files on another
  phone can't be read. Android backups are also turned off (`allowBackup: false`).
- **App lock** (optional, off by default): asks for Face ID, a fingerprint or the passcode when
  the app opens or returns from the background, and covers the screen in the app switcher.
- Device-only accounts never contact the server, as on the website.

## What's on the phone

Everything the website has: sign-in and sign-up (with where data is kept), Today (with the "Log pain"
button on hourly days), the check-in, habits and Log pain sheets (time picked on scroll wheels),
Calendar (period editing, topics), Library, Insights (next 7 days, your patterns, the health check,
phase pages, and the Pain tab by hour and by month), Profile (connections, pain tracker, themes,
storage, data, app lock), and the doctor report and food and habit logs.

**Reports** are the website's own documents (`reportArticle` etc. with `src/view/reportStyles.js`,
whose rules `tests/reportStyles.test.js` keeps equal to style.css). "Preview, print or save as PDF"
opens the phone's print preview; "Share as a PDF" makes the file on the phone and opens the share sheet.

## Known limits

- **Face ID in Expo Go:** not supported on iPhone; the phone's passcode is asked instead. A
  development build (`npx eas-cli@latest build --profile development`) enables Face ID.
- **Fewer password rounds on the phone.** In Expo Go, PBKDF2 runs as plain JavaScript, where the
  server's 600,000 rounds took far too long. Accounts kept on the phone only use 50,000
  (`PHONE_HASH_ROUNDS` in `ui/core/config.js`): their hash sits inside the encrypted storage, whose
  key never leaves the phone, so reaching the hash already means reaching the data. Beta accounts
  are hashed by the server at full strength. A development build with native crypto (free on
  Android through EAS) can go back to 600,000: remove the setting, and stored hashes move up at each
  person's next sign-in. Sign-up also checks the new password only once now (`startNewSession`).
