# How to update dotsecurity.com

1. **Make your change on a branch.** You never edit the live site directly.
2. **Open a pull request (PR).** Within about 2 minutes, Cloudflare comments a **private preview link** on it. Sign in with your DOT Microsoft account to view it (outside reviewers get a one-time code by email).
3. **Get approval** from Cory, Jeff Leder or Jeff Richards on the PR.
4. **Merge.** The change is live in about a minute.

Nothing goes live without an approved PR, and every change can be undone.

**This repo is public.** Anyone can see branches and pull requests while you work on them, so only commit what is ready to be public (no embargoed announcements, personal data or internal notes).

## Making the change

**Ask Claude (easiest).** Open Claude Code on the `dotsecurity-website` repo and describe what you want, attaching any text or images:

> Add a new insights post titled "…" with the attached text and image. Open a pull request.

Claude follows the repo's rules: it works on a branch, opens the PR, and doesn't touch the cookie or tracking setup.

**Or edit on github.com.** Open the file → pencil icon → edit → **Create a new branch for this commit and start a pull request**.

## Removing or renaming a page

Old links live on in Google, ads, and emails. Add a line to `public/_redirects`:

```
/old-page   /new-page   301
```

Claude does this for you if you tell it the page moved.

## Ask Jeff Leder first if your change…

- adds a tracking pixel, analytics tag, chat widget, video embed, or anything else from another company
- adds or changes a form
- changes the cookie banner, privacy policy, or cookie policy

These need a privacy review. The automated check blocks most of them anyway, and the PR shows a red ✗ explaining why.

## Undoing a mistake

Open the merged PR on GitHub → **Revert** → approve and merge the new PR. Or ask Jeff Leder, who can roll back in seconds.

## Who to ask

| Question | Person |
|---|---|
| What should the page say? Can it go live? | Cory |
| Preview link broken, site down, check failed | Jeff Leder |
| Form submissions not arriving | Jeff Leder (HubSpot embed today; Halo later) |
