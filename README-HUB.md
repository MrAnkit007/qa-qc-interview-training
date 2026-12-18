# Food Science Hub — Training, Jobs, LinkedIn

A shared hub for Ankit and Priya to prepare for food-science interviews and
search for food-science jobs together (target: land roles in January 2027,
ideally at the same workplace).

This repository is **public**. Everything in the hub folders below is
sanitised: no personal email addresses, phone numbers, referee details,
scraped contact emails, API keys, tokens, or databases. Keep it that way —
never commit filled-in personal profiles or private notes here.

## What is where

| Folder / file | What it is |
|---|---|
| repo root (existing) | Food QA QC Interview Training Muse space code (branch `main`) + lesson audio in `audio/` |
| `job-applications/` | Sanitised basis code of the Job Applications Muse space: job fetch logic, filters, vegetarian classification, tracker, resume/cover-letter generation structure. Personal profile defaults are placeholders — see `job-applications/README.md` and `job-applications/profile-template.json` |
| `linkedin/people.json` / `people.csv` | 517 people to connect with, across 121 companies. Fields are ONLY `name`, `company`, `title`, `linkedinUrl`, `wave`, `priority` |
| `linkedin/README.md` | How the people list was built and how to update it |
| `jobs-data/companies.json` | 139 target companies: company, wave, veg label, products, location, website, hiring evidence (no email addresses) |
| `jobs-sync/` (main branch) | Script that appends newly fetched jobs to the Google Sheet Jobs tab, deduped by Listing URL; existing rows and statuses are never touched |
| branch `netlify-static` | The integrated static app with three tabs — Training, Jobs, LinkedIn — deployed on **Vercel** at https://food-science-hub.vercel.app (primary host). This is the phone-friendly daily-use app |

## The three tabs (netlify-static app)

- **Training** — the existing QA/QC interview training (15 modules,
  57 lessons, Priya's coursework panels, lesson audio, story videos).
  Progress is stored on the device.
- **Jobs** — a true copy of the Job Applications space UI in the same
  Duolingo style: green hero ("Find the role. Send the right
  application."), 5 stat tiles, hamburger drawer, and the 6 space
  screens — Jobs, My profile, Companies, Tracker, Documents,
  Internships — plus Agencies in the drawer. Job cards keep the exact
  space order (age chip, title, company, badges, salary/location/
  board/posted, summary, key requirements, sponsorship, then View /
  Copy / Create resume + cover / Mark as applied). Reads the shared
  Google Sheet Jobs tab first; falls back to the public Scrapling feed,
  food-filtered, and says so on screen. Each person (Ankit / Priya)
  has their own tracker (Saved/Applied/Interview/Offer/Rejected/
  Withdrawn, statuses sync, notes/dates stay on the phone), profile
  (18 fields, this phone only), saved jobs, hidden employers and
  vegetarian toggle (default ON for Ankit, OFF for Priya). Board
  fetching, document generation and email reveals run in Job
  Applications — the same buttons here say so plainly and refresh /
  copy the job pack instead of faking it.
- **LinkedIn** — a daily connect queue through the 517 people. Pick
  Ankit or Priya, pick a daily goal (10 / 15 / 20, default 15), tap
  **Open LinkedIn profile**, send the connection request yourself in
  the LinkedIn app (no automation), come back, tap **Done — Next**.
  Skip and Undo are there if needed. The same card also shows the
  person's email (Copy / mailto / Mark emailed / Mark replied) once
  the sync PIN is entered — emails load PIN-only from the private
  sheet and are never in this repo or the public page code.

## Rules for Ankit, Priya, and their Muse

1. **LinkedIn outreach data in this repo is name, company, job title,
   LinkedIn URL only.** Never publish or share scraped email addresses
   or phone numbers, and never add them to this repo. In the app,
   emails appear only after the sync PIN is entered (PIN-checked
   `peopleEmails` POST from the private sheet; the public GET stays
   email-free).
2. **Vegetarian rule (Ankit):** Ankit does not work for meat, poultry,
   seafood or other animal-killing companies. For Ankit's job search,
   keep the vegetarian filter ON and do not shortlist non-vegetarian
   employers for him. People in `people.json` with wave
   `Priya - non-veg` work at non-vegetarian employers — they are not for
   Ankit's outreach queue. Priya's own preference is hers to set with the
   per-person toggle; do not assume it.
3. **Personal profiles stay local.** Fill `profile-template.json` /
   the Job Applications profile on your own device or in your own Muse
   space. Never commit a filled profile, resume with contact details,
   referee details, or application documents to this public repo.
4. **No keys or tokens in the repo, ever.** If a tool needs an API key,
   it lives in that tool's secure settings, not in code or commits.
5. **Honest job data only.** Do not invent job listings, deadlines, or
   contact details. Check a listing is still live before applying.

## How Priya's Muse should use this repo for job search

1. Read `linkedin/people.json` and `jobs-data/companies.json` for target
   companies and people (name/company/title/URL only).
2. Read `job-applications/README.md`, then use the basis code to build or
   run a Job Applications space for Priya with her own profile filled in
   locally (placeholders in the code must be replaced with her real
   details in her copy only — never pushed back here).
3. Current listings live in the Google Sheet Jobs tab (see below).
   Without sheet access, pull them from the Scrapling feed
   `https://raw.githubusercontent.com/MrAnkit007/scrapling-job-feed/main/latest.json`
   (fields: title, company, location, url, posted_date, snippet, source,
   fetched_at), food-filter them, and respect each person's vegetarian
   setting.
4. Help Priya work the LinkedIn daily queue in the Vercel app
   (https://food-science-hub.vercel.app) under her
   own name so progress stays separate from Ankit's.

## Progress sync — read this

LinkedIn/Jobs progress syncs through the Google Sheet (below) once the
PIN is entered in the app's sync Settings on each phone — the deployed
Apps Script URL is already built into the app as the default:
`https://script.google.com/macros/s/AKfycbzCwuJqiIr5ROS6HlDyGW7Fwwzd0LKOqP5Z4xagPiN1svVEPWsM72vp6DUgIlE76-l-Nw/exec`
Training progress stays in the phone browser (localStorage) and does not
sync. The LinkedIn tab's Export/Import progress buttons remain as a
backup (the exported file contains LinkedIn profile URLs and dates — no
personal contact details).

## Updating the people list

Regenerate with `linkedin/build-people.py` from the wave source files, or
edit `people.json` / `people.csv` keeping the same six fields and the
name/company/title/URL-only rule. Keep `priority` sequential; the app
works through people in priority order. After updating `people.json` on
`main`, copy the same file into the static app (`src/people.json`) on
`netlify-static` so the phone app sees the new list.

## Deploy note — Vercel is primary, Netlify is legacy

**Primary host: Vercel** — https://food-science-hub.vercel.app
(project `food-science-hub`). Ankit chose Vercel over Netlify on
12 Dec 2026 after Netlify silently kept serving an old build. The old
Netlify site (beautiful-conkies-03cbf5.netlify.app) is legacy/backup
only — do not send people there, and do not spend effort fixing it.
Note phone storage (training progress, sync PIN) is per-domain, so it
starts fresh on the Vercel domain.

The Vercel project is **not Git-linked yet**, so pushes to
`netlify-static` do NOT auto-deploy. One-time dashboard step for Ankit
to enable auto-deploy: Vercel dashboard > `food-science-hub` project >
Settings > Git > Connect Git Repository > GitHub >
`MrAnkit007/qa-qc-interview-training`, then set **Production Branch**
to `netlify-static` (build `npm run build`, output `dist`, root
directory repo root — already set on the project). Until that is done,
redeploy manually after pushing to `netlify-static`: Muse does this
through the Vercel connector (`create_deployment`, project
`food-science-hub`, target `production`, gitSource GitHub org
`MrAnkit007`, repo `qa-qc-interview-training`, ref `netlify-static`,
sha = branch head), then verifies the deployment is READY and the
alias serves the hub before claiming it live.

The training lesson audio is hotlinked from this repo's `main` branch, so
the repo must stay public for Listen to keep working.

## Google Sheets is the database

The shared database is the Google Sheet **"Target Food Companies - Ankit
(12 Dec 2026)"** (private — shared with Priya as editor; never public). Tabs:

- **Companies** (139 target companies) and **People** (the original
  searched list). The People tab contains private contact columns, so
  **never share this sheet as anyone-with-the-link public**.
- **Progress** — one row per person (517), keyed by LinkedIn URL, with
  Ankit status/date and Priya status/date. This is what the app syncs.
- **Jobs** — the fetched-jobs database: Title | Company | Location |
  Board/Source | Posted date | Salary | Veg label | VETASSESS tier |
  Entry-level | Agency | Listing URL | Date fetched | Ankit status |
  Priya status | Notes, then 18 rich card columns appended right
  (Snippet, Key points, Duty score/label/matched, VETASSESS
  label/note/duties, Sponsorship, Experience reason, Meat reason, Veg
  friendly, Full description saved, Description chars/fetched, Saved
  in space, Expired, Experience level). Seeded with 138
  relevance-gated jobs and kept current by the sync script in
  `jobs-sync/` (main branch), deduped by Listing URL: new jobs are
  appended and existing rows get ONLY their rich columns refreshed —
  the original 15 columns, statuses and notes are never overwritten.
  Full description text is deliberately not synced through the sheet
  (every app load would grow by ~500KB); it stays in Job
  Applications. NOTE: the deployed Apps Script must be redeployed
  with the current `google-sheets/Code.gs` before the rich fields
  reach the app — until then cards degrade gracefully to the thin
  fields. Veg and non-veg jobs are both stored; the veg
  label is a view filter in the app (non-veg hidden only while a
  person's vegetarian toggle is on; mixed/unknown stay visible and
  labelled), not a storage filter. The app reads this tab first via
  the Apps Script, then falls back to the Scrapling feed.

The phone app never reads the sheet directly. It talks to a small Google
Apps Script web app bound to the sheet (code in `google-sheets/Code.gs`,
deploy steps in `google-sheets/README.md`):

- Reading (GET, no PIN) returns sanitised JSON only — people
  name/company/title/URL, progress, and jobs. Private contact columns
  are never returned by GET.
- Writing (Done/Skip, job status, emailed/replied marks) and reading
  contact emails (`peopleEmails`) require the PIN set in Apps Script
  Properties. The PIN is never in this repo; Ankit and Priya each enter
  it once in the app's sync Settings on their phone. Marks persist in
  the sheet's "Contact marks" tab.
- Deployed 12 Dec 2026 (execute as Ankit, access Anyone, PIN-protected
  writes): `https://script.google.com/macros/s/AKfycbzCwuJqiIr5ROS6HlDyGW7Fwwzd0LKOqP5Z4xagPiN1svVEPWsM72vp6DUgIlE76-l-Nw/exec`
  The app uses this URL by default; Settings can override it. Verified
  live: GET returns sanitised people/jobs with no email addresses,
  wrong PIN is rejected, correct PIN writes progress/job status.
  The 18 Dec 2026 `peopleEmails`/`contactMark` actions need the new
  `Code.gs` pasted in and deployed as a new version before emails
  appear in the hub.

Terry (or Priya's Muse, with sheet access) can update the sheet through
the Google Sheets connector: add new people rows to Progress (LinkedIn
URL, name, company, title, wave, priority) and new companies to
Companies — the app picks them up on refresh. New fetched jobs go in
through the `jobs-sync/` script (append-only, deduped by Listing URL),
not by rewriting the Jobs tab. Keep the same columns, never add contact
details to Progress/Jobs, and never make the sheet public. The sheet's
own ID is not in this repo and must stay out of it.
