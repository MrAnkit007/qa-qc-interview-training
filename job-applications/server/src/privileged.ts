import { definePrivilegedContracts, definePrivilegedHandlers, z } from "@hatch/space-sdk";

// Host-side capabilities for the Job Applications space.
//
// Actions run in a sandbox without subprocesses or arbitrary network access,
// so board scrapes that need a real HTTP client happen here:
//  - scrapeJobPage: a full job advertisement read through the user's
//    connected Firecrawl account (the connector's helper attaches the
//    registered credential itself — no key appears in this file).
//  - scrapeJobsBatch: JobSpy (SEEK + Indeed) from its host venv.
//  - fetchSeekDetails: SEEK's own job-details GraphQL API (stdlib Python).
//  - fetchLinkedInGuest / fetchLinkedInDetail: LinkedIn's public guest
//    endpoints via curl_cffi from the JobSpy venv (plain urllib is
//    rate-limited on TLS fingerprint; the detail endpoint is separate).
//  - scrapeLinkedInFallback: JobSpy's LinkedIn scraper, used only when the
//    guest search is rate-limited.
//  - fetchAdzunaJobs: the official Adzuna API with the user's own free
//    app_id / app_key (passed in per call from the space's settings; never
//    stored in this file).
//  - testApifyLinkedIn: one tiny capped test run of the Apify actor
//    curious_coder/linkedin-jobs-scraper with the user's own Apify token
//    (passed in per call the same way; report-only, stores nothing).
//  - apifyFetchLinkedIn: the daily Apify LinkedIn fetch — starts capped
//    runs of the same actor for a rotating set of the space's search
//    phrases, or collects finished runs' datasets as structured job
//    rows for the action to gate and store.
//  - fetchScraplingFeed: one small public JSON feed — the user's own
//    Scrapling pipeline publishes its latest jobs file to a public
//    GitHub repo; a single GET reads it (no credentials anywhere) and
//    returns its rows for the action to gate and store.
//  - testApolloKey / searchApolloPeople / revealApolloEmail: the
//    Apollo.io API with the user's own API key (passed in per call
//    from the space's settings; never stored in this file) — an auth
//    health check, the free People Search (names/titles/locations/
//    LinkedIn URLs), and the per-person People Match email reveal
//    (1 credit, one person per call, never bulk).

export const Privileged = definePrivilegedContracts({
  scrapeJobPage: {
    request: z.object({ url: z.string().max(2000) }),
    // retries: how many times a rate-limited (HTTP 429 / concurrency)
    // Firecrawl read was retried with backoff before it answered — the
    // run receipt surfaces it, so a throttled board is visible, not silent.
    response: z.object({ markdown: z.string(), retries: z.number() }),
    timeoutMs: 180000,
  },
  scrapeJobsBatch: {
    request: z.object({
      queries: z.array(z.object({
        searchTerm: z.string().max(200),
        location: z.string().max(120),
      })).max(40),
      resultsWanted: z.number().int().min(1).max(25),
      hoursOld: z.number().int().min(24).max(2160),
    }),
    response: z.object({
      jobs: z.array(z.object({
        site: z.string(),
        title: z.string(),
        company: z.string(),
        location: z.string(),
        jobUrl: z.string(),
        datePosted: z.string(),
        description: z.string(),
        salaryText: z.string(),
      })),
      errors: z.array(z.string()),
      // Per-board outcome so the action can report a blocked board as an
      // error instead of silently treating it as "no jobs". retries
      // counts the transient-failure retries (timeouts, 429s, 5xx) the
      // scrape needed per board, for the run receipt.
      boardStatus: z.array(z.object({
        board: z.string(),
        rows: z.number(),
        error: z.string(),
        retries: z.number(),
      })),
      retries: z.number(),
    }),
    timeoutMs: 600000,
  },
  fetchSeekDetails: {
    request: z.object({
      items: z.array(z.object({
        key: z.string().max(200),
        url: z.string().max(2000),
      })).max(60),
    }),
    response: z.object({
      details: z.array(z.object({
        key: z.string(),
        found: z.boolean(),
        title: z.string(),
        company: z.string(),
        location: z.string(),
        salary: z.string(),
        description: z.string(),
        isExpired: z.boolean(),
        // The board's own listing datetime (the job's createdAt on
        // SEEK's API, UTC ISO) — the authoritative posted date, used
        // instead of any fetch-time or relative-hint date.
        datePosted: z.string(),
      })),
      errors: z.array(z.string()),
      retries: z.number(),
    }),
    timeoutMs: 300000,
  },
  fetchLinkedInGuest: {
    request: z.object({
      queries: z.array(z.object({
        keywords: z.string().max(200),
      })).max(12),
      // Optional LinkedIn proxy (the user's own, from the space's
      // settings; "" = direct). Server-side only — never returned to
      // the client and never logged.
      proxyUrl: z.string().max(2000).default(""),
    }),
    response: z.object({
      jobs: z.array(z.object({
        title: z.string(),
        company: z.string(),
        location: z.string(),
        jobUrl: z.string(),
        datePosted: z.string(),
      })),
      errors: z.array(z.string()),
      rateLimited: z.boolean(),
      // Retry bookkeeping for the run receipt: how many backoff retries
      // the guest search needed, and how many 429/999 responses it met.
      retries: z.number(),
      rateLimitHits: z.number(),
      // Search pages this call fetched, so the caller can hold the
      // whole guest pass to its per-run page budget (~8 pages).
      pages: z.number(),
      // Proxy bookkeeping for the run receipt: whether the proxy
      // served this call, and the first proxy failure reason
      // ("407" / "timeout" / "connection error", with the chain hop
      // that died when the relay reported one) when it fell back to
      // direct. A 429/999 from a proxy exit is NOT a proxy failure —
      // the exit rotates per connection, so those are counted
      // separately (proxyRateLimitHits, and proxyFreshRetries = the
      // fresh-exit retries they triggered) and only exhaust the
      // proxy for the run after 3 attempts. Never the proxy URL.
      viaProxy: z.boolean(),
      proxyError: z.string(),
      proxyRateLimitHits: z.number(),
      proxyFreshRetries: z.number(),
    }),
    timeoutMs: 300000,
  },
  fetchLinkedInDetail: {
    request: z.object({
      url: z.string().max(2000),
      proxyUrl: z.string().max(2000).default(""),
    }),
    response: z.object({
      found: z.boolean(),
      title: z.string(),
      company: z.string(),
      description: z.string(),
      retries: z.number(),
      // Same proxy bookkeeping as the guest search: hard failures in
      // proxyError, per-exit 429/999s and their fresh-exit retries in
      // the counters (a rate-limited exit never marks the proxy bad).
      viaProxy: z.boolean(),
      proxyError: z.string(),
      proxyRateLimitHits: z.number(),
      proxyFreshRetries: z.number(),
    }),
    timeoutMs: 120000,
  },
  testLinkedInProxy: {
    request: z.object({ proxyUrl: z.string().max(2000) }),
    response: z.object({
      exitIp: z.string(),
      country: z.string(),
      org: z.string(),
      linkedinStatus: z.number(),
      cardsFound: z.number(),
      // How many distinct exits the test looked at (it skips a
      // datacenter-flagged exit for a fresh one), and how many
      // LinkedIn answers through the proxy were 429/999 rate limits
      // from a single exit before a fresh exit was tried.
      exitsTried: z.number(),
      proxyRateLimitHits: z.number(),
      error: z.string(),
    }),
    timeoutMs: 30000,
  },
  scrapeLinkedInFallback: {
    request: z.object({
      queries: z.array(z.object({
        searchTerm: z.string().max(200),
        location: z.string().max(120),
      })).max(6),
      resultsWanted: z.number().int().min(10).max(20),
    }),
    response: z.object({
      jobs: z.array(z.object({
        site: z.string(),
        title: z.string(),
        company: z.string(),
        location: z.string(),
        jobUrl: z.string(),
        datePosted: z.string(),
        description: z.string(),
        salaryText: z.string(),
      })),
      errors: z.array(z.string()),
      // Backoff retries the fallback needed (429/999), for the receipt.
      retries: z.number(),
    }),
    timeoutMs: 420000,
  },
  fetchCompanyPagesDirect: {
    // Direct (no-render) fetch of target-company career listing pages and
    // individual job pages: returns clean text plus every anchor's href +
    // text, so the action can find job links and read job ads without
    // spending Firecrawl credits. Used for the EASY career pages daily.
    // Each page also returns every absolute URL found in the raw body
    // (sitemap <loc> entries included — the sitemap-driven companies,
    // Mars / Lion / McCain / Evolve / Bayside, are read this way) and any
    // structured job data embedded in the page (schema.org JobPosting
    // JSON-LD, or a Next.js __NEXT_DATA__ job object), which carries the
    // ad's own title, location, description and posting date.
    request: z.object({
      pages: z.array(z.object({
        key: z.string().max(80),
        url: z.string().max(2000),
      })).max(30),
    }),
    response: z.object({
      pages: z.array(z.object({
        key: z.string(),
        ok: z.boolean(),
        status: z.number(),
        text: z.string(),
        links: z.array(z.object({ href: z.string(), text: z.string() })),
        urls: z.array(z.string()),
        structured: z.object({
          title: z.string(),
          location: z.string(),
          description: z.string(),
          datePosted: z.string(),
        }),
      })),
    }),
    timeoutMs: 300000,
  },
  fetchAtsJobsBatch: {
    // Direct feeds for target companies (8 Dec 2026 rework): the public
    // ATS JSON APIs — Workday CXS (Saputo, ALS, Bega, Baxter),
    // SmartRecruiters (SGS, Eurofins), Employment Hero (Birch & Waite) —
    // plus the structured feeds the 4 Dec 2026 research reclassified:
    // PageUp RSS (Asahi, Swisse — full ad text and real pubDate in one
    // request), Teamtailor jobs.json (Noumi), the PepsiCo iCIMS sitemap
    // (job pages carry JobPosting JSON-LD with the address country),
    // and Fonterra's server-rendered Avature SearchJobs list (real
    // "Posted" dates; Australian rows kept, the rest dropped). Every
    // kind returns structured jobs with locations, full descriptions
    // and the source's own posting date where it publishes one — no
    // rendering, no Firecrawl. One source per call in practice, so a
    // slow feed can never starve the others or blow the call budget.
    request: z.object({
      sources: z.array(z.object({
        key: z.string().max(80),
        kind: z.enum(["workday", "smartrecruiters", "employmenthero", "pageuprss", "teamtailor", "pepsico", "fonterra"]),
        host: z.string().max(200),
        tenant: z.string().max(120),
        site: z.string().max(200),
        urlBase: z.string().max(500),
        companyId: z.string().max(120),
        feedUrl: z.string().max(2000),
        auOnly: z.boolean(),
      })).max(6),
    }),
    response: z.object({
      results: z.array(z.object({
        key: z.string(),
        jobs: z.array(z.object({
          title: z.string(),
          location: z.string(),
          url: z.string(),
          description: z.string(),
          postedDate: z.string(),
        })),
        error: z.string(),
      })),
    }),
    timeoutMs: 300000,
  },
  scrapeCompanyPages: {
    // Batch Firecrawl read of JS-heavy career pages (listing pages and,
    // in a second call, the individual job pages found on them). Runs the
    // connected Firecrawl account's helper per URL SEQUENTIALLY with
    // per-page 429 backoff retries (the free plan's ~10 scrapes/minute
    // and 2-concurrent limits punish bursts).
    request: z.object({
      pages: z.array(z.object({
        key: z.string().max(80),
        url: z.string().max(2000),
      })).max(30),
    }),
    response: z.object({
      pages: z.array(z.object({
        key: z.string(),
        ok: z.boolean(),
        markdown: z.string(),
        error: z.string(),
        retries: z.number(),
      })),
    }),
    timeoutMs: 600000,
  },
  fetchAdzunaJobs: {
    request: z.object({
      appId: z.string().max(120),
      appKey: z.string().max(200),
      queries: z.array(z.object({
        what: z.string().max(200),
        where: z.string().max(120),
      })).max(10),
      maxDaysOld: z.number().int().min(1).max(90),
    }),
    response: z.object({
      jobs: z.array(z.object({
        adzunaId: z.string(),
        title: z.string(),
        company: z.string(),
        location: z.string(),
        jobUrl: z.string(),
        datePosted: z.string(),
        description: z.string(),
        salaryText: z.string(),
      })),
      errors: z.array(z.string()),
      retries: z.number(),
    }),
    timeoutMs: 180000,
  },
  testApifyLinkedIn: {
    // One tiny capped test run of the Apify actor
    // curious_coder/linkedin-jobs-scraper with the user's own Apify
    // token (passed in per call from the space's settings; never
    // stored in this file and never returned). The cap is the
    // platform run options maxItems=5 / maxTotalChargeUsd=0.05 as
    // query parameters on the runs call — the actor's own maxItems
    // input does NOT cap it (verified live 8 Dec 2026). Report-only:
    // the caller stores nothing.
    //
    // Split into two modes because an actor run takes longer than
    // the 30-second action budget: "start" POSTs the run and returns
    // its id immediately (status "running"); "status" polls that run
    // id once — "running" while it is still going (no new charge),
    // "succeeded" with the jobs + cost once it finishes, "failed"
    // with a plain error otherwise.
    request: z.object({
      token: z.string().max(300),
      mode: z.enum(["start", "status"]),
      runId: z.string().max(120),
    }),
    response: z.object({
      status: z.enum(["running", "succeeded", "failed"]),
      runId: z.string(),
      jobs: z.array(z.object({
        title: z.string(),
        company: z.string(),
      })),
      costUsd: z.number(),
      error: z.string(),
    }),
    timeoutMs: 60000,
  },
  apifyFetchLinkedIn: {
    // The daily Apify LinkedIn fetch (step 2, 8 Dec 2026). Same async
    // split as the test, because an actor run outlasts the 30-second
    // action budget: mode "start" POSTs one capped run per search
    // phrase and returns the run ids immediately; mode "collect" polls
    // each given run once — "running" while it is still going (free),
    // "succeeded" with the dataset's job rows and the run's real cost
    // once it finishes. The caps are the platform run options
    // maxItems / maxTotalChargeUsd passed as QUERY PARAMETERS on the
    // runs call — the actor's own maxItems input does NOT cap it
    // (verified live 8 Dec 2026). The actor input is one phrase per
    // run: `keywords` is a single string (a list is HTTP 400), the
    // input schema (build 1.7.31, read from the Apify API) offers
    // datePosted past24Hours / pastWeek / pastMonth / anyTime, and
    // past24Hours keeps each daily run to fresh jobs only. Dataset
    // item fields (verified against a real run's dataset 8 Dec 2026):
    // id (the LinkedIn job id), title, companyName, location,
    // postedAt (YYYY-MM-DD), descriptionText, salary, link.
    request: z.object({
      token: z.string().max(300),
      mode: z.enum(["start", "collect"]),
      phrases: z.array(z.string().max(200)).max(6),
      runIds: z.array(z.string().max(120)).max(8),
      maxItems: z.number().int().min(1).max(25),
      maxChargeUsd: z.number().min(0.01).max(0.5),
    }),
    response: z.object({
      started: z.array(z.object({
        phrase: z.string(),
        runId: z.string(),
        error: z.string(),
      })),
      collected: z.array(z.object({
        runId: z.string(),
        status: z.enum(["running", "succeeded", "failed"]),
        jobs: z.array(z.object({
          linkedinId: z.string(),
          title: z.string(),
          company: z.string(),
          location: z.string(),
          url: z.string(),
          description: z.string(),
          salary: z.string(),
          postedAt: z.string(),
        })),
        costUsd: z.number(),
        error: z.string(),
      })),
    }),
    timeoutMs: 60000,
  },
  fetchScraplingFeed: {
    // One small public JSON feed (~47 KB): the user's Scrapling
    // pipeline publishes {fetched_at, job_count, jobs: [{title,
    // company, location, url, posted_date, snippet, source,
    // fetched_at}]} to a public GitHub repo (MrAnkit007/
    // scrapling-job-feed). A single GET with a short timeout and one
    // retry — comfortably inside the 30-second action budget. No
    // credentials: the file is public and carries only public job
    // listings. Rows' nulls are normalised to empty strings here so
    // the action never has to null-check; a failed read reports
    // `error` instead of throwing, so the action can write its
    // receipt either way.
    request: z.object({ url: z.string().max(2000) }),
    response: z.object({
      fetchedAt: z.string(),
      jobs: z.array(z.object({
        title: z.string(),
        company: z.string(),
        location: z.string(),
        url: z.string(),
        postedDate: z.string(),
        snippet: z.string(),
        source: z.string(),
      })),
      error: z.string(),
    }),
    timeoutMs: 30000,
  },
  testApolloKey: {
    // One tiny Apollo auth-health read (GET /v1/auth/health) with the
    // user's own Apollo API key (passed in per call from the space's
    // settings; never stored in this file and never returned). If the
    // health route is unavailable the script falls back to a one-row
    // people search, which is free. Report-only: stores nothing and
    // spends no credits.
    request: z.object({ apiKey: z.string().max(300) }),
    response: z.object({
      ok: z.boolean(),
      error: z.string(),
    }),
    timeoutMs: 30000,
  },
  searchApolloPeople: {
    // Apollo People Search (POST /v1/mixed_people/search) for one
    // company + a set of person titles, Australia only. Names, titles,
    // locations and LinkedIn URLs come back free — no credits are
    // spent by a search. Emails are NOT requested or returned here;
    // revealing one is the separate per-person match call below.
    request: z.object({
      apiKey: z.string().max(300),
      company: z.string().max(200),
      titles: z.array(z.string().max(120)).max(24),
      perPage: z.number().int().min(1).max(25),
    }),
    response: z.object({
      people: z.array(z.object({
        apolloId: z.string(),
        name: z.string(),
        title: z.string(),
        location: z.string(),
        linkedinUrl: z.string(),
      })),
      total: z.number(),
      error: z.string(),
    }),
    timeoutMs: 30000,
  },
  revealApolloEmail: {
    // Apollo People Match (POST /v1/people/match) for ONE person only
    // — the per-person email reveal. Costs 1 Apollo credit when an
    // email comes back; a person with no email on file costs nothing
    // and returns found=false. Never called in bulk: the action layer
    // invokes it for exactly one person per user tap, after checking
    // the saved contacts list so a known email is never re-bought.
    request: z.object({
      apiKey: z.string().max(300),
      apolloId: z.string().max(120),
      firstName: z.string().max(120),
      lastName: z.string().max(120),
      name: z.string().max(200),
      company: z.string().max(200),
    }),
    response: z.object({
      found: z.boolean(),
      email: z.string(),
      name: z.string(),
      title: z.string(),
      location: z.string(),
      linkedinUrl: z.string(),
      error: z.string(),
    }),
    timeoutMs: 30000,
  },
});

const SCRAPE_HELPER =
  "/home/hatch/workspace/custom-connectors/custom.firecrawl/bin/scrape.py";

// JobSpy (speedyapply/JobSpy, MIT) is installed in its own venv on the host.
// It scrapes SEEK and Indeed directly and returns structured rows — real
// company, board-stated location, posting date, salary and (for Indeed) the
// full description — which the web-search fetch cannot provide. The scripts
// below are written to temp files at call time so the artifact stays
// self-contained; only the venv interpreter path is fixed.
const JOBSPY_PYTHON = "/home/hatch/workspace/.venv-jobspy/bin/python";

const JOBSPY_SCRIPT = `
import json, math, sys, time

def clean(v):
    if v is None:
        return ""
    if isinstance(v, float) and math.isnan(v):
        return ""
    s = str(v).strip()
    return "" if s.lower() == "nan" else s

def salary_text(row):
    lo = row.get("min_amount")
    hi = row.get("max_amount")
    def num(v):
        try:
            f = float(v)
            return None if math.isnan(f) else f
        except (TypeError, ValueError):
            return None
    lo, hi = num(lo), num(hi)
    if lo is None and hi is None:
        return ""
    interval = clean(row.get("interval")).lower()
    unit = {"yearly": "per year", "monthly": "per month", "weekly": "per week",
            "hourly": "per hour", "daily": "per day"}.get(interval, "per year")
    def fmt(v):
        return "$" + format(int(round(v)), ",")
    if lo is not None and hi is not None and lo != hi:
        return f"{fmt(lo)} \\u2013 {fmt(hi)} {unit}"
    return f"{fmt(lo if lo is not None else hi)} {unit}"

def collect(df, seen, out, board_rows):
    for _, row in df.iterrows():
        url = clean(row.get("job_url"))
        if not url:
            continue
        site = clean(row.get("site")).lower()
        if site in board_rows:
            board_rows[site] += 1
        if url in seen:
            continue
        seen.add(url)
        dp = row.get("date_posted")
        out.append({
            "site": site,
            "title": clean(row.get("title")),
            "company": clean(row.get("company")),
            "location": clean(row.get("location")),
            "jobUrl": url,
            "datePosted": "" if dp is None or clean(dp) == "" else str(dp),
            "description": clean(row.get("description"))[:8000],
            "salaryText": salary_text(row),
        })

def board_error(df, board):
    attrs = getattr(df, "attrs", None) or {}
    errs = attrs.get("errors") or {}
    for key, val in errs.items():
        if str(key).lower() == board and val:
            return str(val)[:300]
    return ""

def is_transient(exc):
    # Timeouts, connection drops, 429s and 5xx are worth retrying with
    # backoff; a programming/config error is not.
    s = f"{type(exc).__name__}: {exc}".lower()
    return any(k in s for k in ("timeout", "timed out", "429", "too many requests",
                                "rate limit", "connection", "502", "503", "504",
                                "temporarily", "999"))

def main():
    payload = json.loads(sys.argv[1])
    # Indeed fix (diagnosed 4 Dec 2026): Indeed is the only JobSpy board
    # still on plain python-requests (RequestsRotating) while the others use
    # the TLS-impersonating curl_cffi session (TLSRotating) — the iPhone-app
    # User-Agent over a python-requests TLS stack is what Indeed's bot
    # detection inspects. Swap Indeed's session class for TLSRotating.
    try:
        import jobspy.indeed as indeed_mod
        from jobspy.util import TLSRotating
        indeed_mod.RequestsRotating = TLSRotating
    except Exception:
        pass
    from jobspy import scrape_jobs
    out, errors, seen = [], [], set()
    board_rows = {"seek": 0, "indeed": 0}
    board_errors = {}
    board_retries = {"seek": 0, "indeed": 0}
    total_retries = [0]

    def scrape_retry(kwargs, boards):
        # One scrape with up to 2 extra attempts on transient failures
        # (SEEK/JobSpy timeouts, 429s, 5xx): backoff 2s -> 4s + jitter.
        # Returns (df, exc) — exactly one of them is not None.
        import random
        last_exc = None
        for attempt in range(3):
            try:
                return scrape_jobs(site_name=boards, **kwargs), None
            except Exception as exc:
                last_exc = exc
                if attempt < 2 and is_transient(exc):
                    total_retries[0] += 1
                    for b in boards:
                        if b in board_retries:
                            board_retries[b] += 1
                    time.sleep(min(2 ** (attempt + 1), 8) + random.uniform(0, 1))
                    continue
                return None, exc
        return None, last_exc

    for q in payload["queries"]:
        kwargs = dict(
            search_term=q["searchTerm"],
            location=q["location"],
            # JobSpy defaults country_indeed to USA; Australia is required
            # for au.indeed.com domains, salary and locations to be right.
            country_indeed="australia",
            results_wanted=payload["resultsWanted"],
            hours_old=payload["hoursOld"],
            description_format="markdown",
            verbose=0,
        )
        df, exc = scrape_retry(kwargs, ["seek", "indeed"])
        if df is None:
            errors.append(f"{q['searchTerm']} in {q['location']}: {type(exc).__name__}: {exc}"[:300])
            continue
        collect(df, seen, out, board_rows)
        for board in ("seek", "indeed"):
            berr = board_error(df, board)
            if not berr:
                continue
            # A board that errored AND has produced no rows at all in
            # this batch is retried alone with back-off before it is
            # declared blocked, so "blocked" is never confused with
            # "genuinely no jobs" (Indeed tarpits transiently; SEEK
            # times out in bursts). An error alongside real rows is a
            # warning, not a block, and retrying it would burn the run's
            # time budget for nothing.
            if board_rows[board] == 0:
                # One retry alone after a short wait — the daemon caps
                # the whole batch call at a 30-second wall-clock budget,
                # so the old 5s + 15s waits could get the call killed
                # and lose the other board's rows with it; anything the
                # retry cannot fix is retried properly by the next
                # scheduled chunk run.
                time.sleep(3)
                total_retries[0] += 1
                board_retries[board] += 1
                df2, exc2 = scrape_retry(kwargs, [board])
                if df2 is None:
                    berr = f"{type(exc2).__name__}: {exc2}"[:300]
                else:
                    collect(df2, seen, out, board_rows)
                    berr = board_error(df2, board)
            if berr and board not in board_errors:
                board_errors[board] = berr
    board_status = [
        {"board": b, "rows": board_rows.get(b, 0), "error": board_errors.get(b, ""),
         "retries": board_retries.get(b, 0)}
        for b in ("seek", "indeed")
    ]
    print(json.dumps({"jobs": out, "errors": errors, "boardStatus": board_status,
                      "retries": total_retries[0]}))

main()
`;

// JobSpy's own LinkedIn scraper hits the same guest endpoints as
// fetchLinkedInGuest, so it is kept as a fallback for when the guest search
// is rate-limited: LinkedIn alone, small results_wanted, attrs errors read,
// up to 3 retries with 2s -> 4s -> 8s backoff on a 429/999 (raised or
// reported in attrs), the retry count returned for the run receipt, and
// never fetch_description (JobSpy's linkedin_fetch_description stays at
// its default False).
const LINKEDIN_FALLBACK_SCRIPT = `
import json, math, sys, time

def clean(v):
    if v is None:
        return ""
    if isinstance(v, float) and math.isnan(v):
        return ""
    s = str(v).strip()
    return "" if s.lower() == "nan" else s

def summarise_err(raw):
    s = str(raw)
    if "CERTIFICATE_VERIFY_FAILED" in s:
        return "TLS certificate verification failed against LinkedIn from this host"
    if "429" in s:
        return "LinkedIn returned HTTP 429 (rate-limited)"
    if "999" in s:
        # LinkedIn answers datacenter / VPN egress IPs with HTTP 999
        # outright; it clears like a rate limit, so it is reported and
        # retried exactly like one.
        return "LinkedIn returned HTTP 999 (rate-limited)"
    if "403" in s:
        return "LinkedIn returned HTTP 403 (blocked)"
    return s[:200]

def board_err(df):
    attrs = getattr(df, "attrs", None) or {}
    for key, val in (attrs.get("errors") or {}).items():
        if str(key).lower() == "linkedin" and val:
            return summarise_err(val)
    return ""

def scrape_with_retries(scrape_jobs, kwargs, stats):
    # One scrape, retried when LinkedIn rate-limits (429, or 999 from
    # this datacenter egress) — whether the limit surfaces as a raised
    # exception or as a per-board error in the result's attrs. Backoff
    # 2s -> 4s + jitter. The retry budget is shared across the whole
    # run (MAX_RUN_RETRIES) and deliberately small: each scrape_jobs
    # call takes seconds on its own and the daemon caps the whole
    # privileged call at a 30-second wall-clock budget, so an
    # unbounded per-query retry loop would be killed mid-run and lose
    # everything. A query that still fails is reported, with the retry
    # count, and the chunk is held for the next scheduled run rather
    # than silently dropped.
    import random
    MAX_RUN_RETRIES = 2
    df, err = None, ""
    for attempt in range(4):
        try:
            df = scrape_jobs(**kwargs)
            err = board_err(df)
        except Exception as exc:
            df, err = None, summarise_err(exc)
        if not err or ("429" not in err and "999" not in err):
            return df, err
        if attempt < 3 and stats["retries"] < MAX_RUN_RETRIES:
            stats["retries"] += 1
            time.sleep((2, 4)[min(attempt, 1)] + random.uniform(0, 1))
    return df, err

def main():
    payload = json.loads(sys.argv[1])
    from jobspy import scrape_jobs
    out, errors, seen = [], [], set()
    stats = {"retries": 0}
    for q in payload["queries"]:
        kwargs = dict(
            site_name=["linkedin"],
            search_term=q["searchTerm"],
            location=q["location"],
            results_wanted=payload["resultsWanted"],
            hours_old=168,
            description_format="markdown",
            verbose=0,
            # JobSpy's LinkedIn scraper verifies TLS against certifi, which
            # rejects this host's TLS-intercepting proxy chain; the system
            # CA bundle verifies fine (proven live 4 Dec 2026).
            ca_cert="/etc/ssl/certs/ca-certificates.crt",
        )
        df, err = scrape_with_retries(scrape_jobs, kwargs, stats)
        if err:
            errors.append(f"LinkedIn (JobSpy) {q['searchTerm']}: {err}")
        if df is None:
            continue
        for _, row in df.iterrows():
            url = clean(row.get("job_url"))
            if not url or url in seen:
                continue
            seen.add(url)
            dp = row.get("date_posted")
            out.append({
                "site": "linkedin",
                "title": clean(row.get("title")),
                "company": clean(row.get("company")),
                "location": clean(row.get("location")),
                "jobUrl": url,
                "datePosted": "" if dp is None or clean(dp) == "" else str(dp),
                "description": clean(row.get("description"))[:8000],
                "salaryText": "",
            })
    print(json.dumps({"jobs": out, "errors": errors, "retries": stats["retries"]}))

main()
`;

// Shared Python for the three LinkedIn proxy scripts: a local
// CONNECT relay that rebuilds this host's mandatory chain
// (host egress proxy -> the user's proxy -> target) per
// connection, because the host cannot open a direct connection
// to the user's proxy at all. See the Python comment inside.
const PROXY_CHAIN_PY = `
# --- chained proxy relay (shared by the LinkedIn proxy scripts) ---
# This host's only way out is its own egress proxy (the http_proxy /
# https_proxy environment variables); a direct TCP connection to the
# user's proxy never leaves the host and dies as a connection error --
# which is exactly what the first version of the proxy support
# reported. So when a user proxy is configured, requests do NOT point
# curl at it directly: a tiny relay on 127.0.0.1 rebuilds the chain
# for every CONNECT -- egress proxy, then (TLS, when the proxy URL is
# https) the user's proxy, then the target -- and pipes the bytes, so
# curl still runs its own end-to-end TLS (Chrome impersonation
# intact) with the target. The relay records WHERE a chain died
# (egress hop / proxy hop / the proxy's CONNECT answer) so a failure
# message can name the hop instead of a bare "connection error". The
# proxy URL is only ever parsed for host / port / credentials; it is
# never printed, logged or returned.
import base64 as _b64
import os as _os
import select as _select
import socket as _socket
import ssl as _ssl
import threading as _threading
import urllib.parse as _uparse


class _ChainError(Exception):
    pass


def _env_egress_proxy():
    for name in ("https_proxy", "HTTPS_PROXY", "http_proxy", "HTTP_PROXY", "all_proxy", "ALL_PROXY"):
        v = (_os.environ.get(name) or "").strip()
        if v:
            try:
                u = _uparse.urlparse(v)
                if u.hostname:
                    return u
            except Exception:
                pass
    return None


def _read_head_bytes(sock):
    # Read an HTTP head one byte at a time so no tunnelled payload
    # byte is ever swallowed into a buffer.
    buf = b""
    while not buf.endswith(b"\\r\\n\\r\\n") and len(buf) <= 65536:
        chunk = sock.recv(1)
        if not chunk:
            break
        buf += chunk
    return buf


def _head_status(buf):
    try:
        first = buf.split(b"\\r\\n", 1)[0].decode("iso-8859-1", "replace")
        parts = first.split(" ")
        return int(parts[1]) if len(parts) >= 2 and parts[1].isdigit() else 0
    except Exception:
        return 0


def _basic_auth(u):
    if u is not None and u.username:
        raw = _uparse.unquote(u.username) + ":" + _uparse.unquote(u.password or "")
        return "Basic " + _b64.b64encode(raw.encode("utf-8")).decode("ascii")
    return ""


class _ChainRelay:
    def __init__(self, proxy_url):
        self.u = _uparse.urlparse(proxy_url)
        self.last_error = ""
        self._srv = None

    def start(self):
        srv = _socket.socket(_socket.AF_INET, _socket.SOCK_STREAM)
        srv.setsockopt(_socket.SOL_SOCKET, _socket.SO_REUSEADDR, 1)
        srv.bind(("127.0.0.1", 0))
        srv.listen(16)
        self._srv = srv
        port = srv.getsockname()[1]
        t = _threading.Thread(target=self._accept_loop, daemon=True)
        t.start()
        return "http://127.0.0.1:%d" % port

    def _accept_loop(self):
        while True:
            try:
                conn, _ = self._srv.accept()
            except Exception:
                return
            t = _threading.Thread(target=self._handle, args=(conn,), daemon=True)
            t.start()

    def _fail(self, conn, status, stage):
        self.last_error = stage
        try:
            body = stage.encode("utf-8", "replace")
            head = "HTTP/1.1 %d Proxy Chain Error\\r\\nContent-Length: %d\\r\\nConnection: close\\r\\n\\r\\n" % (status, len(body))
            conn.sendall(head.encode("iso-8859-1") + body)
        except Exception:
            pass
        try:
            conn.close()
        except Exception:
            pass

    def _open_chain(self, target_host, target_port):
        # Returns a socket tunnelled to the target through
        # egress -> user proxy, or raises _ChainError(stage).
        u = self.u
        phost = u.hostname or ""
        pport = u.port or (443 if u.scheme == "https" else 80)
        if not phost:
            raise _ChainError("the saved proxy address has no host")
        egress = _env_egress_proxy()
        try:
            if egress is not None:
                sock = _socket.create_connection((egress.hostname, egress.port or 3128), timeout=10)
                if egress.scheme == "https":
                    ctx = _ssl.create_default_context()
                    sock = ctx.wrap_socket(sock, server_hostname=egress.hostname)
                lines = ["CONNECT %s:%d HTTP/1.1" % (phost, pport), "Host: %s:%d" % (phost, pport)]
                auth = _basic_auth(egress)
                if auth:
                    lines.append("Proxy-Authorization: " + auth)
                sock.sendall(("\\r\\n".join(lines) + "\\r\\n\\r\\n").encode("iso-8859-1"))
                status = _head_status(_read_head_bytes(sock))
                if status != 200:
                    try:
                        sock.close()
                    except Exception:
                        pass
                    raise _ChainError("this host's network proxy refused the tunnel to the proxy (HTTP %d)" % status)
            else:
                sock = _socket.create_connection((phost, pport), timeout=10)
        except _ChainError:
            raise
        except Exception:
            raise _ChainError("could not reach the proxy through this host's network")
        if u.scheme == "https":
            try:
                ctx = _ssl.create_default_context()
                sock = ctx.wrap_socket(sock, server_hostname=phost)
            except Exception:
                raise _ChainError("the secure (TLS) connection to the proxy failed")
        lines = ["CONNECT %s:%d HTTP/1.1" % (target_host, target_port), "Host: %s:%d" % (target_host, target_port)]
        auth = _basic_auth(u)
        if auth:
            lines.append("Proxy-Authorization: " + auth)
        try:
            sock.sendall(("\\r\\n".join(lines) + "\\r\\n\\r\\n").encode("iso-8859-1"))
            status = _head_status(_read_head_bytes(sock))
        except Exception:
            raise _ChainError("the proxy did not answer the connection request")
        if status == 407:
            raise _ChainError("407")
        if status != 200:
            raise _ChainError("the proxy refused the connection to the target (HTTP %d)" % status)
        return sock

    def _handle(self, conn):
        try:
            conn.settimeout(30)
            buf = _read_head_bytes(conn)
            if not buf:
                conn.close()
                return
            first = buf.split(b"\\r\\n", 1)[0].decode("iso-8859-1", "replace")
            parts = first.split(" ")
            if len(parts) >= 2 and parts[0].upper() == "CONNECT":
                host, _, port = parts[1].rpartition(":")
                try:
                    tunnel = self._open_chain(host or parts[1], int(port) if port.isdigit() else 443)
                except _ChainError as e:
                    self._fail(conn, 407 if str(e) == "407" else 502, str(e))
                    return
                conn.sendall(b"HTTP/1.1 200 Connection Established\\r\\n\\r\\n")
                self._pipe(conn, tunnel)
            else:
                self._fail(conn, 502, "the relay only tunnels secure (CONNECT) requests")
        except Exception:
            try:
                conn.close()
            except Exception:
                pass

    def _pipe(self, a, b):
        try:
            a.settimeout(None)
            b.settimeout(None)
        except Exception:
            pass
        try:
            while True:
                r, _, _ = _select.select([a, b], [], [], 60)
                if not r:
                    break
                done = False
                for s in r:
                    try:
                        data = s.recv(65536)
                    except Exception:
                        data = b""
                    if not data:
                        done = True
                        break
                    other = b if s is a else a
                    try:
                        other.sendall(data)
                    except Exception:
                        done = True
                        break
                if done:
                    break
        finally:
            for s in (a, b):
                try:
                    s.close()
                except Exception:
                    pass


def _chained_proxies(proxy_url, holder):
    # Returns (proxies_dict, relay_or_None): curl is pointed at the
    # local relay, never at the user's proxy directly. If the relay
    # cannot even start, the dict falls back to the proxy URL itself
    # (the pre-chain behaviour) so the caller's existing fallback
    # logic still applies.
    direct = {"http": proxy_url, "https": proxy_url}
    if not proxy_url:
        return direct, None
    try:
        relay = _ChainRelay(proxy_url)
        local = relay.start()
        holder.append(relay)
        return {"http": local, "https": local}, relay
    except Exception:
        return direct, None
`;

// LinkedIn guest endpoints (no login): the search feed that powers the
// public jobs page. Ported from RinaldoG/ai-job-search-au's linkedin-search
// tool (MIT, AU-tested): geoId 101452733 = Australia, f_TPR=r604800 = last
// 7 days, at most 2 pages per query. Requests are spaced 3–7s apart
// (JobSpy's LinkedIn delay band), and 429/999 responses are retried with
// short backoff honouring Retry-After (999 is LinkedIn's answer to
// datacenter egress IPs and clears like a rate limit). The daemon caps
// every privileged call at a 30-second wall-clock budget, so the action
// calls this script ONCE PER PHRASE and enforces the run-level budget
// (at most 8 pages across a chunk's guest pass) itself; a single call
// therefore only ever carries one query's pages and retries. Plain
// urllib gets HTTP 429 from this host (TLS fingerprint), so requests go
// through curl_cffi with Chrome impersonation from the JobSpy venv. A
// rate limit that survives the retries is reported as rateLimited —
// never disguised as "zero jobs".
const LINKEDIN_GUEST_SCRIPT = `
import json, re, sys, time, urllib.parse
from html import unescape
from curl_cffi import requests as creq
${PROXY_CHAIN_PY}

SEARCH = "https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search"

def parse_cards(html):
    jobs = []
    for chunk in re.split(r"<li>", html):
        m = re.search(r'data-entity-urn="urn:li:jobPosting:(\\d+)"', chunk)
        if not m:
            continue
        jid = m.group(1)
        title = re.search(r'base-search-card__title[^>]*>\\s*([^<]+)', chunk)
        comp = re.search(r'base-search-card__subtitle[^>]*>.*?>\\s*([^<]+)', chunk, re.S)
        loc = re.search(r'job-search-card__location[^>]*>\\s*([^<]+)', chunk)
        dt = re.search(r'datetime="([^"]+)"', chunk)
        jobs.append({
            "title": unescape(title.group(1).strip()) if title else "",
            "company": unescape(comp.group(1).strip()) if comp else "",
            "location": unescape(loc.group(1).strip()) if loc else "",
            "jobUrl": f"https://www.linkedin.com/jobs/view/{jid}",
            "datePosted": (dt.group(1) if dt else ""),
        })
    return [j for j in jobs if j["title"]]

def main():
    jobs, errors, seen = [], [], set()
    stats = {"retries": 0, "rateLimitHits": 0, "pages": 0, "viaProxy": False, "proxyError": "",
             "proxyRateLimitHits": 0, "proxyFreshRetries": 0}
    rate_limited = False
    try:
        payload = json.loads(sys.argv[1])
        rate_limited = run_queries(payload, jobs, errors, seen, stats)
    except Exception as exc:
        # Never crash the caller (a non-zero exit would throw away the
        # partial results and the retry bookkeeping with it): partial
        # results plus a named error, always as the JSON envelope.
        errors.append(f"LinkedIn guest search stopped early: {type(exc).__name__}"[:300])
    print(json.dumps({"jobs": jobs, "errors": errors, "rateLimited": rate_limited,
                      "retries": stats["retries"], "rateLimitHits": stats["rateLimitHits"],
                      "pages": stats["pages"], "viaProxy": stats["viaProxy"],
                      "proxyError": stats["proxyError"],
                      "proxyRateLimitHits": stats["proxyRateLimitHits"],
                      "proxyFreshRetries": stats["proxyFreshRetries"]}))

def politeness():
    # JobSpy's LinkedIn scraper spaces pages by a 3s base delay plus a
    # random band up to 4s; bursts are what earn this endpoint its 429s,
    # so every request in this script is separated the same way.
    import random
    time.sleep(3 + random.uniform(0, 4))

def backoff_wait(attempt, retry_after):
    # Honour Retry-After (seconds) when LinkedIn sends one, and
    # otherwise exponential backoff 2s -> 4s plus jitter — but every
    # wait is capped at 6s: the daemon gives each privileged call a
    # 30-second wall-clock budget, so a long wait doesn't buy a retry,
    # it kills the whole call and throws away the jobs and retry
    # bookkeeping already collected. The longer-horizon retry lives
    # one level up: the chunk is held and re-run by the next scheduled
    # run instead.
    import random
    if retry_after:
        try:
            return min(max(float(retry_after), 1.0), 6.0)
        except (TypeError, ValueError):
            pass
    return min(2 ** (attempt + 1), 4) + random.uniform(0, 1)

def make_transport(proxy):
    # Optional LinkedIn proxy (the user's own, saved in the space's
    # settings and passed in per call): LinkedIn blocks this host's
    # datacenter egress with 429/999 while a residential exit answers
    # 200, so the proxy is a boost — never a dependency. Requests go
    # through the local chain relay (PROXY_CHAIN_PY): this host cannot
    # connect to the proxy directly, only via its own egress proxy.
    #
    # Failure rules (23:47 lesson, 7 Dec 2026): the proxy rotates its
    # exit IP on every new connection, so a 429/999 answers ONE exit,
    # not the proxy — it is retried on fresh connections (new exits),
    # up to 3 attempts per request with short backoff, and only when
    # every fresh exit is rate-limited does the run give up on the
    # proxy (recorded as proxyRateLimitHits / proxyFreshRetries, NOT
    # as a proxy failure). A 407, a timeout or a connection error is a
    # real proxy failure: the proxy is abandoned for the rest of the
    # run at once and the request is served direct. Reasons are
    # reported (never the proxy URL) so the run receipt can name them;
    # a chain failure carries the relay's stage (which hop died).
    holder = []
    proxies, relay = _chained_proxies(proxy, holder) if proxy else (None, None)
    state = {"proxy": proxy or "", "dead": False, "gaveUp": False, "used": False, "error": "",
             "proxyRateLimitHits": 0, "proxyFreshRetries": 0}

    def note_failure(reason):
        if not state["error"]:
            state["error"] = reason
        state["dead"] = True

    def get(url):
        # Returns (status, html, retry_after, exc_name); exc_name is
        # set only when the DIRECT request itself raised, which the
        # caller's backoff loop already knows how to retry.
        if state["proxy"] and not state["dead"] and not state["gaveUp"]:
            for p_attempt in range(3):
                try:
                    r = creq.get(url, impersonate="chrome", timeout=10,
                                 headers={"Accept-Language": "en-AU,en;q=0.9"},
                                 proxies=proxies)
                    if r.status_code == 407:
                        note_failure("407")
                        break
                    if r.status_code in (429, 999):
                        state["proxyRateLimitHits"] += 1
                        if p_attempt < 2:
                            # A rate-limited exit says nothing about
                            # the next one — retry on a fresh
                            # connection (a new exit) after a short
                            # wait.
                            state["proxyFreshRetries"] += 1
                            time.sleep(2 + p_attempt * 2)
                            continue
                        # Every fresh exit was rate-limited too: give
                        # up on the proxy for the rest of this run.
                        # proxyError stays empty — this is not a proxy
                        # failure, and the receipt tells it apart from
                        # one via the counters.
                        state["gaveUp"] = True
                        break
                    state["used"] = True
                    ra = r.headers.get("Retry-After") if hasattr(r, "headers") else None
                    return r.status_code, r.text, ra, None
                except Exception as exc:
                    stage = relay.last_error if relay is not None else ""
                    if stage == "407":
                        note_failure("407")
                    else:
                        base = "timeout" if "timeout" in type(exc).__name__.lower() else "connection error"
                        note_failure(base + (f" ({stage})" if stage else ""))
                    break
            # fall through and serve this request direct
        try:
            r = creq.get(url, impersonate="chrome", timeout=10,
                         headers={"Accept-Language": "en-AU,en;q=0.9"})
            ra = r.headers.get("Retry-After") if hasattr(r, "headers") else None
            return r.status_code, r.text, ra, None
        except Exception as exc:
            return None, "", None, type(exc).__name__

    return state, get

def run_queries(payload, jobs, errors, seen, stats):
    rate_limited = False
    proxy_state, transport_get = make_transport(payload.get("proxyUrl") or "")
    def finish():
        stats["viaProxy"] = proxy_state["used"]
        stats["proxyError"] = proxy_state["error"]
        stats["proxyRateLimitHits"] = proxy_state["proxyRateLimitHits"]
        stats["proxyFreshRetries"] = proxy_state["proxyFreshRetries"]
        return rate_limited
    # Page budget for one run: LinkedIn rate-limits aggressively around
    # page 10 per IP, so a run never fetches more than 8 search pages —
    # it serves what it collected and the next chunk/run continues.
    MAX_PAGES = 8
    for q in payload["queries"]:
        if rate_limited or stats["pages"] >= MAX_PAGES:
            break
        for start in (0, 25):
            if stats["pages"] >= MAX_PAGES:
                break
            params = {"keywords": q["keywords"], "location": "Australia",
                      "geoId": "101452733", "f_TPR": "r604800", "start": start}
            url = SEARCH + "?" + urllib.parse.urlencode(params)
            status, html = None, ""
            # Up to 2 retries on 429/999 (rate limit — 999 is what
            # LinkedIn answers datacenter egress IPs) and on network
            # errors, with short backoff honouring Retry-After: the
            # action calls this script once per phrase, so one call
            # must stay well inside the daemon's 30-second budget even
            # when every request is slow or limited.
            for attempt in range(3):
                status, html, retry_after, exc_name = transport_get(url)
                if exc_name is not None:
                    if attempt < 2:
                        stats["retries"] += 1
                        time.sleep(backoff_wait(attempt, None))
                        continue
                    errors.append(f"LinkedIn guest search failed for '{q['keywords']}': {exc_name}"[:300])
                if status in (429, 999):
                    stats["rateLimitHits"] += 1
                    if attempt < 2:
                        stats["retries"] += 1
                        time.sleep(backoff_wait(attempt, retry_after))
                        continue
                    status = status  # exhausted — handled below
                break
            stats["pages"] += 1
            if status in (429, 999):
                rate_limited = True
                # Neutral wording only: queries before the limit may well
                # have collected jobs, so this error must not claim "no
                # LinkedIn jobs this run" — the action composes the exact
                # note from the per-pass counts it tracked.
                errors.append(f"LinkedIn rate-limited the guest search (HTTP {status}).")
                break
            if status is None:
                # The network path itself failed after retries — the
                # remaining queries would only hang the same way, so
                # the run stops here with what it already collected.
                return finish()
            if status != 200:
                errors.append(f"LinkedIn guest search returned HTTP {status} for '{q['keywords']}'.")
                break
            cards = parse_cards(html)
            if not cards:
                break
            for c in cards:
                if c["jobUrl"] in seen:
                    continue
                seen.add(c["jobUrl"])
                jobs.append(c)
            # A short page is the last page — don't spend another request
            # (and another politeness sleep) on an empty page 2.
            if len(cards) < 25:
                break
            politeness()
        # No politeness sleep when the run is stopping anyway (rate
        # limit hit or page budget spent) — it would only slow the
        # caller's fallback down.
        if not rate_limited and stats["pages"] < MAX_PAGES:
            politeness()
    return finish()

main()
`;

// The guest detail endpoint returns the complete job page fragment for one
// posting — full description included — even while the search feed is
// rate-limited (verified live 4 Dec 2026). Used to read LinkedIn jobs'
// full advertisements without a login and without Firecrawl credits.
const LINKEDIN_DETAIL_SCRIPT = `
import json, re, sys
from html import unescape
from curl_cffi import requests as creq
${PROXY_CHAIN_PY}

def html_to_text(html):
    if not html:
        return ""
    text = re.sub(r"(?i)<\\s*(br|/p|/li|/div|/h[1-6])\\s*>", "\\n", html)
    text = re.sub(r"(?i)<\\s*li[^>]*>", "\\n- ", text)
    text = re.sub(r"<[^>]+>", "", text)
    text = unescape(text)
    text = re.sub(r"[ \\t]+", " ", text)
    text = re.sub(r"\\n\\s*\\n\\s*\\n+", "\\n\\n", text)
    return text.strip()

def main():
    payload = json.loads(sys.argv[1])
    url = payload["url"]
    m = re.search(r"currentJobId=(\\d+)", url) or re.search(r"-(\\d{6,})(?:[/?#]|$)", url) or re.search(r"jobs/view/(\\d+)", url)
    if not m:
        print(json.dumps({"found": False, "title": "", "company": "", "description": "", "retries": 0, "viaProxy": False, "proxyError": "", "proxyRateLimitHits": 0, "proxyFreshRetries": 0}))
        return
    api = f"https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/{m.group(1)}"
    # Optional LinkedIn proxy (the user's own, from the space's
    # settings): same rules as the guest search — a boost, never a
    # dependency, reached through the local chain relay (this host
    # cannot connect to the proxy directly). A 429/999 answers one
    # rotating exit, not the proxy: it is retried on fresh
    # connections (up to 3 attempts) before the read falls back to
    # direct, and it never marks the proxy failed. A 407, a timeout
    # or a connection error abandons the proxy at once; the reason is
    # reported (with the chain hop that died), never the URL.
    import random, time
    proxy = payload.get("proxyUrl") or ""
    holder = []
    proxies, relay = _chained_proxies(proxy, holder) if proxy else (None, None)
    proxy_state = {"dead": False, "gaveUp": False, "used": False, "error": "",
                   "proxyRateLimitHits": 0, "proxyFreshRetries": 0}
    retries = 0
    r = None
    # Proxy first, with fresh-exit retries on 429/999.
    if proxy:
        for p_attempt in range(3):
            try:
                resp = creq.get(api, impersonate="chrome", timeout=12,
                                headers={"Accept-Language": "en-AU,en;q=0.9"},
                                proxies=proxies)
            except Exception as exc:
                stage = relay.last_error if relay is not None else ""
                if stage == "407":
                    proxy_state["error"] = "407"
                else:
                    base = "timeout" if "timeout" in type(exc).__name__.lower() else "connection error"
                    proxy_state["error"] = base + (f" ({stage})" if stage else "")
                proxy_state["dead"] = True
                break
            if resp.status_code == 407:
                proxy_state["error"] = "407"
                proxy_state["dead"] = True
                break
            if resp.status_code in (429, 999):
                proxy_state["proxyRateLimitHits"] += 1
                if p_attempt < 2:
                    proxy_state["proxyFreshRetries"] += 1
                    retries += 1
                    time.sleep(2 + p_attempt * 2)
                    continue
                proxy_state["gaveUp"] = True
                break
            proxy_state["used"] = True
            r = resp
            break
    if r is None:
        # Direct path — no proxy saved, or the proxy fell back: the
        # original retry loop. 429/999 (rate limit — 999 is
        # LinkedIn's datacenter-IP answer) and network errors retry
        # up to 3 times with backoff honouring Retry-After before the
        # read is given up as rate-limited.
        for attempt in range(4):
            try:
                r = creq.get(api, impersonate="chrome", timeout=12,
                             headers={"Accept-Language": "en-AU,en;q=0.9"})
            except Exception as exc:
                if attempt < 3:
                    retries += 1
                    time.sleep(min(2 ** (attempt + 1), 6) + random.uniform(0, 1))
                    continue
                raise RuntimeError(f"LinkedIn detail request failed: {type(exc).__name__}")
            if r.status_code in (429, 999) and attempt < 3:
                retries += 1
                wait = None
                try:
                    wait = float(r.headers.get("Retry-After"))
                except (TypeError, ValueError, AttributeError):
                    wait = None
                # Retry-After is honoured up to 6s only: the daemon caps
                # each privileged call at a 30-second wall-clock budget,
                # so a long wait would kill the call, not buy a retry.
                time.sleep(min(max(wait, 1.0), 6.0) if wait else min(2 ** (attempt + 1), 6) + random.uniform(0, 1))
                continue
            break
    if r.status_code in (429, 999):
        raise RuntimeError(f"LinkedIn rate-limited the job page read (HTTP {r.status_code}) — try again shortly.")
    if r.status_code != 200:
        print(json.dumps({"found": False, "title": "", "company": "", "description": "", "retries": retries,
                          "viaProxy": proxy_state["used"], "proxyError": proxy_state["error"],
                          "proxyRateLimitHits": proxy_state["proxyRateLimitHits"],
                          "proxyFreshRetries": proxy_state["proxyFreshRetries"]}))
        return
    html = r.text
    desc = re.search(r'show-more-less-html__markup[^>]*>(.*?)</div>\\s*</div>', html, re.S)
    company = re.search(r'topcard__org-name-link[^>]*>\\s*([^<]+)', html)
    if not company:
        company = re.search(r'top-card-layout__entity-info[^>]*>.*?<a[^>]*>\\s*([^<]+)', html, re.S)
    title = re.search(r'top-card-layout__title[^>]*>\\s*([^<]+)', html)
    if not title:
        title = re.search(r'<h1[^>]*>\\s*([^<]+)', html)
    print(json.dumps({
        "found": bool(desc),
        "title": (title.group(1).strip() if title else ""),
        "company": (company.group(1).strip() if company else ""),
        "description": html_to_text(desc.group(1))[:20000] if desc else "",
        "retries": retries,
        "viaProxy": proxy_state["used"],
        "proxyError": proxy_state["error"],
        "proxyRateLimitHits": proxy_state["proxyRateLimitHits"],
        "proxyFreshRetries": proxy_state["proxyFreshRetries"],
    }))

main()
`;

// Proxy self-test for the LinkedIn proxy setting: through the saved
// proxy (reached via the local chain relay — this host cannot
// connect to the proxy directly), read the exit IP (api.ipify.org),
// look up that IP's country / network (direct, best-effort), then
// run ONE LinkedIn guest search and count the job cards. The proxy
// rotates its exit on every connection, so the test does not judge
// the proxy by one exit: a datacenter-flagged exit IP is skipped
// for a fresh one, and a LinkedIn 429/999 is retried on fresh
// connections (up to 3 attempts) before the result is reported —
// one unlucky exit never fails the test. A connection error or 407
// is a real failure and is reported at once, naming the chain hop
// that died. The proxy URL itself is never in the output.
const TEST_PROXY_SCRIPT = `
import json, re, sys, time, urllib.parse, urllib.request
from curl_cffi import requests as creq
${PROXY_CHAIN_PY}

SEARCH = "https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search"

def reason(exc):
    return "timeout" if "timeout" in type(exc).__name__.lower() else "connection error"

def main():
    payload = json.loads(sys.argv[1])
    proxy = payload["proxyUrl"]
    holder = []
    proxies, relay = _chained_proxies(proxy, holder)
    out = {"exitIp": "", "country": "", "org": "", "linkedinStatus": 0, "cardsFound": 0,
           "exitsTried": 0, "proxyRateLimitHits": 0, "error": ""}

    def stage():
        return relay.last_error if relay is not None else ""

    def fail(prefix, exc):
        st = stage()
        if st == "407":
            out["error"] = "the proxy refused the connection (407 — authentication failed)"
        else:
            out["error"] = f"{prefix} failed ({reason(exc)})" + (f" — {st}" if st else "")
        print(json.dumps(out))

    def lookup(ip):
        # Country / network for an exit IP, direct and best-effort;
        # ip-api's hosting flag marks datacenter networks, which
        # LinkedIn rate-limits on sight.
        try:
            with urllib.request.urlopen(
                    f"http://ip-api.com/json/{ip}?fields=status,country,org,isp,hosting",
                    timeout=4) as resp:
                info = json.loads(resp.read().decode("utf-8"))
            if info.get("status") == "success":
                return (str(info.get("country") or ""),
                        str(info.get("org") or info.get("isp") or ""),
                        info.get("hosting") is True)
        except Exception:
            pass
        return "", "", False

    # Exit-IP check, preferring a non-datacenter exit: each attempt
    # is a new connection, which lands on a new exit, so a flagged
    # datacenter exit is skipped rather than judged (at most 3).
    for attempt in range(3):
        try:
            r = creq.get("https://api.ipify.org?format=json", proxies=proxies, timeout=6)
        except Exception as exc:
            fail("the exit-IP check", exc)
            return
        if r.status_code == 407:
            out["error"] = "the proxy refused the connection (407 — authentication failed)"
            print(json.dumps(out))
            return
        if r.status_code != 200:
            out["error"] = f"the exit-IP check came back HTTP {r.status_code}"
            print(json.dumps(out))
            return
        ip = str((r.json() or {}).get("ip") or "")
        if not ip:
            out["error"] = "the exit-IP check returned no address"
            print(json.dumps(out))
            return
        out["exitsTried"] += 1
        country, org, hosting = lookup(ip)
        out["exitIp"], out["country"], out["org"] = ip, country, org
        if not hosting or attempt == 2:
            break
        time.sleep(1.5)

    # LinkedIn check with fresh-exit retries: a 429/999 answers the
    # exit this connection happened to land on, so retry on fresh
    # connections before reporting — up to 3 attempts, short waits,
    # inside the test's 30-second budget.
    params = {"keywords": "food technologist", "location": "Australia",
              "geoId": "101452733", "f_TPR": "r604800", "start": 0}
    url = SEARCH + "?" + urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            r = creq.get(url, impersonate="chrome", timeout=8,
                         headers={"Accept-Language": "en-AU,en;q=0.9"}, proxies=proxies)
        except Exception as exc:
            fail("the LinkedIn check", exc)
            return
        out["linkedinStatus"] = r.status_code
        if r.status_code == 200:
            out["cardsFound"] = len(re.findall(r'data-entity-urn="urn:li:jobPosting:', r.text))
            break
        if r.status_code in (429, 999):
            out["proxyRateLimitHits"] += 1
            if attempt < 2:
                time.sleep(2 + attempt * 2)
                continue
        break
    print(json.dumps(out))

main()
`;

// The official Adzuna API (developer.adzuna.com): one GET per
// (keyword-group x location), page 1 only, 50 results, sorted by date —
// the budget-disciplined shape from dominiquevienne/claude-job-hunt's
// adzuna.py. Descriptions are snippet-only by design (Adzuna has no detail
// endpoint); full text for a shortlisted Adzuna job comes from the
// Firecrawl Fetch button, like every other board. The user's own free
// app_id / app_key arrive per call from the space's settings.
const ADZUNA_SCRIPT = `
import json, re, sys, time, urllib.error, urllib.parse, urllib.request

def strip_tags(s):
    return re.sub(r"<[^>]+>", "", s or "").strip()

def main():
    payload = json.loads(sys.argv[1])
    app_id, app_key = payload["appId"], payload["appKey"]
    jobs, errors = [], []
    retries = 0
    import random
    for q in payload["queries"]:
        params = {"app_id": app_id, "app_key": app_key, "results_per_page": 50,
                  "what": q["what"], "sort_by": "date",
                  "max_days_old": payload.get("maxDaysOld", 30),
                  "content-type": "application/json"}
        if q.get("where"):
            params["where"] = q["where"]
        url = "https://api.adzuna.com/v1/api/jobs/au/search/1?" + urllib.parse.urlencode(params)
        data = None
        auth_failed = False
        # Retry 429 / 5xx / timeouts up to 3 times with backoff,
        # honouring Retry-After when Adzuna sends one; 401/403 (bad
        # keys) are never retried.
        for attempt in range(4):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"})
                with urllib.request.urlopen(req, timeout=30) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                break
            except urllib.error.HTTPError as e:
                if e.code in (401, 403):
                    errors.append(f"Adzuna rejected the saved app_id / app_key (HTTP {e.code}) — check the keys in the Adzuna settings on your profile tab.")
                    auth_failed = True
                    break
                if e.code in (408, 429, 500, 502, 503, 504) and attempt < 3:
                    retries += 1
                    wait = None
                    try:
                        wait = float(e.headers.get("Retry-After"))
                    except (TypeError, ValueError, AttributeError):
                        wait = None
                    # Retry-After honoured up to 6s only — the daemon
                    # caps each privileged call at a 30-second budget.
                    time.sleep(min(max(wait, 1.0), 6.0) if wait else min(2 ** (attempt + 1), 6) + random.uniform(0, 1))
                    continue
                errors.append(f"Adzuna search failed (HTTP {e.code}) for '{q['what']}'.")
                break
            except Exception as exc:
                if attempt < 3:
                    retries += 1
                    time.sleep(min(2 ** (attempt + 1), 6) + random.uniform(0, 1))
                    continue
                errors.append(f"Adzuna search failed for '{q['what']}': {type(exc).__name__}")
                break
        if auth_failed:
            break
        if data is None:
            continue
        for r in data.get("results") or []:
            company = strip_tags(((r.get("company") or {}).get("display_name") or ""))
            loc = strip_tags(((r.get("location") or {}).get("display_name") or ""))
            lo, hi = r.get("salary_min"), r.get("salary_max")
            salary = ""
            def fmt(v):
                return "$" + format(int(round(float(v))), ",")
            try:
                if lo and hi and float(lo) != float(hi):
                    salary = f"{fmt(lo)} \\u2013 {fmt(hi)} per year"
                elif lo or hi:
                    salary = f"{fmt(lo or hi)} per year"
            except (TypeError, ValueError):
                salary = ""
            if salary and r.get("salary_is_predicted"):
                salary += " (Adzuna estimate)"
            jobs.append({
                "adzunaId": str(r.get("id") or ""),
                "title": strip_tags(r.get("title") or ""),
                "company": company,
                "location": loc,
                "jobUrl": r.get("redirect_url") or "",
                "datePosted": r.get("created") or "",
                "description": strip_tags(r.get("description") or ""),
                "salaryText": salary,
            })
        time.sleep(0.3)
    print(json.dumps({"jobs": jobs, "errors": errors, "retries": retries}))

main()
`;

// One tiny capped TEST run of the Apify actor
// curious_coder/linkedin-jobs-scraper (Apify API v2), with the user's
// own token from the space's settings. Verified live on 8 Dec 2026:
//  - keywords must be a STRING in the actor input (a list returns
//    HTTP 400 "Field input.keywords must be string");
//  - the actor's own maxItems input does NOT cap the run (maxItems 10
//    in the input returned 92 jobs and kept going) — the cap that
//    works is the platform run options maxItems=5 and
//    maxTotalChargeUsd=0.05 passed as QUERY PARAMETERS on the runs
//    call, which stopped a verification run at exactly 5 jobs for
//    $0.008;
//  - the actor charges $0.002 per result on the FREE plan.
// Report-only: the run's dataset is read back for titles + companies
// and the run's own usageTotalUsd is the cost; nothing is stored.
// The token rides only in the Authorization header — it is never
// printed, logged or included in any error text.
//
// Two modes, because an actor run outlasts the 30-second action
// budget that killed the old single-call version:
//  - "start": POST the capped run and return its id at once with
//    status "running" — no waiting on the actor.
//  - "status": one GET on the run. Still going -> status "running"
//    (a plain report, no error, no new charge — polling a run costs
//    nothing). SUCCEEDED -> read the dataset back and report the
//    jobs + the run's usageTotalUsd. Anything else -> "failed" with
//    a plain error.
const APIFY_TEST_SCRIPT = `
import json, sys, urllib.error, urllib.parse, urllib.request

ACTOR = "curious_coder~linkedin-jobs-scraper"
BASE = "https://api.apify.com/v2"
ACTOR_INPUT = {"keywords": "Food Technologist", "location": "Australia",
               "includeDetails": True, "datePosted": "pastWeek", "sortBy": "recent"}
TOKEN_401 = "Apify rejected the saved token (HTTP 401) — paste a fresh token from the Apify Console in the Apify settings on your profile tab."

def api(method, path, token, body=None, timeout=25):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method, headers={
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json",
        "Accept": "application/json",
    })
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))

def pick(d, keys):
    for k in keys:
        v = d.get(k)
        if isinstance(v, str) and v.strip():
            return v.strip()
    return ""

def http_detail(e):
    try:
        return str((json.loads(e.read().decode("utf-8")).get("error") or {}).get("message") or "")
    except Exception:
        return ""

def start_run(token, out):
    qs = urllib.parse.urlencode({"maxItems": 5, "maxTotalChargeUsd": 0.05})
    try:
        started = api("POST", f"/acts/{ACTOR}/runs?{qs}", token, body=ACTOR_INPUT)
    except urllib.error.HTTPError as e:
        detail = http_detail(e)
        if e.code == 401:
            out["error"] = TOKEN_401
        elif e.code == 400:
            out["error"] = "Apify refused the test run (HTTP 400)" + (f": {detail}" if detail else "")
        else:
            out["error"] = f"Apify refused the test run (HTTP {e.code})" + (f": {detail}" if detail else "")
        return out
    except Exception as exc:
        out["error"] = f"Could not reach Apify to start the test run ({type(exc).__name__})"
        return out
    run = (started or {}).get("data") or {}
    run_id = str(run.get("id") or "")
    if not run_id:
        out["error"] = "Apify answered but did not start the test run."
        return out
    out["status"] = "running"
    out["runId"] = run_id
    return out

def check_run(token, run_id, out):
    out["runId"] = run_id
    try:
        polled = api("GET", f"/actor-runs/{run_id}", token)
    except urllib.error.HTTPError as e:
        out["error"] = TOKEN_401 if e.code == 401 else f"Apify could not report the test run (HTTP {e.code})"
        return out
    except Exception as exc:
        out["error"] = f"Could not reach Apify to check the test run ({type(exc).__name__})"
        return out
    run = (polled or {}).get("data") or {}
    status = str(run.get("status") or "")
    if status in ("READY", "RUNNING"):
        out["status"] = "running"
        return out
    if status != "SUCCEEDED":
        out["error"] = (f"The Apify test run ended as {status.lower()} before finishing."
                        if status else "Apify did not report the test run's status.")
        return out
    dataset_id = str(run.get("defaultDatasetId") or "")
    cost = run.get("usageTotalUsd")
    try:
        items = api("GET", f"/datasets/{dataset_id}/items?format=json&clean=true&limit=10", token)
    except Exception as exc:
        out["error"] = f"The run finished but its results could not be read back ({type(exc).__name__})"
        return out
    for it in items or []:
        if not isinstance(it, dict):
            continue
        title = pick(it, ("title", "jobTitle", "position"))
        company = pick(it, ("companyName", "company", "company_name", "organization"))
        if title:
            out["jobs"].append({"title": title, "company": company})
    # The run's own usage total is the real cost; fall back to the
    # per-result price ($0.002 on the FREE plan) if it is absent.
    out["costUsd"] = float(cost) if isinstance(cost, (int, float)) else round(len(out["jobs"]) * 0.002, 4)
    out["status"] = "succeeded"
    return out

def main():
    payload = json.loads(sys.argv[1])
    token = payload["token"]
    mode = str(payload.get("mode") or "start")
    out = {"status": "failed", "runId": "", "jobs": [], "costUsd": 0.0, "error": ""}
    if mode == "status":
        run_id = str(payload.get("runId") or "")
        if not run_id:
            out["error"] = "No Apify test run to check — start the test first."
        else:
            out = check_run(token, run_id, out)
    else:
        out = start_run(token, out)
    print(json.dumps(out))

main()
`;

// The daily Apify LinkedIn fetch (step 2): start capped runs of the
// same actor for a rotating set of the space's search phrases, then
// collect the finished runs' datasets as structured job rows.
//  - One run per phrase: the actor's `keywords` input is a single
//    string. Input per run: location "Australia", includeDetails on
//    (full advertisement text), scrapeCompany off (the dataset still
//    carries companyName/location — verified on a real run 8 Dec
//    2026 — and company-page scraping only slows the run down),
//    datePosted "past24Hours" so a daily run returns only fresh jobs
//    instead of re-buying yesterday's rows, sortBy "recent".
//  - Caps ride as query params (maxItems / maxTotalChargeUsd), the
//    only cap that works on this actor (see the test script's note).
//  - A run that ended ABORTED (e.g. the charge cap stopped it) still
//    has a dataset of paid-for jobs: those are read back and kept,
//    with the early end noted, rather than thrown away.
// The token rides only in the Authorization header — never printed,
// logged or included in any error text.
const APIFY_FETCH_SCRIPT = `
import json, re, sys, urllib.error, urllib.parse, urllib.request

ACTOR = "curious_coder~linkedin-jobs-scraper"
BASE = "https://api.apify.com/v2"
TOKEN_401 = "Apify rejected the saved token (HTTP 401) — paste a fresh token from the Apify Console in the Apify settings on your profile tab."

def api(method, path, token, body=None, timeout=20):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method, headers={
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json",
        "Accept": "application/json",
    })
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))

def pick(d, keys):
    for k in keys:
        v = d.get(k)
        if isinstance(v, str) and v.strip():
            return v.strip()
    return ""

def http_detail(e):
    try:
        return str((json.loads(e.read().decode("utf-8")).get("error") or {}).get("message") or "")
    except Exception:
        return ""

def strip_tags(html):
    if not html:
        return ""
    text = re.sub(r"(?i)<\\s*(br|/p|/li|/div|/h[1-6])\\s*>", "\\n", html)
    text = re.sub(r"<[^>]+>", "", text)
    return text.strip()

def start_runs(token, phrases, max_items, max_charge, out):
    qs = urllib.parse.urlencode({"maxItems": max_items, "maxTotalChargeUsd": max_charge})
    for phrase in phrases:
        entry = {"phrase": phrase, "runId": "", "error": ""}
        body = {"keywords": phrase, "location": "Australia",
                "includeDetails": True, "scrapeCompany": False,
                "datePosted": "past24Hours", "sortBy": "recent"}
        try:
            started = api("POST", "/acts/" + ACTOR + "/runs?" + qs, token, body=body)
        except urllib.error.HTTPError as e:
            detail = http_detail(e)
            if e.code == 401:
                entry["error"] = TOKEN_401
            else:
                entry["error"] = "Apify refused the run for '" + phrase + "' (HTTP " + str(e.code) + ")" + ((": " + detail) if detail else "")
            out["started"].append(entry)
            continue
        except Exception as exc:
            entry["error"] = "Could not reach Apify to start the run for '" + phrase + "' (" + type(exc).__name__ + ")"
            out["started"].append(entry)
            continue
        run = (started or {}).get("data") or {}
        run_id = str(run.get("id") or "")
        if not run_id:
            entry["error"] = "Apify answered but did not start the run for '" + phrase + "'."
        else:
            entry["runId"] = run_id
        out["started"].append(entry)
    return out

def map_item(it):
    title = pick(it, ("title", "jobTitle", "position"))
    if not title:
        return None
    desc = pick(it, ("descriptionText", "description"))
    if not desc:
        desc = strip_tags(str(it.get("descriptionHtml") or ""))
    salary = it.get("salary")
    return {
        "linkedinId": str(it.get("id") or ""),
        "title": title,
        "company": pick(it, ("companyName", "company", "company_name", "organization")),
        "location": pick(it, ("location",)),
        "url": pick(it, ("link", "jobUrl", "url", "applyUrl")),
        "description": desc[:20000],
        "salary": salary if isinstance(salary, str) else "",
        "postedAt": pick(it, ("postedAt", "datePosted", "postedDate")),
    }

def collect_runs(token, run_ids, max_items, out):
    for run_id in run_ids:
        entry = {"runId": run_id, "status": "failed", "jobs": [], "costUsd": 0.0, "error": ""}
        try:
            polled = api("GET", "/actor-runs/" + run_id, token)
        except urllib.error.HTTPError as e:
            entry["error"] = TOKEN_401 if e.code == 401 else "Apify could not report the run (HTTP " + str(e.code) + ")"
            out["collected"].append(entry)
            continue
        except Exception as exc:
            entry["error"] = "Could not reach Apify to check the run (" + type(exc).__name__ + ")"
            out["collected"].append(entry)
            continue
        run = (polled or {}).get("data") or {}
        status = str(run.get("status") or "")
        if status in ("READY", "RUNNING"):
            entry["status"] = "running"
            out["collected"].append(entry)
            continue
        dataset_id = str(run.get("defaultDatasetId") or "")
        cost = run.get("usageTotalUsd")
        items = None
        if dataset_id:
            try:
                items = api("GET", "/datasets/" + dataset_id + "/items?format=json&clean=true&limit=" + str(max_items + 5), token)
            except Exception:
                items = None
        if status == "SUCCEEDED" and items is None:
            entry["error"] = "The run finished but its results could not be read back."
            out["collected"].append(entry)
            continue
        if status != "SUCCEEDED" and not items:
            entry["error"] = ("The Apify run ended as " + status.lower() + " before finishing."
                              if status else "Apify did not report the run's status.")
            out["collected"].append(entry)
            continue
        for it in items or []:
            if isinstance(it, dict):
                mapped = map_item(it)
                if mapped:
                    entry["jobs"].append(mapped)
        # The run's own usage total is the real cost; fall back to the
        # per-result price ($0.002 on the FREE plan) if it is absent.
        entry["costUsd"] = float(cost) if isinstance(cost, (int, float)) else round(len(entry["jobs"]) * 0.002, 4)
        entry["status"] = "succeeded"
        if status != "SUCCEEDED":
            entry["error"] = "The run ended as " + status.lower() + "; the jobs it had already returned were kept."
        out["collected"].append(entry)
    return out

def main():
    payload = json.loads(sys.argv[1])
    token = payload["token"]
    mode = str(payload.get("mode") or "start")
    max_items = int(payload.get("maxItems") or 12)
    max_charge = float(payload.get("maxChargeUsd") or 0.05)
    out = {"started": [], "collected": []}
    if mode == "collect":
        out = collect_runs(token, [str(r) for r in (payload.get("runIds") or [])], max_items, out)
    else:
        out = start_runs(token, [str(p) for p in (payload.get("phrases") or [])], max_items, max_charge, out)
    print(json.dumps(out))

main()
`;

// The Scrapling feed read: one GET of the pipeline's published
// latest.json (stdlib urllib — the file is small, public and needs no
// TLS impersonation). The feed is a JSON OBJECT, not a bare list: the
// rows live under "jobs" and the feed's own publish stamp under
// "fetched_at". Some rows (Jora especially) carry null company /
// location / posted_date / snippet — every field is normalised to a
// string here so the action's store path never sees a null. One retry
// on a transient failure; the whole read stays a few seconds.
const SCRAPLING_FEED_SCRIPT = `
import json, sys, time, urllib.request

def as_str(v):
    return v if isinstance(v, str) else ""

def main():
    payload = json.loads(sys.argv[1])
    url = payload["url"]
    out = {"fetchedAt": "", "jobs": [], "error": ""}
    data = None
    last_err = ""
    for attempt in range(2):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=12) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            break
        except Exception as exc:
            last_err = f"{type(exc).__name__}: {exc}"[:200]
            if attempt == 0:
                time.sleep(2)
    if data is None:
        out["error"] = f"the feed could not be read ({last_err})"
        print(json.dumps(out))
        return
    if not isinstance(data, dict) or not isinstance(data.get("jobs"), list):
        out["error"] = "the feed did not contain a jobs list"
        print(json.dumps(out))
        return
    out["fetchedAt"] = as_str(data.get("fetched_at"))
    for r in data["jobs"][:500]:
        if not isinstance(r, dict):
            continue
        out["jobs"].append({
            "title": as_str(r.get("title")),
            "company": as_str(r.get("company")),
            "location": as_str(r.get("location")),
            "url": as_str(r.get("url")),
            "postedDate": as_str(r.get("posted_date")),
            "snippet": as_str(r.get("snippet")),
            "source": as_str(r.get("source")),
        })
    print(json.dumps(out))

main()
`;

// Apollo.io (11 Dec 2026): three small stdlib-urllib calls against
// https://api.apollo.io with the user's own API key in the X-Api-Key
// header. The key is never printed, logged or included in any error
// text. People Search is free (names, titles, locations, LinkedIn
// URLs); People Match is the paid step — 1 credit when it returns an
// email — and is only ever called for one person at a time from the
// reveal action, after the saved-contacts dedupe check.
const APOLLO_TEST_SCRIPT = `
import json, sys, urllib.error, urllib.request

BASE = "https://api.apollo.io"
KEY_401 = "Apollo rejected the saved API key — paste a fresh key from Apollo Settings > API into the Apollo settings on your profile tab."

def call(method, path, key, body=None, timeout=20):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method, headers={
        "X-Api-Key": key,
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Cache-Control": "no-cache",
    })
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw) if raw.strip() else {}

def main():
    payload = json.loads(sys.argv[1])
    key = payload["apiKey"]
    out = {"ok": False, "error": ""}
    try:
        health = call("GET", "/v1/auth/health", key)
        if isinstance(health, dict) and (health.get("is_logged_in") or health.get("healthy")):
            out["ok"] = True
            print(json.dumps(out))
            return
        out["error"] = "Apollo answered but did not confirm the key is signed in."
        print(json.dumps(out))
        return
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            out["error"] = KEY_401
            print(json.dumps(out))
            return
        if e.code != 404:
            out["error"] = f"Apollo's key check answered HTTP {e.code}."
            print(json.dumps(out))
            return
    except Exception as exc:
        out["error"] = f"Could not reach Apollo to check the key ({type(exc).__name__})"
        print(json.dumps(out))
        return
    # The health route is not available on every plan — fall back to a
    # one-row people search, which is free and proves the same thing.
    try:
        call("POST", "/v1/mixed_people/search", key, body={
            "q_organization_name": "Bega",
            "person_titles": ["Quality Manager"],
            "person_locations": ["Australia"],
            "per_page": 1, "page": 1,
        })
        out["ok"] = True
    except urllib.error.HTTPError as e:
        out["error"] = KEY_401 if e.code in (401, 403) else f"Apollo's key check answered HTTP {e.code}."
    except Exception as exc:
        out["error"] = f"Could not reach Apollo to check the key ({type(exc).__name__})"
    print(json.dumps(out))

main()
`;

const APOLLO_SEARCH_SCRIPT = `
import json, sys, urllib.error, urllib.request

BASE = "https://api.apollo.io"
KEY_401 = "Apollo rejected the saved API key — paste a fresh key from Apollo Settings > API into the Apollo settings on your profile tab."

def as_str(v):
    return v.strip() if isinstance(v, str) else ""

def main():
    payload = json.loads(sys.argv[1])
    key = payload["apiKey"]
    out = {"people": [], "total": 0, "error": ""}
    body = {
        "q_organization_name": payload["company"],
        "person_titles": payload["titles"],
        "person_locations": ["Australia"],
        "per_page": payload["perPage"], "page": 1,
    }
    data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(BASE + "/v1/mixed_people/search", data=data, method="POST", headers={
        "X-Api-Key": key,
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Cache-Control": "no-cache",
    })
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            parsed = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            out["error"] = KEY_401
        elif e.code == 429:
            out["error"] = "Apollo rate-limited the search just now — wait a minute and try again. No credits were spent."
        else:
            detail = ""
            try:
                detail = str((json.loads(e.read().decode("utf-8")).get("error") or ""))[:200]
            except Exception:
                pass
            out["error"] = f"Apollo's people search answered HTTP {e.code}" + (f": {detail}" if detail else "")
        print(json.dumps(out))
        return
    except Exception as exc:
        out["error"] = f"Could not reach Apollo's people search ({type(exc).__name__})"
        print(json.dumps(out))
        return
    if not isinstance(parsed, dict):
        out["error"] = "Apollo's people search returned an unreadable answer."
        print(json.dumps(out))
        return
    pagination = parsed.get("pagination") or {}
    total = pagination.get("total_entries")
    out["total"] = int(total) if isinstance(total, (int, float)) else 0
    for p in parsed.get("people") or []:
        if not isinstance(p, dict):
            continue
        name = as_str(p.get("name"))
        if not name:
            first = as_str(p.get("first_name"))
            last = as_str(p.get("last_name"))
            name = (first + " " + last).strip()
        if not name:
            continue
        city = as_str(p.get("city"))
        state = as_str(p.get("state"))
        location = ", ".join(x for x in (city, state) if x) or as_str(p.get("country"))
        out["people"].append({
            "apolloId": as_str(p.get("id")),
            "name": name,
            "title": as_str(p.get("title")),
            "location": location,
            "linkedinUrl": as_str(p.get("linkedin_url")),
        })
    print(json.dumps(out))

main()
`;

const APOLLO_REVEAL_SCRIPT = `
import json, sys, urllib.error, urllib.request

BASE = "https://api.apollo.io"
KEY_401 = "Apollo rejected the saved API key — paste a fresh key from Apollo Settings > API into the Apollo settings on your profile tab."

def as_str(v):
    return v.strip() if isinstance(v, str) else ""

def main():
    payload = json.loads(sys.argv[1])
    key = payload["apiKey"]
    out = {"found": False, "email": "", "name": "", "title": "",
           "location": "", "linkedinUrl": "", "error": ""}
    body = {"reveal_personal_emails": False}
    if payload.get("apolloId"):
        body["id"] = payload["apolloId"]
    if payload.get("firstName"):
        body["first_name"] = payload["firstName"]
    if payload.get("lastName"):
        body["last_name"] = payload["lastName"]
    if payload.get("name") and not payload.get("firstName"):
        body["name"] = payload["name"]
    if payload.get("company"):
        body["organization_name"] = payload["company"]
    data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(BASE + "/v1/people/match", data=data, method="POST", headers={
        "X-Api-Key": key,
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Cache-Control": "no-cache",
    })
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            parsed = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            out["error"] = KEY_401
        elif e.code == 429:
            out["error"] = "Apollo rate-limited the reveal just now — wait a minute and try again."
        else:
            detail = ""
            try:
                detail = str((json.loads(e.read().decode("utf-8")).get("error") or ""))[:200]
            except Exception:
                pass
            out["error"] = f"Apollo's email reveal answered HTTP {e.code}" + (f": {detail}" if detail else "")
        print(json.dumps(out))
        return
    except Exception as exc:
        out["error"] = f"Could not reach Apollo's email reveal ({type(exc).__name__})"
        print(json.dumps(out))
        return
    person = (parsed or {}).get("person") if isinstance(parsed, dict) else None
    if not isinstance(person, dict):
        print(json.dumps(out))
        return
    email = as_str(person.get("email"))
    # Apollo sometimes returns a status placeholder instead of an
    # address; only a real address counts as a reveal.
    if email and "@" in email and not email.lower().startswith("email_not_unlocked"):
        out["email"] = email
        out["found"] = True
    out["name"] = as_str(person.get("name"))
    out["title"] = as_str(person.get("title"))
    city = as_str(person.get("city"))
    state = as_str(person.get("state"))
    out["location"] = ", ".join(x for x in (city, state) if x) or as_str(person.get("country"))
    out["linkedinUrl"] = as_str(person.get("linkedin_url"))
    print(json.dumps(out))

main()
`;

// JobSpy's SEEK rows arrive with NO description text at all (verified live:
// description length 0 on every SEEK row), so SEEK jobs were stuck at
// "Snippet only" unless the user burned a Firecrawl read on each one. SEEK's
// own job-details GraphQL API returns the complete advertisement as clean
// structured data with nothing more than a browser User-Agent — the technique
// from qinscode/SeekSpider, via robmasterton/cline-job-search-au's seek-search
// CLI (a copy lives in ~/workspace/cline-job-search-au). One catch, also
// verified live: SEEK moved hosts — www.seek.com.au now answers the GraphQL
// POST with HTTP 308 and the call fails; au.seek.com works. The script below
// is stdlib-only Python adapted from that CLI with the host fixed.
const SEEK_SCRIPT = `
import json, re, sys
from concurrent.futures import ThreadPoolExecutor
from html import unescape
from urllib.request import Request, urlopen

GRAPHQL = "https://au.seek.com/graphql"
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
      "AppleWebKit/605.1.15 (KHTML, like Gecko) "
      "Version/17.4.1 Safari/605.1.15")
QUERY = ("query jobDetails($jobId: ID!) { jobDetails(id: $jobId) { job { "
         "id title content(platform: WEB) isExpired "
         "createdAt { dateTimeUtc } "
         "salary { label } advertiser { name } location { label } } } }")
JOBID_RE = re.compile(r"(?:/job/|jobId=)(\\d{6,})")

def html_to_text(html):
    if not html:
        return ""
    text = re.sub(r"(?i)<\\s*(br|/p|/li|/div|/h[1-6])\\s*>", "\\n", html)
    text = re.sub(r"(?i)<\\s*li[^>]*>", "\\n- ", text)
    text = re.sub(r"<[^>]+>", "", text)
    text = unescape(text)
    text = re.sub(r"[ \\t]+", " ", text)
    text = re.sub(r"\\n\\s*\\n\\s*\\n+", "\\n\\n", text)
    return text.strip()

def empty(key):
    return {"key": key, "found": False, "title": "", "company": "",
            "location": "", "salary": "", "description": "", "isExpired": False,
            "datePosted": ""}

RETRIES = [0]

def fetch_detail_once(job_id):
    payload = json.dumps({"operationName": "jobDetails",
                          "variables": {"jobId": str(job_id)},
                          "query": QUERY}).encode("utf-8")
    req = Request(GRAPHQL, data=payload,
                  headers={"Content-Type": "application/json",
                           "Accept": "application/json", "User-Agent": UA})
    with urlopen(req, timeout=12) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    return body

def fetch_detail(job_id):
    # SEEK's API times out in bursts; a transient failure (timeout,
    # 429, 5xx) retries up to 3 times with backoff 1s -> 2s -> 4s +
    # jitter before the ad is given up for this batch (the action's
    # own missed-ads retry is the second net).
    import random, time
    import urllib.error
    last_exc = None
    body = None
    for attempt in range(4):
        try:
            body = fetch_detail_once(job_id)
            break
        except Exception as exc:
            last_exc = exc
            code = getattr(exc, "code", None)
            transient = code in (408, 429, 500, 502, 503, 504) or code is None
            if attempt < 3 and transient:
                RETRIES[0] += 1
                wait = None
                headers = getattr(exc, "headers", None)
                if headers is not None:
                    try:
                        wait = float(headers.get("Retry-After"))
                    except (TypeError, ValueError, AttributeError):
                        wait = None
                # Retry-After honoured up to 6s only — the daemon caps
                # each privileged call at a 30-second wall-clock budget.
                time.sleep(min(max(wait, 1.0), 6.0) if wait else min(2 ** attempt, 6) + random.uniform(0, 1))
                continue
            raise
    if body is None:
        raise last_exc if last_exc else RuntimeError("SEEK detail fetch failed")
    if body.get("errors"):
        raise RuntimeError(str(body["errors"][0].get("message", "GraphQL error"))[:200])
    job = ((body.get("data") or {}).get("jobDetails") or {}).get("job")
    if not job:
        return None
    return {
        "title": job.get("title") or "",
        "company": (job.get("advertiser") or {}).get("name") or "",
        "location": (job.get("location") or {}).get("label") or "",
        "salary": (job.get("salary") or {}).get("label") or "",
        "isExpired": bool(job.get("isExpired")),
        # The board's own listing datetime (createdAt on the job) — the
        # authoritative posted date. SEEK's search API reports the same
        # instant as listingDate (verified live 5 Dec 2026 on job
        # 96131550: createdAt 2026-11-26T01:24:45Z vs listingDate
        # 2026-11-26T01:24:51Z).
        "datePosted": (job.get("createdAt") or {}).get("dateTimeUtc") or "",
        "description": html_to_text(job.get("content") or "")[:20000],
    }

def fetch_one(item):
    key = item["key"]
    m = JOBID_RE.search(item["url"])
    if not m:
        return empty(key), None
    try:
        job = fetch_detail(m.group(1))
    except Exception as exc:
        return empty(key), key + ": " + type(exc).__name__ + ": " + str(exc)[:160]
    if job is None:
        return empty(key), None
    row = empty(key)
    row["found"] = True
    row.update(job)
    return row, None

def main():
    payload = json.loads(sys.argv[1])
    items = payload["items"]
    # Fetched concurrently (order preserved): a sequential batch of 60 ads
    # takes over a minute and blows the action time budget; 6 workers pull
    # ~35 ads in about 5 seconds with no rate limiting observed.
    with ThreadPoolExecutor(max_workers=6) as ex:
        results = list(ex.map(fetch_one, items))
    details = [r[0] for r in results]
    errors = [r[1] for r in results if r[1]]
    print(json.dumps({"details": details, "errors": errors, "retries": RETRIES[0]}))

main()
`;

// Direct fetch of company career pages (the EASY set from the target-company
// research): plain HTTP with a browser User-Agent, HTML converted to text,
// and every anchor's href + visible text returned so the action can pick
// out job links (PageUp, MyRecruitmentPlus, Adlogic, Teamtailor and plain
// sites all expose their listings as ordinary links). Fetched concurrently.
const COMPANY_DIRECT_SCRIPT = `
import json, re, sys, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from html import unescape
from html.parser import HTMLParser

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
      "AppleWebKit/605.1.15 (KHTML, like Gecko) "
      "Version/17.4.1 Safari/605.1.15")

class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self._href = None
        self._text = []
    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self._href = dict(attrs).get("href")
            self._text = []
    def handle_data(self, data):
        if self._href is not None:
            self._text.append(data)
    def handle_endtag(self, tag):
        if tag == "a" and self._href is not None:
            t = " ".join("".join(self._text).split())
            if t:
                self.links.append({"href": self._href, "text": t[:200]})
            self._href = None
            self._text = []

def html_to_text(html):
    if not html:
        return ""
    text = re.sub(r"(?is)<(script|style)[^>]*>.*?</\\1>", " ", html)
    text = re.sub(r"(?i)<\\s*(br|/p|/li|/div|/h[1-6]|/tr)\\s*>", "\\n", text)
    text = re.sub(r"(?i)<\\s*li[^>]*>", "\\n- ", text)
    text = re.sub(r"<[^>]+>", "", text)
    text = unescape(text)
    text = re.sub(r"[ \\t]+", " ", text)
    text = re.sub(r"\\n\\s*\\n\\s*\\n+", "\\n\\n", text)
    return text.strip()

def extract_structured(raw):
    # Structured job data embedded in the page itself: a schema.org
    # JobPosting JSON-LD block (Phenom portals — Mars, McCain, Bayside)
    # or a Next.js __NEXT_DATA__ job object (Evolve Scientific). Either
    # carries the ad's own title, location, full description and the
    # posting date the portal itself recorded.
    empty = {"title": "", "location": "", "description": "", "datePosted": ""}
    for m in re.finditer(r'<script[^>]*type="application/ld\\+json"[^>]*>(.*?)</script>', raw, re.S | re.I):
        try:
            data = json.loads(m.group(1))
        except Exception:
            continue
        queue = data if isinstance(data, list) else [data]
        while queue:
            it = queue.pop(0)
            if not isinstance(it, dict):
                continue
            if isinstance(it.get("@graph"), list):
                queue.extend(it["@graph"])
            if str(it.get("@type") or "").lower() != "jobposting":
                continue
            loc = it.get("jobLocation") or {}
            if isinstance(loc, list):
                loc = loc[0] if loc else {}
            addr = loc.get("address") if isinstance(loc, dict) else None
            locstr = ""
            if isinstance(addr, dict):
                parts = [addr.get("addressLocality"), addr.get("addressRegion"), addr.get("addressCountry")]
                locstr = ", ".join([str(x) for x in parts if x])
            elif isinstance(addr, str):
                locstr = addr
            return {"title": str(it.get("title") or ""), "location": locstr,
                    "description": html_to_text(str(it.get("description") or "")),
                    "datePosted": str(it.get("datePosted") or "")}
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', raw, re.S)
    if m:
        try:
            data = json.loads(m.group(1))
        except Exception:
            data = None
        if isinstance(data, dict):
            page = (((data.get("props") or {}).get("pageProps") or {}).get("page")) or {}
            if isinstance(page, dict) and page.get("title") and page.get("description"):
                return {"title": str(page.get("title") or ""),
                        "location": str(page.get("location") or ""),
                        "description": html_to_text(str(page.get("description") or "")),
                        "datePosted": str(page.get("displayed_posting_date") or page.get("published_at") or "")}
    return empty

def fetch(page):
    key, url = page["key"], page["url"]
    # 429 / 5xx from a career portal retries up to 2 times with backoff
    # honouring Retry-After — a rate-limited listing page used to read
    # as "no jobs there" for the whole day.
    import random, time
    status, raw = 0, None
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml"})
            with urllib.request.urlopen(req, timeout=12) as resp:
                status = resp.status
                raw = resp.read(4000000).decode("utf-8", "ignore")
            break
        except urllib.error.HTTPError as e:
            status = e.code
            if e.code in (408, 429, 500, 502, 503, 504) and attempt < 2:
                wait = None
                try:
                    wait = float(e.headers.get("Retry-After"))
                except (TypeError, ValueError, AttributeError):
                    wait = None
                # Retry-After honoured up to 6s only — the daemon caps
                # each privileged call at a 30-second wall-clock budget.
                time.sleep(min(max(wait, 1.0), 6.0) if wait else min(2 ** (attempt + 1), 6) + random.uniform(0, 1))
                continue
            return {"key": key, "ok": False, "status": e.code, "text": "", "links": [], "urls": [],
                    "structured": {"title": "", "location": "", "description": "", "datePosted": ""}}
        except Exception:
            if attempt < 2:
                time.sleep(min(2 ** (attempt + 1), 6) + random.uniform(0, 1))
                continue
            return {"key": key, "ok": False, "status": 0, "text": "", "links": [], "urls": [],
                    "structured": {"title": "", "location": "", "description": "", "datePosted": ""}}
    if raw is None:
        return {"key": key, "ok": False, "status": status, "text": "", "links": [], "urls": [],
                "structured": {"title": "", "location": "", "description": "", "datePosted": ""}}
    parser = LinkParser()
    try:
        parser.feed(raw)
    except Exception:
        pass
    # Every absolute URL in the raw body — sitemap <loc> entries are how
    # the sitemap-driven companies expose their job pages.
    urls = []
    seen_u = set()
    for u in re.findall(r'https?://[^\\s<>]+', raw):
        u = u.rstrip(".,;")
        if u and u not in seen_u and len(u) <= 2000:
            seen_u.add(u)
            urls.append(u)
        if len(urls) >= 1000:
            break
    return {"key": key, "ok": True, "status": status,
            "text": html_to_text(raw)[:60000], "links": parser.links[:400],
            "urls": urls, "structured": extract_structured(raw)}

def main():
    payload = json.loads(sys.argv[1])
    with ThreadPoolExecutor(max_workers=6) as ex:
        pages = list(ex.map(fetch, payload["pages"]))
    print(json.dumps({"pages": pages}))

main()
`;

// Direct company feeds. Workday career sites expose a CXS JSON endpoint
// (POST {tenant}/{site}/jobs for the list, GET {tenant}/{site}<path> for
// one job's full description and its startDate); SmartRecruiters exposes
// a public postings API (list + per-posting detail with the ad sections
// and the ISO releasedDate); Employment Hero exposes a public career-page
// API per organisation (list with full ads inline); PageUp tenants
// publish a full RSS feed; Teamtailor sites publish a JSON Feed;
// PepsiCo's iCIMS sitemap leads to job pages carrying JobPosting
// JSON-LD; Fonterra's Avature SearchJobs list is server-rendered with
// real posted dates. All are the vendors' own public surfaces — no
// keys, no rendering.
const ATS_SCRIPT = `
import json, re, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from html import unescape

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
      "AppleWebKit/605.1.15 (KHTML, like Gecko) "
      "Version/17.4.1 Safari/605.1.15")

def html_to_text(html):
    if not html:
        return ""
    text = re.sub(r"(?is)<(script|style)[^>]*>.*?</\\1>", " ", html)
    text = re.sub(r"(?i)<\\s*(br|/p|/li|/div|/h[1-6]|/tr)\\s*>", "\\n", text)
    text = re.sub(r"(?i)<\\s*li[^>]*>", "\\n- ", text)
    text = re.sub(r"<[^>]+>", "", text)
    text = unescape(text)
    text = re.sub(r"[ \\t]+", " ", text)
    text = re.sub(r"\\n\\s*\\n\\s*\\n+", "\\n\\n", text)
    return text.strip()

def get_json(url, data=None):
    headers = {"User-Agent": UA, "Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers)
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))

def get_text(url, limit=6000000):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml,application/xml,application/json"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        return resp.read(limit).decode("utf-8", "ignore")

AU_LOC = re.compile(r"\\b(australia|nsw|tas|vic|qld|nt|act|new south wales|tasmania|victoria|queensland|south australia|western australia|northern territory)\\b|,\\s*wa\\b", re.I)

def workday(src):
    base = "https://" + src["host"] + "/wday/cxs/" + src["tenant"] + "/" + src["site"]
    # Tenants can be global (Saputo lists North America first, ALS lists
    # 589 postings worldwide, Baxter 603), so page through the list and
    # keep only Australian postings BEFORE spending detail reads on
    # them. The list is newest-first, so the first pages hold the
    # freshest roles; the paging stops at offset 140 — or once ~16s
    # have elapsed — to keep the whole feed inside the host's per-call
    # wall-clock budget. An auOnly tenant (Bega Group: every posting is
    # Australian, and its locationsText is often a bare town name like
    # "Bega" with no state token) skips the location filter entirely.
    started = time.time()
    postings = []
    total = None
    for offset in (0, 20, 40, 60, 80, 100, 120, 140):
        if total is not None and offset >= total:
            break
        if offset and time.time() - started > 16:
            break
        body = json.dumps({"appliedFacets": {}, "limit": 20, "offset": offset, "searchText": ""}).encode("utf-8")
        try:
            data = get_json(base + "/jobs", data=body)
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            # Workday rate-limits bursts: back off once and retry the page.
            time.sleep(6)
            data = get_json(base + "/jobs", data=body)
        if total is None and isinstance(data.get("total"), int):
            total = data["total"]
        batch = data.get("jobPostings") or []
        postings.extend(batch)
        if len(batch) < 20:
            break
        time.sleep(0.2)
    au = []
    for p in postings:
        path = p.get("externalPath") or ""
        if not path:
            continue
        loc = p.get("locationsText") or ""
        if not src.get("auOnly") and not AU_LOC.search(loc):
            continue
        au.append({"title": p.get("title") or "", "location": loc, "path": path, "postedDate": ""})
        if len(au) >= 15:
            break
    def detail(job):
        try:
            d = get_json(base + job["path"])
            info = d.get("jobPostingInfo") or {}
            job["description"] = html_to_text(info.get("jobDescription") or "")
            job["title"] = info.get("title") or job["title"]
            job["location"] = info.get("location") or job["location"]
            # startDate is the posting's own start date (verified on
            # Bega's tenant, 8 Dec 2026) — the real posting date the
            # list's relative "Posted N Days Ago" only approximates.
            job["postedDate"] = str(info.get("startDate") or "")[:10]
        except Exception:
            job["description"] = ""
        return job
    if au:
        with ThreadPoolExecutor(max_workers=4) as ex:
            au = list(ex.map(detail, au))
    return [{"title": j["title"], "location": j["location"],
             "url": src["urlBase"] + j["path"],
             "description": (j.get("description") or "")[:20000],
             "postedDate": j.get("postedDate") or ""} for j in au]

def smartrecruiters(src):
    cid = src["companyId"]
    # country=au filters server-side (verified live 4 + 8 Dec 2026:
    # Eurofins 45 AU postings, SGS 44). The old unfiltered first-100
    # page drowned the AU roles in thousands of global postings —
    # Eurofins returned ZERO AU rows from it on 8 Dec 2026 while 45
    # AU postings were live.
    data = get_json("https://api.smartrecruiters.com/v1/companies/" + cid + "/postings?limit=100&country=au")
    picked = []
    for p in (data.get("content") or []):
        loc = p.get("location") or {}
        if (loc.get("country") or "").lower() != "au":
            continue
        pid = str(p.get("id") or "")
        if not pid:
            continue
        picked.append(p)
        if len(picked) >= 15:
            break
    def detail(p):
        pid = str(p.get("id") or "")
        loc = p.get("location") or {}
        desc = ""
        try:
            d = get_json("https://api.smartrecruiters.com/v1/companies/" + cid + "/postings/" + pid)
            sections = ((d.get("jobAd") or {}).get("sections") or {})
            parts = []
            for sec in sections.values():
                if isinstance(sec, dict) and sec.get("text"):
                    parts.append(html_to_text(sec["text"]))
            desc = "\\n\\n".join([x for x in parts if x])
        except Exception:
            pass
        locstr = ", ".join([x for x in [loc.get("city") or "", loc.get("region") or ""] if x])
        return {"title": p.get("name") or "", "location": locstr,
                "url": "https://jobs.smartrecruiters.com/" + cid + "/" + pid,
                "description": desc[:20000],
                # releasedDate is the posting's own ISO publish
                # datetime — the real posting date, on the list
                # payload already (verified 4 Dec 2026).
                "postedDate": str(p.get("releasedDate") or "")[:10]}
    if picked:
        with ThreadPoolExecutor(max_workers=4) as ex:
            return list(ex.map(detail, picked))
    return []

def employmenthero(src):
    # Employment Hero's public career-page API (the same endpoint the
    # organisation's own jobs page calls — discovered in that page's
    # embedded config, 4 Dec 2026): full ads with location, salary-team
    # metadata and the created date, plus the friendly id that builds
    # the public job-page URL. The EH central search does not surface
    # every ad, so the per-organisation feed is the reliable route.
    org = src["companyId"]
    base = "https://services.employmenthero.com/ats/api/v1/career_page/organisations/" + org + "/jobs"
    jobs = []
    page = 1
    total_pages = 1
    while page <= total_pages and page <= 5:
        data = get_json(base + "?page=" + str(page))
        d = data.get("data") or {}
        tp = d.get("total_pages")
        if isinstance(tp, int) and tp > 0:
            total_pages = tp
        items = d.get("items") or []
        if not items:
            break
        for it in items:
            title = it.get("title") or ""
            fid = it.get("friendly_id") or ""
            if not title or not fid:
                continue
            jobs.append({"title": title,
                         "location": it.get("vendor_location_name") or "",
                         "url": src["urlBase"] + fid + "/",
                         "description": html_to_text(it.get("description") or "")[:20000],
                         "postedDate": str(it.get("created_at") or "")[:10]})
        page += 1
    return jobs

STATE_ABBR = {"new south wales": "NSW", "victoria": "VIC", "queensland": "QLD",
              "south australia": "SA", "western australia": "WA", "tasmania": "TAS",
              "northern territory": "NT", "australian capital territory": "ACT"}

def pageup_location(raw_loc, title):
    # PageUp tenants format the location differently ("NSW - other",
    # "Melbourne", "Australia|New South Wales", "NZ"). Normalise to a
    # place + state where the feed offers them; flag NZ rows so the
    # caller drops them (Asahi's board lists NZ roles too).
    tokens = []
    for part in re.split(r"[|]", raw_loc or ""):
        for sub in part.split(" - "):
            t = sub.strip()
            if t:
                tokens.append(t)
    low = [t.lower() for t in tokens]
    if any(t in ("nz", "new zealand") for t in low):
        return "", True
    state = ""
    place = ""
    for t, lt in zip(tokens, low):
        if lt in STATE_ABBR:
            state = STATE_ABBR[lt]
        elif lt in ("nsw", "vic", "qld", "sa", "wa", "tas", "nt", "act"):
            state = lt.upper()
        elif lt in ("australia", "other", "all", "national"):
            continue
        elif not place:
            place = t
    if not place and state:
        # Titles often carry the town as a suffix ("... Manager -
        # Albury"); a suffix naming a role is not a place.
        m = re.search(r"\\s-\\s([A-Z][A-Za-z]+(?:\\s[A-Z][A-Za-z]+){0,2})$", title or "")
        if m and not re.search(r"(manager|officer|associate|lead|specialist|coordinator|assistant|executive|analyst|technician|operator|representative|consultant|engineer|supervisor|director|partner|advisor|administrator|scientist)s?$", m.group(1), re.I):
            place = m.group(1)
    if place and state:
        return place + ", " + state, False
    if place:
        return place, False
    if state:
        full = [k for k, v in STATE_ABBR.items() if v == state]
        return (full[0].title() if full else state), False
    return "", False

def pageuprss(src):
    # PageUp publishes a full RSS feed per tenant at /<org>/cw/en/rss
    # (verified live 8 Dec 2026 for Asahi 527 and Swisse 783): every
    # item carries the FULL ad HTML (job:description), the real
    # pubDate, a closing date and the location — one request replaces
    # the old listing-page + per-job-page reads entirely.
    import xml.etree.ElementTree as ET
    from email.utils import parsedate_to_datetime
    raw = get_text(src["feedUrl"])
    root = ET.fromstring(raw.encode("utf-8"))
    ns = {"job": "http://pageuppeople.com/"}
    channel = root.find("channel")
    jobs = []
    if channel is None:
        return jobs
    for it in channel.findall("item"):
        title = (it.findtext("title") or "").strip()
        link = (it.findtext("link") or "").strip()
        if not title or not link:
            continue
        loc, is_nz = pageup_location(it.findtext("job:location", default="", namespaces=ns), title)
        if is_nz:
            continue
        posted = ""
        try:
            posted = parsedate_to_datetime(it.findtext("pubDate") or "").date().isoformat()
        except Exception:
            posted = ""
        desc = html_to_text(it.findtext("job:description", default="", namespaces=ns))
        if len(desc) < 300:
            desc = html_to_text(it.findtext("description") or "")
        jobs.append({"title": title, "location": loc, "url": link,
                     "description": desc[:20000], "postedDate": posted})
        if len(jobs) >= 40:
            break
    return jobs

def teamtailor(src):
    # Teamtailor career sites publish a JSON Feed at /jobs.json
    # (Noumi, verified live 8 Dec 2026): every item carries the full
    # ad HTML, the publish datetime, and a schema.org _jobposting
    # block. Its addressLocality is often a STATE name rather than a
    # town — a state is not a location, so it is dropped here and the
    # caller derives the town from the ad text instead.
    data = get_json(src["feedUrl"])
    states = set(STATE_ABBR) | {"australia"}
    jobs = []
    for it in (data.get("items") or []):
        title = (it.get("title") or "").strip()
        url = (it.get("url") or "").strip()
        if not title or not url:
            continue
        loc = ""
        jp = it.get("_jobposting") or {}
        jl = jp.get("jobLocation")
        if isinstance(jl, list):
            jl = jl[0] if jl else {}
        if isinstance(jl, dict):
            addr = jl.get("address") or {}
            if isinstance(addr, dict):
                cand = (addr.get("addressLocality") or "").strip()
                if cand and cand.lower() not in states:
                    loc = cand
        jobs.append({"title": title, "location": loc, "url": url,
                     "description": html_to_text(it.get("content_html") or "")[:20000],
                     "postedDate": str(it.get("date_published") or "")[:10]})
    return jobs

def extract_jsonld(raw):
    # The schema.org JobPosting block a page embeds (PepsiCo's iCIMS
    # job pages carry one, with the address country) — the ad's own
    # structured record: title, location, full description, date.
    for m in re.finditer(r'<script[^>]*type="application/ld\\+json"[^>]*>(.*?)</script>', raw, re.S | re.I):
        try:
            data = json.loads(m.group(1))
        except Exception:
            continue
        queue = data if isinstance(data, list) else [data]
        while queue:
            it = queue.pop(0)
            if not isinstance(it, dict):
                continue
            if isinstance(it.get("@graph"), list):
                queue.extend(it["@graph"])
            if str(it.get("@type") or "").lower() != "jobposting":
                continue
            loc = it.get("jobLocation") or {}
            if isinstance(loc, list):
                loc = loc[0] if loc else {}
            addr = loc.get("address") if isinstance(loc, dict) else None
            parts = []
            country = ""
            if isinstance(addr, dict):
                parts = [addr.get("addressLocality"), addr.get("addressRegion")]
                country = str(addr.get("addressCountry") or "")
            elif isinstance(addr, str):
                parts = [addr]
            return {"title": str(it.get("title") or ""),
                    "location": ", ".join([str(x) for x in parts if x]),
                    "description": html_to_text(str(it.get("description") or "")),
                    "datePosted": str(it.get("datePosted") or ""), "country": country}
    return None

def pepsico(src):
    # PepsiCo's iCIMS portal publishes a sitemap index whose child
    # sitemap lists every open job page newest-first by lastmod
    # (2,751 global URLs when probed 8 Dec 2026). The listing pages
    # are JS shells, but each job page redirects to /main/jobs/<id>
    # and embeds a JobPosting JSON-LD block with the address country
    # — so scanning the newest pages and keeping the Australian ones
    # is a real, if low-yield, feed. The scan is capped: PepsiCo ANZ
    # posts rarely, and every AU role found is reported, never padded.
    index = get_text(src["feedUrl"])
    children = re.findall(r"<loc>([^<]+)</loc>", index)
    if not children:
        return []
    body = get_text(children[0])
    entries = re.findall(r"<loc>([^<]+)</loc>\\s*<priority>[^<]*</priority>\\s*<lastmod>([^<]+)</lastmod>", body)
    if not entries:
        entries = [(u, "") for u in re.findall(r"<loc>([^<]+)</loc>", body)]
    seen_ids = set()
    urls = []
    for u, _lm in entries:
        m = re.search(r"/jobs/(\\d+)", u)
        if not m or m.group(1) in seen_ids:
            continue
        if "lang=" in u and "lang=en-us" not in u:
            continue
        seen_ids.add(m.group(1))
        urls.append(u)
        if len(urls) >= 30:
            break
    def check(u):
        try:
            # The JobPosting JSON-LD sits in the page head (~8 KB in);
            # reading the first slice keeps a 30-page scan of these
            # ~1 MB pages inside a few seconds instead of ~25s.
            raw = get_text(u, limit=200000)
        except Exception:
            return None
        st = extract_jsonld(raw)
        if not st or st["country"] not in ("AU", "Australia"):
            return None
        return {"title": st["title"], "location": st["location"], "url": u,
                "description": st["description"][:20000], "postedDate": st["datePosted"][:10]}
    jobs = []
    if urls:
        with ThreadPoolExecutor(max_workers=6) as ex:
            for r in ex.map(check, urls):
                if r:
                    jobs.append(r)
    return jobs

def parse_fonterra_rows(raw):
    rows = []
    seen = set()
    for m in re.finditer(r'href="(/careers/JobDetail/[^"]+)"[^>]*>(.*?)</a>', raw, re.S):
        path = m.group(1)
        if path in seen:
            continue
        title = html_to_text(m.group(2)).strip()
        if len(title) < 4:
            continue
        window = raw[m.start():m.start() + 2600]
        locm = re.search(r'list-item-location">(.*?)</span>', window, re.S)
        loc = html_to_text(locm.group(1)).replace("location:", "").strip() if locm else ""
        pm = re.search(r"Posted\\s+(\\d{1,2}-[A-Za-z]{3}-\\d{4})", window)
        posted = ""
        if pm:
            try:
                from datetime import datetime
                posted = datetime.strptime(pm.group(1), "%d-%b-%Y").date().isoformat()
            except Exception:
                posted = ""
        seen.add(path)
        rows.append({"title": title, "location": loc, "path": path, "posted": posted})
    return rows

def fonterra(src):
    # Fonterra's Avature portal: the SearchJobs list IS server-rendered
    # (title, location and a real "Posted DD-Mon-YYYY" date per row) —
    # the old pass read the portal ROOT, a landing page with no jobs,
    # which is why it found nothing. The list is global (32 jobs when
    # probed 8 Dec 2026, none of them Australian that day), 6 rows per
    # page paged by jobOffset: page through it, keep the Australian
    # rows, and read those job pages for the full ad.
    base = src["feedUrl"].rstrip("/") + "/"
    rows = []
    started = time.time()
    for offset in (0, 6, 12, 18, 24, 30, 36, 42):
        if time.time() - started > 20:
            break
        try:
            raw = get_text(base + "?jobRecordsPerPage=20&jobOffset=" + str(offset))
        except Exception:
            if offset == 0:
                raise
            break
        found = parse_fonterra_rows(raw)
        if not found:
            break
        rows.extend(found)
        if len(found) < 6:
            break
        time.sleep(0.4)
    au = [r for r in rows if AU_LOC.search(r["location"]) or AU_LOC.search(r["path"])]
    def detail(r):
        try:
            r["description"] = html_to_text(get_text("https://careers.fonterra.com" + r["path"]))[:20000]
        except Exception:
            r["description"] = ""
        return r
    if au:
        with ThreadPoolExecutor(max_workers=4) as ex:
            au = list(ex.map(detail, au[:10]))
    return [{"title": r["title"], "location": r["location"],
             "url": "https://careers.fonterra.com" + r["path"],
             "description": r.get("description") or "", "postedDate": r["posted"]} for r in au]

def run(src):
    try:
        kind = src["kind"]
        if kind == "workday":
            jobs = workday(src)
        elif kind == "employmenthero":
            jobs = employmenthero(src)
        elif kind == "pageuprss":
            jobs = pageuprss(src)
        elif kind == "teamtailor":
            jobs = teamtailor(src)
        elif kind == "pepsico":
            jobs = pepsico(src)
        elif kind == "fonterra":
            jobs = fonterra(src)
        else:
            jobs = smartrecruiters(src)
        return {"key": src["key"], "jobs": jobs, "error": ""}
    except urllib.error.HTTPError as e:
        return {"key": src["key"], "jobs": [], "error": "HTTP " + str(e.code)}
    except Exception as exc:
        return {"key": src["key"], "jobs": [], "error": (type(exc).__name__ + ": " + str(exc))[:200]}

def main():
    payload = json.loads(sys.argv[1])
    with ThreadPoolExecutor(max_workers=3) as ex:
        results = list(ex.map(run, payload["sources"]))
    print(json.dumps({"results": results}))

main()
`;

// Batch Firecrawl driver for the JS-heavy career pages: runs the connected
// Firecrawl account's scrape helper once per URL and returns each page's
// markdown (or the helper's error) keyed by company. Requests run
// SEQUENTIALLY with a pause between them (7 Dec 2026 fix): the free
// Firecrawl plan allows ~10 scrapes/minute and 2 concurrent, and the old
// 3-parallel burst is what earned the weekly pass its 429s (weekly chunk 2
// was 429-blocked on 4 Dec). A 429 — rate-limit or concurrency — retries
// with backoff honouring any Retry-After value the error carries, but
// every wait is capped at 6s and the caller batches only a couple of
// pages per call: the daemon caps each privileged call at a 30-second
// wall-clock budget, so long waits would kill the call and lose every
// page in it. Other 4xx are never retried. Each page reports how many
// retries it needed.
const COMPANY_FIRECRAWL_SCRIPT = `
import json, random, re, subprocess, sys, time

HELPER = "/home/hatch/workspace/custom-connectors/custom.firecrawl/bin/scrape.py"

def retryable(err):
    s = err.lower()
    return ("429" in s or "rate limit" in s or "concurrency" in s
            or "too many requests" in s or " 500" in s or " 502" in s
            or " 503" in s or " 504" in s or "timed out" in s or "timeout" in s)

def retry_after_of(err):
    m = re.search(r"retry[- ]after[^0-9]{0,12}([0-9]+(?:\\.[0-9]+)?)", err, re.I)
    if m:
        try:
            return float(m.group(1))
        except ValueError:
            return None
    return None

def fetch(page):
    retries = 0
    err = ""
    for attempt in range(3):
        try:
            r = subprocess.run(["python3", HELPER, page["url"]],
                               capture_output=True, text=True, timeout=25)
            md = (r.stdout or "").strip()
            if r.returncode == 0 and len(md) >= 200:
                return {"key": page["key"], "ok": True, "markdown": md[:60000],
                        "error": "", "retries": retries}
            err = (r.stderr or "").strip()[:300] or "page came back almost empty"
        except Exception as exc:
            err = str(exc)[:300]
        if attempt < 2 and retryable(err):
            retries += 1
            wait = retry_after_of(err)
            # Retry-After honoured up to 6s only, backoff capped at
            # 6s: the daemon caps each privileged call at a 30-second
            # wall-clock budget and the caller batches only a couple
            # of pages per call, so a page that still fails is left
            # for the next weekly pass rather than killing this call.
            time.sleep(min(max(wait, 1.0), 6.0) if wait else min(2 ** (attempt + 1), 6) + random.uniform(0, 1))
            continue
        break
    return {"key": page["key"], "ok": False, "markdown": "", "error": err, "retries": retries}

def main():
    payload = json.loads(sys.argv[1])
    pages = []
    for i, page in enumerate(payload["pages"]):
        if i > 0:
            # Proactive throttle: stay well under the free plan's
            # ~10 scrapes/minute instead of bursting the queue.
            time.sleep(1)
        pages.append(fetch(page))
    print(json.dumps({"pages": pages}))

main()
`;

async function runPythonScript(
  python: string,
  script: string,
  payload: unknown,
  failureLabel: string,
): Promise<Record<string, unknown>> {
  const scriptPath = `/tmp/jobapps_${crypto.randomUUID()}.py`;
  await Bun.write(scriptPath, script);
  const proc = Bun.spawn([python, scriptPath, JSON.stringify(payload)], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, err] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);
  const code = await proc.exited;
  if (code !== 0) {
    throw new Error(
      `${failureLabel} failed (exit ${code}): ${err.trim().slice(0, 300) || "no details"}`,
    );
  }
  try {
    // Scrapers can print stray lines; the payload is the last line.
    const lines = out.trim().split("\n").filter(Boolean);
    return JSON.parse(lines[lines.length - 1] ?? "{}") as Record<string, unknown>;
  } catch {
    throw new Error(`${failureLabel} returned unreadable output.`);
  }
}

function stringField(o: Record<string, unknown>, k: string): string {
  return typeof o[k] === "string" ? (o[k] as string) : "";
}

function mapJobRows(raw: unknown): {
  site: string; title: string; company: string; location: string;
  jobUrl: string; datePosted: string; description: string; salaryText: string;
}[] {
  const jobs = Array.isArray(raw) ? raw : [];
  return jobs.map((j) => {
    const o = (j ?? {}) as Record<string, unknown>;
    return {
      site: stringField(o, "site"), title: stringField(o, "title"),
      company: stringField(o, "company"), location: stringField(o, "location"),
      jobUrl: stringField(o, "jobUrl"), datePosted: stringField(o, "datePosted"),
      description: stringField(o, "description"), salaryText: stringField(o, "salaryText"),
    };
  }).filter((j) => j.jobUrl && j.title);
}

function stringList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((e) => String(e)) : [];
}

export const handlers = definePrivilegedHandlers(Privileged, {
  scrapeJobPage: async ({ url }) => {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error("That job does not have a valid listing link to read.");
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("Only web listing links can be read.");
    }
    // Firecrawl rate limits (HTTP 429 — "Rate limit exceeded" and
    // "Concurrency limit reached") are retryable: up to 3 attempts with
    // backoff honouring a Retry-After value when the error carries
    // one, but every wait is capped at 6s — the daemon caps each
    // privileged call at a 30-second wall-clock budget, so a long
    // wait would kill the call instead of buying a retry. Other
    // failures are not retried. The retry count rides back in the
    // response so the run receipt can show the board was throttled,
    // not silent.
    let retries = 0;
    let lastErrText = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      const proc = Bun.spawn(["python3", SCRAPE_HELPER, parsed.toString()], {
        stdout: "pipe",
        stderr: "pipe",
      });
      const [out, err] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
      ]);
      const code = await proc.exited;
      if (code === 0) {
        const markdown = out.trim();
        if (markdown.length < 200) {
          throw new Error("That listing page came back almost empty — it may need a login or have expired.");
        }
        return { markdown, retries };
      }
      lastErrText = err.trim();
      const retryable = /429|rate limit|concurrency|too many requests/i.test(lastErrText);
      if (!retryable || attempt === 2) break;
      retries++;
      const ra = /retry[- ]after[^0-9]{0,12}([0-9]+(?:\.[0-9]+)?)/i.exec(lastErrText);
      const raSecs = ra?.[1] ? Number.parseFloat(ra[1]) : NaN;
      const waitMs = Number.isFinite(raSecs)
        ? Math.min(Math.max(raSecs, 1), 6) * 1000
        : Math.min(2 ** (attempt + 1), 6) * 1000 + Math.random() * 1000;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    throw new Error(
      `Could not read that listing page${retries > 0 ? ` (Firecrawl rate-limited the read; retried ${retries} time${retries === 1 ? "" : "s"} with backoff)` : ""}: ${lastErrText.slice(0, 300) || "no details"}`,
    );
  },

  scrapeJobsBatch: async ({ queries, resultsWanted, hoursOld }) => {
    const parsed = await runPythonScript(
      JOBSPY_PYTHON, JOBSPY_SCRIPT, { queries, resultsWanted, hoursOld }, "JobSpy scrape",
    );
    const boardStatus = Array.isArray(parsed.boardStatus) ? parsed.boardStatus : [];
    return {
      jobs: mapJobRows(parsed.jobs),
      errors: stringList(parsed.errors),
      boardStatus: boardStatus.map((b) => {
        const o = (b ?? {}) as Record<string, unknown>;
        return {
          board: stringField(o, "board"),
          rows: typeof o.rows === "number" ? o.rows : 0,
          error: stringField(o, "error"),
          retries: typeof o.retries === "number" ? o.retries : 0,
        };
      }),
      retries: typeof parsed.retries === "number" ? parsed.retries : 0,
    };
  },

  fetchSeekDetails: async ({ items }) => {
    const parsed = await runPythonScript("python3", SEEK_SCRIPT, { items }, "SEEK detail fetch");
    const details = Array.isArray(parsed.details) ? parsed.details : [];
    return {
      details: details.map((d) => {
        const o = (d ?? {}) as Record<string, unknown>;
        return {
          key: stringField(o, "key"),
          found: o.found === true,
          title: stringField(o, "title"),
          company: stringField(o, "company"),
          location: stringField(o, "location"),
          salary: stringField(o, "salary"),
          description: stringField(o, "description"),
          isExpired: o.isExpired === true,
          datePosted: stringField(o, "datePosted"),
        };
      }),
      errors: stringList(parsed.errors),
      retries: typeof parsed.retries === "number" ? parsed.retries : 0,
    };
  },

  fetchLinkedInGuest: async ({ queries, proxyUrl }) => {
    const parsed = await runPythonScript(
      JOBSPY_PYTHON, LINKEDIN_GUEST_SCRIPT, { queries, proxyUrl: proxyUrl ?? "" }, "LinkedIn guest search",
    );
    const jobs = Array.isArray(parsed.jobs) ? parsed.jobs : [];
    return {
      jobs: jobs.map((j) => {
        const o = (j ?? {}) as Record<string, unknown>;
        return {
          title: stringField(o, "title"), company: stringField(o, "company"),
          location: stringField(o, "location"), jobUrl: stringField(o, "jobUrl"),
          datePosted: stringField(o, "datePosted"),
        };
      }).filter((j) => j.jobUrl && j.title),
      errors: stringList(parsed.errors),
      rateLimited: parsed.rateLimited === true,
      retries: typeof parsed.retries === "number" ? parsed.retries : 0,
      rateLimitHits: typeof parsed.rateLimitHits === "number" ? parsed.rateLimitHits : 0,
      pages: typeof parsed.pages === "number" ? parsed.pages : 0,
      viaProxy: parsed.viaProxy === true,
      proxyError: stringField(parsed as Record<string, unknown>, "proxyError"),
      proxyRateLimitHits: typeof parsed.proxyRateLimitHits === "number" ? parsed.proxyRateLimitHits : 0,
      proxyFreshRetries: typeof parsed.proxyFreshRetries === "number" ? parsed.proxyFreshRetries : 0,
    };
  },

  fetchLinkedInDetail: async ({ url, proxyUrl }) => {
    const parsed = await runPythonScript(
      JOBSPY_PYTHON, LINKEDIN_DETAIL_SCRIPT, { url, proxyUrl: proxyUrl ?? "" }, "LinkedIn job page read",
    );
    return {
      found: parsed.found === true,
      title: stringField(parsed as Record<string, unknown>, "title"),
      company: stringField(parsed as Record<string, unknown>, "company"),
      description: stringField(parsed as Record<string, unknown>, "description"),
      retries: typeof parsed.retries === "number" ? parsed.retries : 0,
      viaProxy: parsed.viaProxy === true,
      proxyError: stringField(parsed as Record<string, unknown>, "proxyError"),
      proxyRateLimitHits: typeof parsed.proxyRateLimitHits === "number" ? parsed.proxyRateLimitHits : 0,
      proxyFreshRetries: typeof parsed.proxyFreshRetries === "number" ? parsed.proxyFreshRetries : 0,
    };
  },

  testLinkedInProxy: async ({ proxyUrl }) => {
    const parsed = await runPythonScript(
      JOBSPY_PYTHON, TEST_PROXY_SCRIPT, { proxyUrl }, "LinkedIn proxy test",
    );
    return {
      exitIp: stringField(parsed as Record<string, unknown>, "exitIp"),
      country: stringField(parsed as Record<string, unknown>, "country"),
      org: stringField(parsed as Record<string, unknown>, "org"),
      linkedinStatus: typeof parsed.linkedinStatus === "number" ? parsed.linkedinStatus : 0,
      cardsFound: typeof parsed.cardsFound === "number" ? parsed.cardsFound : 0,
      exitsTried: typeof parsed.exitsTried === "number" ? parsed.exitsTried : 0,
      proxyRateLimitHits: typeof parsed.proxyRateLimitHits === "number" ? parsed.proxyRateLimitHits : 0,
      error: stringField(parsed as Record<string, unknown>, "error"),
    };
  },

  scrapeLinkedInFallback: async ({ queries, resultsWanted }) => {
    const parsed = await runPythonScript(
      JOBSPY_PYTHON, LINKEDIN_FALLBACK_SCRIPT, { queries, resultsWanted },
      "JobSpy LinkedIn scrape",
    );
    return {
      jobs: mapJobRows(parsed.jobs),
      errors: stringList(parsed.errors),
      retries: typeof parsed.retries === "number" ? parsed.retries : 0,
    };
  },

  fetchCompanyPagesDirect: async ({ pages }) => {
    const parsed = await runPythonScript(
      "python3", COMPANY_DIRECT_SCRIPT, { pages }, "Company career page fetch",
    );
    const list = Array.isArray(parsed.pages) ? parsed.pages : [];
    return {
      pages: list.map((p) => {
        const o = (p ?? {}) as Record<string, unknown>;
        const links = Array.isArray(o.links) ? o.links : [];
        const urls = Array.isArray(o.urls) ? o.urls : [];
        const st = (o.structured ?? {}) as Record<string, unknown>;
        return {
          key: stringField(o, "key"),
          ok: o.ok === true,
          status: typeof o.status === "number" ? o.status : 0,
          text: stringField(o, "text"),
          links: links.map((l) => {
            const lo = (l ?? {}) as Record<string, unknown>;
            return { href: stringField(lo, "href"), text: stringField(lo, "text") };
          }).filter((l) => l.href),
          urls: urls.map((u) => String(u)).filter((u) => u.startsWith("http")),
          structured: {
            title: stringField(st, "title"),
            location: stringField(st, "location"),
            description: stringField(st, "description"),
            datePosted: stringField(st, "datePosted"),
          },
        };
      }),
    };
  },

  fetchAtsJobsBatch: async ({ sources }) => {
    const parsed = await runPythonScript(
      "python3", ATS_SCRIPT, { sources }, "ATS jobs fetch",
    );
    const list = Array.isArray(parsed.results) ? parsed.results : [];
    return {
      results: list.map((r) => {
        const o = (r ?? {}) as Record<string, unknown>;
        const jobs = Array.isArray(o.jobs) ? o.jobs : [];
        return {
          key: stringField(o, "key"),
          error: stringField(o, "error"),
          jobs: jobs.map((j) => {
            const jo = (j ?? {}) as Record<string, unknown>;
            return {
              title: stringField(jo, "title"),
              location: stringField(jo, "location"),
              url: stringField(jo, "url"),
              description: stringField(jo, "description"),
              postedDate: stringField(jo, "postedDate"),
            };
          }).filter((j) => j.url && j.title),
        };
      }),
    };
  },

  scrapeCompanyPages: async ({ pages }) => {
    const parsed = await runPythonScript(
      "python3", COMPANY_FIRECRAWL_SCRIPT, { pages }, "Company page Firecrawl batch",
    );
    const list = Array.isArray(parsed.pages) ? parsed.pages : [];
    return {
      pages: list.map((p) => {
        const o = (p ?? {}) as Record<string, unknown>;
        return {
          key: stringField(o, "key"),
          ok: o.ok === true,
          markdown: stringField(o, "markdown"),
          error: stringField(o, "error"),
          retries: typeof o.retries === "number" ? o.retries : 0,
        };
      }),
    };
  },

  fetchAdzunaJobs: async ({ appId, appKey, queries, maxDaysOld }) => {
    const parsed = await runPythonScript(
      "python3", ADZUNA_SCRIPT, { appId, appKey, queries, maxDaysOld }, "Adzuna search",
    );
    const jobs = Array.isArray(parsed.jobs) ? parsed.jobs : [];
    return {
      jobs: jobs.map((j) => {
        const o = (j ?? {}) as Record<string, unknown>;
        return {
          adzunaId: stringField(o, "adzunaId"), title: stringField(o, "title"),
          company: stringField(o, "company"), location: stringField(o, "location"),
          jobUrl: stringField(o, "jobUrl"), datePosted: stringField(o, "datePosted"),
          description: stringField(o, "description"), salaryText: stringField(o, "salaryText"),
        };
      }).filter((j) => j.jobUrl && j.title),
      errors: stringList(parsed.errors),
      retries: typeof parsed.retries === "number" ? parsed.retries : 0,
    };
  },

  testApifyLinkedIn: async ({ token, mode, runId }) => {
    const parsed = await runPythonScript(
      "python3", APIFY_TEST_SCRIPT, { token, mode, runId }, "Apify LinkedIn test",
    );
    const jobs = Array.isArray(parsed.jobs) ? parsed.jobs : [];
    const rawStatus = stringField(parsed as Record<string, unknown>, "status");
    const status: "running" | "succeeded" | "failed" =
      rawStatus === "running" ? "running" : rawStatus === "succeeded" ? "succeeded" : "failed";
    return {
      status,
      runId: stringField(parsed as Record<string, unknown>, "runId"),
      jobs: jobs.map((j) => {
        const o = (j ?? {}) as Record<string, unknown>;
        return { title: stringField(o, "title"), company: stringField(o, "company") };
      }).filter((j) => j.title),
      costUsd: typeof parsed.costUsd === "number" ? parsed.costUsd : 0,
      error: stringField(parsed as Record<string, unknown>, "error"),
    };
  },

  apifyFetchLinkedIn: async ({ token, mode, phrases, runIds, maxItems, maxChargeUsd }) => {
    const parsed = await runPythonScript(
      "python3", APIFY_FETCH_SCRIPT, { token, mode, phrases, runIds, maxItems, maxChargeUsd }, "Apify LinkedIn fetch",
    );
    const started = Array.isArray(parsed.started) ? parsed.started : [];
    const collected = Array.isArray(parsed.collected) ? parsed.collected : [];
    return {
      started: started.map((s) => {
        const o = (s ?? {}) as Record<string, unknown>;
        return {
          phrase: stringField(o, "phrase"),
          runId: stringField(o, "runId"),
          error: stringField(o, "error"),
        };
      }),
      collected: collected.map((c) => {
        const o = (c ?? {}) as Record<string, unknown>;
        const rawStatus = stringField(o, "status");
        const status: "running" | "succeeded" | "failed" =
          rawStatus === "running" ? "running" : rawStatus === "succeeded" ? "succeeded" : "failed";
        const jobs = Array.isArray(o.jobs) ? o.jobs : [];
        return {
          runId: stringField(o, "runId"),
          status,
          jobs: jobs.map((j) => {
            const jo = (j ?? {}) as Record<string, unknown>;
            return {
              linkedinId: stringField(jo, "linkedinId"),
              title: stringField(jo, "title"),
              company: stringField(jo, "company"),
              location: stringField(jo, "location"),
              url: stringField(jo, "url"),
              description: stringField(jo, "description"),
              salary: stringField(jo, "salary"),
              postedAt: stringField(jo, "postedAt"),
            };
          }).filter((j) => j.title),
          costUsd: typeof o.costUsd === "number" ? o.costUsd : 0,
          error: stringField(o, "error"),
        };
      }),
    };
  },

  fetchScraplingFeed: async ({ url }) => {
    const parsed = await runPythonScript(
      "python3", SCRAPLING_FEED_SCRIPT, { url }, "Scrapling feed read",
    );
    const jobs = Array.isArray(parsed.jobs) ? parsed.jobs : [];
    return {
      fetchedAt: stringField(parsed as Record<string, unknown>, "fetchedAt"),
      jobs: jobs.map((j) => {
        const o = (j ?? {}) as Record<string, unknown>;
        return {
          title: stringField(o, "title"),
          company: stringField(o, "company"),
          location: stringField(o, "location"),
          url: stringField(o, "url"),
          postedDate: stringField(o, "postedDate"),
          snippet: stringField(o, "snippet"),
          source: stringField(o, "source"),
        };
      }),
      error: stringField(parsed as Record<string, unknown>, "error"),
    };
  },

  testApolloKey: async ({ apiKey }) => {
    const parsed = await runPythonScript(
      "python3", APOLLO_TEST_SCRIPT, { apiKey }, "Apollo key test",
    );
    return {
      ok: parsed.ok === true,
      error: stringField(parsed as Record<string, unknown>, "error"),
    };
  },

  searchApolloPeople: async ({ apiKey, company, titles, perPage }) => {
    const parsed = await runPythonScript(
      "python3", APOLLO_SEARCH_SCRIPT, { apiKey, company, titles, perPage }, "Apollo people search",
    );
    const people = Array.isArray(parsed.people) ? parsed.people : [];
    return {
      people: people.map((p) => {
        const o = (p ?? {}) as Record<string, unknown>;
        return {
          apolloId: stringField(o, "apolloId"),
          name: stringField(o, "name"),
          title: stringField(o, "title"),
          location: stringField(o, "location"),
          linkedinUrl: stringField(o, "linkedinUrl"),
        };
      }).filter((p) => p.name),
      total: typeof parsed.total === "number" ? parsed.total : 0,
      error: stringField(parsed as Record<string, unknown>, "error"),
    };
  },

  revealApolloEmail: async ({ apiKey, apolloId, firstName, lastName, name, company }) => {
    const parsed = await runPythonScript(
      "python3", APOLLO_REVEAL_SCRIPT, { apiKey, apolloId, firstName, lastName, name, company }, "Apollo email reveal",
    );
    return {
      found: parsed.found === true,
      email: stringField(parsed as Record<string, unknown>, "email"),
      name: stringField(parsed as Record<string, unknown>, "name"),
      title: stringField(parsed as Record<string, unknown>, "title"),
      location: stringField(parsed as Record<string, unknown>, "location"),
      linkedinUrl: stringField(parsed as Record<string, unknown>, "linkedinUrl"),
      error: stringField(parsed as Record<string, unknown>, "error"),
    };
  },
});
