# Change Log

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](http://keepachangelog.com/)
and this project adheres to [Semantic Versioning](http://semver.org/).

<!---
## [Unreleased] - yyyy-mm-dd

### ✨ Feature – for new features
### 🛠 Improvements – for general improvements
### 🚨 Changed – for changes in existing functionality
### ⚠️ Deprecated – for soon-to-be removed features
### 📚 Documentation – for documentation update
### 🗑 Removed – for removed features
### 🐛 Bug Fixes – for any bug fixes
### 🔒 Security – in case of vulnerabilities
### 🏗 Chore – for tidying code

See for sample https://raw.githubusercontent.com/favoloso/conventional-changelog-emoji/master/CHANGELOG.md
-->

## [Unreleased]

### 🐛 Bug Fixes

- Opening the app no longer flashes a white screen before the blue loading screen

## [3.1.1] - 2026-12-29

### 🏗 Chore

- Update Shellui to 0.11, Vite to 8, webpack-cli to 8, TypeScript to 7.1 and Babel to 7.29.21
- Fix the security alerts of `domutils`, a package used only to build the app
- The browser tests run on GitHub Actions only, without the Cypress cloud service

## [3.1.0] - 2026-12-29

### ✨ Feature

- The menu of the avatar switches between the light and dark themes, on a computer and on a phone. The new theme opens in a circle from the click, also from the settings

### 🛠 Improvements

- On a computer, the margin around the app and the padding of the pages are smaller, to leave more room for the content

### 🐛 Bug Fixes

- Opening the app could show "You are signed in, but your data could not be loaded", and settings that looked signed out until the next reload. It happened when an automatic sync was already running, or when Nomads did not answer
- Nomads trips are refreshed after a sync, every 15 minutes at most, and a failure there no longer stops the sync
- Charts and calendars take the new colors as soon as the theme changes. They kept the old ones until the next loading
- The old theme no longer flashes for a moment after a change of theme
- On a phone, the side bar made for computers is no longer reachable with a keyboard or a screen reader

### 🏗 Chore

- Update dependencies to their latest compatible versions
- Dependabot groups the small updates, and opens a separate pull request for each major version and for Shellui
- Tests run on Dependabot pull requests without the Cypress record key

## [3.0.3] - 2026-12-28

### 🛠 Improvements

- New colors for the dark theme. The frame around the app is a deep shade of the section color, and the page and the cards each have their own shade, so the cards stand out
- In the dark theme, amounts, charts, calendars, selected tabs, switches and radio buttons use lighter colors

### 🐛 Bug Fixes

- Many labels were too faint to read in the dark theme, such as section titles, chart tabs, chart scales and dates

### 📚 Documentation

- New page about the colors of the light and dark themes, and how to change them

## [3.0.2] - 2026-12-28

### 🐛 Bug Fixes

- The app no longer freezes when coming back to a tab left in the background. The loading animation of the line chart kept running and piled up while the tab was hidden

## [3.0.1] - 2026-12-27

### 🛠 Improvements

- When the session has ended, the app shows a sign-in screen instead of the synced accounts. Changes that are not synced yet are kept and sent after signing in. Offline use and accounts kept on the device only still work
- Signing in as another user on a device that still holds synced accounts asks to remove them first, so two budgets never mix

### 🐛 Bug Fixes

- Closing the app no longer signs you out. The session is kept on the device until you sign out, or until it expires on the sign-in server
- Opening the app offline, or while the sign-in server is down, no longer signs you out. Sync starts again once the connection is back
- Several open tabs no longer sign each other out when they renew the session at the same time

## [3.0.0] - 2026-12-27

### ✨ Feature

- Sign in with Shellui (email magic link and GitHub, with Apple, Microsoft, and Google ready when the company enables them) inside a fullscreen `@shellui/core` host. Seven23 keeps its own interface, with no Shellui sidebar or top bar
- Seven23's light and dark theme follows Shellui `appearance.colorScheme` (`light`, `dark`, or `system`). Changing dark mode in Seven23 settings updates the Shellui host, including the sign-in page
- API calls use `Authorization: Bearer` and refresh a short-lived access token in the background, including a retry after a 401
- Zero-knowledge vault: the master encryption key is wrapped in the browser (AES-GCM) into a recovery key, an optional passkey (WebAuthn PRF), and an optional vault passphrase (PBKDF2-SHA256). The server only stores the wrapped key. Once a device is unlocked, the key stays on that device
- Existing encrypted data can be opened with the old password or the saved v1 encryption key and wrapped without re-encrypting transactions
- Settings can back up the recovery key, add or remove passkeys, and set or change the vault passphrase. An unlocked device can show a short-lived QR code so another signed-in device can scan the same key. The code stays in the browser.
- Profile updates sync the first name to Shellui Identity when that call is supported. Deleting an account removes Seven23 data and the Shellui account, and explains a recent sign-in requirement or a last-owner refusal
- Company owners and staff get a link to the Shellui admin URL from `GET /api/init`
- Self-hosted servers: `GET /api/init` supplies `shellui.identity_url`, `shellui.company_id` (optional), and `shellui.admin_url`. Switching server reloads the host with that identity
- Sign-in stays inside Seven23. Email magic links and the OAuth providers enabled for the Shellui company (GitHub, Apple, Microsoft, Google, and any other provider Identity returns) use the app's Material UI, including light and dark mode. The fullscreen host still sends the magic link, stores the PKCE verifier, and finishes `/login/callback`
- Privacy Policy, Terms, and the legal notice are available before sign-in, on the welcome screen, and in Settings. Server terms stay sanitized. The Seven23 website documents stay linked
- Shellui admin opens inside Seven23 at `/admin`, in a frame managed by the shell
- Dev tools can open the Shellui settings

### 🚨 Changed

- Breaks compatibility with Seven23 server v1 and v2 token authentication. Cloud sync requires a v3 server and Shellui Identity
- On desktop, the primary color shows all around the app and the welcome screen, with rounded corners. Side panels follow the same gap
- The privacy and legal documents sit at the bottom of the welcome screen
- "Unlock this device" offers the QR code before the recovery key, which is folded at the bottom
- After an unlock, a loading screen stays until the data is there. A failure shows a retry and a logout
- The sign-in screen introduces only the methods the server offers, such as email and GitHub
- Sign in again, for account deletion or a vault change, opens the Seven23 sign-in screen. It no longer opens the Shellui `/login` page
- Vault backup, passphrase, and unlock screens use the same side panel as sign-in, with a logout action
- Security settings are now "Encryption and recovery", grouped by recovery, ways to unlock, and devices. After a reload, they ask to unlock the vault before a change
- "Lock this device" restarts the app on the unlock screen

### 📚 Documentation

- Self-hosting now describes running Seven23 next to Shellui Identity with Docker Compose

### 🗑 Removed

- Username and password sign-in, including `/password/reset`, `/resetpassword`, and the username and password fields in settings. Local on-device accounts still work without an account

### 🐛 Bug Fixes

- The Gravatar picture is back, and an address without one shows the initial at the right size
- A first download that fails halfway is reported. The app used to open with missing data
- Setting up or opening the vault no longer loads forever when its last step fails
- Logout removes the accounts from the device and opens the welcome screen. The page left for the Shellui logout before the data was cleared, then came back to the settings with the accounts still listed
- When the server refuses a sign-in, for example because the email address is not verified, the vault screen shows the reason
- Upgrading from Seven23 2.x keeps the encryption key of an open session until the data is converted, and uses it instead of asking for the old password. The first start of 3.0 used to erase it, which locked out anyone who forgot their password and never saved the key
- Changes that were not synced yet are kept while signed out. Coming back to the app before signing in emptied the list of changes to send
- `next.seven23.io` connects to `api.next.seven23.io` by default
- On iPhone the Dashboard no longer sits below a second empty band at the top and bottom. The Shellui host was padding the iframe for the notch and home indicator, and Seven23 already does that inside the app
- Amounts have their colors back in trends, transactions and balances, and no longer wrap between the sign, the value and the currency
- Converting data from Seven23 2.x is all or nothing. The new key and the converted data are saved together, so a failure, a closed tab, or an unreadable item can no longer lock data with a lost key. Needs the matching `seven23_server` version
- The conversion includes Nomadlist profile data, and works for accounts without saved preferences
- Browsers that still open Seven23 2.x from their cache move to the current version on the next visit
- Seven23 opens offline again
- Exporting an account and saving the recovery key as a file work again. The shell frame blocked downloads
- The Submit button of the first name form works, and a failed save shows a message
- The sign-in screen gives the real lifetime of the email link in the browser, 15 minutes
- Hosted sign-in stays on the Seven23 screen. The shell copies the iframe hash onto the host path, and it already owns `/login`. The app route is `/sign-in`. Magic links and provider sign-in still finish on `/login/callback`
- Signing in on a device that is already unlocked loads the data again. A magic link opens a new tab, and that tab stayed on the welcome screen. Reloading the app syncs again too, and a failed load shows a message with a retry
- Vault screens no longer show black text on a black background
- Text buttons and focused fields are readable in dark mode
- "Check for update" in Dev tools checks the current service worker and shows the result
- Settings rows respond to hover, keyboard focus, selection, and disabled state again
- "Link another device" explains where to scan its QR code, and the code lasts 3 minutes instead of 1. The pairing code can be typed in lowercase, with spaces, or without dashes, and an expired code no longer looks like a wrong one

### 🔒 Security

- The host only accepts same-origin server changes, and identity and admin URLs must be https (or local http). The vault key is a non-extractable key in IndexedDB, not a string in localStorage. QR handoff encrypts the key with a pairing code. Terms HTML is sanitized, currency signs are escaped, and the Docker image sends framing and content-type headers.

- Account deletion and removal of a recovery key, or of the slot that would leave only one, ask for a fresh sign-in when the server returns HTTP 403. `key_verified` is sent as a flat field on `PATCH /api/v1/user/`.
- A link with `?server=` can no longer send the session token to that server. Nothing connects to another server until the user accepts it
- Update build dependencies with known vulnerabilities

## [2.3.0] - 2026-12-17

### 🛠 Improvements

- Update all npm dependencies to their latest versions, including TypeScript 7, Cypress 16, Sass 2, Sentry 11, react-dropzone 20, React 19.3 and Material UI 9.6
- Keep Babel on version 7 (latest 7.29.x) because the service worker build in Workbox is not compatible with Babel 8 yet
- Add an explicit d3-transition import so the dashboard chart animations keep working with the updated d3 packages
- Update the Cypress tests for Cypress 16, which removed `Cypress.env()`

### 🗑 Removed

- Remove the subscription panel and all SaaS, Stripe and payment code, now that the server is free for everyone. The app no longer shows subscription, trial, pricing or expired messages, and no longer calls the removed Stripe endpoints. The `saas` and `subscription` keys and the profile `valid_until` date are simply ignored, so older self-hosted servers keep working

### 📚 Documentation

- Refresh the docs requirements, remove unused packages such as PyMySQL and pylint, and build the docs with Python 3.12

### 🔒 Security

- Regenerate package-lock.json to clear known vulnerabilities in transitive dependencies
- Pin GitHub Actions to commit SHAs

### 🏗 Chore

- Group Dependabot updates weekly and send them to develop, including pip and GitHub Actions updates
- Apply Prettier formatting to `src/app/utils/url.test.js`

## [2.2.1] - 2026-08-04

### 🐛 Bug Fixes

- Restore numeric keyboard on amount fields after Material UI update (#242)
- Fix outlined TextField label overlapping the border on iOS Safari (#243)

## [2.2.0] - 2026-08-02

### 🛠 Improvements

- Close drawers with Escape key or backdrop click (#229)

### 🚨 Changed

- Rename Nomadlist to Nomads (#230)

### 🐛 Bug Fixes

- Fix API requests using a double slash (`//api/...`) when the server URL had a trailing slash (#232)

### 🔒 Security

- Update dependencies (#228)
- Update Docker base images (#231)

## [2.1.0] - 2025-11-11

### ✨ Feature

- Notes (#197)
- Show total daily spent in list of transaction (#210)

### 🛠 Improvements

- Migrate encryption library (#161)

### 🐛 Bug Fixes

- Fix Subscription expiring soon when self-hosted (#196)

### 🔒 Security

- Update dependencies (#202)

## [2.0.2] - 2025-10-27

### 📚 Documentation

- Fix documentation (#156)

### ✨ Feature

- Migrate node sass to dart sass (#199)

## [2.0.1] - 2024-03-04

### 🐛 Bug Fixes

- Remove pending payments from trends (#132)

### 🔒 Security

- Update dependencies (#133)

## [2.0.0] - 2024-01-02

### 🛠 Improvements

- Improve dark mode (#86)
- New in app navigation (#90)
- New GraphLine with better integration (#93)
- Add Transaction "cleared" field (#110)
- Installation guide as PWA (#118)
- Subscription model with stripe (#119)

### 🐛 Bug Fixes

- Update app button does not load new version (#120)

### 🔒 Security

- Update dependencies (#117)

## [1.2.1] - 2023-09-07

### 🐛 Bug Fixes

- The Dockerfile fails at 'npm install' (#115)

## [1.2.0] - 2023-07-06

### 🛠 Improvements

- Handle uncaught exception with a bug report view (#84)
- Implement a developer mode in app (#85)
- Refactor the settings panel using react-router (#88)
- Different icon between current and next version (#92)
- List of categories includes a no category value (#94)
- Confirmation view for your encryption key (#95)
- Run e2e with local docker backend (#112)

### 🐛 Bug Fixes

- Fix Snackbar manager not working if no account (#87)
- Dashboard crash (#108)
- Add missing 'No category label' on mobile list of category (#111)
- Fix npm install by updating dependencies (#113)

## [1.1.4] - 2023-02-27

### 🐛 Bug Fixes

- Dashboard calendar view show more than 3 months (#103)
- Unexpected DELETE request for local transactions (#104)

## [1.1.3] - 2023-01-28

### 🛠 Improvements

- Update favicon (#96)

### 🐛 Bug Fixes

- Category no longer sync (#98)
- CI/CD fail with latest version (#99)

## [1.1.2] - 2022-12-19

### 🐛 Bug Fixes

- CalendarGraph crash on start (#82)

## [1.1.1] - 2022-12-16

### 🐛 Bug Fixes

- Sync is broken on update event (#78)
- Dashboard graph shows one extra day/month than selected (#79)

## [1.1.0] - 2022-12-13

### 🐛 Bug Fixes

- Crash on sync when app edit before creating (#71)

### 🛠 Improvements

- Improved enrollment for new users (#63)
- Make dashboard move relevant for new users (#64)
- Add a new calendar graph (#65)
- Category list in transactions view ignores incomes (#70)

## [1.0.1] - 2022-10-10

### 🐛 Bug Fixes

- Fix Datefield crash when editing the Textfield manually (#55)
- Fix CategoryField selecting wrong item (#56)

### 🔒 Security

- Update dependencies (#58)

## [1.0.0] - 2022-06-08

### ✨ Feature

- List transactions, categories, and exchange rates.
- Offline enabled.
- Recursive transactions.
- Display your transactions using any exchanged currency.
- Multi device sync with end-to-end encryption.
- Responsive design for mobile, tablet, and desktop.
- Dark theme.
- Multiple accounts.
- Dashboard view with trends and summaries.
- Report generator for selected date range.
- Search engine for your transactions.
- Convertor based on provided rates.
- Import/Export your data as JSON.
- Hide numeric values.
- Nomadlist integration.