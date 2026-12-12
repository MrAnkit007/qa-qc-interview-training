# Jobs sync — fetched jobs into the shared hub Sheet

Keeps the **Jobs** tab of the shared target-companies Google Sheet as the
fetched-jobs database for Ankit + Priya. The tab holds every fetched job
(veg and non-veg), deduped by Listing URL, with blank `Ankit status` /
`Priya status` / `Notes` columns for hand tracking.

Columns (exact header, do not rename):

`Title | Company | Location | Board/Source | Posted date | Salary | Veg label | VETASSESS tier | Entry-level | Agency | Listing URL | Date fetched | Ankit status | Priya status | Notes` plus 18 rich card columns appended right: `Snippet | Key points | Duty score | Duty label | Duty matched | VETASSESS label | VETASSESS note | VETASSESS duties | Sponsorship | Experience reason | Meat reason | Veg friendly | Full description saved | Description chars | Description fetched | Saved in space | Expired | Experience level`. Full description text is not synced (payload size); snippet + key points carry the hub card.

## Documented command (for Terry / Priya's Muse)

1. Invoke the Job Applications space `listjobs` action with
   `vegOnly=false`, `includeAgencies=true`, `limit=200` and save the JSON
   output to a file (e.g. `/tmp/space-jobs.json`).
2. Run the sync, passing the sheet id (never hardcode it in the repo):

   ```bash
   HUB_SHEET_ID=<sheet-id> python3 sync-jobs-to-sheet.py \
       --space-jobs-json /tmp/space-jobs.json
   ```

   (`--sheet-id <sheet-id>` works instead of the env var.)

## Behaviour

- **Append + rich backfill, deduped by Listing URL.** Only URLs not already
  in the Jobs tab are appended (RAW values, batches of 50). Existing rows
  get ONLY their rich columns (P onwards) refreshed by URL — the original
  15 columns, hand-set statuses and notes are never modified. Running it
  twice appends 0 the second time.
- **Header guard.** The original 15-column header is accepted and the rich
  header cells are appended right of it (grid expanded if needed). Any
  other header stops the script with an error and writes nothing.
- **Veg label** comes from the space classification: `Veg`, `Non-veg`, or
  `Unknown/mixed`. Both veg and non-veg jobs are kept.
- **Statuses stay blank** on append; they are Ankit/Priya tracker states set
  by hand in the sheet.
- `--dry-run` prints counts only (source jobs / already in sheet / would
  append) and writes nothing.
- Summary printed every run: source jobs, already in sheet, appended.

## Optional: `--scrapling`

`--scrapling` additionally pulls the public scrapling-job-feed
`latest.json`. **Scrapling-only rows bypass the space's relevance gate**
(the space already filters that feed before storing jobs), and they arrive
without veg/tier/entry/agency classification (`Unknown/mixed` unless a meat
keyword appears in company/title, never guessed `Veg`). The default
documented command therefore uses the space export only; add `--scrapling`
only if you deliberately want the raw feed rows too. Check with `--dry-run`
first to see how many would be new.

## Convention

Silent on success: if the run appends and exits 0, no message to Ankit is
needed. Report only failures (header mismatch, CLI/API errors).
