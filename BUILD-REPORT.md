# Food Science Hub — build report

Built locally at `~/workspace/food-science-hub-staging/hub-app/` from a
copy of `~/workspace/qa-qc-static-vercel/` (original untouched; no push,
no deploy, live spaces and Netlify site untouched). `node_modules` in
the staging folder is a symlink to the base app's, for build/test only —
exclude it (and `dist/`, `*.tsbuildinfo`) from any manifest/commit;
`.gitignore` already covers all three.

## What was built

- **Hub shell** (`src/Hub.tsx`): bottom nav Training (green) | Jobs
  (blue) | LinkedIn (purple), pill active state, shared Ankit/Priya
  picker state (`hub-person-v1`), Light/Dark/Auto theme writing the
  existing `fq-theme` key. Jobs/LinkedIn are code-split (lazy chunks).
- **Training**: existing app wrapped unchanged — `src/App.tsx`,
  `src/api.ts`, `src/data.ts`, `src/priya.ts` and all other training
  source files are byte-identical to base (diff-verified), so
  `fq-state-v1` progress, audio and video wiring are untouched. Its
  sub-nav stacks directly above the hub nav (CSS lift in `theme.css`);
  its Today header/progress row are restyled as quest banner + stat
  card by CSS only.
- **LinkedIn daily quest**: one person at a time from `src/people.json`
  (454 people, copied from the sibling builder's file, md5-matched;
  385 shown to Ankit — 69 whose wave marks them for Priya/non-veg are
  hidden from his list with an on-screen note; Priya sees all 454).
  Separate progress per person (`hub-linkedin-v1-ankit/priya`:
  doneUrls, skippedUrls, history stack, dailyCounts, goal), goal
  10/15/20, streak/XP/today/done stat tiles, chunky progress bars,
  Open LinkedIn profile (new tab), Done — Next (+10 XP message),
  Skip, Back/Undo, company/name filter, completion state with
  bring-back-skipped, export/import progress JSON.
- **Jobs**: live feed fetched client-side (wrapper `jobs` array);
  two-tier food-relevance filter on by default (title signal, or
  quality/technical/lab role at a food-context company; hospitality/
  sales excluded) with honest counts and a show-all toggle;
  vegetarian-companies toggle (default on Ankit, off Priya, persisted
  per person in `hub-jobs-v1-*`); search; per-person Interested/Applied
  tracker; SEEK/LinkedIn search-phrase shortcuts; target companies
  from `src/companies.json` (139, md5-matched to sibling file) with
  veg label + website; shared saved jobs; add-a-job form.
- **Design**: one Duolingo-style system across all tabs mirroring the
  Job Applications tokens (Nunito 600–900; green #58cc02/#46a302/
  #d7ffb8; blue #1cb0f6/#1899d6/#ddf4ff; yellow #ffc800/#e0a800;
  purple #ce82ff; red #ff4b4b; text #3c3c3c, dim #777, border #e5e5e5,
  radius 24px; dark bg #131f24). Chunky 3D buttons (4px bottom shadow,
  press-down), super-rounded 2px-border cards, quest banners
  (green Training / blue Jobs / purple LinkedIn), stat tiles, chunky
  progress bars. Training variable names remapped onto the tokens, so
  lesson text stays fully readable in both themes. No emojis (lucide
  icons), no browser dialogues, no tech text on screen.
- **Google Sheets sync** (`src/hubConfig.ts`, `src/hubSync.ts`,
  `src/SyncSettings.tsx`): `APPS_SCRIPT_URL` placeholder `""`; Settings
  section on Jobs + LinkedIn to paste URL + PIN once per phone
  (`hub-sync-v1`, PIN never in code/repo/queue). GET merges sheet
  people (replace bundled when non-empty) and seeds progress from
  statuses/dates; sheet jobs shown as shared saved jobs with seeded
  tracker; sheet companies replace bundled when present. POSTs use
  `text/plain` JSON bodies: `progress`, `jobStatus`, `addJob` exactly
  as specified. Optimistic UI + offline queue (`hub-sync-queue-v1`,
  payloads stored without PIN), retry on load/online/Refresh, plain-
  word status (Saved / Saving… / Will sync when online / Using saved
  list on this phone), last sheet payload cached for offline fallback.
  Unconfigured/failed fetch falls back to bundled data + localStorage
  with an honest on-screen note; export/import remains.

## Build

`npm run build` succeeds (tsc + vite). Output: main JS 1,250 kB
(gzip 397 kB — mostly pre-existing training content), Jobs chunk
59 kB, LinkedIn chunk 105 kB (includes 454 people), sync settings
6.5 kB, CSS 29.8 kB. Vite's >500 kB chunk warning applies to the
pre-existing training bundle, as in the base app.

## Verified (headless Chromium, 390×844, vite preview of dist/)

Main suite 41/41 checks passed, sync suite 18/18, no page errors, no
dialogs. Covered:

- All 3 tabs render; training sub-nav stacks above hub nav with no
  overlap; horizontal overflow 0px on every tab.
- Dark theme toggled on Training, persisted, still applied after
  reload and on hub tabs; light toggle on hub header works.
- LinkedIn Done/Skip/Undo, goal selector, today-vs-goal, Ankit/Priya
  progress separation, company filter empty state, reload
  persistence, export download, import into the other person.
- Jobs: feed counts line (203 in feed · 10 food-relevant · showing
  10), veg default on for Ankit / off for Priya, tracker persistence
  and separation, show-all reveals 203, shortcuts and 139 companies
  render. Seeded `fq-state-v1` byte-untouched after using hub tabs.
- Sync against a local mock Apps Script server: fallback note and
  bundled list when unconfigured; settings save; sheet people replace
  bundled (3 total, 1 seeded done, today count seeded from date);
  progress POST with PIN and `text/plain` content type; offline
  action queued with plain-word status and no PIN in the queue;
  queue flushed on Refresh; shared saved jobs, seeded jobStatus,
  addJob POST + optimistic display.
- Screenshots of all 3 tabs in light and dark at 390px inspected
  visually: quest banners, stat tiles, chunky buttons, per-tab nav
  colours and active pills all render as designed in both themes.

## NOT verified / honest limits

- **Live feed fetch from a real browser**: sandbox Chromium has no
  external egress (`ERR_TUNNEL_CONNECTION_FAILED`), which did verify
  the honest fallback message with zero fake listings. Feed parsing/
  filtering was verified by serving the real feed payload (fetched
  byte-identical via curl: 203 jobs, fetched 2026-12-12) through
  request interception. A real phone on the deployed site still needs
  one live check.
- **Real Apps Script endpoint**: only the local mock implementing the
  specified contract was tested. The coordinator's Sheet/Apps Script
  must match the contract in README.md; first real-phone setup is the
  true test (especially Apps Script redirect/CORS behaviour on POST).
- **Nunito font** could not load in the sandbox (same egress block);
  screenshots show the rounded system fallback. On a real phone the
  Google Fonts import loads Nunito as in the Job Applications space.
- Training lesson audio/video playback not re-tested (code and wiring
  byte-identical to base; only the skin changed).
- iOS safe-area behaviour of the stacked navs not tested on a real
  iPhone; offsets use `env(safe-area-inset-bottom)`.

## Changed / new files vs base `qa-qc-static-vercel` (manifest)

New:
- `src/Hub.tsx`
- `src/JobsTab.tsx`
- `src/LinkedInTab.tsx`
- `src/SyncSettings.tsx`
- `src/hubConfig.ts`
- `src/hubShared.tsx`
- `src/hubSync.ts`
- `src/people.json` (454 entries)
- `src/companies.json` (139 entries)

Changed:
- `index.html` (title: Food Science Hub)
- `package.json` (name/description only; no dependency changes)
- `src/main.tsx` (renders Hub instead of App)
- `src/theme.css` (Duolingo design system + hub nav stacking)
- `README.md` (hub run/build/deploy, data, sync contract)
- `BUILD-REPORT.md` (this file)
- `AGENTS.md` (hub section appended)

Everything else — including all training source, assets, `netlify.toml`,
`vite.config.ts`, `tsconfig.json`, `package-lock.json`, `.gitignore`,
`DATA-PLAN.md`, `icon.webp`, `public/` — is byte-identical to base.
Exclude `node_modules` (symlink), `dist/`, `tsconfig.tsbuildinfo`.

## Update — fetched-jobs sheet database (12 Dec 2026)

The Sheet Jobs tab is now a fetched-jobs database (138 seeded,
relevance-gated jobs; columns Title | Company | Location |
Board/Source | Posted date | Salary | Veg label | VETASSESS tier |
Entry-level | Agency | Listing URL | Date fetched | Ankit status |
Priya status | Notes; deduped by Listing URL; veg + non-veg both
stored, veg is a view filter). Incremental changes only; no push or
deploy by the builder.

- **Apps Script** (`google-sheets/Code.gs`, push-main staging): jobs
  mapping is header-name based and whitelist-only, returning
  `{title, company, location, board, postedDate, salary, vegLabel,
  vetassessTier, entryLevel, agency, link, dateFetched, ankitStatus,
  priyaStatus, notes}`. Old-shape `Link` / `Date added` headers still
  read and write (fallback aliases). `jobStatus`/`addJob` match by
  Listing URL (then old Link), append new-shape rows, dedupe on add.
  The sheet ID is not in the code.
- **App** (`src/JobsTab.tsx`, `src/hubSync.ts`): source priority is
  shared sheet list (when sync is set up and it returns jobs) ->
  Scrapling feed fallback (food-filtered, with an honest on-screen
  note when the sheet was empty/unreachable) -> honest empty state.
  Sheet jobs get no food-keyword filter (already gated) and honest
  counts ("N jobs in the shared list · showing M"). Cards show board,
  posted date, salary when present, and veg label / VETASSESS tier /
  entry-level / agency chips (agency name shown when the cell holds
  one). Veg toggle default ON Ankit / OFF Priya hides only
  non-veg-labelled sheet jobs; mixed/unknown stay visible, labelled.
  Per-person Interested/Applied still POSTs `jobStatus` (now also
  carrying title/company/board/tier so a feed job first marked from
  the fallback creates a complete sheet row). Hand-added jobs while
  in feed mode stay in the shared-saved section and do not switch
  the primary source. Duolingo style, 390px, dark/light, no emojis,
  no dialogs, no tech text on screen — unchanged.
- **Build**: `npm run build` succeeds (tsc + vite). Jobs chunk
  60.7 kB, LinkedIn 104.8 kB, sync settings 6.5 kB, CSS 29.8 kB,
  main 1,250.7 kB (pre-existing training bundle, >500 kB warning as
  before).

### Verified for this update (headless Chromium, 390x844, dist/)

- Mock Apps Script returning new-shape jobs (4 rows: veg / non-veg /
  mixed / unknown): 29/29 checks passed across sheet mode, feed
  fallback (unconfigured), and configured-but-empty-sheet fallback.
  Covered honest counts, non-veg hidden for Ankit by default and
  visible for Priya by default, mixed/unknown shown and labelled, no
  food filter on sheet jobs, chips/salary/board/posted/notes render,
  seeded per-person tracker, veg toggle reveal, `jobStatus` POST
  (text/plain, PIN, person/link/status + title/board/tier), feed
  food+veg filtering and counts, empty-sheet fallback note, 0px
  horizontal overflow, no dialogs/page errors. Light and dark
  screenshots inspected.
- `Code.gs` under stubbed Apps Script globals: 10/10 checks — new
  fields mapped, exact whitelist keys, private extra column not
  leaked, `jobStatus` matched by Listing URL (trailing slash
  tolerated), `addJob` appends new-shape row and dedupes, wrong PIN
  rejected unchanged, old-shape Link/Date added sheet still reads
  and writes. `node --check` on a `.js` copy passes.

### NOT verified for this update

- The real Sheet / real deployed Apps Script (138 seeded rows, real
  label/tier/agency cell values) — only mocks/stubs above. First
  real-phone refresh after the coordinator pushes + redeploys the
  script is the true test, especially chip rendering for whatever
  exact strings the seeded veg/tier/entry/agency cells contain.
- Live Scrapling feed from a real browser (sandbox egress; feed was
  route-intercepted with a 3-row payload). Training audio/video and
  LinkedIn tab unchanged, not re-tested.

### Incremental changed files (vs previous push)

- push-netlify: `src/JobsTab.tsx`, `src/hubSync.ts`,
  `BUILD-REPORT.md`, `README-HUB.md`
- push-main: `google-sheets/Code.gs`, `README-HUB.md`

## Sync 2026-12-12 — module explainer videos
- All 15 modules embed YouTube Unlisted explainer videos via new src/ModuleVideos.tsx, rendered under module header in src/App.tsx (embed patch applied on top of hub version, swab data-URI import preserved; Hub/Jobs/LinkedIn untouched). DATA-PLAN.md updated with video list. Build passes (2293 modules), bundle contains module video IDs, zero speechSynthesis, headless 390px Training/Jobs/LinkedIn tabs present, 0px overflow.
