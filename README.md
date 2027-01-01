# Flexspace

Flexspace contains CarMatch and FlowBudget. Use the visible app menu to switch workspaces.

## CarMatch

CarMatch is a shared decision-making prototype for paired partners comparing family vehicles with live Firebase synchronization.


## App features

- Expanded Canadian-market model browser with body style, drivetrain, powertrain, search, actual/quote price display, max-price, monthly-budget, lifecycle-stage, seat-count, AWD, hybrid, and car-seat-tested filters.
- Real-time dashboard ranking models by combined Emily/Nick priorities, confidence, deal, and test-drive signals.
- Emily/Nick profile switcher with Firestore-persisted priority weights, favourite vehicle stars, reactions, and shared notes.
- Sticky compare tray with clear/compare actions, mini thumbnails, four-vehicle limit messaging, and drag/reorder controls for side-by-side finalist comparison.
- Model profiles with manufacturer source links, photo credits, specs, highlights, shared notes, ownership estimates, reactions, and watch-outs.
- Payment calculator split into Simple, Realistic, and Ownership modes with inline field tooltips, editable costs, and budget guardrails.
- Deal tracker for dealer quotes, trims, discounts, fees, accessories, trade-in, rates, quote expiry, contacts, listing URLs, and used-vehicle inspection details.
- Test-drive timeline grouped by vehicle with dealer/date headers, checklist progress rings, photo URL slots, planned/completed status, reminders, and comparison chips.
- Local UI filters, active section, and compare selections persist in localStorage.

## Manufacturer research sources

The static model profiles use manufacturer model pages as source links. Vehicle imagery uses stable Wikimedia Commons file URLs for actual vehicle photos, with each model retaining its manufacturer source link separately.

## Firebase project

This codebase is configured for the existing Firebase project `flexspace-1` / project number `544136326567` via `.firebaserc`.

## Register the Firebase web app

Use Firebase CLI credentials that have owner/editor access to the project:

```bash
firebase login
firebase apps:list --project flexspace-1
firebase apps:sdkconfig WEB 1:544136326567:web:eeab9a468ce0f82299da82 --project flexspace-1
```

The Firebase web app config has been added to `.env.example`; copy it to `.env.local` for local development. Vite exposes only variables prefixed with `VITE_` to the browser bundle.

## Local development

```bash
npm install
npm run dev
```

## Build and deploy to Firebase Hosting

```bash
npm run build
firebase deploy --only hosting --project flexspace-1
```

Firebase Hosting is configured to serve `dist` and rewrite all routes, including `/join?session=...`, to `index.html` so invite links work as a single-page application.

## Firestore rules deployment

Firestore rules are defined in `firestore.rules` and referenced from `firebase.json`. Deploy them from an account with Firebase rules and Service Usage permissions:

```bash
npm run deploy:rules
```

The GitHub Hosting workflow intentionally does not deploy Firestore rules because the current `FIREBASE_SERVICE_ACCOUNT` secret can deploy Hosting but received `403 Permission denied to get service [firestore.googleapis.com]` during the Firebase CLI Service Usage check. To deploy rules from CI later, grant that service account the required Firebase Rules/Firestore permissions plus Service Usage Viewer, then add a separate rules deploy step back to the workflow.


## Firebase console prerequisites

Before the deployed site can create paired sessions, enable Firebase Authentication for the `flexspace-1` project and turn on the **Anonymous** sign-in provider:

1. Open Firebase Console for `flexspace-1`.
2. Go to **Authentication** > **Sign-in method**.
3. Enable **Anonymous** as a provider.
4. Confirm Firestore is created for the same project.

If Anonymous Auth is not enabled, the deployed app will show `auth/configuration-not-found` when it tries to start a guest session.

## GitHub deployment

GitHub Actions deploys pushes to main to the live Firebase Hosting site using `.github/workflows/deploy-firebase.yml`. Add these repository secrets before relying on automatic deployment:

- `FIREBASE_SERVICE_ACCOUNT` contains the full JSON service account key for Hosting, rules and schedule sync. See Little Outings below.

The deployed site will be available at:

- `https://flexspace-1.web.app`
- `https://flexspace-1.firebaseapp.com`

## Development checks and decision workflow

Use Node 24 (`nvm use`) and `npm ci`. Dependencies are locked in `package-lock.json`.

```bash
npm test                 # Finance, evidence, readiness, and calendar regressions
npm run build            # TypeScript and production bundle
npx playwright install chromium
npm run test:browser     # Desktop and mobile flows with an isolated Firebase fixture
```

Browser tests use a separate Vite configuration on port 5174 and an in-memory Firebase adapter. They never authenticate to or write to the live Firebase project. They cover the UI and failure recovery; they do not validate deployed Firestore rules or backend availability. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an existing browser. The normal `npm run dev` workflow continues to use the real backend.

Emily/Nick selection and the existing honour-system permissions are unchanged. The session URL can be copied from the header and saved for another device; the current browser also remembers its last session. Existing Firebase session membership limits still apply. No new account or household authorization flow is introduced.

Open **Scratchpad** in the CarMatch header to edit rich text with your session partner. Both profiles use the same board at `sessions/{sessionId}/scratchpads/shared`. For another device use **Copy shared session link** on the first one. The editor merges concurrent updates using Yjs and Firestore transactions. If a save fails, retry before leaving. Unsent changes are kept in browser storage when available and retried on reopening the board.

The Home screen highlights the shortlist, upcoming drives, expiring offers, shared favourites, and reviews to discuss. Open the priorities disclosure to adjust the shared weights. Vehicle details open independently of the comparison tray. Comparison supports differences-only and a two-vehicle view.

Purchase scenarios use raw vehicle prices, add fees/tax once, then apply trade-in and cash down. Total monthly ownership includes the loan, estimated energy, insurance, and maintenance everywhere a monthly budget is used. Household assumptions and each vehicle's selected price source are stored on this device, as are named scenario snapshots. Quotes and diary records remain shared through Firestore. Expired and archived quotes are excluded from automatic offer selection and evidence. The tax model assumes an Ontario-style dealer trade-in tax credit; verify local taxes with the dealer. Loan comparisons use the household APR unless you explicitly apply an offered rate. Catalogue energy estimates are approximate; enter consumption and annual kilometres in Ownership mode. PHEVs default to gasoline operation.

Only completed, nonarchived drives contribute ratings. Unrated profiles stay unreviewed; older entries retain their legacy partner rating. Unknown car-seat fit and equipment generate verification tasks, while explicit failures and the deal-breaker control can block readiness. Free-text notes never reject a vehicle. Catalogue prices, scores, and equipment remain planning estimates; unrecorded verification dates are displayed honestly, and manufacturer links are provided.

Quotes and drives can be edited, archived, and restored. Forms retain their draft when a save fails. Drive photos (JPG, PNG, WebP) are resized in the browser and saved directly with the diary record, up to three compressed images; no separate Storage credentials are required. Calendar export includes appointment and optional reminders. CarMatch itself does not send reminder notifications.

“Needs review” actions open the named profile's reaction control. Vehicle details link directly to a new quote or planned drive with that vehicle preselected. Recommendations within three points are presented as “Similar fit” in groups anchored to their highest score, without chaining distant scores together. This is a planning heuristic, not statistical confidence; compare trade-offs and real quotes. Exact planning scores remain available in the vehicle details disclosure.


## FlowBudget

Open `/?app=budget` or choose FlowBudget in the app launcher. The landing page is the monthly household budget: collapsible income/expense groups with subtotals, inline planned amounts, actual recorded activity, remaining amounts and category notes. The forecast dashboard remains available under Overview. Remaining category amounts are planning differences, not envelope allocations or spendable account balances. FlowBudget stores the household budgets in Firestore. Each visit opens a separate device budget, initially blank. Its edits stay in this browser. The Sample budget link in the footer opens the real shared Firestore workspace for this visit. Edits there sync across devices. Anyone with access to the app can follow this link. Budgets lists all budgets and supports creating, opening, renaming and importing them. There are no invitation links, per-device membership lists, or access-management screens. Firebase's existing automatic anonymous connection runs in the background. No bank login or bank feed is configured.

Features include manual accounts and transactions, transfers, statement-cleared status, mapped CSV import with preview/duplicate detection, spending categories and income targets, monthly plans, recurring bills/paychecks, a daily cash-flow forecast, account filtering, reserve planning, reports, editable records and undo.

The main budget and Overview dashboards show a savings outlook at 6, 12 and 24 calendar months from today. The main amounts are new liquid savings (projected ending liquid balance minus today's liquid balance), with projected total balances shown separately. Liquid totals include tracked chequing, savings, cash and credit-card debt, including savings excluded from the bill-paying forecast. Internal transfers between these accounts do not create new savings. Investments and market returns are excluded; transfers into investments reduce liquid savings. Unknown balances block numerical estimates.

The savings outlook includes remaining monthly expense plans by default and can compare saved scenarios. An explicit checkbox, enabled by default, includes unscheduled income targets evenly from the next full month. This avoids assuming whether current-month undated income was already received. Future recorded income is deducted from those estimates, and explicitly paused dated schedules are never revived as undated income. The regular dated cash-flow forecast and scenario page continue to exclude undated income. The dashboard exposes these assumptions and warns if a selected scenario excludes unscheduled spending or runs short of cash. Its expandable chart shows new savings over a selectable 6/12/24-month horizon.

Checking, savings, cash and credit-card accounts can be included in the combined cash-flow forecast. Investment accounts and accounts explicitly marked “tracked only” are excluded from combined spending cash; they remain part of total tracked balances. Transfers into excluded savings/investment accounts reduce available cash without being treated as expenses. Credit-card debt is entered as a negative balance. Account values are manually entered snapshots; investment gains are not predicted.

Recurring schedules anchor to their original date. Monthly dates clamp to shorter months without drifting. Optional posting adjustments support weekdays or Canadian/Ontario bank business days. Actual institution posting dates can vary. Unrecorded overdue items apply to today’s forecast, while a matched recorded payment suppresses that occurrence. Category limits are not automatically projected as spending: forecasts include recorded future transactions and active recurring items only.

Income categories with active dated schedules derive their monthly targets from actual scheduled occurrences, including three-paycheque months for every-14-day payroll. A manually saved month target overrides that calculation and can be reset to the pay schedule. Months containing the opening balance may have only a partial schedule; income before the schedule start is already included in the opening balance. Expense plans and unscheduled income categories retain their monthly planning amounts. Items with unconfirmed dates stay paused, and unconfirmed account balances do not produce a numerical forecast.

CSV imports require a header and mapped Date, Description, and signed Amount, or separate Debit/Credit columns. Dates support ISO, month/day/year and day/month/year. Positive signed amounts are income; negative amounts are expenses. Unknown categories go to Other when available. Review imported transfers and match recurring payments after import. CSV exports are ledger reports; JSON backups are the complete round-trip format.

Private setup links use compressed URL fragments. Their data is consumed and removed from the URL locally. The cloud budget manager imports the plan as a new named budget; replacing an open budget with a JSON backup requires confirmation. Household presets must never be committed to this public repository or included in public build assets. Automatic analytics initialization is disabled. The app checks backup schemas and stores each budget as validated JSON in a Firestore document, limited to 750 KB. Writes use transactions with revision checks and report success only after the server confirms them. Failed saves keep form drafts open; edits from another device update the budget and require review before an open transaction draft can overwrite them. Automatic browser-budget migration uses the household budget ID to prevent duplicate uploads. The previous local copy is retained only as a recovery backup; ongoing edits and reports layouts are stored in Firestore.

Scenarios & projections compares a hypothetical plan with the current budget over 30–730 days. Save multiple named scenarios, change amounts or pause recurring items, add one-time or recurring income/costs, and compare daily balances, shortfall dates, reserve coverage and month-end cash. Scenarios never modify the real ledger and are included in JSON backups. Optional spending assumptions spread remaining monthly expense budgets across the remaining days; recorded expenses and known scheduled bills are deducted first, including bills beyond a partial projection month. The spending percentage changes only that unscheduled remainder. Recurring amount changes stay separate, so reducing a bill is not reassigned to other spending. Both comparison lines use the same spending inclusion setting; undated income and investment growth are excluded.

Reports includes YTD income/expense cards, monthly and per-transaction averages, tracked net-worth and cash-flow charts, monthly comparisons, category progress, and a four-month transaction calendar. Recorded activity excludes future entries and transfers from income/expense totals. Calendar days show recorded entries and unrecorded recurring items separately, with actions to edit or record them. Edit dashboard saves card visibility inside the shared budget. Missing historical records are not assumed to represent actual zero spending.

Run `npm test` for calculation, recurrence, transfer, business-day, CSV, scenario, reports and schema regressions. Run `npm run test:browser` for both the budgeting and vehicle workflows at desktop/mobile sizes, including persistence, backups, failed writes, multiple tabs and private setup links. Browser fixtures never contact the production backend.

Cloud access rules are tested with `npm run test:firestore` using the demo Firestore emulator project and Java 21. CI runs these tests before deploying. The budget rules deployment reads the active ruleset and replaces only the marked FlowBudget block, preserving the other apps’ active access policies. Browser fixtures use isolated local test stores and never contact production Firebase.

## Little Outings

Choose Little Outings from the app menu or open `/?app=outings`. Use Node 24. Run `npm ci` then `npm run dev` from the repository root. The existing Firebase web configuration targets flexspace-1. The app displays saved sessions even if a later scrape fails. Verify times before leaving. Distance uses straight-line kilometres multiplied by 1.3 and drive time assumes about 35 km/h plus one minute. The home coordinates are public in the build.

### First deployment

1. Enable Cloud Firestore in Native mode. In Google Cloud IAM create a service account in flexspace-1 with Firebase Hosting Admin, Firebase Rules Admin, Service Usage Consumer and Cloud Datastore User. Under Keys choose Add key, Create new key, JSON. In GitHub Settings → Secrets and variables → Actions create the repository secret `FIREBASE_SERVICE_ACCOUNT` with the entire JSON. This is the only secret required. No FIREBASE_TOKEN is used. Keep the key out of Git and restrict workflow changes to trusted maintainers. Admin access includes other collections in this database.
2. Push to main. The deployment workflow tests and builds the site, merges the managed rules block including read-only public access for events and sync_status into the active rules and deploys Hosting. Check existing rules for overlapping grants. Client writes must remain disabled.
3. Before populating Firestore, inspect real results from a network that permits the five sites. From the repository root run

   ```sh
   cd scraper
   npm ci
   npx playwright install --with-deps chromium
   npm test
   node scrape.js --dry-run
   ```

4. In Actions → Ottawa drop-ins choose Run workflow on main for the initial sync. The schedule runs Sundays at 23:00 UTC (6 pm EST or 7 pm EDT). A successful city or Starr scrape replaces its returned categories atomically within the rolling schedule. Empty or failed sources preserve saved sessions and report a diagnostic in sync_status. Partial runs can succeed when another source returns events. If every source fails the job fails. Check the logs and compare with source links if a parser needs updating. Nonzero partial results can still replace a schedule. Past documents are retained.

### Optional on-demand scraping

In GitHub Settings → Developer settings → Personal access tokens → Fine-grained tokens, generate a token with a short expiration, the correct resource owner, only this repository and Repository permissions → Actions → Read and write. Approve any required organization request. Open the gear in Little Outings, enter owner/repository and the token, and save. Refresh dispatches scrape.yml on main and checks every ten seconds for up to ten minutes. Without a token it reads Firestore only. The token can run other workflows too. Local storage is unencrypted and accessible by other scripts on the same origin. Use only a trusted browser, clear both fields and save to remove it, and revoke unused tokens.

### City schedules and Quick Import

Every run fetches [the OttRec JSON export](https://data.ottrec.ca/export/latest.json) once with Node. It expands dated and weekly rows for the next 21 Ottawa dates, preferring special schedules over regular schedules for each activity category. Official City pages remain the verification links. Exceptions and closure notices are free-form and matched on a best-effort basis. Failed downloads and empty results leave saved sessions intact. [OttRec](https://github.com/ottrec/scraper) compiled data and addresses © Patrick Gaskin. Facility information and schedules © City of Ottawa. To update that facility manually, open Little Outings → Settings, configure the Actions token as above, choose the facility, paste a public schedule and select **Save and import**. Only paste public data. Workflow inputs may appear in Actions logs and published notes.

Use a dated HTML table, a tab-separated schedule with a date range heading, or individual rows like the examples below. Replace dates and times with published values in the next 21 days. Times use Ottawa local time.

```text
2026-12-19 Parent and Tot Skating 09:30–10:30 Play Free
2026-12-19 Public Swim 11:00–12:30 Cancelled
```

Quick Import accepts up to 40,000 characters. It runs alongside the automated scrape. It adds or updates matching IDs without deleting other events. Imported sessions override matching IDs on later runs. Mark cancellations explicitly. Only St-Laurent Complex accepts skating. Check the facility status and the source link after importing.

### Library programs

The library redirects to its Timely calendar. The scraper follows Load more or numbered results for up to ten batches or 21 days, whichever comes first. In busy weeks this can cover only a few days. It opens matching cards to capture each official occurrence URL. Library results merge with previously collected sessions. Empty branches show a warning. Check the linked program for registration and cancellation changes before attending.

## EWO

Open [EWO](https://flexspace-1.web.app/?app=weather) from Flex Space. Deploy the Firestore rules and hosting, then run **Actions → EWO → Run workflow** on main to seed the first snapshot. The workflow uses the existing FIREBASE_SERVICE_ACCOUNT repository secret (service account JSON with Cloud Datastore User access). Clients can read weather_snapshots, weather_actuals and weather_sync_status. Only privileged backend credentials can write them.

Environment Canada, MET Norway Locationforecast and Open-Meteo GEM, ECMWF, GFS and DWD ICON Seamless run without weather keys. MET Norway periods are grouped by Ottawa date, splitting six-hour precipitation evenly across hours and reporting the highest available period probability. Snow depth is left blank because the feed supplies liquid equivalent. Days with under 18 hours of coverage are marked partial. Under **Settings → Secrets and variables → Actions → New repository secret**, optionally add WEATHERAPI_KEY for WeatherAPI.com and OPENWEATHER_API_KEY for OpenWeatherMap. Each activates on the next run. Never put these in Vite variables. WeatherAPI coverage depends on the plan. OpenWeatherMap covers about five days and snowfall depth uses an approximate 10 to 1 snow to liquid ratio.

The collector runs at 11 and 23 UTC (6 am and 6 pm EST, 7 am and 7 pm EDT). Refresh dispatches the workflow using the Little Outings repository and token saved in this browser. Use a fine-grained GitHub token restricted to this repository with Actions read and write permission on a trusted device. Viewing needs no token. Repeated captures in one Ottawa hour get a timestamp suffix.

Each run checks three completed Ottawa dates against Environment Canada airport stations 6106000 and 6106001, then Ottawa CDA 6105976, then provisional Open-Meteo estimates. Better observations replace estimates. Accuracy uses the latest forecast per provider per lead day, including provisional actuals. Missing measurements are excluded. A hit means predicted and observed amounts agree on whether precipitation or snow was measurable. Rankings need at least one completed forecast day with matching actuals.

For a read-only check with Node 24 run

```sh
cd weather-collector
npm ci
npm test
node collect.js --dry-run
```

## Install Little Outings and EWO

Open [Little Outings](https://flexspace-1.web.app/outings/) and [EWO](https://flexspace-1.web.app/weather/) separately in the phone browser. For each app, choose Share → Add to Home Screen in Safari on iPhone (keep Open as Web App enabled), or ⋮ → Add to Home screen → Install in Chrome on Android. Launch each icon once while connected so the app and its public data can be cached. Previously viewed information may be stale offline. Clearing site data or device storage pressure can remove the cache.

### EWO daily notifications

On each desktop browser or phone open EWO → Settings → Daily notification, choose an Ottawa time and readings, then Save and grant permission. On iPhone or iPad use the installed Home Screen app (iOS or iPadOS 16.4+). Turn the switch off and save to remove the subscription. No GitHub token is needed.

Use **Test notification** to check local display permission. Save with daily notifications enabled to recheck the browser subscription and its Firestore record. After `npm run build`, `node tests/ewo-desktop.mjs` tests display and a simulated push in Chromium. This test does not contact a real push gateway.

The EWO daily notifications workflow initializes VAPID credentials once using the existing Admin service account. Manual dispatch initializes and checks the live Open-Meteo feed without sending. Keep ewo_private and ewo_delivery server-only. The browser reads the public key from ewo_config/push. Firebase anonymous authentication associates each browser with its own ewo_devices document.

Scheduled runs check twice hourly and can wait up to three hours for an upcoming reminder, rechecking the Ottawa clock while waiting. GitHub Actions is best effort. Late runs can catch up for two hours. The sender records a daily claim before delivery and expires queued messages after one hour. Delivery still depends on the browser, network, OS permissions and Focus settings. The forecast uses current conditions and full-day precipitation totals, which include snow as liquid equivalent.

## Niro EV setup from a browser

The Niro dashboard uses Kia Connect Canada through the unofficial Python adapter. Vehicle equipment, enrollment, account challenges and changes at Kia can affect availability. You can deploy the app before delivery and enable polling once the Wave appears in your Kia account.

1. In [Firebase Console](https://console.firebase.google.com/), open the existing **flexspace-1** project. For a fresh installation, create a project, register a Web app, enable Hosting, and change the project ID, verification URL and web config in the deploy workflow and src/firebase.ts. In Authentication → Sign-in method enable Google and choose a support email. Add your Hosting domain in Authentication → Settings → Authorized domains.
2. In Firestore Database create the default database in production mode if needed. Create collection **ev_config**, document **access**, with an **emails** array of strings. Enter each permitted Google account email exactly as Firebase Auth reports it. Only console administrators can edit this list. The Niro app shows Access denied until an account is included.
3. In Firebase project settings → Service accounts generate a private JSON key for the deployment account if the existing secret is unavailable. In GitHub → Settings → Secrets and variables → Actions, save the complete JSON as **FIREBASE_SERVICE_ACCOUNT**. The deploy identity needs Hosting Admin, Firebase Rules Admin and permission to access project metadata. The poller needs Cloud Datastore User. For separate least-privilege identities, put a dedicated Datastore User credential in **EV_FIREBASE_SERVICE_ACCOUNT**. The workflow prefers it for vehicle jobs. Keep the key out of the repository.
4. In GitHub add repository secrets **KIA_USERNAME**, **KIA_PASSWORD**, **KIA_PIN** (preserve leading zeros) and **KIA_VIN** for the enrolled Niro. Matching the VIN protects other cars on a shared account. Use GitHub’s secret fields directly. Interactive MFA challenges require attention in Kia Connect; unattended login support depends on Kia.
5. A push to main runs **Deploy to Firebase Hosting**, tests rules in the emulator, merges the managed rules into the active ruleset and publishes the app shell. Check the workflow result before signing in. For history expiry, in Google Cloud Console → Firestore → Time-to-live add a policy for collection group **ev_history**, timestamp field **expires_at** (30-day retention; TTL deletes may incur charges).
6. With the car enrolled, open GitHub → Actions → **Niro EV telemetry** → Run workflow → **cached** on main. Verify ev/latest has a polled_at and a vehicle reading, and ev_history contains a sample. Sign in at **/?app=niro** and compare SoC and the vehicle timestamp against Kia Connect. Check access with a second, unlisted account. Install via the browser’s Install app or iOS Share → Add to Home Screen.
7. Cached polling is scheduled every 15 minutes from 5:00 a.m. through 11:45 p.m. Ottawa time (America/Toronto). Set the GitHub Actions variable **EV_POLL_ENABLED** to **false** to pause. GitHub schedules can be delayed. A single 2026 Niro EV matching Kia Canada's four-character VIN suffix supports cached reads. Remote commands require a full VIN match.
8. To use a control, confirm it in the dashboard and run the workflow with **process_queue** within 15 minutes. Or select an explicit operation directly in Run workflow. Climate uses 20–22 °C for ten minutes. Force refresh wakes the selected vehicle. A queue worker claims each document transactionally and checks expiry and the current allowlist before sending. If a runner stops after claiming, the command stays processing to prevent accidental replay. Verify the car in Kia Connect before issuing a new request. Queued commands are never processed by the cron. Test cached reads first, then an attended Lock with the keys in hand.

### Optional instant commands with Python Cloud Functions

The default deployment uses GitHub Actions. To enable instant commands in a separate Functions deployment, use a second-generation Firestore document-created trigger on ev_commands/{id}, bind Kia credentials and VIN from Secret Manager, and initialize firebase-admin with the runtime service account. Use the same claim, act and sync functions as the Action. The handler outline is:

```python
@firestore_fn.on_document_created(document="ev_commands/{id}", secrets=KIA_SECRETS)
def on_vehicle_command(event):
    db = firestore.client()
    ref = event.data.reference
    data = claim(db.transaction(), ref, db)
    if data:
        # Connect, execute once, record completed/failed and sync cached telemetry
        # with the same exception handling as process_commands.py.
        ...
```

This is a deployment stub. Configure billing, secrets and a Datastore User runtime identity before enabling it. Share the transactional claim across workers and never replay a processing command on trigger redelivery.

### Kia Canada verification

If cached login requires verification, open Firestore → Data and GitHub Actions → Niro EV telemetry in separate tabs. Run verify_email or verify_sms manually on main. When ev_private/verification shows waiting, add a string field named code with Kia’s one-time code within four minutes. Keep leading zeros. Only enter it in Firebase Console. The job clears the code before validation, deletes the temporary document on exit and saves the recognized device ID in ev_private/device. If the job is forcibly cancelled, delete the verification document manually. Successful verification also runs a cached sync. Scheduled jobs never send codes.

### Flex Space vehicle companion v2

Open **Niro EV** from the hub or visit `/niro/`. Settings → Data and refresh reads the saved Firestore snapshot. The existing scheduled job polls Kia's cache every 15 minutes during Ottawa waking hours. A stale vehicle report can persist through a successful backend check. The visible age uses Kia’s report time. On a previously authorized tab, offline reloads can show a limited snapshot for up to 24 hours. Signing out clears that tab’s snapshot.

**Household settings.** Both allowlisted Google accounts share the target, preferred station and custom charger in `ev_config/preferences`. The four original public station tariffs remain available. Theme, colour, distance units, tab and layout preferences belong to the signed-in user on that browser. Existing appearance preferences seed the upgraded controls. A custom charger's power and price can be left blank until known.

**Install and enable alerts.** In Android Chrome use Install app. In iOS Safari use Share → Add to Home Screen, then launch from that icon. In Settings → Vehicle notifications select the desired alerts, quiet hours and unlocked delay, save, and grant browser permission. Delivery uses the most recently configured device for each user. The existing EWO daily-notifications workflow initializes the shared Web Push keys. Run it once manually if the public key is missing. Vehicle push subscriptions use a separate service-worker scope.

**Backend access.** The telemetry workflow uses the existing EV service account and Kia secrets. Its notification step needs Firestore access to the private VAPID key, delivery ledgers and device subscriptions, plus Firebase Authentication permission to read the recipient account (firebaseauth.users.get). No additional API key is required. The existing deployment workflow applies the matching household rules and builds Hosting. No document migration or index creation is required. Vehicle credentials and the VAPID private key stay on the backend.

**Reading limits.** Plotted observations use the source timestamp and existing history retention. Cached poll timestamps alone do not establish when the vehicle changed. The odometer records distance between readings. Kia daily energy totals, when present, are separate from individual trips. A percentage alone does not diagnose 12V health. The available data does not reliably distinguish an interrupted charge from a normal stop. Remote commands retain the existing full-VIN check.

**Rollback.** Revert the release commit and run the existing deployment workflow. History uses the existing collection and expiration policy. Previous versions can read the new snapshots and ignore additive metadata. Household settings and device subscriptions may be left in place. Reverting the telemetry workflow stops vehicle alert delivery.

An optional overdue-report alert can be set to 6, 12, 24 or 48 hours. Delivery checks run with the polling workflow and depend on GitHub and the push gateway. They cannot detect a complete outage of that workflow.

### Oura Journal · two private rings

Open **Oura Journal** on the Flex Space hub or visit `/oura/`. Each person signs in with Google. The empty dashboard displays their Firebase UID. For an immediate synthetic preview run `npm ci`, then `VITE_USE_MOCK_DATA=true npm run dev`. Preview mode is development-only. `.env.example` lists optional public Firebase settings.

1. In Firebase Authentication enable Google and add your Hosting domain to Authorized domains. Have each person sign in and record their UID. Each UID is a distinct owner under `oura_users/{uid}/`, containing `oura_daily/{day}`, `oura_workouts/{id}`, `oura_meta/sync_state` and admin-only `oura_secrets/oauth`. Verified Google users can read only their own daily data, workouts and status. All client writes are denied. The collector's list of owner UIDs controls who gets live ingestion.
2. Create an application in the [Oura developer portal](https://cloud.ouraring.com/oauth/applications). Register exactly `http://127.0.0.1:8787/callback` as its redirect URI. Enable daily, workout, tag and SpO₂ access. Each ring owner must consent with their own Oura account.
3. On a trusted computer with Node 24, set `OURA_CLIENT_ID` and `OURA_CLIENT_SECRET` as shell environment variables. Run `node scripts/get-oura-token.mjs`. Open the printed authorization link in the first ring owner's browser profile. The helper checks the callback state and writes the initial token to a private, git-ignored file. Repeat using the other owner's Oura browser profile. Verify the Google UID/Oura account pairing before saving the tokens. Delete the local token files after setup.
4. In GitHub → Settings → Secrets and variables → Actions, add the repository **variable** `OURA_OWNER_UIDS` as a comma-separated list of the two Firebase UIDs. Add **secrets** `OURA_CLIENT_ID`, `OURA_CLIENT_SECRET`, `FIREBASE_SERVICE_ACCOUNT_JSON` (service account JSON with Firestore read/write access), and `OURA_INITIAL_REFRESH_TOKEN`. The workflow also supports the repo's existing `FIREBASE_SERVICE_ACCOUNT` secret. For two rings the initial token secret is a JSON object such as `{"first-firebase-uid":"first-token","second-firebase-uid":"second-token"}`. A plain token works for one configured UID. Keep all four secrets outside Vite.
5. In Actions → **Sync Oura rings** → **Run workflow**, use 4 days to verify both accounts. After each succeeds, Firestore holds its rotated token and you can remove the initial-token secret. Daily sync runs at 13:00 UTC. A partial run writes available metrics, records failed endpoints in the owner's sync state and marks the action unsuccessful. For revoked consent repeat the handshake and replace only that owner's token in their admin-only document while the sync is idle.
6. For history, dispatch the workflow with a larger day count, or run `npm ci --prefix scripts` then `node scripts/backfill-oura.mjs --start=2025-01-01 --end=2025-03-31` with the same environment variables. Run backfills while the scheduled job is idle. The collector uses a per-owner lease, pages through each endpoint and writes batches of at most 400 documents. Prefer short ranges when importing years of data to stay within daily Spark quotas.
7. The existing push-to-main workflow publishes the rules and Firebase Hosting after tests. For a separate Firebase project, configure the public web settings, then run `npm run build` and `firebase deploy --only firestore:rules,hosting --project YOUR_PROJECT_ID`. No Cloud Functions, paid scheduler or Firebase billing upgrade is required. Install from the browser at `/oura/`. The service worker caches static app assets only.

Nightly metrics and the hypnogram use the longest reported long-sleep session for the day. Sleep stages are five-minute bins. Baselines use valid observations in the preceding 30 calendar days (sample standard deviation). Missing numbers are excluded. Habit comparisons use the exact next calendar day and show a separate sample count for each metric and group. History is limited by Oura consent, upstream retention and the dates imported.

Run `npm test`, `npm run build`, `npm ci --prefix scripts && node --test scripts/oura.test.mjs`, and `npm run test:firestore` for analytics, collector and security regression coverage.
