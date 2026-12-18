import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Banknote, Bookmark, Briefcase, Building2, Calendar, Check, ClipboardList, Clock, Copy,
  Download, ExternalLink, Eye, FileText, FlaskConical, Globe, GraduationCap, KeyRound, Leaf,
  ListChecks, MapPin, Menu, Monitor, Moon, Pencil, Plus, RefreshCw, Rocket,
  Search, Shield, SlidersHorizontal, Sparkles, Star, Sun, Trash2, TriangleAlert, Trophy, User,
  Users, Zap,
} from "lucide-react";
import companiesData from "./companies.json";
import peopleData from "./people.json";
import { PersonPicker, loadJson, saveJson, todayKey, type PersonId } from "./hubShared";
import { cachedSheet, enqueueSync, fetchPeopleEmails, fetchSheet, findPersonEmail, loadSyncConfig, nameCompanyKey, usePeopleEmails, type SheetJob } from "./hubSync";
import { ContactEmail } from "./ContactEmail";
import { SyncSettings } from "./SyncSettings";
import type { ThemeMode } from "./Hub";

// ─── True-copy parity rebuild ────────────────────────────────────────────
// This is the Job Applications space UI copied screen-for-screen into
// the hub in the same Duolingo style: green hero, 5 stat tiles,
// hamburger drawer (6 tabs + Agencies), sticky 6-tab bar, Jobs with
// search + Filters sheet, exact job-card order/badges/buttons, and
// My profile / Companies / Tracker / Documents / Internships /
// Agencies screens. Where the hub cannot do what the space does
// (fetching boards, generating documents, revealing emails), the same
// button sits in the same place and says plainly what happens instead
// — no fake progress, no invented data.
//
// Data: the shared Google Sheet (rich fields once the Apps Script is
// redeployed + backfill runs; thin fields degrade gracefully), the
// bundled companies.json (139) and people.json (517, name/company/
// title/LinkedIn only — emails are never bundled; they arrive only
// through the PIN-checked peopleEmails sync), and per-person
// localStorage for profile, tracker notes/dates, saved, hidden
// employers, marks.

const FEED_URL = "https://raw.githubusercontent.com/MrAnkit007/scrapling-job-feed/main/latest.json";

const BOARDS = ["All", "SEEK", "Indeed", "LinkedIn", "Scrapling", "Prosple", "Adzuna", "Jora", "Company", "Other", "Manual"];
const STANDARD_LOCATIONS = ["All", "Sydney", "Dubbo", "Orange", "Regional NSW", "Tasmania", "Regional VIC", "Regional QLD", "ACT", "Regional SA", "Regional WA", "Regional NT"] as const;
const EXPERIENCE_FILTERS = [
  { value: "all", label: "All levels" },
  { value: "entry", label: "Entry level — no experience needed" },
  { value: "experienced", label: "Experience required — show internships" },
] as const;
const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "entry_first", label: "Entry-level first · newest inside each level" },
] as const;
// The space's 26 search phrases: 6 target roles + 14 extra + 6 internship.
const SEARCH_PHRASES = [
  "QA/QC Officer", "Food Technologist", "Regulatory Affairs", "R&D / NPD Technologist",
  "Food Safety Officer", "Food Analyst",
  "quality control officer", "quality assurance officer", "food scientist",
  "food safety auditor", "food safety coordinator", "FSQ technologist",
  "sensory scientist", "product development technologist",
  "microbiology analyst food", "laboratory technician food",
  "formulator", "feed technologist", "product control", "formulation technologist",
  "food science intern", "food technology intern", "quality assurance intern",
  "quality control intern", "food safety intern", "food technologist intern",
];
const STATUSES = ["saved", "applied", "interview", "offer", "rejected", "withdrawn"] as const;
type Status = (typeof STATUSES)[number];
const STATUS_LABEL: Record<string, string> = {
  saved: "Saved", applied: "Applied", interview: "Interview", offer: "Offer",
  rejected: "Rejected", withdrawn: "Withdrawn",
};
const TRACKER_FILTERS = [
  { key: "all", label: "All" }, { key: "saved", label: "Saved" },
  { key: "applied", label: "Applied" }, { key: "interviews", label: "Interviews" },
  { key: "offers", label: "Offers" }, { key: "rejected", label: "Rejected" },
  { key: "withdrawn", label: "Withdrawn" },
] as const;
type TrackerFilter = (typeof TRACKER_FILTERS)[number]["key"];

type TabKey = "jobs" | "profile" | "companies" | "tracker" | "documents" | "internships" | "agencies";

// Recruitment agencies, copied from the space (names, blurbs, URLs).
// Evolve's blurb is de-personalised for the shared hub.
const AGENCIES: { name: string; line: string; url: string; badge?: string; warning?: string }[] = [
  { name: "Evolve Scientific", line: "Specialist scientific recruitment — food & beverage roles including QC. Register and stay in touch for roles that never get advertised.", url: "https://www.evolvescientific.com.au/jobs/", badge: "Highest priority" },
  { name: "Bayside Group", line: "Food & beverage desk — QA Officers and Managers, QC Technologists, R&D, Product Development, Food Technologists and Regulatory Affairs, with Sydney roles (Ryde, Macquarie Park).", url: "https://www.baysidegroup.com.au/food-and-beverage-jobs" },
  { name: "Fuse Recruitment", line: "Food manufacturing desk — NSW food roles live now, including Smithfield and Warriewood.", url: "https://www.fuserecruitment.com/jobs/" },
  { name: "Hoban Recruitment", line: "Technical & scientific recruitment — explicitly recruits Food Technologists and QA Technicians; lab roles around Sydney, Newcastle, Wollongong and Hobart.", url: "https://www.hoban.com.au/jobs/" },
  { name: "Hays Australia", line: "Life-sciences desk — pharma and biotech weighted; QA and regulatory affairs are the closest fit.", url: "https://www.hays.com.au/jobs/life-sciences" },
  { name: "Randstad Australia", line: "Life sciences — mostly pharma and manufacturing rather than pure food; QC roles do appear.", url: "https://www.randstad.com.au/jobs/" },
  { name: "Kelly Scientific", line: "Australia's largest scientific staffing firm — lab technicians, QC chemists and R&D roles, including entry-level QC in Sydney.", url: "https://www.kellyservices.com.au/scientific", warning: "Check before using — this page returned an error (HTTP 502) when it was checked on 4 Dec 2026, so it may not load." },
];

function Linkedin({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" /><circle cx="4" cy="4" r="2" />
    </svg>
  );
}
const labelCls = "block text-[13px] font-extrabold uppercase tracking-[0.06em] text-[#777777] dark:text-[#afc6d1] mb-1.5 ml-1";
const inputCls = "input-duo";
const btnPrimary = "btn-duo-primary";
const btnGhost = "btn-duo-ghost";

// ─── Types ───────────────────────────────────────────────────────────────
type Job = {
  title: string; company: string; location: string; link: string;
  board: string; postedDate: string; salary: string; vegLabel: string;
  vetassessTier: string; entryLevel: boolean | null; agency: boolean;
  dateFetched: string; snippet: string; keyPoints: string[];
  dutyScore: number | null; dutyLabel: string; dutyMatched: string[];
  vetassessLabel: string; vetassessNote: string; vetassessDuties: string[];
  sponsorship: string; experienceReason: string; meatReason: string;
  isVegFriendly: boolean; isMeatRelated: boolean;
  hasFullDescription: boolean | null; descriptionChars: number;
  descriptionFetchedAt: string; isExpired: boolean;
  experienceLevel: "entry" | "experienced" | "";
  fromSheet: boolean; rich: boolean;
};
type TrackerEntry = {
  status: Status; date: string; notes: string;
  title: string; company: string; location: string; board: string;
};
type DocSet = { id: string; title: string; company: string; link: string; createdAt: string; pack: string };
type ContactMark = { emailed?: boolean; replied?: boolean };
type AddedContact = { name: string; company: string; title: string; location: string; linkedinUrl: string };
type PersonState = {
  vegOnly: boolean; savedLinks: string[]; hiddenEmployers: string[];
  removedLinks: string[]; tracker: Record<string, TrackerEntry>;
  customLocations: string[]; contactMarks: Record<string, ContactMark>;
  addedContacts: AddedContact[]; docSets: DocSet[];
  descOverrides: Record<string, string>;
};
const defaultPersonState = (person: PersonId): PersonState => ({
  vegOnly: person === "ankit", savedLinks: [], hiddenEmployers: [],
  removedLinks: [], tracker: {}, customLocations: [], contactMarks: {},
  addedContacts: [], docSets: [], descOverrides: {},
});
const stateKey = (person: PersonId) => `hub-jobs-v2-${person}`;
// Migrate the old thin-card state (interested/applied) once.
function loadPersonState(person: PersonId): PersonState {
  const base = loadJson(stateKey(person), defaultPersonState(person));
  try {
    const oldRaw = window.localStorage.getItem(`hub-jobs-v1-${person}`);
    if (oldRaw && Object.keys(base.tracker).length === 0) {
      const old = JSON.parse(oldRaw) as { vegOnly?: boolean; tracker?: Record<string, string> };
      if (typeof old.vegOnly === "boolean") base.vegOnly = old.vegOnly;
      for (const [link, v] of Object.entries(old.tracker ?? {})) {
        base.tracker[link] = {
          status: v === "applied" ? "applied" : "saved", date: "", notes: "",
          title: "", company: "", location: "", board: "",
        };
      }
    }
  } catch { /* old state unreadable — start clean */ }
  return { ...defaultPersonState(person), ...base };
}

type Company = { company?: string; name?: string; wave?: string; vegLabel?: string; products?: string; location?: string; website?: string; hiringEvidence?: string };
const COMPANIES = (companiesData as Company[]).filter(c => c && (c.company || c.name));
type Person = { name: string; company: string; title: string; linkedinUrl: string; wave?: string; priority?: number };
const PEOPLE = (peopleData as Person[]).filter(p => p && p.name && p.linkedinUrl);

// ─── Helpers (copied maths from the space) ───────────────────────────────
function fmtDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}
function sydneyDayIndex(d: Date): number {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney", year: "numeric", month: "numeric", day: "numeric",
  }).formatToParts(d);
  let y = 1970, m = 1, day = 1;
  for (const p of parts) {
    if (p.type === "year") y = Number(p.value);
    else if (p.type === "month") m = Number(p.value);
    else if (p.type === "day") day = Number(p.value);
  }
  return Math.floor(Date.UTC(y, m - 1, day) / 86400000);
}
function sydneyDaysAgo(iso: string): number {
  return sydneyDayIndex(new Date()) - sydneyDayIndex(new Date(iso));
}
function companyKey(name: string): string {
  const stop = new Set(["pty", "ltd", "limited", "inc", "australia", "australian", "au", "group", "the", "and", "co", "company"]);
  return name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").split(" ")
    .map(w => w.trim()).filter(w => w && !stop.has(w)).join(" ");
}
const yes = (v: unknown): boolean | null => {
  if (typeof v === "boolean") return v;
  const s = String(v ?? "").trim().toLowerCase();
  if (["yes", "true", "y", "1"].includes(s)) return true;
  if (["no", "false", "n", "0"].includes(s)) return false;
  return null;
};
const splitList = (v: string | undefined): string[] =>
  String(v ?? "").split(/\s*(?:\||\n|;)\s*/).map(s => s.trim()).filter(Boolean);

function sheetToJob(j: SheetJob): Job {
  const vegLabel = String(j.vegLabel ?? "").trim();
  const entry = yes(j.entryLevel);
  const expLevel = String(j.experienceLevel ?? "").trim().toLowerCase();
  const duty = Number(j.dutyScore);
  return {
    title: j.title, company: j.company, location: j.location, link: j.link,
    board: String(j.board ?? ""), postedDate: String(j.postedDate ?? ""),
    salary: String(j.salary ?? ""), vegLabel,
    vetassessTier: String(j.vetassessTier ?? ""),
    entryLevel: entry, agency: yes(j.agency) === true,
    dateFetched: String(j.dateFetched ?? j.dateAdded ?? ""),
    snippet: String(j.snippet ?? "").replace(/\\n/g, " ").replace(/\s+/g, " ").trim(), keyPoints: splitList(j.keyPoints).slice(0, 4),
    dutyScore: j.dutyScore !== undefined && j.dutyScore !== "" && !Number.isNaN(duty) ? duty : null,
    dutyLabel: String(j.dutyLabel ?? ""), dutyMatched: splitList(j.dutyMatched),
    vetassessLabel: String(j.vetassessLabel ?? ""), vetassessNote: String(j.vetassessNote ?? ""),
    vetassessDuties: splitList(j.vetassessDuties),
    sponsorship: String(j.sponsorship ?? ""), experienceReason: String(j.experienceReason ?? ""),
    meatReason: String(j.meatReason ?? ""),
    isVegFriendly: yes(j.isVegFriendly) === true || /^veg$/i.test(vegLabel),
    isMeatRelated: /non[-\s]?veg/i.test(vegLabel),
    hasFullDescription: yes(j.hasFullDescription),
    descriptionChars: Number(j.descriptionChars) || 0,
    descriptionFetchedAt: String(j.descriptionFetchedAt ?? ""),
    isExpired: yes(j.isExpired) === true,
    experienceLevel: expLevel === "entry" || expLevel === "experienced" ? expLevel
      : entry === true ? "entry" : entry === false ? "experienced" : "",
    fromSheet: true,
    rich: Boolean(j.snippet || j.keyPoints || j.dutyLabel || j.vetassessLabel),
  };
}

// Feed fallback (only when the shared sheet has no jobs): food-gated.
type FeedJob = { title: string; company: string; location: string; url: string; posted_date: string; snippet: string; source: string; fetched_at: string };
const FOOD_TITLE_RE = /\b(food|beverage|beverages|bakery|dairy|brewery|brewing|confectionery|chocolate|haccp|fsanz|fmcg|nutrition|juice|snacks?)\b/i;
const ROLE_TITLE_RE = /\b(quality|technologist|technical|laboratory|lab|qa|qc|npd|microbiolog\w*|chemist|scientist|manufacturing|production|safety)\b|product develop/i;
const FOOD_CONTEXT_RE = /\b(food|beverage|bakery|dairy|brewery|confectionery|chocolate|haccp|fsanz|fmcg|grocery|groceries|supermarket|nutrition|ingredients?|coles|woolworths|metcash|birch|parmalat|nestl\w*|suntory|koko)\b/i;
const EXCLUDE_TITLE_RE = /\b(hospitality|hotel|hotels|hilton|accor|marriott|hyatt|restaurant|chef|kitchen|barista|sales|designer|media|garment|liquor)\b|account manager|brand manager|territory manager|commercial analyst/i;
const NON_VEG_RE = /\b(meat|beef|pork|lamb|poultry|chicken|turkey|abattoir|slaughter|butcher|butchery|seafood|fish processing|smallgoods|ham|bacon|sausages?|salami|prosciutto)\b/i;
function isFoodRelevant(j: FeedJob): boolean {
  if (EXCLUDE_TITLE_RE.test(`${j.title} ${j.company}`)) return false;
  if (FOOD_TITLE_RE.test(j.title)) return true;
  return ROLE_TITLE_RE.test(j.title) && FOOD_CONTEXT_RE.test(`${j.company} ${j.snippet} ${j.source}`);
}
function feedToJob(j: FeedJob): Job {
  const meat = NON_VEG_RE.test(`${j.title} ${j.company} ${j.snippet}`);
  return {
    title: j.title, company: j.company, location: j.location, link: j.url,
    board: j.source, postedDate: j.posted_date, salary: "",
    vegLabel: meat ? "Non-veg" : "Unknown/mixed", vetassessTier: "",
    entryLevel: null, agency: false, dateFetched: j.fetched_at,
    snippet: j.snippet, keyPoints: [], dutyScore: null, dutyLabel: "",
    dutyMatched: [], vetassessLabel: "", vetassessNote: "", vetassessDuties: [],
    sponsorship: "", experienceReason: "", meatReason: meat ? "listing mentions meat/fish/poultry" : "",
    isVegFriendly: false, isMeatRelated: meat, hasFullDescription: false,
    descriptionChars: 0, descriptionFetchedAt: "", isExpired: false,
    experienceLevel: "", fromSheet: false, rich: false,
  };
}

// Location buckets, pinpointing the Australia-wide list client-side.
function locationBucket(loc: string): string[] {
  const l = loc.toLowerCase();
  const out: string[] = [];
  if (/sydney|parramatta|blacktown|penrith|bankstown|liverpool|hornsby|chatswood|macquarie|ryde|wetherill|smithfield|erskine|regents park|greenacre|huntingwood|north strathfield|warriewood|ingleburn|auburn|lidcombe|homebush|strathfield|epping|castle hill|norwest|baulkham|seven hills|girraween|prospect|minchinbury|eastern creek|marsden park|richmond nsw|hawkesbury|campbelltown|kogarah|hurstville|bondi|manly|newtown|surry|alexandria|mascot|botany/.test(l)) out.push("Sydney");
  if (/dubbo/.test(l)) out.push("Dubbo");
  if (/\borange\b/.test(l)) out.push("Orange");
  if (/tasmania|hobart|launceston|devonport|burnie|wesley vale|ulverstone/.test(l) || /\btas\b/.test(l)) out.push("Tasmania");
  if (/canberra|\bact\b/.test(l)) out.push("ACT");
  const isNSW = /\bnsw\b|new south wales/.test(l) || out.includes("Sydney") || out.includes("Dubbo") || out.includes("Orange");
  if (isNSW && !out.includes("Sydney") && !out.includes("Dubbo") && !out.includes("Orange")) out.push("Regional NSW");
  if ((/\bvic\b|victoria/.test(l)) && !/melbourne/.test(l)) out.push("Regional VIC");
  if ((/\bqld\b|queensland/.test(l)) && !/brisbane/.test(l)) out.push("Regional QLD");
  if ((/\bsa\b|south australia/.test(l)) && !/adelaide/.test(l)) out.push("Regional SA");
  if ((/\bwa\b|western australia/.test(l)) && !/perth/.test(l)) out.push("Regional WA");
  if (/\bnt\b|northern territory|darwin|alice springs/.test(l)) out.push("Regional NT");
  return out;
}
const INTERNSHIP_RE = /\b(intern|internship|internships|vacationer|graduate program|graduate programme|work placement|industrial placement)\b/i;
function isInternship(j: Job): boolean {
  return INTERNSHIP_RE.test(`${j.title} ${j.snippet}`);
}
function postedLabel(j: Job): string {
  if (!j.postedDate) return "No posted date in listing";
  const days = sydneyDaysAgo(j.postedDate);
  const ago = days <= 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
  return `${fmtDate(j.postedDate)} · ${ago}`;
}
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
function jdPack(j: Job, override?: string): string {
  if (override) return override;
  const parts = [
    `${j.title}${j.company ? ` — ${j.company}` : ""}`,
    j.location ? `Location: ${j.location}` : "",
    j.salary ? `Salary: ${j.salary}` : "",
    "",
    j.snippet || "(No summary saved yet — open the listing for the full ad.)",
  ];
  if (j.keyPoints.length) parts.push("", "Key requirements & responsibilities:", ...j.keyPoints.map(k => `- ${k}`));
  if (j.sponsorship) parts.push("", `Sponsorship: ${j.sponsorship}`);
  parts.push("", `Listing: ${j.link}`);
  if (j.hasFullDescription) parts.push("", "(Summary + key requirements copied from the hub. The full job description text is saved in Job Applications — copy it there for the complete ad.)");
  return parts.filter((p, i, a) => p !== "" || a[i - 1] !== "").join("\n");
}

// ─── Job card (exact space order) ─────────────────────────────────────────
function AgeBadge({ job }: { job: Job }) {
  if (!job.postedDate) {
    return (
      <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full border-2 border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[var(--dim)] sm:right-5 sm:top-5">
        <Clock size={12} aria-hidden="true" /> No posted date
      </span>
    );
  }
  const days = sydneyDaysAgo(job.postedDate);
  const text = days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days}d ago`;
  const cls = days >= 30
    ? "bg-[#fff3b0] text-[#7a5a00] border-2 border-[#e0a800] shadow-[0_2px_0_#e0a800]"
    : days >= 7
      ? "bg-[#1cb0f6] text-white shadow-[0_2px_0_#1899d6]"
      : "bg-[#58cc02] text-white shadow-[0_2px_0_#46a302]";
  return (
    <span className={`absolute right-4 top-4 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide sm:right-5 sm:top-5 ${cls}`}>
      <Clock size={12} aria-hidden="true" /> {text}
    </span>
  );
}
function MetaRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <span className="mt-[3px] shrink-0 text-[#1899d6]" aria-hidden="true">{icon}</span>
      <span className="w-[76px] shrink-0 pt-[2px] text-[11px] font-black uppercase tracking-[0.06em] text-[var(--dim)]">{label}</span>
      <span className="min-w-0 font-bold leading-snug">{children}</span>
    </div>
  );
}

type CardCtx = {
  person: PersonId;
  state: PersonState;
  update: (next: PersonState) => void;
  onNotice: (msg: string) => void;
  onGoTracker: () => void;
  onGoDocuments: () => void;
  newGradRole: boolean;
  syncStatus: (job: Job, status: Status | "") => void;
};

function PeoplePanel({ job, ctx }: { job: Job; ctx: CardCtx }) {
  const key = companyKey(job.company);
  const { people: emailPeople } = usePeopleEmails();
  const bundled = PEOPLE.filter(p => companyKey(p.company) === key
    && (ctx.person === "priya" || !/priya/i.test(String(p.wave ?? ""))));
  // General contacts (email but no LinkedIn) only exist in the PIN sync.
  const general = emailPeople
    .filter(p => companyKey(p.company) === key
      && (ctx.person === "priya" || !/priya/i.test(String(p.wave ?? "")))
      && !bundled.some(b => findPersonEmail([p], b) === p))
    .map(p => ({ name: p.name, company: p.company, title: p.title, linkedinUrl: p.linkedinUrl, wave: p.wave }));
  const people = [...bundled, ...general];
  const added = ctx.state.addedContacts.filter(c => companyKey(c.company) === key);
  const mark = (markKey: string, field: "emailed" | "replied", value: boolean) => {
    const marks = { ...ctx.state.contactMarks };
    marks[markKey] = { ...(marks[markKey] ?? {}), [field]: value };
    ctx.update({ ...ctx.state, contactMarks: marks });
  };
  return (
    <div className="mt-4 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] p-4">
      <h3 className="font-display flex items-center gap-2 text-base">
        <Users size={18} className="text-[#a259c6]" aria-hidden="true" /> People at {job.company}
      </h3>
      {people.length === 0 && added.length === 0 ? (
        <>
          <p className="mt-2 text-sm font-bold text-[var(--dim)]">
            No saved people for this company yet. The shared list has {PEOPLE.length} people across target companies — this one is not among them yet.
          </p>
          <a className={`${btnGhost} mt-3`} target="_blank" rel="noreferrer"
            href={`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${job.company} quality`)}`}>
            <Linkedin size={15} /> Find people on LinkedIn
          </a>
        </>
      ) : (
        <ul className="mt-3 space-y-3">
          {people.map(p => {
            const markKey = p.linkedinUrl || nameCompanyKey(p.name, p.company);
            return (
              <li key={markKey} className="rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-3.5">
                <p className="font-display text-[15px] leading-tight">{p.name}</p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--dim)]">{p.title} · {p.company}</p>
                {p.linkedinUrl && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <a href={p.linkedinUrl} target="_blank" rel="noreferrer" className={btnGhost} aria-label={`${p.name} on LinkedIn`}>
                      <Linkedin size={15} /> LinkedIn
                    </a>
                  </div>
                )}
                <ContactEmail contact={p} person={ctx.person}
                  localMark={ctx.state.contactMarks[markKey]}
                  onToggle={(field, value) => mark(markKey, field, value)} />
              </li>
            );
          })}
          {added.map((c, i) => (
            <li key={`added-${i}`} className="rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-3.5">
              <p className="font-display text-[15px] leading-tight">{c.name}</p>
              <p className="mt-0.5 text-sm font-semibold text-[var(--dim)]">{[c.title, c.company, c.location].filter(Boolean).join(" · ")}</p>
              {c.linkedinUrl && (
                <a href={c.linkedinUrl} target="_blank" rel="noreferrer" className={`${btnGhost} mt-2`} aria-label={`${c.name} on LinkedIn`}>
                  <Linkedin size={15} /> LinkedIn
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs font-semibold text-[var(--dim)]">
        Email addresses appear here only after you enter the sync PIN in Settings. They are never in the public page code.
      </p>
    </div>
  );
}

function JobCard({ job: j, ctx }: { job: Job; ctx: CardCtx }) {
  const [copied, setCopied] = useState(false);
  const [descOpen, setDescOpen] = useState(false);
  const [descEditing, setDescEditing] = useState(false);
  const [descText, setDescText] = useState("");
  const [peopleOpen, setPeopleOpen] = useState(false);
  const tracked = ctx.state.tracker[j.link];
  const saved = ctx.state.savedLinks.includes(j.link);
  const override = ctx.state.descOverrides[j.link];
  const hasText = Boolean(override);
  const vetLabel = j.vetassessLabel || j.vetassessTier;
  const vetTier = /eligible/i.test(vetLabel) && !/borderline|unlikely/i.test(vetLabel) ? "eligible"
    : /borderline/i.test(vetLabel) ? "borderline" : "other";
  const vetEvidenced = j.vetassessDuties.length > 0;

  const setTracker = (status: Status, notice: string) => {
    const tracker = { ...ctx.state.tracker };
    tracker[j.link] = {
      status, date: status === "applied" ? (tracked?.date || todayKey()) : (tracked?.date ?? ""),
      notes: tracked?.notes ?? "", title: j.title, company: j.company,
      location: j.location, board: j.board,
    };
    ctx.update({ ...ctx.state, tracker });
    ctx.syncStatus(j, status);
    ctx.onNotice(notice);
  };
  const copyDesc = async () => {
    const ok = await copyText(jdPack(j, override));
    if (ok) {
      setCopied(true);
      ctx.onNotice(hasText
        ? `Full job description for “${j.title}” copied — paste it wherever you work with Muse.`
        : `Job summary for “${j.title}” copied (summary, key requirements and listing link). The full description text lives in Job Applications — copy it there for the complete ad.`);
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      ctx.onNotice("Copy did not work in this browser — open “Read description” on the job and copy the text from there.");
    }
  };
  const createDocs = async () => {
    const pack = jdPack(j, override);
    await copyText(pack);
    const docSets = [{
      id: `${Date.now()}`, title: j.title, company: j.company, link: j.link,
      createdAt: todayKey(), pack,
    }, ...ctx.state.docSets.filter(d => d.link !== j.link)];
    ctx.update({ ...ctx.state, docSets });
    ctx.onNotice(
      `Ready to generate for “${j.title}”: the job pack is copied and saved under Documents. ` +
      `Resume + cover generation itself runs in Job Applications (it writes from your saved profile there) — open it, pick this job, and tap Create resume + cover with Muse. ` +
      (j.hasFullDescription
        ? "The full description is on file there, so tailoring reads the whole ad."
        : "Only the summary is on file so far — fetch or paste the full description there first for closer tailoring."));
    ctx.onGoDocuments();
  };

  return (
    <article aria-label={`Job: ${j.title}`} className="card-duo card-duo-hover relative p-5 sm:p-6">
      <AgeBadge job={j} />
      <h2 className="font-display pr-28 text-[22px] leading-tight">{j.title}</h2>
      <p className="mt-1 flex items-center gap-1.5 pr-28 text-[15px] font-extrabold">
        <span className="shrink-0 text-[#1899d6]" aria-hidden="true"><Building2 size={16} /></span>
        {j.company
          ? <span>{j.company}{j.agency && <span className="font-bold text-[var(--dim)]"> (agency)</span>}</span>
          : <span className="text-[var(--dim)]">Company not stated in listing</span>}
      </p>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {!j.isExpired && j.postedDate && sydneyDaysAgo(j.postedDate) >= 0 && sydneyDaysAgo(j.postedDate) < 7 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ffc800] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[#7a5a00] shadow-[0_2px_0_#e0a800]"><Zap size={12} aria-hidden="true" /> New this week</span>
        )}
        {j.isExpired && (
          <span className="rounded-full bg-[#ff4b4b] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-white shadow-[0_2px_0_#d33131]">Expired — closing date in the listing has passed</span>
        )}
        {j.experienceLevel === "entry" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#58cc02] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-white shadow-[0_2px_0_#46a302]"><Check size={12} aria-hidden="true" /> Entry level — no experience needed</span>
        ) : j.experienceLevel === "experienced" ? (
          <span className="rounded-full bg-[#1cb0f6] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-white shadow-[0_2px_0_#1899d6]">Experience required — show internships</span>
        ) : null}
        {j.hasFullDescription === true || hasText ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#58cc02] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-white shadow-[0_2px_0_#46a302]"><Check size={12} aria-hidden="true" /> Full description saved</span>
        ) : j.hasFullDescription === false ? (
          <span className="rounded-full border-2 border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wide">Snippet only</span>
        ) : null}
        {j.isVegFriendly && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#a6e07a] bg-[#d7ffb8] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[#2f6b00]"><Leaf size={12} aria-hidden="true" /> Vegetarian-friendly sector</span>
        )}
        {j.dutyScore !== null && (
          <span title={j.dutyMatched.length ? `Matches: ${j.dutyMatched.join(", ")}` : "No food-technologist duties found in the full description"}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${j.dutyScore >= 3 ? "bg-[#58cc02] text-white shadow-[0_2px_0_#46a302]" : j.dutyScore >= 1 ? "border border-[#e0a800] bg-[#fff3b0] text-[#7a5a00]" : "border border-[#ff9d9d] bg-[#ffe0e0] text-[#8a1f1f]"}`}>
            <ListChecks size={12} aria-hidden="true" /> {j.dutyLabel || "Duty match"} · {j.dutyScore}/8{j.dutyScore === 0 ? " — may not count for skill assessment" : ""}
          </span>
        )}
        {vetLabel && (
          <span title={j.vetassessNote}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${vetTier === "eligible" ? "bg-[#58cc02] text-white shadow-[0_2px_0_#46a302]" : vetTier === "borderline" && vetEvidenced ? "border border-[#e0a800] bg-[#fff3b0] text-[#7a5a00]" : vetTier === "borderline" ? "border border-[#ff9d9d] bg-[#ffe0e0] text-[#8a1f1f]" : "border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--dim)]"}`}>
            <Shield size={12} aria-hidden="true" /> VETASSESS · {vetLabel}
          </span>
        )}
        {j.isMeatRelated && (
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-semibold">Meat / seafood{j.meatReason ? ` — ${j.meatReason}` : ""}</span>
        )}
        {/tasmania|hobart|launceston/i.test(j.location) && <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-semibold">Tasmania</span>}
        {/dubbo/i.test(j.location) && <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-semibold">Dubbo — regional NSW</span>}
        {/orange/i.test(j.location) && <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-semibold">Orange — regional NSW</span>}
        {tracked && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#ffe066] bg-[#fff3b0] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[#7a5a00]"><Trophy size={12} aria-hidden="true" /> In tracker · {STATUS_LABEL[tracked.status] ?? tracked.status}</span>
        )}
      </div>
      {j.experienceReason && <p className="mt-1.5 text-xs text-[var(--dim)]">{j.experienceReason}</p>}
      {j.vetassessDuties.length > 0 && (
        <p className="mt-1 text-xs font-bold text-[var(--dim)]">Standard-setting duties in this ad: {j.vetassessDuties.join(" · ")}</p>
      )}
      {vetTier === "borderline" && !vetEvidenced && j.vetassessNote && (
        <p className="mt-1 text-xs font-bold text-[#8a1f1f] dark:text-[#ffb3b3]">{j.vetassessNote}</p>
      )}
      <div className="mt-3 space-y-1.5 border-t-2 border-dashed border-[var(--border)] pt-3">
        {j.salary && <MetaRow icon={<Banknote size={16} />} label="Salary">{j.salary}</MetaRow>}
        <MetaRow icon={<MapPin size={16} />} label="Location">{j.location || "Location not stated in listing"}</MetaRow>
        <MetaRow icon={<Briefcase size={16} />} label="Board">{j.board || "Not stated"}</MetaRow>
        <MetaRow icon={<Calendar size={16} />} label="Posted">{postedLabel(j)}</MetaRow>
      </div>
      {j.snippet && <p className="mt-2.5 line-clamp-3 text-sm text-[var(--dim)]">{j.snippet}</p>}
      {j.keyPoints.length > 0 && (
        <div className="mt-3">
          <p className="flex items-center gap-1.5 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]"><ListChecks size={15} aria-hidden="true" /> Key requirements &amp; responsibilities</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm font-semibold leading-snug">
            {j.keyPoints.map((k, i) => <li key={i}>{k}</li>)}
          </ul>
        </div>
      )}
      {j.sponsorship && (
        <p className="mt-3 flex items-start gap-2 text-sm font-bold">
          <span className="mt-0.5 shrink-0 text-[#1cb0f6]" aria-hidden="true"><Globe size={16} /></span>
          <span><span className="text-[var(--dim)]">Sponsorship: </span>{j.sponsorship}</span>
        </p>
      )}
      {hasText ? (
        <p className="mt-1.5 text-xs text-[var(--dim)]">Full description saved on this phone ({(override ?? "").length.toLocaleString()} chars)</p>
      ) : j.hasFullDescription ? (
        <p className="mt-1.5 text-xs text-[var(--dim)]">
          Full description on file in Job Applications{j.descriptionChars ? ` (${j.descriptionChars.toLocaleString()} chars${j.descriptionFetchedAt ? ` · ${fmtDate(j.descriptionFetchedAt)}` : ""})` : ""}
        </p>
      ) : j.hasFullDescription === false ? (
        <p className="mt-1.5 text-xs text-[var(--dim)]">Snippet only — fetch the full description to tailor documents.</p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={j.link} target="_blank" rel="noreferrer" className="btn-duo-blue" aria-label={`View job listing: ${j.title}`}>
          <ExternalLink size={16} aria-hidden="true" /> View job listing
        </a>
        <button type="button" className={btnGhost} onClick={() => void copyDesc()}>
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied ? "Copied" : "Copy job description"}
        </button>
        <button type="button" className={btnPrimary} onClick={() => void createDocs()}>
          <Sparkles size={16} aria-hidden="true" /> {j.experienceLevel === "experienced" || !ctx.newGradRole
            ? "Create resume + cover with Muse (with internships)" : "Create resume + cover with Muse"}
        </button>
        {tracked && tracked.status !== "saved" ? (
          <button type="button" className={btnGhost} onClick={ctx.onGoTracker}>
            <Check size={16} aria-hidden="true" /> {STATUS_LABEL[tracked.status] ?? tracked.status} — in your tracker
          </button>
        ) : (
          <button type="button" className={btnGhost}
            onClick={() => setTracker("applied", `“${j.title}” marked as applied today — it is in your Tracker, where you can move it to Interview when you hear back.`)}>
            <Check size={16} aria-hidden="true" /> Mark as applied
          </button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {!hasText && j.hasFullDescription === false && (
          <button type="button" className={btnGhost}
            onClick={() => ctx.onNotice(`Fetching the full description runs in Job Applications — open this job there and tap Fetch full description, or open the listing and paste the ad here with Paste full description.`)}>
            <RefreshCw size={15} aria-hidden="true" /> Fetch full description
          </button>
        )}
        {(hasText || j.snippet || j.keyPoints.length > 0) && (
          <button type="button" className={btnGhost} aria-expanded={descOpen} onClick={() => setDescOpen(!descOpen)}>
            <Eye size={15} aria-hidden="true" /> {descOpen ? "Hide description" : hasText ? "Read full description" : "Read description"}
          </button>
        )}
        <button type="button" className={btnGhost} aria-expanded={descEditing}
          onClick={() => { if (!descEditing) setDescText(override ?? ""); setDescEditing(!descEditing); }}>
          <Pencil size={15} aria-hidden="true" /> {hasText ? "Edit description" : "Paste full description"}
        </button>
        {j.company && (
          <button type="button" className={btnGhost} aria-expanded={peopleOpen} onClick={() => setPeopleOpen(!peopleOpen)}>
            <Users size={15} aria-hidden="true" /> {peopleOpen ? "Hide people" : "Find people to email"}
          </button>
        )}
        {!tracked && (
          <button type="button" className={btnGhost} onClick={() => setTracker("saved", "Added to your tracker.")}>
            <Bookmark size={15} aria-hidden="true" /> Track
          </button>
        )}
        {j.company && !ctx.state.hiddenEmployers.some(h => h.toLowerCase() === j.company.toLowerCase()) && (
          <button type="button" className={btnGhost}
            onClick={() => {
              ctx.update({ ...ctx.state, hiddenEmployers: [...ctx.state.hiddenEmployers, j.company] });
              ctx.onNotice(`“${j.company}” added to your hidden employers — its jobs are now hidden whenever Vegetarian-friendly only is on. Unhide it any time in Filters.`);
            }}>
            <Leaf size={15} aria-hidden="true" /> Not vegetarian — hide this employer
          </button>
        )}
        <button type="button" className={btnGhost} aria-pressed={saved}
          onClick={() => ctx.update({
            ...ctx.state,
            savedLinks: saved ? ctx.state.savedLinks.filter(l => l !== j.link) : [...ctx.state.savedLinks, j.link],
          })}>
          {saved ? <Check size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />} {saved ? "Saved" : "Save"}
        </button>
        <button type="button" className={btnGhost} aria-label={`Remove ${j.title}`}
          onClick={() => {
            ctx.update({ ...ctx.state, removedLinks: [...ctx.state.removedLinks, j.link] });
            ctx.onNotice(`“${j.title}” removed from your list on this phone. The shared list still has it for the other person.`);
          }}>
          <Trash2 size={15} aria-hidden="true" /> Remove
        </button>
      </div>
      {descOpen && (
        <div className="mt-4">
          <h3 className="font-display text-base">{hasText ? "Full job description" : "Job description summary"}</h3>
          <pre className="mt-1 max-h-96 overflow-y-auto whitespace-pre-wrap rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] p-4 text-sm leading-relaxed">{jdPack(j, override)}</pre>
          {!hasText && j.hasFullDescription && (
            <p className="mt-1.5 text-xs font-semibold text-[var(--dim)]">This is the summary saved in the hub. The complete ad text is on file in Job Applications.</p>
          )}
        </div>
      )}
      {peopleOpen && <PeoplePanel job={j} ctx={ctx} />}
      {descEditing && (
        <div className="mt-4 space-y-2">
          <label htmlFor={`desc-edit-${j.link}`} className={labelCls}>
            Full job description — paste the complete ad text (responsibilities, requirements, about the company)
          </label>
          <textarea id={`desc-edit-${j.link}`} className={inputCls} rows={10} value={descText}
            onChange={e => setDescText(e.target.value)} placeholder="Paste the full job advertisement here…" />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} disabled={!descText.trim()}
              onClick={() => {
                ctx.update({ ...ctx.state, descOverrides: { ...ctx.state.descOverrides, [j.link]: descText.trim() } });
                setDescEditing(false);
                ctx.onNotice("Full description saved on this phone. Copy job description now copies the complete ad.");
              }}>
              Save full description
            </button>
            <button type="button" className={btnGhost} onClick={() => setDescEditing(false)}>Cancel</button>
          </div>
        </div>
      )}
    </article>
  );
}

// ─── Agencies (menu-only, as in the space) ───────────────────────────────
function AgenciesView() {
  return (
    <section className="pt-2">
      <div className="card-duo p-5 sm:p-6">
        <h2 className="font-display text-[24px] leading-tight"><span className="mr-2 inline-flex align-[-3px] text-[#1cb0f6]" aria-hidden="true"><FlaskConical size={24} /></span>Recruitment agencies</h2>
      </div>
      <div className="mt-4 space-y-4">
        {AGENCIES.map(a => (
          <article key={a.name} className="card-duo card-duo-hover p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-[20px] leading-tight">{a.name}</h3>
              {a.badge && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#fff3b0] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[#7a5a00] shadow-[0_2px_0_#e0a800]"><Star size={12} aria-hidden="true" />{a.badge}</span>
              )}
            </div>
            <p className="mt-1.5 text-sm font-semibold leading-relaxed text-[var(--dim)]">{a.line}</p>
            {a.warning && (
              <p className="mt-2 flex items-start gap-2 rounded-2xl border-2 border-[#ffc800] bg-[#fff9db] px-4 py-3 text-sm font-bold dark:bg-[var(--surface-alt)]">
                <span className="mt-0.5 shrink-0 text-[#b38600]" aria-hidden="true"><TriangleAlert size={17} /></span><span>{a.warning}</span>
              </p>
            )}
            <div className="mt-3">
              <a href={a.url} target="_blank" rel="noreferrer" className="btn-duo-blue">
                {a.warning ? "Open the page (check it loads)" : `Register / see roles at ${a.name}`} <ExternalLink size={16} aria-hidden="true" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

// ─── Custom locations (filter sheet + profile) ───────────────────────────
function CustomLocationsManager({ ctx }: { ctx: CardCtx }) {
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const added = ctx.state.customLocations;
  const suggestions = ["Wagga Wagga", "Geelong", "Toowoomba", "Launceston", "Ballarat", "Bendigo", "Newcastle", "Wollongong", "Albury", "Shepparton", "Mildura", "Coffs Harbour"]
    .filter(s => !added.some(a => a.toLowerCase() === s.toLowerCase()))
    .filter(s => !draft.trim() || s.toLowerCase().includes(draft.trim().toLowerCase()));
  const add = (name: string) => {
    const n = name.trim();
    if (!n) return;
    if (!added.some(a => a.toLowerCase() === n.toLowerCase())) {
      ctx.update({ ...ctx.state, customLocations: [...added, n] });
    }
    setDraft("");
    setNotice(`${n} added.`);
  };
  return (
    <div>
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); add(draft); }}>
        <div className="min-w-0 flex-1">
          <label htmlFor="custom-location-input" className="sr-only">Search for a town or region to add</label>
          <input id="custom-location-input" className={inputCls} value={draft}
            onChange={e => setDraft(e.target.value)}
            placeholder="Type a town — e.g. Wagga Wagga, Geelong, Toowoomba, Launceston…" autoComplete="off" />
        </div>
        <button type="submit" className={btnPrimary} disabled={!draft.trim()}>Add</button>
      </form>
      {suggestions.length > 0 && (
        <div className="mt-2.5">
          <p className="text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Suggestions — tap to add</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {suggestions.map(s => (
              <button key={s} type="button" className="pill-unselected" onClick={() => add(s)}>+ {s}</button>
            ))}
          </div>
        </div>
      )}
      {added.length > 0 && (
        <div className="mt-3">
          <p className="text-[12px] font-black uppercase tracking-[0.08em] text-[#46a302]">Your added locations</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {added.map(loc => (
              <span key={loc} className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#a6e07a] bg-[#d7ffb8] py-1.5 pl-3.5 pr-1.5 text-[13px] font-extrabold text-[#2f6b00]">
                <MapPin size={14} aria-hidden="true" /> {loc}
                <button type="button" aria-label={`Remove ${loc}`}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/70 text-sm font-black text-[#2f6b00]"
                  onClick={() => ctx.update({ ...ctx.state, customLocations: added.filter(a => a !== loc) })}>×</button>
              </span>
            ))}
          </div>
        </div>
      )}
      {notice && <p role="status" className="mt-2 text-sm font-bold text-[#2f6b00] dark:text-[var(--text)]">{notice}</p>}
    </div>
  );
}

// ─── Add a job by hand (real addJob sync) ────────────────────────────────
function AddJobForm({ onAdd }: { onAdd: (job: { title: string; company: string; location: string; link: string; snippet: string }) => void }) {
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [url, setUrl] = useState("");
  const [desc, setDesc] = useState("");
  const [error, setError] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setError("Give the job a title."); return; }
    if (!url.trim()) { setError("Add the listing link so you both can open it."); return; }
    setError("");
    onAdd({ title: title.trim(), company: company.trim(), location: location.trim(), link: url.trim(), snippet: desc.trim() });
  };
  return (
    <form onSubmit={submit} className="card-duo mt-4 space-y-4 p-5">
      <p className="font-display text-xl"><span className="mr-1.5 inline-flex align-[-3px] text-[#46a302]" aria-hidden="true"><Plus size={20} /></span>Add a job by hand</p>
      <div>
        <label htmlFor="aj-title" className={labelCls}>Job title *</label>
        <input id="aj-title" className={inputCls} value={title} onChange={e => setTitle(e.target.value)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="aj-company" className={labelCls}>Company</label>
          <input id="aj-company" className={inputCls} value={company} onChange={e => setCompany(e.target.value)} />
        </div>
        <div>
          <label htmlFor="aj-location" className={labelCls}>Location</label>
          <input id="aj-location" className={inputCls} value={location} onChange={e => setLocation(e.target.value)} />
        </div>
      </div>
      <div>
        <label htmlFor="aj-url" className={labelCls}>Listing link</label>
        <input id="aj-url" className={inputCls} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://…" />
      </div>
      <div>
        <label htmlFor="aj-desc" className={labelCls}>Full job description (paste the whole ad — the generator tailors to this)</label>
        <textarea id="aj-desc" className={inputCls} rows={8} value={desc} onChange={e => setDesc(e.target.value)}
          placeholder="Paste the complete advertisement: about the role, responsibilities, requirements…" />
      </div>
      {error && <p className="text-sm font-medium">{error}</p>}
      <button type="submit" className={btnPrimary}>Add job</button>
      <p className="text-xs font-semibold text-[var(--dim)]">It goes on the shared list so you both see it.</p>
    </form>
  );
}

// ─── My profile (exact 18 fields, this phone only) ───────────────────────
const PROFILE_FIELDS: { key: string; label: string; hint?: string; rows?: number }[] = [
  { key: "fullName", label: "Full name" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "location", label: "Location", hint: "e.g. Sydney NSW" },
  { key: "headline", label: "Headline", hint: "e.g. Food Science graduate — product development & laboratory research" },
  { key: "targetRoles", label: "Target roles (comma-separated — drives the job fetch)", hint: "e.g. Product Development Technologist, Food Technologist, QA Officer" },
  { key: "targetLocations", label: "Target locations (comma-separated — includes regional & Tasmania)", hint: "e.g. Sydney NSW, Dubbo NSW, Orange NSW, Tasmania — the fetch searches each one, plus every town you add in “Your locations” below" },
  { key: "industryFocus", label: "Industry focus — vegetarian-friendly sectors you want", rows: 3, hint: "Brewery, bakery & biscuits/cookies, juice & beverages, plant-based, snacks, confectionery etc. The fetch prioritises these." },
  { key: "excludedIndustries", label: "Excluded industries — you do not want to work in these", rows: 3, hint: "Meat, beef, chicken, pork, lamb, fish, seafood, poultry, abattoir & meat processing are hidden when Vegetarian-friendly only is on, and skipped on fetch." },
  { key: "summary", label: "Professional summary", rows: 4, hint: "3–4 lines: who you are, your strongest evidence, what you want next." },
  { key: "experience", label: "Experience", rows: 8, hint: "One role per block: title, organisation, dates, and bullet achievements with numbers where you have them (results, %, p-values, instruments)." },
  { key: "education", label: "Education", rows: 5, hint: "Degree, university, years, GPA and standout results — e.g. MSc Food Science, Your University, GPA X.X/7.0." },
  { key: "skills", label: "Skills", rows: 3, hint: "Comma-separated: instruments, methods, software, standards (HACCP, GMP, FSANZ…)." },
  { key: "certifications", label: "Certifications & tests", rows: 2, hint: "e.g. English test results, food safety certificates, licences." },
  { key: "languages", label: "Languages" },
  { key: "referees", label: "Referees", rows: 5, hint: "Short form goes on resumes: name, title, university, phone, email." },
  { key: "linkedinUrl", label: "LinkedIn URL" },
  { key: "portfolioUrl", label: "Portfolio / other URL" },
];

function SettingsCard({ icon, color, title, children }: { icon: ReactNode; color: string; title: string; children: ReactNode }) {
  return (
    <div className="card-duo card-duo-hover mt-6 p-5 sm:p-6">
      <h2 className="font-display text-[22px]"><span className="mr-2 inline-flex align-[-3px]" style={{ color }} aria-hidden="true">{icon}</span>{title}</h2>
      <div className="mt-2 text-sm font-semibold leading-relaxed text-[var(--dim)]">{children}</div>
    </div>
  );
}

function ProfileView({ ctx, onRefreshSync }: { ctx: CardCtx; onRefreshSync: () => void }) {
  const key = `hub-profile-v1-${ctx.person}`;
  const [form, setForm] = useState<Record<string, string>>(() => loadJson(key, {} as Record<string, string>));
  const [notice, setNotice] = useState("");
  const [savedAt, setSavedAt] = useState("");
  useEffect(() => { setForm(loadJson(key, {} as Record<string, string>)); setNotice(""); }, [key]);
  const completeness = Math.round(
    (PROFILE_FIELDS.filter(f => (form[f.key] ?? "").trim().length > 0).length / PROFILE_FIELDS.length) * 100,
  );
  return (
    <section className="pt-2">
      <div className="card-duo card-duo-hover p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[26px]"><span className="mr-2 inline-flex align-[-3px] text-[#1cb0f6]" aria-hidden="true"><User size={25} /></span>Your complete profile</h2>
          <span className="text-sm font-semibold">{completeness}% complete</span>
        </div>
        <div className="mt-3 h-4 overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface-alt)]"
          role="progressbar" aria-valuenow={completeness} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completeness">
          <div className="h-full rounded-full bg-[#58cc02] shadow-[inset_0_2px_0_rgba(255,255,255,0.35)] transition-all duration-500" style={{ width: `${completeness}%` }} />
        </div>
        <p className="mt-2 text-xs font-semibold text-[var(--dim)]">
          {ctx.person === "ankit" ? "Ankit" : "Priya"}&rsquo;s profile, saved only on this phone. It is never put on the shared list or the public page.
        </p>
      </div>
      <form className="mt-4 space-y-4" onSubmit={e => {
        e.preventDefault();
        saveJson(key, form);
        setSavedAt(todayKey());
        setNotice("Profile saved on this phone. Keep the same profile in Job Applications — document generation there writes from that copy.");
      }}>
        {PROFILE_FIELDS.map(f => (
          <div key={f.key}>
            <label htmlFor={`pf-${f.key}`} className={labelCls}>{f.label}</label>
            {f.rows ? (
              <textarea id={`pf-${f.key}`} className={inputCls} rows={f.rows}
                value={form[f.key] ?? ""} onChange={e => setForm({ ...form, [f.key]: e.target.value })} />
            ) : (
              <input id={`pf-${f.key}`} className={inputCls}
                value={form[f.key] ?? ""} onChange={e => setForm({ ...form, [f.key]: e.target.value })} />
            )}
            {f.hint && <p className="mt-1 text-xs text-[var(--dim)]">{f.hint}</p>}
          </div>
        ))}
        {notice && <p role="status" className="rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold text-[#0b5a82] dark:text-[var(--text)]">{notice}</p>}
        <button type="submit" className={btnPrimary}>Save profile</button>
        {savedAt && <p className="text-xs text-[var(--dim)]">Last saved {fmtDate(savedAt)}</p>}
      </form>

      <SettingsCard icon={<KeyRound size={22} />} color="#b38600" title="Adzuna settings">
        <p><strong>Adzuna: needs free key.</strong> The key is managed in Job Applications → My profile → Adzuna settings, where the fetch runs. This hub does not store keys, so there is nothing to paste here — the status here is honestly “managed in Job Applications”, not connected in the hub.</p>
      </SettingsCard>
      <SettingsCard icon={<Globe size={22} />} color="#1cb0f6" title="LinkedIn proxy">
        <p>The LinkedIn proxy is managed in Job Applications, where the LinkedIn fetch runs. The hub never stores proxy addresses or keys. Status in the hub: not connected — nothing to set up here.</p>
      </SettingsCard>
      <SettingsCard icon={<Zap size={22} />} color="#a855f7" title="Apify — LinkedIn via actor">
        <p>Apify runs from Job Applications on its daily schedule. The hub does not hold Apify keys or start actor runs. Status in the hub: not connected — results arrive through the shared job list.</p>
      </SettingsCard>
      <SettingsCard icon={<Users size={22} />} color="#0f766e" title="Apollo — find people to email">
        <p>Apollo searching and email reveals run in Job Applications. The hub never holds Apollo keys. Saved contact emails show in Companies and on job cards after you enter the sync PIN in Settings below — they load from the private sheet with the PIN and are never in the public page code.</p>
      </SettingsCard>

      <div className="card-duo card-duo-hover mt-6 p-5 sm:p-6">
        <h2 className="font-display text-[22px]"><span className="mr-2 inline-flex align-[-3px] text-[#46a302]" aria-hidden="true"><MapPin size={22} /></span>Your locations — search &amp; add towns</h2>
        <div className="mt-2"><CustomLocationsManager ctx={ctx} /></div>
      </div>
      <div className="mt-6"><SyncSettings onRefresh={onRefreshSync} /></div>
    </section>
  );
}

// ─── Companies & contacts ────────────────────────────────────────────────
function CompaniesView({ ctx, jobs }: { ctx: CardCtx; jobs: Job[] }) {
  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState("All");
  const [showAdd, setShowAdd] = useState(false);
  const [shownGroups, setShownGroups] = useState(15);
  const [form, setForm] = useState<AddedContact>({ name: "", company: "", title: "", location: "", linkedinUrl: "" });
  const [notice, setNotice] = useState("");

  const { people: emailPeople } = usePeopleEmails();
  const visiblePeople = useMemo(() => {
    const bundled = PEOPLE.filter(p =>
      (ctx.person === "priya" || !/priya/i.test(String(p.wave ?? ""))));
    // General contacts (email but no LinkedIn) only exist in the PIN sync.
    const general = emailPeople
      .filter(p => (ctx.person === "priya" || !/priya/i.test(String(p.wave ?? "")))
        && !bundled.some(b => findPersonEmail([p], b) === p))
      .map(p => ({ name: p.name, company: p.company, title: p.title, linkedinUrl: p.linkedinUrl, wave: p.wave }));
    return [...bundled, ...general];
  }, [ctx.person, emailPeople]);
  const q = search.trim().toLowerCase();
  const companyByKey = useMemo(() => {
    const m = new Map<string, Company>();
    for (const c of COMPANIES) m.set(companyKey(c.company ?? c.name ?? ""), c);
    return m;
  }, []);
  const groups = useMemo(() => {
    const m = new Map<string, { name: string; people: Person[] }>();
    for (const p of visiblePeople) {
      if (companyFilter !== "All" && companyKey(p.company) !== companyKey(companyFilter)) continue;
      if (q && !`${p.name} ${p.title} ${p.company}`.toLowerCase().includes(q)) continue;
      const k = companyKey(p.company);
      const g = m.get(k) ?? { name: p.company, people: [] };
      g.people.push(p);
      m.set(k, g);
    }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [visiblePeople, companyFilter, q]);
  const peopleCompanyKeys = useMemo(() => new Set(visiblePeople.map(p => companyKey(p.company))), [visiblePeople]);
  const noPeopleCompanies = useMemo(() => COMPANIES.filter(c => {
    const name = c.company ?? c.name ?? "";
    if (peopleCompanyKeys.has(companyKey(name))) return false;
    if (ctx.person === "ankit" && /non-veg/i.test(c.vegLabel ?? "")) return false;
    if (companyFilter !== "All" && companyKey(name) !== companyKey(companyFilter)) return false;
    return !q || `${name} ${c.location ?? ""} ${c.products ?? ""}`.toLowerCase().includes(q);
  }).sort((a, b) => (a.company ?? "").localeCompare(b.company ?? "")), [peopleCompanyKeys, ctx.person, companyFilter, q]);
  const jobCountByKey = useMemo(() => {
    const m = new Map<string, number>();
    for (const j of jobs) if (j.company) m.set(companyKey(j.company), (m.get(companyKey(j.company)) ?? 0) + 1);
    return m;
  }, [jobs]);
  const mark = (markKey: string, field: "emailed" | "replied", value: boolean) => {
    const marks = { ...ctx.state.contactMarks };
    marks[markKey] = { ...(marks[markKey] ?? {}), [field]: value };
    ctx.update({ ...ctx.state, contactMarks: marks });
  };
  const companyNames = useMemo(() =>
    [...new Set([...COMPANIES.map(c => c.company ?? c.name ?? ""), ...visiblePeople.map(p => p.company)])]
      .filter(Boolean).sort((a, b) => a.localeCompare(b)), [visiblePeople]);

  return (
    <section className="pt-2">
      <div className="card-duo card-duo-hover p-5 sm:p-6">
        <h2 className="font-display text-[26px]"><span className="mr-2 inline-flex align-[-3px] text-[#0f766e]" aria-hidden="true"><Building2 size={25} /></span>Companies &amp; contacts</h2>
        <p className="mt-1 text-sm font-semibold text-[var(--dim)]">
          Everyone found so far, in one list — {visiblePeople.length} people at {peopleCompanyKeys.size} companies,
          plus {COMPANIES.length} target companies. The same list the job cards&rsquo; “Find people to email” button uses.
          Email addresses appear here only after you enter the sync PIN in Settings; they are never in the public page code.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="companies-search" className={labelCls}>Search people &amp; companies</label>
            <input id="companies-search" className={inputCls} value={search}
              onChange={e => { setSearch(e.target.value); setShownGroups(15); }}
              placeholder="Search — quality, Bega, Sydney…" autoComplete="off" />
          </div>
          <div>
            <label htmlFor="companies-filter" className={labelCls}>Company</label>
            <select id="companies-filter" className={inputCls} value={companyFilter}
              onChange={e => { setCompanyFilter(e.target.value); setShownGroups(15); }}>
              <option value="All">All companies</option>
              {companyNames.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        {notice && <p role="status" className="mt-3 rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold text-[#0b5a82] dark:text-[var(--text)]">{notice}</p>}
        <button type="button" className={`${btnGhost} mt-4`} aria-expanded={showAdd} onClick={() => setShowAdd(v => !v)}>
          <Plus size={15} aria-hidden="true" /> {showAdd ? "Hide the add form" : "Add a contact by hand"}
        </button>
        {showAdd && (
          <form className="mt-4 space-y-4" onSubmit={e => {
            e.preventDefault();
            if (!form.name.trim() || !form.company.trim()) { setNotice("Give the contact a name and a company."); return; }
            ctx.update({ ...ctx.state, addedContacts: [...ctx.state.addedContacts, { ...form, name: form.name.trim(), company: form.company.trim() }] });
            setForm({ name: "", company: "", title: "", location: "", linkedinUrl: "" });
            setNotice("Contact added on this phone.");
          }}>
            {([
              { key: "name", label: "Name *", placeholder: "e.g. Jane Citizen" },
              { key: "company", label: "Company *", placeholder: "e.g. Evolve Scientific" },
              { key: "title", label: "Job title", placeholder: "e.g. Recruitment Consultant" },
              { key: "location", label: "Location", placeholder: "e.g. Sydney" },
              { key: "linkedinUrl", label: "LinkedIn URL (only if you already have it)", placeholder: "https://www.linkedin.com/in/…" },
            ] as const).map(f => (
              <div key={f.key}>
                <label htmlFor={`ac-${f.key}`} className={labelCls}>{f.label}</label>
                <input id={`ac-${f.key}`} className={inputCls} value={form[f.key]} placeholder={f.placeholder} autoComplete="off"
                  onChange={e => setForm({ ...form, [f.key]: e.target.value })} />
              </div>
            ))}
            <button type="submit" className={btnPrimary}>Add contact</button>
            <p className="text-xs font-semibold text-[var(--dim)]">Saved only on this phone. If this person is already in the shared list, their email shows with the PIN sync.</p>
          </form>
        )}
      </div>

      {ctx.state.addedContacts.length > 0 && (
        <div className="card-duo mt-4 p-5">
          <h3 className="font-display text-[20px]">Contacts you added ({ctx.state.addedContacts.length})</h3>
          <ul className="mt-2 space-y-2">
            {ctx.state.addedContacts.map((c, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
                <span>{c.name} <span className="font-semibold text-[var(--dim)]">· {[c.title, c.company, c.location].filter(Boolean).join(" · ")}</span></span>
                {c.linkedinUrl && <a href={c.linkedinUrl} target="_blank" rel="noreferrer" className={btnGhost}><Linkedin size={15} /> LinkedIn</a>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 space-y-4">
        {groups.slice(0, shownGroups).map(g => {
          const comp = companyByKey.get(companyKey(g.name));
          const jobCount = jobCountByKey.get(companyKey(g.name)) ?? 0;
          return (
            <article key={g.name} className="card-duo card-duo-hover p-5">
              <h3 className="font-display flex flex-wrap items-center gap-2 text-[20px]">
                {g.name}
                <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-black text-[var(--dim)]">{g.people.length} {g.people.length === 1 ? "person" : "people"}</span>
                {jobCount > 0 && <span className="rounded-full bg-[#d7ffb8] px-2 py-0.5 text-xs font-black text-[#2f6b00]">{jobCount} open {jobCount === 1 ? "job" : "jobs"}</span>}
              </h3>
              {comp && (
                <p className="mt-1 text-sm font-semibold leading-relaxed text-[var(--dim)]">
                  {[comp.vegLabel, comp.wave, comp.location, comp.products].filter(Boolean).join(" · ")}
                  {comp.hiringEvidence ? <><br />Hiring evidence: {comp.hiringEvidence}</> : null}
                  {comp.website ? <> · <a href={comp.website} target="_blank" rel="noreferrer" className="font-black text-[#1899d6] underline">Website</a></> : null}
                </p>
              )}
              <ul className="mt-3 divide-y divide-[var(--border)]">
                {g.people.map(p => {
                  const markKey = p.linkedinUrl || nameCompanyKey(p.name, p.company);
                  const m = ctx.state.contactMarks[markKey] ?? {};
                  return (
                    <li key={markKey} className="py-2.5">
                      <p className="text-sm font-black">{p.name}
                        {m.emailed && <span className="ml-2 rounded-full bg-[#ddf4ff] px-2 py-0.5 text-[11px] font-black uppercase text-[#1899d6]">Emailed</span>}
                        {m.replied && <span className="ml-2 rounded-full bg-[#d7ffb8] px-2 py-0.5 text-[11px] font-black uppercase text-[#2f6b00]">Replied</span>}
                      </p>
                      <p className="text-sm font-semibold text-[var(--dim)]">{p.title}</p>
                      {p.linkedinUrl && (
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          <a href={p.linkedinUrl} target="_blank" rel="noreferrer" className={btnGhost} aria-label={`${p.name} on LinkedIn`}>
                            <Linkedin size={15} /> LinkedIn
                          </a>
                        </div>
                      )}
                      <ContactEmail contact={p} person={ctx.person}
                        localMark={m}
                        onToggle={(field, value) => mark(markKey, field, value)} />
                    </li>
                  );
                })}
              </ul>
            </article>
          );
        })}
        {groups.length === 0 && (
          <div className="card-duo p-6"><p className="font-display text-2xl">No people match that search</p>
            <p className="mt-1 text-sm font-bold text-[var(--dim)]">Try a company name, a title like “quality”, or clear the company filter.</p></div>
        )}
        {groups.length > shownGroups && (
          <button type="button" className={`${btnGhost} w-full`} onClick={() => setShownGroups(s => s + 15)}>
            Show more companies ({groups.length - shownGroups} remaining)
          </button>
        )}
      </div>

      {noPeopleCompanies.length > 0 && (
        <div className="card-duo mt-4 p-5 sm:p-6">
          <h3 className="font-display text-[20px]">Target companies with no saved people yet ({noPeopleCompanies.length})</h3>
          <ul className="mt-3 divide-y divide-[var(--border)]">
            {noPeopleCompanies.slice(0, 30).map(c => {
              const name = c.company ?? c.name ?? "";
              return (
                <li key={name} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="min-w-0">
                    <span className="block text-sm font-black">{name}</span>
                    <span className="block text-xs font-semibold text-[var(--dim)]">
                      {[c.vegLabel, c.wave, c.location, c.products].filter(Boolean).join(" · ")}
                      {c.hiringEvidence ? ` — ${c.hiringEvidence}` : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 gap-2">
                    {c.website && <a href={c.website} target="_blank" rel="noreferrer" className={btnGhost} aria-label={`Open website of ${name}`}>Website <ExternalLink size={14} aria-hidden="true" /></a>}
                    <a target="_blank" rel="noreferrer" className={btnGhost}
                      href={`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${name} quality`)}`}
                      aria-label={`Find people at ${name} on LinkedIn`}>
                      <Linkedin size={15} /> Find people
                    </a>
                  </span>
                </li>
              );
            })}
          </ul>
          {noPeopleCompanies.length > 30 && <p className="mt-2 text-xs font-semibold text-[var(--dim)]">Showing 30 of {noPeopleCompanies.length} — search to narrow it down.</p>}
        </div>
      )}
    </section>
  );
}

// ─── Tracker ─────────────────────────────────────────────────────────────
function matchesTrackerFilter(status: Status, f: TrackerFilter): boolean {
  if (f === "all") return true;
  if (f === "interviews") return status === "interview";
  if (f === "offers") return status === "offer";
  return status === f;
}
function TrackerView({ ctx, focus, onGoTraining }: {
  ctx: CardCtx; focus: { filter: TrackerFilter; nonce: number } | null; onGoTraining: () => void;
}) {
  const [statusFilter, setStatusFilter] = useState<TrackerFilter>("all");
  const [showAdd, setShowAdd] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ title: "", company: "", link: "" });
  useEffect(() => { if (focus) setStatusFilter(focus.filter); }, [focus]);
  const entries = Object.entries(ctx.state.tracker)
    .map(([link, e]) => ({ link, ...e }))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const filtered = entries.filter(e => matchesTrackerFilter(e.status, statusFilter));
  const patch = (link: string, part: Partial<TrackerEntry>, sync = false) => {
    const cur = ctx.state.tracker[link];
    if (!cur) return;
    const next = { ...cur, ...part };
    ctx.update({ ...ctx.state, tracker: { ...ctx.state.tracker, [link]: next } });
    if (sync) ctx.syncStatus(
      { title: next.title, company: next.company, location: next.location, link, board: next.board } as Job,
      next.status,
    );
  };
  return (
    <section className="pt-2">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter tracker by status">
        {TRACKER_FILTERS.map(f => (
          <button key={f.key} type="button" aria-pressed={statusFilter === f.key}
            className={statusFilter === f.key ? "pill-selected" : "pill-unselected"}
            onClick={() => setStatusFilter(f.key)}>{f.label}</button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={btnGhost} onClick={() => setShowAdd(v => !v)}>
          {showAdd ? "Close" : "Add an application manually"}
        </button>
      </div>
      {notice && <p role="status" className="mt-3 rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold text-[#0b5a82] dark:text-[var(--text)]">{notice}</p>}
      {showAdd && (
        <form className="card-duo mt-4 space-y-4 p-5" onSubmit={e => {
          e.preventDefault();
          if (!form.title.trim()) { setNotice("Give the application a job title."); return; }
          const link = form.link.trim() || `manual:${Date.now()}`;
          ctx.update({
            ...ctx.state,
            tracker: { ...ctx.state.tracker, [link]: {
              status: "applied", date: todayKey(), notes: "",
              title: form.title.trim(), company: form.company.trim(), location: "", board: "Manual",
            } },
          });
          if (form.link.trim()) ctx.syncStatus(
            { title: form.title.trim(), company: form.company.trim(), location: "", link, board: "Manual" } as Job, "applied");
          setForm({ title: "", company: "", link: "" });
          setShowAdd(false);
          setNotice("Application added to your tracker.");
        }}>
          <p className="font-display text-xl"><span className="mr-1.5 inline-flex align-[-3px] text-[#cc7500]" aria-hidden="true"><Trophy size={20} /></span>Add an application</p>
          <div><label htmlFor="aa-title" className={labelCls}>Job title *</label>
            <input id="aa-title" className={inputCls} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
          <div><label htmlFor="aa-company" className={labelCls}>Company</label>
            <input id="aa-company" className={inputCls} value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} /></div>
          <div><label htmlFor="aa-url" className={labelCls}>Listing link</label>
            <input id="aa-url" className={inputCls} value={form.link} onChange={e => setForm({ ...form, link: e.target.value })} placeholder="https://…" /></div>
          <button type="submit" className={btnPrimary}>Add to tracker</button>
        </form>
      )}
      <div className="mt-4 space-y-4">
        {entries.length === 0 && (
          <div className="card-duo p-6 text-center sm:text-left">
            <p className="font-display text-2xl"><span className="mr-2 inline-flex align-[-3px] text-[#e0a800]" aria-hidden="true"><Trophy size={24} /></span>Nothing tracked yet</p>
            <p className="mt-1 text-sm text-[var(--dim)]">Use <strong>Track</strong> on any job in the Jobs tab, or add one manually above.</p>
          </div>
        )}
        {entries.length > 0 && filtered.length === 0 && (
          <div className="card-duo p-6 text-center sm:text-left">
            <p className="font-display text-2xl">Nothing under this filter yet</p>
            <p className="mt-1 text-sm text-[var(--dim)]">No tracked roles match <strong>{TRACKER_FILTERS.find(f => f.key === statusFilter)?.label}</strong> right now.{" "}
              <button type="button" className="font-black underline decoration-2 underline-offset-2" onClick={() => setStatusFilter("all")}>Show everything</button></p>
          </div>
        )}
        {filtered.map(e => (
          <article key={e.link} className="card-duo card-duo-hover p-5 sm:p-6">
            <h3 className="font-display text-xl leading-tight">{e.title || "Tracked role"}</h3>
            <p className="mt-0.5 text-sm font-semibold text-[var(--dim)]">
              {[e.company, e.location, e.board].filter(Boolean).join(" · ") || "Details on the listing"}
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`app-status-${e.link}`} className={labelCls}>Status</label>
                <select id={`app-status-${e.link}`} className={inputCls} value={e.status}
                  onChange={ev => patch(e.link, { status: ev.target.value as Status }, true)}>
                  {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor={`app-date-${e.link}`} className={labelCls}>Date applied</label>
                <input id={`app-date-${e.link}`} type="date" className={inputCls} value={e.date}
                  onChange={ev => patch(e.link, { date: ev.target.value })} />
              </div>
            </div>
            <div className="mt-3">
              <label htmlFor={`app-notes-${e.link}`} className={labelCls}>Notes</label>
              <textarea id={`app-notes-${e.link}`} className={inputCls} rows={2} value={e.notes}
                placeholder="Recruiter name, follow-up date, interview prep…"
                onChange={ev => patch(e.link, { notes: ev.target.value })} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {!e.link.startsWith("manual:") && (
                <a href={e.link} target="_blank" rel="noreferrer" className={btnGhost}>
                  <ExternalLink size={15} aria-hidden="true" /> Open listing
                </a>
              )}
              <button type="button" className={btnGhost} aria-pressed={ctx.state.savedLinks.includes(e.link)}
                onClick={() => ctx.update({
                  ...ctx.state,
                  savedLinks: ctx.state.savedLinks.includes(e.link)
                    ? ctx.state.savedLinks.filter(l => l !== e.link) : [...ctx.state.savedLinks, e.link],
                })}>
                <Bookmark size={15} aria-hidden="true" /> {ctx.state.savedLinks.includes(e.link) ? "Saved" : "Save"}
              </button>
              {(e.status === "interview" || e.status === "applied") && (
                <button type="button" className={btnGhost} onClick={onGoTraining}>
                  <ClipboardList size={15} aria-hidden="true" /> Interview prep in Training
                </button>
              )}
              <button type="button" className={btnGhost} aria-label={`Remove ${e.title} from tracker`}
                onClick={() => {
                  const tracker = { ...ctx.state.tracker };
                  delete tracker[e.link];
                  ctx.update({ ...ctx.state, tracker });
                  if (!e.link.startsWith("manual:")) ctx.syncStatus(
                    { title: e.title, company: e.company, location: e.location, link: e.link, board: e.board } as Job, "");
                  setNotice(`“${e.title}” removed from your tracker.`);
                }}>
                <Trash2 size={15} aria-hidden="true" /> Remove
              </button>
            </div>
            {(e.status === "interview") && (
              <p className="mt-3 rounded-2xl border-2 border-[#e9d5ff] bg-[#f3e2ff] px-4 py-3 text-sm font-bold text-[#5b21b6] dark:bg-[var(--surface-alt)] dark:text-[var(--text)]">
                Interview coming up — the Training tab has the mock panel, STAR stories and equipment revision for this.
                A written prep pack for this exact role is generated in Job Applications → Tracker.
              </p>
            )}
          </article>
        ))}
      </div>
      <p className="mt-4 text-xs font-semibold text-[var(--dim)]">
        Statuses sync to the shared list. Dates and notes stay on this phone, so your notes never overwrite each other&rsquo;s.
      </p>
    </section>
  );
}

// ─── Documents ───────────────────────────────────────────────────────────
function DocumentsView({ ctx }: { ctx: CardCtx }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const download = (d: DocSet) => {
    const blob = new Blob([d.pack], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(d.title || "role").replace(/[^\w-]+/g, "-").slice(0, 60)}-job-pack.txt`;
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
    setNotice("Job pack download started. If no file appears, use Copy — the text is identical.");
  };
  return (
    <section className="pt-2">
      <div className="space-y-4">
        {ctx.state.docSets.length === 0 && (
          <div className="card-duo p-6 text-center sm:text-left">
            <p className="font-display text-2xl"><span className="mr-2 inline-flex align-[-3px] text-[#a259c6]" aria-hidden="true"><FileText size={24} /></span>No documents yet</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Pick a job in the Jobs tab and tap <strong>Create resume + cover with Muse</strong>. The job pack lands here,
              ready to generate from. Each generated set is written from your saved profile for that specific role, with a
              match score and the honest gaps — generation and the finished resume/cover live in Job Applications,
              because personal documents are never put on this public page or the shared list.
              Interview prep packs you generate from the Tracker land in Job Applications → Documents too.
            </p>
          </div>
        )}
        {notice && <p role="status" className="rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold text-[#0b5a82] dark:text-[var(--text)]">{notice}</p>}
        {ctx.state.docSets.map(d => (
          <article key={d.id} className="card-duo card-duo-hover p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-xl leading-tight">{d.title}</h3>
                <p className="text-sm text-[var(--dim)]">{[d.company, fmtDate(d.createdAt)].filter(Boolean).join(" · ")}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-[#ce82ff] px-3.5 py-2 text-sm font-black text-white shadow-[0_3px_0_#a259c6]">
                <Sparkles size={16} aria-hidden="true" /> Job pack
              </span>
            </div>
            <p className="mt-2 text-sm font-semibold text-[var(--dim)]">
              Ready to generate in Job Applications — open this job there and tap Create resume + cover with Muse.
              The match score, matched keywords and honest gaps appear with the generated set there.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={btnGhost} aria-expanded={openId === d.id}
                onClick={() => setOpenId(openId === d.id ? null : d.id)}>
                <Eye size={15} aria-hidden="true" /> {openId === d.id ? "Hide job pack" : "Read job pack"}
              </button>
              <button type="button" className={btnGhost} onClick={() => void copyText(d.pack).then(ok =>
                setNotice(ok ? `Copied job pack for ${d.title} to clipboard.` : "Copy did not work in this browser — open Read job pack and copy from there."))}>
                <Copy size={15} aria-hidden="true" /> Copy
              </button>
              <button type="button" className={btnGhost} onClick={() => download(d)}>
                <Download size={15} aria-hidden="true" /> Download
              </button>
              <a href={d.link} target="_blank" rel="noreferrer" className={btnGhost}>
                <ExternalLink size={15} aria-hidden="true" /> Open listing
              </a>
              <button type="button" className={btnGhost} aria-label={`Delete documents for ${d.title}`}
                onClick={() => ctx.update({ ...ctx.state, docSets: ctx.state.docSets.filter(x => x.id !== d.id) })}>
                <Trash2 size={15} aria-hidden="true" /> Delete
              </button>
            </div>
            {openId === d.id && (
              <pre className="mt-3 max-h-96 overflow-y-auto whitespace-pre-wrap rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] p-4 text-sm leading-relaxed">{d.pack}</pre>
            )}
          </article>
        ))}
        <div className="card-duo p-5 sm:p-6">
          <h3 className="font-display text-xl leading-tight">Templates</h3>
          <p className="mt-1 text-sm font-semibold leading-relaxed text-[var(--dim)]">
            Australian 2-page resume + 1-page cover letter, black and white, ATS-friendly, formal direct tone,
            mirroring the job description&rsquo;s wording. The generator in Job Applications follows exactly this —
            there is no separate template file to download here.
          </p>
        </div>
      </div>
    </section>
  );
}

// ─── Internships ─────────────────────────────────────────────────────────
function InternshipsView({ ctx, jobs, onRefresh }: { ctx: CardCtx; jobs: Job[]; onRefresh: () => Promise<void> }) {
  const [vegOnly, setVegOnly] = useState(ctx.state.vegOnly);
  const [notice, setNotice] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => { setVegOnly(ctx.state.vegOnly); }, [ctx.person]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => {
    const rank = (j: Job) => {
      const b = locationBucket(j.location);
      return b.includes("Sydney") ? 0 : b.includes("Regional NSW") || b.includes("Dubbo") || b.includes("Orange") ? 1
        : b.includes("Tasmania") ? 2 : 3;
    };
    return jobs.filter(isInternship)
      .filter(j => !vegOnly || (!j.isMeatRelated && !ctx.state.hiddenEmployers.some(h => h.toLowerCase() === j.company.toLowerCase())))
      .sort((a, b) => rank(a) - rank(b)
        || Number(b.isVegFriendly) - Number(a.isVegFriendly)
        || (b.postedDate || "").localeCompare(a.postedDate || ""));
  }, [jobs, vegOnly, ctx.state.hiddenEmployers]);
  return (
    <section className="pt-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btnPrimary} disabled={refreshing}
          onClick={() => {
            setRefreshing(true);
            void onRefresh().then(() => {
              setRefreshing(false);
              setNotice("Shared list refreshed. The internship fetch itself (boards + Prosple) runs every morning in Job Applications — new internships appear here after that sync.");
            });
          }}>
          {refreshing ? <><RefreshCw size={16} className="fetch-spin" aria-hidden="true" /> Refreshing…</> : "Fetch internships now"}
        </button>
        <label className="flex items-center gap-2 px-1 py-2 text-sm">
          <input type="checkbox" checked={vegOnly} onChange={e => setVegOnly(e.target.checked)} className="h-5 w-5 shrink-0" />
          <span><strong>Vegetarian-friendly only</strong></span>
        </label>
      </div>
      <p className="mt-1 px-1 text-sm font-bold text-[var(--dim)]">
        In your priority order — Sydney first, then regional NSW, Tasmania, then other regional Australia.
        Vegetarian-friendly first in each place, newest first. The daily fetch searches the internship phrases
        every morning too, and also reads Prosple, the main Australian internships site. Internships that
        require Australian PR or citizenship are filtered out in that fetch — ones asking only for full working rights are kept.
      </p>
      {notice && <p role="status" className="mt-3 rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold text-[#0b5a82] dark:text-[var(--text)]">{notice}</p>}
      <div className="mt-5 space-y-4">
        {list.length === 0 && (
          <div className="card-duo p-6 text-center sm:text-left">
            <p className="font-display text-2xl"><span className="mr-2 inline-flex align-[-3px] text-[#7c3aed]" aria-hidden="true"><GraduationCap size={24} /></span>No internships yet</p>
            <p className="mt-2 text-sm font-bold text-[var(--dim)]">No internships found yet — food-science internships are rare, and many are only open to PR holders or citizens, which are filtered out here. The next fetch runs tomorrow morning, and it also checks Prosple.</p>
            {vegOnly && (
              <p className="mt-2 text-sm font-bold text-[var(--dim)]">The vegetarian filter is on — turn it off above to also see internships at meat-sector employers.</p>
            )}
          </div>
        )}
        {list.map(j => <JobCard key={j.link} job={j} ctx={ctx} />)}
      </div>
    </section>
  );
}

// ─── Jobs screen ─────────────────────────────────────────────────────────
type JobsViewProps = {
  ctx: CardCtx; jobs: Job[]; loading: boolean; feedNote: string;
  focus: { savedOnly: boolean; nonce: number } | null;
  onRefresh: () => Promise<void>;
  onAddJob: (job: { title: string; company: string; location: string; link: string; snippet: string }) => void;
  onGoProfile: () => void;
  newGradRole: boolean; setNewGradRole: (v: boolean) => void;
};
function JobsView({ ctx, jobs, loading, feedNote, focus, onRefresh, onAddJob, onGoProfile, newGradRole, setNewGradRole }: JobsViewProps) {
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [locationFilter, setLocationFilter] = useState<string>("All");
  const [board, setBoard] = useState("All");
  const [experienceFilter, setExperienceFilter] = useState<string>("all");
  const [sort, setSort] = useState<string>("newest");
  const [dutyFilter, setDutyFilter] = useState<string>("all");
  const [includeAgencies, setIncludeAgencies] = useState(true);
  const [savedOnly, setSavedOnly] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [notice, setNotice] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [shown, setShown] = useState(30);
  const vegOnly = ctx.state.vegOnly;
  const setVegOnly = (v: boolean) => ctx.update({ ...ctx.state, vegOnly: v });

  useEffect(() => { if (focus) setSavedOnly(focus.savedOnly); }, [focus]);
  useEffect(() => {
    if (!filtersOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFiltersOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtersOpen]);

  const visibleJobs = useMemo(() => jobs.filter(j => !ctx.state.removedLinks.includes(j.link)), [jobs, ctx.state.removedLinks]);
  const locationOptions = [...STANDARD_LOCATIONS, ...ctx.state.customLocations];
  const locationCountFor = (loc: string): number | null => {
    if (loc === "All") return visibleJobs.length;
    return visibleJobs.filter(j =>
      locationBucket(j.location).includes(loc) || j.location.toLowerCase().includes(loc.toLowerCase())).length;
  };
  const matchesLocation = (j: Job) => locationFilter === "All"
    || locationBucket(j.location).includes(locationFilter)
    || j.location.toLowerCase().includes(locationFilter.toLowerCase());
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = visibleJobs.filter(j =>
      matchesLocation(j)
      && (board === "All" || j.board.toLowerCase().includes(board.toLowerCase())
        || (board === "Company" && /company|careers/i.test(j.board))
        || (board === "Other" && !BOARDS.slice(1, -2).some(b => j.board.toLowerCase().includes(b.toLowerCase()))))
      && (experienceFilter === "all" || j.experienceLevel === experienceFilter)
      && (dutyFilter === "all" || (j.dutyScore !== null && (dutyFilter === "strong" ? j.dutyScore >= 3 : j.dutyScore >= 1)))
      && (!vegOnly || (!j.isMeatRelated
        && !ctx.state.hiddenEmployers.some(h => h.toLowerCase() === j.company.toLowerCase())))
      && (includeAgencies || !j.agency)
      && (!savedOnly || ctx.state.savedLinks.includes(j.link))
      && (!q || `${j.title} ${j.company} ${j.location} ${j.board} ${j.snippet} ${j.keyPoints.join(" ")}`.toLowerCase().includes(q)),
    );
    return list.sort((a, b) => {
      if (sort === "entry_first") {
        const ea = a.experienceLevel === "entry" ? 0 : 1;
        const eb = b.experienceLevel === "entry" ? 0 : 1;
        if (ea !== eb) return ea - eb;
      }
      return (b.postedDate || b.dateFetched || "").localeCompare(a.postedDate || a.dateFetched || "");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleJobs, search, locationFilter, board, experienceFilter, dutyFilter, vegOnly, includeAgencies, savedOnly, sort, ctx.state]);

  const activeFilters: { key: string; label: string; clear: () => void }[] = [];
  if (locationFilter !== "All") activeFilters.push({ key: "loc", label: locationFilter, clear: () => setLocationFilter("All") });
  if (board !== "All") activeFilters.push({ key: "board", label: `Board: ${board}`, clear: () => setBoard("All") });
  if (experienceFilter !== "all") activeFilters.push({ key: "exp", label: experienceFilter === "entry" ? "Entry level only" : "Experience required only", clear: () => setExperienceFilter("all") });
  if (sort !== "newest") activeFilters.push({ key: "sort", label: "Sort: entry-level first", clear: () => setSort("newest") });
  if (savedOnly) activeFilters.push({ key: "saved", label: "Saved only", clear: () => setSavedOnly(false) });
  if (!vegOnly) activeFilters.push({ key: "veg", label: "Vegetarian filter off", clear: () => setVegOnly(true) });
  if (dutyFilter !== "all") activeFilters.push({ key: "duty", label: dutyFilter === "strong" ? "Duty match: strong only" : "Duty match: any match", clear: () => setDutyFilter("all") });
  if (!includeAgencies) activeFilters.push({ key: "agencies", label: "Agency posts hidden", clear: () => setIncludeAgencies(true) });
  if (search.trim()) activeFilters.push({ key: "search", label: `“${search.trim()}”`, clear: () => setSearch("") });
  const clearAllFilters = () => {
    setLocationFilter("All"); setBoard("All"); setExperienceFilter("all");
    setSort("newest"); setSavedOnly(false); setDutyFilter("all");
    setIncludeAgencies(true); setSearch("");
    setVegOnly(ctx.person === "ankit");
  };
  const doRefresh = (msg: string) => {
    setRefreshing(true);
    void onRefresh().then(() => { setRefreshing(false); setNotice(msg); });
  };
  const lastFetched = visibleJobs.map(j => j.dateFetched).filter(Boolean).sort().pop() ?? "";
  const boardsPresent = useMemo(() => {
    const m = new Map<string, number>();
    for (const j of visibleJobs) if (j.board) m.set(j.board, (m.get(j.board) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [visibleJobs]);
  const richCount = visibleJobs.filter(j => j.rich).length;

  return (
    <section className="pt-2">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--dim)]" aria-hidden="true" />
          <label htmlFor="job-search" className="sr-only">Search jobs</label>
          <input id="job-search" className={inputCls} style={{ paddingLeft: 44 }} value={search}
            onChange={e => { setSearch(e.target.value); setShown(30); }}
            placeholder="Search jobs — brewery, QA, Dubbo…" autoComplete="off" />
        </div>
        <button type="button" className="btn-duo-blue shrink-0" aria-haspopup="dialog" aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen(true)}>
          <SlidersHorizontal size={17} aria-hidden="true" /> Filters
          {activeFilters.length > 0 && (
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1 text-[12px] font-black text-[#1899d6]">{activeFilters.length}</span>
          )}
        </button>
      </div>
      {activeFilters.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2" aria-label="Active filters">
          {activeFilters.map(f => (
            <span key={f.key} className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#aee3ff] bg-[#ddf4ff] py-1 pl-3.5 pr-1.5 text-[13px] font-extrabold text-[#0b5a82] dark:text-[var(--text)]">
              {f.label}
              <button type="button" aria-label={`Clear filter: ${f.label}`}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/70 text-sm font-black" onClick={f.clear}>×</button>
            </span>
          ))}
          <button type="button" className="px-1 py-2 text-[13px] font-black text-[#1899d6] underline underline-offset-2" onClick={clearAllFilters}>
            Clear all
          </button>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={btnPrimary} disabled={refreshing}
          onClick={() => doRefresh("Shared list refreshed. Fetching new jobs from the boards runs every morning in Job Applications — anything it finds syncs here the same day.")}>
          {refreshing ? <><RefreshCw size={16} className="fetch-spin" aria-hidden="true" /> Refreshing…</> : "Fetch new jobs — all of Australia"}
        </button>
        <button type="button" className={btnGhost} aria-expanded={showAdd} onClick={() => setShowAdd(v => !v)}>
          <Plus size={16} aria-hidden="true" /> {showAdd ? "Close" : "Add manually"}
        </button>
        <button type="button" className={btnGhost} disabled={refreshing}
          onClick={() => doRefresh("Shared list refreshed. The daily company-pages pass runs in Job Applications each morning; its finds sync here.")}>
          <Building2 size={16} aria-hidden="true" /> Company pages (daily pass)
        </button>
        <button type="button" className={btnGhost} disabled={refreshing}
          onClick={() => doRefresh("Shared list refreshed. The weekly company-pages pass runs in Job Applications on Mondays; its finds sync here.")}>
          <Building2 size={16} aria-hidden="true" /> Company pages (weekly pass)
        </button>
        <button type="button" className={btnGhost} disabled={refreshing}
          onClick={() => doRefresh("Shared list refreshed. The Scrapling feed import runs in Job Applications late each morning; imported jobs sync here.")}>
          <Download size={16} aria-hidden="true" /> Import Scrapling feed
        </button>
      </div>
      <label className="mt-1 flex items-start gap-2 px-1 py-2 text-sm">
        <input type="checkbox" checked={newGradRole} onChange={e => setNewGradRole(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
        <span>New-graduate / student role</span>
      </label>
      {showAdd && <AddJobForm onAdd={job => { onAddJob(job); setShowAdd(false); setNotice("Job added to the shared list."); }} />}

      {filtersOpen && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Job filters">
          <button type="button" aria-label="Close filters" className="absolute inset-0 h-full w-full cursor-default bg-black/45" onClick={() => setFiltersOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-[26px] border-2 border-[var(--border)] bg-[var(--surface)] p-5 pb-8 shadow-[0_-6px_0_rgba(0,0,0,0.10)] sm:inset-x-auto sm:bottom-4 sm:right-4 sm:top-4 sm:max-h-none sm:w-[430px] sm:rounded-[26px]">
            <div className="flex items-center justify-between gap-3">
              <p className="font-display text-[22px]"><span className="mr-2 inline-flex align-[-3px] text-[#1899d6]" aria-hidden="true"><SlidersHorizontal size={22} /></span>Filters{activeFilters.length > 0 ? ` · ${activeFilters.length} active` : ""}</p>
              <button type="button" className={btnGhost} onClick={() => setFiltersOpen(false)}>Done</button>
            </div>
            <p className="mt-4 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Location</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Location filter">
              {locationOptions.map(loc => {
                const count = locationCountFor(loc);
                return (
                  <button key={loc} type="button" aria-pressed={locationFilter === loc}
                    onClick={() => setLocationFilter(loc)}
                    className={locationFilter === loc ? "pill-selected" : "pill-unselected"}>
                    {loc === "All" ? "All locations" : loc}{count !== null ? ` · ${count}` : ""}
                  </button>
                );
              })}
            </div>
            <div className="mt-5 border-t-2 border-dashed border-[var(--border)] pt-4">
              <p className="text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Your locations — search &amp; add</p>
              <div className="mt-2"><CustomLocationsManager ctx={ctx} /></div>
            </div>
            <p className="mt-5 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Board</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Board filter">
              {BOARDS.map(b => (
                <button key={b} type="button" aria-pressed={board === b} onClick={() => setBoard(b)}
                  className={board === b ? "pill-selected" : "pill-unselected"}>
                  {b === "All" ? "All boards" : b}
                </button>
              ))}
            </div>
            <p className="mt-5 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Experience level</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Experience level filter">
              {EXPERIENCE_FILTERS.map(f => (
                <button key={f.value} type="button" aria-pressed={experienceFilter === f.value}
                  onClick={() => setExperienceFilter(f.value)}
                  className={experienceFilter === f.value ? "pill-selected" : "pill-unselected"}>{f.label}</button>
              ))}
            </div>
            <p className="mt-5 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Sort order</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Sort order">
              {SORT_OPTIONS.map(s => (
                <button key={s.value} type="button" aria-pressed={sort === s.value} onClick={() => setSort(s.value)}
                  className={sort === s.value ? "pill-selected" : "pill-unselected"}>{s.label}</button>
              ))}
            </div>
            <p className="mt-5 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Duty match</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Duty match filter">
              {([["all", "All duty levels"], ["matched", "Any duty match (1+)"], ["strong", "Strong match (3+)"]] as const).map(([v, label]) => (
                <button key={v} type="button" aria-pressed={dutyFilter === v} onClick={() => setDutyFilter(v)}
                  className={dutyFilter === v ? "pill-selected" : "pill-unselected"}>{label}</button>
              ))}
            </div>
            {richCount === 0 && (
              <p className="mt-2 text-xs font-semibold text-[var(--dim)]">
                Duty scores arrive with the next shared-list update — until then this filter matches nothing, honestly.
              </p>
            )}
            <details className="mt-4 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3">
              <summary className="cursor-pointer text-sm font-extrabold">Search phrases ({SEARCH_PHRASES.length})</summary>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SEARCH_PHRASES.map(ph => (
                  <span key={ph} className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-bold">{ph}</span>
                ))}
              </div>
            </details>
            <p className="mt-5 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Preferences</p>
            <label className="mt-2 flex items-start gap-2 py-1 text-sm">
              <input type="checkbox" checked={vegOnly} onChange={e => setVegOnly(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
              <span><strong>Vegetarian-friendly only</strong></span>
            </label>
            <label className="mt-1 flex items-start gap-2 py-1 text-sm">
              <input type="checkbox" checked={includeAgencies} onChange={e => setIncludeAgencies(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
              <span><strong>Include agency posts</strong></span>
            </label>
            <label className="mt-1 flex items-start gap-2 py-1 text-sm">
              <input type="checkbox" checked={savedOnly} onChange={e => setSavedOnly(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
              <span><strong>Saved only</strong></span>
            </label>
            {ctx.state.hiddenEmployers.length > 0 && (
              <div className="mt-3">
                <p className="text-[12px] font-black uppercase tracking-[0.08em] text-[#46a302]">Employers you hid as not vegetarian</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {ctx.state.hiddenEmployers.map(c => (
                    <span key={c} className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--border)] bg-[var(--surface-alt)] py-1.5 pl-3.5 pr-1.5 text-[13px] font-extrabold">{c}
                      <button type="button" aria-label={`Unhide ${c}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-white/70 text-sm font-black"
                        onClick={() => ctx.update({ ...ctx.state, hiddenEmployers: ctx.state.hiddenEmployers.filter(h => h !== c) })}>×</button>
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-2">
              <button type="button" className={btnPrimary} onClick={() => setFiltersOpen(false)}>Show jobs</button>
              <button type="button" className={btnGhost} onClick={clearAllFilters}>Clear all filters</button>
            </div>
          </div>
        </div>
      )}

      {lastFetched && <p className="mt-2 text-sm text-[var(--dim)]">Last fetched {fmtDate(lastFetched)}</p>}
      <div className="mt-3 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3" role="status" aria-label="Last fetch run">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-black">
          <span className="inline-flex items-center gap-1.5"><RefreshCw size={15} aria-hidden="true" /> Last fetch run</span>
          <span className="font-bold text-[var(--dim)]">
            {feedNote || `shared list · ${visibleJobs.length} jobs${lastFetched ? ` · newest fetched ${fmtDate(lastFetched)}` : ""}`}
          </span>
        </p>
        <p className="mt-1 text-sm font-bold">
          The morning fetch in Job Applications searches {SEARCH_PHRASES.length} phrases across Australia, then syncs here.
          {richCount > 0
            ? ` ${richCount} of ${visibleJobs.length} jobs carry the full card details (summary, key requirements, duty and VETASSESS labels).`
            : " Full card details (summary, key requirements, duty and VETASSESS labels) arrive with the next shared-list update."}
        </p>
      </div>
      {notice && <p role="status" className="mt-3 rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold text-[#0b5a82] dark:text-[var(--text)]">{notice}</p>}
      {boardsPresent.length > 0 && (
        <div className="mt-3 rounded-2xl border-2 border-[#ffc800] bg-[#fff9db] px-4 py-3 dark:bg-[var(--surface-alt)]" role="status" aria-label="Board status from the last fetch">
          <p className="flex items-center gap-1.5 text-[12px] font-black uppercase tracking-[0.08em] text-[#b38600] dark:text-[var(--text)]">
            <TriangleAlert size={15} aria-hidden="true" /> Board status
          </p>
          <ul className="mt-1 space-y-1 text-sm font-bold">
            {boardsPresent.map(([b, n]) => <li key={b}>{b} — {n} {n === 1 ? "job" : "jobs"} in the shared list</li>)}
          </ul>
        </div>
      )}
      <div className="mt-3 rounded-2xl border-2 border-[#ffc800] bg-[#fff9db] px-4 py-3 text-sm font-bold dark:bg-[var(--surface-alt)]">
        <span className="mr-1.5 inline-flex align-[-3px]" aria-hidden="true"><KeyRound size={16} /></span>
        <strong>Adzuna: needs free key.</strong>{" "}
        It is managed in{" "}
        <button type="button" className="font-black underline" onClick={onGoProfile}>My profile → Adzuna settings</button>{" "}
        in Job Applications, where the fetch runs.
      </div>

      <p className="mt-4 text-xs font-semibold text-[var(--dim)]" role="status">
        {loading ? "Loading your shared job list…" : `Showing ${Math.min(shown, filtered.length)} of ${filtered.length} jobs${vegOnly ? " after the vegetarian filter" : ""}.`}
      </p>
      <div className="mt-3 space-y-4">
        {!loading && filtered.length === 0 && (
          <div className="card-duo p-6 text-center sm:text-left">
            <p className="font-display text-2xl">No jobs match right now</p>
            <p className="mt-1 text-sm font-bold text-[var(--dim)]">
              Try clearing the search or a filter — or fetch again tomorrow morning, when the daily fetch runs.
            </p>
            <button type="button" className={`${btnGhost} mt-3`} onClick={clearAllFilters}>Clear all filters</button>
          </div>
        )}
        {filtered.slice(0, shown).map(j => <JobCard key={j.link} job={j} ctx={ctx} />)}
        {filtered.length > shown && (
          <button type="button" className={`${btnGhost} w-full`} onClick={() => setShown(s => s + 30)}>
            Show more ({filtered.length - shown} remaining)
          </button>
        )}
      </div>
      <div className="mt-6"><SyncSettings onRefresh={() => void onRefresh()} /></div>
    </section>
  );
}

// ─── Shell: hero + stat tiles + sticky tabs + drawer (space copy) ────────
export function JobsTab({ person, onPersonChange, themeMode, onThemeMode, onGoTraining }: {
  person: PersonId;
  onPersonChange: (p: PersonId) => void;
  themeMode: ThemeMode;
  onThemeMode: (t: ThemeMode) => void;
  onGoTraining: () => void;
}) {
  const [tab, setTab] = useState<TabKey>("jobs");
  const [menuOpen, setMenuOpen] = useState(false);
  const [jobsFocus, setJobsFocus] = useState<{ savedOnly: boolean; nonce: number } | null>(null);
  const [trackerFocus, setTrackerFocus] = useState<{ filter: TrackerFilter; nonce: number } | null>(null);
  const [newGradRole, setNewGradRole] = useState(true);
  const [notice, setNotice] = useState("");
  const [states, setStates] = useState<Record<PersonId, PersonState>>(() => ({
    ankit: loadPersonState("ankit"), priya: loadPersonState("priya"),
  }));
  const state = states[person];
  const updateFor = (who: PersonId) => (next: PersonState) => {
    saveJson(stateKey(who), next);
    setStates(prev => ({ ...prev, [who]: next }));
  };
  const update = updateFor(person);

  const sheetSetUp = Boolean(loadSyncConfig().url);
  const [sheetJobs, setSheetJobs] = useState<SheetJob[]>(() => cachedSheet()?.jobs ?? []);
  const [feedJobs, setFeedJobs] = useState<FeedJob[] | null>(null);
  const [loading, setLoading] = useState(sheetSetUp && sheetJobs.length === 0);
  const [feedNote, setFeedNote] = useState("");

  const applySheet = (data: { jobs: SheetJob[] } | null) => {
    if (!data || data.jobs.length === 0) return;
    setSheetJobs(data.jobs);
    setFeedNote("");
    // Seed each person's tracker from sheet statuses (union; local wins).
    setStates(prev => {
      const next = { ...prev };
      for (const who of ["ankit", "priya"] as PersonId[]) {
        const tracker = { ...prev[who].tracker };
        for (const j of data.jobs) {
          const raw = String(who === "ankit" ? j.ankitStatus ?? "" : j.priyaStatus ?? "").trim().toLowerCase();
          const status: Status | "" = raw === "interested" ? "saved"
            : (STATUSES as readonly string[]).includes(raw) ? (raw as Status) : "";
          if (status && !tracker[j.link]) {
            tracker[j.link] = {
              status, date: "", notes: "", title: j.title, company: j.company,
              location: j.location, board: String(j.board ?? ""),
            };
          } else if (status && tracker[j.link] && !tracker[j.link]!.title) {
            tracker[j.link] = { ...tracker[j.link]!, title: j.title, company: j.company, location: j.location, board: String(j.board ?? "") };
          }
        }
        next[who] = { ...prev[who], tracker };
        saveJson(stateKey(who), next[who]);
      }
      return next;
    });
  };
  const refresh = async () => {
    void fetchPeopleEmails(true);
    const data = await fetchSheet(true);
    applySheet(data);
    setLoading(false);
    if (sheetSetUp && !(data && data.jobs.length > 0) && sheetJobs.length === 0) {
      setFeedNote("shared list could not be loaded — live feed shown instead");
    }
  };
  useEffect(() => {
    applySheet(cachedSheet());
    void fetchPeopleEmails();
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(FEED_URL);
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { jobs?: unknown };
        const rows = Array.isArray(data.jobs) ? (data.jobs as Partial<FeedJob>[]) : [];
        const clean = rows.filter(r => r && r.title && r.url).map(r => ({
          title: String(r.title ?? ""), company: String(r.company ?? ""),
          location: String(r.location ?? ""), url: String(r.url ?? ""),
          posted_date: String(r.posted_date ?? ""), snippet: String(r.snippet ?? ""),
          source: String(r.source ?? ""), fetched_at: String(r.fetched_at ?? ""),
        })).filter(isFoodRelevant);
        if (!cancelled) setFeedJobs(clean);
      } catch { if (!cancelled) setFeedJobs([]); }
    })();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const jobs: Job[] = useMemo(() => sheetJobs.length > 0
    ? sheetJobs.map(sheetToJob)
    : (feedJobs ?? []).map(feedToJob), [sheetJobs, feedJobs]);

  const syncStatus = (job: Job, status: Status | "") => {
    enqueueSync({
      action: "jobStatus", person, link: job.link, status,
      title: job.title, company: job.company, location: job.location,
      board: job.board, postedDate: job.postedDate, salary: job.salary,
      vegLabel: job.fromSheet ? job.vegLabel : "",
      vetassessTier: job.vetassessTier,
      entryLevel: job.entryLevel === null ? "" : job.entryLevel ? "Yes" : "No",
      agency: job.agency ? "Yes" : "No",
    });
  };
  const ctx: CardCtx = {
    person, state, update, syncStatus, newGradRole,
    onNotice: setNotice,
    onGoTracker: () => { setTab("tracker"); window.scrollTo({ top: 0 }); },
    onGoDocuments: () => { setTab("documents"); window.scrollTo({ top: 0 }); },
  };
  const onAddJob = (job: { title: string; company: string; location: string; link: string; snippet: string }) => {
    setSheetJobs(prev => [{
      title: job.title, company: job.company, location: job.location, link: job.link,
      board: "Manual", postedDate: todayKey(), dateFetched: todayKey(),
      snippet: job.snippet, vegLabel: "Unknown/mixed",
    }, ...prev.filter(j => j.link !== job.link)]);
    enqueueSync({ action: "addJob", job: { ...job, board: "Manual", postedDate: todayKey() } });
    if (job.snippet) {
      update({ ...state, descOverrides: { ...state.descOverrides, [job.link]: job.snippet } });
    }
  };

  const trackerValues = Object.values(state.tracker);
  const stats = [
    { label: "Jobs found", value: jobs.length, bg: "bg-[#ddf4ff]", text: "text-[#1899d6]", icon: <Search size={20} aria-hidden="true" />, hint: "See all jobs",
      go: () => { setJobsFocus({ savedOnly: false, nonce: Date.now() }); setTab("jobs"); } },
    { label: "Saved", value: state.savedLinks.length, bg: "bg-[#fff3b0]", text: "text-[#b38600]", icon: <Star size={20} aria-hidden="true" />, hint: "See saved jobs",
      go: () => { setJobsFocus({ savedOnly: true, nonce: Date.now() }); setTab("jobs"); } },
    { label: "Applied", value: trackerValues.filter(e => ["applied", "interview", "offer"].includes(e.status)).length, bg: "bg-[#d7ffb8]", text: "text-[#46a302]", icon: <Rocket size={20} aria-hidden="true" />, hint: "See applied roles in the tracker",
      go: () => { setTrackerFocus({ filter: "applied", nonce: Date.now() }); setTab("tracker"); } },
    { label: "Interviews", value: trackerValues.filter(e => e.status === "interview").length, bg: "bg-[#ffe8ff]", text: "text-[#a259c6]", icon: <Trophy size={20} aria-hidden="true" />, hint: "See interviews in the tracker",
      go: () => { setTrackerFocus({ filter: "interviews", nonce: Date.now() }); setTab("tracker"); } },
    { label: "Doc sets", value: state.docSets.length, bg: "bg-[#ffe0e0]", text: "text-[#d33131]", icon: <FileText size={20} aria-hidden="true" />, hint: "See your documents",
      go: () => setTab("documents") },
  ];
  const tabs: { key: TabKey; label: string; icon: ReactNode; color: string }[] = [
    { key: "jobs", label: "Jobs", icon: <Briefcase size={17} aria-hidden="true" />, color: "#46a302" },
    { key: "profile", label: "My profile", icon: <User size={17} aria-hidden="true" />, color: "#1899d6" },
    { key: "companies", label: "Companies", icon: <Building2 size={17} aria-hidden="true" />, color: "#0f766e" },
    { key: "tracker", label: "Tracker", icon: <Trophy size={17} aria-hidden="true" />, color: "#cc7500" },
    { key: "documents", label: "Documents", icon: <FileText size={17} aria-hidden="true" />, color: "#a259c6" },
    { key: "internships", label: "Internships", icon: <GraduationCap size={17} aria-hidden="true" />, color: "#7c3aed" },
  ];
  const menuItems = [...tabs,
    { key: "agencies" as TabKey, label: "Agencies", icon: <FlaskConical size={19} aria-hidden="true" />, color: "#b38600" }];
  const profileDone = (() => {
    try {
      const p = loadJson(`hub-profile-v1-${person}`, {} as Record<string, string>);
      return Object.values(p).some(v => String(v ?? "").trim());
    } catch { return false; }
  })();

  return (
    <div>
      <header className="pt-5 pb-2">
        <div className="relative overflow-hidden rounded-[28px] bg-[#58cc02] px-5 py-6 shadow-[0_6px_0_#46a302] sm:px-7 sm:py-7">
          <div className="relative z-10 mb-4 flex items-center justify-end gap-2 sm:absolute sm:right-4 sm:top-4 sm:mb-0">
            <div className="flex items-center rounded-full bg-white/25 p-1" role="group" aria-label="Appearance">
              <button type="button" aria-label="Light mode" aria-pressed={themeMode === "light"} onClick={() => onThemeMode("light")}
                className={`flex h-9 w-9 items-center justify-center rounded-full ${themeMode === "light" ? "bg-white text-[#3c3c3c] shadow" : "text-white"}`}><Sun size={17} aria-hidden="true" /></button>
              <button type="button" aria-label="Dark mode" aria-pressed={themeMode === "dark"} onClick={() => onThemeMode("dark")}
                className={`flex h-9 w-9 items-center justify-center rounded-full ${themeMode === "dark" ? "bg-white text-[#3c3c3c] shadow" : "text-white"}`}><Moon size={17} aria-hidden="true" /></button>
              <button type="button" aria-label="System theme" aria-pressed={themeMode === "auto"} onClick={() => onThemeMode("auto")}
                className={`flex h-9 w-9 items-center justify-center rounded-full ${themeMode === "auto" ? "bg-white text-[#3c3c3c] shadow" : "text-white"}`}><Monitor size={17} aria-hidden="true" /></button>
            </div>
            <button type="button" aria-label="Open menu" aria-haspopup="dialog" aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#3c3c3c] shadow-[0_3px_0_rgba(0,0,0,0.15)]">
              <Menu size={22} aria-hidden="true" />
            </button>
          </div>
          <div className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/15" aria-hidden="true" />
          <div className="relative flex items-start gap-4">
            <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-white text-[#46a302] shadow-[0_4px_0_rgba(0,0,0,0.12)] sm:flex" aria-hidden="true">
              <GraduationCap size={36} />
            </div>
            <div className="min-w-0 pr-0 sm:pr-36">
              <h1 className="font-display text-[28px] leading-[1.05] text-white sm:text-[36px]">Find the role.<br className="sm:hidden" /> Send the right application.</h1>
              <p className="mt-2 max-w-xl text-[15px] font-bold leading-snug text-white/95">
                Food, lab &amp; QA jobs across Australia.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-2.5" aria-label="Your progress">
          {stats.map(s => (
            <button key={s.label} type="button" onClick={s.go} aria-label={`${s.label}: ${s.value}. ${s.hint}`}
              className={`cursor-pointer rounded-xl border-2 border-[var(--border)] px-1 py-2 text-center shadow-[0_2px_0_var(--border)] transition-transform active:translate-y-[2px] active:shadow-none sm:rounded-2xl sm:px-3 sm:py-3 sm:shadow-[0_3px_0_var(--border)] ${s.bg} dark:bg-[var(--surface-alt)]`}>
              <div className={`flex justify-center leading-none ${s.text} dark:text-[var(--text)]`} aria-hidden="true">{s.icon}</div>
              <div className={`font-display mt-1 text-base leading-none sm:mt-1.5 sm:text-2xl ${s.text} dark:text-[var(--text)]`}>{s.value}</div>
              <div className="mt-0.5 text-[8px] font-black uppercase leading-tight tracking-wide text-[#777] dark:text-[var(--dim)] sm:mt-1 sm:text-[11px] sm:tracking-wider">{s.label}</div>
            </button>
          ))}
        </div>
        {!profileDone && (
          <div className="mt-3 flex items-center gap-3 rounded-[20px] border-2 border-[#ffc800] bg-[#fff9db] px-4 py-3.5 shadow-[0_3px_0_#ffc800] dark:bg-[var(--surface)]">
            <span className="text-[#e0a800]" aria-hidden="true"><Zap size={26} /></span>
            <p className="text-sm font-bold text-[var(--text)]">
              Add <button type="button" className="font-black underline decoration-2 underline-offset-2" onClick={() => setTab("profile")}>your profile</button> to get started.
            </p>
          </div>
        )}
        <div className="mt-4"><PersonPicker person={person} onChange={onPersonChange} /></div>
      </header>

      <nav aria-label="Sections" className="sticky top-[68px] z-30 mt-4">
        <div className="flex gap-1.5 rounded-[22px] border-2 border-[var(--border)] bg-[var(--surface)] p-2 shadow-[0_4px_0_var(--border)] sm:gap-2">
          {tabs.map(tb => (
            <button key={tb.key} type="button" onClick={() => setTab(tb.key)}
              aria-pressed={tab === tb.key} aria-label={tb.label}
              className={tab === tb.key
                ? "min-h-[52px] min-w-0 flex-1 rounded-[16px] px-1.5 py-2.5 text-[13px] font-black text-white shadow-[0_3px_0_rgba(0,0,0,0.18)] sm:px-3 sm:text-sm"
                : "min-h-[52px] min-w-0 flex-1 rounded-[16px] px-1.5 py-2.5 text-[13px] font-extrabold text-[var(--dim)] hover:bg-[var(--surface-alt)] sm:px-3 sm:text-sm"}
              style={tab === tb.key ? { background: tb.color } : undefined}>
              <span className="inline-flex align-[-3px] min-[480px]:mr-1 sm:mr-1.5" aria-hidden="true">{tb.icon}</span>
              <span className="hidden min-[480px]:inline">{tb.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {notice && tab !== "jobs" && (
        <p role="status" className="mt-3 rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold text-[#0b5a82] dark:text-[var(--text)]">{notice}</p>
      )}
      {tab === "jobs" && (
        <JobsView ctx={ctx} jobs={jobs} loading={loading} feedNote={feedNote} focus={jobsFocus}
          onRefresh={refresh} onAddJob={onAddJob} onGoProfile={() => setTab("profile")}
          newGradRole={newGradRole} setNewGradRole={setNewGradRole} />
      )}
      {tab === "profile" && <ProfileView ctx={ctx} onRefreshSync={() => void refresh()} />}
      {tab === "companies" && <CompaniesView ctx={ctx} jobs={jobs} />}
      {tab === "tracker" && <TrackerView ctx={ctx} focus={trackerFocus} onGoTraining={onGoTraining} />}
      {tab === "documents" && <DocumentsView ctx={ctx} />}
      {tab === "internships" && <InternshipsView ctx={ctx} jobs={jobs} onRefresh={refresh} />}
      {tab === "agencies" && <AgenciesView />}

      {menuOpen && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 h-full w-full cursor-default bg-black/45" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 right-0 w-[300px] max-w-[85vw] overflow-y-auto border-l-2 border-[var(--border)] bg-[var(--surface)] p-5 shadow-[-6px_0_0_rgba(0,0,0,0.08)]">
            <div className="flex items-center justify-between gap-3">
              <p className="font-display text-[22px]">Menu</p>
              <button type="button" className={btnGhost} onClick={() => setMenuOpen(false)}>Close</button>
            </div>
            <nav aria-label="Menu sections" className="mt-4 space-y-2">
              {menuItems.map(item => {
                const active = tab === item.key;
                return (
                  <button key={item.key} type="button" aria-current={active ? "page" : undefined}
                    onClick={() => { setTab(item.key); setMenuOpen(false); }}
                    className={active
                      ? "flex w-full items-center gap-3 rounded-[18px] border-2 border-[#46a302] bg-[var(--surface-green)] px-4 py-3 text-left shadow-[0_3px_0_#46a302]"
                      : "flex w-full items-center gap-3 rounded-[18px] border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left shadow-[0_3px_0_var(--border)]"}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] text-white shadow-[0_2px_0_rgba(0,0,0,0.18)]"
                      style={{ background: item.color }} aria-hidden="true">{item.icon}</span>
                    <span className="flex items-center gap-2 text-[15px] font-black text-[var(--text)]">
                      {item.label}
                      {active && <span className="rounded-full bg-[#58cc02] px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">Current</span>}
                    </span>
                  </button>
                );
              })}
            </nav>
            <div className="mt-5 border-t-2 border-dashed border-[var(--border)] pt-4">
              <p className="text-[12px] font-black uppercase tracking-[0.08em] text-[var(--dim)]">Appearance</p>
              <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Theme">
                <button type="button" aria-pressed={themeMode === "light"} onClick={() => onThemeMode("light")}
                  className={themeMode === "light" ? "pill-selected" : "pill-unselected"}>
                  <span className="inline-flex items-center gap-1"><Sun size={14} aria-hidden="true" /> Light</span>
                </button>
                <button type="button" aria-pressed={themeMode === "dark"} onClick={() => onThemeMode("dark")}
                  className={themeMode === "dark" ? "pill-selected" : "pill-unselected"}>
                  <span className="inline-flex items-center gap-1"><Moon size={14} aria-hidden="true" /> Dark</span>
                </button>
                <button type="button" aria-pressed={themeMode === "auto"} onClick={() => onThemeMode("auto")}
                  className={themeMode === "auto" ? "pill-selected" : "pill-unselected"}>Auto</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
