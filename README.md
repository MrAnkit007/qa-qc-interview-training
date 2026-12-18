# Food Science Hub — Training, Jobs, LinkedIn

One static app with three tabs, in a uniform Duolingo-style design
(Nunito, bright green/blue/purple per tab, chunky 3D buttons, rounded
cards, dark/light/auto theme):

- **Training** — the Food QA QC Interview Training app, unchanged
  content and behaviour. Progress key `fq-state-v1` (plus `fq-theme`,
  `fq-how-dismissed`), so existing progress on the same origin carries
  over. Its own Today/Learn/Practice/Reference nav sits above the hub nav.
- **Jobs** — live job feed with an honest food-relevance filter
  (off-target generic roles hidden until toggled on), vegetarian-companies
  toggle (default on for Ankit, off for Priya), per-person
  Interested/Applied tracker, SEEK/LinkedIn search shortcuts, target
  companies list, shared saved jobs, and add-a-job.
- **LinkedIn** — daily-quest connect queue, one person at a time:
  Ankit/Priya picker with separate progress, daily goal 10/15/20,
  streak/XP tiles, Open profile, Done — Next, Skip, Back/Undo,
  company filter, progress export/import.

## Run, build, deploy

```sh
npm install
npm run dev      # local development
npm run build    # tsc + vite build -> dist/
npm run preview  # serve the production build locally
```

Deploy: Netlify, build command `npm run build`, publish `dist/`
(`netlify.toml` already set, with SPA fallback). No server, no env vars.

## Data files

- `src/people.json` — LinkedIn queue: `{name, company, title,
  linkedinUrl, wave, priority}` (517 people at build time; people whose
  wave marks them for Priya are hidden from Ankit's list).
- `src/companies.json` — target companies: `{company, wave, vegLabel,
  products, location, website, hiringEvidence}` (139 at build time).
- Jobs feed is fetched live in the browser from the public
  scrapling-job-feed `latest.json`; if it cannot load, the tab says so
  plainly and shows no listings rather than stale or invented ones.

To refresh people/companies: replace the JSON file and rebuild/redeploy.

## Shared-list sync (Google Sheets)

Progress syncs between phones through a Google Sheet behind a deployed
Apps Script web app. `src/hubConfig.ts` holds the deployed
`APPS_SCRIPT_URL` as the default (`https://script.google.com/macros/s/AKfycbzCwuJqiIr5ROS6HlDyGW7Fwwzd0LKOqP5Z4xagPiN1svVEPWsM72vp6DUgIlE76-l-Nw/exec` — never commit the PIN).
Each phone enters the PIN once in the app's sync Settings (Jobs or
LinkedIn tab; Settings can override the URL); the PIN is stored only on
that phone (`hub-sync-v1`).

Contract the Apps Script implements:

- `GET {url}` → `{people: [{name, company, title, linkedinUrl, wave,
  priority, ankitStatus, ankitDate, priyaStatus, priyaDate}],
  jobs: [{title, company, location, link, vegLabel, ankitStatus,
  priyaStatus, dateAdded, notes}], companies?: [...]}`.
  Sheet people replace the bundled list when non-empty; sheet statuses
  seed local progress.
- `POST {url}` with a `text/plain` body containing JSON (avoids CORS
  preflight): `{pin, action: "progress", person, linkedinUrl, status,
  date}`, `{pin, action: "jobStatus", person, link, status}`,
  `{pin, action: "addJob", job: {...}}`,
  `{pin, action: "peopleEmails"}` (contact emails + emailed/replied
  marks — PIN-only; the GET never returns emails and emails are never
  bundled in the app), and `{pin, action: "contactMark", person,
  linkedinUrl, name, company, field, value, date}`.
  Fetched emails cache on the phone (`hub-emails-v1`) and are cleared
  when the PIN/address changes or is removed. The LinkedIn daily-quest
  card, job-card Find-people panel and Companies show the email with
  Copy / mailto / quality flag and per-person Mark emailed/replied.

Writes are optimistic and queued offline (`hub-sync-queue-v1`, stored
without the PIN), retrying on load, on reconnect, and on Refresh. The
app shows plain-word status: Saved / Saving… / Will sync when online /
Using saved list on this phone.

## Progress storage — read this

Without sync set up, all progress lives in the phone's browser
localStorage (`hub-linkedin-v1-ankit/priya`, `hub-jobs-v1-ankit/priya`,
training `fq-state-v1`) and **does not sync between phones**. LinkedIn
progress can be moved manually with Export/Import on that tab. Clearing
site data erases local progress; the shared sheet is the durable copy
once sync is configured.
