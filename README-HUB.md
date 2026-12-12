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
| `linkedin/people.json` / `people.csv` | 454 people to connect with, across 109 companies. Fields are ONLY `name`, `company`, `title`, `linkedinUrl`, `wave`, `priority` |
| `linkedin/README.md` | How the people list was built and how to update it |
| `jobs-data/companies.json` | 139 target companies: company, wave, veg label, products, location, website, hiring evidence (no email addresses) |
| branch `netlify-static` | The integrated static app with three tabs — Training, Jobs, LinkedIn — deployed on Netlify. This is the phone-friendly daily-use app |

## The three tabs (netlify-static app)

- **Training** — the existing QA/QC interview training (15 modules,
  57 lessons, Priya's coursework panels, lesson audio, story videos).
  Progress is stored on the device.
- **Jobs** — live job listings from the public Scrapling feed
  (`MrAnkit007/scrapling-job-feed`, `latest.json`), food-filtered by
  default, plus target companies and search shortcuts. Each person
  (Ankit / Priya) has their own Interested / Applied tracker and their
  own vegetarian-only toggle.
- **LinkedIn** — a daily connect queue through the 454 people. Pick
  Ankit or Priya, pick a daily goal (10 / 15 / 20), tap
  **Open LinkedIn profile**, send the connection request in the LinkedIn
  app, come back, tap **Done — Next**. Skip and Undo are there if needed.

## Rules for Ankit, Priya, and their Muse

1. **LinkedIn outreach data is name, company, job title, LinkedIn URL
   only.** Never publish or share scraped email addresses or phone
   numbers, and never add them to this repo.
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
3. Pull current listings from the Scrapling feed
   `https://raw.githubusercontent.com/MrAnkit007/scrapling-job-feed/main/latest.json`
   (fields: title, company, location, url, posted_date, snippet, source,
   fetched_at), food-filter them, and respect each person's vegetarian
   setting.
4. Help Priya work the LinkedIn daily queue in the Netlify app under her
   own name so progress stays separate from Ankit's.

## Progress sync — read this

The Netlify app stores LinkedIn/Jobs/training progress in the phone
browser (localStorage). **It does not sync between phones or browsers.**
Use the LinkedIn tab's Export progress button to download a progress JSON
file, and Import progress on the other device to continue there. If you
want progress in GitHub, commit only the exported progress file (it
contains LinkedIn profile URLs you have connected with and dates — no
personal contact details).

## Updating the people list

Regenerate with `linkedin/build-people.py` from the wave source files, or
edit `people.json` / `people.csv` keeping the same six fields and the
name/company/title/URL-only rule. Keep `priority` sequential; the app
works through people in priority order. After updating `people.json` on
`main`, copy the same file into the static app (`src/people.json`) on
`netlify-static` so the phone app sees the new list.

## Deploy note

Netlify deploys the `netlify-static` branch. Pushing to that branch
triggers a redeploy; give it a minute, then hard-refresh on the phone.
The training lesson audio is hotlinked from this repo's `main` branch, so
the repo must stay public for Listen to keep working.

## Google Sheets is the database

The shared database is the Google Sheet **"Target Food Companies - Ankit
(12 Dec 2026)"** (private — Ankit shares it with Priya manually; it needs
her Google email, which is not in this repo). Tabs:

- **Companies** (139 target companies) and **People** (the original
  searched list). The People tab contains private contact columns, so
  **never share this sheet as anyone-with-the-link public**.
- **Progress** — one row per person (454), keyed by LinkedIn URL, with
  Ankit status/date and Priya status/date. This is what the app syncs.
- **Jobs** — shared job tracker (title, company, location, link, veg
  label, Ankit/Priya status, date added, notes).

The phone app never reads the sheet directly. It talks to a small Google
Apps Script web app bound to the sheet (code in `google-sheets/Code.gs`,
deploy steps in `google-sheets/README.md`):

- Reading returns sanitised JSON only — people name/company/title/URL,
  progress, and jobs. Private contact columns are never returned.
- Writing (Done/Skip, job status) requires a PIN that Ankit sets in
  Apps Script Properties and enters once in the app on each phone. The
  PIN is never in this repo.
- Until Ankit deploys the Apps Script and pastes its URL + PIN into the
  app settings, the app runs on its bundled people list + on-phone
  progress and says so. After that, progress syncs to the sheet and
  everyone sees the same state.

Terry (or Priya's Muse, with sheet access) can update the sheet through
the Google Sheets connector: add new people rows to Progress (LinkedIn
URL, name, company, title, wave, priority), new companies to Companies,
and tracked jobs to Jobs — the app picks them up on refresh. Keep the
same columns, never add contact emails to Progress/Jobs, and never make
the sheet public.
