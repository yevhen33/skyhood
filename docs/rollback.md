# Rolling back a bad deployment

What to do when production breaks after a merge into `main`. Part of #66.

## 1. Put the last good version back

Fastest, in the Vercel dashboard: **Deployments** → the last deployment that worked → **⋯** → **Instant Rollback**. It takes seconds and doesn't rebuild.

With the CLI (`vercel login` once): `vercel rollback` goes back to the previous production deployment, `vercel rollback <deployment-url>` to a chosen one.

The Hobby plan may only allow the previous production deployment. If the bad change is older, redeploy a good commit instead: **Deployments** → that deployment → **Redeploy**.

## 2. Fix `main`

After a rollback, Vercel stops putting new deployments of `main` on the production domain until a deployment is promoted again. So:

1. Revert the bad commit in a pull request: `git revert -m 1 <merge-commit>` on a new branch, then the usual checks.
2. After the merge, open the new deployment in Vercel and **Promote to Production**. Only then does `main` deploy to production automatically again.

## 3. Check what a rollback doesn't undo

- **Database.** Supabase migrations stay applied. Write a new migration that undoes the change; never edit or delete one that already ran. Roll back the app first only if the old app still works with the new schema
- **Environment variables.** They belong to the project, not the deployment: a changed or removed variable stays changed. Restore it, then redeploy
- **Installed apps (PWA).** People who opened the bad version have its files cached. The rolled-back version is new to their service worker, so they get the update prompt on their next visit
- **`/api/news`.** The CDN may serve the bad answer for up to 15 minutes and then a while longer while it renews it. **Settings** → **Caches** → **Purge** clears it at once
- **Emails already sent** by the contact forms stay sent

## 4. Afterwards

Write an issue about what broke, why the checks missed it, and a test that would have caught it.
