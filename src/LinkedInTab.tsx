import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Check, Download, ExternalLink, Flame, PartyPopper, RotateCcw, Search, SkipForward, Sparkles, Target, Undo2, Upload } from "lucide-react";
import peopleData from "./people.json";
import { PersonPicker, ProgressBar, loadJson, saveJson, todayKey, type PersonId } from "./hubShared";
import { cachedSheet, enqueueSync, fetchPeopleEmails, fetchSheet, type SheetPerson } from "./hubSync";
import { ContactEmail, type ContactMarkState } from "./ContactEmail";
import { SyncSettings } from "./SyncSettings";

type Person = { name: string; company: string; title: string; linkedinUrl: string; wave?: number | string; priority?: number | string };
type HistoryEntry =
  | { type: "done" | "skip"; url: string; date: string }
  | { type: "restore"; urls: string[]; date: string };
type LinkedInState = {
  doneUrls: string[];
  skippedUrls: string[];
  history: HistoryEntry[];
  dailyCounts: Record<string, number>;
  goal: number;
};

const ALL_PEOPLE = (peopleData as Person[])
  .filter(p => p && p.name && p.linkedinUrl)
  .slice()
  .sort((a, b) => {
    const pa = typeof a.priority === "number" ? a.priority : Number.MAX_SAFE_INTEGER;
    const pb = typeof b.priority === "number" ? b.priority : Number.MAX_SAFE_INTEGER;
    return pa - pb; // stable sort: file order kept within the same priority
  });

const emptyState = (): LinkedInState => ({ doneUrls: [], skippedUrls: [], history: [], dailyCounts: {}, goal: 15 });
const keyFor = (person: PersonId) => `hub-linkedin-v1-${person}`;

function sanitise(raw: unknown): LinkedInState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const inner = (r.state && typeof r.state === "object" ? r.state : r) as Record<string, unknown>;
  const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  if (!Array.isArray(inner.doneUrls) && !Array.isArray(inner.skippedUrls)) return null;
  return {
    doneUrls: strArr(inner.doneUrls),
    skippedUrls: strArr(inner.skippedUrls),
    history: Array.isArray(inner.history) ? (inner.history as HistoryEntry[]) : [],
    dailyCounts: inner.dailyCounts && typeof inner.dailyCounts === "object" ? (inner.dailyCounts as Record<string, number>) : {},
    goal: [10, 15, 20].includes(inner.goal as number) ? (inner.goal as number) : 15,
  };
}

export function LinkedInTab({ person, onPersonChange }: { person: PersonId; onPersonChange: (p: PersonId) => void }) {
  const [peopleList, setPeopleList] = useState<Person[]>(ALL_PEOPLE);
  const seededRef = useRef(false);
  const [states, setStates] = useState<Record<PersonId, LinkedInState>>(() => ({
    ankit: loadJson(keyFor("ankit"), emptyState()),
    priya: loadJson(keyFor("priya"), emptyState()),
  }));
  const [companySearch, setCompanySearch] = useState("");
  // Emailed/replied marks for the current-person card, per person. The
  // sheet copy (via PIN sync) is the shared one; this is the phone copy.
  const [contactMarks, setContactMarks] = useState<Record<PersonId, Record<string, ContactMarkState>>>(() => ({
    ankit: loadJson("hub-contact-marks-v1-ankit", {} as Record<string, ContactMarkState>),
    priya: loadJson("hub-contact-marks-v1-priya", {} as Record<string, ContactMarkState>),
  }));
  const setContactMark = (url: string, field: "emailed" | "replied", value: boolean) => {
    const next = { ...contactMarks[person], [url]: { ...contactMarks[person][url], [field]: value } };
    saveJson(`hub-contact-marks-v1-${person}`, next);
    setContactMarks(prev => ({ ...prev, [person]: next }));
  };
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const state = states[person];
  const update = (next: LinkedInState) => {
    saveJson(keyFor(person), next);
    setStates(prev => ({ ...prev, [person]: next }));
  };

  const doneSet = useMemo(() => new Set(state.doneUrls), [state.doneUrls]);
  const skippedSet = useMemo(() => new Set(state.skippedUrls), [state.skippedUrls]);
  // People the data marks for Priya (non-vegetarian companies) are not
  // shown in Ankit's list; Priya sees the full list. Progress stays separate.
  const visiblePeople = useMemo(
    () => (person === "ankit" ? peopleList.filter(p => !/priya/i.test(String(p.wave ?? ""))) : peopleList),
    [person, peopleList],
  );
  const q = companySearch.trim().toLowerCase();
  const queue = useMemo(
    () => visiblePeople.filter(p => !doneSet.has(p.linkedinUrl) && !skippedSet.has(p.linkedinUrl)
      && (!q || p.company.toLowerCase().includes(q) || p.name.toLowerCase().includes(q))),
    [visiblePeople, doneSet, skippedSet, q],
  );
  const current = queue[0] ?? null;
  const total = visiblePeople.length;
  const remainingAll = visiblePeople.filter(p => !doneSet.has(p.linkedinUrl) && !skippedSet.has(p.linkedinUrl)).length;
  const today = todayKey();
  const todayCount = state.dailyCounts[today] ?? 0;

  // Shared list: sheet people replace the bundled list when present, and
  // sheet statuses seed local progress (union — local progress is kept).
  const applySheet = (sheetPeople: SheetPerson[]) => {
    if (sheetPeople.length === 0) return;
    const sorted = sheetPeople.slice().sort((a, b) =>
      (typeof a.priority === "number" ? a.priority : Number.MAX_SAFE_INTEGER)
      - (typeof b.priority === "number" ? b.priority : Number.MAX_SAFE_INTEGER));
    setPeopleList(sorted);
    if (seededRef.current) return;
    seededRef.current = true;
    setStates(prev => {
      const next = { ...prev };
      for (const who of ["ankit", "priya"] as PersonId[]) {
        const cur = prev[who];
        const done = new Set(cur.doneUrls);
        const skipped = new Set(cur.skippedUrls);
        const daily = { ...cur.dailyCounts };
        for (const sp of sheetPeople) {
          const status = String(who === "ankit" ? sp.ankitStatus ?? "" : sp.priyaStatus ?? "").toLowerCase();
          const date = String(who === "ankit" ? sp.ankitDate ?? "" : sp.priyaDate ?? "").slice(0, 10);
          if (status === "done" && !done.has(sp.linkedinUrl)) {
            done.add(sp.linkedinUrl); skipped.delete(sp.linkedinUrl);
            if (/^\d{4}-\d{2}-\d{2}$/.test(date)) daily[date] = (daily[date] ?? 0) + 1;
          } else if (status === "skipped" && !done.has(sp.linkedinUrl)) {
            skipped.add(sp.linkedinUrl);
          }
        }
        next[who] = { ...cur, doneUrls: [...done], skippedUrls: [...skipped], dailyCounts: daily };
        saveJson(keyFor(who), next[who]);
      }
      return next;
    });
  };
  useEffect(() => {
    const cached = cachedSheet();
    if (cached) applySheet(cached.people);
    void fetchSheet().then(data => { if (data) applySheet(data.people); });
    void fetchPeopleEmails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const streak = useMemo(() => {
    let n = 0;
    const cursor = new Date();
    if (!state.dailyCounts[todayKey(cursor)]) cursor.setDate(cursor.getDate() - 1);
    while (state.dailyCounts[todayKey(cursor)]) { n++; cursor.setDate(cursor.getDate() - 1); }
    return n;
  }, [state.dailyCounts]);

  const act = (type: "done" | "skip") => {
    if (!current) return;
    const url = current.linkedinUrl;
    const next: LinkedInState = {
      ...state,
      doneUrls: type === "done" ? [...state.doneUrls.filter(u => u !== url), url] : state.doneUrls,
      skippedUrls: type === "skip"
        ? [...state.skippedUrls.filter(u => u !== url), url]
        : state.skippedUrls.filter(u => u !== url),
      history: [...state.history, { type, url, date: today }],
      dailyCounts: type === "done" ? { ...state.dailyCounts, [today]: todayCount + 1 } : state.dailyCounts,
    };
    update(next);
    enqueueSync({ action: "progress", person, linkedinUrl: url, status: type === "done" ? "done" : "skipped", date: today });
    setMessage(type === "done" ? `Nice work — ${current.name} done. +10 XP` : `Skipped ${current.name} for now.`);
  };

  const undo = () => {
    const last = state.history[state.history.length - 1];
    if (!last) return;
    let next: LinkedInState = { ...state, history: state.history.slice(0, -1) };
    if (last.type === "done") {
      next = {
        ...next,
        doneUrls: next.doneUrls.filter(u => u !== last.url),
        dailyCounts: { ...next.dailyCounts, [last.date]: Math.max(0, (next.dailyCounts[last.date] ?? 0) - 1) },
      };
    } else if (last.type === "skip") {
      next = { ...next, skippedUrls: next.skippedUrls.filter(u => u !== last.url) };
    } else if (last.type === "restore") {
      next = { ...next, skippedUrls: Array.from(new Set([...next.skippedUrls, ...last.urls])) };
    }
    update(next);
    if (last.type === "done" || last.type === "skip") {
      enqueueSync({ action: "progress", person, linkedinUrl: last.url, status: "", date: today });
    }
    setMessage("Last action undone.");
  };

  const bringBackSkipped = () => {
    if (state.skippedUrls.length === 0) return;
    update({ ...state, skippedUrls: [], history: [...state.history, { type: "restore", urls: state.skippedUrls, date: today }] });
    setMessage("Skipped people are back in the list.");
  };

  const exportProgress = () => {
    const payload = { person, exportedAt: new Date().toISOString(), state };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hub-linkedin-${person}-progress.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage("Progress file downloaded. Import it on another phone to continue there.");
  };

  const importProgress = async (file: File) => {
    try {
      const parsed = sanitise(JSON.parse(await file.text()));
      if (!parsed) { setMessage("That file does not look like a LinkedIn progress file. Nothing changed."); return; }
      update(parsed);
      setMessage(`Progress imported for ${person === "ankit" ? "Ankit" : "Priya"}: ${parsed.doneUrls.length} done, ${parsed.skippedUrls.length} skipped.`);
    } catch {
      setMessage("Could not read that file. Nothing changed.");
    }
  };

  return (
    <div className="space-y-5">
      <section aria-label="LinkedIn connections" className="quest-banner" style={{ background: "var(--purple-bright)", boxShadow: "0 4px 0 var(--purple-dark)" }}>
        <p className="quest-kicker">LinkedIn · Daily quest</p>
        <h1 className="mt-1 text-2xl leading-tight">Connect, tap Done, next.</h1>
        <p className="mt-1 text-sm font-bold leading-relaxed" style={{ opacity: .95 }}>
          Open the profile, send the connection request yourself, then come back and tap Done.
        </p>
      </section>

      <div className="stat-tiles" aria-label="Your LinkedIn stats">
        <div className="stat-tile"><p className="stat-value" style={{ color: "var(--purple)" }}>{todayCount}</p><p className="stat-label">Today</p></div>
        <div className="stat-tile"><p className="stat-value flex items-center justify-center gap-1" style={{ color: "var(--yellow-dark)" }}><Flame size={18} />{streak}</p><p className="stat-label">Day streak</p></div>
        <div className="stat-tile"><p className="stat-value" style={{ color: "var(--accent)" }}>{state.doneUrls.length}</p><p className="stat-label">Done</p></div>
        <div className="stat-tile"><p className="stat-value flex items-center justify-center gap-1" style={{ color: "var(--blue)" }}><Sparkles size={18} />{state.doneUrls.length * 10}</p><p className="stat-label">XP</p></div>
      </div>

      <PersonPicker person={person} onChange={p => { onPersonChange(p); setMessage(""); }} />
      {person === "ankit" && peopleList.length !== visiblePeople.length && (
        <p className="text-xs leading-relaxed text-[var(--dim)]">People marked for Priya (non-vegetarian companies) are hidden from Ankit&rsquo;s list.</p>
      )}

      <section aria-label="Daily goal" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 text-sm font-bold"><Target size={16} className="text-[var(--accent)]" /> Daily goal</span>
          <div role="group" aria-label="Daily goal" className="flex overflow-hidden rounded-full border-2 border-[var(--border)] bg-[var(--surface)]">
            {[10, 15, 20].map(g => (
              <button key={g} type="button" aria-label={`Daily goal ${g}`} aria-pressed={state.goal === g}
                onClick={() => update({ ...state, goal: g })}
                className="min-h-11 px-4 py-2 text-xs font-bold"
                style={{ background: state.goal === g ? "var(--purple-bright)" : "transparent", color: state.goal === g ? "#FFFFFF" : "var(--dim)" }}>
                {g}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 space-y-3">
          <ProgressBar value={todayCount} total={state.goal} color="var(--purple-bright)" label={`Today: ${todayCount} of ${state.goal} done`} />
          <ProgressBar value={state.doneUrls.length} total={total} label={`Overall done (${state.skippedUrls.length} skipped, ${remainingAll} to go)`} />
        </div>
        {todayCount >= state.goal && (
          <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-[var(--accent)]"><PartyPopper size={16} /> Daily goal reached. Anything more is a bonus.</p>
        )}
      </section>

      <div>
        <label htmlFor="linkedin-company-search" className="text-sm font-semibold">Filter by company or name</label>
        <div className="relative mt-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
          <input id="linkedin-company-search" aria-label="Filter by company or name" value={companySearch}
            onChange={e => setCompanySearch(e.target.value)} placeholder="e.g. a company name"
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-9 pr-3 text-sm outline-none" />
        </div>
      </div>

      {message && <p role="status" className="anim-pulse rounded-2xl bg-[var(--surface-green)] px-4 py-3 text-sm font-extrabold text-[var(--accent)]">{message}</p>}

      {current ? (
        <article aria-label={`Next person: ${current.name}`} className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <p className="mono text-xs font-bold text-[var(--dim)]">
            1 of {queue.length} remaining{q ? " in this filter" : ""} · {state.doneUrls.length} of {total} done overall
          </p>
          <h2 className="font-display mt-2 break-words text-2xl font-bold leading-tight">{current.name}</h2>
          <p className="mt-1 flex items-start gap-1.5 break-words text-sm font-semibold">
            <Building2 size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /> {current.company}
          </p>
          {current.title && <p className="mt-1 break-words text-sm text-[var(--dim)]">{current.title}</p>}
          {current.wave !== undefined && current.wave !== "" && (
            <p className="mt-2 inline-block rounded-full bg-[var(--surface2)] px-2.5 py-1 text-xs font-bold text-[var(--dim)]">{/^wave/i.test(String(current.wave)) ? current.wave : `Wave ${current.wave}`}</p>
          )}
          <a href={current.linkedinUrl} target="_blank" rel="noopener noreferrer"
            aria-label={`Open LinkedIn profile of ${current.name}`}
            className="btn-primary mt-4 w-full"
            style={{ background: "var(--blue-bright)", boxShadow: "0 4px 0 var(--blue-dark)" }}>
            <ExternalLink size={18} /> Open LinkedIn profile
          </a>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" aria-label={`Done — next person after ${current.name}`} onClick={() => act("done")} className="btn-primary">
              <Check size={18} /> Done — Next
            </button>
            <button type="button" aria-label={`Skip ${current.name}`} onClick={() => act("skip")} className="btn-secondary">
              <SkipForward size={18} /> Skip
            </button>
          </div>
          <div className="mt-4 border-t-2 border-dashed border-[var(--border)] pt-3">
            <p className="text-xs font-black uppercase tracking-wide text-[var(--dim)]">Email this person</p>
            <ContactEmail contact={current} person={person}
              localMark={contactMarks[person][current.linkedinUrl]}
              onToggle={(field, value) => setContactMark(current.linkedinUrl, field, value)} />
          </div>
        </article>
      ) : (
        <section aria-label="LinkedIn list complete" className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-center">
          <PartyPopper size={28} className="mx-auto text-[var(--accent)]" />
          <h2 className="font-display mt-2 text-xl font-bold">
            {q && remainingAll > 0 ? "No one left in this filter" : "All done for now"}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            {q && remainingAll > 0
              ? `${remainingAll} people are still waiting outside this filter. Clear the filter to keep going.`
              : `${state.doneUrls.length} done and ${state.skippedUrls.length} skipped out of ${total}.`}
          </p>
          {state.skippedUrls.length > 0 && (
            <button type="button" aria-label="Bring back skipped people" onClick={bringBackSkipped} className="btn-secondary mt-4 w-full">
              <RotateCcw size={16} /> Bring back {state.skippedUrls.length} skipped
            </button>
          )}
        </section>
      )}

      <button type="button" aria-label="Back — undo last action" disabled={state.history.length === 0} onClick={undo} className="btn-secondary w-full">
        <Undo2 size={16} /> Back / Undo last action
      </button>

      <SyncSettings onRefresh={() => { seededRef.current = false; void fetchSheet(true).then(d => { if (d) applySheet(d.people); }); void fetchPeopleEmails(true); }} />

      <section aria-label="Move progress between phones" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="font-display text-sm font-bold">Move progress to another phone</h2>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">Backup option: export a file here, then import it on the other phone. The shared list above keeps both phones matched automatically once set up.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" aria-label="Export progress as a file" onClick={exportProgress} className="btn-secondary">
            <Download size={16} /> Export
          </button>
          <button type="button" aria-label="Import progress from a file" onClick={() => fileRef.current?.click()} className="btn-secondary">
            <Upload size={16} /> Import
          </button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" aria-label="Choose a progress file to import" className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) void importProgress(f); e.target.value = ""; }} />
      </section>
    </div>
  );
}
