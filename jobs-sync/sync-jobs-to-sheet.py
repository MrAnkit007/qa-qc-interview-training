#!/usr/bin/env python3
"""Append new fetched jobs to the shared hub Google Sheet "Jobs" tab.

Append-only and idempotent: rows are deduped by Listing URL against what is
already in the sheet, and existing rows (including Ankit/Priya status and
Notes) are never touched. If the Jobs header differs from the expected
header, the script stops with an error instead of overwriting anything.

Sources (either or both):
  --space-jobs-json FILE   Job Applications space `listjobs` export.
                           Accepted shapes: {"data": {"jobs": [...]}},
                           {"jobs": [...]} or a bare [...] list.
  --scrapling              Fetch the public scrapling-job-feed latest.json.
                           NOTE: scrapling-only rows bypass the space's
                           relevance gate, so this flag is optional; the
                           default documented flow uses the space export.

The sheet id is never hardcoded: pass --sheet-id or set HUB_SHEET_ID.
No secrets or personal data live in this script.

Usage:
  HUB_SHEET_ID=<id> python3 sync-jobs-to-sheet.py --space-jobs-json jobs.json
  HUB_SHEET_ID=<id> python3 sync-jobs-to-sheet.py --space-jobs-json jobs.json --scrapling
  HUB_SHEET_ID=<id> python3 sync-jobs-to-sheet.py --scrapling --dry-run
"""
import argparse
import json
import os
import re
import subprocess
import sys
import urllib.request

HEADER = [
    "Title", "Company", "Location", "Board/Source", "Posted date", "Salary",
    "Veg label", "VETASSESS tier", "Entry-level", "Agency", "Listing URL",
    "Date fetched", "Ankit status", "Priya status", "Notes",
]
URL_COL = HEADER.index("Listing URL")  # 10 (column K)
SCRAPLING_URL = (
    "https://raw.githubusercontent.com/MrAnkit007/scrapling-job-feed/main/latest.json"
)
CLI = os.environ.get("HATCH_GWS_CLI", "/opt/hatch/bin/hatch_gws_cli")
BATCH = 50

# Scrapling rows have no veg classification. Only a clear meat keyword in the
# company/title earns "Non-veg"; never guess "Veg" for these rows.
MEAT_RE = re.compile(
    r"\b(meat|beef|chicken|pork|lamb|poultry|seafood|fish|abattoir|"
    r"butcher\w*|smallgoods|bacon|salami|sausages?)\b",
    re.IGNORECASE,
)


def date_part(value):
    """'2026-12-10T...' -> '2026-12-10'; anything else passes through as text."""
    text = "" if value is None else str(value).strip()
    return text[:10] if re.match(r"\d{4}-\d{2}-\d{2}", text) else text


def text(value):
    return "" if value is None else str(value).strip()


def row_from_space_job(job):
    if job.get("isVegFriendly"):
        veg = "Veg"
    elif job.get("isMeatRelated"):
        veg = "Non-veg"
    else:
        veg = "Unknown/mixed"
    return [
        text(job.get("title")),
        text(job.get("company")),
        text(job.get("location")),
        text(job.get("sourceBoard")),
        date_part(job.get("postedAt")),
        text(job.get("salary")),
        veg,
        text(job.get("vetassessLabel") or job.get("vetassessTier")),
        "Yes" if job.get("experienceLevel") == "entry" else "No",
        "Yes" if job.get("isAgency") else "No",
        text(job.get("sourceUrl")),
        date_part(job.get("fetchedAt")),
        "",  # Ankit status (tracker state, set by hand)
        "",  # Priya status
        "",  # Notes
    ]


def row_from_scrapling_job(job):
    haystack = f"{text(job.get('company'))} {text(job.get('title'))}"
    veg = "Non-veg" if MEAT_RE.search(haystack) else "Unknown/mixed"
    return [
        text(job.get("title")),
        text(job.get("company")),
        text(job.get("location")),
        text(job.get("source")) or "Scrapling",
        date_part(job.get("posted_date")),
        text(job.get("salary")),
        veg,
        "",         # VETASSESS tier unknown for scrapling rows
        "Unknown",  # Entry-level unknown
        "Unknown",  # Agency unknown
        text(job.get("url")),
        date_part(job.get("fetched_at")),
        "",
        "",
        "",
    ]


def load_space_jobs(path):
    with open(path, encoding="utf-8") as fh:
        data = json.load(fh)
    if isinstance(data, list):
        jobs = data
    elif isinstance(data.get("data"), dict) and isinstance(data["data"].get("jobs"), list):
        jobs = data["data"]["jobs"]
    elif isinstance(data.get("jobs"), list):
        jobs = data["jobs"]
    else:
        sys.exit(f"error: unrecognised jobs JSON shape in {path}")
    return [row_from_space_job(j) for j in jobs]


def load_scrapling_jobs():
    req = urllib.request.Request(SCRAPLING_URL, headers={"User-Agent": "jobs-sync"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.load(resp)
    if isinstance(data, dict):
        jobs = data.get("jobs") or data.get("items") or []
    else:
        jobs = data
    return [row_from_scrapling_job(j) for j in jobs]


def run_cli(args):
    proc = subprocess.run([CLI, *args], capture_output=True, text=True)
    if proc.returncode != 0:
        sys.exit(f"error: {' '.join(args[:3])} failed: {proc.stderr.strip() or proc.stdout.strip()}")
    return json.loads(proc.stdout) if proc.stdout.strip() else {}


def existing_urls(sheet_id, tab):
    params = json.dumps({"spreadsheetId": sheet_id, "range": f"{tab}!A1:O10000"})
    result = run_cli(["sheets", "spreadsheets", "values", "get", "--params", params])
    values = result.get("values") or []
    if not values or values[0] != HEADER:
        sys.exit(
            "error: Jobs header differs from expected header; refusing to write.\n"
            f"  expected: {HEADER}\n"
            f"  found:    {values[0] if values else '(empty tab)'}"
        )
    return {
        row[URL_COL].strip()
        for row in values[1:]
        if len(row) > URL_COL and row[URL_COL].strip()
    }, len(values) - 1


def append_rows(sheet_id, tab, rows):
    for i in range(0, len(rows), BATCH):
        batch = rows[i:i + BATCH]
        params = json.dumps({
            "spreadsheetId": sheet_id,
            "range": f"{tab}!A:O",
            "valueInputOption": "RAW",
            "insertDataOption": "INSERT_ROWS",
        })
        run_cli([
            "sheets", "spreadsheets", "values", "append",
            "--params", params,
            "--json", json.dumps({"values": batch}),
        ])


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--sheet-id", default=os.environ.get("HUB_SHEET_ID"),
                        help="Google Sheet id (or set HUB_SHEET_ID)")
    parser.add_argument("--tab", default="Jobs")
    parser.add_argument("--space-jobs-json", help="listjobs export JSON file")
    parser.add_argument("--scrapling", action="store_true",
                        help="also pull scrapling-job-feed latest.json (optional; "
                             "bypasses the space relevance gate)")
    parser.add_argument("--dry-run", action="store_true",
                        help="print counts only, write nothing")
    args = parser.parse_args()

    if not args.sheet_id:
        parser.error("--sheet-id or HUB_SHEET_ID is required")
    if not args.space_jobs_json and not args.scrapling:
        parser.error("give --space-jobs-json and/or --scrapling")

    rows = []
    if args.space_jobs_json:
        rows += load_space_jobs(args.space_jobs_json)
    if args.scrapling:
        rows += load_scrapling_jobs()

    # Dedupe within the source itself, first occurrence wins; drop URL-less rows.
    seen, source_rows, skipped_no_url = set(), [], 0
    for row in rows:
        url = row[URL_COL]
        if not url:
            skipped_no_url += 1
        elif url not in seen:
            seen.add(url)
            source_rows.append(row)

    in_sheet, sheet_data_rows = existing_urls(args.sheet_id, args.tab)
    new_rows = [r for r in source_rows if r[URL_COL] not in in_sheet]

    print(f"source jobs (deduped): {len(source_rows)}"
          + (f" ({skipped_no_url} skipped, no URL)" if skipped_no_url else ""))
    print(f"already in sheet: {len(source_rows) - len(new_rows)}"
          f" (sheet data rows before: {sheet_data_rows})")
    if args.dry_run:
        print(f"would append: {len(new_rows)} (dry run, nothing written)")
        return
    if new_rows:
        append_rows(args.sheet_id, args.tab, new_rows)
    print(f"appended: {len(new_rows)}")


if __name__ == "__main__":
    main()
