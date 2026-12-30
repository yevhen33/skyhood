# Skyhood

Current weather and a 14-day forecast for your location or any city in the world, with advice on what
to wear. No API key needed.

**Live:** https://skyhood.app

## Quick start

Requires Node.js 24, the version that CI and Vercel use too (`engines`).

```bash
npm install
npm run dev        # http://localhost:8008
```

## Scripts

The repository uses npm workspaces: the app is in `apps/web`, the shared design system in `packages/ui`, the shared tooling in the root. Run these from the root; paths in this file such as `src/`, `api/`, `e2e/` and `vercel.json` are relative to `apps/web`.

| Command                       | What it does                                             |
| ----------------------------- | -------------------------------------------------------- |
| `npm run dev`                 | Dev server with HMR                                      |
| `npm run build`               | Type-check and build to `apps/web/dist/`                 |
| `npm run preview`             | Serve the production build                               |
| `npm run ui`                  | Page with every shared component, on port 8009           |
| `npm run admin`               | Admin panel (`apps/admin`) in development, on port 8010  |
| `npm run build:admin`         | Production build of the admin panel                      |
| `npm test`                    | Run unit and component tests (Vitest)                    |
| `npm run test:coverage`       | Tests with coverage; fails below 90/85/90/90 %           |
| `npm run e2e`                 | Playwright E2E smoke tests (run `npm run build` first)   |
| `npm run lint`                | ESLint (TypeScript, React Hooks, a11y)                   |
| `npm run check`               | Typecheck + lint + format check + tests (CI)             |
| `npm run generate-pwa-assets` | Regenerate favicon and PWA icons from `public/icon.svg`  |
| `npm run size`                | Check gzip bundle budgets (run after `build`)            |
| `npm run analyze`             | Build with a bundle treemap in `dist/stats.html`         |
| `npm run db:start`            | Local Supabase (needs Docker); `npm run db:stop` ends it |
| `npm run db:test`             | Permission tests of the local database                   |
| `npm run db:reset`            | Recreate the local database from the migrations          |

### E2E tests

`e2e/` holds Playwright smoke tests that run against the production build (`vite preview`) with every external API mocked (`e2e/mocks.ts`; a request without a mock fails the test). They cover geolocation granted and denied, keyboard search → city page → deep-link reload, the theme and the language surviving a reload, Russian and Ukrainian browsers getting the UI in their language, form validation, the 404 page, and no horizontal scroll at 320 and 375 px in every language. First run: `npx playwright install chromium`. CI uploads the report and traces when a test fails.

### Database

Accounts (#73) are in progress: `supabase/` holds the database. There are two hosted projects, both in the EU: `skyhood` for production and `skyhood-test` for the test site. Weather and news don't need it.

`npm run db:start` runs it in Docker on ports 553xx, with Studio at http://localhost:55323. Each change is a new file from `npx supabase migration new <name> </dev/null` (without the redirect the command can wait for input); apply it with `npm run db:reset`, which also erases local data.

After a merge into `develop`, once CI is green, `.github/workflows/migrate.yml` applies new migrations to the test project. It needs a GitHub environment `test`, with the secret `SUPABASE_DB_URL`: the **Session pooler** address from **Connect** in Supabase, with the database password in it (GitHub's machines can't reach the direct address over IPv6). Limit the environment to the branch `develop` before adding the secret: GitHub creates a missing environment without limits, and then a workflow on any branch could read it. The test site is deployed a few minutes earlier than its database, so a migration must also work with the code before and after it: add first, remove in a later pull request. Never change a migration that has been merged; write a new one. When two open pull requests replace the same function, give the one merged last the later date, or the test project keeps the older version.

Production gets its migrations by hand, after a release: **Actions → Migrate the production database → Run workflow** on `main`. It only lists what is new until **apply** is ticked. It needs a GitHub environment `production`, limited to the branch `main` before the secret is added, with its own `SUPABASE_DB_URL`.

A free Supabase project pauses after 7 days without activity, so `.github/workflows/keep-awake.yml` queries each hosted one daily. A failed run means that a database doesn't answer: a paused one is resumed in the Supabase dashboard.

- `profiles`: username, display name (at first the one from Google), avatar (a key of our own picture, empty for initials) and visibility. Created with the account, deleted with it. The email stays in Supabase Auth
- `user_access`: role (`user`, `moderator`, `admin`) and status (`active`, `suspended` until a date, `banned`). Users can read their own row; nobody can change it through the API
- Accounts are only for Google sign-in: a trigger on `auth.users` forgets a new address and refuses a password, both of which the sign-in service offers to every session. Every hosted project needs **Authentication → Sign In / Providers → Email** turned off: the trigger doesn't see new accounts
- `friend_requests`, `friendships`, `blocks`, `profile_hidden_from`: each user sees only their own rows. Deleting a row declines or cancels a request, ends a friendship, unblocks or stops hiding
- Functions for the app: `count_search`, then `search_people` with the same text, within a minute (start of a username, at most 10 results, 30 a minute and 500 a day; counted in a call of its own, because a caller can make a call that returns rows fail, which undoes the count), `send_friend_request` (30 a day; accepts if the other person asked first), `accept_friend_request`, `block_person` and `my_people` (friends, requests, blocked and hidden-from people with their names). A person who is hidden, blocked, banned or unknown gives the same `person_not_found`. `send_friend_request` and `report_person` return a refusal instead of raising it, so that an ordinary refused attempt counts too
- Online status (#143): each person tracks on a private Realtime channel `presence:<id>:<epoch>` while Skyhood is open in a tab in use, and friends listen there. Policies on `realtime.messages` let only the owner track and only allowed friends listen, both ways: a friend sees you only if you both show your status to each other. `profiles.presence` (`friends`, `chosen`, `nobody`) and `presence_chosen` keep the setting, changed through `set_presence`; `presence_friends` lists the channels the caller may join. Realtime checks the policies only on join and token refresh, so taking a right away moves channels to a new epoch: changing the setting, unfriending, blocking, hiding the profile and suspending or banning; clients read their channels again every minute. Realtime allows 100 channels per connection and 100 joins a second for the whole project, so with more than 90 friends the app opens extra connections (up to 290 friends) and joins through one queue. Nothing about being online is stored, so there is no "last seen". Production needs **Realtime → Settings → Allow public access to channels** turned off
- `reports`: reasons and notes for moderators. Users send them with `report_person` (10 a day) and can't read them. A report is open, in progress (taken by a staff member) or closed with a decision and a reason
- Moderation (#75): staff call `take_reports`, `close_reports` (no violation, hide the name, suspend for 1, 7 or 30 days, ban), `suspend_person`, `ban_person`, `lift_restriction`, `hide_name` and, admins only, `set_role` and `delete_person`. A moderator acts only on users, an admin also on moderators; nobody on themselves, and the last admin keeps the role and the account. Staff need a second factor (`aal2`) for any of it, including reading reports, profiles and access
- `moderation_actions`: one entry per decision (who, about whom, what, why, when). Staff read it; nobody changes or deletes it, not even the database owner. Deleting an account keeps the entries without the person
- A ban or suspension works at once for everything that goes through the database, also in open sessions; the session itself ends when its token expires (1 hour)
- New tables and functions are private until a migration grants access. `supabase/tests` checks the rights of guests, users, moderators and admins

To try accounts locally, at http://localhost:8008/account and `/account/friends` and `/account/settings` (from the button in the header; an invite link is `/account/friends?add=<username>`):

1. In Google Cloud, create an OAuth client of type _Web application_ with the redirect URI `http://127.0.0.1:55321/auth/v1/callback`
2. Put its `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` into `.env.local` in the repository root, then run `npm run db:stop` and `npm run db:start`
3. Copy `VITE_SUPABASE_URL` (API URL), `VITE_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` there from `npx supabase status`, and restart `npm run dev`

`VITE_ACCOUNTS_HIDDEN=true` hides the button in the header from everyone who isn't signed in, while `/account` works: for trying accounts on the live site first. Without the Supabase variables the pages don't exist and the Supabase client is never downloaded. `api/account.ts` deletes the account of the person who calls it. It uses the secret key, as do `api/contact.ts` (stores messages) and `api/push-check.ts` (weather warnings); nothing else does. A hosted project also needs its `https://` and `wss://` origins in `connect-src` in `vercel.json` (a test lists them). To run the permission tests on it: `npx supabase test db --remote=<project ref>`; they undo everything they write, but count rows, so run them while the project has no users.

Appoint the first admin by hand, in the SQL editor:

```sql
update public.user_access set role = 'admin'
where user_id = (select id from auth.users where email = '<email>');
```

## Git hooks (husky)

Installed automatically by `npm install`.

- **pre-commit**: lint-staged (ESLint `--fix` + Prettier on staged files), typecheck, tests
- **pre-push**: full `npm run check` + production build

## CI and security

- **CI** (`.github/workflows/ci.yml`): `npm audit` on production deps (fails on high/critical), then typecheck, lint, format check, tests and build. Separate jobs run the E2E tests, Lighthouse and the database permission tests
- **CodeQL** (`.github/workflows/codeql.yml`): `security-extended` analysis on PRs, `main`, `develop` and weekly
- **Dependabot**: weekly npm updates (minor/patch grouped, majors separate) and GitHub Actions updates; actions are pinned to commit SHAs
- Secret scanning with push protection is enabled for the repository

### Performance budgets

CI fails when the build goes over budget (`scripts/check-bundle-size.mjs`): initial JS ≤ 125 kB gzip, initial CSS ≤ 9 kB, forms chunk ≤ 20 kB. A Lighthouse job (`lighthouserc.json`, mobile, 3 runs) requires Performance ≥ 90, Accessibility ≥ 95, CLS < 0.1 and LCP < 3.5 s, and warns above the 2.5 s LCP target (simulated slow 4G with live weather APIs varies by ±0.1–0.3 s between runs, so the hard limit catches regressions rather than noise). Both post their numbers to the job summary.

To stay within the budget, new pages and large features are lazy routes and bring their own texts: put them in `*.pages.ts` and read them with `usePageT()`, not in the main dictionaries, which every visitor downloads.

## Deployment

Two branches deploy:

| Branch              | Where                                                    | What gets there                                     |
| ------------------- | -------------------------------------------------------- | --------------------------------------------------- |
| `develop` (default) | test site: https://dev.skyhood.app, open but not indexed | every merged pull request                           |
| `main`              | production: https://skyhood.app                          | releases: a pull request from `develop` into `main` |

Only these two branches are deployed (`git.deploymentEnabled` in each app's `vercel.json`): the free plan limits deployments per day, and every push used one for each app. Look at a pull request locally. To deploy another branch, allow it there in that branch. In Vercel, the production branch is `main`, and **Settings → Domains** assigns `dev.skyhood.app` to the Git branch `develop`, and **Settings → Deployment Protection → Exceptions** opens it to people without a Vercel account. Vercel itself lets search engines index such an address, so `vercel.json` sends `X-Robots-Tag: noindex` there. The address is also in the redirect URLs of the test site's Supabase project. Variables of the test site are **Preview** variables limited to `develop`; it should use its own Supabase project, never production's.

The app is a static SPA, configured for [Vercel](https://vercel.com/) in `apps/web/vercel.json`. In the Vercel project, set **Root Directory** to `apps/web`:

- **SPA fallback:** every path except `/assets/*` is rewritten to `app.html` (the app without the head tags of a page), so deep links like `/search/703448` survive a reload.
- **Security headers:** a strict Content-Security-Policy (`script-src 'self'`, only the weather APIs in `connect-src`), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, HSTS.
- **Caching:** hashed files in `/assets/` are cached for a year; HTML is revalidated on every visit.

- **SEO:** set `SITE_URL` (e.g. `https://weather.example`) for production builds. On Vercel it falls back to the project's production domain. It is needed for the absolute `og:image` / `og:url` tags, `sitemap.xml` and the `Sitemap:` line in `robots.txt`; without it the build warns and leaves them out. Each page sets its own title, meta description and canonical URL at runtime. Link-preview bots don't run JS, so they see the Open Graph tags prerendered at build time and `public/og-image.jpg`.

- **Languages:** Ukrainian and Russian pages have addresses of their own, `/uk/…` and `/ru/…`; English has no prefix. `src/app/LanguageRouter.tsx` keeps the address and the language in step, so links in the app are written without a language. An address without one opens in the reader's language. The build writes an HTML file per page and language with its title, description and `hreflang` links; a new page needs its rewrites in `vercel.json` (a test checks them).

- **Shared links:** the address names the sender's language (`/uk/search/702550`, `/uk` for the home page). Links of the old kind (`?lang=uk`) still work. Bots that do not run JavaScript, AI assistants among them, get the title and the text of a page in that language: the weather of a city and the news from `api/city-preview.ts`, the other pages from `dist/bots`, which the build writes. The picture of a city with its name comes from `api/share-picture.ts`. After a design change, run `node scripts/generate-share-pictures.mjs` in `apps/web`.

- **Precipitation map:** `api/rain-map.ts` lists the hours and `api/rain-tile.ts` draws a tile from the ECMWF IFS model (about 9 km, hourly) in Open-Meteo's open data on AWS, without keys. The tiles exist for zoom 3 only and never change, so Vercel's CDN keeps them for two days; a new one takes 4 small requests. Files hold the sum of the hour that ends at their time, so an hour is read from the file of the next. `@openmeteo/file-reader` is under GPL-2.0 and must stay on the server (a test checks it). The base map is OpenFreeMap through MapLibre, loaded only when someone scrolls to the map; disputed borders are left out. The forecast mixes several models, so the two can differ. `npm run dev` serves it too, `npm run preview` doesn't.
- **News:** `api/news.ts` combines earthquakes (USGS), storms and volcanoes (NASA EONET), floods, wildfires and droughts (GDACS) and the El Niño status (NOAA) into one list, without keys or settings. GDACS data is under CC BY 4.0, and the page credits it: `docs/permissions/gdacs.md`. Vercel's CDN keeps the answer for 15 minutes, so visitors rarely reach the sources. If one source fails, the list says which is missing. The importance rules are constants at the top of the file; the reasons are in #67 and #121. With Supabase set, it also reads the staff's decisions (`public_news_decisions`: event ids only, within 2 seconds): hidden events are left out and up to 3 pinned ones come first, so a decision reaches visitors after the 15 minutes of the cache. With few visitors it takes up to 75: an old list is still answered for an hour while it's being renewed. Without an answer from Supabase the news goes out as it is and is cached for 2 minutes. `npm run dev` serves it too, `npm run preview` doesn't.
- **Contact forms:** `api/contact.ts` stores each message in `contact_messages` when `VITE_SUPABASE_URL` and `SUPABASE_SECRET_KEY` are set, and then emails the owner only a notice without the message (linking `SKYHOOD_ADMIN_URL`, if set). Without Supabase, or when storing fails, the message is emailed in full. Emails go through [Resend](https://resend.com): set `RESEND_API_KEY` and `CONTACT_EMAIL_TO` (server-only; never prefix them with `VITE_`). Without a verified domain, `CONTACT_EMAIL_TO` must be the address of your Resend account; with one, set `CONTACT_EMAIL_FROM` too. Unset, the forms show an error. `npm run dev` serves the function locally with the values from `.env.local` in the repository root; `npm run preview` doesn't. The function checks the origin, size and fields and has a honeypot. It takes 5 messages in 10 minutes and 8 a day from one visitor, and 20 an hour and 80 a day from everyone (`src/lib/contactLimit.ts`), on any host. Visitors are told apart by the last address in `X-Forwarded-For`, as on Vercel; on a host with more proxies in front, or none, set their number in `CONTACT_TRUSTED_PROXIES`. The visitor's address is only kept in memory, so that count starts again with each copy of the function; the total is also kept by the database. A rate limit for `/api/contact` in the Vercel project's Firewall is a useful extra: it stops a flood before the function runs.
- **Account emails:** `api/account.ts` sends a welcome email after the first sign-in and a confirmation after an account is deleted, through the same Resend account. They need `RESEND_API_KEY` and a sender on a verified domain in `CONTACT_EMAIL_FROM`; without them nothing is sent and accounts work the same. Consent to news by email is stored in `newsletter_consents`.
- **Queued emails:** when staff suspend, block or delete an account, or an admin starts a newsletter, the emails wait in the database. `private.request_emails` calls `api/send-emails.ts` at once and, while anything waits, every 10 minutes. It uses the address and the secret of the weather warnings below (`push_check_url`, `push_check_secret`, `PUSH_CHECK_SECRET`), so set those up even without push keys; without them nothing is sent. Resend's free plan sends 100 emails a day, so at most 50 of them are news (`private.newsletter_quota_left`). `api/unsubscribe.ts` withdraws the consent by the key in each email, also from the mail app's own button.

- **Weather warnings:** people with an account can get push notifications about dangerous weather in the cities they choose in the account settings. Every hour a `pg_cron` job calls `api/push-check.ts`, which reads the forecasts and sends them. To set it up:
  1. Run `npx web-push generate-vapid-keys` and set `VITE_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Changing them later cuts off every subscribed browser
  2. Set `PUSH_CHECK_SECRET` to a long random text, next to `VITE_SUPABASE_URL` and `SUPABASE_SECRET_KEY`, and deploy
  3. In the SQL editor of the Supabase project, put the address and the same secret into Vault:

     ```sql
     select vault.create_secret('https://<site>/api/push-check', 'push_check_url');
     select vault.create_secret('<PUSH_CHECK_SECRET>', 'push_check_secret');
     ```

  Without the keys nobody is offered warnings, and without the Vault entries the job does nothing.

- **Visit counts:** Vercel Web Analytics, without cookies (`src/lib/visits.ts`). Click **Enable** under _Analytics_ in the Vercel project first; its script exists from the next deployment on. Only Vercel's production build counts (`VITE_COUNT_VISITS`, `false` turns it off). The browser reports the type of page (`/search/[id]`), never the city, query strings or usernames. The free plan has 50,000 page views a month and shows the last month. The privacy page describes it only in builds where it's on.
- **Error reporting (optional):** set `VITE_SENTRY_DSN` to send uncaught errors, error-boundary crashes and unexpected query errors (e.g. an API that changed shape) to Sentry, plus Web Vitals for a sample of visits (`VITE_SENTRY_TRACES_SAMPLE_RATE`, default 0.1). Unset, Sentry isn't even downloaded. Events are scrubbed in the browser: no user or IP, cookies, headers or query strings (which hold coordinates and search text), and no console breadcrumbs. Also enable _Prevent storing of IP addresses_ in the Sentry project. With `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` set at build time, hidden source maps are uploaded and then deleted from `dist/`, so they are never served. The privacy page lists Sentry only in builds where it's enabled. See `.env.example`.

### Admin panel

`apps/admin` is a separate Next.js app for moderators and admins (#75), with its own Vercel project: **Root Directory** `apps/admin` (`vercel.json` there installs from the root: on its own Vercel leaves out the root's tools, and `husky` fails), the variables `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and its address in the Supabase project's redirect URLs (`https://<admin address>/auth/callback`).

- **Sign-in:** Google, then a code from an authenticator app (TOTP). The first time, staff scan a QR code to add it. Without the second factor the database refuses staff everything, so the panel can't be opened with a stolen password alone
- **Who gets in:** `src/proxy.ts` checks every request: guests go to `/sign-in`, signed-in people who aren't active moderators or admins to `/no-access`, staff without the second factor to `/mfa`. The database checks the role and the factor again on every call (#168)
- **No Supabase in the browser:** everything runs on the panel's server with the staff member's own session in cookies that scripts can't read, never with the secret key. The CSP allows only our scripts and styles, with a nonce per request
- **Overview** (`/`): totals only, nothing that identifies a person: accounts (new in 7 and 30 days), active accounts (signed in within 7 and 30 days), reported people (new and in progress), restricted accounts, new messages (admins only) and sign-ups per UTC day for 30 days. `staff_overview` and `staff_signups_by_day` compute them in the database for staff with 2FA
- **Reports** (`/reports`): one row per reported person, in the tabs New, In progress and Closed. The panel on the right shows the reasons and the reporters' notes (never who reported). A moderator can take the reports, then decide: no violation, hide the name, suspend for 1, 7 or 30 days, or ban, always with a reason for the log. Reports about staff go to an admin. Every decision goes through `take_reports` / `close_reports`, which check rank and write the action log
- **Users** (`/users`): search by username or name, then a card per person with status, counters (reports about them, their reports, friends), the log of decisions about them, role and profile. Staff can lift a restriction, hide the name or ban; admins also change the role (`set_role`), see the email and delete the account (`delete_person`). Only allowed buttons are shown, every action needs a reason, and the database checks again. `staff_person_summary` gives staff the counters and the last sign-in, and the email to admins only
- **Action log** (`/log`): every entry of `moderation_actions`, newest first, 50 per page. Filters by staff member, person (username), action and dates live in the address, so a filtered view can be shared; the user card links to its person's log. The panel only reads: staff have no write access to the log, and not even the database owner can change it
- **News** (`/news`): the events of the site's `/api/news` (address in `SKYHOOD_WEB_URL`), with Pin, Hide and Unpin, and the hidden ones with Bring back. Every decision needs a reason, goes through `pin_news_event`, `hide_news_event` or `clear_news_decision` and is logged; `news_decisions` keeps the event id, a title and who decided
- **Messages** (`/messages`, admins only, since they hold email addresses): feedback and ideas from the contact forms in the tabs New, Read and Archive, with Reply (mailto), Keep and Delete. `contact_messages` is written only by `api/contact.ts` with the secret key; a daily `pg_cron` job deletes messages 90 days after arrival unless an admin kept them, and a kept one stays until deleted
- **Newsletter** (`/newsletter`, admins only): one draft in three languages. "Send to everyone" works only after a test of exactly the same texts has reached the admin, goes only to people who turned the news on, and can't be stopped. The list shows how many were sent
- **Locally:** `npm run db:start`, put `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (or the `VITE_` ones) from `npx supabase status` into `.env.local`, then `npm run admin`. Google sign-in needs the OAuth client from "Database" above. Make yourself an admin with the SQL there

If a deployment breaks production, follow `docs/rollback.md`.

`npm run preview` serves the build with the same headers, so CSP problems show up locally. When the app starts calling a new origin, add it to `connect-src` in `vercel.json` (a test fails if an API URL is missing).

## Features

1. **Home**: weather where you are (browser geolocation): now, the next 24 hours, 14 days with details of each, air quality and pollen, sunrise and sunset. One line says when rain or snow starts or ends, another what to wear and take along, a third the best time for a walk. The sky behind it follows the weather and the time of day. If you deny location access, it shows your first favorite city, or else the main city of your time zone, or else Kyiv, and tells you why.
2. **Search**: city autocomplete from the 2nd character, with keyboard navigation (↑/↓/Enter/Esc). A panel under the header field on desktop, a full screen on phones (`/search`). Favorite and recent cities show their current temperatures; favorites can be reordered and removed, with Undo.
3. **City page** (`/search/:id`): the same screen for a city, which can be added to favorites.
4. **News**: strong earthquakes, hurricanes, volcanic eruptions, floods, wildfires and droughts around the world, with a filter kept in the address, and the state of El Niño. Titles are in the user's language; place names stay in English, as the sources give them. It can show only events around the user or a saved city; the distance is computed in the browser, so no coordinates are sent. The weather screen has a card when something important happened nearby. The last list opens offline and says how old it is.
5. **About**: what the app does, GitHub links and two collapsible forms (feedback and ideas) with validation. With Supabase set, the `api/contact.ts` function stores the messages for the admin panel and deletes them after 90 days unless an admin keeps them; without it, it emails them to the site owner.
6. **Light / dark / system theme**: remembered in `localStorage` and applied before first paint, with no flash.
7. **English, Ukrainian and Russian**: the first visit follows the browser language (English if the app doesn't have it); the choice in the header's settings is remembered in `localStorage` (`skyhood:language`). Dates, numbers, units, weather descriptions and city names (Open-Meteo and BigDataCloud are asked for the same language) all follow it. English ships in the main bundle; the other dictionaries are separate chunks, and the one needed is loaded before the first render. Texts of the News, About, Privacy, Terms and 404 pages (`en.pages.ts`, `uk.pages.ts`, `ru.pages.ts`) load with those pages.
8. **Installable and offline-ready (PWA)**: a service worker (`vite-plugin-pwa`) precaches the app shell; API responses are cached network-first as an offline fallback. The last forecasts are persisted (`skyhood:query-cache`, 24 h, reset on every new build), so they open instantly and offline. A toast offers to reload when a new version is deployed. The service worker only runs in production builds (`npm run build && npm run preview`).

## Tech stack

- React 19, TypeScript 6, Vite 8
- React Router 8, TanStack Query 5 (server state), Zustand 5 (theme, language, units, places)
- React Hook Form + Zod (forms)
- Self-hosted `Onest` font (`@fontsource-variable`), no third-party font CDN
- Tailwind CSS 4 with Skyhood design tokens in `packages/ui`
- Vitest + Testing Library

## Project structure

```
apps/web/       The weather app
  api/          Vercel Functions
  e2e/          Playwright tests
  public/       Icons, sky pictures (scripts/generate-sky.mjs) and static files
  scripts/      Bundle budget, Lighthouse summary, API in dev
  src/          See below
apps/admin/     Admin panel for moderators and admins (Next.js)
packages/ui/    Design tokens, Tailwind theme and shared components
supabase/       Local database: configuration, migrations, permission tests
```

```
src/
  api/          Open-Meteo client, response → domain mapping
  app/          App shell, routes, QueryClient
  components/   UI components (one folder each: .tsx + tests)
  hooks/        Data hooks (react-query), theme, language, debounce
  i18n/         Languages and the en / uk / ru message dictionaries (uk and ru are typed against en)
  lib/          Pure helpers: formatting, WMO weather codes, geolocation, storage
  pages/        Route components (lazy-loaded except Home)
  store/        Zustand stores: theme, language, units, places
  styles/       The Tailwind entry file
  test/         Test setup, fixtures, render helpers
```

## Data sources

- Weather and geocoding: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
- Precipitation map: ECMWF IFS (CC BY 4.0) through Open-Meteo; base map [OpenFreeMap](https://openfreemap.org/), © OpenMapTiles, © OpenStreetMap contributors (ODbL)
- City name from coordinates: [BigDataCloud](https://www.bigdatacloud.com/) client-side reverse geocoding
