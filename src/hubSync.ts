import { useSyncExternalStore } from "react";
import { APPS_SCRIPT_URL } from "./hubConfig";
import type { PersonId } from "./hubShared";

// ─── Shared Google Sheet sync ────────────────────────────────────────────
// Database: a Google Sheet behind an Apps Script web app.
//   GET  {url}            -> { people: [...], jobs: [...], companies?: [...] }
//   POST {url} (text/plain body, JSON string — avoids CORS preflight)
//        { pin, action: "progress",  person, linkedinUrl, status, date }
//        { pin, action: "jobStatus", person, link, status, title?, ... }
//        { pin, action: "addJob",    job: { title, company, location, link, ... } }
//        { pin, action: "peopleEmails" } -> contact emails + marks (PIN-only;
//          the GET above never returns emails, and emails are never bundled)
//        { pin, action: "contactMark", person, linkedinUrl?/name+company,
//          field: "emailed"|"replied", value, date }
// Jobs come from the sheet's fetched-jobs database (already
// relevance-gated, veg + non-veg stored, veg is a view filter).
// Default URL is in hubConfig.ts; the PIN lives only on the phone
// (hub-sync-v1) and is never in code.
// Writes are optimistic: applied locally at once, queued in
// hub-sync-queue-v1 (payloads stored WITHOUT the PIN), and retried on
// load, on coming back online, and on Refresh. When sync is not set up
// or the fetch fails, the bundled lists + localStorage are the fallback.

export type SyncConfig = { url: string; pin: string };
export type SheetPerson = {
  name: string; company: string; title: string; linkedinUrl: string;
  wave?: string; priority?: number;
  ankitStatus?: string; ankitDate?: string; priyaStatus?: string; priyaDate?: string;
};
export type SheetJob = {
  title: string; company: string; location: string; link: string;
  board?: string; postedDate?: string; salary?: string;
  vegLabel?: string; vetassessTier?: string;
  entryLevel?: string | boolean; agency?: string | boolean;
  dateFetched?: string;
  ankitStatus?: string; priyaStatus?: string;
  /** Old-shape alias of dateFetched, kept for cached payloads. */
  dateAdded?: string; notes?: string;
  // Rich fields (true-copy parity). Present only after the Apps Script
  // is redeployed with the extended whitelist AND the sheet backfill
  // has run; every consumer must degrade gracefully when absent.
  // fullDescription is deliberately NOT synced through the sheet
  // (138 jobs x ~3.7k chars would make every GET ~500KB and blow the
  // phone cache); snippet + keyPoints carry the card, and the full
  // text stays in Job Applications.
  snippet?: string; keyPoints?: string;
  dutyScore?: string; dutyLabel?: string; dutyMatched?: string;
  vetassessLabel?: string; vetassessNote?: string; vetassessDuties?: string;
  sponsorship?: string; experienceReason?: string; meatReason?: string;
  isVegFriendly?: string; hasFullDescription?: string;
  descriptionChars?: string; descriptionFetchedAt?: string;
  savedInSpace?: string; isExpired?: string; experienceLevel?: string;
};
export type SheetCompany = {
  name?: string; company?: string; vegLabel?: string; website?: string;
  url?: string; location?: string; products?: string;
};
export type SheetData = { people: SheetPerson[]; jobs: SheetJob[]; companies: SheetCompany[] };
export type PersonEmail = {
  name: string; company: string; title: string; linkedinUrl: string;
  email: string; emailFlag: string; wave?: string;
  ankitEmailed: boolean; ankitEmailedDate: string;
  ankitReplied: boolean; ankitRepliedDate: string;
  priyaEmailed: boolean; priyaEmailedDate: string;
  priyaReplied: boolean; priyaRepliedDate: string;
};
export type SyncPayload =
  | { action: "progress"; person: PersonId; linkedinUrl: string; status: "done" | "skipped" | ""; date: string }
  | { action: "jobStatus"; person: PersonId; link: string; status: string;
      title?: string; company?: string; location?: string; board?: string;
      postedDate?: string; salary?: string; vegLabel?: string;
      vetassessTier?: string; entryLevel?: string; agency?: string }
  | { action: "addJob"; job: Record<string, string> }
  | { action: "contactMark"; person: PersonId; linkedinUrl: string;
      name: string; company: string; field: "emailed" | "replied";
      value: boolean; date: string };

const CONFIG_KEY = "hub-sync-v1";
const QUEUE_KEY = "hub-sync-queue-v1";
const CACHE_KEY = "hub-sync-cache-v1";
const EMAIL_CACHE_KEY = "hub-emails-v1";

export function loadSyncConfig(): SyncConfig {
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<SyncConfig>) : {};
    return { url: String(parsed.url ?? "") || APPS_SCRIPT_URL, pin: String(parsed.pin ?? "") };
  } catch {
    return { url: APPS_SCRIPT_URL, pin: "" };
  }
}
export function saveSyncConfig(cfg: SyncConfig): void {
  const old = loadSyncConfig();
  try { window.localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg)); } catch { /* keep in memory only */ }
  // Emails were fetched under the old PIN/address: if either changed (or
  // the PIN was removed), drop the cached emails immediately so they are
  // never shown under a different or missing PIN.
  if (old.pin !== cfg.pin || old.url !== cfg.url) clearPeopleEmails();
  notify();
}
export function syncConfigured(): boolean {
  const c = loadSyncConfig();
  return Boolean(c.url && c.pin);
}

// ── Visible sync state, in plain words ──
export type SyncStatus = "not-configured" | "saved" | "saving" | "queued" | "fallback";
let status: SyncStatus = "not-configured";
let queueLength = readQueue().length;
let snapshot: { status: SyncStatus; queued: number; configured: boolean } = { status, queued: queueLength, configured: false };
const listeners = new Set<() => void>();
function notify() {
  snapshot = { status, queued: queueLength, configured: syncConfigured() };
  for (const l of listeners) l();
}
function setStatus(s: SyncStatus) { status = s; queueLength = readQueue().length; notify(); }
export function useSyncStatus(): { status: SyncStatus; queued: number; configured: boolean } {
  return useSyncExternalStore(
    cb => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    () => snapshot,
    () => snapshot,
  );
}
export function syncStatusText(s: SyncStatus, queued: number): string {
  switch (s) {
    case "saved": return "Saved to the shared list";
    case "saving": return "Saving…";
    case "queued": return queued > 0 ? `Will sync when online (${queued} waiting)` : "Will sync when online";
    case "fallback": return "Using saved list on this phone";
    default: return "Using saved list on this phone";
  }
}

// ── Offline queue ──
function readQueue(): SyncPayload[] {
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as SyncPayload[]) : [];
  } catch { return []; }
}
function writeQueue(q: SyncPayload[]): void {
  try { window.localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch { /* queue lost only if storage unavailable */ }
  queueLength = q.length;
  notify();
}

async function postPayload(cfg: SyncConfig, payload: SyncPayload): Promise<boolean> {
  try {
    // text/plain keeps this a "simple request" so Apps Script (which does
    // not answer CORS preflights) accepts it. Body is still JSON.
    const res = await fetch(cfg.url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ pin: cfg.pin, ...payload }),
    });
    if (!res.ok) return false;
    try {
      const data = (await res.clone().json()) as { ok?: boolean };
      if (data && data.ok === false) return false;
    } catch { /* non-JSON success reply is fine */ }
    return true;
  } catch {
    return false;
  }
}

let flushing = false;
export async function flushQueue(): Promise<void> {
  if (flushing) return;
  const cfg = loadSyncConfig();
  if (!cfg.url || !cfg.pin) { setStatus("not-configured"); return; }
  let q = readQueue();
  if (q.length === 0) { if (status === "queued" || status === "saving") setStatus("saved"); return; }
  flushing = true;
  setStatus("saving");
  while (q.length > 0) {
    const ok = await postPayload(cfg, q[0]!);
    if (!ok) break;
    q = q.slice(1);
    writeQueue(q);
  }
  flushing = false;
  setStatus(q.length > 0 ? "queued" : "saved");
}

export function enqueueSync(payload: SyncPayload): void {
  if (!syncConfigured()) return; // local-only mode: nothing to queue
  writeQueue([...readQueue(), payload]);
  setStatus("queued");
  void flushQueue();
}

// ── Fetch the shared lists ──
let sheetPromise: Promise<SheetData | null> | null = null;

function sanitiseSheet(raw: unknown): SheetData | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  const people = arr(r.people).filter(
    (p): p is SheetPerson => Boolean(p && typeof p === "object" && (p as SheetPerson).name && (p as SheetPerson).linkedinUrl),
  );
  const str = (v: unknown) => (v === undefined || v === null ? "" : String(v));
  const jobs = arr(r.jobs)
    .filter((j): j is Record<string, unknown> => Boolean(j && typeof j === "object"))
    .map((j): SheetJob => ({
      title: str(j.title), company: str(j.company), location: str(j.location),
      // Listing URL arrives as `link`; accept raw aliases defensively.
      link: str(j.link ?? j.listingUrl ?? j.url),
      board: str(j.board ?? j.source), postedDate: str(j.postedDate ?? j.posted_date),
      salary: str(j.salary), vegLabel: str(j.vegLabel ?? j.veg),
      vetassessTier: str(j.vetassessTier),
      entryLevel: typeof j.entryLevel === "boolean" ? j.entryLevel : str(j.entryLevel),
      agency: typeof j.agency === "boolean" ? j.agency : str(j.agency),
      dateFetched: str(j.dateFetched ?? j.dateAdded),
      ankitStatus: str(j.ankitStatus), priyaStatus: str(j.priyaStatus),
      notes: str(j.notes),
      snippet: str(j.snippet), keyPoints: str(j.keyPoints),
      dutyScore: str(j.dutyScore), dutyLabel: str(j.dutyLabel),
      dutyMatched: str(j.dutyMatched),
      vetassessLabel: str(j.vetassessLabel), vetassessNote: str(j.vetassessNote),
      vetassessDuties: str(j.vetassessDuties),
      sponsorship: str(j.sponsorship), experienceReason: str(j.experienceReason),
      meatReason: str(j.meatReason), isVegFriendly: str(j.isVegFriendly),
      hasFullDescription: str(j.hasFullDescription),
      descriptionChars: str(j.descriptionChars),
      descriptionFetchedAt: str(j.descriptionFetchedAt),
      savedInSpace: str(j.savedInSpace), isExpired: str(j.isExpired),
      experienceLevel: str(j.experienceLevel),
    }))
    .filter(j => j.title && j.link);
  const companies = arr(r.companies) as SheetCompany[];
  return { people, jobs, companies };
}

export function cachedSheet(): SheetData | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    return raw ? sanitiseSheet(JSON.parse(raw)) : null;
  } catch { return null; }
}

/** Fetch fresh sheet data; falls back to the last saved copy on this phone. */
export function fetchSheet(force = false): Promise<SheetData | null> {
  if (sheetPromise && !force) return sheetPromise;
  const cfg = loadSyncConfig();
  if (!cfg.url) { setStatus("not-configured"); return Promise.resolve(null); }
  sheetPromise = (async () => {
    try {
      const res = await fetch(cfg.url);
      if (!res.ok) throw new Error(String(res.status));
      const data = sanitiseSheet(await res.json());
      if (!data) throw new Error("bad shape");
      try { window.localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch { /* cache is best-effort */ }
      if (readQueue().length === 0) setStatus("saved");
      return data;
    } catch {
      sheetPromise = null; // allow a later retry
      setStatus("fallback");
      return cachedSheet();
    }
  })();
  return sheetPromise;
}


// ── PIN-only contact emails ──
// Emails come only from the PIN-checked "peopleEmails" POST. They are
// cached on this phone (hub-emails-v1) so the cards work offline, and
// the cache is cleared whenever the PIN/address changes or is removed,
// and when the script rejects the PIN. Nothing here is bundled or sent
// anywhere except back to the same Apps Script endpoint.
export type PeopleEmailsState = { people: PersonEmail[]; loaded: boolean; unavailable: boolean };

function sanitisePersonEmails(raw: unknown): PersonEmail[] {
  if (!Array.isArray(raw)) return [];
  const str = (v: unknown) => (v === undefined || v === null ? "" : String(v));
  const bool = (v: unknown) => v === true || /^(yes|true|1|x)$/i.test(str(v).trim());
  return raw
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
    .map((p): PersonEmail => ({
      name: str(p.name), company: str(p.company), title: str(p.title),
      linkedinUrl: str(p.linkedinUrl), email: str(p.email).trim(),
      emailFlag: str(p.emailFlag), wave: str(p.wave),
      ankitEmailed: bool(p.ankitEmailed), ankitEmailedDate: str(p.ankitEmailedDate),
      ankitReplied: bool(p.ankitReplied), ankitRepliedDate: str(p.ankitRepliedDate),
      priyaEmailed: bool(p.priyaEmailed), priyaEmailedDate: str(p.priyaEmailedDate),
      priyaReplied: bool(p.priyaReplied), priyaRepliedDate: str(p.priyaRepliedDate),
    }))
    .filter(p => p.name || p.linkedinUrl);
}

function readEmailCache(): PersonEmail[] {
  try {
    if (!syncConfigured()) return [];
    const raw = window.localStorage.getItem(EMAIL_CACHE_KEY);
    return raw ? sanitisePersonEmails(JSON.parse(raw)) : [];
  } catch { return []; }
}

let emailSnapshot: PeopleEmailsState = (() => {
  const people = readEmailCache();
  return { people, loaded: people.length > 0, unavailable: false };
})();
const emailListeners = new Set<() => void>();
function setEmailSnapshot(people: PersonEmail[], loaded: boolean, unavailable = false) {
  emailSnapshot = { people, loaded, unavailable };
  for (const l of emailListeners) l();
}
export function usePeopleEmails(): PeopleEmailsState {
  return useSyncExternalStore(
    cb => { emailListeners.add(cb); return () => { emailListeners.delete(cb); }; },
    () => emailSnapshot,
    () => emailSnapshot,
  );
}
export function clearPeopleEmails(): void {
  try { window.localStorage.removeItem(EMAIL_CACHE_KEY); } catch { /* ignore */ }
  emailPromise = null;
  setEmailSnapshot([], false);
}

const normKey = (v: string) => v.trim().toLowerCase().replace(/\/+$/, "");
export function nameCompanyKey(name: string, company: string): string {
  return `${normKey(name)}|${normKey(company)}`;
}
/** Lookup by LinkedIn URL first, then name+company (general contacts). */
export function findPersonEmail(
  people: PersonEmail[],
  contact: { name: string; company: string; linkedinUrl?: string },
): PersonEmail | null {
  const url = normKey(contact.linkedinUrl ?? "");
  if (url) {
    const byUrl = people.find(p => normKey(p.linkedinUrl) === url);
    if (byUrl) return byUrl;
  }
  const key = nameCompanyKey(contact.name, contact.company);
  return people.find(p => nameCompanyKey(p.name, p.company) === key) ?? null;
}

let emailPromise: Promise<PersonEmail[]> | null = null;
/** Fetch emails with the PIN. No PIN configured -> clears and returns []. */
export function fetchPeopleEmails(force = false): Promise<PersonEmail[]> {
  const cfg = loadSyncConfig();
  if (!cfg.url || !cfg.pin) { clearPeopleEmails(); return Promise.resolve([]); }
  if (emailPromise && !force) return emailPromise;
  emailPromise = (async () => {
    try {
      const res = await fetch(cfg.url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ pin: cfg.pin, action: "peopleEmails" }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; people?: unknown };
      if (!data || data.ok !== true) {
        // Wrong PIN: never keep showing emails fetched under another PIN.
        if (data && data.error === "unauthorised") clearPeopleEmails();
        // Old Apps Script without peopleEmails: say so, do not spin.
        else if (data && data.error === "unknown action") {
          setEmailSnapshot(emailSnapshot.people, emailSnapshot.loaded, true);
        }
        return emailSnapshot.people;
      }
      const people = sanitisePersonEmails(data.people);
      try { window.localStorage.setItem(EMAIL_CACHE_KEY, JSON.stringify(people)); } catch { /* cache is best-effort */ }
      setEmailSnapshot(people, true);
      return people;
    } catch {
      return emailSnapshot.people; // offline: cached copy still works
    } finally {
      emailPromise = null;
    }
  })();
  return emailPromise;
}

/**
 * Optimistically update one emailed/replied mark on this phone and queue
 * the PIN-checked contactMark write (payload stored without the PIN).
 */
export function toggleContactMark(
  contact: { name: string; company: string; linkedinUrl?: string },
  person: PersonId,
  field: "emailed" | "replied",
  value: boolean,
  date: string,
): void {
  const people = emailSnapshot.people.map(p => {
    const match = findPersonEmail([p], contact) === p;
    if (!match) return p;
    const next = { ...p };
    if (person === "ankit" && field === "emailed") { next.ankitEmailed = value; next.ankitEmailedDate = value ? date : ""; }
    if (person === "ankit" && field === "replied") { next.ankitReplied = value; next.ankitRepliedDate = value ? date : ""; }
    if (person === "priya" && field === "emailed") { next.priyaEmailed = value; next.priyaEmailedDate = value ? date : ""; }
    if (person === "priya" && field === "replied") { next.priyaReplied = value; next.priyaRepliedDate = value ? date : ""; }
    return next;
  });
  if (emailSnapshot.loaded) {
    try { window.localStorage.setItem(EMAIL_CACHE_KEY, JSON.stringify(people)); } catch { /* ignore */ }
    setEmailSnapshot(people, true);
  }
  enqueueSync({
    action: "contactMark", person,
    linkedinUrl: contact.linkedinUrl ?? "",
    name: contact.name, company: contact.company,
    field, value, date: value ? date : "",
  });
}

/** Call once at app start: retry the queue now and whenever back online. */
export function initSync(): void {
  if (!syncConfigured()) {
    setStatus("not-configured");
    clearPeopleEmails(); // no PIN on this phone: no cached emails either
    return;
  }
  void flushQueue();
  void fetchPeopleEmails();
  window.addEventListener("online", () => { void flushQueue(); void fetchPeopleEmails(true); });
}
