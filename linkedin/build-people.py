#!/usr/bin/env python3
"""Build sanitised LinkedIn people + target-companies data for staging.

Stdlib only. Reads the wave markdown files + target-companies CSV (read-only
sources) and writes:
  linkedin/people.json, linkedin/people.csv, linkedin/README.md
  jobs-data/companies.json

RULE: people records contain ONLY name, company, title, linkedinUrl, wave,
priority. Never emails, phones, locations, confidence or notes. The
companies file excludes the Public Email and Notes columns entirely.

Re-run:  python3 build-people.py
Prints a verification summary (counts only, never email/phone values).
"""
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

HOME = Path.home()
SRC_DIR = HOME / "workspace/goals/job-applications-space/files"
STAGING = Path(__file__).resolve().parent.parent
LINKEDIN_DIR = STAGING / "linkedin"
JOBS_DIR = STAGING / "jobs-data"

WAVE_FILES = [
    ("wave1-people-12dec2026.md", "Wave 1"),
    ("wave2-people-12dec2026.md", "Wave 2"),
    ("wave3-onwards-people-12dec2026.md", "Wave 3+"),  # refined per chunk
]
CONNECT_FILE = "linkedin-connect-list-top-companies.md"
COMPANIES_CSV = "target-companies-enriched-12dec2026.csv"

URL_RE = re.compile(r"https?://[^\s|)]*linkedin\.com/in/[^\s|)]+", re.I)
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
# AU-ish phone-like patterns (with separators / leading 0 or +61), plus a
# generic grouped-digit pattern. Deliberately separator-based so LinkedIn
# slug digit runs and priority numbers do not false-positive.
PHONE_RE = re.compile(
    r"(?:\+61[\s-]?|0)(?:4\d{2}|[2378])[\s-]?\d{3,4}[\s-]\d{3,4}\b"
    r"|\b\d{3}[- ]\d{3}[- ]\d{4}\b"
    r"|\b\d{4}[- ]\d{3}[- ]\d{3}\b"
)
EMPTY_TITLES = {"", "—", "–", "-", "n/a", "N/A"}


def norm_key(url: str) -> str:
    """Dedupe key: lowercase, strip query/fragment and trailing slash."""
    return url.split("?")[0].split("#")[0].rstrip("/").lower()


def clean_url(url: str) -> str:
    """Stored URL: original casing kept (opaque ACwA... slugs are
    case-sensitive), query/fragment and trailing slash stripped."""
    return url.split("?")[0].split("#")[0].rstrip("/")


def clean_company(heading: str) -> str:
    """'## Noumi — pulled 9, keepers 8' -> 'Noumi';
    '## Primo — 6 keepers (Priya - non-veg)' -> 'Primo'."""
    text = heading.strip().lstrip("#").strip()
    text = re.split(r"\s+—\s+", text)[0].strip()
    return text


def wave_from_chunk_heading(line: str, current: str) -> str:
    """Refine the wave label from '# Chunk ...' headings in wave3+ file."""
    low = line.lower()
    if "chunk c" in low:
        return "Wave 3"
    if "chunk d" in low:
        return "Wave 4"
    if "chunk e" in low:
        return "Wave 4 - other regional"
    if "chunk f" in low:
        return "Wave 4 - labs / Priya - non-veg / adjacent"  # per-company below
    return current


def wave_from_company_heading(heading: str, current: str) -> str:
    """Chunk F company headings carry their own wave suffix."""
    low = heading.lower()
    if "(wave 4 - labs)" in low:
        return "Wave 4 - labs"
    if "(priya - non-veg)" in low:
        return "Priya - non-veg"
    if "(wave 4 - adjacent)" in low:
        return "Wave 4 - adjacent"
    return current


def split_row(line: str):
    """Markdown table row -> stripped cells (outer pipes removed)."""
    return [c.strip() for c in line.strip().strip("|").split("|")]


def is_separator_or_header(cells) -> bool:
    if not cells:
        return True
    if all(re.fullmatch(r":?-{2,}:?", c or "-") for c in cells):
        return True
    lowered = [c.lower() for c in cells]
    return "name" in lowered or "person" in lowered


def parse_wave_file(path: Path, default_wave: str, stats: Counter):
    """Yield dicts (name/company/title/linkedinUrl/wave) in file order.

    Company comes from the nearest preceding '## ' heading. Title is parsed
    relative to the URL cell position, so extra pipes inside a title or
    location (cells between name and URL, last of which is location) are
    handled: title = join of cells[1:-1] before the URL.
    """
    people = []
    company = None
    wave = default_wave
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("# "):
            wave = wave_from_chunk_heading(line, wave)
            continue
        if line.startswith("## "):
            heading = line[3:].strip()
            if heading.lower() in ("summary", "skipped companies") or \
                    heading.lower().startswith("top picks"):
                company = None
            else:
                company = clean_company(heading)
                wave = wave_from_company_heading(heading, wave)
            continue
        if not line.lstrip().startswith("|"):
            continue
        cells = split_row(line)
        if is_separator_or_header(cells):
            continue
        stats["table_rows_seen"] += 1
        url_idx = next(
            (i for i, c in enumerate(cells) if URL_RE.search(c)), None)
        if url_idx is None:
            stats["skipped_no_url"] += 1
            continue
        url = clean_url(URL_RE.search(cells[url_idx]).group(0))
        before = cells[:url_idx]  # [name, title..., location]
        name = before[0] if before else ""
        if len(before) >= 3:
            title = " | ".join(before[1:-1]).strip()
        elif len(before) == 2:
            title = before[1].strip()
        else:
            title = ""
        if title in EMPTY_TITLES:
            title = ""
            stats["missing_title"] += 1
        if not name or not company:
            stats["skipped_no_name_or_company"] += 1
            continue
        people.append({
            "name": name,
            "company": company,
            "title": title,
            "linkedinUrl": url,
            "wave": wave,
        })
    return people


def parse_connect_list(path: Path, stats: Counter):
    """Top-picks table: | # | Person | Title | Company | Location | ... |
    Only rows with a real linkedin.com/in URL are kept (none are guessed);
    rows without one are counted as skipped."""
    people = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.lstrip().startswith("|"):
            continue
        cells = split_row(line)
        if is_separator_or_header(cells):
            continue
        stats["table_rows_seen"] += 1
        url_match = URL_RE.search(line)
        if not url_match:
            stats["skipped_no_url"] += 1
            continue
        # cells: [#, Person, Title, Company, Location, LinkedIn, Hook]
        name = cells[1] if len(cells) > 1 else ""
        title = cells[2] if len(cells) > 2 else ""
        company = cells[3] if len(cells) > 3 else ""
        if title in EMPTY_TITLES:
            title = ""
            stats["missing_title"] += 1
        if not name or not company:
            stats["skipped_no_name_or_company"] += 1
            continue
        people.append({
            "name": name,
            "company": company,
            "title": title,
            "linkedinUrl": clean_url(url_match.group(0)),
            "wave": "Top picks",
        })
    return people


def build_companies(path: Path):
    """Target companies, Public Email and Notes columns excluded entirely."""
    field_map = [
        ("Company", "company"),
        ("Wave", "wave"),
        ("Veg Label", "vegLabel"),
        ("Products", "products"),
        ("Location", "location"),
        ("Website", "website"),
        ("Hiring Evidence", "hiringEvidence"),
    ]
    companies = []
    with path.open(newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            companies.append({
                out: (row.get(src) or "").strip() for src, out in field_map
            })
    return companies


def scan_file(path: Path):
    text = path.read_text(encoding="utf-8")
    return len(EMAIL_RE.findall(text)), len(PHONE_RE.findall(text))


def main() -> int:
    stats = Counter()
    raw = []
    per_source = {}
    for filename, wave in WAVE_FILES:
        rows = parse_wave_file(SRC_DIR / filename, wave, stats)
        per_source[filename] = len(rows)
        raw.extend(rows)
    rows = parse_connect_list(SRC_DIR / CONNECT_FILE, stats)
    per_source[CONNECT_FILE] = len(rows)
    raw.extend(rows)

    # Dedupe by normalized URL, first occurrence wins (wave order preserved:
    # Wave 1, then Wave 2, then Wave 3+, then Top picks; file order within).
    seen = set()
    people = []
    duplicates = 0
    for person in raw:
        key = norm_key(person["linkedinUrl"])
        if key in seen:
            duplicates += 1
            continue
        seen.add(key)
        people.append(person)
    for i, person in enumerate(people, start=1):
        person["priority"] = i

    companies = build_companies(SRC_DIR / COMPANIES_CSV)

    LINKEDIN_DIR.mkdir(parents=True, exist_ok=True)
    JOBS_DIR.mkdir(parents=True, exist_ok=True)

    people_json = LINKEDIN_DIR / "people.json"
    people_csv = LINKEDIN_DIR / "people.csv"
    companies_json = JOBS_DIR / "companies.json"

    people_json.write_text(
        json.dumps(people, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8")
    with people_csv.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(
            fh, fieldnames=["name", "company", "title", "linkedinUrl",
                            "wave", "priority"])
        writer.writeheader()
        writer.writerows(people)
    companies_json.write_text(
        json.dumps(companies, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8")

    distinct_companies = len({p["company"] for p in people})
    missing_title = sum(1 for p in people if not p["title"])
    wave_counts = Counter(p["wave"] for p in people)
    scans = {str(p): scan_file(p)
             for p in (people_json, people_csv, companies_json)}
    total_emails = sum(v[0] for v in scans.values())
    total_phones = sum(v[1] for v in scans.values())

    wave_lines = "\n".join(
        f"- {wave}: {count}" for wave, count in wave_counts.items())
    readme = f"""# LinkedIn people — sanitised staging data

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
- `../jobs-data/companies.json` — {len(companies)} target companies with
  only company, wave, vegLabel, products, location, website,
  hiringEvidence.
- `build-people.py` — re-runnable parser (see below).

## Counts (this build)

- People (unique LinkedIn URLs): {len(people)}
- Distinct companies in people.json: {distinct_companies}
- Missing/empty titles (kept as ""): {missing_title}
- Table rows skipped for having no linkedin.com/in URL: {stats['skipped_no_url']}
  (all in the top-picks connect list, where URLs were intentionally not
  guessed; the wave files had none)
- Duplicate URLs removed: {duplicates}
- Target companies: {len(companies)}

People by wave (in priority order):

{wave_lines}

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
"""
    (LINKEDIN_DIR / "README.md").write_text(readme, encoding="utf-8")

    summary = {
        "people_total": len(people),
        "unique_urls": len({norm_key(p["linkedinUrl"]) for p in people}),
        "distinct_companies_in_people": distinct_companies,
        "missing_title": missing_title,
        "skipped_no_url": stats["skipped_no_url"],
        "skipped_no_name_or_company": stats["skipped_no_name_or_company"],
        "duplicate_urls_removed": duplicates,
        "per_source_rows_kept": per_source,
        "wave_counts": dict(wave_counts),
        "companies_total": len(companies),
        "email_scan_counts": {k: v[0] for k, v in scans.items()},
        "phone_like_scan_counts": {k: v[1] for k, v in scans.items()},
        "total_emails_in_outputs": total_emails,
        "total_phone_like_in_outputs": total_phones,
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    if total_emails or total_phones:
        print("FAIL: email/phone-like patterns found in outputs",
              file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
