# LinkedIn people — sanitised staging data

Built by `build-people.py` (stdlib only) from the wave markdown files and
target-companies CSV in `~/workspace/goals/job-applications-space/files/`
(read-only sources, 12 Dec 2026).

## Rule

People records contain **only** `name`, `company`, `title`, `linkedinUrl`,
`wave`, `priority`. **Never** emails, phones, locations, confidence scores
or notes — those exist in the source files and are deliberately dropped
here. `jobs-data/companies.json` likewise excludes the Public Email and
Notes columns entirely. Do not add contact details to these files.

## Files

- `people.json` / `people.csv` — same records, same order.
- `../jobs-data/companies.json` — 139 target companies with
  only company, wave, vegLabel, products, location, website,
  hiringEvidence.
- `build-people.py` — re-runnable parser (see below).

## Counts (this build)

- People (unique LinkedIn URLs): 454
- Distinct companies in people.json: 109
- Missing/empty titles (kept as ""): 0
- Table rows skipped for having no linkedin.com/in URL: 14
  (all in the top-picks connect list, where URLs were intentionally not
  guessed; the wave files had none)
- Duplicate URLs removed: 0
- Target companies: 139

People by wave (in priority order):

- Wave 1: 36
- Wave 2: 36
- Wave 3: 93
- Wave 4: 60
- Wave 4 - other regional: 115
- Wave 4 - labs: 39
- Priya - non-veg: 69
- Wave 4 - adjacent: 5
- Top picks: 1

Priority is 1-based and preserves source order: Wave 1 file, then Wave 2,
then Wave 3 onwards (Chunk C Wave 3, Chunk D Wave 4, Chunk E Wave 4-other
regional, Chunk F labs / Priya non-veg / adjacent), then any top-picks
connect-list rows that carry a verified URL. Note: "Priya - non-veg"
companies are meat/poultry/seafood employers kept for Priya — not for
Ankit's own outreach.

## Dedupe method

Deduped by normalized LinkedIn URL: lowercased, query string/fragment and
trailing slash stripped; first occurrence wins. The stored `linkedinUrl`
keeps its original casing because opaque profile slugs are case-sensitive.
Company comes from the nearest preceding `## ` heading (trailing
" — pulled/keepers..." suffix stripped). Titles are parsed relative to the
URL cell, so extra pipes inside a title/location do not break parsing.
Rows without a linkedin.com/in URL are skipped and counted; empty or "—"
titles are kept as "" and counted.

## How to update

1. Update/add the source wave markdown files (same table shape:
   `| Name | Title | Location | LinkedIn | ... |` under a `## Company`
   heading), or edit the target-companies CSV.
2. Re-run: `python3 build-people.py`
3. Check the printed verification summary: email and phone-like scan
   counts across the outputs must stay 0.

Confirm each person's current headline on LinkedIn before connecting —
titles are as captured on 12 Dec 2026 and may be stale.
