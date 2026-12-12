import { useEffect, useMemo, useState } from "react";
import { Bookmark, BookmarkCheck, Briefcase, Building2, ExternalLink, Leaf, MapPin, Plus, Search, Send, Users } from "lucide-react";
import companiesData from "./companies.json";
import { PersonPicker, loadJson, saveJson, type PersonId } from "./hubShared";
import { cachedSheet, enqueueSync, fetchSheet, loadSyncConfig, type SheetJob } from "./hubSync";
import { SyncSettings } from "./SyncSettings";

const FEED_URL = "https://raw.githubusercontent.com/MrAnkit007/scrapling-job-feed/main/latest.json";

// Source priority: the shared sheet list (fetched-jobs database, already
// relevance-gated, veg + non-veg stored) when sync is set up and it has
// jobs; otherwise the live feed, food-filtered; otherwise an honest
// empty state. The vegetarian toggle is a view filter in both modes.
type FeedJob = { title: string; company: string; location: string; url: string; posted_date: string; snippet: string; source: string; fetched_at: string };
type DisplayJob = {
  title: string; company: string; location: string; link: string;
  board: string; postedDate: string; salary: string; vegLabel: string;
  vetassessTier: string; entryLevel: string | boolean; agency: string | boolean;
  notes: string; snippet: string; nonVeg: boolean; fromSheet: boolean;
};
type TrackerState = "interested" | "applied";
type JobsState = { vegOnly: boolean; foodOnly: boolean; tracker: Record<string, TrackerState> };

const keyFor = (person: PersonId) => `hub-jobs-v1-${person}`;
const defaultState = (person: PersonId): JobsState => ({ vegOnly: person === "ankit", foodOnly: true, tracker: {} });

// Food relevance for the feed fallback only (sheet jobs are already
// gated, so no keyword filter is applied to them), two tiers so a food
// company's sales/designer roles do not count as food-science jobs:
//  1. a strong food signal in the title itself, or
//  2. a quality/technical/lab/production role title at a company whose
//     name, snippet or feed source shows a food context.
// Hospitality and sales titles are excluded. Generic "quality assurance"
// rows with no food signal stay hidden until the toggle is turned off.
const FOOD_TITLE_RE = /\b(food|beverage|beverages|bakery|dairy|brewery|brewing|confectionery|chocolate|haccp|fsanz|fmcg|nutrition|juice|snacks?)\b/i;
const ROLE_TITLE_RE = /\b(quality|technologist|technical|laboratory|lab|qa|qc|npd|microbiolog\w*|chemist|scientist|manufacturing|production|safety)\b|product develop/i;
const FOOD_CONTEXT_RE = /\b(food|beverage|bakery|dairy|brewery|confectionery|chocolate|haccp|fsanz|fmcg|grocery|groceries|supermarket|nutrition|ingredients?|coles|woolworths|metcash|birch|parmalat|nestl\w*|suntory|koko)\b/i;
const EXCLUDE_TITLE_RE = /\b(hospitality|hotel|hotels|hilton|accor|marriott|hyatt|restaurant|chef|kitchen|barista|sales|designer|media|garment|liquor)\b|account manager|brand manager|territory manager|commercial analyst/i;
// Vegetarian heuristic for feed rows: clear meat/fish/poultry signals.
const NON_VEG_RE = /\b(meat|beef|pork|lamb|poultry|chicken|turkey|abattoir|slaughter|butcher|butchery|seafood|fish processing|smallgoods|ham|bacon|sausages?|salami|prosciutto)\b/i;
// Sheet veg labels: only a clear non-veg label is hidden by the toggle;
// Mixed / Unknown rows stay visible, labelled as such.
const NON_VEG_LABEL_RE = /non[-\s]?veg|meat|poultry|seafood|abattoir/i;

function isFoodRelevant(j: FeedJob): boolean {
  if (EXCLUDE_TITLE_RE.test(`${j.title} ${j.company}`)) return false;
  if (FOOD_TITLE_RE.test(j.title)) return true;
  return ROLE_TITLE_RE.test(j.title) && FOOD_CONTEXT_RE.test(`${j.company} ${j.snippet} ${j.source}`);
}
function looksNonVeg(j: FeedJob): boolean {
  return NON_VEG_RE.test(`${j.title} ${j.company} ${j.snippet}`);
}
function isNonVegLabel(label: string): boolean {
  return NON_VEG_LABEL_RE.test(label);
}

function sheetToDisplay(j: SheetJob): DisplayJob {
  const vegLabel = String(j.vegLabel ?? "").trim();
  return {
    title: j.title, company: j.company, location: j.location, link: j.link,
    board: String(j.board ?? ""), postedDate: String(j.postedDate ?? ""),
    salary: String(j.salary ?? ""), vegLabel,
    vetassessTier: String(j.vetassessTier ?? ""),
    entryLevel: j.entryLevel ?? "", agency: j.agency ?? "",
    notes: String(j.notes ?? ""), snippet: "",
    nonVeg: isNonVegLabel(vegLabel), fromSheet: true,
  };
}
function feedToDisplay(j: FeedJob): DisplayJob {
  const nonVeg = looksNonVeg(j);
  return {
    title: j.title, company: j.company, location: j.location, link: j.url,
    board: j.source, postedDate: j.posted_date, salary: "",
    vegLabel: nonVeg ? "Mentions meat/fish/poultry" : "",
    vetassessTier: "", entryLevel: "", agency: "",
    notes: "", snippet: j.snippet, nonVeg, fromSheet: false,
  };
}

/** Chip text for a yes/no-ish sheet field, or "" when it does not apply. */
function flagChip(value: string | boolean, label: string): string {
  if (value === true) return label;
  const v = String(value ?? "").trim();
  const low = v.toLowerCase();
  if (!v || ["no", "false", "n", "0", "direct", "-", "unknown"].includes(low)) return "";
  if (["yes", "true", "y", "1", label.toLowerCase()].includes(low)) return label;
  return label === "Agency" ? `Agency: ${v}` : v;
}

const SEARCH_PHRASES = [
  "food technologist",
  "quality assurance officer food",
  "quality control analyst food",
  "food safety officer",
  "NPD technologist",
  "product development technologist food",
  "food science graduate",
  "HACCP coordinator",
];

type Company = { name?: string; company?: string; vegLabel?: string; veg?: string | boolean; website?: string; url?: string; location?: string; products?: string };
const COMPANIES = (companiesData as Company[]).filter(c => c && (c.name || c.company));

function fmtDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

function Toggle({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left">
      <span className="min-w-0">
        <span className="block text-sm font-bold">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-relaxed text-[var(--dim)]">{hint}</span>}
      </span>
      <span aria-hidden="true" className="relative h-7 w-12 shrink-0 rounded-full" style={{ background: on ? "var(--accent)" : "var(--surface2)" }}>
        <span className="absolute top-0.5 h-6 w-6 rounded-full bg-white shadow" style={{ left: on ? "22px" : "2px", transition: "left 150ms ease" }} />
      </span>
    </button>
  );
}

function Chip({ text, color }: { text: string; color: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 break-words rounded-full border px-2.5 py-1 text-xs font-extrabold leading-tight"
      style={{ color, borderColor: color, background: "var(--surface2)" }}>
      {text}
    </span>
  );
}

function JobCard({ job, tracked, onTrack }: {
  job: DisplayJob; tracked?: TrackerState; onTrack: (job: DisplayJob, value: TrackerState) => void;
}) {
  const entryChip = flagChip(job.entryLevel, "Entry-level");
  const agencyChip = flagChip(job.agency, "Agency");
  const vegChip = job.fromSheet ? (job.vegLabel || "Veg label unknown") : job.vegLabel;
  const vegColor = job.nonVeg ? "var(--red)"
    : /mixed|unknown/i.test(vegChip) ? "var(--yellow-dark)" : "var(--accent)";
  const meta = [job.board, job.postedDate ? `Posted ${fmtDate(job.postedDate)}` : ""].filter(Boolean).join(" · ");
  return (
    <article aria-label={`Job: ${job.title}`} className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h2 className="font-display break-words text-base font-bold leading-snug">{job.title}</h2>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--dim)]">
        {job.company && <span className="flex items-center gap-1"><Building2 size={14} /> {job.company}</span>}
        {job.location && <span className="flex items-center gap-1"><MapPin size={14} /> {job.location}</span>}
      </p>
      {(vegChip || job.vetassessTier || entryChip || agencyChip) && (
        <p className="mt-2.5 flex flex-wrap gap-1.5">
          {vegChip && <Chip text={vegChip} color={vegColor} />}
          {job.vetassessTier && <Chip text={job.vetassessTier} color="var(--purple)" />}
          {entryChip && <Chip text={entryChip} color="var(--blue)" />}
          {agencyChip && <Chip text={agencyChip} color="var(--dim)" />}
        </p>
      )}
      {job.salary && <p className="mt-2 break-words text-sm font-extrabold" style={{ color: "var(--accent)" }}>{job.salary}</p>}
      {job.snippet && <p className="mt-2 break-words text-sm leading-relaxed text-[var(--dim)]">{job.snippet}</p>}
      {job.notes && <p className="mt-2 break-words text-sm leading-relaxed text-[var(--dim)]">{job.notes}</p>}
      {meta && <p className="mt-2 text-xs font-semibold text-[var(--dim)]">{meta}</p>}
      <a href={job.link} target="_blank" rel="noopener noreferrer" aria-label={`View listing: ${job.title}`} className="btn-secondary mt-3 w-full">
        <ExternalLink size={16} /> View listing
      </a>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" aria-label={`Mark interested: ${job.title}`} aria-pressed={tracked === "interested"}
          onClick={() => onTrack(job, "interested")} className={tracked === "interested" ? "btn-primary" : "btn-secondary"}>
          {tracked === "interested" ? <BookmarkCheck size={16} /> : <Bookmark size={16} />} Interested
        </button>
        <button type="button" aria-label={`Mark applied: ${job.title}`} aria-pressed={tracked === "applied"}
          onClick={() => onTrack(job, "applied")} className={tracked === "applied" ? "btn-primary" : "btn-secondary"}>
          <Send size={16} /> Applied
        </button>
      </div>
    </article>
  );
}

export function JobsTab({ person, onPersonChange }: { person: PersonId; onPersonChange: (p: PersonId) => void }) {
  const [states, setStates] = useState<Record<PersonId, JobsState>>(() => ({
    ankit: loadJson(keyFor("ankit"), defaultState("ankit")),
    priya: loadJson(keyFor("priya"), defaultState("priya")),
  }));
  const state = states[person];
  const update = (next: JobsState) => {
    saveJson(keyFor(person), next);
    setStates(prev => ({ ...prev, [person]: next }));
  };

  const sheetSetUp = Boolean(loadSyncConfig().url);
  const cachedJobs = sheetSetUp ? (cachedSheet()?.jobs ?? []) : [];
  const [feedJobs, setFeedJobs] = useState<FeedJob[] | null>(null);
  const [fetchedAt, setFetchedAt] = useState("");
  const [feedError, setFeedError] = useState("");
  const [search, setSearch] = useState("");
  const [companySearch, setCompanySearch] = useState("");
  const [shown, setShown] = useState(50);
  const [sheetJobs, setSheetJobs] = useState<SheetJob[]>(cachedJobs);
  // Sheet mode = the shared list is the primary source. Jobs added by
  // hand while in feed mode stay in the shared-saved section below and
  // do not switch the primary source on their own.
  const [sheetMode, setSheetMode] = useState(cachedJobs.length > 0);
  const [sheetPending, setSheetPending] = useState(sheetSetUp && cachedJobs.length === 0);
  const [sheetFallback, setSheetFallback] = useState(false);
  const [sheetCompanies, setSheetCompanies] = useState<typeof COMPANIES | null>(null);
  const [newJob, setNewJob] = useState({ title: "", company: "", location: "", link: "" });
  const [addNote, setAddNote] = useState("");

  const applySheet = (data: { jobs: SheetJob[]; companies: unknown[] } | null) => {
    if (!data) return;
    if (data.jobs.length > 0) { setSheetJobs(data.jobs); setSheetMode(true); setSheetFallback(false); }
    const comps = (data.companies as typeof COMPANIES).filter(c => c && (c.name || c.company));
    if (comps.length > 0) setSheetCompanies(comps);
    // Seed tracker from sheet statuses (union; local choices kept).
    if (data.jobs.length > 0) {
      setStates(prev => {
        const next = { ...prev };
        for (const who of ["ankit", "priya"] as PersonId[]) {
          const tracker = { ...prev[who].tracker };
          for (const j of data.jobs) {
            const st = String(who === "ankit" ? j.ankitStatus ?? "" : j.priyaStatus ?? "").toLowerCase();
            if ((st === "interested" || st === "applied") && !tracker[j.link]) tracker[j.link] = st;
          }
          next[who] = { ...prev[who], tracker };
          saveJson(keyFor(who), next[who]);
        }
        return next;
      });
    }
  };
  const refreshSheet = (force = false) => {
    void fetchSheet(force).then(data => {
      applySheet(data);
      setSheetPending(false);
      // Set up but no shared jobs came back: feed is the fallback, and
      // the counts line below says so plainly.
      if (sheetSetUp && !(data && data.jobs.length > 0)) setSheetFallback(true);
    });
  };
  useEffect(() => {
    applySheet(sheetSetUp ? cachedSheet() : null);
    refreshSheet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(FEED_URL);
        if (!res.ok) throw new Error(`feed returned ${res.status}`);
        const data = (await res.json()) as { fetched_at?: string; jobs?: unknown };
        const rows = Array.isArray(data.jobs) ? (data.jobs as Partial<FeedJob>[]) : [];
        const clean: FeedJob[] = rows
          .filter(r => r && r.title && r.url)
          .map(r => ({
            title: String(r.title ?? ""), company: String(r.company ?? ""), location: String(r.location ?? ""),
            url: String(r.url ?? ""), posted_date: String(r.posted_date ?? ""), snippet: String(r.snippet ?? ""),
            source: String(r.source ?? ""), fetched_at: String(r.fetched_at ?? ""),
          }));
        if (!cancelled) { setFeedJobs(clean); setFetchedAt(String(data.fetched_at ?? clean[0]?.fetched_at ?? "")); }
      } catch {
        if (!cancelled) setFeedError("The live job listings could not be loaded right now. Check your connection and reopen this tab — no listings are shown rather than showing old or made-up ones. The search shortcuts below still work.");
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const foodCount = useMemo(() => (feedJobs ?? []).filter(isFoodRelevant).length, [feedJobs]);
  const visible = useMemo((): DisplayJob[] => {
    const q = search.trim().toLowerCase();
    const matches = (j: DisplayJob) =>
      !q || `${j.title} ${j.company} ${j.location} ${j.board} ${j.vegLabel} ${j.vetassessTier}`.toLowerCase().includes(q);
    if (sheetMode) {
      // Already relevance-gated: veg view filter + search only.
      return sheetJobs.map(sheetToDisplay).filter(j => (!state.vegOnly || !j.nonVeg) && matches(j));
    }
    return (feedJobs ?? [])
      .filter(j => (!state.foodOnly || isFoodRelevant(j)) && (!state.vegOnly || !looksNonVeg(j)))
      .map(feedToDisplay)
      .filter(matches);
  }, [sheetMode, sheetJobs, feedJobs, search, state.foodOnly, state.vegOnly]);

  const setTracker = (job: DisplayJob, value: TrackerState) => {
    const tracker = { ...state.tracker };
    if (tracker[job.link] === value) delete tracker[job.link];
    else tracker[job.link] = value;
    update({ ...state, tracker });
    enqueueSync({
      action: "jobStatus", person, link: job.link, status: tracker[job.link] ?? "",
      title: job.title, company: job.company, location: job.location,
      board: job.board, postedDate: job.postedDate, salary: job.salary,
      vegLabel: job.fromSheet ? job.vegLabel : "", vetassessTier: job.vetassessTier,
      entryLevel: String(job.entryLevel ?? ""), agency: String(job.agency ?? ""),
    });
  };

  const allCompanies = sheetCompanies ?? COMPANIES;
  const companiesVisible = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    return allCompanies.filter(c => !q || `${c.name ?? c.company} ${c.location ?? ""} ${c.products ?? ""}`.toLowerCase().includes(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companySearch, sheetCompanies]);

  const listReady = sheetMode || feedJobs !== null;
  const countsLine = sheetMode
    ? `${sheetJobs.length} jobs in the shared list · showing ${visible.length}`
      + `${state.vegOnly ? " after the vegetarian filter" : ""}${search.trim() ? " for this search" : ""}.`
    : `Listings updated ${fetchedAt ? fmtDate(fetchedAt) : "recently"} · ${(feedJobs ?? []).length} jobs found · ${foodCount} look food-relevant · showing ${visible.length}`
      + `${state.vegOnly ? " after the vegetarian filter" : ""}${search.trim() ? " for this search" : ""}.`
      + `${sheetFallback ? " The shared list is empty or could not be loaded, so these live listings are shown instead." : ""}`;

  return (
    <div className="space-y-5">
      <section aria-label="Jobs" className="quest-banner" style={{ background: "var(--blue-bright)", boxShadow: "0 4px 0 var(--blue-dark)" }}>
        <p className="quest-kicker">Jobs · Australia</p>
        <h1 className="mt-1 text-2xl leading-tight">Food science jobs, honestly filtered.</h1>
        <p className="mt-1 text-sm font-bold leading-relaxed" style={{ opacity: .95 }}>
          {sheetMode
            ? "Your shared job list, with each person's own tracker."
            : "Food-relevant jobs first. Generic roles stay hidden unless you ask for them."}
        </p>
      </section>

      {listReady && (
        <div className="stat-tiles" aria-label="Job stats">
          <div className="stat-tile"><p className="stat-value" style={{ color: "var(--blue)" }}>{sheetMode ? sheetJobs.length : foodCount}</p><p className="stat-label">{sheetMode ? "Shared jobs" : "Food jobs"}</p></div>
          <div className="stat-tile"><p className="stat-value" style={{ color: "var(--accent)" }}>{visible.length}</p><p className="stat-label">Showing</p></div>
          <div className="stat-tile"><p className="stat-value" style={{ color: "var(--yellow-dark)" }}>{Object.values(state.tracker).filter(v => v === "interested").length}</p><p className="stat-label">Interested</p></div>
          <div className="stat-tile"><p className="stat-value" style={{ color: "var(--purple)" }}>{Object.values(state.tracker).filter(v => v === "applied").length}</p><p className="stat-label">Applied</p></div>
        </div>
      )}

      <PersonPicker person={person} onChange={onPersonChange} />

      <div className="space-y-2">
        {!sheetMode && (
          <Toggle label="Food-relevant jobs only" on={state.foodOnly}
            hint={state.foodOnly ? "Off-target generic roles are hidden." : "Showing every job found, including off-target generic roles."}
            onChange={v => { update({ ...state, foodOnly: v }); setShown(50); }} />
        )}
        <Toggle label="Vegetarian companies only" on={state.vegOnly}
          hint={sheetMode
            ? "Hides jobs labelled non-vegetarian. Mixed and unknown labels stay visible, marked on the card."
            : "Hides listings that clearly mention meat, fish, poultry or abattoirs. Always check the listing itself."}
          onChange={v => { update({ ...state, vegOnly: v }); setShown(50); }} />
      </div>

      <div>
        <label htmlFor="jobs-search" className="text-sm font-semibold">Search jobs</label>
        <div className="relative mt-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
          <input id="jobs-search" aria-label="Search jobs" value={search} onChange={e => { setSearch(e.target.value); setShown(50); }}
            placeholder="Title, company or place"
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-9 pr-3 text-sm outline-none" />
        </div>
      </div>

      {sheetPending ? (
        <p className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-sm text-[var(--dim)]">Loading your shared job list…</p>
      ) : !sheetMode && feedError ? (
        <p role="alert" className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-sm leading-relaxed text-[var(--dim)]">{feedError}</p>
      ) : !listReady ? (
        <p className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-sm text-[var(--dim)]">Loading the live job listings…</p>
      ) : (
        <>
          <p className="text-xs font-semibold leading-relaxed text-[var(--dim)]">{countsLine}</p>
          {visible.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-sm leading-relaxed text-[var(--dim)]">
              No jobs match right now. Try clearing the search, or turn a filter off above.
            </p>
          ) : (
            <div className="space-y-3">
              {visible.slice(0, shown).map(j => (
                <JobCard key={j.link} job={j} tracked={state.tracker[j.link]} onTrack={setTracker} />
              ))}
              {visible.length > shown && (
                <button type="button" aria-label="Show more jobs" onClick={() => setShown(s => s + 50)} className="btn-secondary w-full">
                  Show more ({visible.length - shown} remaining)
                </button>
              )}
            </div>
          )}
        </>
      )}

      <SyncSettings onRefresh={() => refreshSheet(true)} />

      {!sheetMode && sheetJobs.length > 0 && (
        <section aria-label="Shared saved jobs" className="space-y-3">
          <h2 className="font-display flex items-center gap-1.5 text-base font-bold">
            <Users size={18} style={{ color: "var(--purple)" }} /> Shared saved jobs ({sheetJobs.length})
          </h2>
          {sheetJobs.map(sheetToDisplay).map(j => (
            <JobCard key={j.link} job={j} tracked={state.tracker[j.link]} onTrack={setTracker} />
          ))}
        </section>
      )}

      <section aria-label="Add a job to the shared list" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="font-display flex items-center gap-1.5 text-sm font-bold"><Plus size={16} className="text-[var(--accent)]" /> Add a job you found</h2>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">It goes on the shared list so you both see it.</p>
        <div className="mt-3 space-y-2">
          {([
            { key: "title", label: "Job title", placeholder: "e.g. Quality Assurance Officer" },
            { key: "company", label: "Company", placeholder: "Company name" },
            { key: "location", label: "Location", placeholder: "Suburb, State" },
            { key: "link", label: "Listing link", placeholder: "Paste the listing link" },
          ] as const).map(f => (
            <div key={f.key}>
              <label htmlFor={`add-job-${f.key}`} className="text-sm font-semibold">{f.label}</label>
              <input id={`add-job-${f.key}`} aria-label={f.label} value={newJob[f.key]}
                onChange={e => setNewJob(prev => ({ ...prev, [f.key]: e.target.value }))} placeholder={f.placeholder}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm outline-none" />
            </div>
          ))}
          <button type="button" aria-label="Add job to shared list" className="btn-primary w-full"
            onClick={() => {
              if (!newJob.title.trim() || !newJob.link.trim()) { setAddNote("Add at least a job title and the listing link."); return; }
              const job = { title: newJob.title.trim(), company: newJob.company.trim(), location: newJob.location.trim(), link: newJob.link.trim() };
              setSheetJobs(prev => [job, ...prev.filter(j => j.link !== job.link)]);
              enqueueSync({ action: "addJob", job });
              setNewJob({ title: "", company: "", location: "", link: "" });
              setAddNote("Job added to the shared list.");
            }}>
            <Plus size={16} /> Add job
          </button>
          {addNote && <p role="status" className="text-sm font-semibold text-[var(--accent)]">{addNote}</p>}
        </div>
      </section>

      <section aria-label="Job search shortcuts" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="font-display flex items-center gap-1.5 text-sm font-bold"><Briefcase size={16} className="text-[var(--accent)]" /> Search the job boards directly</h2>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">Fresh results on SEEK and LinkedIn, Australia-wide.</p>
        <ul className="mt-3 space-y-2">
          {SEARCH_PHRASES.map(phrase => (
            <li key={phrase} className="flex items-center justify-between gap-2">
              <span className="min-w-0 break-words text-sm font-semibold capitalize">{phrase}</span>
              <span className="flex shrink-0 gap-1.5">
                <a className="btn-text" target="_blank" rel="noopener noreferrer" aria-label={`Search SEEK for ${phrase}`}
                  href={`https://www.seek.com.au/${phrase.replace(/\s+/g, "-")}-jobs`}>SEEK</a>
                <a className="btn-text" target="_blank" rel="noopener noreferrer" aria-label={`Search LinkedIn for ${phrase}`}
                  href={`https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(phrase)}&location=Australia`}>LinkedIn</a>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {allCompanies.length > 0 && (
        <section aria-label="Target companies" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="font-display flex items-center gap-1.5 text-sm font-bold"><Leaf size={16} className="text-[var(--accent)]" /> Target companies ({allCompanies.length})</h2>
          <div className="relative mt-3">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
            <input aria-label="Search target companies" value={companySearch} onChange={e => setCompanySearch(e.target.value)}
              placeholder="Company, place or product"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-9 pr-3 text-sm outline-none" />
          </div>
          <ul className="mt-3 divide-y divide-[var(--border)]">
            {companiesVisible.slice(0, 50).map((c, i) => {
              const name = c.name ?? c.company ?? "";
              const site = c.website ?? c.url ?? "";
              const veg = c.vegLabel ?? (typeof c.veg === "string" ? c.veg : c.veg === true ? "Vegetarian" : "");
              return (
                <li key={`${name}-${i}`} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-bold">{name}</span>
                    <span className="block break-words text-xs text-[var(--dim)]">{[veg, c.location, c.products].filter(Boolean).join(" · ")}</span>
                  </span>
                  {site && (
                    <a href={site} target="_blank" rel="noopener noreferrer" aria-label={`Open website of ${name}`} className="btn-text shrink-0">
                      Website <ExternalLink size={14} />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
          {companiesVisible.length > 50 && <p className="mt-2 text-xs text-[var(--dim)]">Showing 50 of {companiesVisible.length} — search to narrow it down.</p>}
          {companiesVisible.length === 0 && <p className="mt-2 text-sm text-[var(--dim)]">No companies match that search.</p>}
        </section>
      )}
    </div>
  );
}
