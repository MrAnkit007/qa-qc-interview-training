import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import { api, type ApiResponse } from "./api";
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();

type Job = ApiResponse<typeof api, "listJobs">["jobs"][number];
type Doc = ApiResponse<typeof api, "listDocuments">["documents"][number];
type Application = ApiResponse<typeof api, "listApplications">["applications"][number];
type Profile = ApiResponse<typeof api, "getProfile">["profile"];
type Contact = ApiResponse<typeof api, "listContacts">["contacts"][number];
type FindPeopleResult = ApiResponse<typeof api, "findCompanyContacts">;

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
type SortOption = (typeof SORT_OPTIONS)[number]["value"];
type ExperienceFilter = (typeof EXPERIENCE_FILTERS)[number]["value"];
const STATUSES = ["saved", "applied", "interview", "offer", "rejected", "withdrawn"] as const;
const STATUS_LABEL: Record<string, string> = {
  saved: "Saved", applied: "Applied", interview: "Interview", offer: "Offer",
  rejected: "Rejected", withdrawn: "Withdrawn",
};

/* Inline SVG icons, Lucide-style (MIT): 24×24 viewBox, stroke-based,
   drawn in code — no emoji anywhere in the UI. */
const ICON_PATHS = {
  briefcase: (<><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></>),
  user: (<><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>),
  trophy: (<><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16" /><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" /><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" /><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" /></>),
  fileText: (<><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" /></>),
  flask: (<><path d="M10 2v6L4.5 18a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 8V2" /><path d="M8.5 2h7" /><path d="M7 16h10" /></>),
  menu: (<><path d="M4 6h16" /><path d="M4 12h16" /><path d="M4 18h16" /></>),
  search: (<><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>),
  star: (<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />),
  rocket: (<><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" /><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" /><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" /><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" /></>),
  zap: (<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />),
  sliders: (<><path d="M21 4h-7" /><path d="M10 4H3" /><path d="M21 12h-9" /><path d="M8 12H3" /><path d="M21 20h-5" /><path d="M12 20H3" /><path d="M14 2v4" /><path d="M8 10v4" /><path d="M16 18v4" /></>),
  building: (<><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" /><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" /><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" /><path d="M10 6h4" /><path d="M10 10h4" /><path d="M10 14h4" /><path d="M10 18h4" /></>),
  mapPin: (<><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>),
  leaf: (<><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" /><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" /></>),
  check: (<path d="M20 6 9 17l-5-5" />),
  alert: (<><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></>),
  key: (<path d="m21 2-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4" />),
  shield: (<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1 1 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />),
  plus: (<><path d="M5 12h14" /><path d="M12 5v14" /></>),
  copy: (<><rect x="8" y="8" width="14" height="14" rx="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></>),
  external: (<><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></>),
  sparkles: (<><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /><path d="M20 3v4" /><path d="M22 5h-4" /><path d="M4 17v2" /><path d="M5 18H3" /></>),
  banknote: (<><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2" /><path d="M6 12h.01M18 12h.01" /></>),
  calendar: (<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>),
  clock: (<><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>),
  listChecks: (<><path d="M3 17l2 2 4-4" /><path d="M3 7l2 2 4-4" /><path d="M13 6h8" /><path d="M13 12h8" /><path d="M13 18h8" /></>),
  globe: (<><circle cx="12" cy="12" r="10" /><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" /><path d="M2 12h20" /></>),
  eye: (<><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /><circle cx="12" cy="12" r="3" /></>),
  refresh: (<><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></>),
  pencil: (<><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /><path d="m15 5 4 4" /></>),
  bookmark: (<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />),
  trash: (<><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>),
  download: (<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></>),
  gradCap: (<><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" /><path d="M22 10v6" /><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" /></>),
  clipboardList: (<><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><path d="M12 11h4" /><path d="M12 16h4" /><path d="M8 11h.01" /><path d="M8 16h.01" /></>),
  users: (<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>),
  mail: (<><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></>),
  linkedin: (<><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" /><rect x="2" y="9" width="4" height="12" /><circle cx="4" cy="4" r="2" /></>),
  sun: (<><circle cx="12" cy="12" r="4" /><path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" /></>),
  moon: (<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />),
  monitor: (<><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8" /><path d="M12 17v4" /></>),
} satisfies Record<string, ReactNode>;

type IconName = keyof typeof ICON_PATHS;

function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className}>
      {ICON_PATHS[name]}
    </svg>
  );
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/* Sydney calendar-day maths, mirroring the server's postedLabel: the
   printed date and the "Nd ago" age are both counted in
   Australia/Sydney days, so they always agree with each other (the
   old elapsed-ms age used the viewer's UTC-offset day boundary and
   could call a 9-day-old ad "yesterday"). */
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

/* Company matching for the contacts list, mirroring the server's
   companyKey: case/punctuation-insensitive with corporate filler
   words dropped, so a job at "Bega" groups with contacts saved under
   "Bega Group". */
function companyKey(name: string): string {
  const stop = new Set(["pty", "ltd", "limited", "inc", "australia", "australian", "au", "group", "the", "and", "co", "company"]);
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .map((w) => w.trim())
    .filter((w) => w && !stop.has(w))
    .join(" ");
}

function personKey(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* Glanceable age chip pinned to the top-right of every job card. The
   age is computed from the BOARD's own posting date with exactly the
   server's maths (Sydney calendar days), so the chip always agrees
   with the "Posted … · N days ago" line in the card body. Undated rows
   never get an invented age — they show a neutral "No posted date"
   chip instead. Fresh (this week) = accent green, under a month =
   blue, 30+ days = muted amber so stale ads are easy to skip. */
function AgeBadge({ postedAt, postedLabel }: { postedAt: string | null; postedLabel: string }) {
  if (!postedAt) {
    return (
      <span title={postedLabel} className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full border-2 border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[var(--dim)] sm:right-5 sm:top-5">
        <Icon name="clock" size={12} /> No posted date
      </span>
    );
  }
  const days = sydneyDaysAgo(postedAt);
  const text = days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days}d ago`;
  const cls = days >= 30
    ? "bg-[#fff3b0] text-[#7a5a00] border-2 border-[#e0a800] shadow-[0_2px_0_#e0a800]"
    : days >= 7
      ? "bg-[#1cb0f6] text-white shadow-[0_2px_0_#1899d6]"
      : "bg-[#58cc02] text-white shadow-[0_2px_0_#46a302]";
  return (
    <span title={postedLabel} className={`absolute right-4 top-4 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide sm:right-5 sm:top-5 ${cls}`}>
      <Icon name="clock" size={12} /> {text}
    </span>
  );
}

/* Save a text file for the user. Inside the app shell the classic
   blob-link download silently does nothing (the link was never
   attached to the page and its URL was revoked the instant it was
   clicked), so prefer the system share sheet with the file attached —
   it works in the mobile shell and offers "Save to Files" — and fall
   back to a real attached link whose URL is revoked only after the
   browser has had time to start the download. Returns how it went so
   the caller can confirm the tap landed. */
async function downloadText(filename: string, text: string): Promise<"shared" | "downloaded"> {
  const type = "text/plain;charset=utf-8";
  try {
    const file = new File([text], filename, { type });
    if (typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });
      return "shared";
    }
  } catch (e) {
    // The user closing the share sheet is a completed action, not a
    // failure; anything else falls through to the link download.
    if (e instanceof DOMException && e.name === "AbortError") return "shared";
  }
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 4000);
  return "downloaded";
}

const inputCls = "input-duo";
const labelCls = "block text-[13px] font-extrabold uppercase tracking-[0.06em] text-[#777777] dark:text-[#afc6d1] mb-1.5 ml-1";
const btnPrimary = "btn-duo-primary";
const btnGhost = "btn-duo-ghost";

type TabKey = "jobs" | "profile" | "tracker" | "documents" | "agencies" | "companies" | "internships";

/* Recruitment agencies from the target-company research (4 Dec 2026) —
   registration targets for unadvertised roles, not just boards to
   browse. Every link is the agency's own jobs/desk page from the
   research file; Kelly Scientific's page returned HTTP 502 when
   checked, so it is flagged rather than presented as a working link. */
const AGENCIES: { name: string; line: string; url: string; badge?: string; warning?: string }[] = [
  {
    name: "Evolve Scientific",
    line: "Specialist scientific recruitment — food & beverage roles including QC. Claire Meagher already has your details, so you're on their books; stay in touch for roles that never get advertised.",
    url: "https://www.evolvescientific.com.au/jobs/",
    badge: "Highest priority",
  },
  {
    name: "Bayside Group",
    line: "Food & beverage desk — QA Officers and Managers, QC Technologists, R&D, Product Development, Food Technologists and Regulatory Affairs, with Sydney roles (Ryde, Macquarie Park).",
    url: "https://www.baysidegroup.com.au/food-and-beverage-jobs",
  },
  {
    name: "Fuse Recruitment",
    line: "Food manufacturing desk — NSW food roles live now, including Smithfield and Warriewood.",
    url: "https://www.fuserecruitment.com/jobs/",
  },
  {
    name: "Hoban Recruitment",
    line: "Technical & scientific recruitment — explicitly recruits Food Technologists and QA Technicians; lab roles around Sydney, Newcastle, Wollongong and Hobart.",
    url: "https://www.hoban.com.au/jobs/",
  },
  {
    name: "Hays Australia",
    line: "Life-sciences desk — pharma and biotech weighted; QA and regulatory affairs are the closest fit.",
    url: "https://www.hays.com.au/jobs/life-sciences",
  },
  {
    name: "Randstad Australia",
    line: "Life sciences — mostly pharma and manufacturing rather than pure food; QC roles do appear.",
    url: "https://www.randstad.com.au/jobs/",
  },
  {
    name: "Kelly Scientific",
    line: "Australia's largest scientific staffing firm — lab technicians, QC chemists and R&D roles, including entry-level QC in Sydney.",
    url: "https://www.kellyservices.com.au/scientific",
    warning: "Check before using — this page returned an error (HTTP 502) when it was checked on 4 Dec 2026, so it may not load.",
  },
];

type ThemePref = "light" | "dark" | "system";

export function App() {
  const [tab, setTab] = useState<TabKey>("jobs");
  /* Dashboard tile jumps: a tile click switches tab AND tells the
     destination view which filter to show (Saved → Jobs with
     "Saved only" on; Applied / Interviews → Tracker narrowed to the
     same status groups the counts use). The nonce makes repeat taps
     re-apply even when the view is already mounted. */
  const [jobsFocus, setJobsFocus] = useState<{ savedOnly: boolean; nonce: number } | null>(null);
  const [trackerFocus, setTrackerFocus] = useState<{ filter: "applied" | "interviews"; nonce: number } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [themePref, setThemePref] = useState<ThemePref>(() => {
    try {
      const v = window.localStorage.getItem("job-apps-theme");
      return v === "light" || v === "dark" || v === "system" ? v : "system";
    } catch { return "system"; }
  });

  useEffect(() => {
    try { window.localStorage.setItem("job-apps-theme", themePref); } catch { /* private mode */ }
    const apply = () => {
      const resolved = themePref === "system"
        ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
        : themePref;
      document.documentElement.setAttribute("data-theme", resolved);
      document.documentElement.style.colorScheme = resolved;
    };
    apply();
    if (themePref !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [themePref]);

  const queryClient = useQueryClient();
  const stats = useQuery({ queryKey: ["stats"], queryFn: () => api.getStats({}) });
  const profileQ = useQuery({ queryKey: ["profile"], queryFn: () => api.getProfile({}) });

  // Backfill vegetarian preferences + Tasmania into an existing profile (only where blank),
  // then repair job locations: re-derive each job's location from its own listing
  // (older fetches labelled jobs with the town that was searched, not the job's
  // real location) and drop cross-board duplicates.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const r = await api.seedInitialData({});
        if (!cancelled && (r.profileSeeded || r.jobSeeded)) {
          void queryClient.invalidateQueries({ queryKey: ["profile"] });
          void queryClient.invalidateQueries({ queryKey: ["jobs"] });
          void queryClient.invalidateQueries({ queryKey: ["stats"] });
        }
      } catch { /* seed is best-effort */ }
      try {
        const rep = await api.repairJobLocations({});
        if (!cancelled && (rep.relabelled > 0 || rep.cleared > 0 || rep.duplicatesRemoved > 0 || rep.junkRemoved > 0 || rep.postedBackfilled > 0 || rep.postedCorrected > 0 || rep.expiredRemoved > 0 || rep.locationsRestored > 0 || rep.garbledRemoved > 0 || rep.irrelevantRemoved > 0 || rep.salariesCleaned > 0 || rep.companiesFilled > 0 || rep.joraScrubbed > 0 || rep.deadRemoved > 0 || rep.companyScrubbed > 0)) {
          void queryClient.invalidateQueries({ queryKey: ["jobs"] });
          void queryClient.invalidateQueries({ queryKey: ["stats"] });
        }
      } catch { /* repair is best-effort */ }
      try {
        // SEEK jobs fetched earlier only hold snippets (JobSpy's SEEK rows
        // carry no description text) — pull their full ads from SEEK's own
        // job API so generation and the experience tag read the whole ad.
        const bf = await api.backfillSeekDescriptions({});
        if (!cancelled && bf.updated > 0) {
          void queryClient.invalidateQueries({ queryKey: ["jobs"] });
          void queryClient.invalidateQueries({ queryKey: ["stats"] });
        }
      } catch { /* SEEK backfill is best-effort */ }
      try {
        // Jora rows stored before enrichment existed still have empty
        // companies and no ad text — read their Jora pages and enrich them
        // (or remove them if the company turns out to be a meat employer).
        const jb = await api.backfillJoraEnrichment({});
        if (!cancelled && (jb.enriched > 0 || jb.removed > 0)) {
          void queryClient.invalidateQueries({ queryKey: ["jobs"] });
          void queryClient.invalidateQueries({ queryKey: ["stats"] });
        }
      } catch { /* Jora backfill is best-effort */ }
      try {
        // LinkedIn guest rows are stored as title cards only — fetch the
        // full ad text for the ones still missing it.
        const lb = await api.backfillLinkedInDescriptions({});
        if (!cancelled && lb.updated > 0) {
          void queryClient.invalidateQueries({ queryKey: ["jobs"] });
          void queryClient.invalidateQueries({ queryKey: ["stats"] });
        }
      } catch { /* LinkedIn backfill is best-effort */ }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tab colours are the deep shades of the palette (the same hues as
  // the bright accents, darkened) so white bold labels keep real
  // contrast on the active tab in both colour schemes.
  const tabs: { key: TabKey; label: string; icon: IconName; color: string }[] = [
    { key: "jobs", label: "Jobs", icon: "briefcase", color: "#46a302" },
    { key: "profile", label: "My profile", icon: "user", color: "#1899d6" },
    { key: "companies", label: "Companies", icon: "building", color: "#0f766e" },
    { key: "tracker", label: "Tracker", icon: "trophy", color: "#cc7500" },
    { key: "documents", label: "Documents", icon: "fileText", color: "#a259c6" },
    { key: "internships", label: "Internships", icon: "gradCap", color: "#7c3aed" },
  ];

  const menuItems: { key: TabKey; label: string; icon: IconName; color: string }[] = [
    { key: "jobs", label: "Jobs", icon: "briefcase", color: "#46a302" },
    { key: "profile", label: "My profile", icon: "user", color: "#1899d6" },
    { key: "companies", label: "Companies", icon: "building", color: "#0f766e" },
    { key: "tracker", label: "Tracker", icon: "trophy", color: "#cc7500" },
    { key: "documents", label: "Documents", icon: "fileText", color: "#a259c6" },
    { key: "internships", label: "Internships", icon: "gradCap", color: "#7c3aed" },
    { key: "agencies", label: "Agencies", icon: "flask", color: "#b38600" },
  ];

  // Escape closes the side drawer, like any dialog.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-4xl px-4 pb-16">
        {/* Duolingo-style hero */}
        <header className="pt-5 pb-2">
          <div className="overflow-hidden rounded-[28px] bg-[#58cc02] px-5 py-6 sm:px-7 sm:py-7 shadow-[0_6px_0_#46a302] relative">
            <div className="relative z-10 mb-4 flex items-center justify-end gap-2 sm:absolute sm:right-4 sm:top-4 sm:mb-0">
              <div className="flex items-center rounded-full bg-white/25 p-1" role="group" aria-label="Appearance">
                <button type="button" aria-label="Light mode" aria-pressed={themePref === "light"} onClick={() => setThemePref("light")} className={`flex h-9 w-9 items-center justify-center rounded-full ${themePref === "light" ? "bg-white text-[#3c3c3c] shadow" : "text-white"}`}><Icon name="sun" size={17} /></button>
                <button type="button" aria-label="Dark mode" aria-pressed={themePref === "dark"} onClick={() => setThemePref("dark")} className={`flex h-9 w-9 items-center justify-center rounded-full ${themePref === "dark" ? "bg-white text-[#3c3c3c] shadow" : "text-white"}`}><Icon name="moon" size={17} /></button>
                <button type="button" aria-label="System theme" aria-pressed={themePref === "system"} onClick={() => setThemePref("system")} className={`flex h-9 w-9 items-center justify-center rounded-full ${themePref === "system" ? "bg-white text-[#3c3c3c] shadow" : "text-white"}`}><Icon name="monitor" size={17} /></button>
              </div>
              <button
                type="button"
                aria-label="Open menu"
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(true)}
                className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#3c3c3c] shadow-[0_3px_0_rgba(0,0,0,0.15)]"
              >
                <Icon name="menu" size={22} />
              </button>
            </div>
            <div className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/15" aria-hidden="true" />
            <div className="relative flex items-start gap-4">
              <div className="hidden sm:flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-white text-[#46a302] shadow-[0_4px_0_rgba(0,0,0,0.12)]" aria-hidden="true"><Icon name="gradCap" size={36} /></div>
              <div className="min-w-0 pr-0 sm:pr-36">
                <h1 className="font-display text-[28px] leading-[1.05] sm:text-[36px] text-white">Find the role.<br className="sm:hidden" /> Send the right application.</h1>
                <p className="mt-2 text-[15px] font-bold leading-snug text-white/95 max-w-xl">
                  Food, lab &amp; QA jobs across Australia.
                </p>
              </div>
            </div>
          </div>

          {/* Dashboard stats — compact on mobile, 5 across */}
          {stats.data && (
            <div className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-2.5" aria-label="Your progress">
              {[
                { label: "Jobs found", value: stats.data.jobs, bg: "bg-[#ddf4ff]", text: "text-[#1899d6]", icon: "search" as IconName, hint: "See all jobs", go: () => { setJobsFocus({ savedOnly: false, nonce: Date.now() }); setTab("jobs"); } },
                { label: "Saved", value: stats.data.savedJobs, bg: "bg-[#fff3b0]", text: "text-[#b38600]", icon: "star" as IconName, hint: "See saved jobs", go: () => { setJobsFocus({ savedOnly: true, nonce: Date.now() }); setTab("jobs"); } },
                { label: "Applied", value: stats.data.applied, bg: "bg-[#d7ffb8]", text: "text-[#46a302]", icon: "rocket" as IconName, hint: "See applied roles in the tracker", go: () => { setTrackerFocus({ filter: "applied", nonce: Date.now() }); setTab("tracker"); } },
                { label: "Interviews", value: stats.data.interviews, bg: "bg-[#ffe8ff]", text: "text-[#a259c6]", icon: "trophy" as IconName, hint: "See interviews in the tracker", go: () => { setTrackerFocus({ filter: "interviews", nonce: Date.now() }); setTab("tracker"); } },
                { label: "Doc sets", value: stats.data.documents, bg: "bg-[#ffe0e0]", text: "text-[#d33131]", icon: "fileText" as IconName, hint: "See your documents", go: () => setTab("documents") },
              ].map((s) => (
                <button key={s.label} type="button" onClick={s.go} aria-label={`${s.label}: ${s.value}. ${s.hint}`} className={`cursor-pointer rounded-xl sm:rounded-2xl border-2 border-[var(--border)] ${s.bg} dark:bg-[var(--surface-alt)] px-1 py-2 sm:px-3 sm:py-3 text-center shadow-[0_2px_0_var(--border)] sm:shadow-[0_3px_0_var(--border)] transition-transform active:translate-y-[2px] active:shadow-none`}>
                  <div className={`flex justify-center leading-none ${s.text} dark:text-[var(--text)]`} aria-hidden="true"><span className="sm:hidden"><Icon name={s.icon} size={14} /></span><span className="hidden sm:block"><Icon name={s.icon} size={20} /></span></div>
                  <div className={`font-display text-base sm:text-2xl leading-none mt-1 sm:mt-1.5 ${s.text} dark:text-[var(--text)]`}>{s.value}</div>
                  <div className="text-[8px] sm:text-[11px] font-black uppercase tracking-wide sm:tracking-wider text-[#777] dark:text-[var(--dim)] mt-0.5 sm:mt-1 leading-tight">{s.label}</div>
                </button>
              ))}
            </div>
          )}
          {profileQ.data && !profileQ.data.hasProfile && (
            <div className="mt-3 rounded-[20px] border-2 border-[#ffc800] bg-[#fff9db] dark:bg-[var(--surface)] px-4 py-3.5 flex items-center gap-3 shadow-[0_3px_0_#ffc800]">
              <span className="text-[#e0a800]" aria-hidden="true"><Icon name="zap" size={26} /></span>
              <p className="text-sm font-bold text-[var(--text)]">
                Add <button type="button" className="font-black underline decoration-2 underline-offset-2" onClick={() => setTab("profile")}>your profile</button> to get started.
              </p>
            </div>
          )}
        </header>

        <nav aria-label="Sections" className="sticky top-2 z-20 mt-4">
          <div className="flex gap-1.5 sm:gap-2 rounded-[22px] border-2 border-[var(--border)] bg-[var(--surface)] p-2 shadow-[0_4px_0_var(--border)]">
            {tabs.map((tb) => (
              <button
                key={tb.key}
                type="button"
                onClick={() => setTab(tb.key)}
                aria-pressed={tab === tb.key}
                aria-label={tb.label}
                className={
                  tab === tb.key
                    ? "flex-1 min-w-0 rounded-[16px] px-1.5 sm:px-3 py-2.5 text-[13px] sm:text-sm font-black text-white min-h-[52px] shadow-[0_3px_0_rgba(0,0,0,0.18)]"
                    : "flex-1 min-w-0 rounded-[16px] px-1.5 sm:px-3 py-2.5 text-[13px] sm:text-sm font-extrabold text-[var(--dim)] hover:bg-[var(--surface-alt)] min-h-[52px]"
                }
                style={tab === tb.key ? { background: tb.color } : undefined}
              >
                {/* Six tabs now: below 480px the bar is icon-only so
                    no label wraps or clips (the old four-tab bar
                    already wrapped "Documents" at phone width); the
                    button's aria-label keeps every tab named. */}
                <span className="min-[480px]:mr-1 sm:mr-1.5 inline-flex align-[-3px]" aria-hidden="true"><Icon name={tb.icon} size={17} /></span><span className="hidden min-[480px]:inline">{tb.label}</span>
              </button>
            ))}
          </div>
        </nav>

        {tab === "jobs" && <JobsView focus={jobsFocus} onGoProfile={() => setTab("profile")} onGoDocuments={() => setTab("documents")} onGoTracker={() => setTab("tracker")} />}
        {tab === "profile" && <ProfileView />}
        {tab === "companies" && <CompaniesView onGoProfile={() => setTab("profile")} />}
        {tab === "tracker" && <TrackerView focus={trackerFocus} />}
        {tab === "documents" && <DocumentsView />}
        {tab === "internships" && <InternshipsView onGoProfile={() => setTab("profile")} onGoDocuments={() => setTab("documents")} onGoTracker={() => setTab("tracker")} />}
        {tab === "agencies" && <AgenciesView />}
      </main>

      {menuOpen && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 h-full w-full cursor-default bg-black/45" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 right-0 w-[300px] max-w-[85vw] overflow-y-auto border-l-2 border-[var(--border)] bg-[var(--surface)] p-5 shadow-[-6px_0_0_rgba(0,0,0,0.08)]">
            <div className="flex items-center justify-between gap-3">
              <p className="font-display text-[22px]">Menu</p>
              <button type="button" className={btnGhost} onClick={() => setMenuOpen(false)}>Close</button>
            </div>
            <nav aria-label="Menu sections" className="mt-4 space-y-2">
              {menuItems.map((item) => {
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => { setTab(item.key); setMenuOpen(false); }}
                    className={
                      active
                        ? "flex w-full items-center gap-3 rounded-[18px] border-2 border-[var(--accent-dark)] bg-[var(--surface-green)] px-4 py-3 text-left shadow-[0_3px_0_var(--accent-dark)]"
                        : "flex w-full items-center gap-3 rounded-[18px] border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left shadow-[0_3px_0_var(--border)]"
                    }
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] text-white shadow-[0_2px_0_rgba(0,0,0,0.18)]" style={{ background: item.color }} aria-hidden="true">
                      <Icon name={item.icon} size={19} />
                    </span>
                    <span className="flex items-center gap-2 text-[15px] font-black text-[var(--text)]">
                      {item.label}
                      {active && <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">Current</span>}
                    </span>
                  </button>
                );
              })}
            </nav>
            <div className="mt-5 border-t-2 border-dashed border-[var(--border)] pt-4">
              <p className="text-[12px] font-black uppercase tracking-[0.08em] text-[var(--dim)]">Appearance</p>
              <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Theme">
                <button type="button" aria-pressed={themePref === "light"} onClick={() => setThemePref("light")} className={themePref === "light" ? "pill-selected" : "pill-unselected"}><span className="inline-flex items-center gap-1"><Icon name="sun" size={14} /> Light</span></button>
                <button type="button" aria-pressed={themePref === "dark"} onClick={() => setThemePref("dark")} className={themePref === "dark" ? "pill-selected" : "pill-unselected"}><span className="inline-flex items-center gap-1"><Icon name="moon" size={14} /> Dark</span></button>
                <button type="button" aria-pressed={themePref === "system"} onClick={() => setThemePref("system")} className={themePref === "system" ? "pill-selected" : "pill-unselected"}>Auto</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Agencies ----------------
   Registration targets from the target-company research: consultants at
   these agencies match registered candidates to unadvertised roles, so
   the page leads with registering and staying in touch, and every entry
   links straight to the agency's own jobs / desk page. */

function AgenciesView() {
  return (
    <section className="pt-2">
      <div className="card-duo p-5 sm:p-6">
        <h2 className="font-display text-[24px] leading-tight"><span className="mr-2 inline-flex align-[-3px] text-[#1cb0f6]" aria-hidden="true"><Icon name="flask" size={24} /></span>Recruitment agencies</h2>
      </div>
      <div className="mt-4 space-y-4">
        {AGENCIES.map((a) => (
          <article key={a.name} className="card-duo card-duo-hover p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-[20px] leading-tight">{a.name}</h3>
              {a.badge && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#fff3b0] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[#7a5a00] shadow-[0_2px_0_#e0a800]"><Icon name="star" size={12} />{a.badge}</span>
              )}
            </div>
            <p className="mt-1.5 text-sm font-semibold leading-relaxed text-[var(--dim)]">{a.line}</p>
            {a.warning && (
              <p className="mt-2 flex items-start gap-2 rounded-2xl border-2 border-[#ffc800] bg-[#fff9db] dark:bg-[var(--surface-alt)] px-4 py-3 text-sm font-bold">
                <span className="mt-0.5 shrink-0 text-[#b38600]" aria-hidden="true"><Icon name="alert" size={17} /></span><span>{a.warning}</span>
              </p>
            )}
            <div className="mt-3">
              <a href={a.url} target="_blank" rel="noreferrer" className="btn-duo-blue">
                {a.warning ? "Open the page (check it loads)" : `Register / see roles at ${a.name}`} <Icon name="external" size={16} />
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Custom locations ----------------
   Search-and-add manager for towns/regions beyond the built-in Sydney /
   Dubbo / Orange / Regional NSW / Tasmania filters and the interstate
   regional buckets (Regional VIC / QLD / SA / WA / NT and ACT). Used
   inside the Jobs filter sheet and on the Profile tab. Added locations
   persist in the space's settings and appear as filter options for
   pinpointing the Australia-wide list. Removing one keeps its stored
   jobs. */

function CustomLocationsManager() {
  const queryClient = useQueryClient();
  const locsQ = useQuery({ queryKey: ["custom-locations"], queryFn: () => api.getCustomLocations({}) });
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");

  const add = useMutation({
    mutationFn: async (name: string) => await api.addCustomLocation({ name }),
    onSuccess: (r) => {
      setDraft("");
      setNotice(`${r.added} added.`);
      void queryClient.invalidateQueries({ queryKey: ["custom-locations"] });
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "Could not add that location."),
  });

  const removeLoc = useMutation({
    mutationFn: async (name: string) => await api.removeCustomLocation({ name }),
    onSuccess: () => {
      setNotice("");
      void queryClient.invalidateQueries({ queryKey: ["custom-locations"] });
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "Could not remove that location."),
  });

  const added = locsQ.data?.locations ?? [];
  const suggestions = (locsQ.data?.suggestions ?? []).filter(
    (s) => !added.some((a) => a.toLowerCase() === s.toLowerCase()),
  );
  const draftTrim = draft.trim().toLowerCase();
  const visibleSuggestions = draftTrim
    ? suggestions.filter((s) => s.toLowerCase().includes(draftTrim))
    : suggestions;

  return (
    <div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) add.mutate(draft.trim());
        }}
      >
        <div className="min-w-0 flex-1">
          <label htmlFor="custom-location-input" className="sr-only">Search for a town or region to add</label>
          <input
            id="custom-location-input"
            className={inputCls}
            {...FIELDS.addCustomLocation.name}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type a town — e.g. Wagga Wagga, Geelong, Toowoomba, Launceston…"
            autoComplete="off"
          />
        </div>
        <button type="submit" className={btnPrimary} disabled={add.isPending || !draft.trim()}>
          {add.isPending ? "Adding…" : "Add"}
        </button>
      </form>
      {visibleSuggestions.length > 0 && (
        <div className="mt-2.5">
          <p className="text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Suggestions — tap to add</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {visibleSuggestions.map((s) => (
              <button key={s} type="button" className="pill-unselected" disabled={add.isPending} onClick={() => add.mutate(s)}>
                + {s}
              </button>
            ))}
          </div>
        </div>
      )}
      {draftTrim && visibleSuggestions.length === 0 && (
        <p className="mt-2 text-xs text-[var(--dim)]">Tap <strong>Add</strong> to add “{draft.trim()}”.</p>
      )}
      {added.length > 0 && (
        <div className="mt-3">
          <p className="text-[12px] font-black uppercase tracking-[0.08em] text-[#46a302]">Your added locations</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {added.map((loc) => (
              <span key={loc} className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#a6e07a] bg-[#d7ffb8] py-1.5 pl-3.5 pr-1.5 text-[13px] font-extrabold text-[#2f6b00]">
                <Icon name="mapPin" size={14} /> {loc}
                <button
                  type="button"
                  aria-label={`Remove ${loc}`}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/70 text-sm font-black text-[#2f6b00]"
                  disabled={removeLoc.isPending}
                  onClick={() => removeLoc.mutate(loc)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
      {notice && <p role="status" className="mt-2 text-sm font-bold text-[#2f6b00] dark:text-[var(--text)]">{notice}</p>}
    </div>
  );
}

/* ---------------- Jobs ---------------- */

/* One labelled fact row on a job card (salary, location, board,
   posted date, company): icon, small caps label, value. */
function MetaRow({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <span className="mt-[3px] shrink-0 text-[#1899d6]" aria-hidden="true"><Icon name={icon} size={16} /></span>
      <span className="w-[76px] shrink-0 pt-[2px] text-[11px] font-black uppercase tracking-[0.06em] text-[var(--dim)]">{label}</span>
      <span className="min-w-0 font-bold leading-snug">{children}</span>
    </div>
  );
}

/* ---------------- Job card ----------------
   The one job-card component, shared by the Jobs tab and the
   Internships tab so both lists look and behave identically — same
   badges, same View listing / copy / generate / mark-as-applied /
   save / track actions. Per-card state (description open, edit box,
   people panel, in-flight flags) lives here rather than in the
   parent view, which only supplies the job, its tracker entry (if
   any) and the navigation / notice callbacks. */
function JobCard({ job: j, tracked, newGradRole, onNotice, onGoTracker, onGoProfile, onGoDocuments }: {
  job: Job;
  tracked: Application | undefined;
  newGradRole: boolean;
  onNotice: (msg: string) => void;
  onGoTracker: () => void;
  onGoProfile: () => void;
  onGoDocuments: () => void;
}) {
  const queryClient = useQueryClient();
  const [generating, setGenerating] = useState(false);
  const [marking, setMarking] = useState(false);
  const [fetchingDesc, setFetchingDesc] = useState(false);
  const [copied, setCopied] = useState(false);
  const [descOpen, setDescOpen] = useState(false);
  const [descEditing, setDescEditing] = useState(false);
  const [descText, setDescText] = useState("");
  const [peopleOpen, setPeopleOpen] = useState(false);

  const invalidateJobLists = () => {
    void queryClient.invalidateQueries({ queryKey: ["jobs"] });
    void queryClient.invalidateQueries({ queryKey: ["jobs-internships"] });
  };

  const blocklistQ = useQuery({ queryKey: ["veg-blocklist"], queryFn: () => api.getVegBlocklist({}) });
  const hideEmployer = useMutation({
    mutationFn: async (company: string) => await api.hideEmployer({ company }),
    onSuccess: (_r, company) => { onNotice(`“${company}” added to your vegetarian blocklist — its jobs are now hidden whenever Vegetarian-friendly only is on.`); invalidateJobLists(); void queryClient.invalidateQueries({ queryKey: ["veg-blocklist"] }); },
    onError: (e) => onNotice(e instanceof Error ? e.message : "Could not hide that employer."),
  });

  const save = useMutation({
    mutationFn: async (job: Job) => await api.toggleSaveJob({ id: job.id, saved: !job.saved }),
    onSuccess: () => invalidateJobLists(),
  });

  const remove = useMutation({
    mutationFn: async (id: number) => await api.deleteJob({ id }),
    onSuccess: () => invalidateJobLists(),
  });

  const track = useMutation({
    mutationFn: async (id: number) => await api.trackJob({ jobId: id }),
    onSuccess: (r) => {
      onNotice(r.alreadyTracked ? "Already in your tracker." : "Added to your tracker.");
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
    onError: (e) => onNotice(e instanceof Error ? e.message : "Could not add that job to your tracker."),
  });

  // Mark as applied: create the tracker entry if needed, then set its
  // status to Applied with today's date. The Tracker tab can move it on
  // from there (interview, offer, rejected, withdrawn).
  const markApplied = useMutation({
    mutationFn: async (job: Job) => {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      if (tracked) {
        return await api.updateApplication({ id: tracked.id, status: "applied", appliedDate: tracked.appliedDate || today, notes: tracked.notes });
      }
      const created = await api.trackJob({ jobId: job.id });
      return await api.updateApplication({ id: created.id, status: "applied", appliedDate: today, notes: "" });
    },
    onMutate: () => setMarking(true),
    onSettled: () => setMarking(false),
    onSuccess: (_r, job) => {
      onNotice(`“${job.title}” marked as applied today — it is in your Tracker, where you can move it to Interview when you hear back.`);
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
    onError: (e) => onNotice(e instanceof Error ? e.message : "Could not mark that job as applied."),
  });

  const generate = useMutation({
    mutationFn: async (job: Job) => {
      // Experience-required roles always show the QA internships, even if the
      // new-grad toggle is on — the server enforces the same rule.
      const effectiveNewGrad = job.experienceLevel === "experienced" ? false : newGradRole;
      return await api.generateDocuments({ jobId: job.id, newGradRole: effectiveNewGrad });
    },
    onMutate: () => setGenerating(true),
    onSettled: () => setGenerating(false),
    onSuccess: (data, job) => {
      const basis = data.usedFullDescription
        ? "Tailored against the full job description."
        : "Note: only the short listing snippet was available for this job — fetch or paste the full description and regenerate for closer tailoring.";
      onNotice(
        (job.experienceLevel === "experienced"
          ? `Documents ready — your QA internships are foregrounded for this experience-required role. ${basis}`
          : `Documents ready. ${basis}`) +
        " Written with the recruiter pass (match score, missing keywords, red flags), XYZ-formula experience bullets and a plain-language humanising pass, and cleaned of invisible characters. No tool can guarantee how an employer's screening or a detector reads a document, so give it a read before you send it.",
      );
      void queryClient.invalidateQueries({ queryKey: ["documents"] });
      invalidateJobLists();
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      onGoDocuments();
    },
    onError: (e) => onNotice(e instanceof Error ? e.message : "Generation failed. Try again."),
  });

  const fetchDesc = useMutation({
    mutationFn: async (job: Job) => await api.fetchFullDescription({ jobId: job.id }),
    onMutate: () => setFetchingDesc(true),
    onSettled: () => setFetchingDesc(false),
    onSuccess: (r) => {
      onNotice(r.message);
      invalidateJobLists();
    },
    onError: (e) => onNotice(e instanceof Error ? e.message : "Could not fetch the full description. You can paste it in instead."),
  });

  // Copy the FULL stored description (never the snippet) to the
  // clipboard. The button is disabled on snippet-only jobs, so this
  // handler only ever runs with a full description on file.
  const copyDesc = async (job: Job) => {
    try {
      await navigator.clipboard.writeText(job.fullDescription);
      setCopied(true);
      onNotice(`Full job description for “${job.title}” copied — paste it wherever you work with Muse.`);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotice("Copy did not work in this browser — open “Read full description” on the job and copy the text from there.");
    }
  };

  const saveDesc = useMutation({
    mutationFn: async (v: { id: number; text: string }) => await api.saveFullDescription({ jobId: v.id, text: v.text }),
    onSuccess: () => {
      setDescEditing(false);
      onNotice("Full description saved. Document generation and the experience-level tag now use it.");
      invalidateJobLists();
    },
    onError: (e) => onNotice(e instanceof Error ? e.message : "Could not save the description."),
  });

  return (
        <article className="card-duo card-duo-hover relative p-5 sm:p-6">
          {/* Glanceable age chip, top-right — from the board's own
              posting date, never the fetch date (see AgeBadge). */}
          <AgeBadge postedAt={j.postedAt} postedLabel={j.postedLabel} />
          {/* 1 · Job title · Company directly underneath, with an
              (agency) marker when a recruitment agency posted it.
              Right padding keeps the text clear of the age chip. */}
          <h2 className="font-display pr-28 text-[22px] leading-tight">{j.title}</h2>
          <p className="mt-1 flex items-center gap-1.5 pr-28 text-[15px] font-extrabold">
            <span className="shrink-0 text-[#1899d6]" aria-hidden="true"><Icon name="building" size={16} /></span>
            {j.company
              ? <span>{j.company}{j.isAgency && <span className="font-bold text-[var(--dim)]"> (agency)</span>}</span>
              : <span className="text-[var(--dim)]">Company not stated in listing</span>}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {!j.isExpired && j.postedAt && sydneyDaysAgo(j.postedAt) >= 0 && sydneyDaysAgo(j.postedAt) < 7 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#ffc800] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[#7a5a00] shadow-[0_2px_0_#e0a800]"><Icon name="zap" size={12} /> New this week</span>
            )}
            {j.isExpired && (
              <span className="rounded-full bg-[#ff4b4b] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-white shadow-[0_2px_0_#d33131]">Expired — closing date in the listing has passed</span>
            )}
            {j.experienceLevel === "entry" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#58cc02] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-white shadow-[0_2px_0_#46a302]"><Icon name="check" size={12} /> Entry level — no experience needed</span>
            ) : (
              <span className="rounded-full bg-[#1cb0f6] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-white shadow-[0_2px_0_#1899d6]">Experience required — show internships</span>
            )}
            {j.hasFullDescription ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#58cc02] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-white shadow-[0_2px_0_#46a302]"><Icon name="check" size={12} /> Full description saved</span>
            ) : (
              <span className="rounded-full border-2 border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wide">Snippet only</span>
            )}
            {j.isVegFriendly && <span className="inline-flex items-center gap-1 rounded-full bg-[#d7ffb8] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[#2f6b00] border border-[#a6e07a]"><Icon name="leaf" size={12} /> Vegetarian-friendly sector</span>}
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${j.dutyScore >= 3 ? "bg-[#58cc02] text-white shadow-[0_2px_0_#46a302]" : j.dutyScore >= 1 ? "bg-[#fff3b0] text-[#7a5a00] border border-[#e0a800]" : "bg-[#ffe0e0] text-[#8a1f1f] border border-[#ff9d9d]"}`} title={j.dutyMatched.length ? `Matches: ${j.dutyMatched.join(", ")}` : "No food-technologist duties found in the full description"}>
              <Icon name="listChecks" size={12} /> {j.dutyLabel} · {j.dutyScore}/8{j.dutyScore === 0 ? " — may not count for skill assessment" : ""}
            </span>
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${j.vetassessTier === "eligible" ? "bg-[#58cc02] text-white shadow-[0_2px_0_#46a302]" : j.vetassessTier === "borderline" && j.vetassessEvidenced ? "bg-[#fff3b0] text-[#7a5a00] border border-[#e0a800]" : j.vetassessTier === "borderline" ? "bg-[#ffe0e0] text-[#8a1f1f] border border-[#ff9d9d]" : "bg-[var(--surface-alt)] text-[var(--dim)] border border-[var(--border)]"}`} title={j.vetassessNote}>
              <Icon name="shield" size={12} /> VETASSESS · {j.vetassessLabel}
            </span>
            {j.isMeatRelated && <span className="rounded-full border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-semibold">Meat / seafood{j.meatReason ? ` — ${j.meatReason}` : ""}</span>}
            {/tasmania|hobart|launceston/i.test(j.location) && <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-semibold">Tasmania</span>}
            {/dubbo/i.test(j.location) && <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-semibold">Dubbo — regional NSW</span>}
            {/orange/i.test(j.location) && <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-semibold">Orange — regional NSW</span>}
            {tracked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#fff3b0] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[#7a5a00] border border-[#ffe066]"><Icon name="trophy" size={12} /> In tracker · {STATUS_LABEL[tracked?.status ?? ""] ?? tracked?.status}</span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-[var(--dim)]">{j.experienceReason}</p>
          {j.vetassessDuties.length > 0 && (
            <p className="mt-1 text-xs font-bold text-[var(--dim)]">Standard-setting duties in this ad: {j.vetassessDuties.join(" · ")}</p>
          )}
          {j.vetassessTier === "borderline" && !j.vetassessEvidenced && (
            <p className="mt-1 text-xs font-bold text-[#8a1f1f] dark:text-[#ffb3b3]">{j.vetassessNote}</p>
          )}
          {/* 2 · Salary (only when the listing states one) · 3 · Location · 4 · Board · 5 · Posted date */}
          <div className="mt-3 space-y-1.5 border-t-2 border-dashed border-[var(--border)] pt-3">
            {j.salary && <MetaRow icon="banknote" label="Salary">{j.salary}</MetaRow>}
            <MetaRow icon="mapPin" label="Location">{j.location || "Location not stated in listing"}</MetaRow>
            <MetaRow icon="briefcase" label="Board">{j.sourceBoard}</MetaRow>
            <MetaRow icon="calendar" label="Posted">
              {j.postedLabel}
            </MetaRow>
          </div>
          {j.snippet && <p className="mt-2.5 text-sm text-[var(--dim)] line-clamp-3">{j.snippet}</p>}
          {/* 6 · Short requirements / responsibilities, from the ad itself */}
          {j.keyPoints.length > 0 && (
            <div className="mt-3">
              <p className="flex items-center gap-1.5 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]"><Icon name="listChecks" size={15} /> Key requirements &amp; responsibilities</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm font-semibold leading-snug">
                {j.keyPoints.map((k, i) => <li key={i}>{k}</li>)}
              </ul>
            </div>
          )}
          {/* 7 · Sponsorship, only when the ad itself states it */}
          {j.sponsorship && (
            <p className="mt-3 flex items-start gap-2 text-sm font-bold">
              <span className="mt-0.5 shrink-0 text-[#1cb0f6]" aria-hidden="true"><Icon name="globe" size={16} /></span>
              <span><span className="text-[var(--dim)]">Sponsorship: </span>{j.sponsorship}</span>
            </p>
          )}

          {j.hasFullDescription ? (
            <p className="mt-1.5 text-xs text-[var(--dim)]">
              Full description on file ({j.fullDescription.length.toLocaleString()} chars{j.descriptionFetchedAt ? ` · ${fmtDate(j.descriptionFetchedAt)}` : ""})
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-[var(--dim)]">Snippet only — fetch the full description to tailor documents.</p>
          )}
          {/* 9 · View job listing · 10 · Copy job description · 11 · Create resume + cover with Muse · Mark as applied */}
          <div className="mt-4 flex flex-wrap gap-2">
            {!j.sourceUrl.startsWith("manual:") ? (
              <a href={j.sourceUrl} target="_blank" rel="noreferrer" className="btn-duo-blue">
                <Icon name="external" size={16} /> View job listing
              </a>
            ) : (
              <button type="button" className="btn-duo-disabled" disabled aria-disabled="true" title="No listing link is on file for this job — it was added by hand, so there is no listing page to open">
                <Icon name="external" size={16} /> View job listing
              </button>
            )}
            {j.hasFullDescription ? (
              <button type="button" className={btnGhost} onClick={() => void copyDesc(j)}>
                <Icon name={copied ? "check" : "copy"} size={16} /> {copied ? "Copied" : "Copy job description"}
              </button>
            ) : (
              <button type="button" className="btn-duo-disabled" disabled aria-disabled="true" title="Copy unlocks once the full job description is on file — use Fetch full description below first">
                <Icon name="copy" size={16} /> Copy job description
              </button>
            )}
            <button type="button" className={btnPrimary} disabled={generating} onClick={() => generate.mutate(j)}>
              <Icon name="sparkles" size={16} /> {generating ? "Writing…" : j.experienceLevel === "experienced" ? "Create resume + cover with Muse (with internships)" : "Create resume + cover with Muse"}
            </button>
            {(() => {
              const app = tracked;
              if (app && app.status !== "saved") {
                return (
                  <button type="button" className={btnGhost} onClick={onGoTracker}>
                    <Icon name="check" size={16} /> {STATUS_LABEL[app.status] ?? app.status} — in your tracker
                  </button>
                );
              }
              return (
                <button type="button" className={btnGhost} disabled={marking} onClick={() => markApplied.mutate(j)}>
                  <Icon name="check" size={16} /> {marking ? "Marking…" : "Mark as applied"}
                </button>
              );
            })()}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {!j.hasFullDescription && !j.sourceUrl.startsWith("manual:") && (
              <button type="button" className={btnGhost} disabled={fetchingDesc} onClick={() => fetchDesc.mutate(j)}>
                <Icon name="refresh" size={15} /> {fetchingDesc ? "Reading full ad…" : "Fetch full description"}
              </button>
            )}
            {j.hasFullDescription && (
              <button type="button" className={btnGhost} aria-expanded={descOpen} onClick={() => setDescOpen(!descOpen)}>
                <Icon name="eye" size={15} /> {descOpen ? "Hide full description" : "Read full description"}
              </button>
            )}
            {!j.sourceUrl.startsWith("manual:") && j.hasFullDescription && (
              <button type="button" className={btnGhost} disabled={fetchingDesc} onClick={() => fetchDesc.mutate(j)}>
                <Icon name="refresh" size={15} /> {fetchingDesc ? "Re-reading…" : "Re-fetch description"}
              </button>
            )}
            <button type="button" className={btnGhost} aria-expanded={descEditing}
              onClick={() => { if (!descEditing) setDescText(j.fullDescription); setDescEditing(!descEditing); }}>
              <Icon name="pencil" size={15} /> {j.hasFullDescription ? "Edit description" : "Paste full description"}
            </button>
            {j.company && (
              <button type="button" className={btnGhost} aria-expanded={peopleOpen}
                onClick={() => setPeopleOpen(!peopleOpen)}>
                <Icon name="users" size={15} /> {peopleOpen ? "Hide people" : "Find people to email"}
              </button>
            )}
            {!tracked && (
              <button type="button" className={btnGhost} onClick={() => track.mutate(j.id)}><Icon name="bookmark" size={15} /> Track</button>
            )}
            {j.company && !(blocklistQ.data?.blocklist ?? []).some((b) => b.toLowerCase() === j.company.toLowerCase()) && (
              <button type="button" className={btnGhost} disabled={hideEmployer.isPending} onClick={() => hideEmployer.mutate(j.company)}>
                <Icon name="leaf" size={15} /> Not vegetarian — hide this employer
              </button>
            )}
            <button type="button" className={btnGhost} aria-pressed={j.saved} onClick={() => save.mutate(j)}>
              <Icon name={j.saved ? "check" : "bookmark"} size={15} /> {j.saved ? "Saved" : "Save"}
            </button>
            <button type="button" className={btnGhost} aria-label={`Remove ${j.title}`} onClick={() => remove.mutate(j.id)}><Icon name="trash" size={15} /> Remove</button>
          </div>
          {descOpen && j.hasFullDescription && (
            <div className="mt-4">
              <h3 className="font-display text-base">Full job description</h3>
              <pre className="mt-1 max-h-96 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-[var(--surface-alt)] border-2 border-[var(--border)] p-4 text-sm leading-relaxed">{j.fullDescription}</pre>
            </div>
          )}
          {peopleOpen && (
            <JobPeoplePanel job={j} onGoProfile={onGoProfile} />
          )}
          {descEditing && (
            <div className="mt-4 space-y-2">
              <label htmlFor={`desc-edit-${j.id}`} className={labelCls}>
                Full job description — paste the complete ad text (responsibilities, requirements, about the company)
              </label>
              <textarea id={`desc-edit-${j.id}`} className={inputCls} rows={10} {...FIELDS.saveFullDescription.text}
                value={descText} onChange={(e) => setDescText(e.target.value)}
                placeholder="Paste the full job advertisement here…" />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={btnPrimary} disabled={saveDesc.isPending || !descText.trim()}
                  onClick={() => saveDesc.mutate({ id: j.id, text: descText })}>
                  {saveDesc.isPending ? "Saving…" : "Save full description"}
                </button>
                <button type="button" className={btnGhost} onClick={() => setDescEditing(false)}>Cancel</button>
              </div>
            </div>
          )}
        </article>
  );
}

function JobsView({ focus, onGoProfile, onGoDocuments, onGoTracker }: { focus: { savedOnly: boolean; nonce: number } | null; onGoProfile: () => void; onGoDocuments: () => void; onGoTracker: () => void }) {
  const queryClient = useQueryClient();
  const [board, setBoard] = useState("All");
  const [search, setSearch] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [notice, setNotice] = useState("");
  const [boardNotes, setBoardNotes] = useState<string[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newGradRole, setNewGradRole] = useState(false);
  const [locationFilter, setLocationFilter] = useState<string>("All");
  const [vegOnly, setVegOnly] = useState(true);
  const [dutyFilter, setDutyFilter] = useState<"all" | "matched" | "strong">("all");
  const [includeAgencies, setIncludeAgencies] = useState(true);
  const [experienceFilter, setExperienceFilter] = useState<ExperienceFilter>("all");
  const [sort, setSort] = useState<SortOption>("newest");
  const [filtersOpen, setFiltersOpen] = useState(false);
  /* Live progress for the chunked full fetch: which part is running,
     what that part is doing, how long the run has been going, and the
     server's own per-part notes as each part lands. Rendered as a
     visible step panel under the Fetch button — previously the only
     feedback was the button's own label, which changed only AFTER a
     part finished, so a long first part (and the whole run, if you
     weren't watching the button) looked like nothing was happening. */
  const [fetchRun, setFetchRun] = useState<{
    part: number; total: number; added: number; startedAt: number; log: string[];
  } | null>(null);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const otherFetchStartRef = useRef(0);

  /* Filter persistence: the selection above is restored from the
     space's saved settings on mount (so it survives reloads and tab
     switches — JobsView unmounts when another tab opens) and every
     change is saved back, debounced. Search text is not a filter and
     is not persisted. */
  const savedFiltersQ = useQuery({ queryKey: ["job-filters"], queryFn: () => api.getJobFilters({}) });
  const [filtersHydrated, setFiltersHydrated] = useState(false);
  const lastSavedFiltersRef = useRef<string>("");
  useEffect(() => {
    if (!savedFiltersQ.data || filtersHydrated) return;
    const f = savedFiltersQ.data.filters;
    setLocationFilter(f.location);
    setBoard(f.board);
    setExperienceFilter(f.experienceLevel);
    setSort(f.sort);
    setVegOnly(f.vegOnly);
    setDutyFilter(((f as unknown as { dutyFilter?: string }).dutyFilter === "matched" || (f as unknown as { dutyFilter?: string }).dutyFilter === "strong") ? (f as unknown as { dutyFilter: "matched" | "strong" }).dutyFilter : "all");
    setIncludeAgencies(f.includeAgencies);
    setSavedOnly(f.savedOnly);
    lastSavedFiltersRef.current = JSON.stringify(f);
    setFiltersHydrated(true);
  }, [savedFiltersQ.data, filtersHydrated]);
  useEffect(() => {
    if (!filtersHydrated) return;
    const filters = {
      location: locationFilter, board, experienceLevel: experienceFilter, sort,
      vegOnly, includeAgencies, savedOnly, dutyFilter,
    };
    const key = JSON.stringify(filters);
    if (key === lastSavedFiltersRef.current) return;
    const t = window.setTimeout(() => {
      lastSavedFiltersRef.current = key;
      void api.saveJobFilters({ filters }).then((r) => {
        lastSavedFiltersRef.current = JSON.stringify(r.filters);
        queryClient.setQueryData(["job-filters"], { filters: r.filters });
      }).catch(() => { /* the in-memory selection still applies this session */ });
    }, 350);
    return () => window.clearTimeout(t);
  }, [filtersHydrated, locationFilter, board, experienceFilter, sort, vegOnly, dutyFilter, includeAgencies, savedOnly, queryClient]);

  /* Dashboard tile jump (Jobs found / Saved): applied once per tap,
     after the saved filters have hydrated so the jump wins over the
     restored selection. The change then persists like any other
     filter change, and the "Saved only" chip can clear it in place. */
  const appliedFocusNonceRef = useRef(0);
  useEffect(() => {
    if (!focus || !filtersHydrated) return;
    if (focus.nonce === appliedFocusNonceRef.current) return;
    appliedFocusNonceRef.current = focus.nonce;
    setSavedOnly(focus.savedOnly);
  }, [focus, filtersHydrated]);

  const jobsQ = useQuery({
    queryKey: ["jobs", board, savedOnly, search, locationFilter, vegOnly, includeAgencies, experienceFilter, sort, dutyFilter],
    queryFn: () => api.listJobs({ board, savedOnly, search, location: locationFilter, vegOnly, includeAgencies, dutyFilter, experienceLevel: experienceFilter, sort, limit: 200 }),
  });

  // Tracker state per job, so a card can show "Applied — in your
  // tracker" instead of offering to mark it applied twice.
  const appsQ = useQuery({ queryKey: ["applications"], queryFn: () => api.listApplications({ limit: 200 }) });
  const trackedByJobId = useMemo(() => {
    const m = new Map<number, Application>();
    for (const a of appsQ.data?.applications ?? []) {
      if (a.jobId != null && !m.has(a.jobId)) m.set(a.jobId, a);
    }
    return m;
  }, [appsQ.data]);

  const boardSettingsQ = useQuery({ queryKey: ["board-settings"], queryFn: () => api.getBoardSettings({}) });
  const phrasesQ = useQuery({ queryKey: ["search-phrases"], queryFn: () => api.getSearchPhrases({}) });
  /* The last fetch run's receipt (written server-side by every fetch
     run, scheduled or manual): when it ran, which parts ran, what each
     stored, any rate limit / timeout it met with retry counts, and
     which parts the schedule still owes. This is what makes the
     morning schedule visible instead of silent. */
  const receiptQ = useQuery({ queryKey: ["fetch-receipt"], queryFn: () => api.getFetchReceipt({}) });
  /* Apify daily fetch: actor runs are started in the background (by
     the morning schedule or the profile button) and their jobs are
     stored by a separate collect step. When the Jobs tab opens and a
     batch has had time to finish, collect it here so the new LinkedIn
     jobs land the same morning instead of waiting for the next start.
     Collecting is idempotent and polling a run is free. */
  const apifyStatusQ = useQuery({ queryKey: ["apify-fetch-status"], queryFn: () => api.getApifyFetchStatus({}) });
  const apifyCollectForRef = useRef("");
  useEffect(() => {
    const p = apifyStatusQ.data?.pending;
    if (!p || p.runsRunning === 0) return;
    if (apifyCollectForRef.current === p.startedAt) return;
    if (Date.now() - new Date(p.startedAt).getTime() < 90_000) return;
    apifyCollectForRef.current = p.startedAt;
    void (async () => {
      try {
        const r = await api.collectApifyFetch({});
        if (r.stored > 0 || r.batchDone) {
          void queryClient.invalidateQueries({ queryKey: ["jobs"] });
          void queryClient.invalidateQueries({ queryKey: ["fetch-receipt"] });
          void queryClient.invalidateQueries({ queryKey: ["apify-fetch-status"] });
        }
      } catch { /* best-effort — the next start collects the batch again */ }
    })();
  }, [apifyStatusQ.data, queryClient]);
  const blocklistQ = useQuery({ queryKey: ["veg-blocklist"], queryFn: () => api.getVegBlocklist({}) });
  const unhideEmployer = useMutation({
    mutationFn: async (company: string) => await api.unhideEmployer({ company }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["jobs"] }); void queryClient.invalidateQueries({ queryKey: ["veg-blocklist"] }); },
  });
  const customLocsQ = useQuery({ queryKey: ["custom-locations"], queryFn: () => api.getCustomLocations({}) });
  const customLocations = customLocsQ.data?.locations ?? [];
  // Location options: the built-in areas + the user's added towns +
  // every other real location actually present in the stored jobs
  // (Melbourne, Brisbane, Perth, Adelaide, … from the Australia-wide
  // fetch), so the filter can pinpoint any place in the list. A saved
  // filter location that is not currently offered (its town was
  // removed, or no jobs are based there right now) is kept in the list
  // so the restored selection stays visible and clearable.
  const discoveredLocations = jobsQ.data?.discoveredLocations ?? [];
  const locationOptions = useMemo(() => {
    const opts: string[] = [...STANDARD_LOCATIONS, ...customLocations];
    for (const d of discoveredLocations) {
      if (!opts.some((o) => o.toLowerCase() === d.location.toLowerCase())) opts.push(d.location);
    }
    if (locationFilter !== "All" && !opts.some((o) => o.toLowerCase() === locationFilter.toLowerCase())) {
      opts.push(locationFilter);
    }
    return opts;
  }, [customLocations, discoveredLocations, locationFilter]);

  // Escape closes the filter sheet, like any dialog.
  useEffect(() => {
    if (!filtersOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFiltersOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtersOpen]);

  const locationCountFor = (loc: string): number | null => {
    const counts = jobsQ.data?.locationCounts;
    if (!counts) return null;
    if (loc === "All") return counts.all;
    if (loc === "Sydney") return counts.sydney;
    if (loc === "Dubbo") return counts.dubbo;
    if (loc === "Orange") return counts.orange;
    if (loc === "Regional NSW") return counts.regionalNsw;
    if (loc === "Tasmania") return counts.tasmania;
    if (loc === "Regional VIC") return counts.regionalVic;
    if (loc === "Regional QLD") return counts.regionalQld;
    if (loc === "ACT") return counts.act;
    if (loc === "Regional SA") return counts.regionalSa;
    if (loc === "Regional WA") return counts.regionalWa;
    if (loc === "Regional NT") return counts.regionalNt;
    return jobsQ.data?.customCounts.find((c) => c.location === loc)?.count
      ?? jobsQ.data?.discoveredLocations.find((c) => c.location === loc)?.count
      ?? null;
  };

  // Active-filter chips shown under the toolbar — everything non-default,
  // each removable in place. The badge on the Filters button counts these.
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
    setLocationFilter("All");
    setBoard("All");
    setExperienceFilter("all");
    setSort("newest");
    setSavedOnly(false);
    setVegOnly(true);
    setDutyFilter("all");
    setIncludeAgencies(true);
    setSearch("");
  };

  /* Chunked full fetch (5 Dec 2026): the Australia-wide fetch outgrew
     the action time limit as one call, so the server splits it into
     chunks (five search phrases per chunk, then web/Jora, then company
     pages) and this loop drives them one at a time. Each chunk stores
     its rows before the next begins — if a chunk fails, the parts
     already done are safely in the list, the notice says exactly which
     part failed, and tapping Fetch again re-runs the sequence (stored
     jobs are recognised as duplicates, so nothing doubles up). */
  const refresh = useMutation({
    mutationFn: async () => {
      const notes: string[] = [];
      const chunkNotes: string[] = [];
      let added = 0;
      let parts = 0;
      let total = 0;
      let failedPart = 0;
      const startedAt = Date.now();
      setFetchRun({ part: 1, total: 0, added: 0, startedAt, log: [] });
      for (let chunk = 0; ; chunk++) {
        let r: Awaited<ReturnType<typeof api.refreshJobs>>;
        try {
          r = await api.refreshJobs({ chunk });
        } catch {
          failedPart = chunk + 1;
          break;
        }
        total = r.totalChunks;
        parts++;
        added += r.added;
        notes.push(...r.boardNotes);
        chunkNotes.push(...r.chunkNotes);
        setFetchRun({ part: chunk + 2, total, added, startedAt, log: [...chunkNotes] });
        void queryClient.invalidateQueries({ queryKey: ["jobs"] });
        if (r.done || chunk >= r.totalChunks - 1) break;
      }
      return { added, parts, total, failedPart, notes, chunkNotes };
    },
    onSuccess: (r) => {
      setFetchRun(null);
      void queryClient.invalidateQueries({ queryKey: ["fetch-receipt"] });
      setBoardNotes([...r.chunkNotes, ...r.notes]);
      if (r.failedPart > 0) {
        setNotice(r.parts > 0
          ? `Fetch stopped at part ${r.failedPart} of ${r.total} — the ${r.added} new job${r.added === 1 ? "" : "s"} from the ${r.parts} finished part${r.parts === 1 ? "" : "s"} are saved in the list below. Tap Fetch again to run the remaining parts; jobs already fetched are recognised as duplicates, so nothing doubles up.`
          : "The fetch could not start this time — no jobs were fetched. Try again in a moment.");
      } else {
        setNotice(`Fetch complete — all ${r.total} parts ran. ${r.added} new job${r.added === 1 ? "" : "s"} found across Australia. Locations are read from each listing itself, so a place's filter only holds jobs actually based there.`);
      }
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
    onError: (e) => {
      setFetchRun(null);
      void queryClient.invalidateQueries({ queryKey: ["fetch-receipt"] });
      setNotice(e instanceof Error ? e.message : "Fetch failed. Try again.");
    },
  });

  const companyPass = useMutation({
    mutationFn: async () => await api.refreshCompanyJobs({}),
    onMutate: () => { otherFetchStartRef.current = Date.now(); },
    onSuccess: (r) => {
      setNotice(r.message);
      setBoardNotes(r.notes);
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      void queryClient.invalidateQueries({ queryKey: ["fetch-receipt"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "The company-page pass failed. Try again."),
  });

  const easyCompanyPass = useMutation({
    mutationFn: async () => await api.refreshEasyCompanyJobs({}),
    onMutate: () => { otherFetchStartRef.current = Date.now(); },
    onSuccess: (r) => {
      setNotice(r.message);
      setBoardNotes(r.notes);
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      void queryClient.invalidateQueries({ queryKey: ["fetch-receipt"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "The daily company-page pass failed. Try again."),
  });

  /* Scrapling feed import: one tap reads the pipeline's published
     jobs file and stores whatever is new through the usual gate —
     the result message (and the Last fetch run card, via the receipt
     the server writes) says how many were stored, duplicated and
     filtered, or that the feed was already imported. */
  const scraplingImport = useMutation({
    mutationFn: async () => await api.importScraplingFeed({ via: "button" }),
    onMutate: () => { otherFetchStartRef.current = Date.now(); },
    onSuccess: (r) => {
      setNotice(r.message);
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      void queryClient.invalidateQueries({ queryKey: ["fetch-receipt"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "The Scrapling feed import failed. Try again."),
  });

  const refreshLoc = useMutation({
    mutationFn: async (loc: string) => await api.refreshJobs({ location: loc }),
    onMutate: () => { otherFetchStartRef.current = Date.now(); },
    onSuccess: (r) => {
      setNotice(r.message);
      setBoardNotes(r.boardNotes);
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      void queryClient.invalidateQueries({ queryKey: ["fetch-receipt"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "Fetch failed. Try again."),
  });

  /* One-second clock while any fetch-type action runs, so every
     pending indicator can show elapsed seconds — a fetch that is
     visibly counting is visibly alive even while a single part (one
     board scrape can take the better part of a minute) is running. */
  const anyFetchPending = refresh.isPending || refreshLoc.isPending || companyPass.isPending || easyCompanyPass.isPending || scraplingImport.isPending;
  useEffect(() => {
    if (!anyFetchPending) return;
    setClockNow(Date.now());
    const id = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [anyFetchPending]);
  const elapsedSecs = (startedAt: number) => Math.max(0, Math.floor((clockNow - startedAt) / 1000));

  /* The full fetch's step plan, mirroring the server's chunk layout
     (refreshJobs: five search phrases per part, then web search &
     Jora, then the direct company feeds, then the target-company
     career pages) over the same phrase list the Filters sheet shows —
     so the progress panel can name the part that is running BEFORE it
     finishes, not only afterwards. The server's reported total wins
     once the first part lands. */
  const fetchPhrases = phrasesQ.data?.phrases ?? [];
  const fetchPhraseParts = Math.ceil(fetchPhrases.length / 5);
  const fetchTotalParts = fetchRun && fetchRun.total > 0 ? fetchRun.total : fetchPhraseParts + 3;
  const fetchPartLabel = (part: number): string => {
    const idx = part - 1;
    if (idx < fetchPhraseParts) {
      const g = fetchPhrases.slice(idx * 5, idx * 5 + 5);
      return `Role searches ${idx * 5 + 1}–${idx * 5 + g.length} of ${fetchPhrases.length} on SEEK, Indeed, LinkedIn & Adzuna${g.length ? ` — ${g.join(", ")}` : ""}`;
    }
    if (idx === fetchPhraseParts) return "Web search & Jora listings";
    if (idx === fetchPhraseParts + 1) return "Direct company feeds — Workday, SmartRecruiters, PageUp, Noumi, PepsiCo, Fonterra";
    return "Target-company career pages";
  };

  return (
    <section className="pt-2">
      {/* Mobile-first toolbar: the search box and ONE Filters button.
          Every filter lives in the filter sheet (bottom sheet on a
          phone, side panel on desktop) so the job list stays clean. */}
      <div className="flex items-stretch gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="job-search" className="sr-only">Search jobs</label>
          <input id="job-search" className={inputCls} {...FIELDS.listJobs.search} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search jobs — brewery, QA, Dubbo…" />
        </div>
        <button type="button" className="btn-duo-blue shrink-0" aria-haspopup="dialog" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(true)}>
          <Icon name="sliders" size={17} /> Filters
          {activeFilters.length > 0 && (
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1.5 text-[13px] font-black text-[#1899d6]">
              {activeFilters.length}
            </span>
          )}
        </button>
      </div>
      {activeFilters.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2" aria-label="Active filters">
          {activeFilters.map((f) => (
            <span key={f.key} className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#aee3ff] bg-[#ddf4ff] py-1.5 pl-3.5 pr-1.5 text-[13px] font-extrabold text-[#0b5a82] dark:text-[var(--text)]">
              {f.key === "loc" && <Icon name="mapPin" size={14} />}{f.label}
              <button type="button" aria-label={`Clear filter: ${f.label}`} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/70 text-sm font-black" onClick={f.clear}>
                ×
              </button>
            </span>
          ))}
          <button type="button" className="px-1 py-2 text-[13px] font-black text-[#1899d6] underline underline-offset-2" onClick={clearAllFilters}>
            Clear all
          </button>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={btnPrimary} disabled={refresh.isPending} onClick={() => refresh.mutate()}>
          {refresh.isPending ? (<><Icon name="refresh" size={16} className="fetch-spin" /> Fetching — part {Math.min(fetchRun?.part ?? 1, fetchTotalParts)} of {fetchTotalParts}</>) : "Fetch new jobs — all of Australia"}
        </button>
        <button type="button" className={btnGhost} onClick={() => setShowAdd((v) => !v)}>
          {showAdd ? "Close" : "Add a job manually"}
        </button>
        <button type="button" className={btnGhost} disabled={easyCompanyPass.isPending} onClick={() => easyCompanyPass.mutate()}>
          <Icon name="building" size={16} /> {easyCompanyPass.isPending ? `Reading career pages… ${elapsedSecs(otherFetchStartRef.current)}s` : "Company pages (daily pass)"}
        </button>
        <button type="button" className={btnGhost} disabled={companyPass.isPending} onClick={() => companyPass.mutate()}>
          <Icon name="building" size={16} /> {companyPass.isPending ? `Reading company pages… ${elapsedSecs(otherFetchStartRef.current)}s` : "Company pages (weekly pass)"}
        </button>
        <button type="button" className={btnGhost} disabled={scraplingImport.isPending} onClick={() => scraplingImport.mutate()}>
          <Icon name="download" size={16} /> {scraplingImport.isPending ? `Importing Scrapling feed… ${elapsedSecs(otherFetchStartRef.current)}s` : "Import Scrapling feed"}
        </button>
      </div>
      {fetchRun && (
        <div className="mt-3 rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 dark:border-[var(--border)] dark:bg-[var(--surface-alt)]" role="status" aria-live="polite" aria-label="Fetch progress">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-black text-[#0b5a82] dark:text-[var(--text)]">
            <Icon name="refresh" size={16} className="fetch-spin shrink-0" />
            Fetching jobs — part {Math.min(fetchRun.part, fetchTotalParts)} of {fetchTotalParts}
            <span className="font-bold text-[var(--dim)]">· {elapsedSecs(fetchRun.startedAt)}s elapsed · {fetchRun.added} new job{fetchRun.added === 1 ? "" : "s"} stored so far</span>
          </p>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/70 dark:bg-[var(--surface)]" aria-hidden="true">
            <div className="h-full rounded-full bg-[#1cb0f6] transition-all duration-500" style={{ width: `${Math.min(100, ((Math.min(fetchRun.part, fetchTotalParts) - 1) / fetchTotalParts) * 100)}%` }} />
          </div>
          <p className="mt-2 text-sm font-bold">Now: {fetchPartLabel(Math.min(fetchRun.part, fetchTotalParts))}</p>
          <p className="mt-0.5 text-[13px] font-bold text-[var(--dim)]">Each part takes a while — the boards are read live. New jobs appear in the list below as soon as their part lands, and you can keep scrolling while it runs.</p>
          {fetchRun.log.length > 0 && (
            <ul className="mt-2 space-y-1">
              {fetchRun.log.map((n, i) => (
                <li key={i} className="flex items-start gap-1.5 text-[13px] font-bold"><span className="mt-0.5 shrink-0 text-[#46a302]"><Icon name="check" size={14} /></span>{n}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <label className="mt-1 flex items-start gap-2 px-1 py-2 text-sm">
        <input type="checkbox" checked={newGradRole} onChange={(e) => setNewGradRole(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
        <span>New-graduate / student role</span>
      </label>

      {filtersOpen && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Job filters">
          <button type="button" aria-label="Close filters" className="absolute inset-0 h-full w-full cursor-default bg-black/45" onClick={() => setFiltersOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-[26px] border-2 border-[var(--border)] bg-[var(--surface)] p-5 pb-8 shadow-[0_-6px_0_rgba(0,0,0,0.10)] sm:inset-x-auto sm:bottom-4 sm:right-4 sm:top-4 sm:max-h-none sm:w-[430px] sm:rounded-[26px]">
            <div className="flex items-center justify-between gap-3">
              <p className="font-display text-[22px]"><span className="mr-2 inline-flex align-[-3px] text-[#1899d6]" aria-hidden="true"><Icon name="sliders" size={22} /></span>Filters{activeFilters.length > 0 ? ` · ${activeFilters.length} active` : ""}</p>
              <button type="button" className={btnGhost} onClick={() => setFiltersOpen(false)}>Done</button>
            </div>

            <p className="mt-4 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Location</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Location filter">
              {locationOptions.map((loc) => {
                const count = locationCountFor(loc);
                return (
                  <button
                    key={loc}
                    type="button"
                    aria-pressed={locationFilter === loc}
                    onClick={() => setLocationFilter(loc)}
                    className={locationFilter === loc ? "pill-selected" : "pill-unselected"}
                  >
                    {loc === "All" ? "All locations" : loc}{count !== null ? ` · ${count}` : ""}
                  </button>
                );
              })}
            </div>
            {locationFilter !== "All" && (
              <div className="mt-3">
                <button type="button" className={btnGhost} disabled={refreshLoc.isPending}
                  onClick={() => refreshLoc.mutate(locationFilter)}>
                  {refreshLoc.isPending ? `Searching ${locationFilter}… ${elapsedSecs(otherFetchStartRef.current)}s` : `Fetch ${locationFilter} only — boards only`}
                </button>
              </div>
            )}

            <div className="mt-5 border-t-2 border-dashed border-[var(--border)] pt-4">
              <p className="text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Your locations — search &amp; add</p>
              <div className="mt-2">
                <CustomLocationsManager />
              </div>
            </div>

            <p className="mt-5 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Board</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Board filter">
              {BOARDS.map((b) => (
                <button
                  key={b}
                  type="button"
                  aria-pressed={board === b}
                  onClick={() => setBoard(b)}
                  className={board === b ? "pill-selected" : "pill-unselected"}
                >
                  {b === "All" ? "All boards" : b}
                </button>
              ))}
            </div>

            <p className="mt-5 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Experience level</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Experience level filter">
              {EXPERIENCE_FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={experienceFilter === f.value}
                  onClick={() => setExperienceFilter(f.value)}
                  className={experienceFilter === f.value ? "pill-selected" : "pill-unselected"}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <p className="mt-5 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Sort order</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Sort order">
              {SORT_OPTIONS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  aria-pressed={sort === s.value}
                  onClick={() => setSort(s.value)}
                  className={sort === s.value ? "pill-selected" : "pill-unselected"}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <p className="mt-5 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Duty match</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Duty match filter">
              {([["all", "All duty levels"], ["matched", "Any duty match (1+)"], ["strong", "Strong match (3+)"]] as const).map(([v, label]) => (
                <button key={v} type="button" aria-pressed={dutyFilter === v} onClick={() => setDutyFilter(v)} className={dutyFilter === v ? "pill-selected" : "pill-unselected"}>{label}</button>
              ))}
            </div>
            <details className="mt-4 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3">
              <summary className="cursor-pointer text-sm font-extrabold">Search phrases ({phrasesQ.data?.phrases.length ?? "…"})</summary>
              <div className="mt-2 flex flex-wrap gap-1.5">{(phrasesQ.data?.phrases ?? []).map((ph) => <span key={ph} className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-bold">{ph}</span>)}</div>
            </details>
            <p className="mt-5 text-[12px] font-black uppercase tracking-[0.08em] text-[#1cb0f6]">Preferences</p>
            <label className="mt-2 flex items-start gap-2 py-1 text-sm">
              <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
              <span><strong>Vegetarian-friendly only</strong></span>
            </label>
            <label className="mt-1 flex items-start gap-2 py-1 text-sm">
              <input type="checkbox" checked={includeAgencies} onChange={(e) => setIncludeAgencies(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
              <span><strong>Include agency posts</strong></span>
            </label>
            <label className="mt-1 flex items-start gap-2 py-1 text-sm">
              <input type="checkbox" checked={savedOnly} onChange={(e) => setSavedOnly(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
              <span><strong>Saved only</strong></span>
            </label>

            {(blocklistQ.data?.blocklist.length ?? 0) > 0 && (
              <div className="mt-3">
                <p className="text-[12px] font-black uppercase tracking-[0.08em] text-[#46a302]">Employers you hid as not vegetarian</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {(blocklistQ.data?.blocklist ?? []).map((c) => (
                    <span key={c} className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--border)] bg-[var(--surface-alt)] py-1.5 pl-3.5 pr-1.5 text-[13px] font-extrabold">{c}
                      <button type="button" aria-label={`Unhide ${c}`} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/70 text-sm font-black" onClick={() => unhideEmployer.mutate(c)}>×</button>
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
      {jobsQ.data?.lastFetchedAt && (
        <p className="mt-2 text-sm text-[var(--dim)]">Last fetched {fmtDate(jobsQ.data.lastFetchedAt)}</p>
      )}
      {receiptQ.data?.receipt && (() => {
        const receipt = receiptQ.data.receipt;
        const sched = receiptQ.data.schedule;
        const at = new Date(receipt.at);
        const atText = Number.isNaN(at.getTime()) ? "" : at.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
        return (
          <div className="mt-3 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3" role="status" aria-label="Last fetch run">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-black">
              <span className="inline-flex items-center gap-1.5"><Icon name="refresh" size={15} /> Last fetch run</span>
              <span className="font-bold text-[var(--dim)]">{receipt.kind} · {receipt.origin === "scheduled" ? "on the morning schedule" : "started by hand"}{atText ? ` · ${atText}` : ""}</span>
            </p>
            <p className="mt-1 text-sm font-bold">{receipt.summary}</p>
            {receipt.parts.length > 0 && (
              <ul className="mt-1.5 space-y-1">
                {receipt.parts.map((p, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[13px] font-bold">
                    <span className={`mt-0.5 shrink-0 ${p.failed ? "text-[#e0a800]" : "text-[#46a302]"}`}><Icon name={p.failed ? "alert" : "check"} size={14} /></span>
                    <span>{p.label} — {p.failed ? "failed, held for retry" : `${p.added} new job${p.added === 1 ? "" : "s"}`}</span>
                  </li>
                ))}
              </ul>
            )}
            {receipt.internshipCounts && (
              <div className="mt-2">
                <p className="text-[12px] font-black uppercase tracking-[0.08em] text-[var(--dim)]">Internship sources</p>
                <ul className="mt-1 space-y-1">
                  {([
                    ["Board searches (SEEK & Indeed)", receipt.internshipCounts.searches],
                    ["Prosple", receipt.internshipCounts.prosple],
                  ] as const).map(([name, c]) => (
                    <li key={name} className="flex items-start gap-1.5 text-[13px] font-bold">
                      <span className="mt-0.5 shrink-0 text-[#46a302]"><Icon name="check" size={14} /></span>
                      <span>{name} — {c.returned} returned · {c.stored} stored{c.duplicates > 0 ? ` · ${c.duplicates} already listed` : ""}{c.filtered > 0 ? ` · ${c.filtered} filtered out` : ""}{c.prFiltered > 0 ? ` · ${c.prFiltered} dropped for requiring PR/citizenship` : ""}{c.expired > 0 ? ` · ${c.expired} expired` : ""}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {receipt.feeds && receipt.feeds.length > 0 && (
              <div className="mt-2">
                <p className="text-[12px] font-black uppercase tracking-[0.08em] text-[var(--dim)]">Direct company feeds</p>
                <ul className="mt-1 space-y-1">
                  {receipt.feeds.map((f, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[13px] font-bold">
                      <span className={`mt-0.5 shrink-0 ${f.error ? "text-[#e0a800]" : "text-[#46a302]"}`}><Icon name={f.error ? "alert" : "check"} size={14} /></span>
                      <span>{f.name} — {f.error ? `feed failed: ${f.error}` : `${f.returned} returned · ${f.added} new job${f.added === 1 ? "" : "s"} stored${f.duplicates > 0 ? ` · ${f.duplicates} already listed` : ""}`}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {receipt.issues.length > 0 && (
              <ul className="mt-1.5 space-y-1">
                {receipt.issues.map((iss, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[13px] font-bold text-[#8a6100] dark:text-[var(--text)]">
                    <span className="mt-0.5 shrink-0"><Icon name="alert" size={14} /></span>
                    <span><strong>{iss.board}</strong> — {iss.kind === "rate_limit" ? "rate-limited" : iss.kind === "timeout" ? "timed out" : "hit a problem"}: {iss.detail}{iss.retries > 0 ? ` (retried ${iss.retries} time${iss.retries === 1 ? "" : "s"} with backoff)` : ""}</span>
                  </li>
                ))}
              </ul>
            )}
            {receipt.retryNotes.length > 0 && (
              <ul className="mt-1.5 space-y-1">
                {receipt.retryNotes.map((n, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[13px] font-bold text-[var(--dim)]">
                    <span className="mt-0.5 shrink-0"><Icon name="refresh" size={13} /></span><span>{n}</span>
                  </li>
                ))}
              </ul>
            )}
            {sched.pendingLabels.length > 0 && (
              <p className="mt-1.5 text-[13px] font-bold text-[var(--dim)]">
                Still to run on the schedule: {sched.pendingLabels.join("; ")}{sched.failedParts.length > 0 ? ` — part${sched.failedParts.length === 1 ? "" : "s"} ${sched.failedParts.join(", ")} failed last time and will be retried, not skipped` : ""}. The morning runs are staggered, one part per run.
              </p>
            )}
            {sched.pendingLabels.length === 0 && (
              <p className="mt-1.5 text-[13px] font-bold text-[var(--dim)]">The full fetch cycle is complete — the schedule starts it again tomorrow morning.</p>
            )}
          </div>
        );
      })()}
      {notice && <p role="status" className="mt-3 rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold text-[#0b5a82] dark:text-[var(--text)]">{notice}</p>}
      {boardNotes.length > 0 && (
        <div className="mt-3 rounded-2xl border-2 border-[#ffc800] bg-[#fff9db] dark:bg-[var(--surface-alt)] px-4 py-3" role="status" aria-label="Board status from the last fetch">
          <p className="flex items-center gap-1.5 text-[12px] font-black uppercase tracking-[0.08em] text-[#b38600] dark:text-[var(--text)]"><Icon name="alert" size={15} /> Board status</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm font-bold text-[var(--text)]">
            {boardNotes.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </div>
      )}
      {boardSettingsQ.data && !boardSettingsQ.data.adzunaConfigured && (
        <p className="mt-3 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3 text-sm font-bold">
          <span className="mr-1.5 inline-flex align-[-3px]" aria-hidden="true"><Icon name="key" size={16} /></span><strong>Adzuna: needs free key.</strong>{" "}
          <a href="https://developer.adzuna.com/signup" target="_blank" rel="noreferrer" className="underline font-black">Get a free key</a>{" "}
          — add it in <button type="button" className="underline font-black" onClick={onGoProfile}>My profile → Adzuna settings</button>.
        </p>
      )}

      {showAdd && <AddJobForm onDone={() => setShowAdd(false)} />}

      <div className="mt-5 space-y-4">
        {jobsQ.isPending && <p className="text-[var(--dim)]">Loading jobs…</p>}
        {jobsQ.error && <p className="text-sm">Could not load jobs. Pull to retry by tapping Fetch new jobs — all of Australia.</p>}
        {jobsQ.data && jobsQ.data.jobs.length === 0 && locationFilter !== "All" && experienceFilter === "all" && board === "All" && !search && !savedOnly && (
          <div className="card-duo p-6 text-center sm:text-left">
            <p className="font-display text-2xl"><span className="mr-2 inline-flex align-[-3px] text-[#1899d6]" aria-hidden="true"><Icon name="search" size={24} /></span>No jobs in {locationFilter} right now</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={btnPrimary} disabled={refreshLoc.isPending} onClick={() => refreshLoc.mutate(locationFilter)}>
                {refreshLoc.isPending ? `Searching ${locationFilter}… ${elapsedSecs(otherFetchStartRef.current)}s` : `Fetch ${locationFilter} only — boards only`}
              </button>
              <button type="button" className={btnGhost} onClick={() => setLocationFilter("Regional NSW")}>
                Widen to Regional NSW
              </button>
              <button type="button" className={btnGhost} onClick={() => setLocationFilter("All")}>
                Show all locations
              </button>
            </div>
          </div>
        )}
        {jobsQ.data && jobsQ.data.jobs.length === 0 && !(locationFilter !== "All" && experienceFilter === "all" && board === "All" && !search && !savedOnly) && (
          <div className="card-duo p-6 text-center sm:text-left">
            <p className="font-display text-xl">{vegOnly || locationFilter !== "All" || experienceFilter !== "all" ? "No jobs match these filters" : "No jobs here yet"}</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              {vegOnly || locationFilter !== "All" || experienceFilter !== "all" ? (
                <>Try clearing filters or fetch new jobs.</>
              ) : (
                <>Tap <strong>Fetch new jobs — all of Australia</strong> to get started.</>
              )}
            </p>
          </div>
        )}
{jobsQ.data?.jobs.map((j) => (
          <JobCard key={j.id} job={j} tracked={trackedByJobId.get(j.id)} newGradRole={newGradRole} onNotice={setNotice} onGoTracker={onGoTracker} onGoProfile={onGoProfile} onGoDocuments={onGoDocuments} />
        ))}
      </div>
    </section>
  );
}

/* ---------------- Internships ----------------
   The sixth tab: stored jobs that genuinely classify as internships
   (the server's word-boundary classifier — "internal" never counts,
   graduate roles never classify), listed in the user's priority
   order: Sydney first, then regional NSW, then Tasmania, then other
   regional Australia; vegetarian-friendly first inside each region,
   then newest posted first. Cards are the same JobCard the Jobs tab
   uses. The vegetarian toggle defaults on, matching the Jobs tab,
   and the internship phrases are part of the daily fetch — the
   button here runs them once on demand. */
function InternshipsView({ onGoProfile, onGoDocuments, onGoTracker }: { onGoProfile: () => void; onGoDocuments: () => void; onGoTracker: () => void }) {
  const queryClient = useQueryClient();
  const [vegOnly, setVegOnly] = useState(true);
  const [notice, setNotice] = useState("");
  const fetchStartRef = useRef(0);
  const [clockNow, setClockNow] = useState(() => Date.now());

  const jobsQ = useQuery({
    queryKey: ["jobs-internships", vegOnly],
    queryFn: () => api.listJobs({ board: "All", savedOnly: false, search: "", location: "All", vegOnly, includeAgencies: true, dutyFilter: "all", experienceLevel: "all", internshipsOnly: true, sort: "priority", limit: 200 }),
  });
  const appsQ = useQuery({ queryKey: ["applications"], queryFn: () => api.listApplications({ limit: 200 }) });
  const trackedByJobId = useMemo(() => {
    const m = new Map<number, Application>();
    for (const a of appsQ.data?.applications ?? []) {
      if (a.jobId != null && !m.has(a.jobId)) m.set(a.jobId, a);
    }
    return m;
  }, [appsQ.data]);

  const fetchNow = useMutation({
    mutationFn: async () => await api.fetchInternships({}),
    onMutate: () => { fetchStartRef.current = Date.now(); },
    onSuccess: (r) => {
      setNotice(r.message);
      void queryClient.invalidateQueries({ queryKey: ["jobs-internships"] });
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      void queryClient.invalidateQueries({ queryKey: ["fetch-receipt"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "The internship fetch could not run this time. Try again in a moment."),
  });

  useEffect(() => {
    if (!fetchNow.isPending) return;
    setClockNow(Date.now());
    const id = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [fetchNow.isPending]);
  const elapsedSecs = Math.max(0, Math.floor((clockNow - fetchStartRef.current) / 1000));

  const jobs = jobsQ.data?.jobs ?? [];
  return (
    <section className="pt-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btnPrimary} disabled={fetchNow.isPending} onClick={() => fetchNow.mutate()}>
          {fetchNow.isPending ? (<><Icon name="refresh" size={16} className="fetch-spin" /> Searching for internships… {elapsedSecs}s</>) : "Fetch internships now"}
        </button>
        <label className="flex items-center gap-2 px-1 py-2 text-sm">
          <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="h-5 w-5 shrink-0" />
          <span><strong>Vegetarian-friendly only</strong></span>
        </label>
      </div>
      <p className="mt-1 px-1 text-sm font-bold text-[var(--dim)]">
        In your priority order — Sydney first, then regional NSW, Tasmania, then other regional Australia. Vegetarian-friendly first in each place, newest first. The daily fetch searches the internship phrases every morning too, and the button also reads Prosple, the main Australian internships site. Internships that require Australian PR or citizenship are filtered out — ones asking only for full working rights are kept.
      </p>
      {notice && <p role="status" className="mt-3 rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold text-[#0b5a82] dark:text-[var(--text)]">{notice}</p>}
      <div className="mt-5 space-y-4">
        {jobsQ.isPending && <p className="text-[var(--dim)]">Loading internships…</p>}
        {jobsQ.error && <p className="text-sm">Could not load internships. Try again in a moment.</p>}
        {jobsQ.data && jobs.length === 0 && (
          <div className="card-duo p-6 text-center sm:text-left">
            <p className="font-display text-2xl"><span className="mr-2 inline-flex align-[-3px] text-[#7c3aed]" aria-hidden="true"><Icon name="gradCap" size={24} /></span>No internships yet</p>
            <p className="mt-2 text-sm font-bold text-[var(--dim)]">No internships found yet — food-science internships are rare, and many are only open to PR holders or citizens, which are filtered out here. The next fetch runs tomorrow morning, and the button above also checks Prosple.</p>
            {vegOnly && (
              <p className="mt-2 text-sm font-bold text-[var(--dim)]">The vegetarian filter is on — turn it off above to also see internships at meat-sector employers.</p>
            )}
          </div>
        )}
        {jobs.map((j) => (
          <JobCard key={j.id} job={j} tracked={trackedByJobId.get(j.id)} newGradRole onNotice={setNotice} onGoTracker={onGoTracker} onGoProfile={onGoProfile} onGoDocuments={onGoDocuments} />
        ))}
      </div>
    </section>
  );
}

/* ---------------- Find people to email (Apollo) ----------------
   The panel behind each job card's "Find people to email" button and
   the Companies tab's "Find people" rows. Saved-first by design: the
   server returns the contacts already saved for the company (emails
   included) without touching Apollo, and only searches Apollo when
   the company has none — or when "Search Apollo for more people" is
   tapped. Email reveals are per person: one tap, one person, 1
   credit, and the server checks the saved list before spending. */

type PanelPerson = {
  key: string;
  contactId: number;
  name: string;
  title: string;
  location: string;
  linkedinUrl: string;
  email: string;
  alreadySaved: boolean;
};

function JobPeoplePanel({ job, onGoProfile }: { job: Job; onGoProfile: () => void }) {
  const queryClient = useQueryClient();
  const [result, setResult] = useState<FindPeopleResult | null>(null);
  const [notice, setNotice] = useState("");
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [noEmailFor, setNoEmailFor] = useState<Record<string, boolean>>({});
  const startedRef = useRef(false);

  const find = useMutation({
    mutationFn: async (forceSearch: boolean) => await api.findCompanyContacts({ jobId: job.id, company: job.company, forceSearch }),
    onSuccess: (r) => {
      setResult(r);
      setNotice(r.error || "");
      void queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "The people search could not run just now."),
  });

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    find.mutate(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reveal = useMutation({
    mutationFn: async (p: PanelPerson) => await api.revealContactEmail({ contactId: p.contactId, name: p.name, company: result?.targetCompany ?? job.company }),
    onSuccess: (r, p) => {
      if (r.status === "revealed" || r.status === "already-saved") {
        setRevealed((prev) => ({ ...prev, [p.key]: r.email }));
        setResult((prev) => (prev ? { ...prev, revealsThisMonth: r.revealsThisMonth } : prev));
      } else if (r.status === "no-email") {
        setNoEmailFor((prev) => ({ ...prev, [p.key]: true }));
      } else if (!r.configured) {
        setNotice("Apollo isn't set up yet — paste your Apollo API key in the Profile tab, then try again.");
      } else if (r.error) {
        setNotice(r.error);
      }
      void queryClient.invalidateQueries({ queryKey: ["contacts"] });
      void queryClient.invalidateQueries({ queryKey: ["board-settings"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "The email reveal could not run just now."),
  });

  const people: PanelPerson[] = useMemo(() => {
    if (!result) return [];
    if (result.searched) {
      return result.people.map((p) => {
        const key = `apollo-${p.contactId || p.apolloId || personKey(p.name)}`;
        return {
          key, contactId: p.contactId, name: p.name, title: p.title,
          location: p.location, linkedinUrl: p.linkedinUrl,
          email: revealed[key] ?? p.savedEmail, alreadySaved: p.alreadySaved,
        };
      });
    }
    return result.saved.map((c) => {
      const key = `saved-${c.id}`;
      return {
        key, contactId: c.id, name: c.name, title: c.title,
        location: c.location, linkedinUrl: c.linkedinUrl,
        email: revealed[key] ?? c.email, alreadySaved: true,
      };
    });
  }, [result, revealed]);

  const target = result?.targetCompany ?? job.company;

  return (
    <div className="mt-4 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] p-4">
      <h3 className="font-display flex items-center gap-2 text-base">
        <span className="text-[#0f766e]" aria-hidden="true"><Icon name="users" size={18} /></span>
        People to email at {target}
      </h3>

      {find.isPending && !result && (
        <p className="mt-2 text-sm text-[var(--dim)]">Checking your saved contacts first…</p>
      )}

      {result && (
        <>
          {result.isAgencyTarget && (
            <p className="mt-2 text-sm font-bold">
              This job was posted by an agency, so people are searched at <strong>{target}</strong> — the agency named on the card.
            </p>
          )}
          {result.adContact && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-3 py-2.5 dark:bg-[var(--surface)]">
              <span className="rounded-full bg-[#1cb0f6] px-2 py-0.5 text-[11px] font-black uppercase tracking-wide text-white">From the job ad</span>
              <p className="text-sm font-bold">
                {result.adContact.name}
                {result.adContact.title && <span className="font-semibold text-[var(--dim)]"> · {result.adContact.title}</span>}
              </p>
            </div>
          )}

          {!result.configured && (
            <div className="mt-3 rounded-xl border-2 border-[#ffe066] bg-[#fff9db] px-3 py-2.5 dark:bg-[var(--surface)]">
              <p className="text-sm font-bold">
                Apollo isn&apos;t set up yet — paste your Apollo API key in the Profile tab to search for more people and reveal emails.
                {people.length > 0 && " Your saved contacts for this company are shown below at no cost."}
              </p>
              <button type="button" className={`${btnGhost} mt-2`} onClick={onGoProfile}>
                <Icon name="key" size={15} /> Add Apollo key in Profile
              </button>
            </div>
          )}

          {people.length > 0 && (
            <ul className="mt-3 space-y-2">
              {people.map((p) => (
                <li key={p.key} className="rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-[15px] font-black">{p.name}</p>
                    {p.alreadySaved && (
                      <span className="rounded-full bg-[#d7ffb8] px-2 py-0.5 text-[11px] font-black uppercase tracking-wide text-[#2f6b00] border border-[#a6e07a]">Already saved</span>
                    )}
                    {p.linkedinUrl && (
                      <a href={p.linkedinUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] font-black text-[#1cb0f6] underline" aria-label={`${p.name} on LinkedIn`}>
                        <Icon name="linkedin" size={14} /> LinkedIn
                      </a>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[var(--dim)]">
                    {p.title || "Title not listed"}{p.location ? ` · ${p.location}` : ""}
                  </p>
                  {p.email ? (
                    <p className="mt-1 flex items-start gap-1.5 text-sm font-bold">
                      <span className="mt-0.5 shrink-0 text-[#46a302]" aria-hidden="true"><Icon name="mail" size={15} /></span><span className="min-w-0 break-all">{p.email}</span>
                    </p>
                  ) : noEmailFor[p.key] ? (
                    <p className="mt-1 text-sm font-semibold text-[var(--dim)]">Apollo has no email on file for this person — no credit was charged.</p>
                  ) : result.configured ? (
                    <button
                      type="button"
                      className={`${btnGhost} mt-1.5`}
                      disabled={reveal.isPending && reveal.variables?.key === p.key}
                      onClick={() => reveal.mutate(p)}
                    >
                      <Icon name="mail" size={15} /> {reveal.isPending && reveal.variables?.key === p.key ? "Revealing…" : "Reveal email (1 credit)"}
                    </button>
                  ) : (
                    <p className="mt-1 text-sm font-semibold text-[var(--dim)]">Email not revealed yet.</p>
                  )}
                </li>
              ))}
            </ul>
          )}

          {result.searched && people.length === 0 && !result.error && (
            <p className="mt-3 text-sm font-semibold text-[var(--dim)]">
              Apollo found no one at {target} in Australia matching the target titles right now.
            </p>
          )}
          {result.searched && result.usedFallbackTitles && people.length > 0 && (
            <p className="mt-2 text-sm font-semibold text-[var(--dim)]">
              No quality, food-safety or R&amp;D decision-makers came up, so these are HR and talent contacts instead.
            </p>
          )}

          <p className="mt-3 text-xs font-semibold text-[var(--dim)]">
            Names, titles and LinkedIn links are free. Revealing an email costs 1 Apollo credit — one person at a time, only when you tap.
            {" "}{result.revealsThisMonth} email{result.revealsThisMonth === 1 ? "" : "s"} revealed this month.
          </p>

          {result.configured && !result.searched && result.saved.length > 0 && (
            <button type="button" className={`${btnGhost} mt-2`} disabled={find.isPending}
              onClick={() => find.mutate(true)}>
              <Icon name="search" size={15} /> {find.isPending ? "Searching Apollo…" : "Search Apollo for more people"}
            </button>
          )}
          {result.configured && result.searched && (
            <button type="button" className={`${btnGhost} mt-2`} disabled={find.isPending}
              onClick={() => find.mutate(true)}>
              <Icon name="refresh" size={15} /> {find.isPending ? "Searching Apollo…" : "Search Apollo again"}
            </button>
          )}
        </>
      )}

      {notice && (
        <p role="status" className="mt-3 rounded-xl border-2 border-[#ffb3b3] bg-[#ffe0e0] px-3 py-2.5 text-sm font-bold dark:bg-[var(--surface)]">{notice}</p>
      )}
    </div>
  );
}

function AddJobForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [url, setUrl] = useState("");
  const [desc, setDesc] = useState("");
  const [error, setError] = useState("");

  const add = useMutation({
    mutationFn: async () => await api.addJob({
      title: title.trim(), company, location, sourceUrl: url, sourceBoard: "Manual", snippet: desc,
    }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Could not add the job."),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) { setError("Give the job a title."); return; }
    setError("");
    add.mutate();
  }

  return (
    <form onSubmit={submit} className="mt-4 card-duo p-5 space-y-4">
      <p className="font-display text-xl"><span className="mr-1.5 inline-flex align-[-3px] text-[#46a302]" aria-hidden="true"><Icon name="plus" size={20} /></span>Add a job by hand</p>
      <div>
        <label htmlFor="aj-title" className={labelCls}>Job title *</label>
        <input id="aj-title" className={inputCls} {...FIELDS.addJob.title} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="aj-company" className={labelCls}>Company</label>
          <input id="aj-company" className={inputCls} {...FIELDS.addJob.company} value={company} onChange={(e) => setCompany(e.target.value)} />
        </div>
        <div>
          <label htmlFor="aj-location" className={labelCls}>Location</label>
          <input id="aj-location" className={inputCls} {...FIELDS.addJob.location} value={location} onChange={(e) => setLocation(e.target.value)} />
        </div>
      </div>
      <div>
        <label htmlFor="aj-url" className={labelCls}>Listing link</label>
        <input id="aj-url" className={inputCls} {...FIELDS.addJob.sourceUrl} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
      </div>
      <div>
        <label htmlFor="aj-desc" className={labelCls}>Full job description (paste the whole ad — the generator tailors to this)</label>
        <textarea id="aj-desc" className={inputCls} rows={8} {...FIELDS.addJob.snippet} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Paste the complete advertisement: about the role, responsibilities, requirements…" />
      </div>
      {error && <p className="text-sm font-medium">{error}</p>}
      <button type="submit" className={btnPrimary} disabled={add.isPending}>{add.isPending ? "Adding…" : "Add job"}</button>
    </form>
  );
}

/* ---------------- Profile ---------------- */

const PROFILE_FIELDS: {
  key: keyof Profile; label: string; hint?: string; rows?: number;
  field: Record<string, unknown>;
}[] = [
  { key: "fullName", label: "Full name", field: FIELDS.saveProfile.profile.fullName as Record<string, unknown> },
  { key: "email", label: "Email", field: FIELDS.saveProfile.profile.email as Record<string, unknown> },
  { key: "phone", label: "Phone", field: FIELDS.saveProfile.profile.phone as Record<string, unknown> },
  { key: "location", label: "Location", hint: "e.g. Sydney NSW", field: FIELDS.saveProfile.profile.location as Record<string, unknown> },
  { key: "headline", label: "Headline", hint: "e.g. Food Science graduate — product development & laboratory research", field: FIELDS.saveProfile.profile.headline as Record<string, unknown> },
  { key: "targetRoles", label: "Target roles (comma-separated — drives the job fetch)", hint: "e.g. Product Development Technologist, Food Technologist, QA Officer", field: FIELDS.saveProfile.profile.targetRoles as Record<string, unknown> },
  { key: "targetLocations", label: "Target locations (comma-separated — includes regional & Tasmania)", hint: "e.g. Sydney NSW, Dubbo NSW, Orange NSW, Tasmania — the fetch searches each one, plus every town you add in “Your locations” below", field: FIELDS.saveProfile.profile.targetLocations as Record<string, unknown> },
  { key: "industryFocus", label: "Industry focus — vegetarian-friendly sectors you want", rows: 3, hint: "You are vegetarian: brewery, bakery & biscuits/cookies, juice & beverages, plant-based, snacks, confectionery etc. The fetch prioritises these.", field: FIELDS.saveProfile.profile.industryFocus as Record<string, unknown> },
  { key: "excludedIndustries", label: "Excluded industries — you do not want to work in these", rows: 3, hint: "Meat, beef, chicken, pork, lamb, fish, seafood, poultry, abattoir & meat processing are hidden when Vegetarian-friendly only is on, and skipped on fetch.", field: FIELDS.saveProfile.profile.excludedIndustries as Record<string, unknown> },
  { key: "summary", label: "Professional summary", rows: 4, hint: "3–4 lines: who you are, your strongest evidence, what you want next.", field: FIELDS.saveProfile.profile.summary as Record<string, unknown> },
  { key: "experience", label: "Experience", rows: 8, hint: "One role per block: title, organisation, dates, and bullet achievements with numbers where you have them (results, %, p-values, instruments).", field: FIELDS.saveProfile.profile.experience as Record<string, unknown> },
  { key: "education", label: "Education", rows: 5, hint: "Degree, university, years, GPA and standout results — e.g. MSc Food Science, Your University, GPA X.X/7.0.", field: FIELDS.saveProfile.profile.education as Record<string, unknown> },
  { key: "skills", label: "Skills", rows: 3, hint: "Comma-separated: instruments, methods, software, standards (HACCP, GMP, FSANZ…).", field: FIELDS.saveProfile.profile.skills as Record<string, unknown> },
  { key: "certifications", label: "Certifications & tests", rows: 2, hint: "e.g. English test results, food safety certificates, licences.", field: FIELDS.saveProfile.profile.certifications as Record<string, unknown> },
  { key: "languages", label: "Languages", field: FIELDS.saveProfile.profile.languages as Record<string, unknown> },
  { key: "referees", label: "Referees", rows: 5, hint: "Short form goes on resumes: name, title, university, phone, email.", field: FIELDS.saveProfile.profile.referees as Record<string, unknown> },
  { key: "linkedinUrl", label: "LinkedIn URL", field: FIELDS.saveProfile.profile.linkedinUrl as Record<string, unknown> },
  { key: "portfolioUrl", label: "Portfolio / other URL", field: FIELDS.saveProfile.profile.portfolioUrl as Record<string, unknown> },
];

function ProfileView() {
  const queryClient = useQueryClient();
  const profileQ = useQuery({ queryKey: ["profile"], queryFn: () => api.getProfile({}) });
  const [form, setForm] = useState<Profile | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (profileQ.data && form === null) setForm(profileQ.data.profile);
  }, [profileQ.data, form]);

  const completeness = useMemo(() => {
    if (!form) return 0;
    const filled = PROFILE_FIELDS.filter((f) => (form[f.key] ?? "").trim().length > 0).length;
    return Math.round((filled / PROFILE_FIELDS.length) * 100);
  }, [form]);

  const save = useMutation({
    mutationFn: async (p: Profile) => await api.saveProfile({ profile: p }),
    onSuccess: () => {
      setNotice("Profile saved. The generator and the job fetch now use it.");
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "Save failed. Try again."),
  });

  if (profileQ.isPending || !form) return <p className="pt-4 text-[var(--dim)]">Loading your profile…</p>;

  return (
    <section className="pt-2">
      <div className="card-duo card-duo-hover p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[26px]"><span className="mr-2 inline-flex align-[-3px] text-[#1cb0f6]" aria-hidden="true"><Icon name="user" size={25} /></span>Your complete profile</h2>
          <span className="text-sm font-semibold">{completeness}% complete</span>
        </div>
        <div className="mt-3 h-4 rounded-full bg-[var(--surface-alt)] border border-[var(--border)] overflow-hidden" role="progressbar" aria-valuenow={completeness} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completeness">
          <div className="h-full rounded-full bg-[#58cc02] shadow-[inset_0_2px_0_rgba(255,255,255,0.35)] transition-all duration-500" style={{ width: `${completeness}%` }} />
        </div>
      </div>

      <form
        className="mt-4 space-y-4"
        onSubmit={(e) => { e.preventDefault(); save.mutate(form); }}
      >
        {PROFILE_FIELDS.map((f) => (
          <div key={f.key}>
            <label htmlFor={`pf-${f.key}`} className={labelCls}>{f.label}</label>
            {f.rows ? (
              <textarea id={`pf-${f.key}`} className={inputCls} rows={f.rows} {...f.field}
                value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
            ) : (
              <input id={`pf-${f.key}`} className={inputCls} {...f.field}
                value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
            )}
            {f.hint && <p className="mt-1 text-xs text-[var(--dim)]">{f.hint}</p>}
          </div>
        ))}
        {notice && <p role="status" className="rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold">{notice}</p>}
        <button type="submit" className={btnPrimary} disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save profile"}
        </button>
        {profileQ.data?.updatedAt && (
          <p className="text-xs text-[var(--dim)]">Last saved {fmtDate(profileQ.data.updatedAt)}</p>
        )}
      </form>

      <AdzunaSettingsCard />

      <LinkedInProxySettingsCard />

      <ApifySettingsCard />

      <ApolloSettingsCard />

      <div className="card-duo card-duo-hover mt-6 p-5 sm:p-6">
        <h2 className="font-display text-[22px]"><span className="mr-2 inline-flex align-[-3px] text-[#46a302]" aria-hidden="true"><Icon name="mapPin" size={22} /></span>Your locations — search &amp; add towns</h2>
        <div className="mt-2">
          <CustomLocationsManager />
        </div>
      </div>
    </section>
  );
}

function AdzunaSettingsCard() {
  const queryClient = useQueryClient();
  const settingsQ = useQuery({ queryKey: ["board-settings"], queryFn: () => api.getBoardSettings({}) });
  const [appId, setAppId] = useState("");
  const [appKey, setAppKey] = useState("");
  const [notice, setNotice] = useState("");

  const save = useMutation({
    mutationFn: async (v: { appId: string; appKey: string }) => await api.saveAdzunaKeys({ appId: v.appId.trim(), appKey: v.appKey.trim() }),
    onSuccess: (r) => {
      setAppId("");
      setAppKey("");
      setNotice(r.configured
        ? "Adzuna keys saved — the next fetch will call the official Adzuna API."
        : "Adzuna keys removed — the Adzuna board is paused.");
      void queryClient.invalidateQueries({ queryKey: ["board-settings"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "Could not save the Adzuna keys."),
  });

  const configured = settingsQ.data?.adzunaConfigured ?? false;

  return (
    <div className="card-duo card-duo-hover mt-6 p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[22px]"><span className="mr-2 inline-flex align-[-3px] text-[#b38600]" aria-hidden="true"><Icon name="key" size={22} /></span>Adzuna settings</h2>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${configured ? "bg-[#58cc02] text-white shadow-[0_2px_0_#46a302]" : "border-2 border-[var(--border)] bg-[var(--surface-alt)]"}`}>
          {configured ? "Connected" : "Needs free key"}
        </span>
      </div>
      {configured && <p className="mt-2 text-sm text-[var(--dim)]">App ID ends in <strong className="text-[var(--text)]">{settingsQ.data?.adzunaAppIdHint}</strong></p>}
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[var(--dim)]">
        <li>Sign up free at <a href="https://developer.adzuna.com/signup" target="_blank" rel="noreferrer" className="font-black text-[#1cb0f6] underline">developer.adzuna.com/signup</a></li>
        <li>Copy your <strong className="text-[var(--text)]">app_id</strong> and <strong className="text-[var(--text)]">app_key</strong> and paste them below.</li>
      </ol>
      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => { e.preventDefault(); save.mutate({ appId, appKey }); }}
      >
        <div>
          <label htmlFor="adzuna-app-id" className={labelCls}>Adzuna app_id</label>
          <input id="adzuna-app-id" className={inputCls} {...FIELDS.saveAdzunaKeys.appId}
            value={appId} onChange={(e) => setAppId(e.target.value)}
            placeholder={configured ? "Saved — paste a new one to replace it" : "e.g. a1b2c3d4"} autoComplete="off" />
        </div>
        <div>
          <label htmlFor="adzuna-app-key" className={labelCls}>Adzuna app_key</label>
          <input id="adzuna-app-key" type="password" className={inputCls} {...FIELDS.saveAdzunaKeys.appKey}
            value={appKey} onChange={(e) => setAppKey(e.target.value)}
            placeholder={configured ? "Saved — paste a new one to replace it" : "Your Adzuna app key"} autoComplete="off" />
        </div>
        {notice && <p role="status" className="rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold">{notice}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={btnPrimary} disabled={save.isPending || (!appId.trim() && !appKey.trim())}>
            {save.isPending ? "Saving…" : configured ? "Replace Adzuna keys" : "Save Adzuna keys"}
          </button>
          {configured && (
            <button type="button" className={btnGhost} disabled={save.isPending}
              onClick={() => { setAppId(""); setAppKey(""); save.mutate({ appId: "", appKey: "" }); }}>
              Remove keys &amp; pause Adzuna
            </button>
          )}
        </div>
        
      </form>
    </div>
  );
}

function LinkedInProxySettingsCard() {
  const queryClient = useQueryClient();
  const settingsQ = useQuery({ queryKey: ["board-settings"], queryFn: () => api.getBoardSettings({}) });
  const [proxyUrl, setProxyUrl] = useState("");
  const [notice, setNotice] = useState("");
  const [testResult, setTestResult] = useState<{ exitIp: string; country: string; org: string; linkedinStatus: number; cardsFound: number; exitsTried: number; proxyRateLimitHits: number; error: string } | null>(null);

  const configured = settingsQ.data?.linkedinProxyConfigured ?? false;

  const save = useMutation({
    mutationFn: async (v: string) => await api.saveLinkedInProxy({ proxyUrl: v.trim() }),
    onSuccess: (r) => {
      setProxyUrl("");
      setTestResult(null);
      setNotice(r.configured
        ? "LinkedIn proxy saved — the next fetch will try LinkedIn through it first, and fall back to direct on its own if the proxy fails."
        : "LinkedIn proxy removed — LinkedIn reads run direct.");
      void queryClient.invalidateQueries({ queryKey: ["board-settings"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "Could not save the proxy."),
  });

  const test = useMutation({
    mutationFn: async () => await api.testProxy({}),
    onSuccess: (r) => {
      setNotice("");
      setTestResult(r.configured ? r : null);
      if (!r.configured) setNotice("Save a proxy first, then test it.");
    },
    onError: (e) => { setTestResult(null); setNotice(e instanceof Error ? e.message : "The proxy test could not run."); },
  });

  const testVerdict = testResult && !testResult.error
    ? testResult.linkedinStatus === 200 && testResult.cardsFound > 0
      ? `Working — LinkedIn answered through this proxy with real job cards.${testResult.proxyRateLimitHits > 0 ? ` ${testResult.proxyRateLimitHits} earlier exit${testResult.proxyRateLimitHits === 1 ? " was" : "s were"} rate-limited and skipped — the proxy rotates exits, so a fresh one answered.` : ""}`
      : testResult.linkedinStatus === 429 || testResult.linkedinStatus === 999
        ? "LinkedIn rate-limited every exit the test tried (HTTP 429). The proxy itself connects fine — its exits rotate, so testing again later usually lands on a clean one."
        : `LinkedIn answered HTTP ${testResult.linkedinStatus} with no job cards — this exit doesn't look usable for LinkedIn.`
    : "";

  return (
    <div className="card-duo card-duo-hover mt-6 p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[22px]"><span className="mr-2 inline-flex align-[-3px] text-[#1cb0f6]" aria-hidden="true"><Icon name="globe" size={22} /></span>LinkedIn proxy</h2>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${configured ? "bg-[#58cc02] text-white shadow-[0_2px_0_#46a302]" : "border-2 border-[var(--border)] bg-[var(--surface-alt)]"}`}>
          {configured ? "Saved" : "Not set"}
        </span>
      </div>
      <p className="mt-2 text-sm text-[var(--dim)]">
        Optional boost for LinkedIn only. LinkedIn blocks this server's direct address, so its guest search often comes back
        rate-limited; a proxy with a residential exit usually answers. Paste a proxy URL below and it is used for LinkedIn
        searches and job-page reads — if it ever fails, the fetch falls back to the direct path by itself and the run
        receipt on the Jobs tab says so. The address is stored only in this space and is never shown back — only its host appears here.
      </p>
      {configured && <p className="mt-2 text-sm text-[var(--dim)]">Proxy host: <strong className="text-[var(--text)]">{settingsQ.data?.linkedinProxyHint}</strong></p>}
      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => { e.preventDefault(); save.mutate(proxyUrl); }}
      >
        <div>
          <label htmlFor="linkedin-proxy-url" className={labelCls}>Proxy URL</label>
          <input id="linkedin-proxy-url" type="password" className={inputCls} {...FIELDS.saveLinkedInProxy.proxyUrl}
            value={proxyUrl} onChange={(e) => setProxyUrl(e.target.value)}
            placeholder={configured ? "Saved — paste a new one to replace it" : "https://user:password@host:port"} autoComplete="off" />
        </div>
        {notice && <p role="status" className="rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold">{notice}</p>}
        {testResult && (
          <div role="status" className="rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3 text-sm">
            {testResult.error ? (
              <p className="font-bold">The test failed: {testResult.error}.</p>
            ) : (
              <>
                <p className="font-bold">{testVerdict}</p>
                <p className="mt-1 text-[var(--dim)]">
                  Exit IP <strong className="text-[var(--text)]">{testResult.exitIp || "—"}</strong>
                  {testResult.country ? <> · {testResult.country}</> : null}
                  {testResult.org ? <> · {testResult.org}</> : null}
                  {testResult.exitsTried > 1 ? <> · {testResult.exitsTried} exits tried</> : null}
                  {" "}· LinkedIn HTTP {testResult.linkedinStatus} · {testResult.cardsFound} job card{testResult.cardsFound === 1 ? "" : "s"} found
                </p>
              </>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={btnPrimary} disabled={save.isPending || !proxyUrl.trim()}>
            {save.isPending ? "Saving…" : configured ? "Replace proxy" : "Save proxy"}
          </button>
          {configured && (
            <>
              <button type="button" className={btnGhost} disabled={test.isPending}
                onClick={() => test.mutate()}>
                {test.isPending ? "Testing…" : "Test proxy"}
              </button>
              <button type="button" className={btnGhost} disabled={save.isPending}
                onClick={() => { setProxyUrl(""); save.mutate(""); }}>
                Remove proxy
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}

function ApifySettingsCard() {
  const queryClient = useQueryClient();
  const settingsQ = useQuery({ queryKey: ["board-settings"], queryFn: () => api.getBoardSettings({}) });
  const [token, setToken] = useState("");
  const [notice, setNotice] = useState("");
  const [testResult, setTestResult] = useState<{ jobsFound: number; jobs: { title: string; company: string }[]; costUsd: number; error: string } | null>(null);
  const [testRunning, setTestRunning] = useState(false);

  // The test is start + poll: testApify starts the actor run and
  // returns its id at once (a run outlasts one request), then
  // testApifyStatus is polled every few seconds until the run
  // finishes. pollToken invalidates any in-flight poll loop when a
  // new test starts, the token changes, or the card unmounts.
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollToken = useRef(0);

  const stopPolling = () => {
    pollToken.current += 1;
    if (pollTimer.current !== null) {
      clearTimeout(pollTimer.current);
      pollTimer.current = null;
    }
    setTestRunning(false);
  };

  useEffect(() => () => {
    pollToken.current += 1;
    if (pollTimer.current !== null) clearTimeout(pollTimer.current);
  }, []);

  const pollOnce = async (runId: string, token: number, attempts: number): Promise<void> => {
    if (pollToken.current !== token) return;
    try {
      const r = await api.testApifyStatus({ runId });
      if (pollToken.current !== token) return;
      if (!r.configured) {
        stopPolling();
        setNotice("Save your Apify token first, then test it.");
        return;
      }
      if (r.status === "running") {
        if (attempts >= 60) {
          stopPolling();
          setTestResult({ jobsFound: 0, jobs: [], costUsd: 0, error: "The test run is taking much longer than usual and Apify is still working on it. Nothing extra was charged — try the test again in a few minutes." });
          return;
        }
        pollTimer.current = setTimeout(() => { void pollOnce(runId, token, attempts + 1); }, 5000);
        return;
      }
      stopPolling();
      setTestResult(r);
    } catch (e) {
      if (pollToken.current !== token) return;
      stopPolling();
      setTestResult(null);
      setNotice(e instanceof Error ? e.message : "The Apify test could not be checked.");
    }
  };

  /* Daily fetch: startApifyFetch starts the day's actor runs in the
     background; collectApifyFetch is then polled (first after ~45s,
     then every 20s) until the batch lands. Opening this card with an
     older pending batch also kicks off a collect, so results arrive
     without anyone pressing anything. */
  const fetchStatusQ = useQuery({ queryKey: ["apify-fetch-status"], queryFn: () => api.getApifyFetchStatus({}) });
  const [fetchNotice, setFetchNotice] = useState("");
  const [fetchBusy, setFetchBusy] = useState(false);
  const fetchPollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fetchPollToken = useRef(0);
  const autoCollectForRef = useRef("");

  const stopFetchPolling = () => {
    fetchPollToken.current += 1;
    if (fetchPollTimer.current !== null) {
      clearTimeout(fetchPollTimer.current);
      fetchPollTimer.current = null;
    }
    setFetchBusy(false);
  };

  const pollCollect = async (token: number, attempts: number): Promise<void> => {
    if (fetchPollToken.current !== token) return;
    try {
      const r = await api.collectApifyFetch({});
      if (fetchPollToken.current !== token) return;
      void queryClient.invalidateQueries({ queryKey: ["apify-fetch-status"] });
      if (r.batchDone || !r.pending) {
        stopFetchPolling();
        setFetchNotice(r.stored > 0
          ? `Apify fetch collected — ${r.stored} new LinkedIn job${r.stored === 1 ? "" : "s"} added to your list.`
          : "Apify fetch collected — no new jobs this time (everything it found was already in your list or filtered out).");
        void queryClient.invalidateQueries({ queryKey: ["jobs"] });
        void queryClient.invalidateQueries({ queryKey: ["fetch-receipt"] });
        return;
      }
      if (attempts >= 18) {
        stopFetchPolling();
        setFetchNotice("Apify is still working on those runs — their jobs will be collected when you next open the app, or at tomorrow's run.");
        return;
      }
      fetchPollTimer.current = setTimeout(() => { void pollCollect(token, attempts + 1); }, 20000);
    } catch {
      if (fetchPollToken.current !== token) return;
      stopFetchPolling();
      setFetchNotice("Checking the Apify runs failed just now — nothing extra was charged, and the runs will be collected when you next open the app.");
    }
  };

  const beginFetchPolling = (firstDelayMs: number) => {
    const token = fetchPollToken.current + 1;
    fetchPollToken.current = token;
    setFetchBusy(true);
    fetchPollTimer.current = setTimeout(() => { void pollCollect(token, 0); }, firstDelayMs);
  };

  useEffect(() => () => {
    fetchPollToken.current += 1;
    if (fetchPollTimer.current !== null) clearTimeout(fetchPollTimer.current);
  }, []);

  useEffect(() => {
    const p = fetchStatusQ.data?.pending;
    if (!p || p.runsRunning === 0) return;
    if (autoCollectForRef.current === p.startedAt) return;
    if (Date.now() - new Date(p.startedAt).getTime() < 90_000) return;
    autoCollectForRef.current = p.startedAt;
    beginFetchPolling(1000);
    // beginFetchPolling is stable enough for this one-shot guard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchStatusQ.data]);

  const startFetch = useMutation({
    mutationFn: async () => await api.startApifyFetch({ via: "button" }),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ["apify-fetch-status"] });
      if (!r.configured) {
        setFetchNotice("Save your Apify token first — the daily fetch uses the same token.");
        return;
      }
      if (r.status === "started") {
        setFetchNotice(`Started — Apify is searching LinkedIn for ${r.phrases.join(", ")} (last 24 hours only). The jobs land here and in your Jobs list in a few minutes.`);
        beginFetchPolling(45_000);
      } else if (r.status === "already-started") {
        setFetchNotice(r.collectedStored > 0
          ? `Today's Apify runs were already started — and this check just added ${r.collectedStored} new job${r.collectedStored === 1 ? "" : "s"} from the ones that had finished.`
          : "Today's Apify runs were already started — checking on them now.");
        if (r.stillRunning > 0) beginFetchPolling(15_000);
      } else if (r.status === "skipped-budget") {
        setFetchNotice("This month's Apify fetch spend has reached its $3.50 guard, so no new runs start until next month — the free credit stays protected. The regular board fetch is unaffected.");
      } else {
        setFetchNotice(r.error || "Apify could not start the runs — see the last fetch result below.");
      }
    },
    onError: (e) => setFetchNotice(e instanceof Error ? e.message : "The Apify fetch could not start."),
  });

  const configured = settingsQ.data?.apifyConfigured ?? false;

  const save = useMutation({
    mutationFn: async (v: string) => await api.saveApifyToken({ token: v.trim() }),
    onSuccess: (r) => {
      setToken("");
      stopPolling();
      setTestResult(null);
      setNotice(r.configured
        ? "Apify token saved — run the test below to check it works."
        : "Apify token removed.");
      void queryClient.invalidateQueries({ queryKey: ["board-settings"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "Could not save the Apify token."),
  });

  const test = useMutation({
    mutationFn: async () => await api.testApify({}),
    onSuccess: (r) => {
      setNotice("");
      if (!r.configured) {
        setTestResult(null);
        setNotice("Save your Apify token first, then test it.");
        return;
      }
      if (r.status === "failed" || !r.runId) {
        setTestResult({ jobsFound: 0, jobs: [], costUsd: 0, error: r.error || "Apify did not start the test run." });
        return;
      }
      // Run started — poll its status until it finishes.
      setTestResult(null);
      setTestRunning(true);
      const token = pollToken.current + 1;
      pollToken.current = token;
      pollTimer.current = setTimeout(() => { void pollOnce(r.runId, token, 0); }, 4000);
    },
    onError: (e) => { setTestResult(null); setNotice(e instanceof Error ? e.message : "The Apify test could not run."); },
  });

  const costText = testResult ? `$${testResult.costUsd.toFixed(3)}` : "";

  return (
    <div className="card-duo card-duo-hover mt-6 p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[22px]"><span className="mr-2 inline-flex align-[-3px] text-[#a855f7]" aria-hidden="true"><Icon name="zap" size={22} /></span>Apify — LinkedIn via actor</h2>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${configured ? "bg-[var(--accent)] text-[var(--on-accent)] shadow-[0_2px_0_var(--accent-dark)]" : "border-2 border-[var(--border)] bg-[var(--surface-alt)]"}`}>
          {configured ? "Saved" : "Not set"}
        </span>
      </div>
      <p className="mt-2 text-sm text-[var(--dim)]">
        Apify runs a LinkedIn jobs actor (curious_coder/linkedin-jobs-scraper) on its own machines, so LinkedIn's
        rate limits on this server don't apply — in live tests on 8 Dec 2026 it returned real Australian
        &ldquo;Food Technologist&rdquo; jobs with full descriptions and no 429s. The free plan includes $5 of usage a
        month and the actor charges $0.002 per job. Paste your personal API token from the Apify Console
        (Settings → API &amp; Integrations) below. It is stored only in this space and is never shown back — only
        its last characters appear here. The same token powers the test button and the daily LinkedIn fetch below.
      </p>
      {configured && <p className="mt-2 text-sm text-[var(--dim)]">Token ends in <strong className="text-[var(--text)]">{settingsQ.data?.apifyTokenHint}</strong></p>}
      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => { e.preventDefault(); save.mutate(token); }}
      >
        <div>
          <label htmlFor="apify-token" className={labelCls}>Apify API token</label>
          <input id="apify-token" type="password" className={inputCls} {...FIELDS.saveApifyToken.token}
            value={token} onChange={(e) => setToken(e.target.value)}
            placeholder={configured ? "Saved — paste a new one to replace it" : "Your Apify personal API token"} autoComplete="off" />
        </div>
        {notice && <p role="status" className="rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold">{notice}</p>}
        {testRunning && (
          <div role="status" className="rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3 text-sm">
            <p className="font-bold">Test started — Apify is running the actor now. This usually takes about a minute and the result will appear here. Checking on it costs nothing extra.</p>
          </div>
        )}
        {testResult && (
          <div role="status" className="rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3 text-sm">
            {testResult.error ? (
              <p className="font-bold">The test failed: {testResult.error}</p>
            ) : (
              <>
                <p className="font-bold">
                  Working — Apify returned {testResult.jobsFound} job{testResult.jobsFound === 1 ? "" : "s"} for
                  &ldquo;Food Technologist&rdquo; in Australia (past week). Test cost {costText}; nothing was saved to your job list.
                </p>
                {testResult.jobs.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[var(--dim)]">
                    {testResult.jobs.map((j, i) => (
                      <li key={i}><strong className="text-[var(--text)]">{j.title}</strong>{j.company ? <> · {j.company}</> : null}</li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={btnPrimary} disabled={save.isPending || !token.trim()}>
            {save.isPending ? "Saving…" : configured ? "Replace token" : "Save token"}
          </button>
          {configured && (
            <>
              <button type="button" className={btnGhost} disabled={test.isPending || testRunning}
                onClick={() => test.mutate()}>
                {test.isPending ? "Starting test…" : testRunning ? "Test running — waiting for Apify…" : "Test Apify"}
              </button>
              <button type="button" className={btnGhost} disabled={save.isPending}
                onClick={() => { setToken(""); save.mutate(""); }}>
                Remove token
              </button>
            </>
          )}
        </div>
      </form>
      <div className="mt-6 border-t-2 border-[var(--border)] pt-5">
        <h3 className="font-display text-lg">Daily LinkedIn fetch</h3>
        {fetchStatusQ.data ? (
          <>
            <p className="mt-2 text-sm text-[var(--dim)]">
              Every morning, Apify searches LinkedIn for {fetchStatusQ.data.plan.phrasesPerDay} of your {fetchStatusQ.data.plan.totalPhrases} role
              phrases, rotating daily — every phrase is covered every {fetchStatusQ.data.plan.rotationDays} days. Each run takes only jobs posted in
              the last 24 hours, up to {fetchStatusQ.data.plan.maxItemsPerRun} jobs, hard-capped at ${fetchStatusQ.data.plan.maxChargePerRunUsd.toFixed(2)}.
              Worst case ${fetchStatusQ.data.plan.worstCaseDailyUsd.toFixed(2)} a day — about ${fetchStatusQ.data.plan.worstCaseMonthlyUsd.toFixed(2)} a month of the
              $5 free credit. This month&rsquo;s fetch spend so far: ${fetchStatusQ.data.monthSpendUsd.toFixed(2)} (new runs pause at ${fetchStatusQ.data.plan.monthGuardUsd.toFixed(2)}).
              Next up: {fetchStatusQ.data.nextPhrases.join(", ")}. The regular board fetch — SEEK, Indeed, Jora, the LinkedIn guest search and the
              company pages — runs separately and is unchanged; Apify only adds the LinkedIn jobs the guest search misses when LinkedIn rate-limits it.
            </p>
            {fetchStatusQ.data.pending && (
              <p role="status" className="mt-3 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3 text-sm font-bold">
                Runs for {fetchStatusQ.data.pending.phrases.join(", ")} started {new Date(fetchStatusQ.data.pending.startedAt).toLocaleString("en-AU")} — {fetchStatusQ.data.pending.runsDone} of {fetchStatusQ.data.pending.runsDone + fetchStatusQ.data.pending.runsRunning} collected so far. Finished jobs are added to your list when you open the app.
              </p>
            )}
            {fetchStatusQ.data.lastReceipt && (
              <div className="mt-3 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3 text-sm">
                <p className="font-bold">
                  Last fetch — {new Date(fetchStatusQ.data.lastReceipt.at).toLocaleString("en-AU")}: {fetchStatusQ.data.lastReceipt.returned} job{fetchStatusQ.data.lastReceipt.returned === 1 ? "" : "s"} returned
                  for {fetchStatusQ.data.lastReceipt.phrases.join(", ")}, {fetchStatusQ.data.lastReceipt.stored} new stored, {fetchStatusQ.data.lastReceipt.duplicates} already
                  in the list, {fetchStatusQ.data.lastReceipt.filtered} filtered out. Cost ${fetchStatusQ.data.lastReceipt.costUsd.toFixed(3)}.
                </p>
                {fetchStatusQ.data.lastReceipt.note && <p className="mt-1">{fetchStatusQ.data.lastReceipt.note}</p>}
                {fetchStatusQ.data.lastReceipt.errors.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[var(--dim)]">
                    {fetchStatusQ.data.lastReceipt.errors.map((e, i) => <li key={i}>{e}</li>)}
                  </ul>
                )}
              </div>
            )}
            {fetchNotice && <p role="status" className="mt-3 rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold">{fetchNotice}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={btnGhost} disabled={!configured || startFetch.isPending || fetchBusy}
                onClick={() => startFetch.mutate()}>
                {startFetch.isPending ? "Starting…" : fetchBusy ? "Apify runs going — checking…" : "Fetch LinkedIn jobs now"}
              </button>
            </div>
          </>
        ) : (
          <p className="mt-2 text-sm text-[var(--dim)]">Loading the fetch plan…</p>
        )}
      </div>
    </div>
  );
}

/* ---------------- Tracker ---------------- */

/* Tracker status filter. "applied" and "interviews" are the same
   groups the dashboard counts use (Applied = applied + interview +
   offer; Interviews = interview + offer); the rest are single
   statuses. */
type TrackerFilter = "all" | "saved" | "applied" | "interviews" | "offer" | "rejected" | "withdrawn";
const TRACKER_FILTERS: { key: TrackerFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "saved", label: "Saved" },
  { key: "applied", label: "Applied" },
  { key: "interviews", label: "Interviews" },
  { key: "offer", label: "Offers" },
  { key: "rejected", label: "Rejected" },
  { key: "withdrawn", label: "Withdrawn" },
];
function ApolloSettingsCard() {
  const queryClient = useQueryClient();
  const settingsQ = useQuery({ queryKey: ["board-settings"], queryFn: () => api.getBoardSettings({}) });
  const [apiKey, setApiKey] = useState("");
  const [notice, setNotice] = useState("");
  const [testResult, setTestResult] = useState<{ ok: boolean; error: string } | null>(null);

  const configured = settingsQ.data?.apolloConfigured ?? false;
  const revealsThisMonth = settingsQ.data?.apolloRevealsThisMonth ?? 0;

  const save = useMutation({
    mutationFn: async (v: string) => await api.saveApolloKey({ apiKey: v.trim() }),
    onSuccess: (r) => {
      setApiKey("");
      setTestResult(null);
      setNotice(r.configured
        ? "Apollo API key saved — the Find people to email button and the Companies tab can now search Apollo."
        : "Apollo API key removed — Apollo searches and email reveals are paused.");
      void queryClient.invalidateQueries({ queryKey: ["board-settings"] });
      void queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "Could not save the Apollo API key."),
  });

  const test = useMutation({
    mutationFn: async () => await api.testApollo({}),
    onSuccess: (r) => {
      setNotice("");
      if (!r.configured) {
        setTestResult(null);
        setNotice("Save your Apollo API key first, then test it.");
        return;
      }
      setTestResult({ ok: r.ok, error: r.error });
    },
    onError: (e) => { setTestResult(null); setNotice(e instanceof Error ? e.message : "The Apollo test could not run."); },
  });

  return (
    <div className="card-duo card-duo-hover mt-6 p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[22px]"><span className="mr-2 inline-flex align-[-3px] text-[#0f766e]" aria-hidden="true"><Icon name="users" size={22} /></span>Apollo — find people to email</h2>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${configured ? "bg-[#58cc02] text-white shadow-[0_2px_0_#46a302]" : "border-2 border-[var(--border)] bg-[var(--surface-alt)]"}`}>
          {configured ? "Connected" : "Needs API key"}
        </span>
      </div>
      <p className="mt-2 text-sm text-[var(--dim)]">
        Apollo finds the decision-makers at each job&apos;s company — Quality Managers, Heads of Quality, Food Safety,
        R&amp;D and lab managers. Names, titles and LinkedIn links are free; revealing an email costs 1 Apollo credit,
        one person at a time, only when you tap. People you&apos;ve already found are saved in the Companies tab and
        never searched or revealed twice. In Apollo, open <strong className="text-[var(--text)]">Settings</strong>, then{" "}
        <strong className="text-[var(--text)]">API</strong>, and paste your API key below — it is stored only in this
        space and is never shown back.
      </p>
      {configured && <p className="mt-2 text-sm text-[var(--dim)]">Key ends in <strong className="text-[var(--text)]">{settingsQ.data?.apolloKeyHint}</strong></p>}
      <p className="mt-1 text-sm text-[var(--dim)]">
        <strong className="text-[var(--text)]">{revealsThisMonth}</strong> email{revealsThisMonth === 1 ? "" : "s"} revealed this month.
      </p>
      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => { e.preventDefault(); save.mutate(apiKey); }}
      >
        <div>
          <label htmlFor="apollo-api-key" className={labelCls}>Apollo API key</label>
          <input id="apollo-api-key" type="password" className={inputCls} {...FIELDS.saveApolloKey.apiKey}
            value={apiKey} onChange={(e) => setApiKey(e.target.value)}
            placeholder={configured ? "Saved — paste a new one to replace it" : "Your Apollo API key"} autoComplete="off" />
        </div>
        {notice && <p role="status" className="rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold">{notice}</p>}
        {testResult && (
          <div role="status" className="rounded-2xl border-2 border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3 text-sm">
            {testResult.ok ? (
              <p className="font-bold">Working — Apollo accepted the saved API key. Searching for people is free; only an email reveal uses a credit.</p>
            ) : (
              <p className="font-bold">The test failed: {testResult.error || "Apollo did not confirm the key."}</p>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={btnPrimary} disabled={save.isPending || !apiKey.trim()}>
            {save.isPending ? "Saving…" : configured ? "Replace Apollo key" : "Save Apollo key"}
          </button>
          {configured && (
            <>
              <button type="button" className={btnGhost} disabled={test.isPending}
                onClick={() => test.mutate()}>
                {test.isPending ? "Testing…" : "Test Apollo"}
              </button>
              <button type="button" className={btnGhost} disabled={save.isPending}
                onClick={() => { setApiKey(""); save.mutate(""); }}>
                Remove key
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}

function matchesTrackerFilter(a: Application, f: TrackerFilter): boolean {
  if (f === "all") return true;
  if (f === "applied") return a.status === "applied" || a.status === "interview" || a.status === "offer";
  if (f === "interviews") return a.status === "interview" || a.status === "offer";
  return a.status === f;
}

/* ---------------- Companies & contacts ----------------
   The browsable home of the ONE persistent contacts list — the same
   rows the job-card "Find people to email" button reads and writes.
   Grouped by company with a search box and a company filter, each
   contact shows name, title, company, email and LinkedIn URL, plus
   location, source, and the emailed / replied outreach status.
   Companies from the job list with no contacts yet appear below with
   a "Find people" action that runs the same panel flow. */

function ContactCard({ contact, apolloConfigured, onGoProfile }: { contact: Contact; apolloConfigured: boolean; onGoProfile: () => void }) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");
  const [justRevealed, setJustRevealed] = useState("");
  const [noEmail, setNoEmail] = useState(false);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["contacts"] });
    void queryClient.invalidateQueries({ queryKey: ["board-settings"] });
  };

  const reveal = useMutation({
    mutationFn: async () => await api.revealContactEmail({ contactId: contact.id, name: contact.name, company: contact.company }),
    onSuccess: (r) => {
      if (r.status === "revealed" || r.status === "already-saved") {
        setJustRevealed(r.email);
        setNotice(r.status === "already-saved" ? "That email was already saved — no credit spent." : "");
      } else if (r.status === "no-email") {
        setNoEmail(true);
      } else if (!r.configured) {
        setNotice("Apollo isn't set up yet — paste your Apollo API key in the Profile tab first.");
      } else if (r.error) {
        setNotice(r.error);
      }
      invalidate();
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "The email reveal could not run just now."),
  });

  const findLinkedin = useMutation({
    mutationFn: async () => await api.findContactLinkedin({ contactId: contact.id }),
    onSuccess: (r) => {
      if (!r.configured) setNotice("Apollo isn't set up yet — paste your Apollo API key in the Profile tab first.");
      else if (r.error) setNotice(r.error);
      else if (!r.found) setNotice("Apollo didn't return a LinkedIn URL for this person — the field stays blank rather than guessed.");
      invalidate();
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "The LinkedIn lookup could not run just now."),
  });

  const markEmailed = useMutation({
    mutationFn: async (clear: boolean) => await api.markEmailed({ id: contact.id, date: "", clear }),
    onSuccess: invalidate,
    onError: (e) => setNotice(e instanceof Error ? e.message : "Could not update the emailed status."),
  });
  const markReplied = useMutation({
    mutationFn: async (clear: boolean) => await api.markReplied({ id: contact.id, date: "", clear }),
    onSuccess: invalidate,
    onError: (e) => setNotice(e instanceof Error ? e.message : "Could not update the reply status."),
  });

  const email = justRevealed || contact.email;

  return (
    <li className="rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 shadow-[0_2px_0_var(--border)]">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="text-[16px] font-black">{contact.name}</p>
        {contact.emailSent && (
          <span className="rounded-full bg-[#1cb0f6] px-2 py-0.5 text-[11px] font-black uppercase tracking-wide text-white">
            Emailed{contact.emailSentDate ? ` ${fmtDate(`${contact.emailSentDate}T00:00:00`)}` : ""}
          </span>
        )}
        {contact.replied && (
          <span className="rounded-full bg-[#58cc02] px-2 py-0.5 text-[11px] font-black uppercase tracking-wide text-white">
            Replied{contact.repliedDate ? ` ${fmtDate(`${contact.repliedDate}T00:00:00`)}` : ""}
          </span>
        )}
      </div>
      <p className="text-sm font-bold text-[var(--dim)]">
        {contact.title || "Title not listed"} · {contact.company}{contact.location ? ` · ${contact.location}` : ""}
      </p>

      <div className="mt-2 space-y-1.5">
        {email ? (
          <p className="flex items-start gap-1.5 text-sm font-bold">
            <span className="mt-0.5 shrink-0 text-[#46a302]" aria-hidden="true"><Icon name="mail" size={15} /></span><span className="min-w-0 break-all">{email}</span>
          </p>
        ) : noEmail ? (
          <p className="text-sm font-semibold text-[var(--dim)]">Apollo has no email on file for this person — no credit was charged.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[var(--dim)]">Email not revealed yet</span>
            {apolloConfigured ? (
              <button type="button" className={btnGhost} disabled={reveal.isPending} onClick={() => reveal.mutate()}>
                <Icon name="mail" size={15} /> {reveal.isPending ? "Revealing…" : "Reveal email (1 credit)"}
              </button>
            ) : (
              <button type="button" className={btnGhost} onClick={onGoProfile}>
                <Icon name="key" size={15} /> Add Apollo key to reveal
              </button>
            )}
          </div>
        )}

        {contact.linkedinUrl ? (
          <p>
            <a href={contact.linkedinUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-black text-[#1cb0f6] underline" aria-label={`${contact.name} on LinkedIn`}>
              <Icon name="linkedin" size={15} /> LinkedIn profile
            </a>
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[var(--dim)]">No LinkedIn URL on file</span>
            {apolloConfigured && (
              <button type="button" className={btnGhost} disabled={findLinkedin.isPending} onClick={() => findLinkedin.mutate()}>
                <Icon name="linkedin" size={15} /> {findLinkedin.isPending ? "Searching Apollo…" : "Find on Apollo"}
              </button>
            )}
          </div>
        )}
      </div>

      <p className="mt-2 text-xs font-semibold text-[var(--dim)]">
        Found {fmtDate(contact.foundAt)}{contact.source ? ` · ${contact.source}` : ""}
      </p>

      <div className="mt-2.5 flex flex-wrap gap-2">
        {contact.emailSent ? (
          <button type="button" className={btnGhost} disabled={markEmailed.isPending} onClick={() => markEmailed.mutate(true)}>
            <Icon name="check" size={15} /> Emailed — undo
          </button>
        ) : (
          <button type="button" className={btnGhost} disabled={markEmailed.isPending} onClick={() => markEmailed.mutate(false)}>
            <Icon name="mail" size={15} /> Mark as emailed
          </button>
        )}
        {contact.replied ? (
          <button type="button" className={btnGhost} disabled={markReplied.isPending} onClick={() => markReplied.mutate(true)}>
            <Icon name="check" size={15} /> Replied — undo
          </button>
        ) : (
          <button type="button" className={btnGhost} disabled={markReplied.isPending} onClick={() => markReplied.mutate(false)}>
            <Icon name="check" size={15} /> Mark as replied
          </button>
        )}
      </div>

      {notice && <p role="status" className="mt-2 rounded-xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-3 py-2 text-sm font-bold dark:bg-[var(--surface-alt)]">{notice}</p>}
    </li>
  );
}

function AddContactForm({ onDone }: { onDone: (msg: string) => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [email, setEmail] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [error, setError] = useState("");

  const add = useMutation({
    mutationFn: async () => await api.addContact({ name: name.trim(), title: title.trim(), company: company.trim(), location: location.trim(), email: email.trim(), linkedinUrl: linkedinUrl.trim(), source: "Added by hand" }),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ["contacts"] });
      onDone(r.created
        ? `${r.contact.name} added to your contacts.`
        : `${r.contact.name} is already in your contacts — the saved entry was kept, nothing duplicated.`);
    },
    onError: (e) => setError(e instanceof Error ? e.message : "The contact could not be added."),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setError("Add the person's name first."); return; }
    if (!company.trim()) { setError("Add the company first."); return; }
    setError("");
    add.mutate();
  }

  return (
    <form className="mt-3 space-y-3" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="ac-name" className={labelCls}>Name *</label>
          <input id="ac-name" className={inputCls} {...FIELDS.addContact.name} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Claire Meagher" autoComplete="off" />
        </div>
        <div>
          <label htmlFor="ac-company" className={labelCls}>Company *</label>
          <input id="ac-company" className={inputCls} {...FIELDS.addContact.company} value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Evolve Scientific" autoComplete="off" />
        </div>
        <div>
          <label htmlFor="ac-title" className={labelCls}>Job title</label>
          <input id="ac-title" className={inputCls} {...FIELDS.addContact.title} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Recruitment Consultant" autoComplete="off" />
        </div>
        <div>
          <label htmlFor="ac-location" className={labelCls}>Location</label>
          <input id="ac-location" className={inputCls} {...FIELDS.addContact.location} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Sydney" autoComplete="off" />
        </div>
        <div>
          <label htmlFor="ac-email" className={labelCls}>Email (only if you already have it)</label>
          <input id="ac-email" className={inputCls} {...FIELDS.addContact.email} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="off" />
        </div>
        <div>
          <label htmlFor="ac-linkedin" className={labelCls}>LinkedIn URL (only if you already have it)</label>
          <input id="ac-linkedin" className={inputCls} {...FIELDS.addContact.linkedinUrl} value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="https://www.linkedin.com/in/…" autoComplete="off" />
        </div>
      </div>
      {error && <p role="alert" className="text-sm font-bold text-[#d33131]">{error}</p>}
      <button type="submit" className={btnPrimary} disabled={add.isPending}>
        {add.isPending ? "Adding…" : "Add contact"}
      </button>
    </form>
  );
}

function CompaniesView({ onGoProfile }: { onGoProfile: () => void }) {
  const contactsQ = useQuery({ queryKey: ["contacts"], queryFn: () => api.listContacts({ company: "" }) });
  const jobsQ = useQuery({
    queryKey: ["companies-jobs"],
    queryFn: () => api.listJobs({ board: "All", savedOnly: false, search: "", location: "All", vegOnly: false, includeAgencies: true, dutyFilter: "all", experienceLevel: "all", sort: "newest", limit: 200 }),
  });
  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState("All");
  const [notice, setNotice] = useState("");
  const [findJobId, setFindJobId] = useState<number | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const contacts = contactsQ.data?.contacts ?? [];
  const companies = contactsQ.data?.companies ?? [];
  const apolloConfigured = contactsQ.data?.apolloConfigured ?? false;
  const revealsThisMonth = contactsQ.data?.revealsThisMonth ?? 0;

  const q = search.trim().toLowerCase();
  const visibleContacts = contacts.filter((c) =>
    (companyFilter === "All" || companyKey(c.company) === companyKey(companyFilter)) &&
    (!q || `${c.name} ${c.title} ${c.company} ${c.location} ${c.email}`.toLowerCase().includes(q)));

  const groups = useMemo(() => {
    const m = new Map<string, { name: string; contacts: Contact[] }>();
    for (const c of visibleContacts) {
      const k = companyKey(c.company);
      const g = m.get(k) ?? { name: c.company, contacts: [] as Contact[] };
      g.contacts.push(c);
      m.set(k, g);
    }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleContacts]);

  const contactCompanyKeys = useMemo(() => new Set(contacts.map((c) => companyKey(c.company))), [contacts]);
  const jobCompanies = useMemo(() => {
    const m = new Map<string, { name: string; job: Job; count: number }>();
    for (const j of jobsQ.data?.jobs ?? []) {
      if (!j.company) continue;
      const k = companyKey(j.company);
      if (contactCompanyKeys.has(k)) continue;
      const e = m.get(k);
      if (e) e.count += 1;
      else m.set(k, { name: j.company, job: j, count: 1 });
    }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [jobsQ.data, contactCompanyKeys]);
  const visibleJobCompanies = jobCompanies.filter((g) =>
    (companyFilter === "All" || companyKey(g.name) === companyKey(companyFilter)) &&
    (!q || g.name.toLowerCase().includes(q)));

  return (
    <section className="pt-2">
      <div className="card-duo card-duo-hover p-5 sm:p-6">
        <h2 className="font-display text-[26px]"><span className="mr-2 inline-flex align-[-3px] text-[#0f766e]" aria-hidden="true"><Icon name="building" size={25} /></span>Companies &amp; contacts</h2>
        <p className="mt-1 text-sm font-semibold text-[var(--dim)]">
          Everyone found so far, in one list — the same list the job cards&apos; “Find people to email” button uses.
          Saved people are always shown first at no cost; Apollo is only searched for a company with no saved contacts,
          or when you ask for more. {revealsThisMonth} email{revealsThisMonth === 1 ? "" : "s"} revealed this month.
        </p>
        {!apolloConfigured && (
          <div className="mt-3 rounded-xl border-2 border-[#ffe066] bg-[#fff9db] px-3 py-2.5 dark:bg-[var(--surface)]">
            <p className="text-sm font-bold">Apollo isn&apos;t set up yet — your saved contacts are all here, but searching for new people and revealing emails needs your Apollo API key.</p>
            <button type="button" className={`${btnGhost} mt-2`} onClick={onGoProfile}>
              <Icon name="key" size={15} /> Add Apollo key in Profile
            </button>
          </div>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="companies-search" className={labelCls}>Search people &amp; companies</label>
            <input id="companies-search" className={inputCls} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search — quality, Bega, Sydney…" autoComplete="off" />
          </div>
          <div>
            <label htmlFor="companies-filter" className={labelCls}>Company</label>
            <select id="companies-filter" className={inputCls} value={companyFilter} onChange={(e) => setCompanyFilter(e.target.value)}>
              <option value="All">All companies</option>
              {companies.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        {notice && <p role="status" className="mt-3 rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold">{notice}</p>}
        <button type="button" className={`${btnGhost} mt-4`} aria-expanded={showAdd} onClick={() => setShowAdd((v) => !v)}>
          <Icon name="plus" size={15} /> {showAdd ? "Hide the add form" : "Add a contact by hand"}
        </button>
        {showAdd && <AddContactForm onDone={(msg) => { setNotice(msg); setShowAdd(false); }} />}
      </div>

      {contactsQ.isPending && <p className="pt-4 text-[var(--dim)]">Loading your contacts…</p>}

      {contactsQ.data && contacts.length === 0 && (
        <div className="card-duo mt-4 p-6 text-center sm:text-left">
          <p className="font-display text-xl">No contacts saved yet</p>
          <p className="mt-1 text-sm text-[var(--dim)]">Tap “Find people to email” on any job card, or add a contact by hand above.</p>
        </div>
      )}

      {groups.map((g) => (
        <div key={companyKey(g.name)} className="mt-5">
          <h3 className="font-display flex items-center gap-2 text-[20px]">
            <span className="text-[#1899d6]" aria-hidden="true"><Icon name="building" size={20} /></span>
            {g.name}
            <span className="rounded-full bg-[var(--surface-blue)] px-2.5 py-0.5 text-[12px] font-black text-[#1899d6] dark:text-[var(--text)]">{g.contacts.length} {g.contacts.length === 1 ? "person" : "people"}</span>
          </h3>
          <ul className="mt-2.5 space-y-2.5">
            {g.contacts.map((c) => (
              <ContactCard key={c.id} contact={c} apolloConfigured={apolloConfigured} onGoProfile={onGoProfile} />
            ))}
          </ul>
        </div>
      ))}

      {contactsQ.data && visibleContacts.length === 0 && contacts.length > 0 && (
        <p className="mt-4 text-sm font-semibold text-[var(--dim)]">No contacts match that search or company filter.</p>
      )}

      {visibleJobCompanies.length > 0 && (
        <div className="mt-6">
          <h3 className="font-display text-[20px]">Companies in your job list with no contacts yet</h3>
          <div className="mt-2.5 space-y-2.5">
            {visibleJobCompanies.map((g) => (
              <div key={companyKey(g.name)} className="rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[15px] font-black">{g.name}{g.job.isAgency && <span className="font-bold text-[var(--dim)]"> (agency)</span>}</p>
                  <span className="text-sm font-semibold text-[var(--dim)]">{g.count} job{g.count === 1 ? "" : "s"} in your list</span>
                  <button type="button" className={`${btnGhost} ml-auto`} aria-expanded={findJobId === g.job.id}
                    onClick={() => setFindJobId(findJobId === g.job.id ? null : g.job.id)}>
                    <Icon name="users" size={15} /> {findJobId === g.job.id ? "Hide people" : "Find people"}
                  </button>
                </div>
                {findJobId === g.job.id && <JobPeoplePanel job={g.job} onGoProfile={onGoProfile} />}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function TrackerView({ focus }: { focus: { filter: "applied" | "interviews"; nonce: number } | null }) {
  const queryClient = useQueryClient();
  const appsQ = useQuery({ queryKey: ["applications"], queryFn: () => api.listApplications({ limit: 100 }) });
  const docsQ = useQuery({ queryKey: ["documents"], queryFn: () => api.listDocuments({ limit: 50 }) });
  const [showAdd, setShowAdd] = useState(false);
  const [notice, setNotice] = useState("");
  const [preparingId, setPreparingId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<TrackerFilter>("all");

  // Dashboard tile jump (Applied / Interviews): applied once per tap.
  const appliedFocusNonceRef = useRef(0);
  useEffect(() => {
    if (!focus) return;
    if (focus.nonce === appliedFocusNonceRef.current) return;
    appliedFocusNonceRef.current = focus.nonce;
    setStatusFilter(focus.filter);
  }, [focus]);

  // The newest interview prep pack saved for an application, matched by
  // linked job or by title + company for manual entries.
  const prepFor = (a: Application): Doc | undefined =>
    (docsQ.data?.documents ?? []).find(
      (d) => d.kind === "interview_prep" &&
        ((a.jobId != null && d.jobId === a.jobId) || (d.jobTitle === a.jobTitle && d.company === a.company)),
    );

  const prepare = useMutation({
    mutationFn: async (a: Application) => await api.generateInterviewPrep({ applicationId: a.id }),
    onMutate: (a) => setPreparingId(a.id),
    onSettled: () => setPreparingId(null),
    onSuccess: (r) => {
      setNotice(`Interview prep pack ready for “${r.jobTitle}” — open it below, or any time from the Documents tab. It is built from your profile and this role's own description.`);
      void queryClient.invalidateQueries({ queryKey: ["documents"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "Interview prep failed. Try again."),
  });

  const update = useMutation({
    mutationFn: async (a: { id: number; status: string; appliedDate: string; notes: string }) =>
      await api.updateApplication({
        id: a.id,
        status: a.status as (typeof STATUSES)[number],
        appliedDate: a.appliedDate,
        notes: a.notes,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
  });

  const remove = useMutation({
    mutationFn: async (id: number) => await api.deleteApplication({ id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
  });

  const filteredApps = (appsQ.data?.applications ?? []).filter((a) => matchesTrackerFilter(a, statusFilter));

  return (
    <section className="pt-2">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter tracker by status">
        {TRACKER_FILTERS.map((f) => (
          <button key={f.key} type="button" aria-pressed={statusFilter === f.key}
            className={statusFilter === f.key ? "pill-selected" : "pill-unselected"}
            onClick={() => setStatusFilter(f.key)}>
            {f.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={btnGhost} onClick={() => setShowAdd((v) => !v)}>
          {showAdd ? "Close" : "Add an application manually"}
        </button>
      </div>
      {notice && <p role="status" className="mt-3 rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold text-[#0b5a82] dark:text-[var(--text)]">{notice}</p>}
      {showAdd && <AddApplicationForm onDone={(msg) => { setShowAdd(false); setNotice(msg); }} />}

      <div className="mt-4 space-y-4">
        {appsQ.isPending && <p className="text-[var(--dim)]">Loading tracker…</p>}
        {appsQ.data && appsQ.data.applications.length === 0 && (
          <div className="card-duo p-6 text-center sm:text-left">
            <p className="font-display text-2xl"><span className="mr-2 inline-flex align-[-3px] text-[#e0a800]" aria-hidden="true"><Icon name="trophy" size={24} /></span>Nothing tracked yet</p>
            <p className="mt-1 text-sm text-[var(--dim)]">Use <strong>Track</strong> on any job in the Jobs tab, or add one manually above.</p>
          </div>
        )}
        {appsQ.data && appsQ.data.applications.length > 0 && filteredApps.length === 0 && (
          <div className="card-duo p-6 text-center sm:text-left">
            <p className="font-display text-2xl">Nothing under this filter yet</p>
            <p className="mt-1 text-sm text-[var(--dim)]">No tracked roles match <strong>{TRACKER_FILTERS.find((f) => f.key === statusFilter)?.label}</strong> right now. <button type="button" className="font-black underline decoration-2 underline-offset-2" onClick={() => setStatusFilter("all")}>Show everything</button></p>
          </div>
        )}
        {filteredApps.map((a) => (
          <ApplicationCard key={a.id} app={a} onUpdate={(u) => update.mutate(u)} onRemove={() => remove.mutate(a.id)} saving={update.isPending}
            prepDoc={prepFor(a)} onPrepare={() => prepare.mutate(a)} preparing={preparingId === a.id} />
        ))}
      </div>
    </section>
  );
}

function ApplicationCard({ app, onUpdate, onRemove, saving, prepDoc, onPrepare, preparing }: {
  app: Application;
  onUpdate: (u: { id: number; status: string; appliedDate: string; notes: string }) => void;
  onRemove: () => void;
  saving: boolean;
  prepDoc?: Doc;
  onPrepare: () => void;
  preparing: boolean;
}) {
  const [status, setStatus] = useState(app.status);
  const [date, setDate] = useState(app.appliedDate);
  const [notes, setNotes] = useState(app.notes);
  const [showPrep, setShowPrep] = useState(false);
  const dirty = status !== app.status || date !== app.appliedDate || notes !== app.notes;

  return (
    <article className="card-duo card-duo-hover p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl leading-tight">{app.jobTitle}</h3>
          <p className="text-sm text-[var(--dim)]">{app.company}</p>
        </div>
        <span className="shrink-0 rounded-full bg-[#fff3b0] px-3 py-1.5 text-[11px] font-black uppercase tracking-wide text-[#8a6d00] border-2 border-[#ffe066]">{STATUS_LABEL[app.status] ?? app.status}</span>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`app-status-${app.id}`} className={labelCls}>Status</label>
          <select id={`app-status-${app.id}`} className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`app-date-${app.id}`} className={labelCls}>Date applied</label>
          <input id={`app-date-${app.id}`} type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>
      <div className="mt-3">
        <label htmlFor={`app-notes-${app.id}`} className={labelCls}>Notes</label>
        <textarea id={`app-notes-${app.id}`} className={inputCls} rows={2} {...FIELDS.updateApplication.notes} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Recruiter name, follow-up date, interview prep…" />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {app.sourceUrl && (
          <a href={app.sourceUrl} target="_blank" rel="noreferrer" className="btn-duo-blue"><Icon name="external" size={15} /> Open listing</a>
        )}
        <button type="button" className={btnPrimary} disabled={!dirty || saving}
          onClick={() => onUpdate({ id: app.id, status, appliedDate: date, notes })}>
          {saving ? "Saving…" : "Save update"}
        </button>
        {(status === "saved" || status === "applied") && (
          <button type="button" className={btnGhost} disabled={saving}
            onClick={() => { setStatus("interview"); onUpdate({ id: app.id, status: "interview", appliedDate: date, notes }); }}>
            <Icon name="clipboardList" size={15} /> Invited to interview
          </button>
        )}
        <button type="button" className={btnGhost} aria-label={`Remove ${app.jobTitle} from tracker`} onClick={onRemove}><Icon name="trash" size={15} /> Remove</button>
      </div>
      <div className="mt-3 border-t-2 border-dashed border-[var(--border)] pt-3">
        <p className="flex items-center gap-1.5 text-[12px] font-black uppercase tracking-[0.08em] text-[#a259c6]"><Icon name="clipboardList" size={15} /> Interview preparation</p>
        <p className="mt-1 text-sm font-semibold text-[var(--dim)]">
          A prep pack for this exact role: likely questions with answers drawn from your real projects and lab work, the technical revision notes the role needs (HACCP, allergens, apparatus, micro testing, QA versus QC in this job), your story, questions to ask them, and the gaps flagged plainly.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={btnPrimary} disabled={preparing} onClick={onPrepare}>
            <Icon name="sparkles" size={15} /> {preparing ? "Preparing…" : prepDoc ? "Regenerate prep pack" : "Prepare for interview"}
          </button>
          {prepDoc && (
            <button type="button" className={btnGhost} aria-expanded={showPrep} onClick={() => setShowPrep((v) => !v)}>
              <Icon name="eye" size={15} /> {showPrep ? "Hide prep pack" : "Read prep pack"}
            </button>
          )}
        </div>
        {prepDoc && showPrep && (
          <div className="mt-3">
            {prepDoc.matchedKeywords && <p className="text-sm"><strong>Revise:</strong> {prepDoc.matchedKeywords}</p>}
            {prepDoc.gaps && <p className="mt-1 text-sm text-[var(--dim)]"><strong>Honest gaps:</strong> {prepDoc.gaps}</p>}
            <pre className="mt-2 max-h-[32rem] overflow-y-auto whitespace-pre-wrap rounded-2xl bg-[var(--surface-alt)] border-2 border-[var(--border)] p-4 text-sm leading-relaxed">{prepDoc.prepText}</pre>
            <p className="mt-1.5 text-xs text-[var(--dim)]">Also saved in the Documents tab as an interview prep pack.</p>
          </div>
        )}
      </div>
    </article>
  );
}

function AddApplicationForm({ onDone }: { onDone: (msg: string) => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  const add = useMutation({
    mutationFn: async () => await api.addApplication({ jobTitle: title.trim(), company, sourceUrl: url }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      onDone("Added to your tracker.");
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Could not add it."),
  });

  return (
    <form
      className="mt-4 card-duo p-5 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) { setError("Give the role a title."); return; }
        setError("");
        add.mutate();
      }}
    >
      <div>
        <label htmlFor="aa-title" className={labelCls}>Job title *</label>
        <input id="aa-title" className={inputCls} {...FIELDS.addApplication.jobTitle} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div>
        <label htmlFor="aa-company" className={labelCls}>Company</label>
        <input id="aa-company" className={inputCls} {...FIELDS.addApplication.company} value={company} onChange={(e) => setCompany(e.target.value)} />
      </div>
      <div>
        <label htmlFor="aa-url" className={labelCls}>Listing link</label>
        <input id="aa-url" className={inputCls} {...FIELDS.addApplication.sourceUrl} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
      </div>
      {error && <p className="text-sm font-medium">{error}</p>}
      <button type="submit" className={btnPrimary} disabled={add.isPending}>{add.isPending ? "Adding…" : "Add to tracker"}</button>
    </form>
  );
}

/* ---------------- Documents ---------------- */

function DocumentsView() {
  const queryClient = useQueryClient();
  const docsQ = useQuery({ queryKey: ["documents"], queryFn: () => api.listDocuments({ limit: 50 }) });
  const [openId, setOpenId] = useState<number | null>(null);
  const [copied, setCopied] = useState("");
  const [downloadNote, setDownloadNote] = useState("");

  const remove = useMutation({
    mutationFn: async (id: number) => await api.deleteDocument({ id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["documents"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
  });

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
    } catch {
      setCopied("");
    }
  }

  return (
    <section className="pt-2">
      <div className="space-y-4">
        {docsQ.isPending && <p className="text-[var(--dim)]">Loading documents…</p>}
        {docsQ.data && docsQ.data.documents.length === 0 && (
          <div className="card-duo p-6 text-center sm:text-left">
            <p className="font-display text-2xl"><span className="mr-2 inline-flex align-[-3px] text-[#a259c6]" aria-hidden="true"><Icon name="fileText" size={24} /></span>No documents yet</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Pick a job in the Jobs tab and tap <strong>Create resume + cover with Muse</strong>. Each set is written
              from your saved profile for that specific role, with a match score and the honest gaps.
              Interview prep packs you generate from the Tracker land here too.
            </p>
          </div>
        )}
        {copied && <p role="status" className="rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold">Copied {copied} to clipboard.</p>}
        {downloadNote && <p role="status" className="rounded-2xl border-2 border-[#aee3ff] bg-[#ddf4ff] px-4 py-3 text-sm font-bold">{downloadNote}</p>}
        {docsQ.data?.documents.map((d) => (
          <DocCard key={d.id} doc={d} open={openId === d.id}
            onToggle={() => setOpenId(openId === d.id ? null : d.id)}
            onCopy={copy}
            onDownloaded={setDownloadNote}
            onRemove={() => remove.mutate(d.id)} />
        ))}
      </div>
    </section>
  );
}

function DocCard({ doc, open, onToggle, onCopy, onDownloaded, onRemove }: {
  doc: Doc;
  open: boolean;
  onToggle: () => void;
  onCopy: (label: string, text: string) => void;
  onDownloaded: (note: string) => void;
  onRemove: () => void;
}) {
  // Runs the save and reports back how it went, so a download tap
  // always leaves visible confirmation on the page.
  const save = async (label: string, filename: string, text: string) => {
    const how = await downloadText(filename, text);
    onDownloaded(how === "shared"
      ? `${label} handed to the share sheet — pick “Save to Files” (or an app) to keep it.`
      : `${label} download started. If no file appears, use the Copy button next to it — the text is identical.`);
  };
  const safeName = `${doc.jobTitle || "role"}-${doc.company || "application"}`.replace(/[^\w-]+/g, "-").slice(0, 60);
  if (doc.kind === "interview_prep") {
    return (
      <article className="card-duo card-duo-hover p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-xl leading-tight">{doc.jobTitle}</h3>
            <p className="text-sm text-[var(--dim)]">{[doc.company, fmtDate(doc.createdAt)].filter(Boolean).join(" · ")}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-[#ce82ff] px-3.5 py-2 text-sm font-black text-white shadow-[0_3px_0_#a259c6]">
            <Icon name="clipboardList" size={16} /> Interview prep
          </span>
        </div>
        {doc.matchedKeywords && <p className="mt-2 text-sm"><strong>Revise:</strong> {doc.matchedKeywords}</p>}
        {doc.gaps && <p className="mt-1 text-sm text-[var(--dim)]"><strong>Honest gaps:</strong> {doc.gaps}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={btnGhost} aria-expanded={open} onClick={onToggle}>{open ? "Hide prep pack" : "Read prep pack"}</button>
          <button type="button" className={btnGhost} onClick={() => onCopy(`interview prep pack for ${doc.jobTitle}`, doc.prepText)}><Icon name="copy" size={15} /> Copy prep pack</button>
          <button type="button" className={btnGhost} onClick={() => { void save(`Interview prep pack for ${doc.jobTitle}`, `${safeName}-interview-prep.txt`, doc.prepText); }}><Icon name="download" size={15} /> Download prep pack</button>
          <button type="button" className={btnGhost} aria-label={`Delete interview prep pack for ${doc.jobTitle}`} onClick={onRemove}><Icon name="trash" size={15} /> Delete</button>
        </div>
        {open && (
          <div className="mt-4">
            <pre className="whitespace-pre-wrap rounded-2xl bg-[var(--surface-alt)] border-2 border-[var(--border)] p-4 text-sm leading-relaxed">{doc.prepText}</pre>
          </div>
        )}
      </article>
    );
  }
  return (
    <article className="card-duo card-duo-hover p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl leading-tight">{doc.jobTitle}</h3>
          <p className="text-sm text-[var(--dim)]">{[doc.company, fmtDate(doc.createdAt)].filter(Boolean).join(" · ")}</p>
        </div>
        {doc.matchScore != null && (
          <span className="shrink-0 rounded-2xl bg-[#58cc02] px-3.5 py-2 text-sm font-black text-white shadow-[0_3px_0_#46a302]">
            {Math.round(doc.matchScore)} / 100 match
          </span>
        )}
      </div>
      {doc.matchedKeywords && <p className="mt-2 text-sm"><strong>Matched:</strong> {doc.matchedKeywords}</p>}
      {doc.gaps && <p className="mt-1 text-sm text-[var(--dim)]"><strong>Honest gaps:</strong> {doc.gaps}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={btnGhost} aria-expanded={open} onClick={onToggle}><Icon name="eye" size={15} /> {open ? "Hide documents" : "Read documents"}</button>
        <button type="button" className={btnGhost} onClick={() => onCopy(`resume for ${doc.jobTitle}`, doc.resumeText)}><Icon name="copy" size={15} /> Copy resume</button>
        <button type="button" className={btnGhost} onClick={() => onCopy(`cover letter for ${doc.jobTitle}`, doc.coverLetterText)}><Icon name="copy" size={15} /> Copy cover letter</button>
        <button type="button" className={btnGhost} onClick={() => { void save(`Resume for ${doc.jobTitle}`, `${safeName}-resume.txt`, doc.resumeText); }}><Icon name="download" size={15} /> Download resume</button>
        <button type="button" className={btnGhost} onClick={() => { void save(`Cover letter for ${doc.jobTitle}`, `${safeName}-cover-letter.txt`, doc.coverLetterText); }}><Icon name="download" size={15} /> Download cover letter</button>
        <button type="button" className={btnGhost} aria-label={`Delete documents for ${doc.jobTitle}`} onClick={onRemove}><Icon name="trash" size={15} /> Delete</button>
      </div>
      {open && (
        <div className="mt-4 space-y-4">
          <div>
            <h4 className="font-display text-base">Resume</h4>
            <pre className="mt-1 whitespace-pre-wrap rounded-2xl bg-[var(--surface-alt)] border-2 border-[var(--border)] p-4 text-sm leading-relaxed">{doc.resumeText}</pre>
          </div>
          <div>
            <h4 className="font-display text-base">Cover letter</h4>
            <pre className="mt-1 whitespace-pre-wrap rounded-2xl bg-[var(--surface-alt)] border-2 border-[var(--border)] p-4 text-sm leading-relaxed">{doc.coverLetterText}</pre>
          </div>
        </div>
      )}
    </article>
  );
}
