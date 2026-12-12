import { useEffect, useMemo, useState } from "react";
import { Bookmark, BookmarkCheck, Briefcase, Building2, ExternalLink, Leaf, MapPin, Plus, Search, Send, Users } from "lucide-react";
import companiesData from "./companies.json";
import { PersonPicker, loadJson, saveJson, type PersonId } from "./hubShared";
import { cachedSheet, enqueueSync, fetchSheet, type SheetJob } from "./hubSync";
import { SyncSettings } from "./SyncSettings";

const FEED_URL = "https://raw.githubusercontent.com/MrAnkit007/scrapling-job-feed/main/latest.json";

type Job = { title: string; company: string; location: string; url: string; posted_date: string; snippet: string; source: string; fetched_at: string };
type TrackerState = "interested" | "applied";
type JobsState = { vegOnly: boolean; foodOnly: boolean; tracker: Record<string, TrackerState> };

const keyFor = (person: PersonId) => `hub-jobs-v1-${person}`;
const defaultState = (person: PersonId): JobsState => ({ vegOnly: person === "ankit", foodOnly: true, tracker: {} });

// Food relevance, two tiers so a food company's sales/designer roles do
// not count as food-science jobs:
//  1. a strong food signal in the title itself, or
//  2. a quality/technical/lab/production role title at a company whose
//     name, snippet or feed source shows a food context.
// Hospitality and sales titles are excluded. Generic "quality assurance"
// rows with no food signal stay hidden until the toggle is turned off.
const FOOD_TITLE_RE = /\b(food|beverage|beverages|bakery|dairy|brewery|brewing|confectionery|chocolate|haccp|fsanz|fmcg|nutrition|juice|snacks?)\b/i;
const ROLE_TITLE_RE = /\b(quality|technologist|technical|laboratory|lab|qa|qc|npd|microbiolog\w*|chemist|scientist|manufacturing|production|safety)\b|product develop/i;
const FOOD_CONTEXT_RE = /\b(food|beverage|bakery|dairy|brewery|confectionery|chocolate|haccp|fsanz|fmcg|grocery|groceries|supermarket|nutrition|ingredients?|coles|woolworths|metcash|birch|parmalat|nestl\w*|suntory|koko)\b/i;
const EXCLUDE_TITLE_RE = /\b(hospitality|hotel|hotels|hilton|accor|marriott|hyatt|restaurant|chef|kitchen|barista|sales|designer|media|garment|liquor)\b|account manager|brand manager|territory manager|commercial analyst/i;
// Vegetarian heuristic: clear meat/fish/poultry signals in company, title or snippet.
const NON_VEG_RE = /\b(meat|beef|pork|lamb|poultry|chicken|turkey|abattoir|slaughter|butcher|butchery|seafood|fish processing|smallgoods|ham|bacon|sausages?|salami|prosciutto)\b/i;

function isFoodRelevant(j: Job): boolean {
  if (EXCLUDE_TITLE_RE.test(`${j.title} ${j.company}`)) return false;
  if (FOOD_TITLE_RE.test(j.title)) return true;
  return ROLE_TITLE_RE.test(j.title) && FOOD_CONTEXT_RE.test(`${j.company} ${j.snippet} ${j.source}`);
}
function looksNonVeg(j: Job): boolean {
  return NON_VEG_RE.test(`${j.title} ${j.company} ${j.snippet}`);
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

  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [fetchedAt, setFetchedAt] = useState("");
  const [feedError, setFeedError] = useState("");
  const [search, setSearch] = useState("");
  const [companySearch, setCompanySearch] = useState("");
  const [shown, setShown] = useState(50);
  const [sheetJobs, setSheetJobs] = useState<SheetJob[]>([]);
  const [sheetCompanies, setSheetCompanies] = useState<typeof COMPANIES | null>(null);
  const [newJob, setNewJob] = useState({ title: "", company: "", location: "", link: "" });
  const [addNote, setAddNote] = useState("");

  const applySheet = (data: { jobs: SheetJob[]; companies: unknown[] } | null) => {
    if (!data) return;
    if (data.jobs.length > 0) setSheetJobs(data.jobs);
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
  useEffect(() => {
    applySheet(cachedSheet());
    void fetchSheet().then(applySheet);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(FEED_URL);
        if (!res.ok) throw new Error(`feed returned ${res.status}`);
        const data = (await res.json()) as { fetched_at?: string; jobs?: unknown };
        const rows = Array.isArray(data.jobs) ? (data.jobs as Partial<Job>[]) : [];
        const clean: Job[] = rows
          .filter(r => r && r.title && r.url)
          .map(r => ({
            title: String(r.title ?? ""), company: String(r.company ?? ""), location: String(r.location ?? ""),
            url: String(r.url ?? ""), posted_date: String(r.posted_date ?? ""), snippet: String(r.snippet ?? ""),
            source: String(r.source ?? ""), fetched_at: String(r.fetched_at ?? ""),
          }));
        if (!cancelled) { setJobs(clean); setFetchedAt(String(data.fetched_at ?? clean[0]?.fetched_at ?? "")); }
      } catch {
        if (!cancelled) setFeedError("The live job feed could not be loaded right now. Check your connection and reopen this tab — no listings are shown rather than showing old or made-up ones. The search shortcuts below still work.");
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const foodCount = useMemo(() => (jobs ?? []).filter(isFoodRelevant).length, [jobs]);
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (jobs ?? []).filter(j =>
      (!state.foodOnly || isFoodRelevant(j))
      && (!state.vegOnly || !looksNonVeg(j))
      && (!q || `${j.title} ${j.company} ${j.location}`.toLowerCase().includes(q)));
  }, [jobs, search, state.foodOnly, state.vegOnly]);

  const setTracker = (url: string, value: TrackerState) => {
    const tracker = { ...state.tracker };
    if (tracker[url] === value) delete tracker[url];
    else tracker[url] = value;
    update({ ...state, tracker });
    enqueueSync({ action: "jobStatus", person, link: url, status: tracker[url] ?? "" });
  };

  const allCompanies = sheetCompanies ?? COMPANIES;
  const companiesVisible = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    return allCompanies.filter(c => !q || `${c.name ?? c.company} ${c.location ?? ""} ${c.products ?? ""}`.toLowerCase().includes(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companySearch, sheetCompanies]);

  return (
    <div className="space-y-5">
      <section aria-label="Jobs" className="quest-banner" style={{ background: "var(--blue-bright)", boxShadow: "0 4px 0 var(--blue-dark)" }}>
        <p className="quest-kicker">Jobs · Australia</p>
        <h1 className="mt-1 text-2xl leading-tight">Food science jobs, honestly filtered.</h1>
        <p className="mt-1 text-sm font-bold leading-relaxed" style={{ opacity: .95 }}>
          Food-relevant jobs first. Generic roles in the feed stay hidden unless you ask for them.
        </p>
      </section>

      {jobs !== null && (
        <div className="stat-tiles" aria-label="Job stats">
          <div className="stat-tile"><p className="stat-value" style={{ color: "var(--blue)" }}>{foodCount}</p><p className="stat-label">Food jobs</p></div>
          <div className="stat-tile"><p className="stat-value" style={{ color: "var(--accent)" }}>{visible.length}</p><p className="stat-label">Showing</p></div>
          <div className="stat-tile"><p className="stat-value" style={{ color: "var(--yellow-dark)" }}>{Object.values(state.tracker).filter(v => v === "interested").length}</p><p className="stat-label">Interested</p></div>
          <div className="stat-tile"><p className="stat-value" style={{ color: "var(--purple)" }}>{Object.values(state.tracker).filter(v => v === "applied").length}</p><p className="stat-label">Applied</p></div>
        </div>
      )}

      <PersonPicker person={person} onChange={onPersonChange} />

      <div className="space-y-2">
        <Toggle label="Food-relevant jobs only" on={state.foodOnly}
          hint={state.foodOnly ? "Off-target generic roles in the feed are hidden." : "Showing every job in the feed, including off-target generic roles."}
          onChange={v => { update({ ...state, foodOnly: v }); setShown(50); }} />
        <Toggle label="Vegetarian companies only" on={state.vegOnly}
          hint="Hides listings that clearly mention meat, fish, poultry or abattoirs. Always check the listing itself."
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

      {feedError ? (
        <p role="alert" className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-sm leading-relaxed text-[var(--dim)]">{feedError}</p>
      ) : jobs === null ? (
        <p className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-sm text-[var(--dim)]">Loading the live job feed…</p>
      ) : (
        <>
          <p className="text-xs font-semibold leading-relaxed text-[var(--dim)]">
            Feed updated {fetchedAt ? fmtDate(fetchedAt) : "recently"} · {jobs.length} jobs in the feed · {foodCount} look food-relevant · showing {visible.length}
            {state.vegOnly ? " after the vegetarian filter" : ""}{search.trim() ? " for this search" : ""}.
          </p>
          {visible.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-sm leading-relaxed text-[var(--dim)]">
              No jobs match right now. Try clearing the search, or turn a filter off above.
            </p>
          ) : (
            <div className="space-y-3">
              {visible.slice(0, shown).map(j => {
                const tracked = state.tracker[j.url];
                return (
                  <article key={j.url} aria-label={`Job: ${j.title}`} className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                    <h2 className="font-display break-words text-base font-bold leading-snug">{j.title}</h2>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--dim)]">
                      {j.company && <span className="flex items-center gap-1"><Building2 size={14} /> {j.company}</span>}
                      {j.location && <span className="flex items-center gap-1"><MapPin size={14} /> {j.location}</span>}
                    </p>
                    {j.snippet && <p className="mt-2 break-words text-sm leading-relaxed text-[var(--dim)]">{j.snippet}</p>}
                    <p className="mt-2 text-xs font-semibold text-[var(--dim)]">
                      {[j.source, j.posted_date ? `Posted ${fmtDate(j.posted_date)}` : ""].filter(Boolean).join(" · ")}
                      {looksNonVeg(j) && <span> · Mentions meat/fish/poultry</span>}
                    </p>
                    <a href={j.url} target="_blank" rel="noopener noreferrer" aria-label={`View listing: ${j.title}`} className="btn-secondary mt-3 w-full">
                      <ExternalLink size={16} /> View listing
                    </a>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button type="button" aria-label={`Mark interested: ${j.title}`} aria-pressed={tracked === "interested"}
                        onClick={() => setTracker(j.url, "interested")} className={tracked === "interested" ? "btn-primary" : "btn-secondary"}>
                        {tracked === "interested" ? <BookmarkCheck size={16} /> : <Bookmark size={16} />} Interested
                      </button>
                      <button type="button" aria-label={`Mark applied: ${j.title}`} aria-pressed={tracked === "applied"}
                        onClick={() => setTracker(j.url, "applied")} className={tracked === "applied" ? "btn-primary" : "btn-secondary"}>
                        <Send size={16} /> Applied
                      </button>
                    </div>
                  </article>
                );
              })}
              {visible.length > shown && (
                <button type="button" aria-label="Show more jobs" onClick={() => setShown(s => s + 50)} className="btn-secondary w-full">
                  Show more ({visible.length - shown} remaining)
                </button>
              )}
            </div>
          )}
        </>
      )}

      <SyncSettings onRefresh={() => { void fetchSheet(true).then(applySheet); }} />

      {sheetJobs.length > 0 && (
        <section aria-label="Shared saved jobs" className="space-y-3">
          <h2 className="font-display flex items-center gap-1.5 text-base font-bold">
            <Users size={18} style={{ color: "var(--purple)" }} /> Shared saved jobs ({sheetJobs.length})
          </h2>
          {sheetJobs.map(j => {
            const tracked = state.tracker[j.link];
            return (
              <article key={j.link} aria-label={`Saved job: ${j.title}`} className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h3 className="font-display break-words text-base font-bold leading-snug">{j.title}</h3>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--dim)]">
                  {j.company && <span className="flex items-center gap-1"><Building2 size={14} /> {j.company}</span>}
                  {j.location && <span className="flex items-center gap-1"><MapPin size={14} /> {j.location}</span>}
                  {j.vegLabel && <span className="flex items-center gap-1"><Leaf size={14} /> {j.vegLabel}</span>}
                </p>
                {j.notes && <p className="mt-2 break-words text-sm leading-relaxed text-[var(--dim)]">{j.notes}</p>}
                <a href={j.link} target="_blank" rel="noopener noreferrer" aria-label={`View saved listing: ${j.title}`} className="btn-secondary mt-3 w-full">
                  <ExternalLink size={16} /> View listing
                </a>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" aria-label={`Mark interested: ${j.title}`} aria-pressed={tracked === "interested"}
                    onClick={() => setTracker(j.link, "interested")} className={tracked === "interested" ? "btn-primary" : "btn-secondary"}>
                    {tracked === "interested" ? <BookmarkCheck size={16} /> : <Bookmark size={16} />} Interested
                  </button>
                  <button type="button" aria-label={`Mark applied: ${j.title}`} aria-pressed={tracked === "applied"}
                    onClick={() => setTracker(j.link, "applied")} className={tracked === "applied" ? "btn-primary" : "btn-secondary"}>
                    <Send size={16} /> Applied
                  </button>
                </div>
              </article>
            );
          })}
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
