# Sanitisation report — Job Applications basis-code export

Export date: 12 Dec 2026. Source was read-only; the live space was not
modified. No GitHub push, no visibility change. This report contains
counts and categories only — no personal values.

## Files copied (27)

- `client/src/` — 5 files (App.tsx, api.ts, globals.d.ts, main.tsx, theme.css)
- `client/index.html`, `client/build.mjs`, `client/tsconfig.json`
- `server/src/` — 3 files (actions.ts, privileged.ts, schema.ts)
- `server/tsconfig.json`
- `drizzle/` — 10 SQL migrations + `meta/_journal.json`
- `package.json`, `space.json`, `tsconfig.base.json`, `bunfig.toml`

Added for the export (3): `README.md`, `profile-template.json`, this report.

## Files excluded

- `app.db` (live database: profile, contacts, applications, settings/keys)
- `node_modules/`, `client/dist/`, `client/dist-cvm/`, `server/dist/`,
  `.space-build/`, `.space-build-cvm/`
- `audits/`, `.harness/`, `.tsbuildinfo` files, `.xmds-icon`
- `icon.webp` (binary), `bun.lock` (regenerated on install; excluded per brief)
- `server/.generated/` (generated contract)
- `DATA-PLAN.md` and source `AGENTS.md` (not in the basis-code list;
  DATA-PLAN is large and history-laden)
- No sync-record JSON or secret files were present in the copied set.

## Replacements by category

All edits are in `server/src/actions.ts` unless noted. Fetch logic,
filters, vegetarian classification, target-role logic and the
resume-generation structure were kept; only personal content was swapped
for placeholders or profile-driven generic wording.

| Category | Count | What was done |
|---|---|---|
| Seeded personal profile (`SEED_PROFILE`) | 1 block, 11 personal fields | Name/email/location/summary/education/experience/skills/certifications/LinkedIn/target locations/referees replaced with "YOUR NAME", "your.email@example.com", empty strings and "[Fill in: ...]" placeholders. Generic headline, target roles and industry defaults kept. |
| Seeded third-party contacts (`SEED_CONTACTS`) | 19 entries removed | Whole list emptied (names + work emails of third parties). Seed reveal counter set to 0, seed source/date genericised. |
| Resume-generation prompt rules | 10 lines | Personal employer/internship/framework/referee/tool/motivation-story rules rewritten as generic profile-driven rules; motivation story is now "[Fill in: your motivation story]". |
| Interview-prep verified background | 1 block (9 bullets) | Personal education/projects/internships/story/gaps replaced with "use the saved profile; never invent" generic bullets + motivation placeholder. |
| Personal references in comments | 3 | Visa-status and name references in filter/fetch comments genericised. |
| Client UI hints/placeholders (`client/src/App.tsx`) | 2 | Education hint example and contact-email placeholder genericised (example.com). |

Not changed (deliberately, generic/public): target-company and agency
name lists, Australian suburb/town lists used for location matching
(includes one suburb that is also a home suburb — it appears once, as
one entry in a ~100-suburb Sydney list, with no address), visa-category
filter labels/logic, vegetarian industry defaults, and the public
Scrapling feed repo name/URL (public job listings only, per brief).

## Final scan results

Regex scan over the whole export tree (30 files):

- Email pattern: 4 hits, all `example.com` placeholders
  (seed profile, client placeholder, README, this report). Real emails: **0**.
  (Before sanitisation: 23, incl. 19 third-party contact emails,
  2 referee emails, 1 personal email, 1 generic placeholder.)
- Phone patterns (AU mobile, landline `(0x) xxxx xxxx`, `+61`): **0**.
- Key/token patterns (common API-key prefixes, JWT shape, key/token
  assignments with literal values): **0**. All integration keys are
  read from space settings at runtime; none are hardcoded.
- Google Sheet URLs/IDs: **0**. Supabase refs: **0**.
  WhatsApp numbers/group IDs: **0**.
- Personal LinkedIn URL: **0** (only a generic `linkedin.com/in/…`
  input placeholder remains).
- Owner/referee name patterns: 0 in code. Remaining pattern hits are
  false positives: an agency name and a company name containing a
  referee-name substring, "GPA" as a field label / inside identifiers,
  and first names + the public feed repo name in `README.md` (per brief).
- Binaries: none. All 30 files are UTF-8 text.
- Size: ~0.91 MiB total, 30 files — well under 2,000 files / 16 MiB.

Syntax check: edited server files pass Bun transpiler parse.
`client/src/App.tsx` fails the standalone transpiler both before and
after edits (space-SDK macro import), so that result is unchanged from
source; client edits were string-literal only. A full space build was
not run (would require installing into the export).

## Remaining risks / blockers

- **Not built/run**: verify by building as a Muse space before relying
  on it; first run should show the placeholder profile and empty contacts.
- `space.json` still carries the original slug and managed cron job
  definitions (names/schedules only, no personal data) — a second copy
  should rename the slug and review crons.
- Company/agency/suburb lists reflect one person's targeting; harmless
  but worth reviewing before sharing wider.
- Anyone forking must keep the placeholder discipline: filled profiles,
  contacts, `app.db` and settings keys must never be committed publicly.
- No blockers to publishing this tree as-is from a personal-data standpoint.
