# CLAUDE.md: dotsecurity.com content

This repo holds the content of DOT Security's public website: plain HTML, CSS, JS and images in `public/`. A merge to `main` publishes to dotsecurity.com. Most people asking you for changes are content editors, not engineers.

The build and hosting setup lives in a separate repo that only Jeff can change, so this repo is content only.

## This repo is public
Anyone can read every branch, pull request and commit, including work in progress. Don't commit anything that isn't ready to be public: embargoed announcements, unreleased results, customer names without approval, personal data, credentials, or internal notes. Deleting a commit later doesn't unpublish it.

## How to make changes
- Always work on a new branch and open a pull request. `main` only accepts approved PRs.
- Give the PR a plain-English title and description, written for a non-technical approver: what changed, which pages, and why.
- When a page is removed or its URL changes, add a 301 line to `public/_redirects` (`/old /new 301`).
- Every PR is checked automatically, and a failed check shows on the PR with the reason. Fix what it reports.
- Only add files under `public/`. The build rejects anything new at the top of the repo, such as `package.json`, `.env` or config files.
- Put new images in `public/`. Posts migrated from the old site may keep their `res.cloudinary.com` and `media.impactmit.com` image URLs until those images are moved here.

## Hard rules (privacy and compliance)
- The CookieYes `<script id="cookieyes" data-cfasync="false" …>` tag is the **first script in `<head>` on every page**. Don't move, defer, async or remove it.
- Don't add third-party scripts, pixels, tags, chat widgets or iframes (analytics, ads, video, maps) unless the user explicitly asks. When they do, gate the script with CookieYes (`type="text/plain" data-cookieyes="cookieyes-<category>"`), and tell the user in the PR description that it **needs a human cookie-compliance review before merge**.
- Forms are embedded HubSpot forms (gated by CookieYes) until Halo forms replace them. Don't build custom form handlers or collect personal data any other way.
- Pages share a header and footer copied into every HTML file. A nav or footer change must be made in every page.
- The site stays static: no server code and no secrets.

## Writing
- Use US English.
- Use the security industry's own terms accurately. Don't swap in looser marketing synonyms for SEO.
