---
name: work-on-issue
description: Use when the user says "work on issue", "pick up issue", pastes a GitHub issue URL, or references a GitHub issue number to implement. Also use when the user asks to "work through the backlog" or "start on the next p0 issue".
---

# Work on a GitHub issue

Takes one issue from `yevhen33/skyhood` to a pull request that is ready to merge. Project rules are in the root `CLAUDE.md`.

## GitHub account

The active `gh` account on this machine may be someone else's. Use the owner's token for every `gh` call and don't run `gh auth switch`:

```bash
export GH_TOKEN=$(gh auth token --user yevhen33)
```

## 1. Choose and check

1. Take the number from the request. For "next" or "the backlog", take the highest priority open issue, `p0` before `p1` before `p2`, and say which one in a sentence. Order within a priority: the roadmap, #64.
2. Read it: `gh issue view <number> --comments`.
3. Stop and tell the user when:
   - it's closed or already solved in the code;
   - something in its **Dependencies** is still open and really blocks it;
   - it's labelled `epic`: propose how to split it and wait for approval.
4. Check the issue against the current code. Paths and numbers in it may be out of date.

## 2. Plan

- **Small** (a few files, obvious solution): say the approach in one or two sentences and start.
- **Larger**, or with a choice only the user can make (look, behaviour, privacy, cost, a new service): show a short plan first and wait for approval. Cover the files, data flow, tests, and what the user has to set up.

## 3. Implement

1. `git status`. Uncommitted work that isn't yours stays untouched: ask.
2. Branch from fresh `develop`: `feat/`, `fix/`, `perf/`, `refactor/`, `docs/` or `chore/`, then `<number>-<short-name>`.
3. Write the code and its tests: logic, error paths, every language where text changes.
4. For UI changes, look at the result in a browser at 320 px and on desktop, in both themes and every language. Say so if you couldn't.

## 4. Verify

```bash
npm run check
npm run build && npm run size
npm run e2e
```

Then read your whole diff once as a reviewer. Fix what belongs to the issue, including anything your change broke. For the rest, see "Problems outside the issue".

Then run a code review on the branch and act on it, before merging — never merge a branch that hasn't been reviewed:

- `/code-review high <base>..HEAD`, where `<base>` is the commit the branch started from (usually the merge base with `develop`). Wait for it to finish.
- Treat its findings together with your own read: fix every real one (at least everything `important`), and note why you're leaving any you don't. Re-run `npm run check` after the fixes.
- Verify UI changes in a browser at 320 px and on desktop, in both themes and every language (step 3); say so if you couldn't.

## 5. Pull request

1. Stage files by name, never `git add -A`. Never commit `.env*` files except `.env.example`.
2. Conventional Commit in English. No attribution lines. Never `--no-verify`.
3. Push and open the pull request against `develop`:
   - **Summary** with `Closes #<number>`, or `Refs #<number>` if something is still unverified
   - **Changes**
   - **Test plan**: ticked only for what you ran
   - **Deploy notes**: environment variables, Vercel settings, or "none"
4. Wait for CI: `gh pr checks <pr> --watch`. Fix failures at their cause.
5. Answer review comments with a fix or a reason.

## Problems outside the issue

Applies at every step, and to work without an issue too. A bug or problem that the current pull request isn't about becomes a new issue:

1. Confirm it's real: reproduce it or point to the code. A guess goes into the report to the user, not into an issue.
2. Search for a duplicate, closed ones included: `gh issue list --state all --search "<keywords>"`. If there is one, add what's new as a comment.
3. Create it in English with `gh issue create`: what happens, how to reproduce it, where in the code (`file:line`), what is expected, acceptance criteria, and "Found while working on #<number>". Add a type label and a priority (`p0`, `p1` or `p2`).
4. Carry on with the current task. If the problem blocks it, stop and tell the user.

**Security problems and leaked secrets or personal data:** the repository is public, so don't create an issue. Tell the user directly, at once.

## 6. Finish

- Don't merge until the user says so. After the merge, check that the issue is closed, tick it in #64, and update local `develop`. Production (`main`) gets it with the next release.
- Report: what changed, the pull request link, what you verified, links to the issues you created, what the user still has to do.
