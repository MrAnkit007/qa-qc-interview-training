# Job Applications — Muse space (sanitised basis code)

A food-science job-search space for Muse: fetch and filter Australian
food-science roles (QA/QC, food technology, regulatory affairs, R&D/NPD,
food safety, food analysis), track applications, generate tailored resumes
and cover letters from your own profile, build interview-prep packs, and
keep a contacts list for outreach.

This export is **basis code only**. It contains no personal profile, no
contacts, no database, and no API keys. Each person (Ankit, Priya, or
anyone else) runs their own copy with their own profile filled in locally.

## Layout

- `client/` — React client (`client/src/App.tsx` is the main UI)
- `server/src/` — space actions, schema, and privileged fetchers
  (`actions.ts`, `schema.ts`, `privileged.ts`)
- `drizzle/` — SQL migrations + `meta/_journal.json`
- `space.json`, `package.json`, `tsconfig.base.json`, `bunfig.toml` —
  space/build configuration
- `profile-template.json` — empty profile shape to fill in locally
- `SANITISATION-REPORT.md` — what was removed/replaced in this export

Excluded on purpose: the live database (`app.db`), `node_modules`, build
output (`dist/`, `dist-cvm/`), audits/harness state, the space icon
(binary), and `bun.lock` (regenerated on install).

## Running / extending it as a Muse space

1. Hand this folder to your Muse (or drop it in as a TypeScript space
   source) and ask Muse to build/run it as a space. The space slug is
   `job-applications` (`space.json`); rename it if you run a second copy.
2. On first run the profile is seeded with placeholders
   (`SEED_PROFILE` in `server/src/actions.ts`: "YOUR NAME",
   "your.email@example.com", "[Fill in: ...]" fields). Replace them via
   the space's **My profile** tab — see `profile-template.json` for the
   field list. Do the same for the motivation story placeholders in the
   resume/interview-prep prompts ("[Fill in: your motivation story]").
3. Optional integrations are settings-driven and start empty: each person
   enters **their own** keys/tokens in the space settings (e.g. Apify,
   Adzuna, Apollo, Firecrawl, LinkedIn proxy). Keys live in the space's
   local settings table, never in source. Never paste a key into code,
   chat, or a commit.
4. To extend it, ask your Muse to edit `client/src/App.tsx` /
   `server/src/actions.ts` and rebuild the space. Keep personal edits
   (profile, contacts, keys) in the running space's database/settings —
   not in this source tree.

## Placeholders to fill locally

- Name, email, phone, LinkedIn URL, suburb/city
- Summary, education (degree, university, GPA, subjects), experience,
  skills, certifications, languages
- Referees (name, title, organisation, email, phone) — private, never publish
- Target roles and target locations
- Your motivation story ("why this field") in the generation prompts
- Industry focus / excluded industries (see vegetarian rule below)

**Never commit a filled-in personal profile to a public repo.** If you
fork this publicly, keep `SEED_PROFILE` as placeholders and
`profile-template.json` empty.

## Scrapling job feed

The space can import a daily public job feed published by the Scrapling
pipeline to the public GitHub repo `MrAnkit007/scrapling-job-feed`
(`latest.json`, read with one GET; see `SCRAPLING_FEED_URL` in
`server/src/actions.ts`). Each record carries public listing fields only:
`title`, `company`, `location`, `url`, `posted_date`, `snippet`,
`source`, `fetched_at`. No keys or personal details are in the feed, and
imported rows still pass through the space's normal relevance, location,
vegetarian and PR/citizenship filters.

## Vegetarian rule (per person)

Vegetarian filtering is a **per-person preference**, not a property of
the code. Defaults ship as: industry focus on brewery, bakery/biscuits,
juice & beverages, snacks, confectionery, plant-based and similar;
excluded industries cover meat, poultry, seafood and slaughter-related
sectors (`DEFAULT_INDUSTRY_FOCUS` / `DEFAULT_EXCLUDED_INDUSTRIES` in
`server/src/actions.ts`). The vegetarian view filter is view-only —
fetching stores all relevant roles and each person chooses what they
see and apply to. If your rule differs, edit your profile's industry
focus/exclusions locally; do not bake one person's rule into shared code
as a hard fetch block.

## Privacy rules for anyone publishing a fork

- Never publish personal data: emails, phone numbers, referee contacts,
  home suburb/address, visa details, or a filled-in profile.
- Never publish contacts lists (names + work emails of third parties).
  The seeded contacts list was emptied in this export for that reason.
- Never publish API keys/tokens or proxy URLs. Rotate any key that was
  ever pasted into chat or committed.
- Keep the database (`app.db`) out of git — it holds profile, contacts,
  applications and settings (including keys).
