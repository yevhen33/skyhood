# Skyhood

Weather SPA: forecasts, air quality, city search, contact forms. Runs on free plans (Vercel, Open-Meteo) and needs no account. Roadmap: issue #64.

This file wins over any skill in `.claude/skills/` and over general advice in them.

## Structure

- `apps/web`: the weather app. Paths such as `src/…`, `api/…`, `e2e/…`, `scripts/…`, `public/…` and `vercel.json` here and in the skills are relative to it
- `packages/ui` (`@skyhood/ui`): the shared design system, with Skyhood tokens, the Tailwind theme and components
- `apps/admin`: the admin panel for moderators and admins (Next.js)
- `supabase`: database configuration, SQL migrations and permission tests (#73). Local only so far. The app reaches it from `/account` and `/account/friends`, which exist only with the Supabase variables set
- The root holds the shared tooling: ESLint, Prettier, Git hooks, CI, the single `package-lock.json`, and `.env.example` / `.env.local` for all apps
- Run commands from the root. Add a dependency with `npm install <package> -w @skyhood/web`

## Stack

- React 19, TypeScript 6 (strict), Vite 8, React Router 8. A client-rendered SPA: no Next.js, SSR or Server Components
- TanStack Query for server state, Zustand for client state, zod (`zod/mini`) for API responses and forms, react-hook-form
- Tailwind 4 with the Skyhood theme from `packages/ui/src/styles`, and `@skyhood/ui` components. No SCSS, no CSS files per component, no CSS-in-JS
- `@skyhood/ui` components are our own, on native elements such as `<dialog>`: Radix dialogs and menus add `<style>` tags at runtime, which the CSP blocks
- Motion is plain CSS. No animation library
- Vercel Functions in `api/` (Node, ESM: relative imports need the `.js` extension)
- Vitest + Testing Library, Playwright (`e2e/`), PWA through `vite-plugin-pwa`

## Rules

- Colors, spacing, radii, durations and easing come from tokens, never raw values in components. The Tailwind theme has utilities only for Skyhood tokens. On a picture of the sky, put `on-sky` on the container: it switches the tokens to white and glass
- Breakpoints, mobile first: `sm` (640 px) to `xl` (1280 px)
- Every change works in light and dark theme, in English, Ukrainian and Russian, from 320 px, with a keyboard, and with `prefers-reduced-motion` (handled globally in `base.css` of `packages/ui`)
- UI text lives in `src/i18n/messages/en.ts`, `uk.ts` and `ru.ts`, never in components. Texts of secondary lazy pages go into `en.pages.ts`, `uk.pages.ts` and `ru.pages.ts` and are read with `usePageT()`, only from those pages. Plurals: `plural()` from `src/i18n/languages.ts`
- A new page is a lazy route in `src/app/routeModules.ts` with its metadata in `src/config/pageHead.ts` and a rewrite in `vercel.json`
- Initial JS has a 125 kB gzip budget, more than half of it React. `src/api/schemas.ts` (zod) stays out of it: import only its types. Load new features lazily; a new dependency needs a reason
- The CSP in `vercel.json` allows only our own scripts and styles. A new external API goes into `connect-src` (a test checks it)
- Secrets are server-only: no `VITE_` prefix, documented in `.env.example`. The repository is public
- Privacy is a feature: don't store or log personal data, and update the privacy page in every language when data flows change

## Commands

- `npm run dev`: http://localhost:8008, also serves `api/contact.ts`. Check whether it's already running first
- `npm run ui`: http://localhost:8009, every shared component in both themes
- `npm run check`: types, lint, formatting, unit tests
- `npm run build && npm run size`: bundle budgets
- `npm run e2e`: needs a fresh build; external APIs are mocked in `e2e/mocks.ts`
- `npm run db:start`, then `npm run db:test`: local database (Docker) and its permission tests. Use the project's CLI (`npx supabase`), not a global one

## Git

- `develop` is the default branch and deploys to the test site, https://dev.skyhood.app; `main` is production on our domain. Branch from `develop`: `<type>/<issue>-<short-name>`, and open pull requests against it. Conventional Commits in English
- A release is a pull request from `develop` into `main`, merged with a merge commit, only when the user asks
- No `Co-Authored-By` or "Generated with" lines in commits and pull requests
- Never skip hooks. Merge only when the user asks

## Problems found along the way

When you find a bug or problem that isn't part of the current task, create a GitHub issue for it instead of fixing it in the same pull request. No need to ask first. The steps are in `work-on-issue`, "Problems outside the issue".

## Which skill to use

One skill per question; don't stack several on the same task. If a plugin has a skill with the same name (`supabase:*`), use the project's one.

| Task                                                            | Skill                                                         |
| --------------------------------------------------------------- | ------------------------------------------------------------- |
| Work on a GitHub issue                                          | `work-on-issue`                                               |
| Compare several designs of one UI piece                         | `prototype`                                                   |
| Polish a component's look and interactions                      | `emil-design-eng`                                             |
| Gestures, sheets, springs                                       | `apple-design`                                                |
| Test a screen with worst-case data                              | `break-ui`                                                    |
| Build one animation                                             | `animate`                                                     |
| Review the motion in a diff                                     | `review-animations`                                           |
| Audit motion in the whole app                                   | `improve-animations`                                          |
| Find missing / unneeded motion                                  | `find-animation-opportunities` / `remove-animations`          |
| Motion stutters / jumps when interrupted                        | `animation-performance` / `interrupt-ui`                      |
| Name of an effect                                               | `animation-vocabulary`                                        |
| React performance / component APIs                              | `vercel-react-best-practices` / `vercel-composition-patterns` |
| Add a dependency for UI                                         | `pick-ui-library`                                             |
| Supabase: auth, realtime, keys, CLI / SQL, tables, RLS policies | `supabase` / `supabase-postgres-best-practices`               |
| shadcn/ui components (#75) only                                 | `shadcn-ui`                                                   |
| Structured data for search engines                              | `schema`                                                      |
| Drive a browser                                                 | `playwright-cli`                                              |
| Deploy                                                          | `deploy-to-vercel`                                            |
