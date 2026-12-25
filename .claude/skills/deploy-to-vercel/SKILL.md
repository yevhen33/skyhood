---
name: deploy-to-vercel
description: Deploy this app to Vercel. Use when the user asks to deploy, publish a preview, push to production, roll back, or set up the Vercel project.
---

# Deploy to Vercel

Deployments go through Git: the repository is connected to a Vercel project, and only two branches are deployed: `develop` is the test site, https://dev.skyhood.app, and `main` is production on our domain. Settings live in `vercel.json`; what to configure is described in the README ("Deployment") and issue #66.

## Before a deployment

- `npm run check`, `npm run build && npm run size` and `npm run e2e` pass
- New environment variables are in `.env.example` and set in Vercel
- New external origins are in the CSP in `vercel.json`

## First setup

The project may not be connected yet. Check `.vercel/project.json` and `.vercel/repo.json` in the root, and `vercel whoami` if the CLI is installed.

The simplest way needs no CLI: the user imports `yevhen33/skyhood` at vercel.com/new. They set **Root Directory** to `apps/web` and enter these variables:

| Variable | Needed for |
| --- | --- |
| `RESEND_API_KEY`, `CONTACT_EMAIL_TO` | contact forms |
| `CONTACT_EMAIL_FROM` | only with a domain verified in Resend |
| `SITE_URL` | only with a custom domain |
| `VITE_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | error reports, optional |

The user enters secrets themselves; never ask for them in chat or print them. After that, add a rate limit for `/api/contact` in the project's Firewall.

With the CLI, if the user prefers it: `vercel login` (the user does this), then `vercel link --repo`. Ask which team if there is more than one.

## Deploying

- **Other branches** aren't deployed, to stay within the free plan's daily limit (`git.deploymentEnabled` in `vercel.json`). Look at them locally
- **Test site**: merge into `develop`. In Vercel, **Settings → Domains** assigns `dev.skyhood.app` to the Git branch `develop`. Environment variables for it are **Preview** ones, limited to the `develop` branch
- **Production**: a release pull request from `develop` into `main`, only after the user explicitly agrees. **Settings → Git → Production Branch** stays `main`; the custom domain is assigned to production
- Don't upload the project through "no account" or "claimable" deployment services.

## After production

Check on the real URL: the home page, a reload of `/search/703448`, security headers (`curl -I`), `robots.txt`, `sitemap.xml`, and one message from each form, with the user's agreement.

## Rollback

Follow `docs/rollback.md`: Instant Rollback in Vercel, then revert in `main` through a pull request and promote the new deployment. A rollback undoes neither migrations nor environment variables.
