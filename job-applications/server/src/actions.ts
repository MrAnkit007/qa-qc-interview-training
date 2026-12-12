import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";
import { Privileged } from "@space/privileged";

const profileShape = z.object({
  fullName: z.string().max(200),
  email: z.string().max(200),
  phone: z.string().max(60),
  location: z.string().max(200),
  headline: z.string().max(300),
  summary: z.string().max(4000),
  education: z.string().max(6000),
  experience: z.string().max(10000),
  skills: z.string().max(4000),
  certifications: z.string().max(3000),
  languages: z.string().max(1000),
  linkedinUrl: z.string().max(500),
  portfolioUrl: z.string().max(500),
  targetRoles: z.string().max(1000),
  targetLocations: z.string().max(1000),
  industryFocus: z.string().max(2000),
  excludedIndustries: z.string().max(2000),
  referees: z.string().max(4000),
});

const emptyProfile = {
  fullName: "", email: "", phone: "", location: "", headline: "", summary: "",
  education: "", experience: "", skills: "", certifications: "", languages: "",
  linkedinUrl: "", portfolioUrl: "", targetRoles: "", targetLocations: "",
  industryFocus: "", excludedIndustries: "", referees: "",
};

export const DEFAULT_INDUSTRY_FOCUS =
  "Brewery & brewing, bakery, biscuits & cookies, juice & beverages, snack foods, confectionery, plant-based foods, cereal & grains, preserves, sauces & condiments, dairy & dairy alternatives, frozen vegetarian foods";
export const DEFAULT_EXCLUDED_INDUSTRIES =
  "Meat, beef, chicken, pork, lamb, fish, seafood, poultry, abattoir, slaughter, meat processing, butchery, smallgoods, bacon, ham, salami, livestock";

const MEAT_KEYWORDS = [
  "meat", "beef", "chicken", "pork", "lamb", "fish", "seafood", "poultry",
  "abattoir", "slaughter", "butcher", "butchery", "bacon", "smallgoods",
  "salami", "pepperoni", "livestock", "red meat", "meat processing",
  "meatworks", "poultry processing", "fish processing", "seafood processing",
  "jerky", "cultured meat", "cell-cultured", "jack link", "primo foods",
  "inghams", "baiada", "tyson", "jbs", "tassal", "huon aquaculture",
  // Fast-food chains whose business is meat — a Jora row for one of these
  // slipped through on an empty company field because the check only saw a
  // generic title ("QA Technologist") and a truncated snippet. The company
  // name itself is the meat signal, so the chains are keywords too.
  "kfc", "hungry jack", "red rooster", "mcdonald", "schnitz", "nando",
  "oporto", "chicken treat", "grill'd", "hellers",
];

const VEG_FRIENDLY_TERMS = [
  "brewery", "brewing", "bakery", "biscuit", "cookie", "juice", "beverage",
  "plant-based", "plant based", "vegetarian", "confectionery", "snack",
  "cereal", "sauce", "preserve",
];

function isMeatRelated(text: string, extraExcluded: string = ""): boolean {
  const hay = text.toLowerCase();
  const extra = extraExcluded
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 3);
  const all = [...MEAT_KEYWORDS, ...extra];
  return all.some((kw) => {
    // word-boundary-ish check for short words to avoid false hits (e.g. "ham" inside "hamilton")
    if (kw.length <= 3) return new RegExp(`\\b${kw}\\b`, "i").test(hay);
    return hay.includes(kw);
  });
}

/* ---- Expanded search phrases (fix 1) ---- */
export const EXTRA_SEARCH_PHRASES = [
  "quality control officer", "quality assurance officer", "food scientist",
  "food safety auditor", "food safety coordinator", "FSQ technologist",
  "sensory scientist", "product development technologist",
  "microbiology analyst food", "laboratory technician food",
  // Formulator family (5 Dec 2026): BioMar's "R4559 Junior Formulator
  // (Product Control)" (SEEK 96211900, Wesley Vale TAS) was never
  // retrieved because no phrase asked SEEK/Indeed for formulators —
  // the ad itself is a food-science role (formulations, quality checks,
  // regulatory documentation, lab support). "feed technologist" and
  // "product control" are the same role family in feed / food
  // manufacturing's own words, and "formulation technologist" is the
  // NPD bench role — all genuine food-role terms, added the same way.
  "formulator", "feed technologist", "product control",
  "formulation technologist",
];
/* Internship search phrases (11 Dec 2026): folded into the SAME phrase
   list every fetch pass uses, so the daily chunked fetch searches for
   internships through the identical JobSpy / LinkedIn / Adzuna
   machinery, relevance gate, vegetarian classification, general-lab
   exclusion and dedupe as ordinary jobs — no separate schedule. They
   sit at the end of the list, so they form the last phrase chunk(s)
   of the existing cycle. */
export const INTERNSHIP_SEARCH_PHRASES = [
  "food science intern", "food technology intern", "quality assurance intern",
  "quality control intern", "food safety intern", "food technologist intern",
];
export const DEFAULT_TARGET_ROLES = ["QA/QC Officer","Food Technologist","Regulatory Affairs","R&D / NPD Technologist","Food Safety Officer","Food Analyst"];
export function getSearchPhrases(profileRolesRaw: string): string[] {
  const fromProfile = (profileRolesRaw||"").split(",").map(s=>s.trim()).filter(Boolean);
  const base = fromProfile.length ? fromProfile : [...DEFAULT_TARGET_ROLES];
  const out: string[] = []; const seen = new Set<string>();
  for (const ph of [...base, ...DEFAULT_TARGET_ROLES, ...EXTRA_SEARCH_PHRASES, ...INTERNSHIP_SEARCH_PHRASES]) {
    const k = ph.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(ph); }
  }
  return out;
}
/* ---- Duty anchors & duty-match score (fixes 2 & 3) ---- */
export const DUTY_CATEGORIES: {key:string; label:string; terms:string[]}[] = [
  {key:"haccp_fsanz", label:"HACCP / FSANZ", terms:["haccp","fsanz","food standards code","food safety plan"]},
  {key:"sampling_testing", label:"Sampling & testing", terms:["sampling","sample testing","laboratory testing","quality testing","swab","retention sample"]},
  {key:"sensory", label:"Sensory", terms:["sensory"]},
  {key:"shelf_life", label:"Shelf-life", terms:["shelf-life","shelf life","shelf_life"]},
  {key:"npd_formulation", label:"NPD / formulation", terms:["new product development","npd","formulation","product development trial","bench trial"]},
  {key:"microbiology", label:"Microbiology", terms:["microbiolog","microbial","pathogen","listeria","salmonella","coliform","total plate count"]},
  {key:"documentation_audits", label:"Documentation & audits", terms:["documentation","audit","gmp","good manufacturing practice","record keeping","food safety audit"]},
  {key:"calibration_retention", label:"Calibration / retention", terms:["calibration","calibrat","retention sample","retention samples"]},
];
export function dutyMatch(text: string): {score:number; label:string; matched:string[]} {
  const hay = (text||"").toLowerCase();
  const matched: string[] = [];
  for (const c of DUTY_CATEGORIES) { if (c.terms.some(term=>hay.includes(term))) matched.push(c.label); }
  const score = matched.length;
  const label = score===0 ? "No duty match" : score<=2 ? "Low duty match" : score<=4 ? "Moderate duty match" : "Strong duty match";
  return {score, label, matched};
}

/* ---- VETASSESS relevance for Food Technologist 234212 (11 Dec 2026) ----
   User-supplied VETASSESS position (researched 11 Dec 2026): Group A
   needs 1 year of paid, post-qualification, highly relevant work at
   20+ hrs/week in the last 5 years. The decisive rule: "Employment in
   line quality control/assurance in food production WITHOUT oversight
   of setting standards for production, packaging or development will
   not be considered as highly relevant." So relevance is DUTIES-based,
   not title-only:

   - ELIGIBLE titles (the occupation family itself): Food Technologist,
     Food Scientist, NPD / Product Development Technologist.
   - BORDERLINE titles (QA Officer, QC Officer/Analyst, Food Safety
     Officer/Technician, QA Manager and close variants): they count
     ONLY when the ad evidences standard-setting duties — developing /
     monitoring QC procedures and safety standards, writing or reviewing
     specifications, setting acceptance criteria, HACCP / Food Safety
     Plan authorship or ownership, method / SOP development and
     validation, shelf-life / packaging decisions, NPD trials,
     supervising technicians. Routine line checking, sampling, label
     checks and following set procedures ALONE score as likely NOT
     VETASSESS-relevant and are flagged as such.
   - UNLIKELY titles (usually not eligible alone): Regulatory Affairs,
     Production Supervisor, Laboratory Technician / Assistant (routine
     testing, Skill Level 2).

   Any other title falls back to the duties evidence alone: standard-
   setting duties in the ad make it borderline; none make it unlikely.
   The indicator is read-time only (like the duty-match score) — it
   changes no gate, filter or stored row. Checkable without storing
   via the testVetassess action. */
const VETASSESS_ELIGIBLE_TITLE_RE = /\b(food technologist|food scientist|npd|product development technologist|development technologist|food product technologist)\b/i;
const VETASSESS_BORDERLINE_TITLE_RE = /\b(qa|qc|quality assurance|quality control|quality)\s+(officer|analyst|manager|technician|coordinator)\b|\bfood safety\s+(officer|technician|coordinator)\b|\bqa\/qc\b/i;
const VETASSESS_UNLIKELY_TITLE_RE = /\bregulatory\b|\bproduction supervisor\b|\blaboratory (technician|assistant|analyst)\b|\blab (technician|assistant)\b/i;

/* Standard-setting duties: each pattern pairs a duty VETASSESS counts
   (oversight of setting standards) with the label shown on the card.
   Patterns require a building/owning verb tied to a standards object —
   merely FOLLOWING a procedure or plan never matches. */
const STANDARD_SETTING_DUTIES: { re: RegExp; label: string }[] = [
  { re: /\b(develop|develops|developing|design|designing|implement|implementing|establish|establishing|create|creating|build|building)\w*\b[^.\n]{0,60}?\b(qc|q&fs|qfs|quality control|quality assurance|quality|food safety)\s+(procedures?|systems?|standards?|programs?|plans?)\b/i, label: "Developing QC procedures / safety standards" },
  { re: /\b(monitor|monitoring|maintain|maintaining|review|reviewing|improve|improving|oversee|overseeing)\w*\b[^.\n]{0,60}?\b(qc|q&fs|qfs|quality control|quality assurance|food safety)\s+(procedures?|standards?|systems?)\b/i, label: "Monitoring QC procedures / safety standards" },
  { re: /\b(writ|draft|prepar|review|develop|updat|maintain)\w*\b[^.\n]{0,60}?\bspecifications?\b/i, label: "Writing / reviewing specifications" },
  { re: /\b(set|setting|establish|establishing|determin)\w*\b[^.\n]{0,40}?\bacceptance criteria\b|\bacceptance criteria\b[^.\n]{0,40}?\b(set|established|defined)\b/i, label: "Setting acceptance criteria" },
  { re: /\b(develop|develops|developing|design|designing|implement|implementing|author|authoring|own|owning|manag\w+|maintain|maintaining|review|reviewing)\b[^.\n]{0,60}?\b(haccp|food safety)\s+(plan|program|programme|system)\b/i, label: "HACCP / Food Safety Plan authorship or ownership" },
  { re: /\b(develop|develops|developing|validat\w+|writ\w+|draft\w*|design\w+)\b[^.\n]{0,60}?\b(sops?|standard operating procedures?|test methods?|analytical methods?|methods?)\b|\bmethod validation\b|\bvalidate\w*\s+(test\s+)?methods?\b/i, label: "Method / SOP development & validation" },
  { re: /\bshelf[- ]life\s+(studies|study|testing|determination|assessment|validation|evaluation)\b|\bdetermin\w+\b[^.\n]{0,40}?\bshelf[- ]life\b|\bpackaging\s+(development|selection|specifications?|decisions?)\b/i, label: "Shelf-life / packaging decisions" },
  { re: /\b(npd|new product development|product development)\s+(trials?|projects?)\b|\b(conduct|run|lead|coordinat)\w*\b[^.\n]{0,40}?\b(factory|production|bench|npd|product)\s+trials?\b/i, label: "NPD / product trials" },
  { re: /\bsupervis\w+\b[^.\n]{0,50}?\b(technicians?|laboratory staff|lab staff|team|staff)\b|\bmentor\w*\b[^.\n]{0,30}?\btechnicians?\b/i, label: "Supervising technicians" },
];
const ROUTINE_DUTY_RE = /\b(sampling|sample collection|line checks?|label checks?|production[- ]line checks?|routine testing|follow\w*\s+(set\s+|established\s+)?procedures?|work\w*\s+to\s+(set\s+)?procedures?)\b/i;

export type VetassessTier = "eligible" | "borderline" | "unlikely";
export function vetassessRelevance(title: string, text: string): { tier: VetassessTier; label: string; duties: string[]; evidenced: boolean; note: string } {
  const hay = text ?? "";
  const duties: string[] = [];
  for (const d of STANDARD_SETTING_DUTIES) {
    if (d.re.test(hay) && !duties.includes(d.label)) duties.push(d.label);
  }
  const evidenced = duties.length > 0;
  const routineOnly = !evidenced && ROUTINE_DUTY_RE.test(hay);
  const t = title ?? "";
  if (VETASSESS_ELIGIBLE_TITLE_RE.test(t)) {
    return {
      tier: "eligible",
      label: "Eligible",
      duties,
      evidenced,
      note: "Food Technologist family title — the occupation VETASSESS assesses for 234212. Still needs 1 year paid, post-qualification work at 20+ hrs/week.",
    };
  }
  if (VETASSESS_UNLIKELY_TITLE_RE.test(t)) {
    return {
      tier: "unlikely",
      label: "Unlikely",
      duties,
      evidenced,
      note: "This title family is usually not eligible alone for Food Technologist 234212 (regulatory / production supervision / routine lab testing is a different skill level), even in a food business.",
    };
  }
  if (VETASSESS_BORDERLINE_TITLE_RE.test(t)) {
    if (evidenced) {
      return {
        tier: "borderline",
        label: "Borderline — standard-setting duties in ad",
        duties,
        evidenced,
        note: "QA/QC and food-safety roles count toward 234212 only with oversight of setting standards — this ad evidences that, so the role can build toward a positive assessment.",
      };
    }
    return {
      tier: "borderline",
      label: "Borderline — needs standard-setting duties",
      duties,
      evidenced,
      note: routineOnly
        ? "This ad shows routine line duties only (sampling, checks, following set procedures). VETASSESS: line QA/QC without oversight of setting standards is NOT highly relevant — likely would not count."
        : "QA/QC and food-safety roles count toward 234212 only with oversight of setting standards, and this ad does not evidence any — likely would not count as highly relevant.",
    };
  }
  if (evidenced) {
    return {
      tier: "borderline",
      label: "Borderline — standard-setting duties in ad",
      duties,
      evidenced,
      note: "The title is outside the named 234212 families, but the ad evidences standard-setting duties, which is what VETASSESS weighs — treat as borderline.",
    };
  }
  return {
    tier: "unlikely",
    label: "Unlikely",
    duties,
    evidenced,
    note: routineOnly
      ? "No standard-setting duties in this ad — routine checking / sampling / following set procedures alone is not highly relevant for 234212."
      : "No standard-setting duties evidenced in this ad, and the title is outside the Food Technologist family — unlikely to count toward 234212.",
  };
}
export function hasFoodDutyAnchor(text: string): boolean {
  const hay = (text||"").toLowerCase();
  if (!hay) return false;
  const anchors = ["haccp","fsanz","food standards code","food safety","food quality","sensory","shelf-life","shelf life","formulation","microbiolog"];
  if (anchors.some(a=>hay.includes(a))) return true;
  if (hay.includes("npd") && (hay.includes("food")||hay.includes("product"))) return true;
  if (hay.includes("gmp") && (hay.includes("food")||hay.includes("manufacturing")||hay.includes("production"))) return true;
  return false;
}
/* Food-SPECIFIC anchor (11 Dec 2026): the ad is about food work itself —
   food safety / food microbiology / food testing in a food business —
   not merely microbiology, sampling or documentation duties in some
   other industry. "Food and Drug Administration" is stripped first: a
   biotech ad citing the FDA is not a food ad. */
export function hasFoodSpecificAnchor(text: string): boolean {
  const hay = (text||"").toLowerCase().replace(/food and drug administration/g, " ");
  if (!hay) return false;
  const terms = ["food safety","food microbiolog","food testing","food quality","food standards","food hygiene","food manufacturing","food production","food processing","food samples","food products","food industry","food business","food laboratory","fsanz","haccp"];
  if (terms.some(a=>hay.includes(a))) return true;
  if (/\bfood\b/.test(hay) && /\b(microbiolog|testing|manufacturing|production|processing|safety|quality|laboratory)\b/.test(hay)) return true;
  // Food-sector words in a testing / lab context are food-specific too:
  // a dairy laboratory assistant's ad may say "dairy" and "milk" on
  // every line without ever using the word "food".
  if (/\b(dairy|dairies|milk|bakery|brewing|brewery|beverage|confectionery|winery|cheese|yoghurt|yogurt)\b/.test(hay) && /\b(microbiolog|testing|laboratory|lab|quality|safety|manufacturing|production|processing)\b/.test(hay)) return true;
  return false;
}
/* Generic lab titles (11 Dec 2026): Laboratory Technician / Assistant /
   Analyst, QC Lab Technician, microbiology roles and similar — titles
   that exist in every industry, so the title alone says nothing about
   food. They pass the relevance gate only for a food employer or a
   food-specific ad (see isRelevantJob gate 2). */
const GENERIC_LAB_TITLE = /\b(laboratory|lab)\s+(technician|assistant|analyst|scientist|officer|technologist|chemist|coordinator|supervisor|manager)\b/i;
export function isGenericLabTitle(title: string): boolean {
  if (GENERIC_LAB_TITLE.test(title)) return true;
  if (/\bqc\s+lab\b/i.test(title)) return true;
  if (/\bmicrobiolog(ist|y\s+(technician|analyst|officer|scientist|technologist))\b/i.test(title)) return true;
  return false;
}
/* ---- Known meat employers (vegetarian layer 1) — verified 4 Dec 2026 ----
   JBS Australia, Teys Australia, Thomas Foods International, NH Foods,
   Midfield, Fletcher International, Bindaree, Kilcoy Pastoral and
   Australian Country Choice are named as meat processors in IBISWorld
   Meat Processing coverage and Beef Central Top-100 reporting
   (https://www.ibisworld.com/australia/industry/meat-processing/90/ ,
   https://www.beefcentral.com/processing/red-meat-processors-feature-prominently-among-australias-top-100-food-companies/);
   Devro is a collagen sausage-casing maker for meat products;
   Primo, Inghams, Baiada, Tassal, Huon were already company keywords in
   MEAT_KEYWORDS. Only actual meat/poultry/seafood processors — not
   retailers that merely sell meat. */
export const KNOWN_MEAT_EMPLOYERS = [
  "jbs","teys","thomas foods","nh foods","bindaree","kilcoy pastoral","kilcoy global foods",
  "australian country choice","midfield","fletcher international","devro","primo","inghams","baiada",
  "tassal","huon aquaculture","huon","australian lamb","harvey beef","sanger australia",
  "australian agricultural company","aaco","rivalea","sunpork","diamond valley pork","big river pork",
  "kb seafood","kb seafoods","australian salmon","tassal operations",
];
export function isKnownMeatEmployer(company: string): boolean {
  const c = (company||"").toLowerCase();
  if (!c) return false;
  return KNOWN_MEAT_EMPLOYERS.some(k=>c.includes(k));
}
export function normalizeCompanyKey(company: string): string {
  return (company||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
}
export const VEG_BLOCKLIST_KEY = "veg_blocklist";
export const COMPANY_MEAT_CACHE_KEY = "company_meat_cache";
export type CompanyMeatCache = Record<string, {isMeat:boolean; source:string}>;
/* ---- Verified vegetarian-friendly employers (11 Dec 2026 correction) ----
   One Harvest is a fresh-cut salad and vegetable company, yet its rows
   were meat-flagged: one ad's text trips generic meat keywords and the
   per-company cache (keyed on the placeholder company "Private
   Advertiser" for the SEEK row whose ad names OneHarvest throughout)
   carried a meat classification from an earlier ad. A verified
   fresh-produce employer overrides every meat signal — matched on the
   stored company name OR on the employer named in the ad text, so a
   "Private Advertiser" row whose ad is OneHarvest's classifies
   correctly too. */
export const KNOWN_VEG_FRIENDLY_EMPLOYERS = ["one harvest", "oneharvest"];
export function isKnownVegFriendlyEmployer(company: string, text?: string): boolean {
  const c = (company||"").toLowerCase();
  if (KNOWN_VEG_FRIENDLY_EMPLOYERS.some(k=>c.includes(k))) return true;
  if (text) {
    const t = text.toLowerCase();
    if (KNOWN_VEG_FRIENDLY_EMPLOYERS.some(k=>t.includes(k))) return true;
  }
  return false;
}
/* ---- General-lab / biotech exclusion (11 Dec 2026) ----
   Companies whose business is general analytical testing, pharma /
   biotech manufacturing, or clinical / cell-gene therapy are NOT food
   science and are excluded from the fetch entirely (unlike vegetarian,
   which is filter-only). Curated list seeded with Eurofins (general
   analytical testing lab) and Cell Therapies (cell & gene therapy
   manufacturer), per the user's 11 Dec 2026 correction. Genuine food
   testing labs that do food work stay in scope — SGS is explicitly
   never excluded. Classifications cache per company in the same style
   as the meat cache (COMPANY_LAB_CACHE_KEY). */
export const KNOWN_GENERAL_LAB_COMPANIES = ["eurofins", "cell therapies"];
export const COMPANY_LAB_CACHE_KEY = "company_lab_cache";
export type CompanyLabCache = Record<string, {excluded:boolean; source:string}>;
export function isKnownGeneralLabEmployer(company: string): boolean {
  const c = (company||"").toLowerCase();
  if (!c) return false;
  return KNOWN_GENERAL_LAB_COMPANIES.some(k=>c.includes(k));
}
/* Classifies an employer as an excluded general lab / biotech from the
   company name and the ad's own words. The curated list always wins.
   Text signals alone never exclude when the ad is food-specific (a
   food testing lab doing food work stays in scope), and SGS is never
   excluded. */
export function classifyGeneralLab(company: string, text: string): { excluded: boolean; reason: string } {
  const c = (company||"").toLowerCase();
  if (/\bsgs\b/.test(c)) return { excluded: false, reason: "" };
  if (isKnownGeneralLabEmployer(company)) return { excluded: true, reason: "on the curated general-lab / biotech exclusion list" };
  const hay = `${company} ${text}`.toLowerCase();
  const signals: { re: RegExp; reason: string }[] = [
    { re: /cell (and gene )?therap/, reason: "cell / gene therapy business described in the ad" },
    { re: /gene therap/, reason: "cell / gene therapy business described in the ad" },
    { re: /viral vector|car-t|stem cell therap/, reason: "cell / gene therapy business described in the ad" },
    { re: /biopharmaceutical (manufacturing|manufacturer)/, reason: "biopharmaceutical manufacturing described in the ad" },
    { re: /general analytical testing/, reason: "general analytical testing business described in the ad" },
  ];
  for (const s of signals) {
    if (s.re.test(hay)) {
      if (hasFoodSpecificAnchor(text)) return { excluded: false, reason: "" };
      return { excluded: true, reason: s.reason };
    }
  }
  return { excluded: false, reason: "" };
}
export function isMeatJob(company: string, text: string, extraExcluded: string, cache: CompanyMeatCache, blocklist: string[]): boolean {
  // A verified vegetarian-friendly employer (One Harvest — fresh-cut
  // salads & vegetables) is never meat, whatever its ad text or an
  // earlier cached classification says.
  if (isKnownVegFriendlyEmployer(company, text)) return false;
  const ck = normalizeCompanyKey(company);
  if (ck && blocklist.some(b=>normalizeCompanyKey(b)===ck)) return true;
  if (isKnownMeatEmployer(company)) return true;
  if (ck && cache[ck]?.isMeat) return true;
  // JD keyword fallback (layer 3) — includes carcass/boning terms
  const extraText = `${text} carcass boning`;
  // Use keyword check on real text only; carcass/boning checked separately
  if (isMeatRelated(text, extraExcluded)) return true;
  const hay = (text||"").toLowerCase();
  if (/\b(carcass|boning room|boning|abattoir|slaughter)\b/.test(hay)) return true;
  void extraText;
  return false;
}

type ExperienceLevel = "entry" | "experienced";

// Sentences that describe the COMPANY's history — "we have been working
// to deliver the best value to patients for more than 60 years"
// (AstraZeneca's own ad), "backed by SGS's global legacy of over 140
// years" — state how long the EMPLOYER has existed, never what the
// candidate must bring. The years-based checks below run on a copy of
// the listing text with those sentences removed, so a company's age can
// never be misread as a required-years figure (verified live 4 Dec
// 2026: the AstraZeneca row claimed "60+ years experience mentioned in
// listing" purely from its company-history sentence).
function stripCompanyHistorySentences(hay: string): string {
  const segments = hay.split(/(?<=[.!?])\s+|\n+/);
  const kept = segments.filter((seg) => {
    if (!/\b\d+\+?\s*(?:years?|yrs?)\b/.test(seg)) return true;
    if (/\b(founded|established|heritage|legacy|history|anniversary|celebrat\w+|spanning)\b/.test(seg)) return false;
    if (/\bfor\s+(?:more than|over|the past|the last)\s+\d/.test(seg) && /\b(we|our|company|business|organisation|organization)\b/.test(seg)) return false;
    if (/\b(?:we|the company|our company)\b[^.]{0,60}?\b(?:has|have) been\b/.test(seg)) return false;
    if (/\b\d+\+?\s*years?\s+(?:of\s+)?(?:history|heritage|innovation|excellence|leadership|service)\b/.test(seg)) return false;
    if (/\b(?:with|bringing|boasting|offering)\s+(?:over\s+|more than\s+)?\d+\+?\s*years?\s+of\s+experience\b/.test(seg)) return false;
    if (/\bsince\s+\d{4}\b/.test(seg)) return false;
    return true;
  });
  return kept.join(" ");
}

function classifyExperienceLevel(title: string, snippet: string): { level: ExperienceLevel; reason: string } {
  const hay = `${title} ${snippet}`.toLowerCase();
  // Years-of-experience checks run on the history-stripped copy only;
  // every other signal reads the full text as before.
  const hayYears = stripCompanyHistorySentences(hay);
  const titleLower = title.toLowerCase();

  // A stated range of years ("2-3 years experience", "2–3 yrs in QA") is an
  // unambiguous experience requirement — it must win over soft phrases like
  // "training provided" that also appear in ads for experienced hires.
  const rangeYears = hayYears.match(/\b([2-9]\d*)\s*[-–—]\s*\d+\s*(?:years?|yrs?)\b[^.]{0,60}?\b(experience|in|within|background)\b/)
    || hayYears.match(/\bexperience\b[^.]{0,40}?\b([2-9]\d*)\s*[-–—]\s*\d+\s*(?:years?|yrs?)\b/);
  if (rangeYears && rangeYears[1]) {
    return { level: "experienced", reason: `${rangeYears[1]}+ years experience mentioned in listing` };
  }

  // Explicit entry-level signals — these win even if the ad also says "some experience preferred"
  if (/\b(entry[\s-]?level|no experience (required|needed|necessary|essential)|no prior experience|experience not required|experience not essential|training provided|full training provided|new graduate|recent graduate)\b/.test(hay)) {
    return { level: "entry", reason: "Listed as entry level — no experience needed" };
  }
  if (/\b(junior|trainee|cadet)\b/.test(titleLower)) {
    return { level: "entry", reason: "Junior / trainee role — no experience needed" };
  }
  if (/\bgraduate\b/.test(hay) && !/\b[1-9]\d*\+?\s*years?\b/.test(hayYears)) {
    return { level: "entry", reason: "Graduate-friendly — no years of experience asked for" };
  }
  if (/\bintern(ship)?\b/.test(titleLower)) {
    return { level: "entry", reason: "Internship — no experience needed" };
  }

  // Years-of-experience patterns — strongest signal for "experienced"
  const yearsPatterns: RegExp[] = [
    /\b([1-9]\d*)\+?\s*(?:years?|yrs?)\b[^.]{0,50}?\bexperience\b/,
    /\bexperience\b[^.]{0,50}?\b([1-9]\d*)\+?\s*(?:years?|yrs?)\b/,
    /\bminimum\s+(?:of\s+)?([1-9]\d*)\+?\s*(?:years?|yrs?)\b/,
    /\b([2-9]\d*)\+?\s*years?\s+(?:of\s+)?(?:experience|in\b)/,
    /\bat least\s+([1-9]\d*)\+?\s*(?:years?|yrs?)\b/,
  ];
  for (const pat of yearsPatterns) {
    const m = hayYears.match(pat);
    if (m && m[1]) return { level: "experienced", reason: `${m[1]}+ years experience mentioned in listing` };
  }
  if (/\b1\+?\s*year\b/.test(hayYears) && /experience/.test(hayYears)) {
    return { level: "experienced", reason: "1+ year experience mentioned in listing" };
  }
  // Spelled-out years ("minimum one year experience", "at least two years",
  // "more than two years' experience is preferred" — the apostrophe form only
  // shows up once the FULL ad text is available, which is why it matters here)
  const spelledYears = hayYears.match(/\b(?:minimum|at least|minimum of|more than|over)\s+(one|two|three|four|five|six|seven|eight|nine|ten)\s+years?\b/) || hayYears.match(/\b(one|two|three|four|five)\s+years?'?\s+(?:of\s+)?(?:experience|in\b)/);
  if (spelledYears && spelledYears[1]) {
    const preferred = /\bpreferred\b[^.]{0,30}?\bnot essential\b/.test(hay) || /\bexperience\b[^.]{0,30}?\bpreferred\b/.test(hay);
    return { level: "experienced", reason: preferred ? `${spelledYears[1]} years experience preferred in listing — internships help` : `${spelledYears[1]} year(s) experience mentioned in listing` };
  }
  if (/\bexperience\b[^.]{0,40}?\bpreferred\b/.test(hay)) {
    return { level: "experienced", reason: "Experience preferred in listing — internships help" };
  }
  if (/\bat least one year\b/.test(hay)) {
    return { level: "experienced", reason: "At least one year experience mentioned in listing" };
  }
  // Generic "X years" counts only when experience / background wording
  // sits right next to the number. The old version paired ANY "N years"
  // anywhere in the ad with ANY "experience" anywhere — which is how a
  // contract length ("2 year maximum term contract") and a company's age
  // ("more than 60 years") both became fake requirements.
  for (const m of hayYears.matchAll(/\b([2-9]\d*)\+?\s*(?:years?|yrs?)\b/g)) {
    const start = m.index ?? 0;
    const window = hayYears.slice(Math.max(0, start - 60), start + m[0].length + 60);
    if (!/\b(experience|background)\b/.test(window)) continue;
    const after = hayYears.slice(start + m[0].length, start + m[0].length + 40);
    if (/\b(contract|fixed[-\s]?term|maximum term)\b/.test(after)) continue;
    if (m[1]) return { level: "experienced", reason: `${m[1]}+ years experience mentioned in listing` };
  }

  // Unquantified experience requirements — the ad asks for experience without naming years.
  // These must not fall through to entry level: "Experience in a Quality role", "You'll bring
  // hands-on … experience", "seeking an experienced …" are all real requirements.
  if (/\bexperience (in|within) (a|an|the|food|quality|fm\w*|manufacturing|retail|hospitality|commercial|similar)\b/.test(hay)) {
    return { level: "experienced", reason: "Experience in a similar role asked for in listing" };
  }
  if (/\bbring\b[^.]{0,70}?\bexperience\b/.test(hay)) {
    return { level: "experienced", reason: "Listing asks you to bring experience" };
  }
  if (/\bhands[-\s]?on\b[^.]{0,60}?\bexperience\b/.test(hay)) {
    return { level: "experienced", reason: "Hands-on experience asked for in listing" };
  }
  if (/\b(seeking|looking for|require|requires|required|need|needs|must have)\b[^.]{0,50}?\bexperienced\b/.test(hay) || /\bfor an experienced\b/.test(hay)) {
    return { level: "experienced", reason: "Experienced candidate sought in listing" };
  }
  if (/\bideally (have|bring|you)\b[^.]{0,60}?\bexperience\b/.test(hay)) {
    return { level: "experienced", reason: "Experience preferred in listing" };
  }

  if (/\b(senior|lead|principal|head of)\b/.test(titleLower)) {
    return { level: "experienced", reason: "Senior / lead title — experience expected" };
  }
  if (/\b(proven|demonstrated|previous|prior|relevant|extensive|solid|strong)\s+experience\b/.test(hay)) {
    return { level: "experienced", reason: "Proven / previous experience asked for" };
  }
  if (/\bexperience\s+(is\s+)?(required|essential|needed|a must|mandatory)\b/.test(hay)) {
    return { level: "experienced", reason: "Experience required in listing" };
  }
  if (/\bexperienced\s+(candidate|professional|technician|officer|technologist)\b/.test(hay)) {
    return { level: "experienced", reason: "Experienced candidate sought" };
  }
  if (/\b(manager|supervisor)\b/.test(titleLower) && !/\b(assistant|trainee|junior)\b/.test(titleLower)) {
    return { level: "experienced", reason: "Manager / supervisor role — experience expected" };
  }

  // No explicit experience requirement found in the listing text — treat as entry-friendly.
  // This matches the user's definition: if the ad doesn't ask for experience, you don't need it.
  return { level: "entry", reason: "No experience requirement stated in listing" };
}

function matchesExperienceFilter(
  job: { title: string; snippet: string },
  filter: string,
): boolean {
  if (!filter || filter === "all") return true;
  const { level } = classifyExperienceLevel(job.title, job.snippet);
  return level === filter;
}

/* ---------------- Internship classification (11 Dec 2026) ----------------
   A stored job counts as an internship only when its title or its
   description genuinely means an internship. All matching is on WORD
   BOUNDARIES only: "internal" must NEVER match ("internal audits" in
   an ordinary job description is not an internship), and neither may
   "international". The two surfaces are held to different strengths,
   because they carry different evidence:

   - TITLE: any of the phrases (intern, internship, vacation program,
     work placement, industrial placement, student placement) is
     enough — a board title naming one of them IS the role.
   - DESCRIPTION: the phrase must describe THIS role — an internship
     program / opportunity / position, a duration ("12-month
     internship"), "this/our internship", "an internship", hiring or
     seeking an intern, an intern who "will" do the job, or one of
     the placement / vacation-program phrases. A bare mention in a
     requirements list ("internships or industry placements will be
     highly regarded", "internships or previous employment") is the
     AD asking for the applicant's past experience, not offering an
     internship, and never classifies — that distinction is what
     keeps graduate roles (whose ads routinely praise internships as
     prior experience) out of the tab, as required: graduate roles
     are jobs, not internships.

   Used by the Internships tab (via listJobs) and by the manual
   internship fetch's store path; checkable without storing via the
   testInternshipGate action. */
export const INTERNSHIP_MATCH_PHRASES = [
  "intern", "internship", "vacation program", "work placement",
  "industrial placement", "student placement",
] as const;
const INTERNSHIP_TITLE_RE = /\b(internships?|interns?|vacation\s+program|work\s+placement|industrial\s+placement|student\s+placement)\b/i;

export function internshipMatchIn(text: string): string {
  const m = INTERNSHIP_TITLE_RE.exec(text ?? "");
  if (!m || !m[1]) return "";
  return m[1].toLowerCase().replace(/\s+/g, " ");
}

/* Description-strength patterns: each pairs the matched wording with
   the canonical phrase it evidences. Order matters only for which
   phrase is reported — any one hit classifies. */
const INTERNSHIP_DESC_PATTERNS: { re: RegExp; phrase: string }[] = [
  { re: /\binternships?\s+(program|programme|opportunit\w+|position|role|placement|vacancy|intake)\b/i, phrase: "internship" },
  { re: /\b\d+\s*[-–]?\s*(months?|weeks?|years?)\s+internships?\b/i, phrase: "internship" },
  { re: /\b(this|our)\s+internships?\b/i, phrase: "internship" },
  { re: /\ban\s+internships?\b/i, phrase: "internship" },
  { re: /\binterns?\s+(role|position|program|programme|opportunit\w+)\b/i, phrase: "intern" },
  { re: /\b(as|seeking|looking for|hiring|recruiting|employing)\s+an?\s+interns?\b/i, phrase: "intern" },
  { re: /\binterns?\s+will\b/i, phrase: "intern" },
  { re: /\bvacation\s+program\b/i, phrase: "vacation program" },
  { re: /\bwork\s+placement\b/i, phrase: "work placement" },
  { re: /\bindustrial\s+placement\b/i, phrase: "industrial placement" },
  { re: /\bstudent\s+placement\b/i, phrase: "student placement" },
];

export function internshipDescMatchIn(text: string): string {
  const hay = text ?? "";
  for (const p of INTERNSHIP_DESC_PATTERNS) {
    if (p.re.test(hay)) return p.phrase;
  }
  return "";
}

export function isInternshipListing(title: string, text: string): boolean {
  return internshipMatchIn(title) !== "" || internshipDescMatchIn(text) !== "";
}

/* ---------------- PR / citizenship internship filter (11 Dec 2026) ----
   Internships that explicitly require Australian permanent
   residency, Australian citizenship or New Zealand citizenship are
   dropped at ingest (the candidate holds a temporary visa with full
   work rights), while ads that only ask for "full working rights", "right
   to work in Australia", "Australian work rights", "unrestricted
   work rights" or "valid work rights in Australia" are FINE and must
   never match. Two independent signals exclude:

   1. Requirement phrasing in the ad's own words — a must / need /
      require construction tied to citizen(ship) or permanent
      residency ("must be an Australian citizen", "must hold
      Australian Permanent Residency / Citizenship", "you'll need
      either permanent residency or citizenship", NZ-citizen
      requirements stated the same way, "citizenship is required").
      Bare mentions never exclude: "Australian citizens and permanent
      residents are encouraged to apply" has no requirement verb and
      passes, as does every "full working rights" phrasing.
   2. A structured "Work rights" section (Prosple's shape) whose
      listed categories are ONLY Australian Citizen / Australian
      Permanent Resident / New Zealand Citizen — no student,
      graduate, working-holiday, temporary or other visa category
      anywhere in the ad. Categories are read from the short lines
      following the section heading, never from prose.

   Applied ONLY to rows that classify as internships, at ingest, in
   every internship source (the board internship phrases in
   refreshJobs + fetchInternships, Prosple, and company pages via
   storeCompanyJobRow). Ordinary jobs are never checked — the Jobs
   tab keeps showing sponsorship information as-is. Checkable
   without storing via the testPrFilter action. */
const PR_REQUIREMENT_PATTERNS: RegExp[] = [
  /\bmust\s+be\s+(?:an?\s+)?(?:australian|new zealand|nz)\s+citizens?\b/i,
  /\bmust\s+be\s+(?:an?\s+)?(?:australian\s+)?permanent\s+residents?\b/i,
  /\bmust\s+(?:hold|have)\s+(?:australian\s+)?permanent\s+residency\b/i,
  /\bmust\s+(?:hold|have)\s+(?:australian\s+)?citizenship\b/i,
  /\byou(?:'ll|\s+will)?\s+need\b[^.\n]{0,60}?\b(?:permanent\s+residency|citizenship|permanent\s+residents?)\b/i,
  /\b(?:applicants?|candidates?|you)\s+(?:must\s+)?(?:be|hold|have)\b[^.\n]{0,50}?\b(?:citizenship|permanent\s+residency)\b/i,
  /\b(?:requirement|required|requires|requiring|need|needs|needed)\b[^.\n]{0,60}?\b(?:australian\s+|new zealand\s+|nz\s+)?(?:citizenship|citizens?|permanent\s+residency|permanent\s+residents?)\b/i,
  /\b(?:citizenship|permanent\s+residency|permanent\s+resident\s+status)\b[^.\n]{0,40}?\b(?:is|are)\s+(?:a\s+)?(?:required|essential|mandatory)\b/i,
  /\b(?:must|need|require[sd]?|hold)\b[^.\n]{0,60}?\b(?:nz|new zealand)\s+citizens?\b/i,
  /\b(?:nz|new zealand)\s+citizenship\b[^.\n]{0,30}?\b(?:required|essential|needed|only)\b/i,
  /\bonly\s+(?:australian\s+|new zealand\s+|nz\s+)?citizens?\b[^.\n]{0,30}?\b(?:are\s+)?(?:eligible|may\s+apply|can\s+apply)\b/i,
  /\bcitizens?\s+only\b/i,
];

export function prRequirementIn(text: string): string {
  const hay = text ?? "";
  for (const re of PR_REQUIREMENT_PATTERNS) {
    const m = re.exec(hay);
    if (m) return m[0].replace(/\s+/g, " ").trim();
  }
  return "";
}

/* The work-rights category labels a structured section can list.
   prSide = the categories that, ALONE, shut the door (citizen / PR);
   every other label is a visa category whose presence anywhere in
   the ad keeps the row. */
const WORK_RIGHTS_CATEGORY_PATTERNS: { re: RegExp; label: string; prSide: boolean }[] = [
  { re: /australian citizens?\b/i, label: "Australian Citizen", prSide: true },
  { re: /australian permanent residents?\b/i, label: "Australian Permanent Resident", prSide: true },
  { re: /new zealand citizens?\b/i, label: "New Zealand Citizen", prSide: true },
  { re: /international student\/graduate visa/i, label: "Australia International Student/Graduate Visa", prSide: false },
  { re: /student visa/i, label: "Student Visa", prSide: false },
  { re: /working holiday/i, label: "Working Holiday Visa", prSide: false },
  { re: /temporary (?:work )?visa|temporary residents?\b/i, label: "Temporary Visa", prSide: false },
  { re: /bridging visa/i, label: "Bridging Visa", prSide: false },
  { re: /(?:australia|australian) work visa/i, label: "Australia Work Visa", prSide: false },
  { re: /partner visa|depend(?:a|e)nt visa|other visa/i, label: "Other Visa", prSide: false },
];

/* The category labels listed in the ad's "Work rights" section —
   read from the short lines (list items) that follow the heading,
   so a prose sentence that merely mentions a category never counts
   as the section listing it. */
export function workRightsCategoriesIn(text: string): string[] {
  const hay = text ?? "";
  const idx = hay.search(/work rights/i);
  if (idx < 0) return [];
  const window = hay.slice(idx, idx + 1100);
  const found: string[] = [];
  for (const line of window.split("\n")) {
    const t = line.replace(/^[\s\-*•]+/, "").trim();
    if (!t || t.length > 80) continue;
    for (const c of WORK_RIGHTS_CATEGORY_PATTERNS) {
      if (c.re.test(t) && !found.includes(c.label)) found.push(c.label);
    }
  }
  return found;
}

/* True when the ad's Work rights section lists ONLY citizen / PR
   categories AND no other visa category is named anywhere in the
   ad — the global scan is the guard against a section parse that
   missed a category the ad names elsewhere. */
export function workRightsOnlyPrOrCitizenship(text: string): boolean {
  const hay = text ?? "";
  const cats = workRightsCategoriesIn(hay);
  if (!cats.length) return false;
  const prLabels = new Set(WORK_RIGHTS_CATEGORY_PATTERNS.filter((c) => c.prSide).map((c) => c.label));
  if (!cats.every((c) => prLabels.has(c))) return false;
  for (const c of WORK_RIGHTS_CATEGORY_PATTERNS) {
    if (!c.prSide && c.re.test(hay)) return false;
  }
  return true;
}

export function prExclusionIn(text: string): { excluded: boolean; matched: string; workRightsCategories: string[] } {
  const hay = text ?? "";
  const phrase = prRequirementIn(hay);
  const cats = workRightsCategoriesIn(hay);
  if (phrase) return { excluded: true, matched: phrase, workRightsCategories: cats };
  if (workRightsOnlyPrOrCitizenship(hay)) {
    return { excluded: true, matched: `Work rights limited to ${cats.join(" / ")}`, workRightsCategories: cats };
  }
  return { excluded: false, matched: "", workRightsCategories: cats };
}

/* ---------------- Prosple internships (11 Dec 2026) ----------------
   Prosple (au.prosple.com) is the main Australian source for
   internships and graduate programs. Route (verified live 11 Dec
   2026 through the space's existing Firecrawl account — no Prosple
   account, no payment): a keyword search page
   (internships-australia?keywords=food+science&opportunity_types=2 —
   opportunity type 2 is "Internship, Clerkship or Placement"; the
   keyword search was verified to return genuine Food Science
   listings, its first hit an IMCD Australia food application intern
   whose study fields name Food Science — a guessed study_fields id
   was NOT trusted, an earlier probe with study_fields=649 returned
   banking/law) carries listing links in the shape
   /graduate-employers/<employer>/jobs-internships/<slug>, and each
   listing page carries the full ad: title, location, the ad body
   and a structured "Work rights" section the PR filter reads.
   Graduate programs (opportunity type "Graduate Job or Program")
   are skipped entirely in this pass — they are jobs, not
   internships, and the ordinary Jobs fetch remains their only
   route. Wired into the manual fetchInternships action only: the
   daily cycle's internship phrase parts already run three board
   passes each inside their budget, and sequential Firecrawl reads
   on top would not fit — the daily parts DO get the PR filter
   above, through storeStructuredRow. */
export const PROSPLE_SEARCH_URL = "https://au.prosple.com/internships-australia?keywords=food%20science&opportunity_types=2";
export const PROSPLE_MAX_LISTINGS = 6;

export function extractProspleListingLinks(markdown: string): { title: string; url: string }[] {
  const out: { title: string; url: string }[] = [];
  const seen = new Set<string>();
  const re = /\[([^\]]{3,200})\]\((https:\/\/au\.prosple\.com\/graduate-employers\/[^)\s]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(markdown ?? "")) !== null) {
    const url = (m[2] ?? "").split("#")[0] ?? "";
    if (!url.includes("/jobs-internships/")) continue;
    if (seen.has(url)) continue;
    const title = (m[1] ?? "").replace(/\s+/g, " ").trim();
    if (title.length < 5 || /^(apply|save|sign)/i.test(title)) continue;
    seen.add(url);
    out.push({ title, url });
  }
  return out;
}

/* Parses one Prosple listing page (Firecrawl markdown) into the row
   the store path needs: the H1 is the role title, the last H2 before
   it is the employer, the "Location" block follows the title, and
   the ad body runs from the title to the employer/footer furniture.
   Returns null when the page carries no readable title. */
export function parseProspleListing(markdown: string, pageUrl: string): { title: string; company: string; location: string; text: string; expired: boolean; graduate: boolean } | null {
  const raw = markdown ?? "";
  const titleMatch = /^#\s+(.+)$/m.exec(raw);
  if (!titleMatch || !titleMatch[1]) return null;
  const title = titleMatch[1].replace(/\s+/g, " ").trim();
  if (!title) return null;
  const titleIdx = titleMatch.index;
  let company = "";
  const h2s = [...raw.slice(0, titleIdx).matchAll(/^##\s+(.+)$/gm)];
  const lastH2 = h2s[h2s.length - 1];
  if (lastH2 && lastH2[1]) company = lastH2[1].replace(/\s+/g, " ").trim();
  if (!company) {
    const slug = /graduate-employers\/([^/]+)\//.exec(pageUrl)?.[1] ?? "";
    company = slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }
  const after = raw.slice(titleIdx);
  const locMatch = /\nLocation\s*\n+\s*([^\n]+)/.exec(after);
  const location = locMatch && locMatch[1] ? locMatch[1].replace(/\s+/g, " ").trim() : "";
  let body = after;
  const cut = body.search(/\n##\s+About the employer|\n!\[Prosple footer|\nCopyright\s+\d{4}/);
  if (cut > 0) body = body.slice(0, cut);
  const text = cleanJobMarkdown(body);
  const expired = /opportunity expired|this opportunity has (?:now )?closed|applications have closed/i.test(raw);
  const graduate = /graduate job or program/i.test(raw);
  return { title, company, location, text, expired, graduate };
}

function matchesLocationFilter(
  job: { title: string; company: string; location: string; snippet: string },
  filter: string,
): boolean {
  if (!filter || filter === "All") return true;
  // Match on the job's derived location only — never on the raw snippet,
  // which mentions other sites, delivery regions and ingredients and made
  // the Sydney filter match every "NSW" mention in any ad.
  const region = regionOfJob(job);
  const f = filter.toLowerCase();
  if (f === "sydney") return region === "sydney";
  if (f === "dubbo") return region === "dubbo";
  if (f === "orange") return region === "orange";
  if (f === "tasmania") return region === "tasmania";
  if (f === "regional nsw") return region === "dubbo" || region === "orange" || region === "regional";
  if (f === "regional vic") return region === "regionalVic";
  if (f === "regional qld") return region === "regionalQld";
  if (f === "act") return region === "act";
  if (f === "regional sa") return region === "regionalSa";
  if (f === "regional wa") return region === "regionalWa";
  if (f === "regional nt") return region === "regionalNt";
  // An exact stored location label (the form the discovered-location
  // filter options take — "Melbourne VIC", "Brisbane QLD", …) matches
  // the job's own label directly, wherever in Australia it is.
  if (job.location && job.location.trim().toLowerCase() === filter.trim().toLowerCase()) return true;
  // A user-added location: match its town name against the job's own
  // location label (board labels name the town verbatim), falling back
  // to a place parsed out of the job's title.
  const town = townNameOf(filter);
  if (!town) return true;
  if (job.location && mentionsTown(job.location, town)) return true;
  const fromTitle = deriveLocation(job.title, "");
  return fromTitle ? mentionsTown(fromTitle, town) : false;
}

function parseLocations(raw: string): string[] {
  const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
  const cleaned: string[] = [];
  for (const p of parts) {
    if (/open to relocation/i.test(p)) continue;
    // Expand "Tasmania (Hobart, Launceston & regional)" style entries
    if (/tasmania/i.test(p)) { cleaned.push("Tasmania"); continue; }
    cleaned.push(p.replace(/\s*\(.*\)\s*/, "").trim());
  }
  return cleaned.length ? cleaned : ["Sydney NSW", "Dubbo NSW", "Orange NSW", "Tasmania"];
}

// SANITISED EXPORT: placeholder profile only. Each person fills in their
// own profile locally in the space (My profile tab) — never commit a
// filled-in personal profile to a public repo. See profile-template.json.
const SEED_PROFILE = {
  fullName: "YOUR NAME",
  email: "your.email@example.com",
  phone: "",
  location: "[Fill in: your suburb, city and state]",
  headline: "Food Science graduate — QA/QC, food technology, regulatory affairs, R&D/NPD, food safety and food analysis",
  summary: "[Fill in: your professional summary]",
  education: "[Fill in: your degree, university, years, GPA and standout subjects/results]",
  experience: "[Fill in: your work experience, internships and lab/research experience]",
  skills: "[Fill in: your technical and laboratory skills]",
  certifications: "[Fill in: your certifications and licences]",
  languages: "",
  linkedinUrl: "",
  portfolioUrl: "",
  targetRoles: "QA/QC Officer, Food Technologist, Regulatory Affairs, R&D / NPD Technologist, Food Safety Officer, Food Analyst",
  targetLocations: "[Fill in: your target locations, e.g. Sydney NSW, open to relocation]",
  industryFocus: DEFAULT_INDUSTRY_FOCUS,
  excludedIndustries: DEFAULT_EXCLUDED_INDUSTRIES,
  referees: "[Fill in: referee name, title, organisation, email and phone — keep private, never publish]",
};

async function loadProfile(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.profiles).where(eq(schema.profiles.id, 1)).limit(1);
  return rows[0] ?? null;
}

type ProfileRow = typeof schema.profiles.$inferSelect;

function profileToText(profile: ProfileRow): string {
  return [
    `Name: ${profile.fullName}`, `Email: ${profile.email}`, `Phone: ${profile.phone}`,
    `Location: ${profile.location}`, `Headline: ${profile.headline}`,
    `Summary: ${profile.summary}`, `Education: ${profile.education}`,
    `Experience: ${profile.experience}`, `Skills: ${profile.skills}`,
    `Certifications: ${profile.certifications}`, `Languages: ${profile.languages}`,
    `LinkedIn: ${profile.linkedinUrl}`, `Portfolio: ${profile.portfolioUrl}`,
    `Target locations: ${profile.targetLocations}`,
    `Industry focus (vegetarian-friendly only): ${profile.industryFocus}`,
    `Excluded industries: ${profile.excludedIndustries}`,
    `Referees: ${profile.referees}`,
  ].join("\n");
}

/* ---------------- Posting dates & ordering ----------------
   "Recent jobs on top" needs a real posting date, not fetch order. JobSpy
   rows carry the board's own date_posted; web-search rows carry an ISO
   published_at or a relative hint ("2 days ago"). Both are normalised to
   posted_at here. Anything unparseable stays null and sorts by fetch time —
   a date is never invented. */

function parsePostedDate(publishedAt: string | null, hint: string | null, now: Date): Date | null {
  if (publishedAt) {
    const d = new Date(publishedAt);
    if (!Number.isNaN(d.getTime()) && d.getTime() <= now.getTime() + 86400000) return d;
  }
  const h = (hint ?? "").trim();
  if (!h) return null;
  const rel = h.match(/(\d+)\s*(hour|day|week|month)s?\s*ago/i);
  if (rel && rel[1] && rel[2]) {
    const n = Number(rel[1]);
    const unitMs = { hour: 3600000, day: 86400000, week: 604800000, month: 2592000000 }[rel[2].toLowerCase()] ?? 0;
    if (unitMs) return new Date(now.getTime() - n * unitMs);
  }
  if (/\b(today|just now|hours? ago)\b/i.test(h) && !/\d/.test(h)) return now;
  if (/\byesterday\b/i.test(h)) return new Date(now.getTime() - 86400000);
  const abs = new Date(h.replace(/^(posted|listed|date posted)[:\s]*/i, ""));
  if (!Number.isNaN(abs.getTime()) && abs.getTime() <= now.getTime() + 86400000 && abs.getTime() > now.getTime() - 366 * 86400000) return abs;
  return null;
}

/* Sydney calendar maths for every date the user reads. The server
   runs in UTC, so a bare toLocaleDateString / elapsed-ms age rendered
   the UTC day and a UTC-based age side by side — the General Mills
   card (5 Dec 2026) showed "Posted 3 Dec 2026 · yesterday" for an ad
   SEEK listed on 26 Nov, because the stored instant fell on different
   calendar days in UTC and in Sydney and the two figures disagreed.
   Formatting AND ageing in Australia/Sydney makes the printed date
   and the "Nd ago" always describe the same Sydney day. */
const SYDNEY_TZ = "Australia/Sydney";

function sydneyDayIndex(d: Date): number {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: SYDNEY_TZ, year: "numeric", month: "numeric", day: "numeric",
  }).formatToParts(d);
  let y = 1970, m = 1, day = 1;
  for (const p of parts) {
    if (p.type === "year") y = Number(p.value);
    else if (p.type === "month") m = Number(p.value);
    else if (p.type === "day") day = Number(p.value);
  }
  return Math.floor(Date.UTC(y, m - 1, day) / 86400000);
}

function sydneyDaysAgo(d: Date, now: Date): number {
  return sydneyDayIndex(now) - sydneyDayIndex(d);
}

function formatSydneyDate(d: Date): string {
  return d.toLocaleDateString("en-AU", {
    timeZone: SYDNEY_TZ, day: "numeric", month: "short", year: "numeric",
  });
}

function postedLabel(postedAt: Date | null, fetchedAt: Date): string {
  const d = postedAt ?? fetchedAt;
  const kind = postedAt ? "Posted" : "Fetched";
  const base = `${kind} ${formatSydneyDate(d)}`;
  if (!postedAt) return base;
  // Age from the board's own posting date, counted in Sydney calendar
  // days so it always agrees with the Sydney date printed beside it —
  // a month-old ad reads as a month old on the card ("Posted 4 Nov
  // 2026 · 30 days ago") instead of looking fresh next to today's jobs.
  const days = sydneyDaysAgo(d, new Date());
  if (days <= 0) return `${base} · today`;
  if (days === 1) return `${base} · yesterday`;
  return `${base} · ${days} days ago`;
}

/* ---------------- Sponsorship & key points (job-card fields) ----------------
   Both fields are read straight from the advertisement's own words —
   never inferred. Sponsorship is reported only when the ad itself talks
   about sponsorship or working rights; when the ad is silent the field
   stays empty and the card shows nothing. Key points are the ad's own
   bullet lines, preferring the block under its responsibilities /
   requirements heading, so the card's short summary is the employer's
   text, not a paraphrase invented here. */

/* Agency poster detection for the "(agency)" card marker. Conservative
   on purpose: the space's own agency list (Evolve Scientific, Bayside
   Group, Fuse Recruitment, Hoban, Hays, Randstad, Kelly), any company
   name containing "Recruitment", and a short list of unambiguous
   recruiting firms. If none match, the poster is treated as the hiring
   company itself — the marker is never guessed. The flag is stored at
   fetch time for new rows and re-derived at read time for older rows. */
const AGENCY_POSTER_NAMES = /\b(evolve scientific|bayside|fuse recruitment|hoban|hays|randstad|kelly|persolkelly|michael page|robert walters|robert half|adecco|manpower|chandler macleod|talent international)\b/i;

function isAgencyPoster(company: string): boolean {
  const c = company.trim();
  if (!c) return false;
  if (/\brecruitment\b/i.test(c)) return true;
  return AGENCY_POSTER_NAMES.test(c);
}

function extractSponsorship(text: string): string {
  const t = text.toLowerCase();
  if (/no sponsorship|sponsorship (is )?not (available|offered|provided)|unable to (offer|provide) sponsorship|cannot sponsor|will not sponsor|not in a position to sponsor/.test(t)) {
    return "Sponsorship not available — the ad says so";
  }
  if (/visa sponsorship|sponsorship (is )?(available|offered|provided)|we (can|will|are able to) sponsor|sponsoring (a|the) visa|subclass 482|\b482 visa\b|\btss\b/.test(t)) {
    return "Visa sponsorship mentioned in the ad";
  }
  if (/must have full (working|work) rights|full working rights (in|to work in) australia|australian citizens? (and|or|&|\/) ?(permanent )?residents? only|citizens? (and|&) (permanent )?residents? only|\bpr holders? only\b|must be an australian citizen|only australian citizens/.test(t)) {
    return "Full working rights required — the ad restricts applications to people with full Australian working rights";
  }
  return "";
}

function extractKeyPoints(fullText: string): string[] {
  const lines = fullText.split(/\n+/).map((l) => l.trim()).filter((l) => l.length > 0);
  const isBullet = (l: string) => /^[-•*·▪◦]\s+\S/.test(l);
  const cleanBullet = (l: string) => l.replace(/^[-•*·▪◦–—]\s*/, "").replace(/\s+/g, " ").trim();
  const usable = (s: string) => s.length >= 12 && s.length <= 220 && !/^apply\b/i.test(s);
  const out: string[] = [];
  const push = (s: string) => { if (usable(s) && !out.includes(s) && out.length < 4) out.push(s); };
  const headingIdx = lines.findIndex(
    (l) => l.length < 80 && /(responsibilities|requirements|key duties|what you('ll| will) do|about you|selection criteria|skills (and|&) experience|what we are looking for|what we're looking for)/i.test(l),
  );
  if (headingIdx >= 0) {
    for (const l of lines.slice(headingIdx + 1, headingIdx + 30)) {
      if (isBullet(l)) push(cleanBullet(l));
      else if (out.length > 0 && l.length < 80 && !/[.:]$/.test(l)) break; // the next section heading
    }
  }
  if (out.length < 2) {
    for (const l of lines) if (isBullet(l)) push(cleanBullet(l));
  }
  return out;
}

/* ---------------- Generated-text hygiene ----------------
   The claude-watermark-remover approach, applied to the plain text this
   space stores and downloads: strip invisible Unicode characters
   (zero-width spaces/joiners, word joiner, BOM, soft hyphen) that can
   ride along in model output, and normalise the typographic tells the
   humanizer rules ban (curly quotes, em dashes as connectors). This
   cleans machine-readable marks from the files; it cannot and does not
   claim to guarantee any detector outcome. */

function cleanGeneratedText(text: string): string {
  return text
    .replace(/[\u200B-\u200D\u2060\uFEFF\u202A-\u202E\u00AD\u180E]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s\u2014\s/g, ", ")
    .replace(/\u2014/g, ", ")
    .replace(/[ \t]{2,}/g, " ");
}

/* ---------------- Printed listing dates & expiry ----------------
   Some listings print their own dates in the ad text ("Date posted
   29 May 2024, Expiring date 20 Jun 2024"). Those printed dates are the
   listing's own record and outrank anything inferred from search-result
   metadata (a search engine re-indexing an old PDF in November does not
   make a May listing new): a stored posting date must never contradict
   the printed one, and a listing whose printed expiry has passed is not
   an open job, however recently it was fetched. */

const MONTH_INDEX: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7,
  sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10,
  dec: 11, december: 11,
};

function parsePrintedDate(raw: string): Date | null {
  const s = raw.replace(/,/g, " ");
  let m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?\s+(\d{4})\b/);
  if (m && m[1] && m[2] && m[3]) {
    const mo = MONTH_INDEX[m[2].toLowerCase()];
    if (mo !== undefined) {
      const d = new Date(Number(m[3]), mo, Number(m[1]));
      if (!Number.isNaN(d.getTime())) return d;
    }
  }
  m = s.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\s+(\d{4})\b/);
  if (m && m[1] && m[2] && m[3]) {
    const mo = MONTH_INDEX[m[1].toLowerCase()];
    if (mo !== undefined) {
      const d = new Date(Number(m[3]), mo, Number(m[2]));
      if (!Number.isNaN(d.getTime())) return d;
    }
  }
  m = s.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (m && m[1] && m[2] && m[3]) {
    // Australian listings print day first.
    const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    if (!Number.isNaN(d.getTime())) return d;
  }
  m = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m && m[1] && m[2] && m[3]) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

function labelledPrintedDate(text: string, label: RegExp): Date | null {
  const m = label.exec(text);
  if (!m || m.index === undefined) return null;
  const after = text.slice(m.index + m[0].length, m.index + m[0].length + 48);
  return parsePrintedDate(after);
}

// The posting date printed in the listing's own text, or null when the ad
// prints none. This date wins over search metadata and stored hints.
function printedPostedDate(text: string, now: Date): Date | null {
  if (!text) return null;
  const d = labelledPrintedDate(text, /\b(date posted|posted date|date advertised|advertised on|posted on)\b[:\s]*/i);
  if (!d) return null;
  // A "printed" date in the future is a parse artefact, not a posting date.
  if (d.getTime() > now.getTime() + 86400000) return null;
  return d;
}

// The closing / expiry date printed in the listing's own text, or null.
function printedExpiryDate(text: string): Date | null {
  if (!text) return null;
  return labelledPrintedDate(text, /\b(expiring date|expiry date|expiration date|expires on|closing date|applications close|applications closing|advert closes|closing on)\b[:\s]*/i);
}

function isExpiredListing(text: string, now: Date): boolean {
  const expiry = printedExpiryDate(text);
  if (!expiry) return false;
  // The expiry day itself still counts as open; it lapses at end of day.
  const endOfExpiryDay = new Date(expiry.getFullYear(), expiry.getMonth(), expiry.getDate(), 23, 59, 59);
  return endOfExpiryDay.getTime() < now.getTime();
}

function sameCalendarDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/* JobSpy casts a wider, noisier net than web search (a bare "QA officer"
   query returns software testers and warehouse roles), so its rows must
   prove themselves against the title-anchored relevance rules below
   before they are stored. */
const LAB_ANCHORS = ["food", "laboratory", "microbiolog", "sensory", "haccp", "dairy", "bakery", "beverage", "nutrition", "formulation", "sample preparation"];
const SOFTWARE_SIGNALS = ["software", "selenium", "cypress", "automation test", "test automation", "devops", "developer"];
// Strong food anchors, used where a title/company string needs a food
// signal (the off-target override and the company gate's fallbacks).
// Weak anchors ("scientist", "analyst", "officer") appear in every
// industry and are never conclusive on their own.
const STRONG_ANCHORS = [
  "food", "beverage", "bakery", "baking", "biscuit", "brew", "dairy", "juice",
  "nutrition", "microbiolog", "haccp", "sensory", "formulation",
  "product development", "npd", "food safety", "confectionery", "cereal",
  "quality assurance", "quality control",
];
// Titles that are never this user's roles, however the board labelled them.
// Observed slipping through on 4 Dec 2026: Business Analyst, Compliance
// Officer, neutron Instrument Scientist, Social Worker, mining
// Geotechnician, MRI Radiographer. A strong food anchor in the title or
// company overrides the block (a "Compliance Officer" AT a brewery is still
// not a target role, but a "Food Safety Compliance Officer" is QA-adjacent —
// the strong-anchor check keeps judgement with the listing).
const OFF_TARGET_TITLE = /\b(business analyst|compliance officer|compliance manager|social worker|geotechnician|geologist|instrument scientist|radiographer|registered nurse|nurse|physiotherapist|occupational therapist|speech pathologist|psychologist|accountant|electrician|plumber|truck driver|forklift driver|storeperson|pick packer|warehouse (worker|assistant|operative)|proces[s] worker|mining|neutron|nuclear|environmental health officer|financial analyst|commercial analyst|data analyst|operations analyst|fp\s*&\s*a)\b/i;

// Hard blocklist: non-food role families that are never this user's roles,
// however food-adjacent the employer or the description is. Environmental
// Health Officer ads mention food-premises inspections, so the food anchor
// in their body text kept admitting them (a fresh one landed in the 4 Dec
// live refresh); finance / analyst titles kept passing on the strength of
// food-company employers; and Indeed's weak matches — RSPCA Maintenance
// Officer, Relief Postal Delivery Officer, Guest Service Officer, Customer
// Service Officer, Human Resource Adviser, Receptionist/Administration
// Officer, Fulfillment Technology Analyst (HelloFresh), Analyst -
// Relationship (Rabobank) — only mention food or agriculture in passing.
// Matched as substrings (no leading word boundary): JobSpy sometimes
// concatenates title fragments ("…InternshipBusiness Analyst & Market
// Researcher"), which a \b anchor silently misses. Reversed forms
// ("Analyst Commercial", "Analyst, Financial") are covered too. The block
// is only overridden when the title itself is a food QA/lab role (checked
// first in isRelevantJob) — no description or company evidence overrides it.
const HARD_OFF_TARGET_TITLE = /(environmental health officer|business analyst|financial analyst|analyst,?\s+financial|commercial analyst|analyst\s+commercial|data analyst|operations analyst|systems analyst|technology analyst|instrument scientist|fp\s*&\s*a|maintenance|postal|courier|delivery (officer|driver|agent)|guest service|customer service|human resources?|\bhr (adviser|advisor|officer|manager|consultant|business partner|coordinator)\b|recruitment|recruiter|talent acquisition|receptionist|administration (officer|assistant)|administrative (officer|assistant)|sales (representative|manager|consultant|assistant|executive|officer)|marketing (manager|coordinator|specialist|officer|assistant|executive)|accountant|accounts (officer|payable|receivable)|bookkeeper|payroll|finance (officer|manager|analyst)|help ?desk|service desk|software (developer|engineer|tester)|web developer)/i;

// The role patterns a TITLE must match before a job can be relevant at all.
// Relevance is anchored on the title first: a description mention of food
// or agriculture alone NEVER passes a role — that weak-anchor path is what
// admitted the maintenance / postal / guest-service / HR rows above.
const FOOD_ROLE_TITLE: RegExp[] = [
  // QA / QC / quality roles — the user's headline target roles.
  /\bquality\s+(assurance|control|officer|technician|technologist|inspector|coordinator|manager|specialist|analyst|scientist|engineer|lead|supervisor|auditor|assistant|associate)\b/i,
  /\bquality\b[^|]{0,40}?\b(officer|technician|technologist|manager|coordinator|inspector|specialist|lead|supervisor|engineer|analyst|auditor|assistant|associate)\b/i,
  /\bqa\b|\bqc\b|\bfsq\b/i,
  // Explicit allowlist (4 Dec 2026, the Dubbo case): "QA Engineer" and
  // "Quality Engineer" are headline target roles and are named here in
  // full. The title patterns were NOT the bug — "QA Engineer" already
  // matched /\bqa\b/ and "Quality Engineer" the quality pattern above.
  // What removed the Dubbo SEEK "QA Engineer" (id 161) in the live
  // repair was gate 2 in isRelevantJob: a bare engineering-QA title
  // names no food term, the employer was not a food company, and the ad
  // text carried no food-specific anchor, so the company gate rejected
  // a role the title rules had accepted — and the same gate in
  // storeStructuredRow stopped every refresh re-adding it. These two
  // titles therefore also satisfy gate 2 on their own (see
  // INHERENT_FOOD_TITLE below); the software-QA screen in isRelevantJob
  // still rejects test-automation roles before gate 2 is reached.
  /\b(qa|qc)\s+engineer\b/i,
  /\bquality\s+engineer\b/i,
  // Food-titled roles.
  /\bfood\s+(technologist|scientist|analyst|safety|quality|inspector|officer|technician|specialist|coordinator|chemist|microbiologist|auditor|engineer)\b/i,
  /\bfood safety\b/i,
  // NPD / product development — the food industry's own term for these roles.
  /\b(npd|new product development|product development)\b/i,
  // Laboratory roles.
  /\b(laboratory|lab)\s+(technician|analyst|assistant|scientist|officer|manager|technologist|chemist)\b/i,
  /\b(microbiologist|microbiology\s+(technician|analyst|officer|scientist|technologist))\b/i,
  /\bsensory\b/i,
  /\b(technologist|scientist|analyst|technician|chemist|specialist|coordinator|officer|inspector|auditor)\b[^|]{0,50}?\b(food|nutrition|beverage|bakery|dairy|brewing|fermentation|microbiology|laboratory)\b/i,
  /\b(food|nutrition|beverage|bakery|dairy|brewing|microbiology|laboratory)\b[^|]{0,50}?\b(technologist|scientist|analyst|technician|chemist)\b/i,
  // A bare "Technologist" title on an Australian board is overwhelmingly a
  // food / lab / manufacturing role (the SEEK "FSQ Technologist" case);
  // medical-imaging technologists are screened out by the guard below.
  /\btechnologist\b/i,
  // Regulatory affairs and brewing roles.
  /\bregulatory\s+affairs\b/i,
  /\b(brewer|winemaker|fermentation technician)\b/i,
  /\bhaccp\b/i,
  // Formulator roles (5 Dec 2026, the BioMar case): "Junior Formulator
  // (Product Control)" is a food/feed-science role — formulations,
  // quality checks, regulatory documentation — but the word matched no
  // title pattern, so even a retrieved ad would have failed gate 1.
  // "Product control" is the same desk named in the ad's own title.
  // Gate 2 still applies unchanged: the employer must be food-related
  // or the ad's text must carry a food duty anchor.
  /\bformulators?\b/i,
  /\bproduct\s+control\b/i,
  // Internship / placement titles (11 Dec 2026, the Internships tab):
  // the internship search phrases return titles like "Food Science
  // Intern" and "Quality Assurance Intern", which matched no pattern
  // above — "intern" is not one of the role nouns. An intern or
  // placement word next to a food / quality term makes the title a
  // food role; gate 2 (food employer, explicit food title, or a food
  // duty anchor in the ad) still applies unchanged, so a bare "Intern"
  // title at a non-food employer still fails, and graduate titles —
  // which name no intern/placement word — are untouched.
  /\b(intern|internship)\b[^|]{0,40}?\b(food|nutrition|beverage|bakery|dairy|brewing|microbiology|laboratory|quality|haccp)\b/i,
  /\b(food|nutrition|beverage|bakery|dairy|brewing|microbiology|laboratory|quality)\b[^|]{0,40}?\b(intern|internship)\b/i,
  /\bvacation\s+(program|student)\b/i,
  /\b(work|industrial|student)\s+placement\b/i,
];

function titleIsFoodRole(title: string): boolean {
  return FOOD_ROLE_TITLE.some((p) => p.test(title));
}

// Medical / imaging titles are laboratory-shaped but are not this user's
// roles; they only pass when the title itself names food.
const MEDICAL_TITLE = /\b(medical|radiation|radiology|radiographer|imaging|dental|veterinary|sonographer|pathology collector)\b/i;

// Second gate (company / industry): terms that mark an employer as food /
// beverage / agriculture / pharma-nutrition / laboratory related.
const FOOD_COMPANY_TERMS = [
  "food", "foods", "beverage", "brew", "bakery", "biscuit", "dairy", "dairies", "juice",
  "nutrition", "nutraceutical", "agri", "winery", "wine", "confectionery",
  "snack", "cereal", "ingredients", "flavour",
  "flavor", "grain", "rice", "drinks", "meat-free", "plant-based",
  "plant based",
];

// Titles that name the food/lab domain themselves — a food-lab role at ANY
// employer satisfies the company gate on its own title.
const EXPLICIT_FOOD_TITLE = /\b(food|fsq|haccp)\b/i;
// Legacy name kept for comments elsewhere; it NO longer bypasses the gate.
const INHERENT_FOOD_TITLE = EXPLICIT_FOOD_TITLE;

function isRelevantJob(title: string, company: string, description: string): boolean {
  // General-lab / biotech exclusion (11 Dec 2026): an excluded employer
  // (Eurofins, Cell Therapies, or a company classified the same way)
  // never passes, whatever the role — this is the central gate every
  // ingest path (refreshJobs, the company passes, Apify, Scrapling)
  // and the read-time relevance check all share.
  if (classifyGeneralLab(company, description).excluded) return false;
  if (MEDICAL_TITLE.test(title) && !/\bfood\b/i.test(title)) return false;
  const foodTitle = titleIsFoodRole(title);
  // Hard-blocked non-food families never pass — unless the title is itself
  // a food QA/lab role, which is checked first and wins.
  if (HARD_OFF_TARGET_TITLE.test(title) && !foodTitle) return false;
  // Gate 1 — the TITLE must be a food / lab / QA role. Nothing else about
  // the row (company, description, board) can substitute for this.
  if (!foodTitle) return false;
  const titleCompany = `${title} ${company}`.toLowerCase();
  if (OFF_TARGET_TITLE.test(title) && !STRONG_ANCHORS.some((a) => titleCompany.includes(a))) return false;
  const hay = `${titleCompany} ${description}`.toLowerCase();
  // A "Quality Assurance" title at a software shop is still software QA.
  if (SOFTWARE_SIGNALS.some((s) => hay.includes(s)) && !LAB_ANCHORS.some((a) => hay.includes(a))) return false;
  // Gate 2 — the employer must be food / beverage / agriculture /
  // pharma-nutrition / lab related, OR the role itself must be a food-lab
  // role (its title names the domain), OR — for generic QA/quality titles —
  // the ad's own text must show a real food/lab context (a QA officer whose
  // ad is about food manufacturing is a food QA role; one whose ad is about
  // insurance or banking is not).
  const companyFood = FOOD_COMPANY_TERMS.some((t) => company.toLowerCase().includes(t));
  // Tightened gate (fix 2): only a title that literally names food/FSQ/HACCP
  // passes on its own. Generic QA/QC/lab/regulatory/product-development/
  // technologist titles need a food-company term OR a food duty anchor in
  // the full description — bare 'regulatory affairs', 'product development'
  // or 'technologist' no longer bypass the industry gate.
  if (EXPLICIT_FOOD_TITLE.test(title)) return true;
  if (companyFood) return true;
  // Generic lab titles (11 Dec 2026 tightening): a Laboratory
  // Technician / Assistant, QC Lab Technician or similar passes ONLY
  // for a food employer (checked above) or a food-specific ad (food
  // microbiology / food safety testing in a food business). A generic
  // microbiology / sampling / documentation duty match alone no longer
  // passes for a non-food employer — that is how the Cell Therapies
  // laboratory assistant slipped through.
  if (isGenericLabTitle(title)) return hasFoodSpecificAnchor(description);
  if (hasFoodDutyAnchor(description)) return true;
  return false;
}

// Lighter check for rows that arrive with no description text at all
// (LinkedIn guest cards): the search query itself was one of the user's
// food-role phrases, so the title just has to be role-shaped and not
// off-target. Meat and expiry checks still run separately on these rows.
const NON_FOOD_SECTOR_TITLE = /\b(civil|construction|structural|contractor|contracting|insurance|business intelligence|data analyst|warranty|mining|defence|aerospace)\b/i;
const FOOD_SPECIFIC_ANCHORS = [
  "food", "beverage", "bakery", "baking", "biscuit", "brew", "dairy", "juice",
  "microbiolog", "haccp", "sensory", "formulation", "product development",
  "food safety", "confectionery", "cereal",
];

function isPlausibleRoleTitle(title: string, company: string): boolean {
  // General-lab / biotech exclusion (11 Dec 2026): title-only cards
  // (LinkedIn guest cards) from an excluded employer never pass either.
  if (classifyGeneralLab(company, "").excluded) return false;
  if (MEDICAL_TITLE.test(title) && !/\bfood\b/i.test(title)) return false;
  const titleHay = `${title} ${company}`.toLowerCase();
  const foodTitle = titleIsFoodRole(title);
  if (HARD_OFF_TARGET_TITLE.test(title) && !foodTitle) return false;
  if (OFF_TARGET_TITLE.test(title) && !foodTitle) return false;
  // LinkedIn's keyword matching returns civil/construction/insurance QA
  // roles for "QA Officer" queries; with no body text to check, a sector
  // word in the title or company plus no food-specific anchor is enough
  // to keep them out.
  if (NON_FOOD_SECTOR_TITLE.test(titleHay) && !FOOD_SPECIFIC_ANCHORS.some((a) => titleHay.includes(a))) return false;
  if (SOFTWARE_SIGNALS.some((s) => titleHay.includes(s)) && !LAB_ANCHORS.some((a) => titleHay.includes(a))) return false;
  if (!foodTitle) return false;
  // Tightened (fix 2): a title-only card (LinkedIn, no description yet)
  // passes only with an explicit food title or a food-company term.
  // Generic regulatory/product-development/technologist/lab titles at
  // non-food companies (Westpac banking, Master Builders construction
  // chemicals, Corin pharma) fail here, and fail again at read time once
  // their full description is fetched via isRelevantJob.
  if (EXPLICIT_FOOD_TITLE.test(title)) return true;
  const companyFood = FOOD_COMPANY_TERMS.some((term) => company.toLowerCase().includes(term));
  return companyFood;
}

// The relevance verdict for a STORED row, used by the list view and the
// repair: rows holding a real description get the full title + company +
// text check; card-only rows (LinkedIn guest cards) get the title check.
function rowPassesRelevance(row: { title: string; company: string; snippet: string; fullDescription: string }): boolean {
  const text = row.fullDescription.trim() || row.snippet;
  if (text.trim().length >= 120) return isRelevantJob(row.title, row.company, text);
  return isPlausibleRoleTitle(row.title, row.company);
}

function isStale(hint: string | null): boolean {
  if (!hint) return false;
  const days = hint.match(/(\d+)\s*days?\s*ago/i);
  if (days && Number(days[1]) > 60) return true;
  const weeks = hint.match(/(\d+)\s*weeks?\s*ago/i);
  if (weeks && Number(weeks[1]) > 8) return true;
  if (/months?\s*ago|years?\s*ago/i.test(hint)) return true;
  return false;
}

function cleanSnippet(raw: string): string {
  return raw
    .replace(/Last Updated:\s*[^#]*?Last Crawl:\s*[^#]*?(?=#|\s[A-Z])/g, " ")
    .replace(/Last Updated:\s*\S+/g, " ")
    .replace(/Last Crawl:\s*[^#]*?(?=#|\s[A-Z])/g, " ")
    .replace(/\*\*/g, "")
    .replace(/^#+\s*/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

function boardFromUrl(url: string, source: string | null): string {
  const hay = `${url} ${source ?? ""}`.toLowerCase();
  if (hay.includes("seek.com")) return "SEEK";
  if (hay.includes("indeed")) return "Indeed";
  if (hay.includes("linkedin")) return "LinkedIn";
  if (hay.includes("adzuna")) return "Adzuna";
  if (hay.includes("jora")) return "Jora";
  return "Other";
}

/* ---------------- Location derivation ----------------
   A job's location is derived ONLY from the listing's own words — never from
   the location that happened to be searched. Previously a Sydney ad found by
   a "Dubbo" search was labelled "Dubbo NSW", which is why the Orange/Dubbo
   tabs showed jobs that are not based there. When the ad states no place,
   the location stays blank and the card says so honestly. */

type JobRegion = "sydney" | "dubbo" | "orange" | "tasmania" | "regional"
  | "regionalVic" | "regionalQld" | "act" | "regionalSa" | "regionalWa" | "regionalNt"
  | "other" | "unknown";

const TASMANIA_TOWNS = [
  "Hobart", "Launceston", "Devonport", "Burnie", "Ulverstone", "Spreyton",
  "Western Junction", "Wynyard", "Smithton", "Scottsdale", "Deloraine",
  "Huonville", "Sorell", "Bridgewater", "New Norfolk",
];

const SYDNEY_SUBURBS = [
  "Macquarie Park", "North Ryde", "Rooty Hill", "Moorebank", "Marrickville",
  "Revesby", "Villawood", "Kingsgrove", "Botany", "Chullora", "Merrylands",
  "Guildford", "Parramatta", "Blacktown", "Auburn", "Lidcombe", "Wetherill Park",
  "Smithfield", "Ingleburn", "Prestons", "Smeaton Grange", "Arndell Park",
  "Eastern Creek", "Erskine Park", "Minchinbury", "Baulkham Hills", "Castle Hill",
  "Silverwater", "Rydalmere", "Alexandria", "Mascot", "Banksmeadow", "Matraville",
  "Seven Hills", "North Sydney", "Chatswood", "Hornsby", "Brookvale", "Warriewood",
  "Taren Point", "Caringbah", "Penrith", "Liverpool", "Campbelltown", "Bankstown",
  "Fairfield", "Granville", "Homebush", "Strathfield", "Ryde", "Epping",
  "Artarmon", "Lane Cove", "Huntingwood", "Yennora", "Regents Park", "Chester Hill",
  "Milperra", "Padstow", "Condell Park", "Greenacre", "Belrose", "Frenchs Forest",
  "St Peters", "Tempe", "Rosehill", "Camellia", "Lakemba", "Cabramatta",
  "Canley Vale", "Warwick Farm", "Hoxton Park", "Badgerys Creek", "Glendenning",
  "Mount Druitt", "St Marys", "Wentworthville", "Toongabbie", "Pendle Hill",
  "Double Bay", "Surry Hills", "Bella Vista", "Thornleigh", "Yagoona", "Glebe",
  "St Leonards", "Kings Park",
];

const REGIONAL_NSW_TOWNS = [
  "Bathurst", "Wagga Wagga", "Tamworth", "Armidale", "Albury", "Coffs Harbour",
  "Port Macquarie", "Newcastle", "Wollongong", "Griffith", "Parkes", "Forbes",
  "Cowra", "Young", "Mudgee", "Lithgow", "Nowra", "Queanbeyan", "Goulburn",
  "Lismore", "Ballina", "Byron Bay", "Tweed Heads", "Maitland", "Cessnock",
  "Muswellbrook", "Singleton", "Moree", "Narrabri", "Inverell", "Glen Innes",
  "Tenterfield", "Kempsey", "Taree", "Forster", "Batemans Bay", "Moruya",
  "Bega", "Merimbula", "Cooma", "Yass", "Blayney", "Oberon", "Portland",
  "Leeton", "Deniliquin", "Corowa", "Finley", "Narrandera", "Junee", "Cootamundra",
  "Central Coast", "Gosford", "Wyong", "Blue Mountains", "Katoomba",
  "Southern Highlands", "Bowral", "Moss Vale", "Mittagong",
];

/* Interstate regional buckets (5 Dec 2026): mirroring Regional NSW, each
   bucket is the jobs in that state/territory OUTSIDE its capital-city
   metro area — Regional VIC excludes Melbourne, Regional QLD excludes
   Brisbane, Regional SA excludes Adelaide, Regional WA excludes Perth,
   Regional NT excludes Darwin. The ACT has no metro/regional split (the
   territory is Canberra), so its bucket is simply every ACT job. Capital
   metros classify as "other", so a Melbourne or Brisbane job still shows
   up under its own discovered-location label exactly as before. */

const MELBOURNE_METRO = [
  "Melbourne", "Dandenong", "Campbellfield", "Thomastown", "Tullamarine",
  "Laverton", "Truganina", "Derrimut", "Braeside", "Clayton", "Moorabbin",
  "Bayswater", "Knoxfield", "Hallam", "Pakenham", "Cranbourne", "Frankston",
  "Sunshine", "Footscray", "Altona", "Brooklyn", "Somerton", "Reservoir",
  "Preston", "Coburg", "Ringwood", "Scoresby", "Rowville", "Mulgrave",
  "Oakleigh", "Springvale", "Keysborough", "Carrum Downs", "Lyndhurst",
  "Ravenhall", "Tottenham", "Heidelberg West", "Epping",
  "Hawthorn", "Richmond", "Cremorne", "Fitzroy", "Brunswick", "Northcote",
  "Lalor", "Bundoora", "Doncaster", "Box Hill", "Burwood", "Mount Waverley",
  "Glen Waverley", "Wantirna", "Ferntree Gully", "Boronia", "Croydon",
  "Berwick", "Narre Warren", "Hampton Park", "Cheltenham", "Bentleigh",
  "Mentone", "Mordialloc", "Seaford", "Werribee", "Hoppers Crossing",
  "Point Cook", "Tarneit", "Newport", "Williamstown", "Yarraville",
  "Essendon", "Moonee Ponds", "Keilor", "Deer Park", "St Albans", "Melton",
  "Sunbury", "Craigieburn", "Roxburgh Park", "Mickleham", "Mernda", "Doreen",
  "South Morang", "Officer", "Beaconsfield", "Lynbrook", "Doveton",
  "Dingley Village", "Noble Park", "Heidelberg", "Thornbury", "Pascoe Vale",
  "Glenroy", "Fawkner", "Airport West", "Caroline Springs", "Sydenham",
  "Taylors Lakes", "Watsonia", "Macleod", "Bulleen", "Camberwell", "Balwyn",
  "Kew", "Ivanhoe", "Fairfield", "Alphington", "Greenvale", "Westmeadows",
  "Gladstone Park", "Keilor Park", "Albanvale", "Burnside", "Hillside",
  "Delahey", "Kingsbury", "Heathmont", "Lysterfield", "Harkaway", "Langwarrin",
  "Skye", "Bangholme", "Eumemmerring", "Endeavour Hills", "Dandenong South",
  "Clayton South", "Huntingdale", "Notting Hill", "Ashwood", "Glen Iris",
  "Coburg North", "Hadfield", "Coolaroo", "Meadow Heights", "Attwood",
];

const BRISBANE_METRO = [
  "Brisbane", "Brendale", "Eagle Farm", "Pinkenba", "Acacia Ridge", "Darra",
  "Wacol", "Richlands", "Geebung", "Banyo", "Murarrie", "Hemmant", "Lytton",
  "Rocklea", "Archerfield", "Sumner", "Carole Park", "Crestmead", "Berrinba",
  "Larapinta", "Heathwood", "Ipswich", "Logan", "Redcliffe", "Caboolture",
  "Virginia", "Salisbury",
  "Narangba", "Stafford", "Meadowbrook", "Murrumba Downs", "North Lakes",
  "Burpengary", "Morayfield", "Strathpine", "Albany Creek", "Chermside",
  "Aspley", "Zillmere", "Nudgee", "Enoggera", "Mitchelton", "Indooroopilly",
  "Toowong", "Eight Mile Plains", "Underwood", "Slacks Creek", "Woodridge",
  "Kingston", "Shailer Park", "Springwood", "Rochedale", "Capalaba",
  "Cleveland", "Wynnum", "Manly", "Tingalpa", "Carindale", "Mount Gravatt",
  "Sunnybank", "Coopers Plains", "Moorooka", "Annerley", "Coorparoo",
  "Forest Lake", "Willawong", "Browns Plains", "Regents Park", "Marsden",
  "Waterford", "Greenbank", "Park Ridge",
  "Bowen Hills", "Fortitude Valley", "Spring Hill", "Newstead", "Teneriffe",
  "New Farm", "Kangaroo Point", "East Brisbane", "Woolloongabba",
  "South Brisbane", "West End", "Highgate Hill", "Paddington", "Milton",
  "Auchenflower", "Taringa", "St Lucia", "Chapel Hill", "Kenmore",
  "Jindalee", "Oxley", "Corinda", "Sherwood", "Graceville", "Chelmer",
  "Fairfield", "Yeronga", "Tennyson", "Nathan", "Robertson", "Macgregor",
  "Sunnybank Hills", "Runcorn", "Kuraby", "Burbank", "Chandler", "Gumdale",
  "Wakerley", "Belmont", "Carina", "Camp Hill", "Holland Park", "Greenslopes",
  "Stones Corner", "Buranda", "Dutton Park", "Kelvin Grove", "Herston",
  "Windsor", "Lutwyche", "Kedron", "Wavell Heights", "Northgate", "Nudgee",
  "Petrie", "Dakabin", "Warner", "Eatons Hill", "Bridgeman Downs", "McDowall",
  "Everton Park", "Stafford Heights", "Chermside West", "Aspley", "Carseldine",
  "Fitzgibbon", "Taigum", "Boondall", "Sandgate", "Shorncliffe", "Brighton",
  "Deagon", "Bracken Ridge", "Bald Hills", "Strathpine", "Bray Park",
  "Lawnton", "Joyner", "Cashmere", "Clear Mountain", "Hamilton", "Ascot",
  "Clayfield", "Hendra", "Nundah", "Toombul", "Albion", "Wooloowin",
];

const ADELAIDE_METRO = [
  "Adelaide", "Regency Park", "Wingfield", "Dry Creek", "Gillman", "Lonsdale",
  "Edinburgh", "Elizabeth", "Para Hills", "Cavan", "Gepps Cross", "Angle Park",
  "Salisbury", "Mawson Lakes", "Modbury",
  "Burton", "Pooraka", "Kilburn", "Woodville", "Port Adelaide", "Osborne",
  "Beverley", "Hindmarsh", "Thebarton", "Edwardstown", "Melrose Park",
  "Golden Grove", "Tea Tree Gully", "Norwood", "Campbelltown", "Munno Para",
  "Smithfield", "Virginia", "Paralowie", "Bolivar", "Waterloo Corner",
  "Two Wells", "Angle Vale", "Blakeview", "Craigmore", "One Tree Hill",
  "North Adelaide", "Prospect", "Enfield", "Blair Athol", "Gilles Plains",
  "Holden Hill", "Windsor Gardens", "Klemzig", "Payneham", "Stepney",
  "Maylands", "Walkerville", "Medindie", "Marden", "Newton", "Paradise",
  "Athelstone", "Dernancourt", "Highbury", "Wynn Vale", "Surrey Downs",
];

const PERTH_METRO = [
  "Perth", "Welshpool", "Kewdale", "Forrestfield", "Canning Vale", "Jandakot",
  "Bibra Lake", "Osborne Park", "Malaga", "Kenwick", "Maddington", "Hazelmere",
  "Midvale", "Bellevue", "Wangara", "Neerabup", "Henderson", "Kwinana",
  "Rockingham", "Joondalup", "Armadale", "Midland", "Fremantle", "Balcatta",
  "Bayswater",
  "Kinross", "Yanchep", "Palmyra", "Clarkson", "Butler", "Ellenbrook",
  "Byford", "Kalamunda", "High Wycombe", "Wattle Grove", "Southern River",
  "Thornlie", "Gosnells", "Kelmscott", "Spearwood", "Success", "Atwell",
  "Baldivis", "Secret Harbour", "Hamilton Hill", "Forrestdale", "Piara Waters",
  "Harrisdale", "Dayton", "Caversham", "Aveley", "Brabham", "Morley",
  "Dianella", "Yokine", "Greenwood", "Warwick", "Duncraig", "Padbury",
  "Hillarys", "Sorrento", "Wembley", "Subiaco", "Leederville", "North Perth",
  "Victoria Park", "Carlisle", "Belmont", "Redcliffe", "Bassendean",
  "Guildford", "Ballajura", "Landsdale", "Wanneroo", "Woodvale", "Kingsley",
  "Craigie", "Heathridge", "Ocean Reef", "Currambine", "Two Rocks",
  "Alkimos", "Mindarie", "Quinns Rocks", "Merriwa", "Tapping", "Carramar",
  "Banksia Grove", "Gnangara", "Ashby", "Hocking", "Madeley", "Darch",
  "Embleton", "Bedford", "Inglewood", "Mount Lawley", "Maylands", "Ashfield",
  "Beechboro", "Kiara", "Bennett Springs", "Henley Brook", "West Swan",
  "Upper Swan", "Millendon", "Herne Hill", "Middle Swan", "Strathearn",
];

const DARWIN_METRO = [
  "Darwin", "Winnellie", "Berrimah", "East Arm", "Palmerston", "Casuarina",
  "Nightcliff",
];

const REGIONAL_VIC_TOWNS = [
  "Ballarat", "Bendigo", "Geelong", "Shepparton", "Wodonga", "Mildura",
  "Warrnambool", "Traralgon", "Wangaratta", "Horsham", "Sale", "Bairnsdale",
  "Echuca", "Swan Hill", "Hamilton", "Portland", "Colac", "Morwell", "Moe",
  "Warragul", "Benalla", "Seymour", "Castlemaine",
];

const REGIONAL_QLD_TOWNS = [
  "Toowoomba", "Rockhampton", "Mackay", "Cairns", "Townsville", "Bundaberg",
  "Gladstone", "Hervey Bay", "Maryborough", "Gympie", "Warwick", "Kingaroy",
  "Emerald", "Roma", "Mount Isa", "Innisfail", "Atherton", "Mareeba", "Dalby",
  // "Bowen" is deliberately NOT in this gazetteer: as a bare word it also
  // matches Brisbane's Bowen Hills suburb. State-labelled Bowen rows
  // still classify as Regional QLD via the QLD state fallback.
  "Stanthorpe", "Yeppoon", "Ayr", "Ingham", "Charters Towers",
  "Gold Coast", "Burleigh Heads", "Yatala", "Coolangatta", "Sunshine Coast",
  "Maroochydore", "Caloundra", "Noosa", "Nambour",
];

const REGIONAL_SA_TOWNS = [
  "Mount Gambier", "Whyalla", "Port Augusta", "Port Lincoln", "Murray Bridge",
  "Port Pirie", "Renmark", "Berri", "Loxton", "Victor Harbor", "Naracoorte",
  "Millicent", "Kadina", "Wallaroo", "Clare", "Tanunda", "Nuriootpa",
  "Angaston", "Gawler", "Bordertown", "Keith", "Mannum", "Strathalbyn",
  "Goolwa", "Port Elliot",
];

const REGIONAL_WA_TOWNS = [
  "Bunbury", "Geraldton", "Albany", "Kalgoorlie", "Mandurah", "Broome",
  "Karratha", "Port Hedland", "Esperance", "Busselton", "Margaret River",
  "Northam", "Narrogin", "Katanning", "Collie", "Manjimup", "Kununurra",
  "Derby", "Carnarvon", "Merredin", "Pinjarra", "Harvey", "Bridgetown",
  "Denmark", "York", "Boulder",
];

const REGIONAL_NT_TOWNS = [
  "Alice Springs", "Katherine", "Nhulunbuy", "Tennant Creek", "Yulara",
];

const ACT_PLACES = [
  "Canberra", "Fyshwick", "Hume", "Mitchell", "Belconnen", "Woden",
  "Tuggeranong", "Gungahlin",
];

// The interstate state a location label names, if any. NSW and TAS are
// deliberately absent — their labels are classified by the long-standing
// checks in regionForLocation, in their original order.
function stateTokenOf(text: string): "VIC" | "QLD" | "SA" | "WA" | "NT" | "ACT" | null {
  if (/\b(vic|victoria)\b/i.test(text)) return "VIC";
  if (/\b(qld|queensland)\b/i.test(text)) return "QLD";
  if (/\b(sa|south australia)\b/i.test(text)) return "SA";
  if (/\b(wa|western australia)\b/i.test(text)) return "WA";
  if (/\b(nt|northern territory)\b/i.test(text)) return "NT";
  if (/\b(act)\b/i.test(text)) return "ACT";
  return null;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mentionsTown(text: string, town: string): boolean {
  return new RegExp(`\\b${escapeRe(town)}\\b`, "i").test(text);
}

// Returns a canonical location label ("Dubbo NSW", "Spreyton, Tasmania",
// "Moorebank, Sydney NSW", …) read from the listing text itself, or "" when
// the listing states no recognisable place. The title is checked before the
// body text: board titles carry the real location ("… Job in Dubbo NSW"),
// while body text also mentions other sites, regions served and ingredients
// ("orange juice" is not Orange, NSW).
function deriveLocation(title: string, text: string): string {
  for (const src of [title, text]) {
    if (!src || !src.trim()) continue;
    if (/\bdubbo\b/i.test(src)) return "Dubbo NSW";
    // Orange the town only counts with NSW attached — bare "orange" is fruit.
    if (/\borange\b[^.]{0,24}?\b(nsw|new south wales)\b/i.test(src) || /\b(nsw|new south wales)\b[^.]{0,24}?\borange\b/i.test(src)) {
      return "Orange NSW";
    }
    for (const town of TASMANIA_TOWNS) if (mentionsTown(src, town)) return `${town}, Tasmania`;
    if (/\btasmania\b/i.test(src)) return "Tasmania";
    // Interstate places (regional buckets, 5 Dec 2026): a state the text
    // names decides which gazetteers apply, so "Epping VIC" in a title is
    // Melbourne, not Sydney's Epping.
    const st = stateTokenOf(src);
    if (st === "ACT") return "Canberra ACT";
    if (st === "VIC") {
      for (const town of MELBOURNE_METRO) if (mentionsTown(src, town)) return `${town}, VIC`;
      for (const town of REGIONAL_VIC_TOWNS) if (mentionsTown(src, town)) return `${town}, VIC`;
    }
    if (st === "QLD") {
      for (const town of BRISBANE_METRO) if (mentionsTown(src, town)) return `${town}, QLD`;
      for (const town of REGIONAL_QLD_TOWNS) if (mentionsTown(src, town)) return `${town}, QLD`;
    }
    if (st === "SA") {
      for (const town of ADELAIDE_METRO) if (mentionsTown(src, town)) return `${town}, SA`;
      for (const town of REGIONAL_SA_TOWNS) if (mentionsTown(src, town)) return `${town}, SA`;
    }
    if (st === "WA") {
      for (const town of PERTH_METRO) if (mentionsTown(src, town)) return `${town}, WA`;
      for (const town of REGIONAL_WA_TOWNS) if (mentionsTown(src, town)) return `${town}, WA`;
    }
    if (st === "NT") {
      for (const town of DARWIN_METRO) if (mentionsTown(src, town)) return `${town}, NT`;
      for (const town of REGIONAL_NT_TOWNS) if (mentionsTown(src, town)) return `${town}, NT`;
    }
    if (/\bsydney\b/i.test(src)) return "Sydney NSW";
    for (const suburb of SYDNEY_SUBURBS) if (mentionsTown(src, suburb)) return `${suburb}, Sydney NSW`;
    for (const town of REGIONAL_NSW_TOWNS) if (mentionsTown(src, town)) return `${town} NSW`;
    for (const place of ACT_PLACES) if (mentionsTown(src, place)) return "Canberra ACT";
    for (const town of REGIONAL_VIC_TOWNS) if (mentionsTown(src, town)) return `${town}, VIC`;
    for (const town of REGIONAL_QLD_TOWNS) if (mentionsTown(src, town)) return `${town}, QLD`;
    for (const town of REGIONAL_SA_TOWNS) if (mentionsTown(src, town)) return `${town}, SA`;
    for (const town of REGIONAL_WA_TOWNS) if (mentionsTown(src, town)) return `${town}, WA`;
    for (const town of REGIONAL_NT_TOWNS) if (mentionsTown(src, town)) return `${town}, NT`;
    const generic = src.match(/\b([A-Z][a-z]+(?: [A-Z][a-z]+)?),?\s+(NSW|TAS|VIC|QLD|SA|WA|NT|ACT)\b/);
    if (generic && generic[1] && generic[2]) {
      if (generic[2] === "NSW") return `${generic[1]} NSW`;
      if (generic[2] === "TAS") return `${generic[1]}, Tasmania`;
      if (generic[2] === "ACT") return "Canberra ACT";
      return `${generic[1]}, ${generic[2]}`;
    }
  }
  return "";
}

function regionForLocation(location: string): JobRegion {
  const loc = (location ?? "").trim();
  if (!loc) return "unknown";
  if (/\bdubbo\b/i.test(loc)) return "dubbo";
  if (/\borange\b/i.test(loc)) return "orange";
  if (/\btasmania\b/i.test(loc) || /\btas\b/i.test(loc) || TASMANIA_TOWNS.some((t) => mentionsTown(loc, t))) return "tasmania";
  // An interstate state named in the label decides before the Sydney
  // suburb gazetteer — "Epping VIC" is Melbourne, not Sydney's Epping.
  // Inside the state, the capital metro stays "other" (it keeps its own
  // discovered-location label) and everywhere else is that state's
  // regional bucket.
  const st = stateTokenOf(loc);
  if (st === "ACT") return "act";
  if (st === "VIC") return MELBOURNE_METRO.some((t) => mentionsTown(loc, t)) ? "other" : "regionalVic";
  if (st === "QLD") return BRISBANE_METRO.some((t) => mentionsTown(loc, t)) ? "other" : "regionalQld";
  if (st === "SA") return ADELAIDE_METRO.some((t) => mentionsTown(loc, t)) ? "other" : "regionalSa";
  if (st === "WA") return PERTH_METRO.some((t) => mentionsTown(loc, t)) ? "other" : "regionalWa";
  if (st === "NT") return DARWIN_METRO.some((t) => mentionsTown(loc, t)) ? "other" : "regionalNt";
  if (/\bsydney\b/i.test(loc) || SYDNEY_SUBURBS.some((s) => mentionsTown(loc, s))) return "sydney";
  if (REGIONAL_NSW_TOWNS.some((t) => mentionsTown(loc, t))) return "regional";
  // A board label like "Leeton NSW" or "Murray Downs NSW" names a real NSW
  // place even when the town is not in the gazetteer — it is regional NSW,
  // not "other" (which is reserved for interstate / overseas labels).
  if (/\b(nsw|new south wales)\b/i.test(loc)) return "regional";
  // Bare labels with no state named: the interstate regional gazetteers
  // still classify the well-known regional centres; capital-metro names
  // fall through to "other".
  if (ACT_PLACES.some((t) => mentionsTown(loc, t))) return "act";
  if (REGIONAL_VIC_TOWNS.some((t) => mentionsTown(loc, t))) return "regionalVic";
  if (REGIONAL_QLD_TOWNS.some((t) => mentionsTown(loc, t))) return "regionalQld";
  if (REGIONAL_SA_TOWNS.some((t) => mentionsTown(loc, t))) return "regionalSa";
  if (REGIONAL_WA_TOWNS.some((t) => mentionsTown(loc, t))) return "regionalWa";
  if (REGIONAL_NT_TOWNS.some((t) => mentionsTown(loc, t))) return "regionalNt";
  return "other";
}

function regionOfJob(job: { title: string; location: string }): JobRegion {
  const region = regionForLocation(job.location);
  if (region !== "unknown" && region !== "other") return region;
  // A label that names an interstate state has already been classified
  // metro-vs-regional from the label itself — a town name-dropped in the
  // title must not override it (the Queensland Rail title's "Bowen Hills"
  // is Brisbane metro, not the regional town of Bowen).
  if (region === "other" && stateTokenOf(job.location)) return region;
  // Stored label is blank or state-only: fall back to the listing TITLE only
  // (never the whole snippet, which name-drops other places).
  const fromTitle = deriveLocation(job.title, "");
  return fromTitle ? regionForLocation(fromTitle) : region;
}

function normalizeJobTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\bjob in\b.*$/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(pdf|doc|docx|seek|indeed|jora|adzuna|linkedin|careerone)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeJobUrl(url: string): string {
  try {
    const u = new URL(url);
    const base = `${u.protocol}//${u.host.toLowerCase()}${u.pathname.replace(/\/+$/, "")}`;
    // Some boards carry the job's identity ONLY in the query string —
    // Indeed's /viewjob?jk=<id> is the big one. Stripping the whole query
    // made every Indeed listing normalise to the same key, so the single
    // stored Indeed row silently "deduplicated" every new Indeed job the
    // JobSpy pass returned (diagnosed 4 Dec 2026: the scrape returned 50+
    // Indeed rows with full descriptions, and the refresh stored none).
    // Identifying parameters are kept (sorted); tracking noise is dropped.
    const kept: string[] = [];
    for (const [k, v] of u.searchParams.entries()) {
      const lk = k.toLowerCase();
      if ((lk === "jk" || lk === "jobid" || lk === "currentjobid") && v) {
        kept.push(`${lk}=${v}`);
      }
    }
    kept.sort();
    return kept.length ? `${base}?${kept.join("&")}` : base;
  } catch {
    return url.trim().toLowerCase();
  }
}

function jobIdentityKey(title: string, location: string): string {
  return `${normalizeJobTitle(title)}|${location.trim().toLowerCase()}`;
}

// Second dedup axis: same role at the same company. The Goodman Fielder
// Product Development Technologist arrived twice — a saved Adzuna row and a
// SEEK re-add — because their location strings differed ("Macquarie Park,
// Sydney NSW" vs SEEK's label), so the title+location key missed it. When
// both rows name a company, title+company is the stronger identity.
function jobCompanyKey(title: string, company: string): string {
  const c = company.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  if (!c) return "";
  // Boards name the same employer differently — "General Mills" (Indeed)
  // vs "General Mills Manufacturing Australia" (SEEK), "Blackmores" vs
  // "Blackmores Group", "SunRice" vs "SunRice Group". Corporate filler
  // tokens are dropped so those variants share one key; without this the
  // title+company dedup is blind to exactly the cross-board copies it
  // exists to catch.
  const filler = new Set(["group", "australia", "australian", "manufacturing", "pty", "ltd", "limited", "inc", "holdings", "global", "international", "company", "co", "the"]);
  const core = c.split(" ").filter((t) => !filler.has(t)).join(" ");
  return `${normalizeJobTitle(title)}@${core || c}`;
}

/* Jora rows arrive from web search with no company and a title shaped
   "QA Technologist job at KFC in Frenchs Forest NSW | Jora". The company
   and place are IN that title — parse them out so the vegetarian check can
   see the company (this exact KFC row slipped through when the check only
   had a generic title and a truncated snippet). */
function parseJoraTitle(rawTitle: string): { title: string; company: string; place: string } {
  const m = rawTitle.match(/^(.+?)\s+job at\s+(.+?)\s+in\s+(.+?)(?:\s*\|\s*Jora)?$/i);
  if (m && m[1] && m[2] && m[3]) {
    return { title: m[1].trim(), company: m[2].trim(), place: m[3].trim() };
  }
  return { title: rawTitle, company: "", place: "" };
}

/* A Jora job page read through Firecrawl (markdown) opens with the clean
   title as the H1 and a "Company–Town STATE" line under it, then the full
   ad body — verified live on the KFC QA Technologist page. Jora's pages do
   embed schema.org JobPosting JSON-LD in a browser DOM, but Firecrawl's
   rawHtml strips script tags, so the markdown structure is the reliable
   extraction surface here. */
function parseJoraMarkdown(markdown: string): { title: string; company: string; place: string } {
  const lines = markdown.split("\n").map((l) => l.trim()).filter(Boolean);
  let title = "";
  let company = "";
  let place = "";
  for (let i = 0; i < Math.min(lines.length, 12); i++) {
    const line = lines[i] as string;
    if (!title && line.startsWith("# ")) { title = line.replace(/^#\s+/, "").trim(); continue; }
    if (title && !company) {
      const m = line.match(/^(.{2,80}?)\s*[–—-]\s*(.+)$/);
      if (m && m[1] && m[2] && !/^(full time|part time|contract|casual|permanent|hybrid|remote)/i.test(line)) {
        company = m[1].trim();
        place = m[2].trim();
        break;
      }
    }
  }
  return { title, company, place };
}

/* ---------------- Jora page-chrome scrubbing ----------------
   A Jora job page read through Firecrawl does NOT start with the ad.
   The cleaned text opens with the board's search-form chrome ("What /
   Begin typing for results. / Where / Begin typing for results. /
   Search jobs"), then the title / company–place / salary / work-type /
   "Nd ago, from …" header block, then "Apply on company site / Save
   job", and only then the ad body; the same two button lines repeat at
   the foot, and Jora search SNIPPETS carry the "# <Title> job at
   <Company> in <Place> | Jora" heading plus the "Be careful — Don't
   provide your bank or credit card details…" warning at the end. The
   generic cleanJobMarkdown knew none of this, so all of it was stored
   verbatim (verified live 4 Dec 2026: every stored Jora description
   opened with the chrome). These scrubbers are the parser fix: every
   Jora text — new reads and stored rows alike — goes through them, so
   a stored Jora description is the ad body and nothing else. A page
   that announces the job is "no longer available" is a dead ad: the
   notice is never stored as (or left in) a description. */

function isDeadListing(text: string): boolean {
  return /\bno longer available\b/i.test(text);
}

function scrubJoraDescription(text: string, hints: { title?: string; company?: string } = {}): string {
  if (!text.trim()) return text;
  // Drop blank lines and any dead-ad notice lines first, so the header
  // offsets below are computed on the real page structure.
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/no longer available/i.test(l));
  // The header block (search chrome + title/company/meta lines) ends
  // with the "Apply on company site / Save job" button pair; the ad
  // body starts right after the first "Save job" line.
  let start = 0;
  const saveIdx = lines.findIndex((l, i) => i < 20 && /^save job$/i.test(l));
  if (saveIdx >= 0) {
    start = saveIdx + 1;
  } else {
    // Fallback for pages whose button pair did not survive cleaning:
    // drop leading lines while they are recognisable chrome or header
    // meta (form labels, the title / company lines, salary, work type,
    // "Nd ago, from …", review counts).
    const titleHint = (hints.title ?? "").trim().toLowerCase();
    const companyHint = (hints.company ?? "").trim().toLowerCase();
    while (start < Math.min(lines.length, 12)) {
      const line = lines[start] as string;
      const low = line.toLowerCase();
      const isChrome = /^(what|where|search jobs)$/i.test(line)
        || /^begin typing/i.test(line)
        || /^apply on company site$/i.test(line)
        || (titleHint !== "" && low === titleHint)
        || (companyHint !== "" && low.startsWith(companyHint))
        || /^\$[\d,]+(\s*[-–]\s*\$?[\d,]+)?\s*(a year|an hour|per|\/)/i.test(line)
        || /\bfrom \d+ reviews\b/i.test(line)
        || (/^(full time|part time|contract|casual|permanent|temporary)([,\s]|$)/i.test(line) && line.length < 60)
        || /^\d+\s*(d|mo|h|w|day|days|week|weeks|month|months|hr|hrs) ago,?\s+from\b/i.test(line)
        || /^no experience required$/i.test(line);
      if (!isChrome) break;
      start++;
    }
  }
  const body = lines.slice(start).filter((l) =>
    !/^(apply on company site|save job|what|where|search jobs)$/i.test(l) && !/^begin typing/i.test(l),
  );
  let joined = body.join("\n");
  // The "Be careful" bank-details warning is page footer: when it is
  // present, everything from it onward is footer material. Without the
  // known warning text, drop just the line itself.
  const warnIdx = joined.search(/(^|\n)\s*be careful\b/i);
  if (warnIdx >= 0) {
    const at = joined.slice(warnIdx).search(/be careful\b/i) + warnIdx;
    if (/bank or credit card/i.test(joined.slice(at, at + 300))) {
      joined = joined.slice(0, warnIdx);
    } else {
      joined = joined.split("\n").filter((l) => !/^be careful\b/i.test(l)).join("\n");
    }
  }
  return joined.replace(/\n{3,}/g, "\n\n").trim().slice(0, 20000);
}

// The snippet form of the same scrub: search snippets are one flowing
// line, so the "# … job at … | Jora" heading and the terminal
// bank-details warning are cut as spans rather than lines.
function scrubJoraSnippetText(snippet: string): string {
  if (!snippet.trim()) return snippet;
  let s = snippet.replace(/\s+/g, " ").trim();
  s = s.replace(/^#\s*.*?\|\s*Jora\s*/i, "").trim();
  s = s.replace(/^#\s*/, "").trim();
  const warn = s.search(/be careful\b/i);
  if (warn > 0 && /bank or credit card/i.test(s.slice(warn, warn + 300))) {
    s = s.slice(0, warn).trim();
  }
  return s.slice(0, 1200);
}

// Jora SEARCH snippets also open with a search-result meta block —
// "Mayday Recruitment – Liverpool NSW $65,000 - $80,000 a year Contract,
// Casual/Temporary 24d ago, from seek.com.au …" — which the span scrub
// above cannot remove without guessing where the meta ends and the ad
// begins (verified live 4 Dec 2026: descriptions were clean but every
// stored Jora snippet still opened with that block). So a Jora row's
// stored snippet is never the search snippet once an ad body exists:
// it is regenerated from the cleaned full description — the first ~200
// characters of the ad body itself — so the card preview reads like
// the ad, not a search-result line.
function joraSnippetFromDescription(fullDescription: string): string {
  const body = fullDescription.replace(/\s+/g, " ").trim();
  return body.slice(0, 200).trim();
}

/* ---------------- Company-page chrome scrubbing ----------------
   A company career-page read (plain HTTP text conversion or a
   Firecrawl render) carries the whole page, not just the ad: the
   stored Company descriptions opened with the page <title> echo
   ("Details - Product Development Associate - Swisse Careers"),
   "Subscribe to Job Alerts / Existing Applicant Login", filter panels
   ("Filter by Work type - Full Time/Permanent 1 Locations Australia -
   Victoria 1 … Save filters Close filter window"), cookie banners
   ("By continuing to use and navigate this website, you are agreeing
   to the use of cookies. Accept Close"), "Skip to main content",
   language lists, navigation menus and search forms — and closed with
   footer furniture ("Similar roles", "Current opportunities" tables,
   "Powered by PageUp", story carousels). Verified live 4 Dec 2026 on
   the Swisse, Suntory, AstraZeneca and Baxter rows. The scrubber
   below is the parser fix, applied at every company write path
   (storeCompanyJobRow covers the ATS feeds, the direct listing/job
   reads and the Firecrawl weekly reads) and to stored rows by
   repairJobLocations: it finds where the ad body starts — everything
   before the first body-shaped line is page furniture, apart from a
   short section heading directly above it — drops chrome/button/meta
   lines wherever they sit, and cuts the footer at its anchors. Two
   safety nets keep it honest: if no body start can be found, or the
   scrub would leave an implausibly short text, only the known chrome
   lines are dropped and the rest of the page is kept. */

const AU_STATE_TAIL_RE = "(?:New South Wales|Victoria|Queensland|South Australia|Western Australia|Tasmania|Northern Territory|Australian Capital Territory|NSW|VIC|QLD|SA|WA|TAS|NT|ACT)";

// Career-page link text and page headings append the job's location to
// the role title ("Senior Laboratory Technical Support Specialist -
// Quality Control Macquarie Park, New South Wales, Australia",
// "Microbiology Analyst Old Toongabbie, New South Wales"). The location
// already lives in the location field, so the suffix is stripped
// wherever a company title is stored or repaired. The place is
// identified from the row's OWN location field first: an unconstrained
// "capitalised words before the state" match is not safe — the first
// version read "Quality Control Macquarie Park" and "Analyst Old
// Toongabbie" as places and stripped both titles down past their role
// words ("Senior Laboratory Technical Support Specialist",
// "Microbiology"), which then failed the title-anchored relevance
// rules and cost the rows their place in the list.
function stripTrailingLocationFromTitle(title: string, location: string = ""): string {
  const t = title.replace(/\s+/g, " ").trim();
  const cleanHead = (h: string) => h.replace(/[\s,;–—|-]+$/, "").trim();
  const loc = location.replace(/\s+/g, " ").trim();
  // 1. The row's own location label appended verbatim.
  if (loc.length >= 4 && t.length > loc.length + 8 && t.toLowerCase().endsWith(loc.toLowerCase())) {
    const head = cleanHead(t.slice(0, t.length - loc.length));
    if (head.length >= 8) return head;
  }
  // 2. "<Place>, <State>(, Australia)" where the place is the town the
  //    location field itself names — with a place-name prefix where
  //    the ad uses one ("Old Toongabbie" in the Baxter title against
  //    its stored location "Toongabbie, Sydney NSW").
  const stateSuffix = new RegExp(`,\\s*${AU_STATE_TAIL_RE}(?:,\\s*Australia)?$`);
  if (stateSuffix.test(t)) {
    const beforeState = t.replace(stateSuffix, "");
    const town = (loc.includes(",") ? (loc.split(",")[0] ?? "") : townNameOf(loc)).trim();
    if (town.length >= 3) {
      // Prefixed forms first: the bare town is a suffix of "Old
      // Toongabbie" too, and matching it first would leave the "Old"
      // stranded on the title ("Microbiology Analyst Old").
      const prefixes = ["Old ", "New ", "Mount ", "Mt ", "Port ", "Lake ", "Fort ", "St ", "North ", "South ", "East ", "West ", "Upper ", "Lower ", ""];
      for (const prefix of prefixes) {
        const place = `${prefix}${town}`;
        if (beforeState.toLowerCase().endsWith(` ${place.toLowerCase()}`)) {
          const head = cleanHead(beforeState.slice(0, beforeState.length - place.length));
          if (head.length >= 8) return head;
        }
      }
    }
    // 3. Generic fallback for when the location field names no town: a
    //    one- or two-word capitalised place containing no role words,
    //    and a head that still names a role.
    const ROLE_WORD = /\b(quality|control|assurance|laboratory|lab|analyst|technician|specialist|officer|manager|engineer|scientist|technologist|coordinator|associate|assistant|support|senior|junior|lead|supervisor|inspector|auditor|chemist|microbiologist)\b/i;
    const words = beforeState.split(" ");
    for (const n of [2, 1]) {
      if (words.length <= n) continue;
      const place = words.slice(words.length - n).join(" ");
      if (!/^[A-Z][A-Za-z'’.-]*(?:\s+[A-Z][A-Za-z'’.-]*)?$/.test(place)) continue;
      if (ROLE_WORD.test(place)) continue;
      const head = cleanHead(words.slice(0, words.length - n).join(" "));
      if (head.length >= 8 && ROLE_WORD.test(head)) return head;
    }
  }
  return t;
}

function scrubCompanyChrome(text: string, hints: { title?: string; company?: string } = {}): string {
  if (!text.trim()) return text;
  const cleanTitle = (hints.title ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  const lines = text
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 0 && !/^[-•·×*]+$/.test(l));
  if (!lines.length) return text;

  const probe = (l: string) => l.replace(/^[-•*]\s+/, "").trim();
  const isCookieLine = (l: string) => /use of cookies|this (website|site) uses cookies|we use cookies/i.test(l);
  const isButtonLine = (l: string) => /^(apply|apply now|apply now »|save job|save for later|view saved jobs|start applying with linkedin|start|please wait\.*|loading\.*|search|search jobs|clear|accept|close|sign up|sign in|register|log ?in|create alert|save filters|close filter window|show more options|explore this location|explore the local area)$/i.test(l);
  const isChromeLine = (l: string) => {
    const p = probe(l);
    return /^--?>$/.test(p)
      || isCookieLine(p)
      || isButtonLine(p)
      || /skip to (main )?content/i.test(p)
      || /subscribe to job alerts|existing applicant login|candidate login|employee login/i.test(p)
      || /^filter by\b/i.test(p)
      || /^language( navigation)?$/i.test(p)
      || /link opens in a new window$/i.test(p)
      || /^take a look at the map/i.test(p)
      || /^jump to:?$/i.test(p);
  };
  const isMetaLine = (l: string) => {
    const p = probe(l);
    if (p.length >= 90) return false;
    return /^(job\s*(no|id|number)|requisition\s*(id|no|number)|req)\s*[:#]/i.test(p)
      || /^(job\s*(id|no)|req|requisition\s*id)\s+\S/i.test(p)
      || /^(work type|location|categories|category|job category|job function|employment type|division|department)\s*:/i.test(p)
      || /^location$/i.test(p)
      || /^location\s+\S/i.test(p)
      || /^job category\s+\S/i.test(p)
      || /^date posted\b/i.test(p)
      || /^posted\s+(on\s+)?\d/i.test(p);
  };
  const isPlaceLine = (l: string) => {
    const p = probe(l);
    if (p.length >= 60) return false;
    return new RegExp(`^(?:[A-Z][A-Za-z'’.-]+(?:\\s+[A-Z][A-Za-z'’.-]+){0,3},\\s*)?${AU_STATE_TAIL_RE}(?:,\\s*Australia)?$`).test(p)
      || /^[A-Z][A-Za-z'’.\- ]{1,38},$/.test(p)
      || /^Australia$/.test(p);
  };
  const isBodyLine = (l: string) => {
    const t = probe(l);
    if (t.length >= 90) return true;
    if (t.length >= 45 && /[.!?…]["')\]]?$/.test(t)) return true;
    return false;
  };

  // Head scan: everything before the ad body is furniture — nav items,
  // filter labels, form fields, the page-title echo and the ad's own
  // heading line, and the meta block under it (job number, work type,
  // location, category, date posted). The body starts at the first
  // body-shaped line, or at a short section heading ("A bit about us",
  // "Overview", "We are Suntory Oceania") directly above one.
  let start = -1;
  const scanLimit = Math.min(lines.length, 240);
  for (let i = 0; i < scanLimit; i++) {
    const line = lines[i] as string;
    const p = probe(line);
    const low = p.toLowerCase();
    if (isChromeLine(line)) continue;
    if (cleanTitle && low === cleanTitle) continue;
    if (cleanTitle && low.includes(cleanTitle) && p.length <= cleanTitle.length + 70) continue;
    if (isBodyLine(line)) { start = i; break; }
    if (isMetaLine(line) || isPlaceLine(line)) continue;
    if (p !== line && p.length < 45) continue;
    if (p.length <= 60) {
      const next = lines.slice(i + 1, i + 4).map(probe).find((n) => n.length > 0 && !isChromeLine(n) && !isMetaLine(n));
      if (next && isBodyLine(next)) { start = i; break; }
      continue;
    }
  }
  if (start < 0) {
    const kept = lines.filter((l) => !isChromeLine(l));
    const joined = kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    return (joined.length >= 200 ? joined : text).slice(0, 20000);
  }
  // Tail: footer furniture starts at a recognisable anchor — a
  // similar-jobs block, a related-content carousel, a talent-network
  // signup, a "Powered by" credit or the legal links.
  const tailAnchors = [
    /^similar (roles|jobs)\b/i,
    /^find similar jobs\b/i,
    /^recently viewed\b/i,
    /^current opportunities\b/i,
    /^related content\b/i,
    /^our stories\b/i,
    /^join (our|the) talent (network|community)\b/i,
    /^powered by\b/i,
    /^view all (of our )?(available )?opportunities\b/i,
    /^site map\b/i,
    /^back to search results\b/i,
    /^search results$/i,
    /^send me jobs like these\b/i,
    /^cookie policy\b/i,
    /^privacy (policy|notice)\b/i,
    /^legal notice\b/i,
    /copyright ©|©\s*\d{4}/i,
  ];
  let end = lines.length;
  let keptChars = 0;
  for (let i = start; i < lines.length; i++) {
    const p = probe(lines[i] as string);
    if (keptChars > 400 && tailAnchors.some((re) => re.test(p))) { end = i; break; }
    keptChars += p.length;
  }
  const body = lines.slice(start, end).filter((l) => !isChromeLine(l));
  const joined = body.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (joined.length < 300 && text.trim().length >= 300) {
    const kept = lines.filter((l) => !isChromeLine(l));
    return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 20000);
  }
  return joined.slice(0, 20000);
}

/* ---------------- Target-company career pages ----------------
   The 50-company target list researched 4 Dec 2026 (~/workspace/
   top-50-target-companies.md) is the authority for every URL below —
   none is guessed. Phase 1 (EASY — public listing readable as plain
   text, a public ATS JSON API, or a public sitemap whose job pages are
   server-rendered) runs inside every refreshJobs call AND standalone
   every morning via refreshEasyCompanyJobs — measured 4 Dec 2026, its
   ATS batch alone takes ~29s, which starved it at the tail of the
   board fetch, so it now has its own action and its own daily
   schedule. Phase 2 (JS-HEAVY) runs weekly / on demand via
   refreshCompanyJobs through the connected Firecrawl account, to
   conserve credits.
   Reclassification of 4 Dec 2026 (boards & career-page research,
   every route re-verified live that day):
   - Twelve companies moved OFF Firecrawl to direct fetch: Goodman
     Fielder (Springboard search page), Arnott's / George Weston Foods
     / Ferrero (SuccessFactors search pages, startrow pagination),
     Mars / Lion / McCain / Evolve Scientific / Bayside Group (public
     sitemaps + server-rendered job pages), Randstad (jobs embedded in
     the listing page), ALS (Workday CXS API — it was already read
     that way, just filed under the weekly pass).
   - Mondelez, Fonterra and Simplot moved INTO the Firecrawl pass:
     their "easy" pages are empty shells to a direct fetch (Gatsby /
     Avature / SuccessFactors-link shells), so the daily pass had been
     silently finding nothing there.
   - PepsiCo was tested once through Firecrawl on 4 Dec 2026: the
     listing page loads but NO job listings render through it (iCIMS +
     AWS WAF), so it was left out of the Firecrawl pass. Woolworths
     passed the same test once its real job-search page is used (the
     homepage exposes no jobs; the search page does).
   Direct-feed build (8 Dec 2026, from the 4 Dec stream-3 research,
   every endpoint re-verified live before wiring):
   - Bega Group and Baxter join Saputo / ALS on the Workday CXS API
     (begacheese.wd3 / baxter.wd1 — the research had Bega as SEEK-only
     and Baxter as TalentBrew/Firecrawl; both tenants' live job URLs
     surfaced in search and their CXS endpoints answer 200). Workday
     detail reads now also return the posting's own startDate, and
     SmartRecruiters rows their releasedDate — real posting dates,
     not fetch dates. Baxter leaves the Firecrawl pass entirely.
   - Asahi and Swisse move from PageUp listing scrapes to the PageUp
     RSS feed (full ad + pubDate + closing date in one request);
     Noumi moves from a listing scrape to Teamtailor's jobs.json;
     PepsiCo gets a sitemap feed (its job pages carry JobPosting
     JSON-LD with the address country); Fonterra moves OFF Firecrawl
     to its Avature SearchJobs list — server-rendered with real
     "Posted" dates; the old weekly read used the portal root, a
     landing page, which is why it silently found nothing.
   - The company pass is SPLIT in the fetch cycle: the direct feeds
     are their own chunk (Part 6) and the career-page reads the next
     (Part 7). Part 6 timed out on 8 Dec 2026 doing every feed and
     page read in one invocation; each feed is now one small call
     whose jobs store before the next feed starts.
   - Birch & Waite is watched via Employment Hero's public career-page
     API (per-organisation feed — the EH central search does not
     surface every ad, e.g. its QA Officer role), because its own
     careers page carries no listings.
   - v2food gets a cheap daily check of its EthicalJobs company page
     (one HTML fetch; a row is surfaced only if a real job appears —
     it hires rarely and almost never posts on SEEK).
   Not scraped, by design:
   - the SEEK-only companies (Darrell Lea, Sanitarium, Capilano,
     LIPA, Aspen, Intertek, Bundaberg — and v2food's SEEK coverage,
     alongside its EthicalJobs check) — they stay covered by the
     existing SEEK / Indeed passes;
   - Kelly Scientific — its page returned HTTP 502 in the research and
     stays skipped until it loads (re-check monthly);
   - Stone & Wood (roles are Lion roles — the Lion sitemap below
     covers them) and Riviana (hiring runs through the SunRice portal
     below), so shared portals are never double-counted. Fonterra's
     portal (which now serves Lactalis–Mainland Dairy jobs) and
     Lactalis Australia's own Parmalat board are distinct portals,
     with dedup preventing double rows. */

type CompanyTarget = {
  key: string;
  name: string;
  url: string;
  phase: "easy" | "weekly";
  kind: "direct" | "firecrawl" | "workday" | "smartrecruiters" | "employmenthero" | "sitemap" | "successfactors" | "ethicaljobs" | "pageuprss" | "teamtailor" | "pepsico" | "fonterra";
  // Sitemap targets: only URLs matching this pattern are job candidates.
  jobPattern?: string;
  // Sitemap targets whose sitemap is global (McCain): a job page is
  // stored only when its own location data says Australia.
  auCheck?: boolean;
  host?: string;
  tenant?: string;
  site?: string;
  urlBase?: string;
  companyId?: string;
  // Direct-feed targets (PageUp RSS, Teamtailor JSON, PepsiCo sitemap,
  // Fonterra search): the feed's own URL, read by fetchAtsJobsBatch.
  feedUrl?: string;
  // Workday tenants whose postings are all Australian (Bega Group):
  // the feed skips its locationsText filter, whose state tokens a
  // bare town name like "Bega" would fail.
  auOnly?: boolean;
};

// The direct-feed kinds: structured jobs (title, location, full ad,
// the source's own posting date) from one fast request per company —
// no listing scrape, no per-job page reads. They run as their OWN
// fetch chunk (Part 6) ahead of the career-page chunk (Part 7), so a
// slow page read can never again starve or sink the feeds.
const FEED_KINDS: CompanyTarget["kind"][] = ["workday", "smartrecruiters", "employmenthero", "pageuprss", "teamtailor", "pepsico", "fonterra"];

const COMPANY_TARGETS: CompanyTarget[] = [
  // Phase 1 — EASY: direct feeds first (public ATS JSON APIs and the
  // structured feeds verified live 8 Dec 2026 — see the header note).
  { key: "saputo", name: "Saputo Dairy Australia", url: "https://saputo.wd5.myworkdayjobs.com/en-US/Saputo_External_Careers", phase: "easy", kind: "workday", host: "saputo.wd5.myworkdayjobs.com", tenant: "saputo", site: "Saputo_External_Careers", urlBase: "https://saputo.wd5.myworkdayjobs.com/en-US/Saputo_External_Careers" },
  { key: "als", name: "ALS Limited", url: "https://alsglobal.wd103.myworkdayjobs.com/en-us/external", phase: "easy", kind: "workday", host: "alsglobal.wd103.myworkdayjobs.com", tenant: "alsglobal", site: "external", urlBase: "https://alsglobal.wd103.myworkdayjobs.com/en-us/external" },
  // Bega Group DOES run a Workday portal (begacheese.wd3, site
  // Bega_Careers) — the top-50 research missed it because Bega's own
  // site never links it; the tenant and live job URLs surfaced in
  // search results and the CXS endpoint was verified live 8 Dec 2026
  // (37 postings, all Australian). All-AU tenant: auOnly.
  { key: "bega", name: "Bega Group", url: "https://begacheese.wd3.myworkdayjobs.com/Bega_Careers", phase: "easy", kind: "workday", host: "begacheese.wd3.myworkdayjobs.com", tenant: "begacheese", site: "Bega_Careers", urlBase: "https://begacheese.wd3.myworkdayjobs.com/Bega_Careers", auOnly: true },
  // Baxter: applications run on Workday (baxter.wd1, site "baxter") —
  // the CXS feed replaces the weekly Firecrawl read of jobs.baxter.com
  // (TalentBrew, 403 to direct fetch), verified live 8 Dec 2026 (603
  // global postings; the AU ones carry full ads and startDates — the
  // Microbiology Analyst at Old Toongabbie among them).
  { key: "baxter", name: "Baxter Healthcare Australia", url: "https://baxter.wd1.myworkdayjobs.com/baxter", phase: "easy", kind: "workday", host: "baxter.wd1.myworkdayjobs.com", tenant: "baxter", site: "baxter", urlBase: "https://baxter.wd1.myworkdayjobs.com/baxter" },
  { key: "sgs", name: "SGS Australia", url: "https://jobs.smartrecruiters.com/SGS", phase: "easy", kind: "smartrecruiters", companyId: "SGS" },
  // Eurofins was removed from the feeds on 11 Dec 2026: it is a general
  // analytical testing lab, not food science, and is on the general-lab
  // exclusion list. SGS stays — its food labs do food work.
  // PageUp RSS feeds (verified live 8 Dec 2026): one request returns
  // every open role with its FULL ad, real pubDate and closing date —
  // replacing the listing-page scrape for Asahi and Swisse.
  { key: "asahi", name: "Asahi Beverages", url: "https://careers.pageuppeople.com/527/cw/en/listing/", phase: "easy", kind: "pageuprss", feedUrl: "https://careers.pageuppeople.com/527/cw/en/rss" },
  { key: "swisse", name: "Swisse Wellness (H&H Group)", url: "https://careers.pageuppeople.com/783/cw/en/listing/", phase: "easy", kind: "pageuprss", feedUrl: "https://careers.pageuppeople.com/783/cw/en/rss" },
  // Noumi (Teamtailor) JSON Feed: full ads + publish dates in one
  // request (verified live 8 Dec 2026).
  { key: "noumi", name: "Noumi Limited", url: "https://careers.noumi.com.au", phase: "easy", kind: "teamtailor", feedUrl: "https://careers.noumi.com.au/jobs.json" },
  // PepsiCo (iCIMS): the careers sitemap's job pages carry JobPosting
  // JSON-LD with the address country — the feed scans the newest
  // pages and keeps the Australian ones (verified live 8 Dec 2026;
  // low yield by nature — PepsiCo ANZ posts rarely).
  { key: "pepsico", name: "PepsiCo Australia", url: "https://www.pepsicojobs.com/main/jobs?country=Australia", phase: "easy", kind: "pepsico", feedUrl: "https://www.pepsicojobs.com/sitemap.xml" },
  // Fonterra (Avature): the SearchJobs list is server-rendered with
  // real "Posted" dates — the feed pages the global list and keeps
  // the Australian rows (verified live 8 Dec 2026: 32 jobs listed,
  // none Australian that day). Replaces the weekly Firecrawl read of
  // the portal root, which is a landing page with no jobs on it.
  { key: "fonterra", name: "Fonterra Australia", url: "https://careers.fonterra.com/careers/SearchJobs/", phase: "easy", kind: "fonterra", feedUrl: "https://careers.fonterra.com/careers/SearchJobs/" },
  // Birch & Waite via Employment Hero's per-organisation feed (its own
  // careers page carries no listings; the EH central search does not
  // surface every ad — the QA Officer role is the case in point).
  { key: "birchandwaite", name: "Birch & Waite", url: "https://employmenthero.com/jobs/organisations/birchandwaite/", phase: "easy", kind: "employmenthero", companyId: "birchandwaite", urlBase: "https://employmenthero.com/jobs/position/" },
  // Phase 1 — direct listing pages (plain HTML, links carry the jobs).
  { key: "nestle", name: "Nestlé Australia", url: "https://jobdetails.nestle.com/search/?locationsearch=sydney&q&startrow=20", phase: "easy", kind: "direct" },
  { key: "lactalis", name: "Lactalis Australia", url: "https://careers.parmalat.com.au/query/Page/2/", phase: "easy", kind: "direct" },
  { key: "norco", name: "Norco Co-operative", url: "https://jobboards.adlogic.com.au/norco/", phase: "easy", kind: "direct" },
  { key: "suntory", name: "Suntory Oceania", url: "https://careers.suntorybeverageandfood.com/search/?createNewAlert=false&q&locationsearch=Australia+&optionsFacetsDD_customfield1&optionsFacetsDD_country&optionsFacetsDD_city&optionsFacetsDD_state&optionsFacetsDD_zip", phase: "easy", kind: "direct" },
  { key: "astrazeneca", name: "AstraZeneca Australia", url: "http://careers.astrazeneca.com/location/australia-jobs/7684/2077456/2", phase: "easy", kind: "direct" },
  { key: "hoban", name: "Hoban Recruitment", url: "https://www.hoban.com.au/jobs/", phase: "easy", kind: "direct" },
  { key: "talent", name: "Talent International", url: "https://www.talentinternational.com/search-jobs/", phase: "easy", kind: "direct" },
  { key: "younghenrys", name: "Young Henrys", url: "https://younghenrys.com/careers", phase: "easy", kind: "direct" },
  { key: "randstad", name: "Randstad Australia", url: "https://www.randstad.com.au/jobs/", phase: "easy", kind: "direct" },
  // Goodman Fielder: the Springboard SEARCH page (the list root is a
  // JS shell). NZ rows are screened by the NZ guard at store time.
  { key: "goodmanfielder", name: "Goodman Fielder", url: "https://careers.goodmanfielder.com.au/jobtools/jncustomsearch.searchResults?in_organid=17226&in_jobDate=All", phase: "easy", kind: "direct" },
  // SuccessFactors search pages (Australia-scoped), startrow-paginated.
  { key: "arnotts", name: "Arnott's Group", url: "https://careers.arnotts.com/search/?q=&locationsearch=Australia", phase: "easy", kind: "successfactors" },
  { key: "gwf", name: "George Weston Foods", url: "https://careers.gwf.com.au/search/?q=&locationsearch=Australia", phase: "easy", kind: "successfactors" },
  { key: "ferrero", name: "Ferrero Australia", url: "https://jobs.ferrero.com/search/?q=&locationsearch=Australia", phase: "easy", kind: "successfactors" },
  // Sitemap-driven portals: the listing pages are JS shells, but the
  // public sitemap lists every job page and the job pages themselves
  // are server-rendered with structured JobPosting data.
  { key: "mars", name: "Mars Australia", url: "https://careers.mars.com/au/en/sitemap.xml", phase: "easy", kind: "sitemap", jobPattern: "/au/en/job/" },
  { key: "lion", name: "Lion", url: "https://www.lioncareers.com/sitemap.xml", phase: "easy", kind: "sitemap", jobPattern: "/au/en/job/" },
  { key: "mccain", name: "McCain Foods Australia", url: "https://careers.mccain.com/sitemap.xml", phase: "easy", kind: "sitemap", jobPattern: "/job/", auCheck: true },
  { key: "evolve", name: "Evolve Scientific", url: "https://www.evolvescientific.com.au/sitemap.xml", phase: "easy", kind: "sitemap", jobPattern: "/jobs/[a-z0-9-]+-\\d+/" },
  { key: "bayside", name: "Bayside Group", url: "https://www.baysidegroup.com.au/sitemap.xml", phase: "easy", kind: "sitemap", jobPattern: "/job-details/" },
  // v2food on EthicalJobs: a cheap daily check of the company page,
  // not a feed — a row is surfaced only if a real job appears.
  { key: "v2food", name: "v2food", url: "https://www.ethicaljobs.com.au/jobs-at-v2food", phase: "easy", kind: "ethicaljobs" },
  // Phase 2 — JS-HEAVY pages (Firecrawl, weekly / on demand): the
  // SuccessFactors / Avature / Gatsby / Oracle / Eightfold shells that
  // return no job data to a direct fetch, plus the agency boards with
  // no sitemap route (Fuse, Hays). Baxter is Firecrawl-only and
  // at-risk (direct fetch is 403 Akamai). Woolworths is read at its
  // real job-search page, which the Firecrawl test of 4 Dec 2026
  // verified exposes JobDetail links.
  { key: "mondelez", name: "Mondelez Australia (Cadbury)", url: "https://www.mondelezinternational.com/careers/jobs/?&countrycode=AU&stateprovincecode=AUS-NSW", phase: "weekly", kind: "firecrawl" },
  { key: "simplot", name: "Simplot Australia", url: "https://careers.simplot.com", phase: "weekly", kind: "firecrawl" },
  { key: "sunrice", name: "SunRice Group", url: "https://career10.successfactors.com/career?career_ns=job_listing&company=C0001106122P&navBarLevel=JOB_SEARCH&rcm_site_locale=en_US&career_job_req_id=24393", phase: "weekly", kind: "firecrawl" },
  { key: "ccep", name: "Coca-Cola Europacific Partners", url: "https://www.ccep.jobs/", phase: "weekly", kind: "firecrawl" },
  { key: "blackmores", name: "Blackmores Group", url: "https://www.blackmores.com.au/about-us/our-careers", phase: "weekly", kind: "firecrawl" },
  { key: "woolworths", name: "Woolworths Group", url: "https://careers.woolworthsgroup.com.au/en_GB/apply/search-jobs", phase: "weekly", kind: "firecrawl" },
  { key: "fuse", name: "Fuse Recruitment", url: "https://www.fuserecruitment.com/jobs/", phase: "weekly", kind: "firecrawl" },
  { key: "hays", name: "Hays Australia", url: "https://www.hays.com.au/jobs/life-sciences", phase: "weekly", kind: "firecrawl" },
];

// Division / site screens from the source research, applied on top of
// the shared relevance + vegetarian rules: inside groups that also run
// non-vegetarian divisions, only the named food divisions are targets.
const COMPANY_SCREENS: Record<string, RegExp[]> = {
  // George Weston Foods: Tip Top / Mauri baking only — skip Don smallgoods.
  gwf: [/\bdon(?![\w'])/i, /smallgoods/i],
  // Nestlé: skip Purina (pet food).
  nestle: [/purina/i],
  // SunRice: skip CopRice (animal feed).
  sunrice: [/coprice/i],
  // Simplot: the Bathurst frozen-veg site is the target, not Kelso seafood.
  simplot: [/\bkelso\b/i],
  // Agencies cover every manufacturer including meat processors and pet
  // food — pet-food client roles are screened out here; meat-client
  // roles are caught by the shared vegetarian filter on the ad text.
  evolve: [/pet\s?food/i],
  fuse: [/pet\s?food/i],
  bayside: [/pet\s?food/i],
};

function companyScreenBlocked(key: string, title: string, text: string): boolean {
  const pats = COMPANY_SCREENS[key];
  if (!pats) return false;
  const hay = `${title}\n${text.slice(0, 2500)}`;
  return pats.some((p) => p.test(hay));
}

// A listing-page link is a job candidate when its visible text reads like
// a role title (not navigation chrome) and its href looks like a job page.
const GENERIC_LINK_TEXT = /^(apply( now| online)?|view( job| details| all jobs| all)?|learn more|read more|more info|details|search( jobs)?|see all( jobs)?|back|next|previous|prev|sign in|log in|register|join( now)?|home|careers|jobs|menu|contact( us)?|about( us)?|express(ion)? of interest|submit|go|click here|find out more|discover more|explore|all jobs|browse jobs|job search|saved jobs|job alerts?|create alert|share|print|email|follow( us)?)$/i;

function candidateTitleOk(title: string): boolean {
  if (titleIsFoodRole(title)) return true;
  return /\b(quality|technologist|technician|analyst|scientist|officer|coordinator|specialist|manager|supervisor|brewer|chemist|microbiolog|auditor|inspector|engineer|operator|assistant)\b/i.test(title);
}

// Some boards (Hoban) link every job with the same "Read more" anchor
// text and carry the title in the URL slug instead
// ("…/bh-313004-administration-assistant"). When the anchor text is
// generic, the slug is the title source.
function titleFromSlug(url: string): string {
  try {
    const seg = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
    const cleaned = seg.replace(/^(bh|job|ref|id)?-?\d{3,}-/i, "").replace(/-\d{3,}$/, "");
    const words = cleaned.replace(/-/g, " ").trim();
    if (words.split(" ").filter(Boolean).length < 2) return "";
    return words.replace(/\b\w/g, (c) => c.toUpperCase());
  } catch {
    return "";
  }
}

function extractJobCandidates(
  links: { href: string; text: string }[],
  baseUrl: string,
): { title: string; url: string }[] {
  const out: { title: string; url: string }[] = [];
  const seen = new Set<string>();
  for (const l of links) {
    let text = l.text.replace(/\s+/g, " ").trim();
    let resolved: URL;
    try {
      resolved = new URL(l.href, baseUrl);
    } catch {
      continue;
    }
    if (resolved.protocol !== "https:" && resolved.protocol !== "http:") continue;
    const path = resolved.pathname.toLowerCase();
    if (!/(job|career|vacanc|position|listing|opportunit)/.test(path)) continue;
    if (text.length < 5 || text.length > 140 || GENERIC_LINK_TEXT.test(text)) {
      text = titleFromSlug(resolved.toString());
      if (!text) continue;
    }
    if (/privacy|terms|cookie|sitemap|accessibility/i.test(text)) continue;
    const url = resolved.toString();
    if (url === baseUrl || seen.has(url)) continue;
    if (!candidateTitleOk(text)) continue;
    seen.add(url);
    out.push({ title: text, url });
  }
  return out.slice(0, 30);
}

// Some portals repeat the same address segments in their structured
// location string (Evolve: "Werribee, Victoria, Australia, Werribee,
// Victoria, Australia, …"). Collapse an exact repetition to one copy.
function dedupeRepeatedLocation(loc: string): string {
  const parts = loc.split(",").map((p) => p.trim()).filter(Boolean);
  for (let unit = 1; unit <= Math.floor(parts.length / 2); unit++) {
    if (parts.length % unit !== 0) continue;
    const base = parts.slice(0, unit).join(", ");
    let repeats = true;
    for (let i = unit; i < parts.length; i += unit) {
      if (parts.slice(i, i + unit).join(", ") !== base) { repeats = false; break; }
    }
    if (repeats) return base;
  }
  return loc;
}

// Sitemap-driven portals (Mars, Lion, McCain, Evolve, Bayside): the
// sitemap lists every job page URL and the title rides in the slug.
// Bayside slugs read "Laboratory Analyst In Scientific Jobs 1822588" —
// the "in <category> jobs" tail is category furniture, not title.
function extractSitemapCandidates(urls: string[], target: CompanyTarget): { title: string; url: string }[] {
  if (!target.jobPattern) return [];
  const re = new RegExp(target.jobPattern);
  const out: { title: string; url: string }[] = [];
  const seen = new Set<string>();
  for (const u of urls) {
    if (!re.test(u) || seen.has(u)) continue;
    seen.add(u);
    const title = titleFromSlug(u).replace(/\s+In\s+.+\s+Jobs$/i, "").trim();
    if (!title || !candidateTitleOk(title)) continue;
    out.push({ title, url: u });
  }
  return out.slice(0, 40);
}

// EthicalJobs company pages link each live job from the company page
// itself (…/members/<company>/<job-slug>); the page says "0 jobs" when
// there are none, in which case no such links exist and the check is a
// no-op — exactly the cheap periodic check v2food needs.
function extractEthicalJobsCandidates(
  links: { href: string; text: string }[],
  baseUrl: string,
): { title: string; url: string }[] {
  const out: { title: string; url: string }[] = [];
  const seen = new Set<string>();
  for (const l of links) {
    let resolved: URL;
    try {
      resolved = new URL(l.href, baseUrl);
    } catch {
      continue;
    }
    if (!/\/members\/[^/]+\/[^/]+/i.test(resolved.pathname)) continue;
    const url = resolved.toString();
    if (url === baseUrl || seen.has(url)) continue;
    const text = l.text.replace(/\s+/g, " ").trim();
    if (text.length < 5 || text.length > 140 || GENERIC_LINK_TEXT.test(text)) continue;
    if (!candidateTitleOk(text)) continue;
    seen.add(url);
    out.push({ title: text, url });
  }
  return out.slice(0, 12);
}

// Firecrawl markdown carries links as [text](url) — the same candidate
// extraction applies to the JS-heavy listing pages.
function extractMarkdownCandidates(markdown: string, baseUrl: string): { title: string; url: string }[] {
  const links: { href: string; text: string }[] = [];
  const re = /\[([^\]]{3,200})\]\((https?:[^)\s]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(markdown)) !== null) {
    if (m[1] && m[2]) links.push({ text: m[1], href: m[2] });
  }
  return extractJobCandidates(links, baseUrl);
}

type CompanyStoreOutcome = "added" | "duplicate" | "irrelevant" | "meat" | "expired";

// Stores one company-career-page job under sourceBoard "Company" with the
// company recorded, after the SAME gates every board row passes: the
// division screen, the title-anchored relevance rules, the vegetarian
// filter, the printed-expiry check, and a real full description (a
// company row is never snippet-only or company-less by construction).
// Dedup is by normalised URL, then title+location, then title+company —
// most company-page roles duplicate a SEEK row and are counted as such.
async function storeCompanyJobRow(
  ctx: Ctx,
  seen: { urls: Set<string>; keys: Set<string>; companyKeys: Set<string> },
  excluded: string,
  now: Date,
  target: CompanyTarget,
  row: { title: string; location: string; url: string; fullText: string },
  // A posting date the source itself supplied as data (Employment
  // Hero's created_at, a portal's structured datePosted) — preferred
  // over a date parsed out of the ad text, which these sources do not
  // print.
  postedAtOverride?: Date | null,
): Promise<CompanyStoreOutcome> {
  const db = ctx.db<typeof schema>();
  const rawText = row.fullText.slice(0, 20000);
  // The printed posting date is read from the RAW page text first — the
  // chrome scrub below drops the "Date posted" meta line it sits on.
  const printedDate = printedPostedDate(rawText, now);
  // Titles are cleaned of any trailing location string and the ad text
  // is scrubbed of page chrome (nav, cookie banner, filter panels) at
  // this single choke point, so every company fetch path — ATS feeds,
  // direct listing/job-page reads, Firecrawl weekly reads — stores the
  // ad body only, and the snippet (cut from the same text below) opens
  // with the ad, never the furniture.
  const title = stripTrailingLocationFromTitle(row.title, row.location).slice(0, 300);
  const company = target.name.slice(0, 200);
  const fullText = scrubCompanyChrome(rawText, { title, company: target.name });
  if (!title || fullText.trim().length < 300) return "irrelevant";
  if (companyScreenBlocked(target.key, title, fullText)) return "irrelevant";
  // Trans-Tasman employers (Asahi's PageUp board lists NZ roles too)
  // advertise New Zealand jobs on the same portal — those are not in
  // the user's areas and are never stored. The check reads the ad's own
  // location line and unambiguous NZ place names only: company
  // boilerplate like "facilities across Australia and New Zealand"
  // appears in genuine AU ads too and must not block them.
  const headText = fullText.slice(0, 3000);
  // The NZ place-name screen only applies when the row's OWN location
  // does not plainly say Australia: a global employer's boilerplate
  // lists every office it has (Eurofins' ads name Auckland in the
  // company blurb of a Dandenong role), and screening the head text
  // alone dropped genuine AU feed rows on 8 Dec 2026. An ad that
  // prints "Location: NZ / New Zealand" is still always screened.
  const locSaysAu = /australia|new south wales|victoria|queensland|south australia|western australia|tasmania|northern territory|\bnsw\b|\bvic\b|\bqld\b|\btas\b|\bact\b|\bnt\b/i.test(row.location);
  if (/location:\s*(nz|new zealand)\b/i.test(headText)
    || (!locSaysAu && /\b(papakura|auckland|wellington|christchurch|tauranga|whangarei|invercargill|queenstown|hamilton|dunedin|napier|rotorua|nelson|palmerston north|new plymouth|gisborne|whanganui)\b/i.test(headText))) return "irrelevant";
  const normUrl = normalizeJobUrl(row.url);
  if (seen.urls.has(normUrl)) return "duplicate";
  // General-lab / biotech exclusion (11 Dec 2026) — a hard store-time
  // exclusion, unlike vegetarian (filter-only).
  if ((await labGate(ctx, company, fullText)).excluded) return "irrelevant";
  if (!isRelevantJob(title, company, fullText)) return "irrelevant";
  // PR / citizenship internship filter (11 Dec 2026): an internship
  // that explicitly requires Australian PR or citizenship is dropped
  // at ingest on every internship source, company pages included —
  // counted with the filtered rows here; the internship fetch
  // receipt counts it separately as prFiltered. Ordinary jobs are
  // never checked.
  if (isInternshipListing(title, fullText) && prExclusionIn(fullText).excluded) return "irrelevant";
  // Vegetarian is filter-only (fix 4): meat employers are STORED and
  // hidden by the list filter. Classification is cached per company
  // (layer 2) so a later generic JD from the same employer still flags.
  await cacheCompanyClassification(ctx, company, fullText, excluded);
  if (isExpiredListing(fullText, now)) return "expired";
  // Location fallback: some company ads state only a state ("Location:
  // Victoria") that the gazetteer derivation doesn't cover — record the
  // state the ad itself names rather than leaving the row unstated.
  let location = row.location.trim();
  if (!location) {
    const stateMatch = fullText.slice(0, 3000).match(/\b(Victoria|Queensland|South Australia|Western Australia|Northern Territory|Australian Capital Territory)\b/);
    if (stateMatch && stateMatch[1]) location = stateMatch[1];
  }
  location = location.slice(0, 200);
  // A company row whose OWN stated location is plainly overseas does
  // not belong in an Australian job list — Evolve Scientific, an
  // Australian agency, also lists roles in Kuala Lumpur. The check
  // reads the location string only (ad boilerplate mentioning other
  // countries never triggers it), and any location naming Australia or
  // an Australian state is always safe.
  if (location
    && !/australia|new south wales|tasmania|victoria|queensland|south australia|western australia|northern territory|australian capital|\bnsw\b|\bvic\b|\bqld\b|\btas\b|\bact\b|\bnt\b/i.test(location)
    && /\b(malaysia|singapore|indonesia|thailand|vietnam|philippines|india|china|hong kong|japan|korea|united states|usa|canada|mexico|brazil|united kingdom|england|scotland|ireland|germany|france|spain|italy|netherlands|belgium|switzerland|austria|poland|dubai|uae|saudi arabia|south africa|kenya|nigeria|egypt|israel|turkey|pakistan|bangladesh|sri lanka|myanmar|cambodia|fiji|papua new guinea)\b/i.test(location)) return "irrelevant";
  const key = jobIdentityKey(title, location);
  const companyKey = jobCompanyKey(title, company);
  if (seen.keys.has(key) || (companyKey !== "" && seen.companyKeys.has(companyKey))) return "duplicate";  seen.urls.add(normUrl);
  seen.keys.add(key);
  if (companyKey !== "") seen.companyKeys.add(companyKey);
  // The jobs table carries a UNIQUE index on the RAW source_url
  // (migration 0002), while every dedup above keys on the NORMALISED
  // URL. A stored row whose raw URL is byte-identical to this
  // candidate's — a career-page URL already held under another pass's
  // row, which the seeded normalised keys cannot see (the seed is
  // built from normalised forms, and a row stored under a URL variant
  // that normalises differently is invisible to them) — makes the
  // insert itself throw a UNIQUE constraint failure, which is what
  // killed the 4 Dec live run's whole detail batch. Ask the table
  // directly before inserting: a raw-URL twin is a duplicate,
  // whatever the normalised keys say.
  const rawTwin = await db.select({ id: schema.jobs.id }).from(schema.jobs)
    .where(eq(schema.jobs.sourceUrl, row.url)).limit(1);
  if (rawTwin.length) return "duplicate";
  const postedAt = postedAtOverride ?? printedDate;
  try {
    await db.insert(schema.jobs).values({
      title,
      company,
      isAgency: isAgencyPoster(company),
      location,
      sourceBoard: "Company",
      sourceUrl: row.url,
      snippet: fullText.replace(/\s+/g, " ").slice(0, 1200),
      fullDescription: fullText,
      descriptionSource: `Full listing via ${target.name} career page`,
      descriptionFetchedAt: now,
      salary: cleanSalary(extractSalary(fullText)),
      postedHint: postedAt ? `Posted ${formatSydneyDate(postedAt)}` : "",
      postedAt,
      saved: false,
      fetchedAt: now,
      createdAt: now,
    });
  } catch (e) {
    // A twin stored between the check above and this insert (or any
    // residual raw-URL twin the check could not see) is a duplicate,
    // not a failure — never let it abort the batch.
    if (/unique constraint failed:\s*jobs\.source_url/i.test(errText(e))) return "duplicate";
    throw e;
  }
  return "added";
}

// One direct feed's outcome for the fetch receipt: what the feed
// returned, what the store path kept, and the error when it failed —
// recorded per feed (8 Dec 2026) so a feed's yield is never a guess.
type FeedResult = {
  key: string;
  name: string;
  returned: number;
  added: number;
  duplicates: number;
  error: string;
};

// A feed location that is ONLY a state ("New South Wales", "VIC"):
// the ad text usually names the town, and a town-level label beats a
// bare state in the list's location filters.
const STATE_ONLY_LOCATION = /^(new south wales|victoria|queensland|south australia|western australia|tasmania|northern territory|australian capital territory|nsw|vic|qld|sa|wa|tas|act|nt)$/i;

// Runs the direct-feed sources (Workday / SmartRecruiters / Employment
// Hero / PageUp RSS / Teamtailor JSON / PepsiCo sitemap / Fonterra
// search) for the given targets and stores what passes. Shared by the
// daily Phase 1 pass and the weekly pass. Returns error lines plus a
// per-feed result for the receipt. Each source gets its OWN privileged
// call, and its jobs are stored BEFORE the next source is fetched:
// the Workday tenants page through hundreds of global postings (ALS
// alone lists 589), a combined batch sat at the edge of the host's
// per-call wall-clock budget on 4 Dec 2026, and the old
// fetch-everything-then-store shape meant a run killed mid-way (the
// 8 Dec 2026 Part 6 timeout) stored nothing at all.
async function runAtsTargets(
  ctx: Ctx,
  targets: CompanyTarget[],
  seen: { urls: Set<string>; keys: Set<string>; companyKeys: Set<string> },
  excluded: string,
  now: Date,
  tallies: Map<string, { added: number; duplicates: number }>,
): Promise<{ errors: string[]; feeds: FeedResult[] }> {
  const errors: string[] = [];
  const feeds: FeedResult[] = [];
  const ats = targets.filter((t) => FEED_KINDS.includes(t.kind));
  for (const t of ats) {
    const tally = tallies.get(t.key) ?? { added: 0, duplicates: 0 };
    tallies.set(t.key, tally);
    const feed: FeedResult = { key: t.key, name: t.name, returned: 0, added: 0, duplicates: 0, error: "" };
    feeds.push(feed);
    let r: { jobs: { title: string; location: string; url: string; description: string; postedDate: string }[]; error: string } | undefined;
    try {
      const res = await ctx.executePrivileged(Privileged.fetchAtsJobsBatch, {
        sources: [{
          key: t.key,
          kind: t.kind as "workday" | "smartrecruiters" | "employmenthero" | "pageuprss" | "teamtailor" | "pepsico" | "fonterra",
          host: t.host ?? "",
          tenant: t.tenant ?? "",
          site: t.site ?? "",
          urlBase: t.urlBase ?? "",
          companyId: t.companyId ?? "",
          feedUrl: t.feedUrl ?? "",
          auOnly: t.auOnly ?? false,
        }],
      });
      r = res.results.find((x) => x.key === t.key) ?? res.results[0];
    } catch (e) {
      feed.error = errText(e);
      errors.push(`${t.name}: its direct feed could not run this run (${feed.error}).`);
      continue;
    }
    if (!r) { feed.error = "the feed did not answer"; errors.push(`${t.name}: its direct feed did not answer this run.`); continue; }
    if (r.error) { feed.error = r.error; errors.push(`${t.name}: its direct feed reported a problem (${r.error}).`); continue; }
    feed.returned = r.jobs.length;
    if (t.kind === "employmenthero") {
      // State what the watch actually found, so a missing role is a
      // stated fact in the pass notes, never a silent nothing (the
      // feed is the organisation's complete open-roles list — verified
      // against its org page, 4 Dec 2026).
      const titles = r.jobs.map((j) => j.title).filter(Boolean);
      errors.push(titles.length
        ? `${t.name} (Employment Hero): ${titles.length} open role${titles.length === 1 ? "" : "s"} listed — ${titles.join("; ")}. Only roles passing the food/QA title screen are stored.`
        : `${t.name} (Employment Hero): the feed answered with no open roles right now.`);
    }
    if (r.jobs.length > 0 && r.jobs.every((j) => j.description.trim().length < 300)) {
      errors.push(`${t.name}: its job ads came back without readable descriptions, so none could be stored (company-page jobs are only kept with a full ad).`);
    }
    for (const j of r.jobs) {
      // Workday tenants can be global (ALS lists worldwide): only
      // Australian roles belong in this list. An auOnly tenant (Bega)
      // is Australian by construction and skips the check — its
      // locations are bare town names with no state token to match.
      if (t.kind === "workday" && !t.auOnly && j.location
        && !/australia|nsw|new south wales|tasmania|victoria|queensland|south australia|western australia|northern territory|australian capital/i.test(j.location)) {
        continue;
      }
      if (companyScreenBlocked(t.key, j.title, j.description)) continue;
      const boardLoc = (j.location || "").replace(/,?\s*Australia\s*$/i, "").trim();
      let location = boardLoc ? (deriveLocation("", boardLoc) || boardLoc) : deriveLocation(j.title, j.description);
      if (boardLoc && STATE_ONLY_LOCATION.test(boardLoc)) {
        // A bare-state label (Swisse's RSS gives "New South Wales",
        // Noumi's JSON a state name): prefer the town the ad itself
        // names when one can be derived.
        const fromText = deriveLocation(j.title, j.description);
        if (fromText && !STATE_ONLY_LOCATION.test(fromText)) location = fromText;
      }
      // The feed's own posting date (Workday startDate, SmartRecruiters
      // releasedDate, PageUp pubDate, Teamtailor date_published,
      // Employment Hero created_at, Fonterra's printed Posted date) —
      // a future or unparseable value is ignored (never stored).
      let postedOverride: Date | null = null;
      if (j.postedDate) {
        const d = new Date(j.postedDate);
        if (!Number.isNaN(d.getTime()) && d.getTime() <= now.getTime() + 86400000) postedOverride = d;
      }
      // One role whose insert fails must not abort the rest of the
      // feed (the 4 Dec live run lost a whole batch this way): the
      // failure is named per role, with the real error, and the
      // remaining roles still store.
      let outcome: CompanyStoreOutcome;
      try {
        outcome = await storeCompanyJobRow(ctx, seen, excluded, now, t, {
          title: j.title, location, url: j.url, fullText: j.description,
        }, postedOverride);
      } catch (e) {
        errors.push(`${t.name}: the role "${j.title}" could not be stored this run (${errText(e)}) — it is retried on the next pass.`);
        continue;
      }
      if (outcome === "added") { tally.added++; feed.added++; }
      else if (outcome === "duplicate") { tally.duplicates++; feed.duplicates++; }
    }
  }
  return { errors, feeds };
}

function errText(e: unknown): string {
  const clean = (s: string) => s.replace(/\s+/g, " ").trim();
  const outer = clean(e instanceof Error ? e.message : String(e));
  // Drizzle's "Failed query: <sql> params: …" message names the query,
  // not the failure — the actual SQLite error (constraint, datatype,
  // unbindable value) rides in `cause`, and a note that only quotes the
  // SQL is undiagnosable (the 4 Dec live run's insert failure hid
  // exactly this way). Surface the cause chain first-class.
  const chain: string[] = [];
  let cur: unknown = (e as { cause?: unknown } | null)?.cause;
  for (let depth = 0; depth < 3 && cur; depth++) {
    const msg = clean(cur instanceof Error ? cur.message : String(cur));
    if (msg && msg !== outer && !chain.includes(msg)) chain.push(msg);
    cur = (cur as { cause?: unknown }).cause;
  }
  if (chain.length) {
    return `${outer.slice(0, 120)} [cause: ${chain.join(" ← ").slice(0, 240)}]`.slice(0, 400);
  }
  return outer.slice(0, 300);
}

// The Phase 1 (EASY) company pass over the given targets, shared by
// refreshJobs and the standalone refreshEasyCompanyJobs action, in two
// isolated halves (8 Dec 2026 split): the direct feeds and the
// career-page reads. Measured 4 Dec 2026: the ATS batch alone (Saputo
// Workday paging + SmartRecruiters detail reads) takes ~29s and the
// direct listing pages ~5s, before any job-page reads — appended to
// the end of refreshJobs the whole pass died on the budget, and on
// 8 Dec 2026 Part 6 timed out the same way with nothing stored. Every
// step is isolated and stores as it goes: a step that fails pushes a
// note carrying the REAL error and the remaining steps still run, so
// one slow feed can no longer take the direct pages down with it.
// The direct-feeds half of the Phase 1 pass (8 Dec 2026 split): every
// feed-kind target, one small privileged call each, jobs stored before
// the next feed starts. Runs as its own fetch chunk (Part 6) so the
// slower career-page reads (Part 7) can never sink it — Part 6 timed
// out on 8 Dec 2026 when the whole pass ran as one invocation.
async function runCompanyFeedsPass(
  ctx: Ctx,
  targets: CompanyTarget[],
  seen: { urls: Set<string>; keys: Set<string>; companyKeys: Set<string> },
  excluded: string,
  now: Date,
): Promise<{ tallies: Map<string, { added: number; duplicates: number }>; notes: string[]; feeds: FeedResult[] }> {
  const tallies = new Map<string, { added: number; duplicates: number }>();
  for (const t of targets) tallies.set(t.key, { added: 0, duplicates: 0 });
  const notes: string[] = [];
  let feeds: FeedResult[] = [];
  try {
    const res = await runAtsTargets(ctx, targets, seen, excluded, now, tallies);
    feeds = res.feeds;
    for (const e of res.errors) notes.push(`Company pages — ${e}`);
  } catch (e) {
    notes.push(`Company pages: the direct company feeds could not run this run (${errText(e)}) — they retry on the next pass.`);
  }
  for (const t of targets) {
    const tally = tallies.get(t.key);
    if (!tally) continue;
    if (tally.added > 0 || tally.duplicates > 0) {
      notes.push(`Company pages — ${t.name}: ${tally.added} new${tally.duplicates > 0 ? `, ${tally.duplicates} already in the list (mostly via SEEK/Indeed)` : ""}.`);
    }
  }
  return { tallies, notes, feeds };
}

// The career-page half of the Phase 1 pass: the listing pages that
// have no direct feed (plain listings, SuccessFactors search pages,
// sitemap portals, the EthicalJobs check), then the capped batch of
// individual job-page reads. Its own fetch chunk (Part 7).
async function runCompanyPagesPass(
  ctx: Ctx,
  targets: CompanyTarget[],
  seen: { urls: Set<string>; keys: Set<string>; companyKeys: Set<string> },
  excluded: string,
  now: Date,
  detailCap: number,
): Promise<{ tallies: Map<string, { added: number; duplicates: number }>; notes: string[] }> {
  const tallies = new Map<string, { added: number; duplicates: number }>();
  for (const t of targets) tallies.set(t.key, { added: 0, duplicates: 0 });
  const notes: string[] = [];

  const listingTargets = targets.filter(
    (t) => t.kind === "direct" || t.kind === "successfactors" || t.kind === "sitemap" || t.kind === "ethicaljobs",
  );
  type Candidate = { target: CompanyTarget; title: string; url: string };
  const candidates: Candidate[] = [];
  const candidateUrls = new Set<string>();
  const acceptCandidate = (target: CompanyTarget, c: { title: string; url: string }) => {
    // Goodman Fielder's Springboard refs encode the country: GFNZ refs
    // are New Zealand jobs on the same search page — never candidates.
    if (target.key === "goodmanfielder" && /gfnz/i.test(c.url)) return;
    if (seen.urls.has(normalizeJobUrl(c.url))) {
      const tally = tallies.get(target.key);
      if (tally) tally.duplicates++;
      return;
    }
    if (candidateUrls.has(normalizeJobUrl(c.url))) return;
    if (companyScreenBlocked(target.key, c.title, "")) return;
    candidateUrls.add(normalizeJobUrl(c.url));
    candidates.push({ target, title: c.title, url: c.url });
  };
  if (listingTargets.length) {
    try {
      const listings = await ctx.executePrivileged(Privileged.fetchCompanyPagesDirect, {
        pages: listingTargets.map((t) => ({ key: t.key, url: t.url })),
      });
      const listingByKey = new Map(listings.pages.map((p) => [p.key, p]));
      const unreadable: string[] = [];
      const sfFollowUps: { key: string; url: string; target: CompanyTarget }[] = [];
      for (const t of listingTargets) {
        const page = listingByKey.get(t.key);
        if (!page || !page.ok) { unreadable.push(t.name); continue; }
        if (t.kind === "sitemap") {
          for (const c of extractSitemapCandidates(page.urls, t)) acceptCandidate(t, c);
        } else if (t.kind === "ethicaljobs") {
          for (const c of extractEthicalJobsCandidates(page.links, t.url)) acceptCandidate(t, c);
        } else {
          for (const c of extractJobCandidates(page.links, t.url)) acceptCandidate(t, c);
          if (t.kind === "successfactors") {
            // SuccessFactors pages its results (10–25 per page depending
            // on the tenant): when page 1 came back full, queue the next
            // startrow pages — the step is the tenant's own page size,
            // counted from page 1's distinct job links.
            const jobLinks = new Set(
              page.links
                .map((l) => { try { return new URL(l.href, t.url).toString(); } catch { return ""; } })
                .filter((u) => /\/job\//.test(u)),
            );
            if (jobLinks.size >= 10) {
              for (const start of [jobLinks.size, jobLinks.size * 2, jobLinks.size * 3]) {
                sfFollowUps.push({ key: `${t.key}#${start}`, url: `${t.url}&startrow=${start}`, target: t });
              }
            }
          }
        }
      }
      if (sfFollowUps.length) {
        try {
          const more = await ctx.executePrivileged(Privileged.fetchCompanyPagesDirect, {
            pages: sfFollowUps.map((f) => ({ key: f.key, url: f.url })),
          });
          const moreByKey = new Map(more.pages.map((p) => [p.key, p]));
          for (const f of sfFollowUps) {
            const page = moreByKey.get(f.key);
            if (!page || !page.ok) continue;
            for (const c of extractJobCandidates(page.links, f.target.url)) acceptCandidate(f.target, c);
          }
        } catch {
          // Pagination is a bonus read — page 1's jobs are already in.
        }
      }
      if (unreadable.length) {
        notes.push(`Company pages: ${unreadable.length} career page${unreadable.length === 1 ? "" : "s"} could not be read this run (${unreadable.join(", ")}) — ${unreadable.length === 1 ? "it is" : "they are"} retried on the next pass.`);
      }
    } catch (e) {
      notes.push(`Company pages: the direct career-page reads failed this run (${errText(e)}) — retried on the next pass.`);
    }
  }
  // Read the candidate job pages themselves (one batch, capped): a
  // company row is only stored with its full advertisement. Real
  // food-role titles are read first, so generic manager / supervisor
  // titles cannot spend the batch before them.
  candidates.sort((a, b) => Number(titleIsFoodRole(b.title)) - Number(titleIsFoodRole(a.title)));
  const detailBatch = candidates.slice(0, detailCap);
  if (detailBatch.length) {
    const storeFailures: string[] = [];
    try {
      const details = await ctx.executePrivileged(Privileged.fetchCompanyPagesDirect, {
        pages: detailBatch.map((c, i) => ({ key: String(i), url: c.url })),
      });
      const detailByKey = new Map(details.pages.map((p) => [p.key, p]));
      for (let i = 0; i < detailBatch.length; i++) {
        const cand = detailBatch[i] as Candidate;
        const page = detailByKey.get(String(i));
        if (!page || !page.ok) continue;
        // Structured job data embedded in the page (JSON-LD JobPosting
        // on the Phenom portals, __NEXT_DATA__ at Evolve) is the ad's
        // own record — preferred over the scraped page text, which on
        // those portals carries the whole page around the ad.
        const st = page.structured;
        const hasStructured = st && st.description.trim().length >= 300;
        const fullText = hasStructured ? st.description : page.text;
        if (fullText.trim().length < 300) continue;
        if (cand.target.auCheck) {
          // Global sitemap (McCain): the job's own location data must
          // say Australia before the row belongs in this list.
          const locHay = `${st?.location ?? ""}\n${fullText.slice(0, 1500)}`;
          if (!/australia/i.test(locHay)) continue;
        }
        const title = (hasStructured && st.title) ? st.title : cand.title;
        const rawLoc = hasStructured ? dedupeRepeatedLocation(st.location) : "";
        const location = rawLoc
          ? (deriveLocation("", rawLoc) || rawLoc)
          : deriveLocation(title, fullText);
        let postedOverride: Date | null = null;
        if (hasStructured && st.datePosted) {
          const d = new Date(st.datePosted);
          if (!Number.isNaN(d.getTime()) && d.getTime() <= now.getTime() + 86400000) postedOverride = d;
        }
        // Per-row isolation: one role whose insert fails (the 4 Dec
        // live run: a single bad insert aborted the loop and every
        // later role in the batch — Evolve's seven included — was
        // never attempted) is named and skipped; the rest still store.
        let outcome: CompanyStoreOutcome;
        try {
          outcome = await storeCompanyJobRow(ctx, seen, excluded, now, cand.target, {
            title, location, url: cand.url, fullText,
          }, postedOverride);
        } catch (e) {
          storeFailures.push(`${cand.target.name} — "${title}": ${errText(e)}`);
          continue;
        }
        const tally = tallies.get(cand.target.key);
        if (tally) {
          if (outcome === "added") tally.added++;
          else if (outcome === "duplicate") tally.duplicates++;
        }
      }
    } catch (e) {
      notes.push(`Company pages: reading the individual job pages failed this run (${errText(e)}) — the listings found are retried on the next pass.`);
    }
    if (storeFailures.length) {
      notes.push(`Company pages: ${storeFailures.length} listing${storeFailures.length === 1 ? "" : "s"} could not be stored this run (${storeFailures.join("; ")}) — the rest of the batch was stored, and ${storeFailures.length === 1 ? "it is" : "they are"} retried on the next pass.`);
    }
  }
  for (const t of targets) {
    const tally = tallies.get(t.key);
    if (!tally) continue;
    if (tally.added > 0 || tally.duplicates > 0) {
      notes.push(`Company pages — ${t.name}: ${tally.added} new${tally.duplicates > 0 ? `, ${tally.duplicates} already in the list (mostly via SEEK/Indeed)` : ""}.`);
    }
  }
  return { tallies, notes };
}

// The full Phase 1 pass (feeds half + pages half), kept for the
// standalone daily action and the weekly pass's named-company
// re-checks; refreshJobs runs the two halves as separate chunks.
async function runEasyCompanyPass(
  ctx: Ctx,
  targets: CompanyTarget[],
  seen: { urls: Set<string>; keys: Set<string>; companyKeys: Set<string> },
  excluded: string,
  now: Date,
  detailCap: number,
): Promise<{ tallies: Map<string, { added: number; duplicates: number }>; notes: string[]; feeds: FeedResult[] }> {
  const feedsHalf = await runCompanyFeedsPass(ctx, targets, seen, excluded, now);
  const pagesHalf = await runCompanyPagesPass(ctx, targets, seen, excluded, now, detailCap);
  const tallies = new Map<string, { added: number; duplicates: number }>();
  for (const t of targets) {
    const a = feedsHalf.tallies.get(t.key) ?? { added: 0, duplicates: 0 };
    const b = pagesHalf.tallies.get(t.key) ?? { added: 0, duplicates: 0 };
    tallies.set(t.key, { added: a.added + b.added, duplicates: a.duplicates + b.duplicates });
  }
  return { tallies, notes: [...feedsHalf.notes, ...pagesHalf.notes], feeds: feedsHalf.feeds };
}

/* ---------------- Space settings (Adzuna keys etc.) ---------------- */

async function loadSetting(ctx: Ctx, key: string): Promise<string> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.settings).where(eq(schema.settings.key, key)).limit(1);
  return rows[0]?.value ?? "";
}

async function saveSetting(ctx: Ctx, key: string, value: string): Promise<void> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select({ key: schema.settings.key }).from(schema.settings).where(eq(schema.settings.key, key)).limit(1);
  if (rows[0]) {
    await db.update(schema.settings).set({ value }).where(eq(schema.settings.key, key));
  } else {
    await db.insert(schema.settings).values({ key, value });
  }
}

/* ---------------- Fetch run receipt + failed-chunk tracking ----------------
   (7 Dec 2026 fix.) The scheduled fetch used to run silently: one
   no-argument invocation raced a 75-second soft budget from a stored
   chunk cursor, covered only a chunk or two, skipped failed chunks
   until the next full cycle, and left nothing on screen to say it had
   run at all. Now:
   - every fetch run (scheduled or manual, board fetch or company pass)
     writes a RECEIPT to the settings table — when it ran, which parts
     ran, how many jobs each part stored, every rate-limit / timeout /
     board error it met and how many retries that board needed — and
     the Jobs tab shows it via getFetchReceipt;
   - the scheduled board fetch runs exactly ONE chunk per invocation
     (the six staggered morning schedule entries in space.json give
     every chunk its own run with its own full time budget, spread out
     so the boards are not bursted);
   - a chunk that stores ZERO jobs while recording board errors is
     marked FAILED (refresh_failed_chunks): the chunk cursor never
     advances past it, and the next scheduled run retries it before
     moving on, so a LinkedIn 429 at 6am costs one slot, not a day. */

type FetchIssue = {
  board: string;
  kind: "rate_limit" | "timeout" | "error";
  detail: string;
  retries: number;
};

/* One internship source's counts in an internship fetch receipt
   (11 Dec 2026): what the source returned, what was stored, and how
   the rest fell away — duplicates, filtered by the gates, expired,
   and prFiltered (dropped for explicitly requiring Australian PR /
   citizenship, which a temporary-visa holder cannot satisfy). */
type InternshipFetchCounts = {
  returned: number;
  stored: number;
  duplicates: number;
  filtered: number;
  expired: number;
  prFiltered: number;
};

type FetchReceipt = {
  at: string;
  kind: string;
  origin: "scheduled" | "manual";
  summary: string;
  parts: { label: string; added: number; failed: boolean }[];
  issues: FetchIssue[];
  retryNotes: string[];
  pendingParts: string[];
  // Per-feed results (8 Dec 2026): which direct company feeds ran,
  // how many jobs each returned and stored, and its error when it
  // failed. Absent on receipts written before the feeds build.
  feeds?: FeedResult[];
  // Per-source internship counts (11 Dec 2026): the board searches
  // and Prosple, recorded separately by fetchInternships. Absent on
  // every other receipt.
  internshipCounts?: { searches: InternshipFetchCounts; prosple: InternshipFetchCounts };
};

const FETCH_RECEIPT_KEY = "fetch_receipt";
const FAILED_CHUNKS_KEY = "refresh_failed_chunks";

async function saveFetchReceipt(ctx: Ctx, receipt: FetchReceipt): Promise<void> {
  try {
    await saveSetting(ctx, FETCH_RECEIPT_KEY, JSON.stringify(receipt));
  } catch {
    // The receipt is reporting, never a reason to fail the fetch itself.
  }
}

async function loadFetchReceipt(ctx: Ctx): Promise<FetchReceipt | null> {
  const raw = await loadSetting(ctx, FETCH_RECEIPT_KEY);
  if (!raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as FetchReceipt;
    if (typeof parsed?.at !== "string" || !Array.isArray(parsed.parts)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function loadFailedChunks(ctx: Ctx): Promise<number[]> {
  const raw = await loadSetting(ctx, FAILED_CHUNKS_KEY);
  if (!raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((x): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0))].sort((a, b) => a - b);
  } catch {
    return [];
  }
}

async function saveFailedChunks(ctx: Ctx, chunks: number[]): Promise<void> {
  try {
    await saveSetting(ctx, FAILED_CHUNKS_KEY, JSON.stringify([...new Set(chunks)].sort((a, b) => a - b)));
  } catch {
    // Tracking is best-effort; the cursor rule below still protects the run.
  }
}

// Classifies a board error's text for the receipt: rate limits and
// timeouts are named as what they are, everything else is a plain error.
function classifyIssueKind(text: string): FetchIssue["kind"] {
  if (/429|999|rate.?limit|too many requests/i.test(text)) return "rate_limit";
  if (/timed? ?out|timeout|deadline/i.test(text)) return "timeout";
  return "error";
}

// The full fetch's chunk plan, shared by refreshJobs and
// getFetchReceipt so the receipt's part labels always match the parts
// the fetch itself runs: groups of five search phrases, then the
// web-search/Jora chunk, then the direct company feeds chunk, then
// the target-company career-pages chunk (the 8 Dec 2026 split — the
// feeds used to share one chunk with the slower page reads, and that
// chunk timed out with nothing stored).
function fetchChunkPlan(targetRoles: string): { phrases: string[]; totalChunks: number; label: (idx: number) => string } {
  const phrases = getSearchPhrases(targetRoles)
    .map((r) => r.replace(/\s*\/\s*/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const groups = Math.ceil(phrases.length / 5);
  const totalChunks = groups + 3;
  const label = (idx: number): string => {
    if (idx < groups) {
      const g = phrases.slice(idx * 5, idx * 5 + 5);
      return `role searches ${idx * 5 + 1}–${idx * 5 + g.length} of ${phrases.length} (${g.join(", ")})`;
    }
    if (idx === groups) return "web search & Jora";
    if (idx === groups + 1) return "direct company feeds";
    return "target-company career pages";
  };
  return { phrases, totalChunks, label };
}

/* ---------------- Apify LinkedIn daily fetch (step 2, 8 Dec 2026) ----
   The Apify wiring's second step: a DAILY fetch that runs the
   curious_coder/linkedin-jobs-scraper actor for the target roles and adds
   the LinkedIn rows the guest search misses when LinkedIn rate-limits
   this host. ADDITIVE ONLY — refreshJobs and its LinkedIn guest search
   are untouched; this runs alongside them on its own schedule.

   Coverage: the actor takes ONE keywords string per run, so covering
   all 20 search phrases means rotating runs — 4 phrases a day, the
   rotation cursor persisted in settings, every phrase covered every
   5 days. Each run asks only for jobs posted in the last 24 hours
   (the actor's datePosted "past24Hours", confirmed in its input
   schema), so a run never re-buys jobs an earlier run already paid
   for; anything it does return twice is deduped space-side anyway
   (the actor does not honour excludeJobIds — verified 8 Dec 2026).

   Budget (the hard constraint — FREE plan, $5/month, no card, runs
   blocked rather than billed when spent): every run is capped by the
   platform run options maxItems 12 + maxTotalChargeUsd 0.05 as query
   parameters (the only cap that works on this actor). Worst case per
   day: 4 runs × 12 results × $0.002 = $0.096; worst case per month
   (31 days): $2.98 — under the ~$4 ceiling with room for the user's
   manual test runs. A persisted monthly spend counter adds a second
   lock: once the month's recorded Apify fetch spend reaches $3.50 no
   new runs start until the month rolls over.

   Async, like the test: startApifyFetch returns as soon as the runs
   are started (run ids persisted as a pending batch); collectApifyFetch
   polls the pending runs, stores finished runs' jobs through the same
   relevance gate / vegetarian company classification / dedup as every
   structured row, and writes the receipt. Collection happens when the
   user opens the app (the Jobs tab and the profile card both collect
   opportunistically) or at the next start, whichever comes first —
   nothing ever waits on the actor inside one action. */

const APIFY_PHRASES_PER_DAY = 4;
const APIFY_MAX_ITEMS_PER_RUN = 12;
const APIFY_MAX_CHARGE_PER_RUN_USD = 0.05;
const APIFY_PRICE_PER_RESULT_USD = 0.002;
const APIFY_MONTH_GUARD_USD = 3.5;
const APIFY_PENDING_KEY = "apify_pending_runs";
const APIFY_ROTATION_KEY = "apify_rotation_cursor";
const APIFY_MONTH_SPEND_KEY = "apify_month_spend";
const APIFY_RECEIPT_KEY = "apify_fetch_receipt";
const APIFY_LAST_START_KEY = "apify_last_start_day";

// The Apify rotation uses exactly the phrases the board fetch uses,
// normalised the same way (slashes to spaces) — one source of truth.
function apifyPlanPhrases(targetRolesRaw: string): string[] {
  return getSearchPhrases(targetRolesRaw)
    .map((r) => r.replace(/\s*\/\s*/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function apifyWorstCaseDailyUsd(): number {
  return APIFY_PHRASES_PER_DAY * APIFY_MAX_ITEMS_PER_RUN * APIFY_PRICE_PER_RESULT_USD;
}

function sydneyDateKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SYDNEY_TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(d);
}

function sydneyMonthKey(d: Date): string {
  return sydneyDateKey(d).slice(0, 7);
}

type ApifyPendingRun = {
  runId: string;
  phrase: string;
  status: "running" | "succeeded" | "failed";
  returned: number;
  stored: number;
  duplicates: number;
  filtered: number;
  costUsd: number;
  error: string;
};

type ApifyPendingBatch = {
  startedAt: string;
  startedOn: string;
  origin: "scheduled" | "manual";
  phrases: string[];
  runs: ApifyPendingRun[];
};

type ApifyFetchReceipt = {
  at: string;
  phrases: string[];
  returned: number;
  stored: number;
  duplicates: number;
  filtered: number;
  costUsd: number;
  errors: string[];
  note: string;
};

async function loadApifyPending(ctx: Ctx): Promise<ApifyPendingBatch | null> {
  const raw = await loadSetting(ctx, APIFY_PENDING_KEY);
  if (!raw.trim()) return null;
  try {
    const v = JSON.parse(raw) as ApifyPendingBatch;
    if (!v || !Array.isArray(v.runs) || typeof v.startedAt !== "string") return null;
    return v;
  } catch {
    return null;
  }
}

async function loadApifyReceipt(ctx: Ctx): Promise<ApifyFetchReceipt | null> {
  const raw = await loadSetting(ctx, APIFY_RECEIPT_KEY);
  if (!raw.trim()) return null;
  try {
    const v = JSON.parse(raw) as ApifyFetchReceipt;
    if (!v || typeof v.at !== "string" || !Array.isArray(v.phrases)) return null;
    return v;
  } catch {
    return null;
  }
}

async function loadApifyMonthSpend(ctx: Ctx, now: Date): Promise<number> {
  const raw = await loadSetting(ctx, APIFY_MONTH_SPEND_KEY);
  if (!raw.trim()) return 0;
  try {
    const v = JSON.parse(raw) as { month?: string; usd?: number };
    if (v.month !== sydneyMonthKey(now)) return 0;
    return typeof v.usd === "number" && Number.isFinite(v.usd) ? v.usd : 0;
  } catch {
    return 0;
  }
}

async function addApifyMonthSpend(ctx: Ctx, now: Date, add: number): Promise<void> {
  if (!(add > 0)) return;
  const cur = await loadApifyMonthSpend(ctx, now);
  await saveSetting(ctx, APIFY_MONTH_SPEND_KEY, JSON.stringify({
    month: sydneyMonthKey(now),
    usd: Math.round((cur + add) * 10000) / 10000,
  }));
}

/* ---------------- Apollo outreach contacts (11 Dec 2026) ----------------
   One persistent contacts list (the `contacts` table) backs the
   job-card "Find people to email" button, the Companies tab and the
   chat management actions — every surface reads and writes the same
   rows. The rules that protect the user's Apollo credits:
   - showing saved contacts for a company is always free and always
     comes first; a fresh Apollo search runs only when the company has
     no saved contacts, or when the user explicitly asks for more;
   - People Search itself is free (names, titles, locations, LinkedIn
     URLs) and every NEW person it returns is saved immediately, so
     the next tap for that company finds them in the list;
   - an email reveal is per person, never bulk: before any reveal the
     list is checked by name + company and by email, and a person
     already saved with an email is shown from the list at zero cost;
   - the monthly reveal counter lives in the settings table under
     `apollo_reveals_<YYYY-MM>` (Sydney month) and only counts reveals
     that actually returned an email (a miss costs no credit). */

const APOLLO_KEY_SETTING = "apollo_api_key";
const APOLLO_REVEALS_KEY_PREFIX = "apollo_reveals_";

// Decision-maker titles from the outreach strategy (11 Dec 2026):
// quality / food-safety / R&D leadership first; HR and talent titles
// are the fallback only when no primary contact exists at a company.
const APOLLO_PRIMARY_TITLES = [
  "Quality Manager", "QA Manager", "Quality Assurance Manager",
  "Site Quality Manager", "National Quality Manager",
  "Regional Quality Manager", "Group Quality Manager",
  "Head of Quality", "Food Safety Manager", "R&D Manager",
  "NPD Manager", "Product Development Manager", "Laboratory Manager",
  "QC Manager", "Quality Control Manager", "Regulatory Affairs Manager",
];
const APOLLO_SECONDARY_TITLES = [
  "Talent Acquisition Manager", "Recruitment Manager",
  "HR Business Partner", "Human Resources Manager",
  "People and Culture Manager",
];

// Company matching for the contacts list: case/punctuation-insensitive
// with corporate filler words dropped, so "Bega Group", "Bega" and
// "Bega Group Pty Ltd" are the same company, while "Goodman Fielder"
// and "Goodman Fielder Australia" also meet.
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

type ContactRow = typeof schema.contacts.$inferSelect;

const contactOutShape = z.object({
  id: z.number(),
  name: z.string(),
  title: z.string(),
  company: z.string(),
  location: z.string(),
  email: z.string(),
  linkedinUrl: z.string(),
  source: z.string(),
  foundAt: z.string(),
  emailSent: z.boolean(),
  emailSentDate: z.string(),
  replied: z.boolean(),
  repliedDate: z.string(),
  hasApolloId: z.boolean(),
});

type ContactOut = z.infer<typeof contactOutShape>;

function contactOut(row: ContactRow): ContactOut {
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    company: row.company,
    location: row.location,
    email: row.email,
    linkedinUrl: row.linkedinUrl,
    source: row.source,
    foundAt: row.foundAt ? row.foundAt.toISOString() : "",
    emailSent: row.emailSent,
    emailSentDate: row.emailSentDate,
    replied: row.replied,
    repliedDate: row.repliedDate,
    hasApolloId: row.apolloId.trim().length > 0,
  };
}

async function loadAllContacts(ctx: Ctx): Promise<ContactRow[]> {
  const db = ctx.db<typeof schema>();
  return db.select().from(schema.contacts).orderBy(asc(schema.contacts.company), asc(schema.contacts.name));
}

// The dedupe heart of the feature: a person is "already saved" when a
// row matches on name + company, or on the email itself (a revealed
// address must never be bought twice, even under a name variant).
function findSavedContact(
  rows: ContactRow[],
  name: string,
  company: string,
  email: string = "",
): ContactRow | null {
  const pk = personKey(name);
  const ck = companyKey(company);
  const em = email.trim().toLowerCase();
  if (em) {
    const byEmail = rows.find((r) => r.email.trim().toLowerCase() === em);
    if (byEmail) return byEmail;
  }
  return rows.find((r) => personKey(r.name) === pk && companyKey(r.company) === ck) ?? null;
}

async function apolloRevealsThisMonth(ctx: Ctx, now: Date): Promise<number> {
  const raw = (await loadSetting(ctx, APOLLO_REVEALS_KEY_PREFIX + sydneyMonthKey(now))).trim();
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

async function bumpApolloReveals(ctx: Ctx, now: Date): Promise<number> {
  const next = (await apolloRevealsThisMonth(ctx, now)) + 1;
  await saveSetting(ctx, APOLLO_REVEALS_KEY_PREFIX + sydneyMonthKey(now), String(next));
  return next;
}

/* A contact the job ad itself names ("for more information contact
   Jane Smith, Quality Manager…", "please contact…", "applications to
   …"). Deliberately conservative: a capitalised first + last name
   right after a contact phrase, with an optional title after a comma
   kept only when it reads like a job title — a wrong name presented
   as the ad's contact would be worse than none. */
const AD_CONTACT_TITLE_HINT = /manager|officer|consultant|recruiter|coordinator|director|lead|partner|head|advisor|specialist|executive/i;

function extractAdContact(text: string): { name: string; title: string } | null {
  if (!text) return null;
  const nameRe = "([A-Z][a-zA-Z'\\u2019-]+(?:\\s+(?:[A-Z]\\.|[A-Z][a-zA-Z'\\u2019-]+)){1,2})";
  const patterns = [
    new RegExp(`(?:please\\s+)?contact\\s+${nameRe}(?:\\s*,\\s*([^.,\\n]{3,60}))?`, "i"),
    new RegExp(`for\\s+(?:more\\s+)?(?:information|enquiries|queries)[^.,\\n]{0,40}?contact\\s+${nameRe}(?:\\s*,\\s*([^.,\\n]{3,60}))?`, "i"),
    new RegExp(`enquiries\\s+to\\s+${nameRe}(?:\\s*,\\s*([^.,\\n]{3,60}))?`, "i"),
    new RegExp(`applications?\\s+(?:should\\s+be\\s+)?(?:sent\\s+)?to\\s+${nameRe}(?:\\s*,\\s*([^.,\\n]{3,60}))?`, "i"),
    new RegExp(`${nameRe}\\s+(?:on|at)\\s+[\\w.+-]+@[\\w-]+\\.[\\w.]+`),
  ];
  for (const re of patterns) {
    const m = text.match(re);
    const rawName = m?.[1]?.trim() ?? "";
    if (!rawName) continue;
    // Guard against sentence fragments the capitalisation let through
    // ("Contact Our Team", "Contact The Office").
    if (/^(our|the|us|a|an)\b/i.test(rawName)) continue;
    const rawTitle = (m?.[2] ?? "").trim();
    return { name: rawName, title: AD_CONTACT_TITLE_HINT.test(rawTitle) ? rawTitle : "" };
  }
  return null;
}

// SANITISED EXPORT: no seeded contacts. Contacts are personal data
// (names + work emails) and must never be published; each person builds
// their own contacts list locally in the space.
const SEED_CONTACTS: { name: string; title: string; company: string; location: string; email: string }[] = [];

// Seeded-email reveal counter (sanitised export: no seeds, count 0).
const SEED_REVEALS_MONTH = "";
const SEED_REVEALS_COUNT = 0;

async function seedContactsList(ctx: Ctx): Promise<number> {
  const db = ctx.db<typeof schema>();
  const rows = await loadAllContacts(ctx);
  const foundAt = new Date();
  let inserted = 0;
  for (const s of SEED_CONTACTS) {
    if (findSavedContact(rows, s.name, s.company, s.email)) continue;
    const [row] = await db.insert(schema.contacts).values({
      name: s.name,
      title: s.title,
      company: s.company,
      location: s.location,
      email: s.email,
      linkedinUrl: "",
      apolloId: "",
      source: "Seed contacts",
      foundAt,
      emailSent: false,
      emailSentDate: "",
      replied: false,
      repliedDate: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();
    if (row) { rows.push(row); inserted += 1; }
  }
  // Keep the monthly reveal counter at least the seeded count (0 in
  // the sanitised export), without lowering a recorded count.
  const counterKey = APOLLO_REVEALS_KEY_PREFIX + SEED_REVEALS_MONTH;
  const recorded = Number.parseInt((await loadSetting(ctx, counterKey)).trim(), 10);
  if (!Number.isFinite(recorded) || recorded < SEED_REVEALS_COUNT) {
    await saveSetting(ctx, counterKey, String(SEED_REVEALS_COUNT));
  }
  return inserted;
}

// The LinkedIn job id is the strongest dedup axis for Apify rows: the
// brief requires dedupe by LinkedIn job ID before storing, because the
// same ad can come back with a differently-slugged URL (the actor's
// `link` carries the slug + tracking parameters; the guest search
// stores the bare /jobs/view/<id> form).
function linkedinIdFromUrl(url: string): string {
  const m = url.match(/jobs\/view\/(\d{6,})/) ?? url.match(/currentJobId=(\d{6,})/) ?? url.match(/-(\d{6,})(?:[/?#]|$)/);
  return m?.[1] ?? "";
}

type ApifySeen = {
  urls: Set<string>;
  keys: Set<string>;
  companyKeys: Set<string>;
  linkedinIds: Set<string>;
};

async function buildApifySeen(ctx: Ctx): Promise<ApifySeen> {
  const db = ctx.db<typeof schema>();
  const existing = await db.select().from(schema.jobs);
  const linkedinIds = new Set<string>();
  for (const e of existing) {
    if (/linkedin\.com/i.test(e.sourceUrl)) {
      const id = linkedinIdFromUrl(e.sourceUrl);
      if (id) linkedinIds.add(id);
    }
  }
  return {
    urls: new Set(existing.map((e) => normalizeJobUrl(e.sourceUrl))),
    keys: new Set(existing.map((e) => jobIdentityKey(e.title, e.location))),
    companyKeys: new Set(existing.map((e) => jobCompanyKey(e.title, e.company)).filter((k) => k !== "")),
    linkedinIds,
  };
}

// The store path for Apify rows — a standalone twin of refreshJobs'
// storeStructuredRow (which is a closure inside that action and stays
// untouched): LinkedIn-ID dedup first, then the garbled-row guard, the
// title-anchored relevance gate, the vegetarian company classification
// cache, the expiry screen, the location cross-check, and the
// URL / title+location / title+company dedup axes, with a raw-URL twin
// pre-check and UNIQUE-to-duplicate handling at insert.
async function storeApifyJobRow(
  ctx: Ctx,
  job: { linkedinId: string; title: string; company: string; location: string; url: string; description: string; salary: string; postedAt: string },
  seen: ApifySeen,
  excluded: string,
  now: Date,
): Promise<"stored" | "duplicate" | "filtered"> {
  const db = ctx.db<typeof schema>();
  const linkedinId = job.linkedinId || linkedinIdFromUrl(job.url);
  if (linkedinId && seen.linkedinIds.has(linkedinId)) return "duplicate";
  // Store the canonical guest-search URL form so later guest/Apify
  // copies of the same ad dedupe on the normalised URL too.
  const url = linkedinId ? `https://www.linkedin.com/jobs/view/${linkedinId}` : job.url.trim();
  if (!url) return "filtered";
  const normUrl = normalizeJobUrl(url);
  if (seen.urls.has(normUrl)) return "duplicate";
  const title = job.title.slice(0, 300);
  const company = job.company.slice(0, 200);
  const fullText = job.description ? cleanJobMarkdown(job.description) : "";
  if (!company.trim() && fullText.trim().length < 120) return "filtered";
  // General-lab / biotech exclusion (11 Dec 2026) — a hard store-time
  // exclusion, unlike vegetarian (filter-only).
  if ((await labGate(ctx, company, fullText || title)).excluded) return "filtered";
  const relevant = fullText.trim().length >= 300
    ? isRelevantJob(title, company, fullText)
    : isPlausibleRoleTitle(title, company);
  if (!relevant) return "filtered";
  // Vegetarian is filter-only: never excluded at store time; the
  // company classification is cached so the list filter can flag the
  // employer even on a generic ad.
  await cacheCompanyClassification(ctx, company, fullText || title, excluded);
  if (isExpiredListing(fullText || title, now)) return "filtered";
  const boardLoc = (job.location || "").replace(/,?\s*Australia\s*$/i, "").trim();
  const located = boardLoc ? (deriveLocation("", boardLoc) || boardLoc) : deriveLocation(title, "");
  const derivedLoc = crossCheckedLocation(located, fullText) ?? located;
  const key = jobIdentityKey(title, derivedLoc);
  const companyKey = jobCompanyKey(title, company);
  if (seen.keys.has(key) || (companyKey !== "" && seen.companyKeys.has(companyKey))) return "duplicate";
  const rawTwin = await db.select({ id: schema.jobs.id }).from(schema.jobs)
    .where(eq(schema.jobs.sourceUrl, url)).limit(1);
  if (rawTwin.length) return "duplicate";
  seen.urls.add(normUrl);
  seen.keys.add(key);
  if (companyKey !== "") seen.companyKeys.add(companyKey);
  if (linkedinId) seen.linkedinIds.add(linkedinId);
  const hasFull = fullText.trim().length >= 300;
  const postedAt = printedPostedDate(fullText, now) ?? parsePostedDate(job.postedAt || null, null, now);
  try {
    await db.insert(schema.jobs).values({
      title,
      company,
      isAgency: isAgencyPoster(company),
      location: derivedLoc,
      sourceBoard: "LinkedIn",
      sourceUrl: url,
      snippet: fullText.slice(0, 1200),
      fullDescription: hasFull ? fullText.slice(0, 20000) : "",
      descriptionSource: hasFull ? "Full listing via Apify (LinkedIn actor)" : "",
      descriptionFetchedAt: hasFull ? now : null,
      salary: cleanSalary(job.salary),
      postedHint: postedAt ? `Posted ${formatSydneyDate(postedAt)}` : "",
      postedAt,
      saved: false,
      fetchedAt: now,
      createdAt: now,
    });
  } catch (e) {
    if (/unique constraint failed:\s*jobs\.source_url/i.test(errText(e))) return "duplicate";
    throw e;
  }
  return "stored";
}

// Polls the pending Apify batch once: finished runs have their jobs
// gated + stored and their real cost added to the monthly spend
// counter; when every run is terminal the batch closes — the Apify
// receipt is written (plus a shared fetch receipt for the Jobs tab)
// and the pending state cleared. Returns this call's own tallies.
async function collectApifyPending(ctx: Ctx, token: string): Promise<{
  pending: boolean;
  stillRunning: number;
  returned: number;
  stored: number;
  duplicates: number;
  filtered: number;
  costUsd: number;
  errors: string[];
  batchDone: boolean;
}> {
  const totals = { returned: 0, stored: 0, duplicates: 0, filtered: 0, costUsd: 0 };
  const errors: string[] = [];
  const batch = await loadApifyPending(ctx);
  if (!batch || batch.runs.length === 0) {
    return { pending: false, stillRunning: 0, ...totals, errors, batchDone: false };
  }
  const running = batch.runs.filter((r) => r.status === "running");
  if (running.length) {
    const now = new Date();
    const res = await ctx.executePrivileged(Privileged.apifyFetchLinkedIn, {
      token, mode: "collect", phrases: [], runIds: running.map((r) => r.runId),
      maxItems: APIFY_MAX_ITEMS_PER_RUN, maxChargeUsd: APIFY_MAX_CHARGE_PER_RUN_USD,
    });
    const profile = await loadProfile(ctx);
    const excluded = profile?.excludedIndustries ?? DEFAULT_EXCLUDED_INDUSTRIES;
    const seen = await buildApifySeen(ctx);
    const byId = new Map(res.collected.map((c) => [c.runId, c]));
    let spendAdd = 0;
    for (const run of running) {
      const c = byId.get(run.runId);
      if (!c) continue;
      if (c.status === "running") {
        // Actor runs cap at one hour; a run still "running" two hours
        // after it started will never finish — fail it so the batch
        // can close instead of being polled forever.
        if (now.getTime() - new Date(batch.startedAt).getTime() > 2 * 3600 * 1000) {
          run.status = "failed";
          run.error = "The Apify run never finished and was given up on.";
          errors.push(`${run.phrase}: ${run.error}`);
        }
        continue;
      }
      run.costUsd = c.costUsd;
      spendAdd += c.costUsd;
      totals.costUsd += c.costUsd;
      if (c.status === "failed") {
        run.status = "failed";
        run.error = c.error || "The Apify run failed.";
        errors.push(`${run.phrase}: ${run.error}`);
        continue;
      }
      run.status = "succeeded";
      run.returned = c.jobs.length;
      totals.returned += c.jobs.length;
      if (c.error) errors.push(`${run.phrase}: ${c.error}`);
      for (const job of c.jobs) {
        const outcome = await storeApifyJobRow(ctx, job, seen, excluded, now);
        if (outcome === "stored") { run.stored++; totals.stored++; }
        else if (outcome === "duplicate") { run.duplicates++; totals.duplicates++; }
        else { run.filtered++; totals.filtered++; }
      }
    }
    if (spendAdd > 0) await addApifyMonthSpend(ctx, now, spendAdd);
  }
  const stillRunning = batch.runs.filter((r) => r.status === "running").length;
  if (stillRunning > 0) {
    await saveSetting(ctx, APIFY_PENDING_KEY, JSON.stringify(batch));
    return { pending: true, stillRunning, ...totals, errors, batchDone: false };
  }
  // Batch complete — write both receipts and clear the pending state.
  const receipt: ApifyFetchReceipt = {
    at: new Date().toISOString(),
    phrases: batch.phrases,
    returned: batch.runs.reduce((a, r) => a + r.returned, 0),
    stored: batch.runs.reduce((a, r) => a + r.stored, 0),
    duplicates: batch.runs.reduce((a, r) => a + r.duplicates, 0),
    filtered: batch.runs.reduce((a, r) => a + r.filtered, 0),
    costUsd: Math.round(batch.runs.reduce((a, r) => a + r.costUsd, 0) * 10000) / 10000,
    errors: batch.runs.filter((r) => r.error).map((r) => `${r.phrase}: ${r.error}`),
    note: "",
  };
  await saveSetting(ctx, APIFY_RECEIPT_KEY, JSON.stringify(receipt));
  await saveFetchReceipt(ctx, {
    at: receipt.at,
    kind: "apify-linkedin",
    origin: batch.origin,
    summary: `Apify LinkedIn fetch: ${receipt.returned} job${receipt.returned === 1 ? "" : "s"} returned for ${batch.phrases.length} role searches (${batch.phrases.join(", ")}) — ${receipt.stored} new stored, ${receipt.duplicates} already in the list, ${receipt.filtered} filtered out by the relevance gate. Cost $${receipt.costUsd.toFixed(3)}.`,
    parts: batch.runs.map((r) => ({ label: `Apify LinkedIn — ${r.phrase}`, added: r.stored, failed: r.status === "failed" })),
    issues: receipt.errors.map((e) => ({ board: "LinkedIn (Apify)", kind: classifyIssueKind(e), detail: e, retries: 0 })),
    retryNotes: [],
    pendingParts: [],
  });
  await saveSetting(ctx, APIFY_PENDING_KEY, "");
  return { pending: true, stillRunning: 0, ...totals, errors, batchDone: true };
}

/* ---------------- Scrapling feed import (11 Dec 2026) ----
   The user's Scrapling pipeline (LinkedIn guest search + the Jora
   newest-first feed + the Parmalat / Suntory / Nestlé career pages +
   the Birch & Waite watch, running on the VM) publishes its results
   as one small public JSON file — latest.json in his public
   scrapling-job-feed GitHub repo (public job listings only: no keys,
   no personal details). This import is purely ADDITIVE: it reads
   that one file and runs every row through the SAME relevance gate,
   vegetarian company classification and dedupe the Apify store path
   uses (the store function below is a twin of storeApifyJobRow, the
   same relationship storeApifyJobRow has to refreshJobs'
   storeStructuredRow) — no existing fetch source is touched, and no
   vegetarian filtering happens at import beyond the space's existing
   company classification (filter-only, as everywhere).

   Rows store under sourceBoard "Scrapling" with the row's own feed
   source kept in descriptionSource ("Scrapling feed (LinkedIn)" …).
   Dedupe: normalised URL, title+location, title+company — and for
   LinkedIn rows the numeric job id in the URL (/jobs/view/<digits>),
   checked BEFORE the URL axes, exactly like the Apify path, because
   the same LinkedIn ad arrives from the guest search, Apify and this
   feed under differently-shaped URLs.

   Freshness: the feed's own fetched_at is compared with the last
   imported feed's stamp (scrapling_last_feed_at setting); a feed
   that is not newer is reported as already imported and stores
   nothing. Every import — success, already-imported or failure —
   writes the shared Jobs-tab receipt (kind "scrapling") plus a
   dedicated receipt (scrapling_import_receipt) carrying returned /
   stored / duplicates / filtered / errors and the feed's stamp. */

const SCRAPLING_FEED_URL = "https://raw.githubusercontent.com/MrAnkit007/scrapling-job-feed/main/latest.json";
const SCRAPLING_LAST_FEED_KEY = "scrapling_last_feed_at";
const SCRAPLING_RECEIPT_KEY = "scrapling_import_receipt";

// The feed's per-row source values and the labels they are kept under
// on the stored row (and named by in the receipt's per-source parts).
const SCRAPLING_SOURCE_LABELS: Record<string, string> = {
  linkedin: "LinkedIn",
  jora: "Jora",
  parmalat: "Parmalat (Lactalis)",
  suntory: "Suntory",
  nestle: "Nestlé",
  "birch-waite": "Birch & Waite",
};

function scraplingSourceLabel(source: string): string {
  return SCRAPLING_SOURCE_LABELS[source] ?? (source.trim() || "feed");
}

type ScraplingReceipt = {
  at: string;
  kind: "scrapling";
  feedFetchedAt: string;
  returned: number;
  stored: number;
  duplicates: number;
  filtered: number;
  errors: string[];
  alreadyImported: boolean;
};

type ScraplingFeedRow = {
  title: string;
  company: string;
  location: string;
  url: string;
  postedDate: string;
  snippet: string;
  source: string;
};

// The store path for Scrapling feed rows — a twin of storeApifyJobRow
// (which stays untouched): the garbled-row guard, the title-anchored
// relevance gate, the vegetarian company classification cache
// (filter-only, never a store-time exclusion), the expiry screen, the
// location cross-check, and the URL / title+location / title+company
// dedup axes with a raw-URL twin pre-check and UNIQUE-to-duplicate
// handling at insert. Two differences, both from the feed's shape:
// rows store under board "Scrapling" with their feed source kept in
// descriptionSource, and the LinkedIn-ID dedup + canonical-URL step
// applies only to the feed's LinkedIn rows (its other sources have no
// job-id URL form to canonicalise).
async function storeScraplingJobRow(
  ctx: Ctx,
  job: ScraplingFeedRow,
  seen: ApifySeen,
  excluded: string,
  now: Date,
): Promise<"stored" | "duplicate" | "filtered"> {
  const db = ctx.db<typeof schema>();
  const isLinkedInRow = job.source === "linkedin" || /linkedin\.com/i.test(job.url);
  const linkedinId = isLinkedInRow ? linkedinIdFromUrl(job.url) : "";
  if (linkedinId && seen.linkedinIds.has(linkedinId)) return "duplicate";
  // LinkedIn rows store in the canonical guest-search URL form so
  // later guest / Apify / feed copies of the same ad dedupe on the
  // normalised URL too; every other source keeps its own URL.
  const url = linkedinId ? `https://www.linkedin.com/jobs/view/${linkedinId}` : job.url.trim();
  if (!url || !job.title.trim()) return "filtered";
  const normUrl = normalizeJobUrl(url);
  if (seen.urls.has(normUrl)) return "duplicate";
  const title = job.title.slice(0, 300);
  const company = job.company.slice(0, 200);
  const fullText = job.snippet ? cleanJobMarkdown(job.snippet) : "";
  if (!company.trim() && fullText.trim().length < 120) return "filtered";
  // General-lab / biotech exclusion (11 Dec 2026) — a hard store-time
  // exclusion, unlike vegetarian (filter-only).
  if ((await labGate(ctx, company, fullText || title)).excluded) return "filtered";
  const relevant = fullText.trim().length >= 300
    ? isRelevantJob(title, company, fullText)
    : isPlausibleRoleTitle(title, company);
  if (!relevant) return "filtered";
  // Vegetarian is filter-only: never excluded at store time; the
  // company classification is cached so the list filter can flag the
  // employer even on a generic ad.
  await cacheCompanyClassification(ctx, company, fullText || title, excluded);
  if (isExpiredListing(fullText || title, now)) return "filtered";
  const boardLoc = (job.location || "").replace(/,?\s*Australia\s*$/i, "").trim();
  const located = boardLoc ? (deriveLocation("", boardLoc) || boardLoc) : deriveLocation(title, "");
  const derivedLoc = crossCheckedLocation(located, fullText) ?? located;
  const key = jobIdentityKey(title, derivedLoc);
  const companyKey = jobCompanyKey(title, company);
  if (seen.keys.has(key) || (companyKey !== "" && seen.companyKeys.has(companyKey))) return "duplicate";
  const rawTwin = await db.select({ id: schema.jobs.id }).from(schema.jobs)
    .where(eq(schema.jobs.sourceUrl, url)).limit(1);
  if (rawTwin.length) return "duplicate";
  seen.urls.add(normUrl);
  seen.keys.add(key);
  if (companyKey !== "") seen.companyKeys.add(companyKey);
  if (linkedinId) seen.linkedinIds.add(linkedinId);
  const hasFull = fullText.trim().length >= 300;
  const postedAt = printedPostedDate(fullText, now) ?? parsePostedDate(job.postedDate || null, null, now);
  const label = scraplingSourceLabel(job.source);
  try {
    await db.insert(schema.jobs).values({
      title,
      company,
      isAgency: isAgencyPoster(company),
      location: derivedLoc,
      sourceBoard: "Scrapling",
      sourceUrl: url,
      snippet: fullText.slice(0, 1200),
      fullDescription: hasFull ? fullText.slice(0, 20000) : "",
      descriptionSource: hasFull ? `Full listing via Scrapling feed (${label})` : `Scrapling feed (${label})`,
      descriptionFetchedAt: hasFull ? now : null,
      salary: "",
      postedHint: postedAt ? `Posted ${formatSydneyDate(postedAt)}` : "",
      postedAt,
      saved: false,
      fetchedAt: now,
      createdAt: now,
    });
  } catch (e) {
    if (/unique constraint failed:\s*jobs\.source_url/i.test(errText(e))) return "duplicate";
    throw e;
  }
  return "stored";
}

type ScraplingImportResult = {
  ok: boolean;
  alreadyImported: boolean;
  feedFetchedAt: string;
  returned: number;
  stored: number;
  duplicates: number;
  filtered: number;
  errors: string[];
  message: string;
};

// One import run: read the feed, skip it when it is not newer than
// the last imported one, otherwise gate + store every row and write
// both receipts. A single bad row never kills the import — its error
// is recorded and the row counted as filtered.
async function runScraplingImport(ctx: Ctx, origin: "scheduled" | "manual"): Promise<ScraplingImportResult> {
  const now = new Date();
  let feed: { fetchedAt: string; jobs: ScraplingFeedRow[]; error: string };
  try {
    feed = await ctx.executePrivileged(Privileged.fetchScraplingFeed, { url: SCRAPLING_FEED_URL });
  } catch (e) {
    feed = { fetchedAt: "", jobs: [], error: errText(e) };
  }
  if (feed.error || !feed.fetchedAt) {
    const detail = feed.error || "the feed did not say when it was published";
    const receipt: ScraplingReceipt = {
      at: now.toISOString(), kind: "scrapling", feedFetchedAt: feed.fetchedAt,
      returned: 0, stored: 0, duplicates: 0, filtered: 0, errors: [detail], alreadyImported: false,
    };
    await saveSetting(ctx, SCRAPLING_RECEIPT_KEY, JSON.stringify(receipt));
    await saveFetchReceipt(ctx, {
      at: now.toISOString(),
      kind: "scrapling",
      origin,
      summary: `Scrapling feed import failed — ${detail}. Nothing was stored; the next import will try the feed again.`,
      parts: [{ label: "Scrapling feed", added: 0, failed: true }],
      issues: [{ board: "Scrapling feed", kind: classifyIssueKind(detail), detail, retries: 0 }],
      retryNotes: [],
      pendingParts: [],
    });
    return {
      ok: false, alreadyImported: false, feedFetchedAt: feed.fetchedAt,
      returned: 0, stored: 0, duplicates: 0, filtered: 0, errors: [detail],
      message: `The Scrapling feed import failed — ${detail}. Nothing was stored.`,
    };
  }
  const feedDate = new Date(feed.fetchedAt);
  const feedDateText = Number.isNaN(feedDate.getTime()) ? feed.fetchedAt : formatSydneyDate(feedDate);
  const lastFeedAt = (await loadSetting(ctx, SCRAPLING_LAST_FEED_KEY)).trim();
  const feedTime = Date.parse(feed.fetchedAt);
  const lastTime = Date.parse(lastFeedAt);
  const alreadyImported = !!lastFeedAt && !Number.isNaN(feedTime) && !Number.isNaN(lastTime) && feedTime <= lastTime;
  if (alreadyImported) {
    const message = `The Scrapling feed has not changed since the last import (this feed was published ${feedDateText}) — nothing new to import.`;
    const receipt: ScraplingReceipt = {
      at: now.toISOString(), kind: "scrapling", feedFetchedAt: feed.fetchedAt,
      returned: feed.jobs.length, stored: 0, duplicates: 0, filtered: 0, errors: [], alreadyImported: true,
    };
    await saveSetting(ctx, SCRAPLING_RECEIPT_KEY, JSON.stringify(receipt));
    await saveFetchReceipt(ctx, {
      at: now.toISOString(),
      kind: "scrapling",
      origin,
      summary: `Scrapling feed import: ${message}`,
      parts: [{ label: "Scrapling feed", added: 0, failed: false }],
      issues: [],
      retryNotes: [],
      pendingParts: [],
    });
    return {
      ok: true, alreadyImported: true, feedFetchedAt: feed.fetchedAt,
      returned: feed.jobs.length, stored: 0, duplicates: 0, filtered: 0, errors: [], message,
    };
  }
  const profile = await loadProfile(ctx);
  const excluded = profile?.excludedIndustries ?? DEFAULT_EXCLUDED_INDUSTRIES;
  const seen = await buildApifySeen(ctx);
  let stored = 0;
  let duplicates = 0;
  let filtered = 0;
  const errors: string[] = [];
  const perSource = new Map<string, { returned: number; stored: number }>();
  for (const job of feed.jobs) {
    const src = job.source || "feed";
    const tally = perSource.get(src) ?? { returned: 0, stored: 0 };
    tally.returned++;
    perSource.set(src, tally);
    try {
      const outcome = await storeScraplingJobRow(ctx, job, seen, excluded, now);
      if (outcome === "stored") { stored++; tally.stored++; }
      else if (outcome === "duplicate") duplicates++;
      else filtered++;
    } catch (e) {
      filtered++;
      if (errors.length < 10) errors.push(`"${job.title}": ${errText(e)}`.slice(0, 300));
    }
  }
  // The feed counts as imported even when every row was a duplicate
  // or filtered — re-reading the same file tomorrow would only repeat
  // the same outcome.
  await saveSetting(ctx, SCRAPLING_LAST_FEED_KEY, feed.fetchedAt);
  const receipt: ScraplingReceipt = {
    at: now.toISOString(), kind: "scrapling", feedFetchedAt: feed.fetchedAt,
    returned: feed.jobs.length, stored, duplicates, filtered, errors, alreadyImported: false,
  };
  await saveSetting(ctx, SCRAPLING_RECEIPT_KEY, JSON.stringify(receipt));
  const summary = `Scrapling feed import: ${feed.jobs.length} job${feed.jobs.length === 1 ? "" : "s"} in the feed (published ${feedDateText}) — ${stored} new stored, ${duplicates} already in the list, ${filtered} filtered out by the relevance gate.`;
  await saveFetchReceipt(ctx, {
    at: now.toISOString(),
    kind: "scrapling",
    origin,
    summary,
    parts: [...perSource.entries()].map(([src, t]) => ({
      label: `Scrapling — ${scraplingSourceLabel(src)} (${t.returned} in feed)`,
      added: t.stored,
      failed: false,
    })),
    issues: errors.map((e) => ({ board: "Scrapling feed", kind: classifyIssueKind(e), detail: e, retries: 0 })),
    retryNotes: [],
    pendingParts: [],
  });
  if (stored > 0) ctx.invalidateQueries();
  return {
    ok: true, alreadyImported: false, feedFetchedAt: feed.fetchedAt,
    returned: feed.jobs.length, stored, duplicates, filtered, errors,
    message: summary,
  };
}

/* ---------------- User-added locations ----------------
   Beyond the built-in Sydney / Dubbo / Orange / Regional NSW / Tasmania
   filters, the user can search for and add any town or region. Added
   locations persist in the settings table and appear as filter options;
   since the full fetch went Australia-wide (4 Dec 2026) they no longer
   widen the fetch — they pinpoint within its results, and each can be
   fetched on its own via the single-location refreshJobs call. Removing
   one removes the filter option; jobs already stored under it stay. */

const CUSTOM_LOCATIONS_KEY = "custom_locations";

// One-tap suggestions: NSW regional centres and Tasmanian towns the user
// named as examples, plus (5 Dec 2026) the main regional towns of every
// other state and territory, so he can pinpoint them individually on top
// of the regional buckets. Every one is in the gazetteers above, so jobs
// found there classify and filter correctly. Non-NSW entries are written
// in the exact form normalizeCustomLocation produces ("Town, STATE") so
// an added suggestion is recognised as added and drops off this list.
const SUGGESTED_LOCATIONS = [
  "Wagga Wagga NSW", "Albury NSW", "Tamworth NSW", "Coffs Harbour NSW",
  "Bathurst NSW", "Nowra NSW", "Griffith NSW", "Armidale NSW",
  "Launceston, Tasmania", "Hobart, Tasmania", "Devonport, Tasmania",
  "Burnie, Tasmania",
  "Ballarat, VIC", "Bendigo, VIC", "Geelong, VIC", "Shepparton, VIC",
  "Wodonga, VIC", "Mildura, VIC", "Warrnambool, VIC", "Traralgon, VIC",
  "Toowoomba, QLD", "Rockhampton, QLD", "Mackay, QLD", "Cairns, QLD",
  "Townsville, QLD", "Bundaberg, QLD", "Gladstone, QLD",
  "Canberra, ACT",
  "Mount Gambier, SA", "Whyalla, SA", "Port Augusta, SA",
  "Port Lincoln, SA", "Murray Bridge, SA",
  "Bunbury, WA", "Geraldton, WA", "Albany, WA", "Kalgoorlie, WA",
  "Mandurah, WA",
  "Darwin, NT", "Alice Springs, NT",
];

const STATE_CANON: Record<string, string> = {
  nsw: "NSW", "new south wales": "NSW",
  tas: "Tasmania", tasmania: "Tasmania",
  vic: "VIC", victoria: "VIC",
  qld: "QLD", queensland: "QLD",
  sa: "SA", "south australia": "SA",
  wa: "WA", "western australia": "WA",
  nt: "NT", "northern territory": "NT",
  act: "ACT",
};

function titleCaseWords(s: string): string {
  return s.split(" ").map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(" ");
}

// Normalises free text to the board-label shape used everywhere else:
// "wagga wagga" → "Wagga Wagga NSW" (gazetteer towns get their state),
// "launceston tas" → "Launceston, Tasmania", "Brisbane, QLD" stays
// "Brisbane, QLD". A town whose state cannot be determined is kept as
// the bare town name — it still works as a fetch term and a filter.
function normalizeCustomLocation(raw: string): string {
  const s = raw.trim().replace(/\s+/g, " ").replace(/,+$/, "").trim();
  if (!s) return "";
  const m = s.match(/^(.*?)[,\s]+(nsw|new south wales|tasmania|tas|vic|victoria|qld|queensland|sa|south australia|wa|western australia|nt|northern territory|act)$/i);
  let townRaw = (m?.[1] ?? s).replace(/,+$/, "").trim();
  let state = m?.[2] ? (STATE_CANON[m[2].toLowerCase()] ?? "") : "";
  const town = titleCaseWords(townRaw.toLowerCase());
  if (!town) return "";
  if (!state) {
    if (TASMANIA_TOWNS.some((t) => t.toLowerCase() === town.toLowerCase())) state = "Tasmania";
    else if (
      REGIONAL_NSW_TOWNS.some((t) => t.toLowerCase() === town.toLowerCase())
      || SYDNEY_SUBURBS.some((t) => t.toLowerCase() === town.toLowerCase())
      || /^(dubbo|orange|sydney)$/i.test(town)
    ) state = "NSW";
    else if (REGIONAL_VIC_TOWNS.some((t) => t.toLowerCase() === town.toLowerCase())) state = "VIC";
    else if (REGIONAL_QLD_TOWNS.some((t) => t.toLowerCase() === town.toLowerCase())) state = "QLD";
    else if (ACT_PLACES.some((t) => t.toLowerCase() === town.toLowerCase())) state = "ACT";
    else if (REGIONAL_SA_TOWNS.some((t) => t.toLowerCase() === town.toLowerCase())) state = "SA";
    else if (REGIONAL_WA_TOWNS.some((t) => t.toLowerCase() === town.toLowerCase())) state = "WA";
    else if (
      REGIONAL_NT_TOWNS.some((t) => t.toLowerCase() === town.toLowerCase())
      || DARWIN_METRO.some((t) => t.toLowerCase() === town.toLowerCase())
    ) state = "NT";
  }
  if (!state) return town;
  return state === "NSW" ? `${town} NSW` : `${town}, ${state}`;
}

// The town part of a location label ("Wagga Wagga NSW" → "Wagga Wagga",
// "Launceston, Tasmania" → "Launceston") — used to match a job's own
// location label against a user-added location filter.
function townNameOf(locationLabel: string): string {
  return locationLabel
    .replace(/,?\s+australia$/i, "")
    .replace(/,?\s+(nsw|tasmania|tas|vic|qld|sa|wa|nt|act|new south wales|victoria|queensland|south australia|western australia|northern territory)$/i, "")
    .replace(/,+$/, "")
    .trim();
}

/* Location cross-check against the ad's own text (7 Dec 2026 fix).
   A board's structured location is normally authoritative, but boards
   do mislabel: the Bega Quality Coordinator card said Wollongong while
   the ad itself says the site is "situated in the Bega Valley Shire",
   and the One Tree Food Coordinator said Broome while the ad's own
   header reads "Location: Kununurra, Western Australia". This check
   corrects the label ONLY when the evidence is one-sided:
   - the ad text (full description, 300+ chars) never mentions the
     stored location's town at all, AND
   - exactly ONE other place is named as the job's location, either by
     an explicit statement ("situated / located / based in X", a
     "Location: X" header line, a street address ending in the town)
     or by two or more "<Town>, <STATE>" / "<Town> <STATE>" mentions
     (a single state-tagged mention can be boilerplate — an HQ footer
     address — so one is never enough on its own).
   Anything weaker returns null and the board label stands — this
   never guesses between two plausible places. */
function crossCheckedLocation(storedLocation: string, fullText: string): string | null {
  const text = (fullText ?? "").trim();
  if (text.length < 300) return null;
  const storedTown = townNameOf(storedLocation ?? "");
  if (!storedTown) return null;
  if (mentionsTown(text, storedTown)) return null;
  const candidates = new Map<string, number>();
  const addCandidate = (placeText: string, weight: number): void => {
    const canonical = deriveLocation("", placeText);
    if (!canonical) return;
    const town = townNameOf(canonical);
    if (!town || town.toLowerCase() === storedTown.toLowerCase()) return;
    candidates.set(canonical, (candidates.get(canonical) ?? 0) + weight);
  };
  // Explicit location statements in the ad's own words.
  const statementPatterns = [
    /\b(?:situated|located|based)\s+(?:in|at)\s+(?:the\s+)?([A-Z][a-z]+(?: [A-Z][a-z]+)?)/g,
    /^Location:\s*([A-Z][a-z]+(?: [A-Z][a-z]+)?)/gm,
    /\b\d{1,5}\s+[A-Z][A-Za-z ]{1,40}?\b(?:Street|St|Road|Rd|Avenue|Ave|Highway|Hwy|Drive|Dr|Court|Ct|Place|Pl|Way)\b[^.\n]{0,24}?([A-Z][a-z]+(?: [A-Z][a-z]+)?)\s+(?:NSW|VIC|QLD|SA|WA|TAS|NT|ACT)\b/g,
  ];
  for (const re of statementPatterns) {
    for (const m of text.matchAll(re)) {
      if (m[1]) addCandidate(m[1], 2);
    }
  }
  // State-tagged mentions count half as much: two or more of the SAME
  // place are needed before they can carry a correction alone.
  const STATE = "(?:NSW|VIC|QLD|SA|WA|TAS|NT|ACT|New South Wales|Victoria|Queensland|South Australia|Western Australia|Northern Territory|Tasmania)";
  const taggedPatterns = [
    new RegExp(`\\b([A-Z][a-z]+(?: [A-Z][a-z]+)?),\\s*${STATE}\\b`, "g"),
    new RegExp(`\\b([A-Z][a-z]+(?: [A-Z][a-z]+)?)\\s+${STATE}\\b`, "g"),
  ];
  for (const re of taggedPatterns) {
    for (const m of text.matchAll(re)) {
      addCandidate(m[0], 1);
    }
  }
  const strong = [...candidates.entries()].filter(([, w]) => w >= 2);
  if (strong.length !== 1) return null;
  return strong[0]?.[0] ?? null;
}

async function loadCustomLocations(ctx: Ctx): Promise<string[]> {
  const raw = await loadSetting(ctx, CUSTOM_LOCATIONS_KEY);
  if (!raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
    }
  } catch {
    // A corrupt setting reads as no custom locations rather than an error.
  }
  return [];
}

/* ---------------- Saved Jobs filter selection ----------------
   The Jobs tab's filter selection (location, board, experience level,
   sort, vegetarian-only, agency posts, saved-only) persists in the
   settings table so it survives reloads, tab switches and new
   sessions — the user picks their pinpointing filters once, not on
   every visit. Filters are view-only: they never change what a fetch
   retrieves. A corrupt or missing setting reads as the defaults. */

const JOB_FILTERS_KEY = "job_filters";

type JobFilters = {
  location: string;
  board: string;
  experienceLevel: "all" | "entry" | "experienced";
  sort: "newest" | "entry_first";
  vegOnly: boolean;
  includeAgencies: boolean;
  savedOnly: boolean;
  dutyFilter: "all" | "matched" | "strong";
};

const DEFAULT_JOB_FILTERS: JobFilters = {
  location: "All",
  board: "All",
  experienceLevel: "all",
  sort: "newest",
  vegOnly: true,
  includeAgencies: true,
  savedOnly: false,
  dutyFilter: "all",
};

const JOB_FILTER_BOARDS = ["All", "SEEK", "Indeed", "LinkedIn", "Scrapling", "Prosple", "Adzuna", "Jora", "Company", "Other", "Manual"];

function sanitiseJobFilters(raw: unknown): JobFilters {
  const o = (raw && typeof raw === "object") ? raw as Record<string, unknown> : {};
  return {
    location: typeof o.location === "string" && o.location.trim() ? o.location.trim().slice(0, 60) : "All",
    board: typeof o.board === "string" && JOB_FILTER_BOARDS.includes(o.board) ? o.board : "All",
    experienceLevel: o.experienceLevel === "entry" || o.experienceLevel === "experienced" ? o.experienceLevel : "all",
    sort: o.sort === "entry_first" ? "entry_first" : "newest",
    vegOnly: typeof o.vegOnly === "boolean" ? o.vegOnly : true,
    includeAgencies: typeof o.includeAgencies === "boolean" ? o.includeAgencies : true,
    savedOnly: typeof o.savedOnly === "boolean" ? o.savedOnly : false,
    dutyFilter: o.dutyFilter === "matched" || o.dutyFilter === "strong" ? o.dutyFilter : "all",
  };
}

async function loadVegBlocklist(ctx: Ctx): Promise<string[]> {
  const raw = await loadSetting(ctx, VEG_BLOCKLIST_KEY);
  if (!raw.trim()) return [];
  try { const v = JSON.parse(raw) as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x==="string" && x.trim().length>0) : []; } catch { return []; }
}
async function loadCompanyMeatCache(ctx: Ctx): Promise<CompanyMeatCache> {
  const raw = await loadSetting(ctx, COMPANY_MEAT_CACHE_KEY);
  if (!raw.trim()) return {};
  try { const v = JSON.parse(raw) as unknown; return (v && typeof v==="object" && !Array.isArray(v)) ? v as CompanyMeatCache : {}; } catch { return {}; }
}
async function loadCompanyLabCache(ctx: Ctx): Promise<CompanyLabCache> {
  const raw = await loadSetting(ctx, COMPANY_LAB_CACHE_KEY);
  if (!raw.trim()) return {};
  try { const v = JSON.parse(raw) as unknown; return (v && typeof v==="object" && !Array.isArray(v)) ? v as CompanyLabCache : {}; } catch { return {}; }
}
/* The store-time lab gate, consulted by every ingest path at the same
   central classification point as the vegetarian cache: the pure
   classifier (curated list + the ad's own business signals) first,
   then the cached per-company classification, so a company classified
   once from a descriptive ad stays excluded on later generic ads.
   A fresh classification is written through to the cache. */
async function labGate(ctx: Ctx, company: string, text: string): Promise<{ excluded: boolean; reason: string }> {
  const pure = classifyGeneralLab(company, text);
  const ck = normalizeCompanyKey(company);
  if (pure.excluded) {
    if (ck && company.trim()) {
      try {
        const cache = await loadCompanyLabCache(ctx);
        if (!cache[ck]?.excluded) {
          cache[ck] = { excluded: true, source: pure.reason };
          await saveSetting(ctx, COMPANY_LAB_CACHE_KEY, JSON.stringify(cache));
        }
      } catch { /* cache is best-effort */ }
    }
    return pure;
  }
  if (!ck) return { excluded: false, reason: "" };
  try {
    const cache = await loadCompanyLabCache(ctx);
    const hit = cache[ck];
    if (hit?.excluded) return { excluded: true, reason: hit.source || "cached general-lab / biotech classification" };
  } catch { /* cache is best-effort */ }
  return { excluded: false, reason: "" };
}
async function cacheCompanyClassification(ctx: Ctx, company: string, text: string, excluded: string): Promise<void> {
  const ck = normalizeCompanyKey(company);
  if (!ck || !company.trim()) return;
  try {
    // General-lab classification (11 Dec 2026) is maintained at this
    // same central point: every store path calls this function, so
    // every ingest path keeps the lab cache current too.
    const lab = classifyGeneralLab(company, text);
    if (lab.excluded) {
      const labCache = await loadCompanyLabCache(ctx);
      if (!labCache[ck]?.excluded) {
        labCache[ck] = { excluded: true, source: lab.reason };
        await saveSetting(ctx, COMPANY_LAB_CACHE_KEY, JSON.stringify(labCache));
      }
    }
    const cache = await loadCompanyMeatCache(ctx);
    // One Harvest correction (11 Dec 2026): a verified vegetarian-
    // friendly employer never caches as meat. When the company itself
    // is the verified employer, a wrong cached meat entry is corrected
    // to not-meat. When the employer is only named in the ad text
    // under a placeholder company ("Private Advertiser"), nothing is
    // cached under that placeholder either way — the read-time check
    // (isMeatJob) applies the override from the ad text directly.
    if (isKnownVegFriendlyEmployer(company)) {
      if (cache[ck]?.isMeat) {
        cache[ck] = { isMeat: false, source: "verified vegetarian-friendly employer (fresh-cut salads & vegetables) — corrected 11 Dec 2026" };
        await saveSetting(ctx, COMPANY_MEAT_CACHE_KEY, JSON.stringify(cache));
      }
      return;
    }
    if (isKnownVegFriendlyEmployer(company, text)) return;
    if (cache[ck]) return;
    let isMeat = false; let source = "";
    if (isKnownMeatEmployer(company)) { isMeat = true; source = "known meat employer list"; }
    else if (isMeatRelated(`${company} ${text}`, excluded)) { isMeat = true; source = "meat terms in company name or first ad for this employer"; }
    if (isMeat) { cache[ck] = {isMeat:true, source}; await saveSetting(ctx, COMPANY_MEAT_CACHE_KEY, JSON.stringify(cache)); }
  } catch { /* cache is best-effort */ }
}

async function loadJobFilters(ctx: Ctx): Promise<JobFilters> {
  const raw = await loadSetting(ctx, JOB_FILTERS_KEY);
  if (!raw.trim()) return { ...DEFAULT_JOB_FILTERS };
  try {
    return sanitiseJobFilters(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_JOB_FILTERS };
  }
}

// Search-result / category pages that arrive disguised as jobs ("500 Quality
// Coordinator Jobs and Work", Indeed /q-…-jobs.html pages, Jooble category
// pages). They are not listings and polluted the location buckets.
function isIndexPage(url: string, title: string): boolean {
  const u = url.toLowerCase();
  const t = title.trim().toLowerCase();
  if (/^\d+\s/.test(t) && /\bjobs?\b/.test(t)) return true;
  if (/\/q-[^/]*-jobs\.html/.test(u)) return true;
  if (u.includes("-jobs-srch_") || u.includes("/job-search")) return true;
  if (/jooble\.org\/jobs-/.test(u)) return true;
  // Career-advice / job-description template pages are articles, not ads
  // (an Indeed "Quality Control Inspector Job Description [Updated 2026]"
  // page arrived disguised as a listing).
  if (u.includes("/career-advice/") || u.includes("/careeradvice/")) return true;
  if (/\bjob description\b[^.]{0,30}?\b(updated|template|sample|example)\b/i.test(t)) return true;
  return false;
}

// Turns a scraped job page (Firecrawl markdown) into clean plain text that
// document generation can tailor against: images and link targets dropped,
// link text kept, board navigation/footer boilerplate cut where recognisable.
function cleanJobMarkdown(md: string): string {
  let text = md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // links keep their text
    .replace(/https?:\/\/\S+/g, " ") // bare URLs
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/^\s*[-*_]{3,}\s*$/gm, " ");
  // Cut board chrome that follows the ad body on the big boards.
  const cutMarkers = [
    /\n\s*similar jobs\b/i,
    /\n\s*people also searched\b/i,
    /\n\s*report this job\b/i,
    /\n\s*be careful\b[^]*$/i,
    /\n\s*about (seek|indeed|adzuna|linkedin)\b/i,
  ];
  for (const marker of cutMarkers) {
    const m = text.search(marker);
    if (m > 400) text = text.slice(0, m);
  }
  const dropLine = /^(skip to content|sign in|register|join now|menu|home|jobs|companies|reviews|save|apply|view all jobs|posted \d|employer questions)$/i;
  const lines = text
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 0 && !dropLine.test(l));
  return lines.join("\n").slice(0, 20000).trim();
}

function extractSalary(text: string): string {
  const m = text.match(/\$[\d,]+(?:\s*[–-]\s*\$?[\d,]+)?\s*(?:per|\/)\s*(?:year|annum|hour|week)/i);
  return m ? m[0].replace(/\s+/g, " ") : "";
}

// A salary field must hold a pay figure or range — never a marketing
// phrase. A board label like Rio Tinto's "Benefits designed to make life
// better" was stored as a salary on 4 Dec 2026; anything without a dollar
// figure (or an "NNNk" shorthand) is not pay and is left blank.
function isPayFigure(label: string): boolean {
  return /\$\s?\d/.test(label) || /\b\d{2,3}\s?k\b/i.test(label);
}

function cleanSalary(label: string): string {
  const s = (label ?? "").trim();
  return s && isPayFigure(s) ? s : "";
}

// A stored row must be a real job ad: a real title plus either a company
// or a readable description. Anything else — search-result pages, "PDF
// Doc" rows, US board mirrors, rows with no company AND no description
// AND a truncated/garbled title — is garbled data, held back from the
// list and removed by the repair.
function isGarbledRow(row: { title: string; company: string; snippet: string; fullDescription: string; sourceUrl: string; location: string }): boolean {
  const title = row.title.trim();
  if (!title || title.replace(/[^a-z]/gi, "").length < 4) return true;
  if (/\bpdf\b/i.test(title) || /\.(pdf|docx?)\s*$/i.test(title)) return true;
  try {
    const host = new URL(row.sourceUrl).hostname.toLowerCase();
    // US / foreign board mirrors are not Australian listings. Indeed's
    // Australian board is au.indeed.com; SEEK's is seek.com.au AND
    // au.seek.com (JobSpy stores the au.seek.com form) — only the bare
    // seek.com host is foreign.
    if (host.endsWith("indeed.com") && host !== "au.indeed.com") return true;
    if (host === "seek.com" || host === "www.seek.com") return true;
  } catch {
    // Non-URL source (manual rows) — callers exempt those separately.
  }
  const hasCompany = row.company.trim().length > 0;
  if (hasCompany) return false;
  // No company: the row stands only on a real stored DESCRIPTION and a
  // stated location. A search SNIPPET does not count as the description
  // — the previous version measured max(fullDescription, snippet), so
  // the web-pass rows 153 / 156 and the Adzuna row 144 (1,200-char
  // search snippets, no company, no full ad — 153 with no location
  // either) passed as "readable" and stayed listed even though nothing
  // about them could be verified. A row with no company AND no
  // description, or no company AND no location, is not shown and is
  // removed by the repair.
  if (row.fullDescription.trim().length < 120) return true;
  if (!row.location.trim()) return true;
  return false;
}

// Stores a full advertisement on the job row, backfilling salary (from the
// source's own salary label when it provides one, else extracted from the
// text) and company only where the row doesn't already hold them.
async function storeFullDescription(
  ctx: Ctx,
  job: typeof schema.jobs.$inferSelect,
  text: string,
  source: string,
  known: { salary?: string; company?: string } = {},
): Promise<{ salaryBackfilled: boolean }> {
  const db = ctx.db<typeof schema>();
  const patch: Partial<typeof schema.jobs.$inferInsert> = {
    fullDescription: text,
    descriptionSource: source,
    descriptionFetchedAt: new Date(),
  };
  let salaryBackfilled = false;
  if (!job.salary) {
    // The source's own label is only trusted when it is actually a pay
    // figure — boards also return benefit slogans in the salary slot.
    const salary = cleanSalary(known.salary ?? "") || extractSalary(text);
    if (salary) { patch.salary = salary; salaryBackfilled = true; }
  }
  if (!job.company.trim() && (known.company ?? "").trim()) {
    patch.company = (known.company as string).trim().slice(0, 200);
  }
  // Jora rows: the stored snippet is regenerated from the ad body just
  // read, never left as Jora's search snippet (which opens with the
  // "Company – Place $pay … from seek.com.au" meta block). Other boards
  // keep their own snippets untouched.
  if ((job.sourceBoard === "Jora" || /jora\.com/i.test(job.sourceUrl)) && text.trim()) {
    patch.snippet = joraSnippetFromDescription(text);
  }
  await db.update(schema.jobs).set(patch).where(eq(schema.jobs.id, job.id));
  return { salaryBackfilled };
}

/* ---------------- SEEK descriptions ----------------
   JobSpy's SEEK rows carry no description text at all, which left every
   SEEK job at "Snippet only". SEEK's own job-details API returns the
   complete ad, so SEEK jobs are read from there first (privileged contract
   fetchSeekDetails — see server/src/privileged.ts); the Firecrawl page read
   remains as the fallback for SEEK and the path for every other board. */

function seekJobIdFromUrl(url: string): string | null {
  if (!/seek\.com/i.test(url)) return null;
  const m = url.match(/\/job\/(\d{6,})/) ?? url.match(/[?&]jobId=(\d{6,})/);
  return m?.[1] ?? null;
}

type SeekDetail = {
  description: string; company: string; location: string; salary: string; isExpired: boolean;
  // The board's own listing datetime from SEEK's API (createdAt,
  // UTC ISO) — the authoritative posted date for the row.
  datePosted: string;
};

// Batch-reads SEEK's job-details API for the given stored jobs and returns
// the found details keyed by job row id. Jobs without a SEEK listing URL
// are skipped; a failed batch returns whatever was found (possibly empty).
// Items the batch misses are retried once — in the 4 Dec fresh run the
// batch missed 7 of 51 ads that all fetched fine individually afterwards,
// so a single pass leaves real descriptions on the table.
async function fetchSeekDetailsForJobs(
  ctx: Ctx,
  jobs: (typeof schema.jobs.$inferSelect)[],
): Promise<{ details: Map<number, SeekDetail>; retries: number }> {
  const out = new Map<number, SeekDetail>();
  let retries = 0;
  const needy = jobs.filter((j) => seekJobIdFromUrl(j.sourceUrl));
  if (!needy.length) return { details: out, retries };
  const batch = needy.slice(0, 60);
  const attempt = async (items: (typeof schema.jobs.$inferSelect)[]) => {
    const res = await ctx.executePrivileged(Privileged.fetchSeekDetails, {
      items: items.map((j) => ({ key: String(j.id), url: j.sourceUrl })),
    });
    retries += res.retries;
    const byKey = new Map(res.details.map((d) => [d.key, d]));
    for (const j of items) {
      const d = byKey.get(String(j.id));
      if (d && d.found) {
        out.set(j.id, {
          description: d.description, company: d.company, location: d.location,
          salary: d.salary, isExpired: d.isExpired, datePosted: d.datePosted,
        });
      }
    }
  };
  await attempt(batch);
  const missed = batch.filter((j) => !out.has(j.id));
  if (missed.length) {
    retries += 1; // the missed-ads second attempt is itself a retry
    try {
      await attempt(missed);
    } catch {
      // The retry is best-effort; the first pass's results stand.
    }
  }
  return { details: out, retries };
}

// Reads the job's full advertisement and stores it on the job row. SEEK jobs
// go to SEEK's own job-details API first — the complete ad as clean text,
// no Firecrawl credits spent. Everything else (and SEEK when its API does
// not answer) is scraped from the listing page through the connected
// Firecrawl account (privileged host handler — see server/src/privileged.ts).
// Returns the stored text.
async function scrapeAndStoreDescription(
  ctx: Ctx,
  job: typeof schema.jobs.$inferSelect,
  proxyUrl = "",
): Promise<{ text: string; salaryBackfilled: boolean; viaProxy?: boolean; proxyError?: string; proxyRateLimitHits?: number; proxyFreshRetries?: number }> {
  if (seekJobIdFromUrl(job.sourceUrl)) {
    try {
      const { details } = await fetchSeekDetailsForJobs(ctx, [job]);
      const d = details.get(job.id);
      if (d && d.description.trim().length >= 300) {
        const text = cleanJobMarkdown(d.description).slice(0, 20000);
        if (text.length >= 300) {
          const { salaryBackfilled } = await storeFullDescription(
            ctx, job, text, "Full listing via SEEK's own job API",
            { salary: d.salary, company: d.company },
          );
          return { text, salaryBackfilled };
        }
      }
    } catch {
      // SEEK's API didn't answer — fall through to the Firecrawl page read.
    }
  }
  // LinkedIn jobs: the public guest detail endpoint returns the complete
  // ad (verified live) without a login and without Firecrawl credits, and
  // it answers even while LinkedIn's search feed is rate-limited. This
  // branch is terminal for LinkedIn URLs: Firecrawl cannot read LinkedIn
  // job pages (login wall), so falling through would only produce a
  // misleading scrape error — a failed guest read is reported as what it
  // is, usually a rate limit that clears shortly.
  if (/linkedin\.com/i.test(job.sourceUrl)) {
    let detail: { found: boolean; company: string; description: string; viaProxy: boolean; proxyError: string; proxyRateLimitHits: number; proxyFreshRetries: number } | null = null;
    try {
      detail = await ctx.executePrivileged(Privileged.fetchLinkedInDetail, { url: job.sourceUrl, proxyUrl });
    } catch {
      detail = null;
    }
    if (detail && detail.found && detail.description.trim().length >= 300) {
      const text = cleanJobMarkdown(detail.description).slice(0, 20000);
      if (text.length >= 300) {
        const { salaryBackfilled } = await storeFullDescription(
          ctx, job, text, "Full listing via LinkedIn's public job page",
          { company: detail.company },
        );
        return { text, salaryBackfilled, viaProxy: detail.viaProxy, proxyError: detail.proxyError, proxyRateLimitHits: detail.proxyRateLimitHits, proxyFreshRetries: detail.proxyFreshRetries };
      }
    }
    throw new Error("LinkedIn would not return this job's full text just now — it rate-limits its public pages in bursts. Wait a few minutes and tap Fetch again, or paste the description in instead.");
  }
  const { markdown } = await ctx.executePrivileged(Privileged.scrapeJobPage, { url: job.sourceUrl });
  const isJoraPage = /jora\.com/i.test(job.sourceUrl);
  if (isJoraPage && isDeadListing(markdown)) {
    throw new Error("That listing is no longer available — the Jora page itself says so. It will be removed from the list by the next repair.");
  }
  // Jora pages carry the company in the page structure — backfill it so the
  // card (and the vegetarian check, which reads the company) can see it —
  // and the stored text goes through the Jora scrubber, so the board's
  // search chrome, header block and bank-details warning never land in
  // the description.
  const known: { company?: string } = {};
  let joraParsed: { title: string; company: string; place: string } = { title: "", company: "", place: "" };
  if (isJoraPage) {
    joraParsed = parseJoraMarkdown(markdown);
    if (joraParsed.company) known.company = joraParsed.company;
  }
  const text = isJoraPage
    ? scrubJoraDescription(cleanJobMarkdown(markdown), { title: joraParsed.title || job.title, company: joraParsed.company || job.company })
    : job.sourceBoard === "Company"
      // A re-read of a company career page goes through the same chrome
      // scrub as the fetch that stored the row, so a manual Fetch can
      // never put the navigation/cookie/filter furniture back.
      ? scrubCompanyChrome(cleanJobMarkdown(markdown), { title: stripTrailingLocationFromTitle(job.title, job.location), company: job.company })
      : cleanJobMarkdown(markdown);
  if (text.length < 300) {
    throw new Error("That listing page came back too short to be the full ad — it may have expired or need a login. You can paste the full description in instead.");
  }
  const { salaryBackfilled } = await storeFullDescription(ctx, job, text, "Full listing read via Firecrawl", known);
  return { text, salaryBackfilled };
}

type SearchResult = {
  title: string;
  url: string | null;
  source: string | null;
  snippet: string | null;
  published_at: string | null;
  last_updated_raw: string | null;
};

export const Actions = {
  getProfile: defineAction({
    description: "Returns the user's saved job-application profile, or an empty profile if not yet completed.",
    request: z.object({}),
    response: z.object({
      profile: profileShape,
      hasProfile: z.boolean(),
      updatedAt: z.string().nullable(),
    }),
    async handler(ctx) {
      const row = await loadProfile(ctx);
      if (!row) return { profile: { ...emptyProfile }, hasProfile: false, updatedAt: null };
      return {
        profile: {
          fullName: row.fullName, email: row.email, phone: row.phone, location: row.location,
          headline: row.headline, summary: row.summary, education: row.education,
          experience: row.experience, skills: row.skills, certifications: row.certifications,
          languages: row.languages, linkedinUrl: row.linkedinUrl, portfolioUrl: row.portfolioUrl,
          targetRoles: row.targetRoles, targetLocations: row.targetLocations,
          industryFocus: row.industryFocus ?? "", excludedIndustries: row.excludedIndustries ?? "",
          referees: row.referees,
        },
        hasProfile: row.fullName.trim().length > 0 || row.experience.trim().length > 0,
        updatedAt: row.updatedAt.toISOString(),
      };
    },
  }),

  saveProfile: defineAction({
    description: "Saves the user's complete job-application profile used to tailor resumes and cover letters.",
    request: z.object({ profile: profileShape }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      const existing = await loadProfile(ctx);
      const values = { id: 1, ...args.profile, updatedAt: new Date() };
      if (existing) {
        await db.update(schema.profiles).set(values).where(eq(schema.profiles.id, 1));
      } else {
        await db.insert(schema.profiles).values(values);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getBoardSettings: defineAction({
    description: "Returns the board-connection settings the UI needs: whether an Adzuna app_id + app_key have been saved (the keys themselves are never returned — only a masked hint of the app_id), whether a LinkedIn proxy URL has been saved (never returned either — only its scheme and the non-token part of its host as a hint: proxy URLs can carry their token in the userinfo or as a host label, so the first host label is redacted and credentials never appear), whether an Apify API token has been saved (never returned — only a masked hint of its last characters), and whether an Apollo API key has been saved (never returned — only a masked hint of its last characters) together with this month's Apollo email-reveal count.",
    request: z.object({}),
    response: z.object({
      adzunaConfigured: z.boolean(),
      adzunaAppIdHint: z.string(),
      linkedinProxyConfigured: z.boolean(),
      linkedinProxyHint: z.string(),
      apifyConfigured: z.boolean(),
      apifyTokenHint: z.string(),
      apolloConfigured: z.boolean(),
      apolloKeyHint: z.string(),
      apolloRevealsThisMonth: z.number(),
    }),
    async handler(ctx) {
      const appId = (await loadSetting(ctx, "adzuna_app_id")).trim();
      const appKey = (await loadSetting(ctx, "adzuna_app_key")).trim();
      const proxyRaw = (await loadSetting(ctx, "linkedin_proxy_url")).trim();
      const apifyToken = (await loadSetting(ctx, "apify_token")).trim();
      const apolloKey = (await loadSetting(ctx, APOLLO_KEY_SETTING)).trim();
      let linkedinProxyHint = "";
      if (proxyRaw) {
        try {
          const u = new URL(proxyRaw);
          // The hint shows scheme + host + port ONLY, with the first
          // host label redacted: a proxy token can ride in the
          // userinfo (already excluded by using hostname) or as the
          // first host label itself, and neither may ever be shown.
          // IP-literal hosts carry no token and are shown as-is.
          const host = u.hostname;
          const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":");
          const labels = host.split(".");
          const firstLabel = labels[0] ?? "";
          // A long first label is token-shaped even on a two-label
          // host; a short one (proxy, gate, au) is just a host name.
          const maskedHost = isIp
            ? host
            : labels.length >= 3
              ? `••••.${labels.slice(-2).join(".")}`
              : labels.length === 2 && firstLabel.length > 24
                ? `••••.${labels[1] ?? ""}`
                : labels.length === 1 && host.length > 24
                  ? "••••"
                  : host;
          linkedinProxyHint = `${u.protocol}//${maskedHost}${u.port ? `:${u.port}` : ""}`;
        } catch {
          linkedinProxyHint = "saved";
        }
      }
      return {
        adzunaConfigured: appId.length > 0 && appKey.length > 0,
        adzunaAppIdHint: appId ? `••••${appId.slice(-4)}` : "",
        linkedinProxyConfigured: proxyRaw.length > 0,
        linkedinProxyHint,
        apifyConfigured: apifyToken.length > 0,
        apifyTokenHint: apifyToken ? `••••${apifyToken.slice(-4)}` : "",
        apolloConfigured: apolloKey.length > 0,
        apolloKeyHint: apolloKey ? `••••${apolloKey.slice(-4)}` : "",
        apolloRevealsThisMonth: await apolloRevealsThisMonth(ctx, new Date()),
      };
    },
  }),

  saveAdzunaKeys: defineAction({
    description: "Saves the user's free Adzuna API app_id + app_key into the space's own settings so the daily fetch can call the official Adzuna API. Saving both fields blank removes the keys and pauses the Adzuna board. Keys are stored only in this space's data and are never returned to the client.",
    request: z.object({
      appId: z.string().trim().max(120),
      appKey: z.string().trim().max(200),
    }),
    response: z.object({ ok: z.literal(true), configured: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; configured: boolean }> {
      await saveSetting(ctx, "adzuna_app_id", args.appId);
      await saveSetting(ctx, "adzuna_app_key", args.appKey);
      ctx.invalidateQueries();
      return { ok: true, configured: args.appId.length > 0 && args.appKey.length > 0 };
    },
  }),

  saveLinkedInProxy: defineAction({
    description: "Saves the user's own LinkedIn proxy URL into the space's settings so LinkedIn guest searches and job-page reads can route through it — an optional boost only: the fetch falls back to the direct path automatically whenever the proxy fails, and works exactly as before with none saved. Saving it blank removes it. The URL is stored only in this space's data and is never returned to the client; only its scheme and host are ever shown, as a hint.",
    request: z.object({
      proxyUrl: z.string().trim().max(2000),
    }),
    response: z.object({ ok: z.literal(true), configured: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; configured: boolean }> {
      const value = args.proxyUrl;
      if (value) {
        let parsed: URL | null = null;
        try { parsed = new URL(value); } catch { parsed = null; }
        if (!parsed || (parsed.protocol !== "http:" && parsed.protocol !== "https:") || !parsed.hostname) {
          throw new Error("That proxy address doesn't look usable — it should look like https://user:password@host:port.");
        }
      }
      await saveSetting(ctx, "linkedin_proxy_url", value);
      ctx.invalidateQueries();
      return { ok: true, configured: value.length > 0 };
    },
  }),

  testProxy: defineAction({
    description: "Tests the saved LinkedIn proxy from the server: through the proxy (reached via this host's egress chain) it reads the exit IP, looks up that IP's country and network, and runs one LinkedIn guest search, reporting the LinkedIn HTTP status and how many job cards came back. The proxy rotates exits per connection, so the test skips a datacenter-flagged exit for a fresh one and retries a LinkedIn 429/999 on fresh exits (up to 3 attempts) before reporting — exitsTried and proxyRateLimitHits say how that went; a single unlucky exit never fails the test. A connection error or 407 fails at once and names the chain hop that died. The proxy URL itself is never included in the result.",
    request: z.object({}),
    response: z.object({
      configured: z.boolean(),
      exitIp: z.string(),
      country: z.string(),
      org: z.string(),
      linkedinStatus: z.number(),
      cardsFound: z.number(),
      exitsTried: z.number(),
      proxyRateLimitHits: z.number(),
      error: z.string(),
    }),
    privileged: [Privileged.testLinkedInProxy],
    async handler(ctx) {
      const proxyUrl = (await loadSetting(ctx, "linkedin_proxy_url")).trim();
      if (!proxyUrl) {
        return { configured: false, exitIp: "", country: "", org: "", linkedinStatus: 0, cardsFound: 0, exitsTried: 0, proxyRateLimitHits: 0, error: "" };
      }
      const res = await ctx.executePrivileged(Privileged.testLinkedInProxy, { proxyUrl });
      return { configured: true, ...res };
    },
  }),

  saveApifyToken: defineAction({
    description: "Saves the user's own Apify API token into the space's settings so the Apify LinkedIn actor (curious_coder/linkedin-jobs-scraper) can be tested — and, in a later step, wired into the fetch. Saving it blank removes it. The token is stored only in this space's data and is never returned to the client; only a masked hint of its last characters is ever shown.",
    request: z.object({
      token: z.string().trim().max(300),
    }),
    response: z.object({ ok: z.literal(true), configured: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; configured: boolean }> {
      await saveSetting(ctx, "apify_token", args.token);
      ctx.invalidateQueries();
      return { ok: true, configured: args.token.length > 0 };
    },
  }),

  testApify: defineAction({
    description: "Starts the Apify token test: one tiny capped run of the curious_coder/linkedin-jobs-scraper actor ('Food Technologist', Australia, past week, details on), capped by the platform run options maxItems 5 and maxTotalChargeUsd 0.05 passed as query parameters on the runs call, because the actor's own maxItems input does not cap it (both verified live 8 Dec 2026; the capped run stopped at exactly 5 jobs for $0.008). Returns immediately with the run id and status 'running' — an actor run outlasts the 30-second action budget, so the result is collected with testApifyStatus. A rejected token comes back as status 'failed' with a clean 401 message and $0 cost. Report-only — no jobs are stored. With no token saved it says so plainly (configured: false) and never calls Apify.",
    request: z.object({}),
    response: z.object({
      configured: z.boolean(),
      status: z.enum(["running", "failed"]),
      runId: z.string(),
      error: z.string(),
    }),
    privileged: [Privileged.testApifyLinkedIn],
    async handler(ctx): Promise<{ configured: boolean; status: "running" | "failed"; runId: string; error: string }> {
      const token = (await loadSetting(ctx, "apify_token")).trim();
      if (!token) {
        return { configured: false, status: "failed", runId: "", error: "" };
      }
      const res = await ctx.executePrivileged(Privileged.testApifyLinkedIn, { token, mode: "start", runId: "" });
      return {
        configured: true,
        status: res.status === "running" ? "running" : "failed",
        runId: res.runId,
        error: res.error,
      };
    },
  }),

  testApifyStatus: defineAction({
    description: "Checks a started Apify token-test run (from testApify) by run id. While the run is still going it returns status 'running' plainly — no error and no new charge, since polling a run is free. Once the run finishes it returns status 'succeeded' with the jobs found (titles and companies) and the run's cost in USD; a run that ended badly returns status 'failed' with a plain error. Report-only — no jobs are stored. With no token saved it says so plainly (configured: false) and never calls Apify.",
    request: z.object({ runId: z.string().trim().min(1).max(120) }),
    response: z.object({
      configured: z.boolean(),
      status: z.enum(["running", "succeeded", "failed"]),
      jobsFound: z.number(),
      jobs: z.array(z.object({ title: z.string(), company: z.string() })),
      costUsd: z.number(),
      error: z.string(),
    }),
    privileged: [Privileged.testApifyLinkedIn],
    async handler(ctx, args): Promise<{ configured: boolean; status: "running" | "succeeded" | "failed"; jobsFound: number; jobs: { title: string; company: string }[]; costUsd: number; error: string }> {
      const token = (await loadSetting(ctx, "apify_token")).trim();
      if (!token) {
        return { configured: false, status: "failed", jobsFound: 0, jobs: [], costUsd: 0, error: "" };
      }
      const res = await ctx.executePrivileged(Privileged.testApifyLinkedIn, { token, mode: "status", runId: args.runId });
      return { configured: true, status: res.status, jobsFound: res.jobs.length, jobs: res.jobs, costUsd: res.costUsd, error: res.error };
    },
  }),

  saveApolloKey: defineAction({
    description: "Saves the user's own Apollo API key into the space's settings so the Find-people-to-email feature can search Apollo for decision-makers and reveal emails one person at a time. Saving it blank removes it. The key is stored only in this space's data and is never returned to the client; only a masked hint of its last characters is ever shown.",
    request: z.object({
      apiKey: z.string().trim().max(300),
    }),
    response: z.object({ ok: z.literal(true), configured: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; configured: boolean }> {
      await saveSetting(ctx, APOLLO_KEY_SETTING, args.apiKey);
      ctx.invalidateQueries();
      return { ok: true, configured: args.apiKey.length > 0 };
    },
  }),

  testApollo: defineAction({
    description: "Tests the saved Apollo API key with Apollo's auth-health check (falling back to a one-row people search if the health route is unavailable on the plan). Report-only — it spends no credits and stores nothing. With no key saved it says so plainly (configured: false) and never calls Apollo.",
    request: z.object({}),
    response: z.object({
      configured: z.boolean(),
      ok: z.boolean(),
      error: z.string(),
    }),
    privileged: [Privileged.testApolloKey],
    async handler(ctx): Promise<{ configured: boolean; ok: boolean; error: string }> {
      const apiKey = (await loadSetting(ctx, APOLLO_KEY_SETTING)).trim();
      if (!apiKey) {
        return { configured: false, ok: false, error: "" };
      }
      const res = await ctx.executePrivileged(Privileged.testApolloKey, { apiKey });
      return { configured: true, ok: res.ok, error: res.error };
    },
  }),

  seedContacts: defineAction({
    description: "Seeds the persistent contacts list with the nineteen contacts whose emails were already revealed on 11 Dec 2026 — Wave 0 (Del Teesdale and Angela Tanner at Goodman Fielder; James Matapo, Dev Pathmathilake and Matthew Buck at Bega Group) plus Wave 1 (Arnott's Group, George Weston Foods, Nestlé Australia, Darrell Lea, LIPA Pharmaceuticals, AstraZeneca Australia, Baxter Healthcare, SGS Australia). Idempotent and deduped by name + company and by email — running it again inserts nothing. It also raises the December 2026 Apollo reveal counter to 19 so the monthly count includes those out-of-space reveals. None of the nineteen has been emailed and none has a LinkedIn URL on file.",
    request: z.object({}),
    response: z.object({ inserted: z.number(), total: z.number() }),
    async handler(ctx): Promise<{ inserted: number; total: number }> {
      const inserted = await seedContactsList(ctx);
      const total = (await loadAllContacts(ctx)).length;
      if (inserted > 0) ctx.invalidateQueries();
      return { inserted, total };
    },
  }),

  findCompanyContacts: defineAction({
    description: "Finds the people to email about one job. Saved-first, always: it returns the contacts already saved for the job's company (with their revealed emails) at zero cost, plus any contact the job ad itself names. It runs a fresh Apollo People Search ONLY when the company has no saved contacts or when forceSearch is set (the 'Search Apollo for more people' button) — never automatically for a company already covered. The search targets the company named on the job card; for an agency-posted job that is the agency, and isAgencyTarget says so. Search results are free; every NEW person found is saved to the contacts list immediately, and anyone already saved is flagged alreadySaved with their saved email so no reveal is offered for them. If no Apollo key is saved it returns configured: false with whatever saved contacts exist — it never fails silently.",
    request: z.object({
      jobId: z.number().int().positive(),
      company: z.string().trim().max(200),
      forceSearch: z.boolean().default(false),
    }),
    response: z.object({
      configured: z.boolean(),
      targetCompany: z.string(),
      isAgencyTarget: z.boolean(),
      adContact: z.object({ name: z.string(), title: z.string() }).nullable(),
      saved: z.array(contactOutShape),
      people: z.array(z.object({
        contactId: z.number(),
        apolloId: z.string(),
        name: z.string(),
        title: z.string(),
        location: z.string(),
        linkedinUrl: z.string(),
        alreadySaved: z.boolean(),
        savedEmail: z.string(),
      })),
      searched: z.boolean(),
      usedFallbackTitles: z.boolean(),
      totalFound: z.number(),
      revealsThisMonth: z.number(),
      error: z.string(),
    }),
    privileged: [Privileged.searchApolloPeople],
    async handler(ctx, args): Promise<{
      configured: boolean; targetCompany: string; isAgencyTarget: boolean;
      adContact: { name: string; title: string } | null;
      saved: ContactOut[];
      people: { contactId: number; apolloId: string; name: string; title: string; location: string; linkedinUrl: string; alreadySaved: boolean; savedEmail: string }[];
      searched: boolean; usedFallbackTitles: boolean; totalFound: number;
      revealsThisMonth: number; error: string;
    }> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const reveals = await apolloRevealsThisMonth(ctx, now);
      const jobRows = await db.select().from(schema.jobs).where(eq(schema.jobs.id, args.jobId)).limit(1);
      const job = jobRows[0];
      const targetCompany = (job?.company || args.company).trim();
      const isAgencyTarget = job?.isAgency ?? false;
      const adText = job ? `${job.fullDescription}\n${job.snippet}` : "";
      const adContact = extractAdContact(adText);
      const all = await loadAllContacts(ctx);
      const ck = companyKey(targetCompany);
      const savedRows = all.filter((r) => companyKey(r.company) === ck);
      const saved = savedRows.map(contactOut);
      const base = {
        targetCompany, isAgencyTarget, adContact, saved,
        revealsThisMonth: reveals,
      };
      // Saved-first: a covered company is never re-searched unless
      // the user explicitly asked for more people.
      if (savedRows.length > 0 && !args.forceSearch) {
        return { ...base, configured: (await loadSetting(ctx, APOLLO_KEY_SETTING)).trim().length > 0, people: [], searched: false, usedFallbackTitles: false, totalFound: 0, error: "" };
      }
      const apiKey = (await loadSetting(ctx, APOLLO_KEY_SETTING)).trim();
      if (!apiKey) {
        return { ...base, configured: false, people: [], searched: false, usedFallbackTitles: false, totalFound: 0, error: "" };
      }
      const sourceLabel = job
        ? `Apollo search — ${job.title} at ${targetCompany}`
        : `Apollo search — ${targetCompany}`;
      const runSearch = async (titles: string[]) =>
        ctx.executePrivileged(Privileged.searchApolloPeople, { apiKey, company: targetCompany, titles, perPage: 25 });
      let res = await runSearch(APOLLO_PRIMARY_TITLES);
      if (res.error) {
        return { ...base, configured: true, people: [], searched: true, usedFallbackTitles: false, totalFound: 0, error: res.error };
      }
      let usedFallbackTitles = false;
      if (res.people.length === 0) {
        // No decision-maker found — only then fall back to the HR /
        // talent titles, per the outreach strategy.
        const fb = await runSearch(APOLLO_SECONDARY_TITLES);
        if (!fb.error && fb.people.length > 0) {
          res = fb;
          usedFallbackTitles = true;
        } else if (fb.error && res.total === 0) {
          return { ...base, configured: true, people: [], searched: true, usedFallbackTitles: true, totalFound: 0, error: fb.error };
        }
      }
      // Save every NEW person immediately (search is free; saving is
      // what makes the next tap for this company cost nothing) and
      // flag the ones already in the list.
      const people: { contactId: number; apolloId: string; name: string; title: string; location: string; linkedinUrl: string; alreadySaved: boolean; savedEmail: string }[] = [];
      const live = [...all];
      for (const p of res.people) {
        const existing = findSavedContact(live, p.name, targetCompany);
        if (existing) {
          // Fill in a LinkedIn URL / Apollo id Apollo just returned
          // for a person we already hold — still free, still no email
          // reveal.
          const patch: Partial<ContactRow> = {};
          if (!existing.linkedinUrl && p.linkedinUrl) patch.linkedinUrl = p.linkedinUrl;
          if (!existing.apolloId && p.apolloId) patch.apolloId = p.apolloId;
          if (Object.keys(patch).length) {
            await db.update(schema.contacts).set({ ...patch, updatedAt: now }).where(eq(schema.contacts.id, existing.id));
            Object.assign(existing, patch);
          }
          people.push({
            contactId: existing.id, apolloId: p.apolloId || existing.apolloId,
            name: existing.name, title: p.title || existing.title,
            location: p.location || existing.location, linkedinUrl: p.linkedinUrl || existing.linkedinUrl,
            alreadySaved: true, savedEmail: existing.email,
          });
          continue;
        }
        const [row] = await db.insert(schema.contacts).values({
          name: p.name, title: p.title, company: targetCompany, location: p.location,
          email: "", linkedinUrl: p.linkedinUrl, apolloId: p.apolloId,
          source: sourceLabel, foundAt: now,
          emailSent: false, emailSentDate: "", replied: false, repliedDate: "",
          createdAt: now, updatedAt: now,
        }).returning();
        if (row) live.push(row);
        people.push({
          contactId: row?.id ?? 0, apolloId: p.apolloId, name: p.name, title: p.title,
          location: p.location, linkedinUrl: p.linkedinUrl,
          alreadySaved: false, savedEmail: "",
        });
      }
      if (people.length > 0) ctx.invalidateQueries();
      return {
        ...base, configured: true, people, searched: true,
        usedFallbackTitles, totalFound: res.total, error: "",
      };
    },
  }),

  revealContactEmail: defineAction({
    description: "Reveals ONE saved contact's email via Apollo People Match — per person only, never bulk, 1 credit when an email comes back (a person with no email on file costs nothing). Dedupe runs first: if the contact (by id, or by name + company, or by email) is already saved WITH an email, that saved email is returned with status 'already-saved' and Apollo is never called, so no credit is spent twice on the same person. A successful reveal is written to the contacts list immediately and bumps the monthly reveal counter kept in settings. With no Apollo key saved it returns configured: false.",
    request: z.object({
      contactId: z.number().int().min(0),
      name: z.string().trim().max(200),
      company: z.string().trim().max(200),
    }),
    response: z.object({
      configured: z.boolean(),
      status: z.enum(["revealed", "already-saved", "no-email", "failed"]),
      email: z.string(),
      contactId: z.number(),
      revealsThisMonth: z.number(),
      error: z.string(),
    }),
    privileged: [Privileged.revealApolloEmail],
    async handler(ctx, args): Promise<{
      configured: boolean; status: "revealed" | "already-saved" | "no-email" | "failed";
      email: string; contactId: number; revealsThisMonth: number; error: string;
    }> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const reveals = await apolloRevealsThisMonth(ctx, now);
      const all = await loadAllContacts(ctx);
      let contact: ContactRow | null = null;
      if (args.contactId > 0) {
        contact = all.find((r) => r.id === args.contactId) ?? null;
      }
      if (!contact) {
        contact = findSavedContact(all, args.name, args.company);
      }
      if (contact && contact.email.trim()) {
        return { configured: true, status: "already-saved", email: contact.email, contactId: contact.id, revealsThisMonth: reveals, error: "" };
      }
      const apiKey = (await loadSetting(ctx, APOLLO_KEY_SETTING)).trim();
      if (!apiKey) {
        return { configured: false, status: "failed", email: "", contactId: contact?.id ?? 0, revealsThisMonth: reveals, error: "" };
      }
      const name = contact?.name ?? args.name;
      const company = contact?.company ?? args.company;
      const parts = name.trim().split(/\s+/);
      const res = await ctx.executePrivileged(Privileged.revealApolloEmail, {
        apiKey,
        apolloId: contact?.apolloId ?? "",
        firstName: parts[0] ?? "",
        lastName: parts.slice(1).join(" "),
        name,
        company,
      });
      if (res.error) {
        return { configured: true, status: "failed", email: "", contactId: contact?.id ?? 0, revealsThisMonth: reveals, error: res.error };
      }
      if (!res.found || !res.email) {
        // No email on file at Apollo — no credit charged. Still keep
        // any LinkedIn URL the match returned for this saved person.
        if (contact && !contact.linkedinUrl && res.linkedinUrl) {
          await db.update(schema.contacts).set({ linkedinUrl: res.linkedinUrl, updatedAt: now }).where(eq(schema.contacts.id, contact.id));
          ctx.invalidateQueries();
        }
        return { configured: true, status: "no-email", email: "", contactId: contact?.id ?? 0, revealsThisMonth: reveals, error: "" };
      }
      // Cross-check the returned address against the whole list: if
      // another row already holds it, never double-store it.
      const emailTwin = all.find((r) => r.email.trim().toLowerCase() === res.email.toLowerCase() && r.id !== contact?.id);
      if (emailTwin) {
        return { configured: true, status: "already-saved", email: emailTwin.email, contactId: emailTwin.id, revealsThisMonth: reveals, error: "" };
      }
      let contactId = contact?.id ?? 0;
      const patch = {
        email: res.email,
        title: res.title || contact?.title || "",
        location: res.location || contact?.location || "",
        linkedinUrl: res.linkedinUrl || contact?.linkedinUrl || "",
        updatedAt: now,
      };
      if (contact) {
        await db.update(schema.contacts).set(patch).where(eq(schema.contacts.id, contact.id));
      } else {
        const [row] = await db.insert(schema.contacts).values({
          name, title: patch.title, company, location: patch.location,
          email: res.email, linkedinUrl: patch.linkedinUrl, apolloId: "",
          source: `Apollo search — ${company}`, foundAt: now,
          emailSent: false, emailSentDate: "", replied: false, repliedDate: "",
          createdAt: now, updatedAt: now,
        }).returning();
        contactId = row?.id ?? 0;
      }
      const next = await bumpApolloReveals(ctx, now);
      ctx.invalidateQueries();
      return { configured: true, status: "revealed", email: res.email, contactId, revealsThisMonth: next, error: "" };
    },
  }),

  findContactLinkedin: defineAction({
    description: "Fills in a saved contact's missing LinkedIn URL from a fresh Apollo People Search for their company + title, matched by name. Search is free — no credits are spent and no email is revealed. Only a URL Apollo itself returns is saved; if Apollo has no match the field stays blank. With no Apollo key saved it returns configured: false.",
    request: z.object({ contactId: z.number().int().positive() }),
    response: z.object({
      configured: z.boolean(),
      found: z.boolean(),
      linkedinUrl: z.string(),
      error: z.string(),
    }),
    privileged: [Privileged.searchApolloPeople],
    async handler(ctx, args): Promise<{ configured: boolean; found: boolean; linkedinUrl: string; error: string }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.contacts).where(eq(schema.contacts.id, args.contactId)).limit(1);
      const contact = rows[0];
      if (!contact) throw new Error("That contact is no longer in your list.");
      if (contact.linkedinUrl.trim()) {
        return { configured: true, found: true, linkedinUrl: contact.linkedinUrl, error: "" };
      }
      const apiKey = (await loadSetting(ctx, APOLLO_KEY_SETTING)).trim();
      if (!apiKey) {
        return { configured: false, found: false, linkedinUrl: "", error: "" };
      }
      const titles = contact.title.trim() ? [contact.title.trim()] : APOLLO_PRIMARY_TITLES;
      const res = await ctx.executePrivileged(Privileged.searchApolloPeople, {
        apiKey, company: contact.company, titles, perPage: 25,
      });
      if (res.error) {
        return { configured: true, found: false, linkedinUrl: "", error: res.error };
      }
      const pk = personKey(contact.name);
      const match = res.people.find((p) => personKey(p.name) === pk && p.linkedinUrl.trim());
      if (!match) {
        return { configured: true, found: false, linkedinUrl: "", error: "" };
      }
      await db.update(schema.contacts).set({
        linkedinUrl: match.linkedinUrl,
        apolloId: contact.apolloId || match.apolloId,
        updatedAt: new Date(),
      }).where(eq(schema.contacts.id, contact.id));
      ctx.invalidateQueries();
      return { configured: true, found: true, linkedinUrl: match.linkedinUrl, error: "" };
    },
  }),

  listContacts: defineAction({
    description: "Lists the persistent outreach contacts — the same single list the job-card Find-people button and the Companies tab use. An optional company filter narrows to one company (matched loosely: case, punctuation and corporate suffixes like 'Group'/'Pty Ltd' are ignored). Also returns every company that has contacts (for the filter), this month's Apollo reveal count, and whether an Apollo key is saved.",
    request: z.object({ company: z.string().trim().max(200).default("") }),
    response: z.object({
      contacts: z.array(contactOutShape),
      companies: z.array(z.string()),
      revealsThisMonth: z.number(),
      apolloConfigured: z.boolean(),
    }),
    async handler(ctx, args): Promise<{ contacts: ContactOut[]; companies: string[]; revealsThisMonth: number; apolloConfigured: boolean }> {
      const all = await loadAllContacts(ctx);
      const companies: string[] = [];
      const seen = new Set<string>();
      for (const r of all) {
        const k = companyKey(r.company);
        if (k && !seen.has(k)) { seen.add(k); companies.push(r.company); }
      }
      companies.sort((a, b) => a.localeCompare(b));
      const filtered = args.company
        ? all.filter((r) => companyKey(r.company) === companyKey(args.company))
        : all;
      return {
        contacts: filtered.map(contactOut),
        companies,
        revealsThisMonth: await apolloRevealsThisMonth(ctx, new Date()),
        apolloConfigured: (await loadSetting(ctx, APOLLO_KEY_SETTING)).trim().length > 0,
      };
    },
  }),

  addContact: defineAction({
    description: "Adds a person to the persistent contacts list. Deduped by name + company and by email: if that person (or that email) is already saved, the existing entry is returned with created: false and nothing is duplicated. LinkedIn URLs are stored only as given — never invented.",
    request: z.object({
      name: z.string().trim().min(1).max(200),
      title: z.string().trim().max(200).default(""),
      company: z.string().trim().min(1).max(200),
      location: z.string().trim().max(200).default(""),
      email: z.string().trim().max(300).default(""),
      linkedinUrl: z.string().trim().max(500).default(""),
      source: z.string().trim().max(300).default(""),
    }),
    response: z.object({ created: z.boolean(), contact: contactOutShape }),
    async handler(ctx, args): Promise<{ created: boolean; contact: ContactOut }> {
      const db = ctx.db<typeof schema>();
      const all = await loadAllContacts(ctx);
      const existing = findSavedContact(all, args.name, args.company, args.email);
      if (existing) return { created: false, contact: contactOut(existing) };
      const now = new Date();
      const [row] = await db.insert(schema.contacts).values({
        name: args.name, title: args.title, company: args.company, location: args.location,
        email: args.email, linkedinUrl: args.linkedinUrl, apolloId: "",
        source: args.source || "Added manually", foundAt: now,
        emailSent: false, emailSentDate: "", replied: false, repliedDate: "",
        createdAt: now, updatedAt: now,
      }).returning();
      if (!row) throw new Error("The contact could not be saved.");
      ctx.invalidateQueries();
      return { created: true, contact: contactOut(row) };
    },
  }),

  updateContact: defineAction({
    description: "Updates fields of one saved contact by id — only the fields provided change; everything else on the entry stays exactly as it was. Refuses an email that already belongs to a different saved contact, so the list can never hold the same revealed address twice.",
    request: z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(200).optional(),
      title: z.string().trim().max(200).optional(),
      company: z.string().trim().min(1).max(200).optional(),
      location: z.string().trim().max(200).optional(),
      email: z.string().trim().max(300).optional(),
      linkedinUrl: z.string().trim().max(500).optional(),
      source: z.string().trim().max(300).optional(),
    }),
    response: z.object({ ok: z.literal(true), contact: contactOutShape }),
    async handler(ctx, args): Promise<{ ok: true; contact: ContactOut }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.contacts).where(eq(schema.contacts.id, args.id)).limit(1);
      const existing = rows[0];
      if (!existing) throw new Error("That contact is no longer in your list.");
      if (args.email !== undefined && args.email.trim()) {
        const all = await loadAllContacts(ctx);
        const twin = all.find((r) => r.id !== args.id && r.email.trim().toLowerCase() === args.email!.trim().toLowerCase());
        if (twin) throw new Error(`That email already belongs to ${twin.name} in your contacts list.`);
      }
      const patch: Partial<ContactRow> = { updatedAt: new Date() };
      if (args.name !== undefined) patch.name = args.name;
      if (args.title !== undefined) patch.title = args.title;
      if (args.company !== undefined) patch.company = args.company;
      if (args.location !== undefined) patch.location = args.location;
      if (args.email !== undefined) patch.email = args.email;
      if (args.linkedinUrl !== undefined) patch.linkedinUrl = args.linkedinUrl;
      if (args.source !== undefined) patch.source = args.source;
      await db.update(schema.contacts).set(patch).where(eq(schema.contacts.id, args.id));
      const after = await db.select().from(schema.contacts).where(eq(schema.contacts.id, args.id)).limit(1);
      ctx.invalidateQueries();
      return { ok: true, contact: contactOut(after[0] ?? existing) };
    },
  }),

  deleteContact: defineAction({
    description: "Deletes one saved contact by id. Only ever called after the user has explicitly confirmed the deletion in chat — the action itself does not prompt.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.contacts).where(eq(schema.contacts.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  markEmailed: defineAction({
    description: "Marks a saved contact as emailed (or clears that mark with clear: true). The date is the day the email was sent, YYYY-MM-DD; when marking without a date, today in Australia/Sydney is used.",
    request: z.object({
      id: z.number().int().positive(),
      date: z.string().trim().max(10).default(""),
      clear: z.boolean().default(false),
    }),
    response: z.object({ ok: z.literal(true), contact: contactOutShape }),
    async handler(ctx, args): Promise<{ ok: true; contact: ContactOut }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.contacts).where(eq(schema.contacts.id, args.id)).limit(1);
      const existing = rows[0];
      if (!existing) throw new Error("That contact is no longer in your list.");
      const patch = args.clear
        ? { emailSent: false, emailSentDate: "", updatedAt: new Date() }
        : { emailSent: true, emailSentDate: args.date || sydneyDateKey(new Date()), updatedAt: new Date() };
      await db.update(schema.contacts).set(patch).where(eq(schema.contacts.id, args.id));
      const after = await db.select().from(schema.contacts).where(eq(schema.contacts.id, args.id)).limit(1);
      ctx.invalidateQueries();
      return { ok: true, contact: contactOut(after[0] ?? existing) };
    },
  }),

  markReplied: defineAction({
    description: "Marks a saved contact as having replied (or clears that mark with clear: true). The date is the day the reply arrived, YYYY-MM-DD; when marking without a date, today in Australia/Sydney is used.",
    request: z.object({
      id: z.number().int().positive(),
      date: z.string().trim().max(10).default(""),
      clear: z.boolean().default(false),
    }),
    response: z.object({ ok: z.literal(true), contact: contactOutShape }),
    async handler(ctx, args): Promise<{ ok: true; contact: ContactOut }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.contacts).where(eq(schema.contacts.id, args.id)).limit(1);
      const existing = rows[0];
      if (!existing) throw new Error("That contact is no longer in your list.");
      const patch = args.clear
        ? { replied: false, repliedDate: "", updatedAt: new Date() }
        : { replied: true, repliedDate: args.date || sydneyDateKey(new Date()), updatedAt: new Date() };
      await db.update(schema.contacts).set(patch).where(eq(schema.contacts.id, args.id));
      const after = await db.select().from(schema.contacts).where(eq(schema.contacts.id, args.id)).limit(1);
      ctx.invalidateQueries();
      return { ok: true, contact: contactOut(after[0] ?? existing) };
    },
  }),

  startApifyFetch: defineAction({
    description: "Starts the daily Apify LinkedIn fetch (step 2): first collects any pending batch from the previous start (storing its finished runs' jobs), then — once per Sydney day, and only while the month's recorded Apify spend is under the $3.50 guard — starts capped actor runs for the next 4 of the 20 search phrases in the rotation (all 20 covered every 5 days). Each run: one phrase, Australia, jobs posted in the last 24 hours only, details on, capped by the platform run options maxItems 12 and maxTotalChargeUsd 0.05 (worst case $0.096/day, ~$2.98/month of the $5 free credit). Returns immediately with the started phrases — the runs finish in the background and are stored by collectApifyFetch. With no token saved it skips quietly (configured: false, no error). Apify is additive only: refreshJobs and its LinkedIn guest search are untouched and run regardless.",
    request: z.object({ via: z.enum(["button", "schedule"]).default("schedule") }),
    response: z.object({
      configured: z.boolean(),
      status: z.enum(["started", "already-started", "skipped-no-token", "skipped-budget", "failed"]),
      phrases: z.array(z.string()),
      runsStarted: z.number(),
      collectedStored: z.number(),
      collectedReturned: z.number(),
      stillRunning: z.number(),
      error: z.string(),
    }),
    privileged: [Privileged.apifyFetchLinkedIn],
    async handler(ctx, args): Promise<{ configured: boolean; status: "started" | "already-started" | "skipped-no-token" | "skipped-budget" | "failed"; phrases: string[]; runsStarted: number; collectedStored: number; collectedReturned: number; stillRunning: number; error: string }> {
      const token = (await loadSetting(ctx, "apify_token")).trim();
      if (!token) {
        return { configured: false, status: "skipped-no-token", phrases: [], runsStarted: 0, collectedStored: 0, collectedReturned: 0, stillRunning: 0, error: "" };
      }
      const now = new Date();
      // Yesterday's (or this morning's) runs land before today's
      // start: collect whatever is still pending first. A failed
      // collect never blocks the start.
      let collectedStored = 0;
      let collectedReturned = 0;
      let stillRunning = 0;
      try {
        const c = await collectApifyPending(ctx, token);
        collectedStored = c.stored;
        collectedReturned = c.returned;
        stillRunning = c.stillRunning;
      } catch {
        // Best-effort: the pending batch stays for the next collect.
      }
      const today = sydneyDateKey(now);
      const lastStart = (await loadSetting(ctx, APIFY_LAST_START_KEY)).trim();
      const pending = await loadApifyPending(ctx);
      if (lastStart === today || pending) {
        return { configured: true, status: "already-started", phrases: pending?.phrases ?? [], runsStarted: 0, collectedStored, collectedReturned, stillRunning, error: "" };
      }
      const monthSpend = await loadApifyMonthSpend(ctx, now);
      if (monthSpend >= APIFY_MONTH_GUARD_USD) {
        return { configured: true, status: "skipped-budget", phrases: [], runsStarted: 0, collectedStored, collectedReturned, stillRunning: 0, error: "" };
      }
      const profile = await loadProfile(ctx);
      const phrases = apifyPlanPhrases(profile?.targetRoles ?? "");
      const cursorRaw = Number.parseInt(await loadSetting(ctx, APIFY_ROTATION_KEY), 10);
      const cursor = Number.isFinite(cursorRaw) && cursorRaw >= 0 && phrases.length ? cursorRaw % phrases.length : 0;
      const todays: string[] = [];
      for (let i = 0; i < Math.min(APIFY_PHRASES_PER_DAY, phrases.length); i++) {
        const p = phrases[(cursor + i) % phrases.length];
        if (p) todays.push(p);
      }
      const res = await ctx.executePrivileged(Privileged.apifyFetchLinkedIn, {
        token, mode: "start", phrases: todays, runIds: [],
        maxItems: APIFY_MAX_ITEMS_PER_RUN, maxChargeUsd: APIFY_MAX_CHARGE_PER_RUN_USD,
      });
      const runs: ApifyPendingRun[] = [];
      const startErrors: string[] = [];
      for (const s of res.started) {
        if (s.runId) {
          runs.push({ runId: s.runId, phrase: s.phrase, status: "running", returned: 0, stored: 0, duplicates: 0, filtered: 0, costUsd: 0, error: "" });
        } else {
          startErrors.push(`${s.phrase}: ${s.error || "the run did not start"}`);
        }
      }
      if (phrases.length) {
        await saveSetting(ctx, APIFY_ROTATION_KEY, String((cursor + todays.length) % phrases.length));
      }
      if (runs.length) {
        await saveSetting(ctx, APIFY_LAST_START_KEY, today);
        const batch: ApifyPendingBatch = {
          startedAt: now.toISOString(),
          startedOn: today,
          origin: args.via === "button" ? "manual" : "scheduled",
          phrases: todays,
          runs,
        };
        await saveSetting(ctx, APIFY_PENDING_KEY, JSON.stringify(batch));
      } else if (startErrors.length) {
        // Nothing started (e.g. the token was rejected): record it as
        // the latest Apify receipt so the failure is visible on the
        // profile card instead of silent. The day is NOT marked
        // started, so a later start the same day can retry.
        const failedReceipt: ApifyFetchReceipt = {
          at: now.toISOString(), phrases: todays, returned: 0, stored: 0,
          duplicates: 0, filtered: 0, costUsd: 0, errors: startErrors,
          note: "No runs could be started.",
        };
        await saveSetting(ctx, APIFY_RECEIPT_KEY, JSON.stringify(failedReceipt));
      }
      ctx.invalidateQueries();
      return {
        configured: true,
        status: runs.length ? "started" : "failed",
        phrases: todays,
        runsStarted: runs.length,
        collectedStored, collectedReturned, stillRunning: 0,
        error: startErrors.join(" "),
      };
    },
  }),

  collectApifyFetch: defineAction({
    description: "Collects the pending Apify LinkedIn fetch batch: polls each started actor run once (polling is free), and for every finished run stores its jobs through the relevance gate and vegetarian company classification, deduped by LinkedIn job ID, normalised URL, title+location and title+company. Records each run's real cost against the monthly spend counter, and when the whole batch is done writes the Apify receipt (returned / stored / duplicates / filtered / cost / errors). Safe to call repeatedly — runs still going are simply reported as stillRunning and stay pending.",
    request: z.object({}),
    response: z.object({
      configured: z.boolean(),
      pending: z.boolean(),
      stillRunning: z.number(),
      returned: z.number(),
      stored: z.number(),
      duplicates: z.number(),
      filtered: z.number(),
      costUsd: z.number(),
      batchDone: z.boolean(),
      errors: z.array(z.string()),
      error: z.string(),
    }),
    privileged: [Privileged.apifyFetchLinkedIn],
    async handler(ctx): Promise<{ configured: boolean; pending: boolean; stillRunning: number; returned: number; stored: number; duplicates: number; filtered: number; costUsd: number; batchDone: boolean; errors: string[]; error: string }> {
      const token = (await loadSetting(ctx, "apify_token")).trim();
      if (!token) {
        return { configured: false, pending: false, stillRunning: 0, returned: 0, stored: 0, duplicates: 0, filtered: 0, costUsd: 0, batchDone: false, errors: [], error: "" };
      }
      try {
        const c = await collectApifyPending(ctx, token);
        if (c.stored > 0 || c.batchDone) ctx.invalidateQueries();
        return { configured: true, pending: c.pending, stillRunning: c.stillRunning, returned: c.returned, stored: c.stored, duplicates: c.duplicates, filtered: c.filtered, costUsd: c.costUsd, batchDone: c.batchDone, errors: c.errors, error: "" };
      } catch (e) {
        const pending = await loadApifyPending(ctx);
        return { configured: true, pending: !!pending, stillRunning: pending?.runs.filter((r) => r.status === "running").length ?? 0, returned: 0, stored: 0, duplicates: 0, filtered: 0, costUsd: 0, batchDone: false, errors: [], error: errText(e) };
      }
    },
  }),

  getApifyFetchStatus: defineAction({
    description: "Returns the Apify LinkedIn daily-fetch plan and state for the profile card: the rotation plan (phrases per day, per-run caps, worst-case daily and monthly cost against the free plan's $5), this month's recorded Apify fetch spend and the $3.50 start guard, the phrases the next start will run, any pending batch (started when, which phrases, how many runs are still going), and the last completed fetch's receipt (jobs returned, stored, duplicates, filtered out, cost in USD, errors). The token itself is never returned.",
    request: z.object({}),
    response: z.object({
      configured: z.boolean(),
      plan: z.object({
        totalPhrases: z.number(),
        phrasesPerDay: z.number(),
        rotationDays: z.number(),
        maxItemsPerRun: z.number(),
        maxChargePerRunUsd: z.number(),
        worstCaseDailyUsd: z.number(),
        worstCaseMonthlyUsd: z.number(),
        monthGuardUsd: z.number(),
      }),
      monthSpendUsd: z.number(),
      nextPhrases: z.array(z.string()),
      pending: z.object({
        startedAt: z.string(),
        phrases: z.array(z.string()),
        runsRunning: z.number(),
        runsDone: z.number(),
      }).nullable(),
      lastReceipt: z.object({
        at: z.string(),
        phrases: z.array(z.string()),
        returned: z.number(),
        stored: z.number(),
        duplicates: z.number(),
        filtered: z.number(),
        costUsd: z.number(),
        errors: z.array(z.string()),
        note: z.string(),
      }).nullable(),
    }),
    async handler(ctx) {
      const token = (await loadSetting(ctx, "apify_token")).trim();
      const now = new Date();
      const profile = await loadProfile(ctx);
      const phrases = apifyPlanPhrases(profile?.targetRoles ?? "");
      const cursorRaw = Number.parseInt(await loadSetting(ctx, APIFY_ROTATION_KEY), 10);
      const cursor = Number.isFinite(cursorRaw) && cursorRaw >= 0 && phrases.length ? cursorRaw % phrases.length : 0;
      const nextPhrases: string[] = [];
      for (let i = 0; i < Math.min(APIFY_PHRASES_PER_DAY, phrases.length); i++) {
        const p = phrases[(cursor + i) % phrases.length];
        if (p) nextPhrases.push(p);
      }
      const pending = await loadApifyPending(ctx);
      const receipt = await loadApifyReceipt(ctx);
      const daily = apifyWorstCaseDailyUsd();
      return {
        configured: token.length > 0,
        plan: {
          totalPhrases: phrases.length,
          phrasesPerDay: APIFY_PHRASES_PER_DAY,
          rotationDays: phrases.length ? Math.ceil(phrases.length / APIFY_PHRASES_PER_DAY) : 0,
          maxItemsPerRun: APIFY_MAX_ITEMS_PER_RUN,
          maxChargePerRunUsd: APIFY_MAX_CHARGE_PER_RUN_USD,
          worstCaseDailyUsd: Math.round(daily * 1000) / 1000,
          worstCaseMonthlyUsd: Math.round(daily * 31 * 100) / 100,
          monthGuardUsd: APIFY_MONTH_GUARD_USD,
        },
        monthSpendUsd: await loadApifyMonthSpend(ctx, now),
        nextPhrases,
        pending: pending ? {
          startedAt: pending.startedAt,
          phrases: pending.phrases,
          runsRunning: pending.runs.filter((r) => r.status === "running").length,
          runsDone: pending.runs.filter((r) => r.status !== "running").length,
        } : null,
        lastReceipt: receipt,
      };
    },
  }),

  importScraplingFeed: defineAction({
    description: "Imports the Scrapling pipeline's published jobs feed (one small public JSON file — latest.json in the user's public scrapling-job-feed GitHub repo, fetched with a single GET, no accounts or keys) into the job list. Every row runs through the same relevance gate, vegetarian company classification (filter-only — nothing is excluded at import for being meat-related) and dedupe as the Apify and board fetches, including LinkedIn job-ID dedupe for the feed's LinkedIn rows; passing rows store under board 'Scrapling' with their feed source (LinkedIn / Jora / Parmalat / Suntory / Nestlé / Birch & Waite) kept on the row. If the feed's own fetched_at is not newer than the last imported feed, the import reports alreadyImported and stores nothing. Every run writes the Jobs-tab fetch receipt (kind 'scrapling': returned / stored / duplicates / filtered / errors + the feed's fetched_at). Purely additive — no existing fetch source is changed. Takes no required arguments, so the daily schedule can invoke it bare; the Jobs-tab button passes via 'button'.",
    request: z.object({ via: z.enum(["button", "schedule"]).default("schedule") }),
    response: z.object({
      ok: z.boolean(),
      alreadyImported: z.boolean(),
      feedFetchedAt: z.string(),
      returned: z.number(),
      stored: z.number(),
      duplicates: z.number(),
      filtered: z.number(),
      errors: z.array(z.string()),
      message: z.string(),
    }),
    privileged: [Privileged.fetchScraplingFeed],
    async handler(ctx, args): Promise<ScraplingImportResult> {
      return runScraplingImport(ctx, args.via === "button" ? "manual" : "scheduled");
    },
  }),

  getCustomLocations: defineAction({
    description: "Returns the user's added locations (towns/regions beyond the built-in Sydney, Dubbo, Orange, Regional NSW, Tasmania and the interstate regional buckets — Regional VIC, Regional QLD, ACT, Regional SA, Regional WA, Regional NT) plus the one-tap suggestion list: NSW regional centres, Tasmanian towns and the main regional towns of every other state and territory (Ballarat, Toowoomba, Canberra, Mount Gambier, Bunbury, Darwin, Alice Springs, …). Added locations persist in the space's settings and appear as location filter options for pinpointing the Australia-wide list (which already covers them), and each can be fetched on its own.",
    request: z.object({}),
    response: z.object({
      locations: z.array(z.string()),
      suggestions: z.array(z.string()),
    }),
    async handler(ctx) {
      return {
        locations: await loadCustomLocations(ctx),
        suggestions: SUGGESTED_LOCATIONS,
      };
    },
  }),

  addCustomLocation: defineAction({
    description: "Adds a town or region the user searched for to their saved locations. The name is normalised to the board-label shape ('Town NSW' / 'Town, Tasmania') using the gazetteers for known towns. The location appears as a location filter for pinpointing the Australia-wide list and can be fetched on its own via the single-location refreshJobs call; the full fetch already covers every Australian town. Adding an existing location is a no-op that returns the current list.",
    request: z.object({ name: z.string().trim().min(1).max(80) }),
    response: z.object({ ok: z.literal(true), added: z.string(), locations: z.array(z.string()) }),
    async handler(ctx, args): Promise<{ ok: true; added: string; locations: string[] }> {
      const normalised = normalizeCustomLocation(args.name);
      if (!normalised) throw new Error("That doesn't look like a place name — try a town like Wagga Wagga or Launceston.");
      const current = await loadCustomLocations(ctx);
      if (!current.some((c) => c.toLowerCase() === normalised.toLowerCase())) {
        current.push(normalised);
        await saveSetting(ctx, CUSTOM_LOCATIONS_KEY, JSON.stringify(current));
      }
      ctx.invalidateQueries();
      return { ok: true, added: normalised, locations: current };
    },
  }),

  removeCustomLocation: defineAction({
    description: "Removes a user-added location from the saved list. Jobs already stored under that location stay in the list; the location is simply no longer fetched and no longer offered as a filter.",
    request: z.object({ name: z.string().trim().min(1).max(80) }),
    response: z.object({ ok: z.literal(true), locations: z.array(z.string()) }),
    async handler(ctx, args): Promise<{ ok: true; locations: string[] }> {
      const target = normalizeCustomLocation(args.name) || args.name.trim();
      const current = (await loadCustomLocations(ctx)).filter(
        (c) => c.toLowerCase() !== target.toLowerCase(),
      );
      await saveSetting(ctx, CUSTOM_LOCATIONS_KEY, JSON.stringify(current));
      ctx.invalidateQueries();
      return { ok: true, locations: current };
    },
  }),

  getJobFilters: defineAction({
    description: "Returns the user's saved Jobs-tab filter selection (location, board, experience level, sort order, vegetarian-only, agency posts, saved-only), or the defaults when none has been saved yet. The selection persists in the space's settings so it is restored on every open, reload and tab switch — the user does not have to re-pick their filters each session. Filters are view-only: they narrow the list the user sees and never change what a fetch retrieves.",
    request: z.object({}),
    response: z.object({
      filters: z.object({
        location: z.string(),
        board: z.string(),
        experienceLevel: z.enum(["all", "entry", "experienced"]),
        sort: z.enum(["newest", "entry_first"]),
        vegOnly: z.boolean(),
        includeAgencies: z.boolean(),
        savedOnly: z.boolean(),
        dutyFilter: z.enum(["all", "matched", "strong"]),
      }),
    }),
    async handler(ctx) {
      return { filters: await loadJobFilters(ctx) };
    },
  }),

  saveJobFilters: defineAction({
    description: "Saves the user's Jobs-tab filter selection into the space's settings so it persists across sessions, reloads and tab switches. Values are validated against the known boards, experience levels and sort orders; anything unrecognised falls back to its default rather than failing.",
    request: z.object({
      filters: z.object({
        location: z.string().trim().max(60),
        board: z.string().trim().max(40),
        experienceLevel: z.enum(["all", "entry", "experienced"]),
        sort: z.enum(["newest", "entry_first"]),
        vegOnly: z.boolean(),
        includeAgencies: z.boolean(),
        savedOnly: z.boolean(),
        dutyFilter: z.enum(["all", "matched", "strong"]).default("all"),
      }),
    }),
    response: z.object({
      ok: z.literal(true),
      filters: z.object({
        location: z.string(),
        board: z.string(),
        experienceLevel: z.enum(["all", "entry", "experienced"]),
        sort: z.enum(["newest", "entry_first"]),
        vegOnly: z.boolean(),
        includeAgencies: z.boolean(),
        savedOnly: z.boolean(),
        dutyFilter: z.enum(["all", "matched", "strong"]),
      }),
    }),
    async handler(ctx, args): Promise<{ ok: true; filters: JobFilters }> {
      const filters = sanitiseJobFilters(args.filters);
      await saveSetting(ctx, JOB_FILTERS_KEY, JSON.stringify(filters));
      ctx.invalidateQueries();
      return { ok: true, filters };
    },
  }),

  getSearchPhrases: defineAction({
    description: "Returns the exact search phrases the fetch searches for — the profile target roles plus the expanded food-technologist queries — so the user can verify the title searching in the UI.",
    request: z.object({}),
    response: z.object({ phrases: z.array(z.string()) }),
    async handler(ctx) {
      const profile = await loadProfile(ctx);
      return { phrases: getSearchPhrases(profile?.targetRoles ?? "") };
    },
  }),

  getFetchReceipt: defineAction({
    description: "Returns the last fetch run's receipt — when it ran, whether it was a scheduled or manual run, which parts ran and how many new jobs each stored, every rate-limit / timeout / board error it met with the retry count for that board — plus the schedule's current state (which part runs next, which parts are marked failed and owed a retry, and the labels of the parts still pending). Written by refreshJobs, refreshEasyCompanyJobs and refreshCompanyJobs at the end of every run; null receipt until the first run completes.",
    request: z.object({}),
    response: z.object({
      receipt: z.object({
        at: z.string(),
        kind: z.string(),
        origin: z.enum(["scheduled", "manual"]),
        summary: z.string(),
        parts: z.array(z.object({ label: z.string(), added: z.number(), failed: z.boolean() })),
        issues: z.array(z.object({
          board: z.string(),
          kind: z.enum(["rate_limit", "timeout", "error"]),
          detail: z.string(),
          retries: z.number(),
        })),
        retryNotes: z.array(z.string()),
        pendingParts: z.array(z.string()),
        feeds: z.array(z.object({
          key: z.string(),
          name: z.string(),
          returned: z.number(),
          added: z.number(),
          duplicates: z.number(),
          error: z.string(),
        })).optional(),
        internshipCounts: z.object({
          searches: z.object({
            returned: z.number(), stored: z.number(), duplicates: z.number(),
            filtered: z.number(), expired: z.number(), prFiltered: z.number(),
          }),
          prosple: z.object({
            returned: z.number(), stored: z.number(), duplicates: z.number(),
            filtered: z.number(), expired: z.number(), prFiltered: z.number(),
          }),
        }).optional(),
      }).nullable(),
      schedule: z.object({
        totalParts: z.number(),
        nextPart: z.number().nullable(),
        failedParts: z.array(z.number()),
        pendingLabels: z.array(z.string()),
      }),
    }),
    async handler(ctx) {
      const profile = await loadProfile(ctx);
      const plan = fetchChunkPlan(profile?.targetRoles ?? "");
      const receipt = await loadFetchReceipt(ctx);
      const failed = (await loadFailedChunks(ctx)).filter((i) => i < plan.totalChunks);
      const rawCursor = Number.parseInt(await loadSetting(ctx, "refresh_chunk_cursor"), 10);
      const cursor = Number.isFinite(rawCursor) && rawCursor >= 0 && rawCursor < plan.totalChunks ? rawCursor : 0;
      const pendingSet = new Set<number>(failed);
      for (let i = cursor; i < plan.totalChunks; i++) pendingSet.add(i);
      const pending = [...pendingSet].sort((a, b) => a - b);
      return {
        receipt,
        schedule: {
          totalParts: plan.totalChunks,
          nextPart: pending[0] !== undefined ? pending[0] + 1 : null,
          failedParts: failed.map((i) => i + 1),
          pendingLabels: pending.map((i) => `Part ${i + 1} of ${plan.totalChunks} (${plan.label(i)})`),
        },
      };
    },
  }),

  getVegBlocklist: defineAction({
    description: "Returns the user's personal vegetarian blocklist (employers hidden via 'Not vegetarian — hide this employer') and the cached per-company meat classifications.",
    request: z.object({}),
    response: z.object({ blocklist: z.array(z.string()), cachedMeatCompanies: z.array(z.string()) }),
    async handler(ctx) {
      const blocklist = await loadVegBlocklist(ctx);
      const cache = await loadCompanyMeatCache(ctx);
      const cached = Object.entries(cache).filter(([,v])=>v.isMeat).map(([k])=>k);
      return { blocklist, cachedMeatCompanies: cached };
    },
  }),

  testLabGate: defineAction({
    description: "Report-only check of the general-lab / biotech exclusion and the relevance gate: takes a company, a role title and a short description and returns whether that row would be stored by a fetch (passes), whether the employer is excluded as a general lab / biotech and why, whether the title is a generic lab title, whether the text carries a food-specific anchor, and the plain relevance verdicts. Stores nothing and writes no cache — safe to call any time to verify the gate live.",
    request: z.object({
      company: z.string().max(200).default(""),
      title: z.string().max(300).default(""),
      description: z.string().max(5000).default(""),
    }),
    response: z.object({
      passes: z.boolean(),
      labExcluded: z.boolean(),
      labReason: z.string(),
      cachedLabExcluded: z.boolean(),
      relevant: z.boolean(),
      plausibleTitleOnly: z.boolean(),
      genericLabTitle: z.boolean(),
      foodSpecificAnchor: z.boolean(),
      foodDutyAnchor: z.boolean(),
      vegFriendlyEmployer: z.boolean(),
    }),
    async handler(ctx, args) {
      const company = args.company.trim();
      const title = args.title.trim();
      const description = args.description.trim();
      const pure = classifyGeneralLab(company, description);
      let cachedLabExcluded = false;
      if (!pure.excluded && company) {
        const cache = await loadCompanyLabCache(ctx);
        cachedLabExcluded = !!cache[normalizeCompanyKey(company)]?.excluded;
      }
      const labExcluded = pure.excluded || cachedLabExcluded;
      const relevant = isRelevantJob(title, company, description || title);
      const plausibleTitleOnly = isPlausibleRoleTitle(title, company);
      return {
        passes: !labExcluded && (description.trim().length >= 120 ? relevant : plausibleTitleOnly),
        labExcluded,
        labReason: pure.excluded ? pure.reason : cachedLabExcluded ? "cached general-lab / biotech classification for this employer" : "",
        cachedLabExcluded,
        relevant,
        plausibleTitleOnly,
        genericLabTitle: isGenericLabTitle(title),
        foodSpecificAnchor: hasFoodSpecificAnchor(description),
        foodDutyAnchor: hasFoodDutyAnchor(description),
        vegFriendlyEmployer: isKnownVegFriendlyEmployer(company, description),
      };
    },
  }),

  getLabExclusions: defineAction({
    description: "Read-only: lists the curated general-lab / biotech exclusion list (employers stripped from the fetch — seeded with Eurofins and Cell Therapies), the cached per-company lab classifications, and the verified vegetarian-friendly employers (One Harvest) that override meat classification. Mirrors getVegBlocklist.",
    request: z.object({}),
    response: z.object({
      excludedCompanies: z.array(z.string()),
      cachedExcludedCompanies: z.array(z.string()),
      vegFriendlyEmployers: z.array(z.string()),
    }),
    async handler(ctx) {
      const cache = await loadCompanyLabCache(ctx);
      const cached = Object.entries(cache).filter(([, v]) => v.excluded).map(([k]) => k);
      return {
        excludedCompanies: [...KNOWN_GENERAL_LAB_COMPANIES],
        cachedExcludedCompanies: cached,
        vegFriendlyEmployers: [...KNOWN_VEG_FRIENDLY_EMPLOYERS],
      };
    },
  }),

  testInternshipGate: defineAction({
    description: "Report-only check of the internship classification used by the Internships tab: takes a role title and a description and returns whether that row would count as an internship, and which phrase matched. Matching is word-boundary only — 'internal' (as in 'internal audits') and 'international' never match. A title naming intern / internship / vacation program / a placement classifies on its own; in a description the wording must describe this role as the internship (an internship program or opportunity, a duration, 'an internship', seeking an intern, a placement program) — a bare mention of internships as the applicant's prior experience ('internships will be highly regarded') does not classify, which is what keeps graduate roles out. Stores nothing — safe to call any time to verify the classification live.",
    request: z.object({
      title: z.string().max(300).default(""),
      description: z.string().max(5000).default(""),
    }),
    response: z.object({
      isInternship: z.boolean(),
      matchedPhrase: z.string(),
      matchedIn: z.enum(["title", "description", "none"]),
    }),
    async handler(_ctx, args) {
      const inTitle = internshipMatchIn(args.title);
      if (inTitle) return { isInternship: true, matchedPhrase: inTitle, matchedIn: "title" as const };
      const inDesc = internshipDescMatchIn(args.description);
      if (inDesc) return { isInternship: true, matchedPhrase: inDesc, matchedIn: "description" as const };
      return { isInternship: false, matchedPhrase: "", matchedIn: "none" as const };
    },
  }),

  testPrFilter: defineAction({
    description: "Report-only check of the PR / citizenship filter applied at ingest to internships (11 Dec 2026): takes advertisement text and returns whether an internship with that text would be dropped for explicitly requiring Australian permanent residency, Australian citizenship or New Zealand citizenship — either by requirement phrasing in the ad's own words ('must be an Australian citizen', 'must hold Australian Permanent Residency / Citizenship', 'you'll need either permanent residency or citizenship') or by a structured Work rights section listing ONLY Australian Citizen / Australian Permanent Resident / New Zealand Citizen with no other visa category anywhere in the ad. Ads that only ask for 'full working rights', 'right to work in Australia', 'Australian work rights', 'unrestricted work rights' or 'valid work rights in Australia' PASS — the user will hold a 485 graduate visa with full work rights. The response names the matched phrase (or the limiting work-rights categories) and every work-rights category the section parse found. Stores nothing — safe to call any time to verify the rule live.",
    request: z.object({
      text: z.string().max(20000).default(""),
    }),
    response: z.object({
      excluded: z.boolean(),
      matched: z.string(),
      workRightsCategories: z.array(z.string()),
    }),
    async handler(_ctx, args) {
      const r = prExclusionIn(args.text);
      return { excluded: r.excluded, matched: r.matched, workRightsCategories: r.workRightsCategories };
    },
  }),

  testVetassess: defineAction({
    description: "Report-only check of the VETASSESS relevance indicator shown on every job card for Food Technologist ANZSCO 234212 (11 Dec 2026): takes a role title and a description and returns the tier the card would show — 'eligible' (Food Technologist / Food Scientist / NPD or Product Development Technologist titles), 'borderline' (QA Officer, QC Officer/Analyst, Food Safety Officer/Technician, QA Manager and close variants, or any title whose ad evidences standard-setting duties), or 'unlikely' (Regulatory Affairs, Production Supervisor, Laboratory Technician/Assistant, or no standard-setting duties at all) — plus the label, the standard-setting duties found in the text (developing/monitoring QC procedures and safety standards, writing/reviewing specifications, setting acceptance criteria, HACCP / Food Safety Plan authorship or ownership, method/SOP development and validation, shelf-life/packaging decisions, NPD trials, supervising technicians), whether any were evidenced, and the note the card carries. The rule behind it is VETASSESS's own: line QA/QC in food production without oversight of setting standards is not highly relevant, so a borderline title with only routine duties (sampling, line/label checks, following set procedures) is flagged likely NOT to count. Stores nothing — safe to call any time to verify the classification live.",
    request: z.object({
      title: z.string().max(300).default(""),
      description: z.string().max(20000).default(""),
    }),
    response: z.object({
      tier: z.enum(["eligible", "borderline", "unlikely"]),
      label: z.string(),
      duties: z.array(z.string()),
      evidenced: z.boolean(),
      note: z.string(),
    }),
    async handler(_ctx, args) {
      return vetassessRelevance(args.title, args.description);
    },
  }),

  hideEmployer: defineAction({
    description: "Adds an employer to the user's personal vegetarian blocklist: all its jobs are hidden whenever Vegetarian-friendly only is on. This is how an unknown meat company with a generic JD gets caught once spotted.",
    request: z.object({ company: z.string().trim().min(1).max(200) }),
    response: z.object({ ok: z.literal(true), blocklist: z.array(z.string()) }),
    async handler(ctx, args): Promise<{ ok: true; blocklist: string[] }> {
      const current = await loadVegBlocklist(ctx);
      if (!current.some(c=>normalizeCompanyKey(c)===normalizeCompanyKey(args.company))) {
        current.push(args.company.trim());
        await saveSetting(ctx, VEG_BLOCKLIST_KEY, JSON.stringify(current));
      }
      ctx.invalidateQueries();
      return { ok: true, blocklist: current };
    },
  }),

  unhideEmployer: defineAction({
    description: "Removes an employer from the user's personal vegetarian blocklist.",
    request: z.object({ company: z.string().trim().min(1).max(200) }),
    response: z.object({ ok: z.literal(true), blocklist: z.array(z.string()) }),
    async handler(ctx, args): Promise<{ ok: true; blocklist: string[] }> {
      const current = (await loadVegBlocklist(ctx)).filter(c=>normalizeCompanyKey(c)!==normalizeCompanyKey(args.company));
      await saveSetting(ctx, VEG_BLOCKLIST_KEY, JSON.stringify(current));
      ctx.invalidateQueries();
      return { ok: true, blocklist: current };
    },
  }),

  listJobs: defineAction({
    description: "Lists fetched jobs, optionally filtered by board, saved-only, location, vegetarian-friendly only, experience level (entry = no experience needed, experienced = some experience asked for — internships count), or a search term. Location filters match the job's own derived location (read from the listing itself, never the place that was searched) and include the user's added locations plus every other real location label actually present in the stored jobs (the response's discoveredLocations — Melbourne, Brisbane, Perth, Adelaide and any other place the Australia-wide fetch has found), so the user can pinpoint the nationwide list down to one city; the response includes per-location counts for the built-in regions, for each added location and for each discovered location. Rows that fail the title-anchored relevance check or the garbled-row rule (no real title, or no company AND no full description — a search snippet does not count as a description — or no company AND no location, PDF/search-page/US-mirror rows) are excluded at read time as well as removed by the repair, and a listing whose own text announces it is no longer available is excluded like an expired one, so an unrelated, garbled or dead row is never shown. Experience level is classified from the full job description when one is stored, otherwise from the short snippet. The includeAgencies flag (default true) hides agency-sourced posts — rows whose employer of record is a recruitment agency (Evolve Scientific, Bayside Group, Fuse Recruitment, Hoban, Hays, Randstad, Kelly) — from both the list and the location counts when set false; it changes visibility only, never the relevance or vegetarian rules those posts passed. Ordering is controlled by sort: 'newest' (default) is pure posting-date order across the whole list — newest first, whatever the experience level; 'entry_first' puts entry-level jobs first with the most recently posted first inside each level. Recency uses ONLY the board's real posting date (posted_at): a job with no known posting date is never treated as fresh — it sorts after every dated job (fetch time only breaks ties between undated jobs) and earns no 'new this week' badge, so a company-page row picked up today cannot masquerade as a fresh posting. The card label shows the posting date plus its age ('Posted 4 Nov 2026 · 30 days ago'). A posting date printed in the listing's own text overrides the stored date, and a listing whose own text shows an expiry/closing date that has passed is excluded (saved rows are kept but flagged isExpired). Each row also carries two fields read from the ad's own words: sponsorship (a short statement only when the ad itself mentions visa sponsorship, says sponsorship is unavailable, or requires full Australian working rights / citizens-PR only — empty when the ad is silent, never inferred) and keyPoints (up to four of the ad's own bullet lines from its responsibilities/requirements sections, taken from the stored full description only).",
    request: z.object({
      board: z.string().max(40).default("All"),
      savedOnly: z.boolean().default(false),
      search: z.string().max(200).default(""),
      location: z.string().max(60).default("All"),
      vegOnly: z.boolean().default(true),
      includeAgencies: z.boolean().default(true),
      dutyFilter: z.enum(["all", "matched", "strong"]).default("all"),
      experienceLevel: z.enum(["all", "entry", "experienced"]).default("all"),
      // Internships tab (11 Dec 2026): internshipsOnly keeps only rows
      // the word-boundary internship classifier accepts (title or best
      // text genuinely says intern / internship / vacation program /
      // work, industrial or student placement — "internal" never
      // matches, graduate roles never classify), and sort 'priority'
      // orders them Sydney first, then regional NSW, then Tasmania,
      // then other regional Australia (interstate metros and unstated
      // last), vegetarian-friendly first inside each region, then
      // newest posted first. The Jobs tab never passes either flag, so
      // its behaviour is unchanged.
      internshipsOnly: z.boolean().default(false),
      sort: z.enum(["entry_first", "newest", "priority"]).default("newest"),
      limit: z.number().int().positive().max(200).default(100),
    }),
    response: z.object({
      jobs: z.array(z.object({
        id: z.number(), title: z.string(), company: z.string(), location: z.string(),
        sourceBoard: z.string(), sourceUrl: z.string(), snippet: z.string(),
        salary: z.string(), postedHint: z.string(), saved: z.boolean(), fetchedAt: z.string(),
        postedAt: z.string().nullable(), postedLabel: z.string(), isExpired: z.boolean(),
        isMeatRelated: z.boolean(), isVegFriendly: z.boolean(),
        experienceLevel: z.enum(["entry", "experienced"]),
        experienceReason: z.string(),
        hasFullDescription: z.boolean(),
        fullDescription: z.string(),
        descriptionSource: z.string(),
        descriptionFetchedAt: z.string().nullable(),
        sponsorship: z.string(),
        keyPoints: z.array(z.string()),
        isAgency: z.boolean(),
        dutyScore: z.number(), dutyLabel: z.string(), dutyMatched: z.array(z.string()),
        vetassessTier: z.enum(["eligible", "borderline", "unlikely"]), vetassessLabel: z.string(), vetassessDuties: z.array(z.string()), vetassessEvidenced: z.boolean(), vetassessNote: z.string(),
        meatReason: z.string(),
      })),
      lastFetchedAt: z.string().nullable(),
      totalBeforeFilter: z.number(),
      locationCounts: z.object({
        all: z.number(), sydney: z.number(), dubbo: z.number(), orange: z.number(),
        regionalNsw: z.number(), tasmania: z.number(), unstated: z.number(),
        regionalVic: z.number(), regionalQld: z.number(), act: z.number(),
        regionalSa: z.number(), regionalWa: z.number(), regionalNt: z.number(),
      }),
      customCounts: z.array(z.object({ location: z.string(), count: z.number() })),
      discoveredLocations: z.array(z.object({ location: z.string(), count: z.number() })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const profile = await loadProfile(ctx);
      const excluded = profile?.excludedIndustries ?? DEFAULT_EXCLUDED_INDUSTRIES;
      const rows = await db.select().from(schema.jobs).orderBy(desc(schema.jobs.id)).limit(300);
      const vegBlocklist = await loadVegBlocklist(ctx);
      const meatCache = await loadCompanyMeatCache(ctx);
      const q = args.search.trim().toLowerCase();
      // Classification and matching run on the best text we hold for the job:
      // the full advertisement once fetched, otherwise the search snippet.
      const bestText = (r: typeof schema.jobs.$inferSelect) => r.fullDescription.trim() || r.snippet;
      const meatOf = (r: typeof schema.jobs.$inferSelect) => isMeatJob(r.company, `${r.title} ${r.company} ${bestText(r)}`, excluded, meatCache, vegBlocklist);
      // Printed-date checks read snippet AND full description together: the
      // "Date posted … / Expiring date …" lines can sit in either.
      const readNow = new Date();
      const allText = (r: typeof schema.jobs.$inferSelect) => `${r.snippet}\n${r.fullDescription}`;
      const expired = (r: typeof schema.jobs.$inferSelect) => isExpiredListing(allText(r), readNow);
      // A listing whose own text announces it is no longer available is
      // a dead ad (the Jora row whose description opened with "This job
      // is no longer available at seek.com.au"): never shown, exactly
      // like an expired one, even before the repair deletes the row.
      const dead = (r: typeof schema.jobs.$inferSelect) => isDeadListing(allText(r));
      // A date printed in the listing itself outranks the stored posting
      // date, so a stale row can never be presented as freshly posted.
      const effectivePostedAt = (r: typeof schema.jobs.$inferSelect) => printedPostedDate(allText(r), readNow) ?? r.postedAt;
      // Agency-sourced posts (the employer of record is a recruitment
      // agency — Evolve Scientific, Bayside Group, Fuse Recruitment,
      // Hoban, Hays, Randstad, Kelly) can be hidden with one toggle.
      // The toggle only controls visibility: agency posts pass the same
      // relevance and vegetarian rules as every other row.
      const AGENCY_COMPANY = /\b(evolve scientific|bayside|fuse recruitment|hoban|hays|randstad|kelly)\b/i;
      const isAgencyRow = (r: typeof schema.jobs.$inferSelect) => AGENCY_COMPANY.test(r.company);
      const filtered = rows.filter((r) => {
        if (args.board !== "All" && r.sourceBoard !== args.board) return false;
        if (!args.includeAgencies && isAgencyRow(r)) return false;
        if (args.savedOnly && !r.saved) return false;
        // A listing whose own text shows it has expired is not an open job:
        // drop it from the list at read time too (repair deletes the row).
        // Saved rows are kept but flagged isExpired so the card can say so.
        if (!r.saved && (expired(r) || dead(r))) return false;
        // Garbled rows and rows that fail the title-anchored relevance
        // check are never shown, even before the repair deletes them —
        // zero tolerance for unrelated postings anywhere in the list.
        // Saved and manual rows are the user's own and always stay.
        const isManualRow = r.sourceUrl.startsWith("manual:") || r.sourceBoard === "Manual";
        if (!r.saved && !isManualRow && isGarbledRow(r)) return false;
        if (!r.saved && !isManualRow && !rowPassesRelevance(r)) return false;
        if (args.internshipsOnly && !isInternshipListing(r.title, bestText(r))) return false;
        if (!matchesLocationFilter(r, args.location)) return false;
        if (!matchesExperienceFilter({ title: r.title, snippet: bestText(r) }, args.experienceLevel)) return false;
        if (args.vegOnly && meatOf(r)) return false;
        if (args.dutyFilter !== "all") { const dm = dutyMatch(bestText(r)); if (args.dutyFilter === "matched" && dm.score < 1) return false; if (args.dutyFilter === "strong" && dm.score < 3) return false; }
        if (q && !`${r.title} ${r.company} ${r.location} ${bestText(r)}`.toLowerCase().includes(q)) return false;
        return true;
      });
      // Ordering: "newest" (the default) is pure posting-date order across
      // the whole list — newest means newest, whatever the experience
      // level. "entry_first" groups entry-level jobs ahead of
      // experience-required ones, newest first inside each level.
      // Recency is the board's real posting date ONLY: a job whose board
      // states no posting date is never treated as fresh — it sorts after
      // every dated job (fetch time breaks the tie between undated jobs),
      // so a company-page row picked up today cannot jump the queue ahead
      // of ads genuinely posted this week.
      const recency = (r: typeof schema.jobs.$inferSelect) => effectivePostedAt(r)?.getTime() ?? Number.NEGATIVE_INFINITY;
      const levelOf = (r: typeof schema.jobs.$inferSelect) => classifyExperienceLevel(r.title, bestText(r)).level;
      // Internships-tab priority order (11 Dec 2026): Sydney, then
      // regional NSW (Dubbo and Orange included), then Tasmania, then
      // the other regional buckets; interstate capital metros and
      // unstated locations come last. Inside a region,
      // vegetarian-friendly rows come first (the same classification
      // the card badge uses), then newest posted first.
      const regionRank = (r: typeof schema.jobs.$inferSelect): number => {
        switch (regionOfJob(r)) {
          case "sydney": return 0;
          case "dubbo": case "orange": case "regional": return 1;
          case "tasmania": return 2;
          case "regionalVic": case "regionalQld": case "act":
          case "regionalSa": case "regionalWa": case "regionalNt": return 3;
          default: return 4;
        }
      };
      const vegFriendlyOf = (r: typeof schema.jobs.$inferSelect): boolean => {
        if (meatOf(r)) return false;
        const text = bestText(r);
        const hay = `${r.title} ${r.company} ${text}`.toLowerCase();
        return isKnownVegFriendlyEmployer(r.company, text) || VEG_FRIENDLY_TERMS.some((t) => hay.includes(t));
      };
      filtered.sort((a, b) => {
        if (args.sort === "priority") {
          const pa = regionRank(a) * 2 + (vegFriendlyOf(a) ? 0 : 1);
          const pb = regionRank(b) * 2 + (vegFriendlyOf(b) ? 0 : 1);
          if (pa !== pb) return pa - pb;
        }
        if (args.sort === "entry_first") {
          const la = levelOf(a) === "entry" ? 0 : 1;
          const lb = levelOf(b) === "entry" ? 0 : 1;
          if (la !== lb) return la - lb;
        }
        const ra = recency(a);
        const rb = recency(b);
        if (ra !== rb) return rb - ra;
        return b.fetchedAt.getTime() - a.fetchedAt.getTime() || b.id - a.id;
      });
      const page = filtered.slice(0, args.limit);
      // Per-location counts over the vegetarian-filtered list, so the filter
      // pills can show how many jobs are genuinely based in each place.
      // Garbled / irrelevant / expired rows are excluded here too, so the
      // counts describe the same list the user can open.
      const customLocations = await loadCustomLocations(ctx);
      const customCounts = customLocations.map((location) => ({ location, count: 0 }));
      const locationCounts = { all: 0, sydney: 0, dubbo: 0, orange: 0, regionalNsw: 0, tasmania: 0, unstated: 0, regionalVic: 0, regionalQld: 0, act: 0, regionalSa: 0, regionalWa: 0, regionalNt: 0 };
      // Discovered locations: every OTHER real location label actually
      // present in the stored jobs (Melbourne VIC, Brisbane QLD, Perth
      // WA, …), so the location filter offers every place the
      // Australia-wide list genuinely contains — not just the profile's
      // target areas. Labels already covered by the built-in regions or
      // a custom location are not repeated here.
      const discoveredMap = new Map<string, number>();
      const coveredByStandardOrCustom = (label: string, region: JobRegion): boolean => {
        if (region === "sydney" || region === "dubbo" || region === "orange" || region === "regional" || region === "tasmania") return true;
        return customLocations.some((c) => matchesLocationFilter({ title: "", company: "", location: label, snippet: "" }, c));
      };
      for (const r of rows) {
        if (!args.includeAgencies && isAgencyRow(r)) continue;
        if (args.vegOnly && meatOf(r)) continue;
        if (!r.saved && (expired(r) || dead(r))) continue;
        const isManualRow = r.sourceUrl.startsWith("manual:") || r.sourceBoard === "Manual";
        if (!r.saved && !isManualRow && (isGarbledRow(r) || !rowPassesRelevance(r))) continue;
        locationCounts.all++;
        const region = regionOfJob(r);
        if (region === "sydney") locationCounts.sydney++;
        else if (region === "dubbo") { locationCounts.dubbo++; locationCounts.regionalNsw++; }
        else if (region === "orange") { locationCounts.orange++; locationCounts.regionalNsw++; }
        else if (region === "regional") locationCounts.regionalNsw++;
        else if (region === "regionalVic") locationCounts.regionalVic++;
        else if (region === "regionalQld") locationCounts.regionalQld++;
        else if (region === "act") locationCounts.act++;
        else if (region === "regionalSa") locationCounts.regionalSa++;
        else if (region === "regionalWa") locationCounts.regionalWa++;
        else if (region === "regionalNt") locationCounts.regionalNt++;
        else if (region === "tasmania") locationCounts.tasmania++;
        else if (region === "unknown" || !r.location.trim()) locationCounts.unstated++;
        // "other" with a real label (an interstate place) is NOT
        // unstated — it is a discovered location below.
        const label = dedupeRepeatedLocation(r.location).replace(/,?\s+Australia$/i, "").trim();
        if (label && region === "other" && !coveredByStandardOrCustom(label, region)) {
          discoveredMap.set(label, (discoveredMap.get(label) ?? 0) + 1);
        }
        for (const cc of customCounts) {
          if (matchesLocationFilter(r, cc.location)) cc.count++;
        }
      }
      const discoveredLocations = [...discoveredMap.entries()]
        .map(([location, count]) => ({ location, count }))
        .sort((a, b) => b.count - a.count || a.location.localeCompare(b.location))
        .slice(0, 60);
      return {
        jobs: page.map((r) => {
          const text = bestText(r);
          const meat = meatOf(r);
          const dm = dutyMatch(text);
          const va = vetassessRelevance(r.title, text);
          const meatReason = !meat ? "" : vegBlocklist.some(b=>normalizeCompanyKey(b)===normalizeCompanyKey(r.company)) ? "Hidden by your blocklist for this employer" : isKnownMeatEmployer(r.company) ? "Known meat / seafood employer" : (normalizeCompanyKey(r.company) && meatCache[normalizeCompanyKey(r.company)]?.isMeat) ? "Employer classified as meat from an earlier ad" : "Meat terms in this ad";
          const hay = `${r.title} ${r.company} ${text}`.toLowerCase();
          // A verified vegetarian-friendly employer (One Harvest) is
          // veg-friendly by verification, even when its ad uses none of
          // the generic veg-friendly terms (a salad company's ad may
          // say "fresh-cut vegetables" and none of the listed words).
          const vegFriendly = !meat && (isKnownVegFriendlyEmployer(r.company, text) || VEG_FRIENDLY_TERMS.some((t) => hay.includes(t)));
          const exp = classifyExperienceLevel(r.title, text);
          const effPosted = effectivePostedAt(r);
          return {
            id: r.id, title: r.title, company: r.company,
            // Read-time cleanup for rows stored before the store-time
            // dedupe existed (Evolve pages repeat their address block):
            // collapse repeated location segments for display.
            location: dedupeRepeatedLocation(r.location),
            sourceBoard: r.sourceBoard, sourceUrl: r.sourceUrl, snippet: r.snippet,
            salary: r.salary, postedHint: r.postedHint, saved: r.saved,
            fetchedAt: r.fetchedAt.toISOString(),
            postedAt: effPosted ? effPosted.toISOString() : null,
            postedLabel: postedLabel(effPosted, r.fetchedAt),
            isExpired: expired(r),
            isMeatRelated: meat, isVegFriendly: vegFriendly,
            experienceLevel: exp.level, experienceReason: exp.reason,
            hasFullDescription: r.fullDescription.trim().length > 0,
            fullDescription: r.fullDescription,
            descriptionSource: r.descriptionSource,
            descriptionFetchedAt: r.descriptionFetchedAt ? r.descriptionFetchedAt.toISOString() : null,
            // Card fields read from the ad's own words: sponsorship only
            // when the ad states it ("" = the ad is silent, show nothing),
            // key points only from a stored full description.
            sponsorship: extractSponsorship(text),
            keyPoints: r.fullDescription.trim() ? extractKeyPoints(r.fullDescription) : [],
            isAgency: r.isAgency || isAgencyPoster(r.company),
            dutyScore: dm.score, dutyLabel: r.fullDescription.trim() ? dm.label : (dm.score>0 ? dm.label : "No description yet — duty match unknown"), dutyMatched: dm.matched,
            vetassessTier: va.tier, vetassessLabel: va.label, vetassessDuties: va.duties, vetassessEvidenced: va.evidenced, vetassessNote: va.note,
            meatReason,
          };
        }),
        lastFetchedAt: rows[0] ? rows[0].fetchedAt.toISOString() : null,
        totalBeforeFilter: rows.length,
        locationCounts,
        customCounts,
        discoveredLocations,
      };
    },
  }),

  refreshJobs: defineAction({
    description: "Fetches ALL relevant jobs across Australia (or one named location, for the per-location fetch) — CHUNKED (5 Dec 2026; company pass split 8 Dec 2026): the work is split into chunks of five search phrases (JobSpy + LinkedIn + Adzuna per chunk), then a web-search/Jora chunk, then a direct-company-feeds chunk, then a company-pages chunk; each chunk stores its rows before the next begins and reports per-chunk status (chunksRun, totalChunks, done, nextChunk, chunkNotes), so a chunk that fails or times out never loses rows earlier chunks stored. An explicit chunk argument runs exactly that chunk (the Jobs tab loops them); no chunk argument (the schedule) runs exactly ONE owed chunk per invocation — the schedule is split into six staggered morning runs so every chunk gets its own run with its own full time budget instead of one run racing a 75-second clock. A chunk that stores zero jobs while recording board errors counts as FAILED: it is persisted in a failed-chunk set, the chunk cursor never advances past it, and later scheduled runs retry it (in rotation with the cursor chunk, so one persistently failing chunk cannot starve the cycle). Every run writes a receipt (getFetchReceipt) recording when it ran, which parts ran, how many jobs each stored, every rate-limit / timeout / board error with that board's retry count, and which parts are still owed. Board calls retry transient failures with exponential backoff plus jitter, honouring Retry-After: the LinkedIn guest search treats HTTP 999 (LinkedIn's datacenter-IP answer) exactly like 429, spaces requests 3–7s apart and caps a run at 8 pages; LinkedIn detail reads are spaced 3s apart; JobSpy retries SEEK/Indeed timeouts and 429s; SEEK's job API, Adzuna and the direct career-page reads retry 429/5xx the same way; Firecrawl reads run sequentially with per-page backoff (the free plan's ~10/minute, 2-concurrent limits punish bursts). Locations are also cross-checked against the ad's own text: when a board label's town never appears in the full ad and the ad names exactly one other state-tagged place, the ad's place wins (the Bega ad labelled Wollongong, the Kununurra ad labelled Broome) — at store time, in a stored-row audit at the start of every fetch, and in repairJobLocations. Posted dates come from the boards themselves — SEEK rows take the listing datetime from SEEK's own job-details API (createdAt), and a stored SEEK row whose hint is still a relative 'hours ago' form is re-read from that API and corrected at the start of a fetch (the General Mills FSQ Technologist had sat in the list with its 3 Dec fetch date while SEEK's records say listed 26 Nov). All structured stores share the company path's raw-URL-twin handling: a byte-identical stored source_url is a duplicate, never a UNIQUE-constraint failure that aborts the refresh (the stored Wesgrowers Jora row, id 254, killed refreshes that way). Vegetarian is filter-only and never excludes a job at fetch/store time, and reports per-board health in boardNotes — a blocked or rate-limited board is named as an error there, never silently treated as 'no jobs', and the message and the board notes are composed from the same per-pass counts so they always agree about which pass supplied which jobs. Relevance is title-anchored on every pass: the role title must match a food/lab/QA pattern (QA/QC/quality, food technologist, lab technician/analyst, food safety, microbiology, sensory, NPD/product development, food analysis, regulatory affairs), non-food role families (maintenance, postal/delivery, guest/customer service, HR/recruitment, receptionist/admin, finance/banking and IT/tech analysts, sales, marketing) are hard-blocked unless the title is itself a food QA/lab role, the employer must be food/beverage/agriculture/pharma-nutrition/lab related or the role itself a food-lab role, and a description mention of food alone never passes a role. Rows with no company and no readable text are never stored, and only real pay figures are stored as salary. Passes: (1) a JobSpy deep scrape of SEEK and Indeed for EVERY target role in the profile × EVERY chosen location (last 30 days, real company/location/posting date/salary; Indeed rows arrive with full descriptions and are deduplicated by their jk listing id — an earlier URL-normalisation bug stripped the query string that carries Indeed's job id, so every Indeed row collided with the one stored Indeed row and was discarded; each new SEEK row's complete advertisement is pulled from SEEK's own job-details API, with one retry for ads the batch misses; Indeed runs on the TLS-impersonating session the other JobSpy boards use, with back-off retries, and its per-board errors are read from the scrape result); (2) LinkedIn via its public guest search feed (Australia-wide, last 7 days, real company/location/date per card) scoped to the user's areas before storing — interstate cards are counted and reported, not stored — with the full ad fetched from LinkedIn's guest detail endpoint for up to 5 newly stored rows; when the user has saved a LinkedIn proxy in the space's settings, the guest search and detail reads route through it via a local relay that rebuilds the host's egress chain (this host cannot connect to the proxy directly — its only way out is its own egress proxy, so the relay chains egress → user proxy → LinkedIn per connection; LinkedIn blocks this host's datacenter egress with 429/999 while a residential exit answers), and because the proxy rotates its exit IP per connection, a 429/999 from a proxy exit is NOT a proxy failure: it is retried on fresh connections (new exits, up to 3 attempts with short backoff) and recorded in the receipt as per-exit rate limits with their fresh-exit retry count, while only a 407, a timeout or a connection error — or every fresh exit limiting — falls back to the direct path for that call, also named in the receipt, which records which path LinkedIn used; the proxy is an optional boost, never a dependency, and its URL is never returned to the client or written into any note; on HTTP 429 before anything is collected, the error is surfaced and a tightly-scoped JobSpy LinkedIn fallback runs instead; (3) the web-search pass over SEEK, Indeed, LinkedIn, Adzuna and Jora — Jora rows are enriched through a Firecrawl read of the Jora page itself (company, place and full ad text parsed from the page, with Jora's search chrome, header block, button lines and bank-details warning scrubbed out so only the ad body is stored, and the stored snippet regenerated from the first ~200 characters of that ad body rather than Jora's search snippet, which opens with a 'Company – Place $pay … from seek.com.au' meta block; a page announcing the job is no longer available is never stored, and a Jora result whose own posting date — from the search metadata or printed on the page itself — is more than 30 days old is not picked up at all, since Jora keeps resurfacing old ads and every other pass already windows to the last 30 days), re-checked against the vegetarian and relevance filters on the enriched text, and held back when they cannot be enriched; non-Jora web results are no longer stored at all, because this pass can attribute neither a company nor a full advertisement to them and unattributed snippet-only rows are the garbled class the rules keep out — the structured passes cover every board with attributed rows; (4) Adzuna via its official API when the user has saved a free app_id/app_key in the space's settings — without keys the board reports 'needs free key'. Each job's location comes from the board's own structured location or the listing's own words — never from the place searched, and a board location is never overwritten by a text parse. Expired listings (per the ad's own printed dates) are skipped. Deduplicates by normalised URL (keeping boards' identifying query parameters), by role + location, and by role + company, so the same job arriving via several boards is stored once. Pass 5 covers the user's target companies in the two company chunks. The feeds chunk reads the direct feeds (every endpoint verified live: Workday CXS for Saputo, ALS, Bega and Baxter and SmartRecruiters for SGS via their public JSON APIs, Employment Hero for the Birch & Waite watch, PageUp RSS for Asahi and Swisse, Teamtailor's jobs.json for Noumi, PepsiCo's careers sitemap — its job pages carry JobPosting JSON-LD with the address country — and Fonterra's server-rendered Avature SearchJobs list, whose rows carry real 'Posted' dates) — one small call per company, each company's jobs stored before the next feed starts, with the feed's own posting date (Workday startDate, SmartRecruiters releasedDate, PageUp pubDate) stored where it publishes one, and per-feed returned / stored / error results recorded in the run receipt. The pages chunk reads the career pages that have no feed (the plain listings, the SuccessFactors search pages for Arnott's / George Weston Foods / Ferrero, and the sitemap portals Mars / Lion / McCain / Evolve / Bayside whose job pages are server-rendered, plus the v2food EthicalJobs check). Both apply the same relevance, vegetarian and division screens (e.g. no Don smallgoods at GWF, no Purina at Nestlé, no CopRice at SunRice), require the full advertisement, deduplicate against board rows by URL, title+location and title+company, and store survivors under sourceBoard 'Company' with the company recorded; per-company results are reported in boardNotes, and each step is isolated so a failure names its real error there instead of failing the whole pass — the combined pass timed out as one chunk on 8 Dec 2026 and stored nothing, which is why it is split. The same Phase 1 pass also runs standalone every morning as refreshEasyCompanyJobs with its own time budget. The JS-heavy career pages run weekly via refreshCompanyJobs, not here, to conserve Firecrawl credits.",
    privileged: [Privileged.scrapeJobsBatch, Privileged.fetchSeekDetails, Privileged.fetchLinkedInGuest, Privileged.fetchLinkedInDetail, Privileged.scrapeLinkedInFallback, Privileged.fetchAdzunaJobs, Privileged.scrapeJobPage, Privileged.fetchCompanyPagesDirect, Privileged.fetchAtsJobsBatch],
    request: z.object({
      location: z.string().max(60).optional(),
      // Chunked fetch (5 Dec 2026): the full Australia-wide fetch outgrew
      // the ~120s action budget (two live runs died at the limit storing
      // almost nothing, because every pass ran inside one invocation).
      // The work is now split into chunks — one group of search phrases
      // per chunk (JobSpy + LinkedIn + Adzuna for those phrases), then a
      // web-search/Jora chunk, then a company-pages chunk — and each
      // chunk stores its rows before the next begins, so a chunk that
      // fails or times out never loses the rows earlier chunks stored.
      // Passing chunk runs exactly that chunk (the Jobs tab drives the
      // sequence and reports per-chunk status). Omitting it (the daily
      // cron) resumes at a stored cursor and runs as many chunks as fit
      // inside a soft budget, so every scheduled run completes and the
      // cycle advances.
      chunk: z.number().int().min(0).max(30).optional(),
    }),
    response: z.object({ added: z.number(), found: z.number(), skippedMeat: z.number(), skippedDuplicates: z.number(), skippedExpired: z.number(), jobspyAdded: z.number(), companyAdded: z.number(), companyDuplicates: z.number(), boardNotes: z.array(z.string()), message: z.string(), chunksRun: z.array(z.number()), totalChunks: z.number(), done: z.boolean(), nextChunk: z.number().nullable(), chunkNotes: z.array(z.string()), issues: z.array(z.object({ board: z.string(), kind: z.enum(["rate_limit", "timeout", "error"]), detail: z.string(), retries: z.number() })), failedChunks: z.array(z.number()), prFiltered: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const profile = await loadProfile(ctx);
      // The user's optional LinkedIn proxy ("" = direct). Read once
      // per run and passed to the LinkedIn guest/detail calls only;
      // it is never returned to the client or written into any note —
      // the receipt records only which path LinkedIn used and, on a
      // fallback, the failure reason.
      const linkedinProxyUrl = (await loadSetting(ctx, "linkedin_proxy_url")).trim();
      const roles = (profile?.targetRoles ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      const roleQuery = roles.length ? roles.slice(0, 2).join(" OR ") : "food science product development food technologist quality assurance";
      // Fetch scope (user direction, 4 Dec 2026): the FULL fetch is
      // Australia-wide — it retrieves every relevant job in the
      // country, and the Jobs-tab filters (which persist) are how the
      // user pinpoints within that list. The profile's target locations
      // and the user-added towns no longer limit what the full fetch
      // retrieves; they remain the default filter options and the
      // areas the user cares most about. A single-location fetch
      // (args.location, from the Filters sheet) stays scoped to that
      // one place exactly as before. The search-location list is
      // therefore just "Australia" for a full fetch — one nationwide
      // query per role instead of one per town, which also keeps the
      // bigger geography inside the action budget.
      const isFullFetch = !args.location;
      const locations = args.location ? [args.location] : ["Australia"];
      // The user's own areas, kept for reporting (the LinkedIn
      // out-of-area note on a single-location fetch) — not a fetch cap.
      const targetAreas = parseLocations(profile?.targetLocations ?? "");
      if (isFullFetch) {
        const custom = await loadCustomLocations(ctx);
        for (const c of custom) {
          if (!targetAreas.some((l) => l.toLowerCase() === c.toLowerCase())) targetAreas.push(c);
        }
      }
      const excluded = profile?.excludedIndustries ?? DEFAULT_EXCLUDED_INDUSTRIES;
      const focus = profile?.industryFocus ?? DEFAULT_INDUSTRY_FOCUS;
      const focusShort = "brewery bakery biscuits cookies juice beverage plant-based";
      // Expanded phrases (fix 1): profile roles (kept) + the explicit
      // food-technologist queries. JobSpy/LinkedIn/Adzuna all use this list.
      const searchTerms = getSearchPhrases(profile?.targetRoles ?? "")
        .map((r) => r.replace(/\s*\/\s*/g, " ").replace(/\s+/g, " ").trim())
        .filter(Boolean);

      const existing = await db.select().from(schema.jobs);
      const seenUrls = new Set(existing.map((e) => normalizeJobUrl(e.sourceUrl)));
      const seenKeys = new Set(existing.map((e) => jobIdentityKey(e.title, e.location)));
      const seenCompanyKeys = new Set(
        existing.map((e) => jobCompanyKey(e.title, e.company)).filter((k) => k !== ""),
      );
      let added = 0;
      let jobspyAdded = 0;
      let jobspyFound = 0;
      let guestAdded = 0;
      let fallbackAdded = 0;
      let linkedinDescribed = 0;
      let linkedinOutOfArea = 0;
      let linkedinFound = 0;
      let adzunaAdded = 0;
      let adzunaFound = 0;
      let seekDescribed = 0;
      let skippedMeat = 0;
      let skippedDuplicates = 0;
      let skippedExpired = 0;
      let skippedIrrelevant = 0;
      // Internships dropped at ingest for explicitly requiring
      // Australian PR / citizenship (11 Dec 2026) — counted apart
      // from the off-target filter so the receipt can name them.
      let skippedPrFiltered = 0;
      // Per-board health lines, surfaced to the user after the fetch. A
      // board that was blocked, rate-limited or misconfigured is named
      // here as a problem — it is never rendered as "no jobs".
      const boardNotes: string[] = [];
      // Structured run health for the receipt (7 Dec 2026): every
      // rate-limit, timeout or board failure a pass meets is recorded
      // here with the board's retry count, and the per-chunk outcome
      // (stored count + issues met) decides whether a chunk counts as
      // FAILED — zero stored with board errors — for the cursor rule.
      const runIssues: FetchIssue[] = [];
      const retryNotes: string[] = [];
      const noteIssue = (board: string, detail: string, retries = 0, kind?: FetchIssue["kind"]): void => {
        runIssues.push({ board, kind: kind ?? classifyIssueKind(detail), detail, retries });
      };
      const chunkResults: { idx: number; added: number; failed: boolean }[] = [];
      const now = new Date();
      const startedAtMs = Date.now();
      // Pass counters shared across chunks (declared here because the
      // passes below are per-chunk closures over the same totals).
      let jobspyFailed = false;
      let webFound = 0;
      let companyAdded = 0;
      let companyDuplicates = 0;

      /* Chunk layout (5 Dec 2026 — see the request-schema note): phrase
         groups of 5, then the web-search/Jora chunk, then (full fetch
         only) the company-pages chunk. Every chunk stores its own rows
         as it goes; nothing is held in memory across chunks. */
      const PHRASES_PER_CHUNK = 5;
      const phraseGroups: string[][] = [];
      for (let i = 0; i < searchTerms.length; i += PHRASES_PER_CHUNK) {
        phraseGroups.push(searchTerms.slice(i, i + PHRASES_PER_CHUNK));
      }
      const WEB_CHUNK = phraseGroups.length;
      const FEEDS_CHUNK = phraseGroups.length + 1;
      const PAGES_CHUNK = phraseGroups.length + 2;
      const totalChunks = isFullFetch ? phraseGroups.length + 3 : phraseGroups.length + 1;
      const chunkLabel = (idx: number): string => {
        if (idx < phraseGroups.length) {
          const g = phraseGroups[idx] ?? [];
          return `role searches ${idx * PHRASES_PER_CHUNK + 1}–${idx * PHRASES_PER_CHUNK + g.length} of ${searchTerms.length} (${g.join(", ")})`;
        }
        if (idx === WEB_CHUNK) return "web search & Jora";
        if (idx === FEEDS_CHUNK) return "direct company feeds";
        return "target-company career pages";
      };
      // Soft budget for multi-chunk invocations (the cron's no-arg run
      // and single-location fetches): always run at least one chunk,
      // then stop starting new chunks once this much time has elapsed,
      // so the invocation itself always finishes inside the hard cap.
      const CHUNK_SOFT_BUDGET_MS = 75000;

      /* SEEK posted-date audit (5 Dec 2026): a SEEK row whose stored
         hint is still a RELATIVE board hint ("4 hours ago") or which
         has no posted date at all carries a date derived at fetch time,
         not the board's listing date — the General Mills FSQ
         Technologist (SEEK 96131550) sat in the list with its fetch
         date (3 Dec) while SEEK's own records say it was listed
         26 Nov. Re-read those rows from SEEK's job-details API, whose
         createdAt IS the listing datetime, and correct the stored date
         (and rewrite the hint in absolute form so the row is not
         re-audited on every fetch). Runs at the start of every
         refreshJobs invocation — once a row is corrected its hint is
         absolute, so later invocations find no suspects and skip the
         API call entirely. */
      {
        try {
          const suspects = existing.filter(
            (r) => seekJobIdFromUrl(r.sourceUrl) && (!r.postedAt || /\bago\b/i.test(r.postedHint)),
          );
          if (suspects.length) {
            const { details, retries: seekAuditRetries } = await fetchSeekDetailsForJobs(ctx, suspects);
            if (seekAuditRetries > 0) retryNotes.push(`SEEK's job API needed ${seekAuditRetries} backoff retr${seekAuditRetries === 1 ? "y" : "ies"} while re-checking stored posting dates.`);
            let corrected = 0;
            for (const r of suspects) {
              const d = details.get(r.id);
              if (!d || !d.datePosted) continue;
              const boardDate = new Date(d.datePosted);
              if (Number.isNaN(boardDate.getTime())) continue;
              if (!r.postedAt || sydneyDayIndex(r.postedAt) !== sydneyDayIndex(boardDate)) {
                await db.update(schema.jobs).set({
                  postedAt: boardDate,
                  postedHint: `Posted ${formatSydneyDate(boardDate)}`,
                }).where(eq(schema.jobs.id, r.id));
                r.postedAt = boardDate;
                corrected++;
              }
            }
            if (corrected > 0) {
              boardNotes.push(`SEEK: corrected the posted date on ${corrected} stored job${corrected === 1 ? "" : "s"} from SEEK's own listing records — the stored date had been taken from a relative "hours ago" hint at fetch time, not from the board.`);
            }
          }
        } catch {
          // Best-effort: a failed audit never blocks the fetch itself.
        }
      }

      /* Location cross-check (7 Dec 2026): a board label that disagrees
         with the ad's own address is corrected when the evidence is
         one-sided — the stored town never appears in the ad and the ad
         names exactly one other state-tagged place (the Bega /
         Wollongong and One Tree / Broome-vs-Kununurra cases). Runs
         over every stored row with a full description; the same check
         runs at store time below and in repairJobLocations. */
      {
        try {
          const fixes: string[] = [];
          for (const r of existing) {
            const corrected = crossCheckedLocation(r.location, r.fullDescription);
            if (!corrected) continue;
            await db.update(schema.jobs).set({ location: corrected }).where(eq(schema.jobs.id, r.id));
            fixes.push(`"${r.title}" (${r.company || r.sourceBoard}): ${r.location || "no location"} → ${corrected}`);
            r.location = corrected;
          }
          if (fixes.length) {
            boardNotes.push(`Location check: corrected ${fixes.length} stored job location${fixes.length === 1 ? "" : "s"} where the board's label disagreed with the address in the ad itself — ${fixes.slice(0, 3).join("; ")}${fixes.length > 3 ? "; …" : ""}.`);
          }
        } catch {
          // Best-effort: a failed cross-check never blocks the fetch.
        }
      }

      // Shared store path for structured rows (JobSpy, LinkedIn, Adzuna):
      // relevance → vegetarian → expiry → dedup (URL, role+place,
      // role+company) → insert. Returns true when the row was stored.
      const storeStructuredRow = async (row: {
        title: string; company: string; location: string; board: string;
        url: string; fullText: string; descriptionSource: string;
        salary: string; postedAt: Date | null; checkText?: string;
        titleOnlyCheck?: boolean;
      }): Promise<boolean> => {
        const normUrl = normalizeJobUrl(row.url);
        if (seenUrls.has(normUrl)) { skippedDuplicates++; return false; }
        const title = row.title.slice(0, 300);
        const company = row.company.slice(0, 200);
        const checkText = row.checkText ?? row.fullText;
        // Garbled-row guard: a row with no company AND no real
        // description is not a verifiable job ad and is never stored.
        // The DESCRIPTION (fullText) is what counts — a long search
        // snippet in checkText let the company-less rows 144/153/156 in
        // through the Adzuna and web passes. SEEK listings are exempt —
        // their company and full ad are backfilled from SEEK's own API
        // by job id even when this pass could not read them.
        if (!company.trim() && row.fullText.trim().length < 120 && !seekJobIdFromUrl(row.url)) {
          skippedIrrelevant++;
          return false;
        }
        // General-lab / biotech exclusion (11 Dec 2026) — a hard
        // store-time exclusion, unlike vegetarian (filter-only).
        if ((await labGate(ctx, company, checkText || title)).excluded) { skippedIrrelevant++; return false; }
        const relevant = row.titleOnlyCheck
          ? isPlausibleRoleTitle(title, company)
          : isRelevantJob(title, company, checkText || title);
        if (!relevant) { skippedIrrelevant++; return false; }
        // PR / citizenship internship filter (11 Dec 2026): a row
        // that genuinely classifies as an internship AND explicitly
        // requires Australian PR or citizenship is dropped at ingest
        // — the daily internship phrase parts (5–6 of 9) are covered
        // by this same check, as is any internship a board returns
        // for another phrase. Ordinary jobs are never checked, so
        // the Jobs tab's fetch and filtering are untouched.
        if (isInternshipListing(title, checkText || title) && prExclusionIn(checkText || title).excluded) { skippedPrFiltered++; return false; }
        // Vegetarian is filter-only (fix 4): no meat exclusion at store
        // time in any pass. The company classification is cached so the
        // list filter can flag this employer even on generic JDs.
        await cacheCompanyClassification(ctx, company, checkText, excluded);
        if (isExpiredListing(checkText || title, now)) { skippedExpired++; return false; }
        // Location cross-check (7 Dec 2026): when the full ad is on
        // hand and its own address one-sidedly disagrees with the
        // board's label (board town absent from the ad, exactly one
        // other state-tagged place named), the ad's place wins — see
        // crossCheckedLocation for the exact rules.
        const derivedLoc = crossCheckedLocation(row.location, row.fullText) ?? row.location;
        const key = jobIdentityKey(title, derivedLoc);
        const companyKey = jobCompanyKey(title, company);
        if (seenKeys.has(key) || (companyKey !== "" && seenCompanyKeys.has(companyKey))) {
          skippedDuplicates++;
          return false;
        }
        // Raw-URL twin check + UNIQUE-to-duplicate handling, the same
        // protection storeCompanyJobRow already had (5 Dec 2026, the
        // Jora case): the jobs table carries a UNIQUE index on the RAW
        // source_url while every dedup above keys on the NORMALISED
        // URL. The stored Wesgrowers Jora row (id 254) has an empty
        // location, so on re-fetch its title+location key missed, the
        // enriched title parsed differently enough to miss the
        // title+company key too, and the insert then hit the stored
        // row's byte-identical indexed URL (search engines return the
        // same Jora URL verbatim) — the UNIQUE failure propagated out
        // of this store path and errored the WHOLE refresh. Ask the
        // table directly before inserting, and convert any residual
        // UNIQUE failure at insert time into a duplicate: a raw-URL
        // twin is a duplicate, never a refresh-killing error.
        const rawTwin = await db.select({ id: schema.jobs.id }).from(schema.jobs)
          .where(eq(schema.jobs.sourceUrl, row.url)).limit(1);
        if (rawTwin.length) { skippedDuplicates++; return false; }
        seenUrls.add(normUrl);
        seenKeys.add(key);
        if (companyKey !== "") seenCompanyKeys.add(companyKey);
        const fullText = row.fullText;
        const hasFull = fullText.trim().length >= 300;
        const postedAt = printedPostedDate(fullText, now) ?? row.postedAt;
        // Jora rows never store the board's search snippet (it opens
        // with a "Company – Place $pay … from seek.com.au" meta block):
        // their snippet is regenerated from the cleaned ad body. Every
        // other board keeps the snippet/full-text opening as before.
        const snippetText = row.board === "Jora" && fullText.trim()
          ? joraSnippetFromDescription(fullText)
          : (hasFull ? fullText : checkText).slice(0, 1200);
        try {
          await db.insert(schema.jobs).values({
            title,
            company,
            isAgency: isAgencyPoster(company),
            location: derivedLoc,
            sourceBoard: row.board,
            sourceUrl: row.url,
            snippet: snippetText,
            fullDescription: hasFull ? fullText.slice(0, 20000) : "",
            descriptionSource: hasFull ? row.descriptionSource : "",
            descriptionFetchedAt: hasFull ? now : null,
            // Only a real pay figure is stored as salary — boards also put
            // benefit slogans ("Benefits designed to make life better") in
            // the salary slot, and those are left blank.
            salary: cleanSalary(row.salary),
            postedHint: postedAt ? `Posted ${formatSydneyDate(postedAt)}` : "",
            postedAt,
            saved: false,
            fetchedAt: now,
            createdAt: now,
          });
        } catch (e) {
          if (/unique constraint failed:\s*jobs\.source_url/i.test(errText(e))) {
            skippedDuplicates++;
            return false;
          }
          throw e;
        }
        added++;
        return true;
      };

      /* Pass 1 — JobSpy deep scrape (SEEK + Indeed): every target role ×
         the fetch scope (Australia-wide on a full fetch, one town on a
         single-location fetch), last 30 days. This is the "all open roles"
         pass: structured rows with real posting dates, companies and full
         descriptions, instead of thin search snippets. A JobSpy failure
         (venv missing, board blocking) never sinks the refresh — the
         remaining passes still run — but it IS reported in boardNotes.
         Chunked (5 Dec 2026): runs once per phrase-group chunk with
         only that group's phrases, storing as it goes. */
      const runJobspyPass = async (phrases: string[]): Promise<void> => {
      try {
        const queries: { searchTerm: string; location: string }[] = [];
        for (const loc of locations) {
          const jobspyLoc = /tasmania/i.test(loc) ? "Tasmania" : (loc.trim().toLowerCase() === "australia" ? "Australia" : loc.replace(/,?\s*Australia$/i, "").trim());
          for (const term of phrases) queries.push({ searchTerm: term, location: jobspyLoc });
        }
        const batch = await ctx.executePrivileged(Privileged.scrapeJobsBatch, {
          queries: queries.slice(0, 40),
          resultsWanted: 15,
          hoursOld: 720,
        });
        jobspyFound = batch.jobs.length;
        for (const st of batch.boardStatus) {
          const label = st.board === "seek" ? "SEEK" : st.board === "indeed" ? "Indeed" : st.board;
          if (st.error) {
            boardNotes.push(`${label}: the scrape reported a problem (${st.error}) — treat its count as unreliable this run.`);
            noteIssue(label, st.error, st.retries);
          } else if (st.retries > 0) {
            retryNotes.push(`${label}: the scrape needed ${st.retries} backoff retr${st.retries === 1 ? "y" : "ies"} (a timeout or rate limit that cleared) before it answered.`);
          }
        }
        /* JobSpy's SEEK rows carry no description text at all, so pull the
           complete advertisement for each new SEEK row from SEEK's own
           job-details API before storing — otherwise every SEEK job lands
           as "Snippet only" and document generation has nothing proper to
           tailor against. Ads the batch misses are retried once (in the
           4 Dec run, 7 of 51 batch-missed ads all fetched fine on a second
           attempt). A SEEK API failure never sinks the pass: those rows
           are stored snippet-only and can be backfilled later. */
        const seekDetailByUrl = new Map<string, SeekDetail>();
        try {
          const needy = batch.jobs.filter(
            (j) => boardFromUrl(j.jobUrl, j.site) === "SEEK"
              && (j.description ?? "").trim().length < 300
              && !seenUrls.has(normalizeJobUrl(j.jobUrl)),
          );
          if (needy.length) {
            const items = needy.slice(0, 60).map((j) => ({ key: normalizeJobUrl(j.jobUrl), url: j.jobUrl }));
            const fill = (details: { key: string; found: boolean; description: string; company: string; location: string; salary: string; isExpired: boolean; datePosted: string }[]) => {
              for (const d of details) {
                if (d.found) {
                  seekDetailByUrl.set(d.key, {
                    description: d.description, company: d.company, location: d.location,
                    salary: d.salary, isExpired: d.isExpired, datePosted: d.datePosted,
                  });
                }
              }
            };
            const res = await ctx.executePrivileged(Privileged.fetchSeekDetails, { items });
            fill(res.details);
            if (res.retries > 0) retryNotes.push(`SEEK's job API needed ${res.retries} backoff retr${res.retries === 1 ? "y" : "ies"} while reading the new ads' full text.`);
            const missed = items.filter((i) => !seekDetailByUrl.has(i.key));
            if (missed.length) {
              const retry = await ctx.executePrivileged(Privileged.fetchSeekDetails, { items: missed });
              fill(retry.details);
              if (retry.retries > 0) retryNotes.push(`SEEK's job API needed ${retry.retries} more backoff retr${retry.retries === 1 ? "y" : "ies"} on the second read of the missed ads.`);
            }
          }
        } catch (e) {
          // SEEK's API unavailable — SEEK rows are stored snippet-only.
          noteIssue("SEEK", `SEEK's job-details API could not be read this run (${errText(e)}) — new SEEK rows are stored snippet-only and can be backfilled.`);
        }
        for (const j of batch.jobs) {
          const normUrl = normalizeJobUrl(j.jobUrl);
          const detail = seekDetailByUrl.get(normUrl);
          if (detail?.isExpired) { skippedExpired++; continue; }
          const rawDesc = (j.description ?? "").trim().length >= 300
            ? j.description
            : (detail?.description ?? j.description ?? "");
          const fullText = rawDesc ? cleanJobMarkdown(rawDesc) : "";
          const fromSeekApi = !!detail && fullText.length >= 300 && (j.description ?? "").trim().length < 300;
          const company = j.company || detail?.company || "";
          // Location: the board's own structured location first (gazetteer-
          // mapped, e.g. "Rooty Hill, NSW" → "Rooty Hill, Sydney NSW"); the
          // cleaned board string is itself real data when no gazetteer match.
          // SEEK's detail label is the fallback when JobSpy gave none.
          const boardLoc = (j.location || detail?.location || "").replace(/,?\s*Australia\s*$/i, "").trim();
          // The board's structured location is authoritative: map the
          // board label itself through the gazetteer, and keep the board's
          // own words verbatim when no gazetteer entry matches. The title
          // is parsed only when the board gave no location at all — mixing
          // the title into the board label let a title's place-name (or a
          // missing one) corrupt a good board location.
          const derivedLoc = boardLoc
            ? (deriveLocation("", boardLoc) || boardLoc)
            : deriveLocation(j.title, "");
          const stored = await storeStructuredRow({
            title: j.title,
            company,
            location: derivedLoc,
            board: boardFromUrl(j.jobUrl, j.site),
            url: j.jobUrl,
            fullText,
            descriptionSource: fromSeekApi
              ? "Full listing via SEEK's own job API"
              : "Full listing via JobSpy (SEEK / Indeed)",
            salary: j.salaryText || detail?.salary || "",
            // Posted date: SEEK's own API listing datetime (createdAt)
            // when the detail was read — it is the board's exact
            // instant; JobSpy's date_posted (a date-only truncation of
            // the same listingDate) is the fallback, and a date printed
            // in the ad text still outranks both inside the store.
            postedAt: (detail?.datePosted ? parsePostedDate(detail.datePosted, null, now) : null)
              ?? parsePostedDate(j.datePosted || null, null, now),
          });
          if (stored) {
            jobspyAdded++;
            if (fromSeekApi) seekDescribed++;
          }
        }
      } catch (e) {
        jobspyFailed = true;
        boardNotes.push("SEEK & Indeed (JobSpy deep scrape): the scrape itself failed this run — results below come from the other passes. It usually recovers by the next fetch.");
        noteIssue("SEEK & Indeed", `the JobSpy deep scrape itself failed (${errText(e)})`, 0);
      }
      };

      /* Pass 2 — LinkedIn via its public guest search feed: Australia-wide,
         last 7 days, one query per target role. Cards carry the real
         company, location and posting date but no description. The feed
         searches all of Australia; on a FULL fetch every in-country card
         is eligible (the relevance and vegetarian gates still apply) —
         on a single-location fetch cards are scoped to that place
         before storing, and out-of-scope results are counted and
         reported, never stored. For
         each newly stored card the full ad is read from LinkedIn's guest
         detail endpoint (up to 5 per refresh) so LinkedIn rows arrive
         WITH descriptions. Because the cards have no body text, relevance
         uses the title-only check. When the guest feed rate-limits
         (HTTP 429) before collecting anything, the error is surfaced and
         JobSpy's LinkedIn scraper runs as a tightly-scoped fallback
         (LinkedIn alone, 15 results per query, up to 3 backoff retries
         on 429/999, counted into the receipt). Per-pass counts are tracked separately so the refresh
         message and the board notes can never disagree about which pass
         supplied the jobs. Chunked (5 Dec 2026): runs once per
         phrase-group chunk with only that group's phrases — which also
         keeps the guest call inside its 12-query contract cap (the old
         all-phrases call exceeded it once the phrase list passed 12). */
      const runLinkedinPass = async (phrases: string[]): Promise<void> => {
      try {
        // A guest call that throws (host hiccup, script crash) is treated
        // exactly like a rate-limit: the error is surfaced and the JobSpy
        // LinkedIn fallback below runs instead of LinkedIn silently
        // contributing nothing.
        // One privileged call PER PHRASE, aggregated here: the daemon
        // caps every privileged call at a 30-second wall-clock budget,
        // and a single five-phrase call carrying politeness sleeps and
        // 429 backoff waits blew straight through it (proven live
        // 7 Dec 2026 — the call died at 30s and took its jobs and
        // retry counts with it). Per-phrase calls keep every call
        // small; this loop holds the run-level limits the research
        // calls for — at most ~8 guest pages per chunk pass, and a
        // stop as soon as LinkedIn rate-limits (the remaining phrases
        // would only meet the same wall).
        const guest: { jobs: { title: string; company: string; location: string; jobUrl: string; datePosted: string }[]; errors: string[]; rateLimited: boolean; retries: number; rateLimitHits: number; viaProxy: boolean; proxyError: string; proxyRateLimitHits: number; proxyFreshRetries: number } = {
          jobs: [], errors: [], rateLimited: false, retries: 0, rateLimitHits: 0, viaProxy: false, proxyError: "", proxyRateLimitHits: 0, proxyFreshRetries: 0,
        };
        let guestPages = 0;
        let guestThrew = "";
        for (const phrase of phrases) {
          if (guest.rateLimited || guestPages >= 8) break;
          try {
            const one = await ctx.executePrivileged(Privileged.fetchLinkedInGuest, {
              queries: [{ keywords: phrase }],
              proxyUrl: linkedinProxyUrl,
            });
            guest.jobs.push(...one.jobs);
            guest.errors.push(...one.errors);
            guest.retries += one.retries;
            guest.rateLimitHits += one.rateLimitHits;
            guestPages += one.pages;
            if (one.rateLimited) guest.rateLimited = true;
            if (one.viaProxy) guest.viaProxy = true;
            if (!guest.proxyError && one.proxyError) guest.proxyError = one.proxyError;
            guest.proxyRateLimitHits += one.proxyRateLimitHits;
            guest.proxyFreshRetries += one.proxyFreshRetries;
          } catch (e) {
            // The reason rides along into the receipt — a bare "it
            // failed" hid whether the script crashed, the host hiccuped
            // or the call was refused, and the fix differed each time.
            guestThrew = (e instanceof Error ? e.message : String(e)).replace(/\s+/g, " ").slice(0, 180);
            break;
          }
        }
        if (guestThrew) {
          guest.errors.push(`the guest search could not run this run (${guestThrew})`);
        }
        linkedinFound = guest.jobs.length;
        if (guest.rateLimited) {
          noteIssue("LinkedIn", `the guest search was rate-limited (HTTP 429/999) — ${guest.rateLimitHits} rate-limit response${guest.rateLimitHits === 1 ? "" : "s"} met, retried ${guest.retries} time${guest.retries === 1 ? "" : "s"} with backoff before the limit held`, guest.retries, "rate_limit");
        } else if (guest.retries > 0) {
          retryNotes.push(`LinkedIn's guest search needed ${guest.retries} backoff retr${guest.retries === 1 ? "y" : "ies"} (rate limits that cleared) before it answered.`);
        }
        for (const e of guest.errors) {
          if (/rate-limited the guest search/i.test(e)) continue; // recorded above
          noteIssue("LinkedIn", e, 0);
        }
        const inUserArea = (loc: string): boolean => {
          // Full fetch: Australia-wide — every card the guest feed
          // returns is in scope; the relevance/vegetarian gates in
          // storeStructuredRow still decide what is stored.
          if (isFullFetch) return true;
          const region = regionForLocation(loc);
          if (region === "sydney" || region === "dubbo" || region === "orange"
            || region === "tasmania" || region === "regional") return true;
          // The fetched town itself (and user-added towns outside the
          // gazetteers) still count as in-area.
          return locations.some((l) => {
            const town = townNameOf(l);
            return town.length >= 3 && mentionsTown(loc, town);
          });
        };
        const guestStoredIds: number[] = [];
        const storeGuestRow = async (g: { title: string; company: string; location: string; jobUrl: string; datePosted: string }) => {
          const boardLoc = (g.location || "").replace(/,?\s*Australia\s*$/i, "").trim();
          const derivedLoc = boardLoc
            ? (deriveLocation("", boardLoc) || boardLoc)
            : deriveLocation(g.title, "");
          // The guest feed searches all of Australia. On a full fetch
          // every card is in scope; on a single-location fetch only
          // cards actually based in scope are stored — the rest are
          // counted so the board notes can say how many were left out.
          if (!inUserArea(derivedLoc)) { linkedinOutOfArea++; return; }
          if (args.location) {
            const probe = { title: g.title, company: g.company, location: derivedLoc, snippet: "" };
            if (!matchesLocationFilter(probe, args.location)) return;
          }
          const stored = await storeStructuredRow({
            title: g.title, company: g.company, location: derivedLoc,
            board: "LinkedIn", url: g.jobUrl, fullText: "",
            descriptionSource: "", salary: "",
            postedAt: parsePostedDate(g.datePosted || null, null, now),
            checkText: "",
            titleOnlyCheck: true,
          });
          if (stored) {
            guestAdded++;
            const idRows = await db.select({ id: schema.jobs.id })
              .from(schema.jobs)
              .where(eq(schema.jobs.sourceUrl, g.jobUrl))
              .limit(1);
            if (idRows[0]) guestStoredIds.push(idRows[0].id);
          }
        };
        for (const g of guest.jobs) await storeGuestRow(g);
        // Full ad text for the newly stored guest rows, from LinkedIn's
        // guest detail endpoint — the earlier build never ran this at
        // fetch time, so LinkedIn rows sat at 0 descriptions. Capped at 5
        // per refresh to protect the run's time budget; the rest are
        // filled by the backfillLinkedInDescriptions action / Fetch button.
        let detailFailures = 0;
        let detailFailureText = "";
        // Which transport served LinkedIn this run (guest pass so
        // far; the detail reads below add to it) — reported in the
        // receipt's notes, never as an issue: a dead proxy falling
        // back to direct is the design working, not a board failure,
        // and it must never mark the chunk failed.
        let linkedinViaProxy = guest.viaProxy;
        let linkedinProxyError = guest.proxyError;
        // Per-exit rate limits met through the proxy (guest pass so
        // far; the detail reads below add theirs): a 429/999 answers
        // one rotating exit, not the proxy, so these are receipt
        // facts, never a proxy failure.
        let linkedinProxyRateLimitHits = guest.proxyRateLimitHits;
        let linkedinProxyFreshRetries = guest.proxyFreshRetries;
        const detailIds = guestStoredIds.slice(0, 5);
        for (let di = 0; di < detailIds.length; di++) {
          const id = detailIds[di] as number;
          // Spread the detail reads out (7 Dec 2026): LinkedIn
          // rate-limits bursts, so the up-to-5 guest detail fetches
          // are spaced 3s apart instead of fired back-to-back.
          if (di > 0) await new Promise((resolve) => setTimeout(resolve, 3000));
          try {
            const rowRows = await db.select().from(schema.jobs).where(eq(schema.jobs.id, id)).limit(1);
            const row = rowRows[0];
            if (!row) continue;
            const fetched = await scrapeAndStoreDescription(ctx, row, linkedinProxyUrl);
            if (fetched.viaProxy) linkedinViaProxy = true;
            if (!linkedinProxyError && fetched.proxyError) linkedinProxyError = fetched.proxyError;
            linkedinProxyRateLimitHits += fetched.proxyRateLimitHits ?? 0;
            linkedinProxyFreshRetries += fetched.proxyFreshRetries ?? 0;
            linkedinDescribed++;
          } catch (e) {
            // Rate-limited or unreadable — the row stays snippet-only and
            // the backfill retries it on a later open. The failure is
            // recorded for the receipt, not swallowed silently.
            detailFailures++;
            if (!detailFailureText) detailFailureText = errText(e);
          }
        }
        if (detailFailures > 0) {
          noteIssue("LinkedIn", `${detailFailures} of ${detailIds.length} full-ad reads for the new LinkedIn rows failed (${detailFailureText}) — those rows stay snippet-only until the backfill reads them`, 0);
        }
        if (linkedinProxyUrl) {
          if (linkedinProxyError) {
            retryNotes.push(`LinkedIn: proxy failed (${linkedinProxyError}), fell back to direct.`);
          }
          if (linkedinProxyRateLimitHits > 0) {
            // Rate-limited exits are recorded apart from failures:
            // each was retried on a fresh exit, and the proxy is
            // only out of the run when every fresh exit limited too
            // (in which case LinkedIn ran direct afterwards without
            // the proxy being marked failed).
            retryNotes.push(`LinkedIn: ${linkedinProxyRateLimitHits} rate-limit answer${linkedinProxyRateLimitHits === 1 ? "" : "s"} (429/999) came from proxy exits — each retried on a fresh exit (${linkedinProxyFreshRetries} fresh-exit retr${linkedinProxyFreshRetries === 1 ? "y" : "ies"})${linkedinViaProxy ? ", and a later exit served" : " before LinkedIn fell back to direct"}.`);
          }
          retryNotes.push(linkedinViaProxy
            ? "LinkedIn ran through the saved proxy this run."
            : "LinkedIn ran direct this run — the saved proxy did not serve it.");
        } else {
          retryNotes.push("LinkedIn ran direct this run (no proxy saved).");
        }
        // The JobSpy LinkedIn fallback runs only when the guest feed
        // produced nothing storable AND reported a problem — running it
        // after a partially successful guest pass (the old behaviour)
        // burned a minute of budget and muddied the reporting.
        if (guestAdded === 0 && (guest.rateLimited || guest.errors.length > 0)) {
          try {
            const fb = await ctx.executePrivileged(Privileged.scrapeLinkedInFallback, {
              queries: phrases.slice(0, 3).map((t) => ({
                searchTerm: t,
                location: locations[0] ?? "Sydney NSW",
              })),
              resultsWanted: 15,
            });
            linkedinFound += fb.jobs.length;
            for (const e of fb.errors.slice(0, 2)) { boardNotes.push(e); noteIssue("LinkedIn", e, fb.retries); }
            if (fb.retries > 0 && fb.errors.length === 0) {
              retryNotes.push(`LinkedIn's JobSpy fallback needed ${fb.retries} backoff retr${fb.retries === 1 ? "y" : "ies"} (rate limits that cleared) before it answered.`);
            }
            for (const j of fb.jobs) {
              const boardLoc = (j.location || "").replace(/,?\s*Australia\s*$/i, "").trim();
              const derivedLoc = boardLoc
                ? (deriveLocation("", boardLoc) || boardLoc)
                : deriveLocation(j.title, "");
              // Same scoping as the guest feed: Australia-wide on a
              // full fetch; on a single-location fetch the fallback
              // searches with one location but LinkedIn still returns
              // wider results, which stay out.
              if (!inUserArea(derivedLoc)) {
                linkedinOutOfArea++;
                continue;
              }
              if (args.location) {
                const probe = { title: j.title, company: j.company, location: derivedLoc, snippet: "" };
                if (!matchesLocationFilter(probe, args.location)) continue;
              }
              const stored = await storeStructuredRow({
                title: j.title, company: j.company, location: derivedLoc,
                board: "LinkedIn", url: j.jobUrl,
                fullText: j.description ? cleanJobMarkdown(j.description) : "",
                descriptionSource: "Full listing via JobSpy (LinkedIn)",
                salary: j.salaryText,
                postedAt: parsePostedDate(j.datePosted || null, null, now),
                titleOnlyCheck: !(j.description ?? "").trim(),
              });
              if (stored) fallbackAdded++;
            }
          } catch (e) {
            const why = (e instanceof Error ? e.message : String(e)).replace(/\s+/g, " ").slice(0, 160);
            boardNotes.push(`LinkedIn: the JobSpy LinkedIn fallback also failed this run (${why}).`);
            noteIssue("LinkedIn", `the JobSpy LinkedIn fallback also failed this run (${why})`, 0);
          }
        }
        // Board notes are composed from the per-pass counts, so they
        // always agree with the refresh message: a pass is only credited
        // with jobs it actually stored, and a 429 that arrived AFTER some
        // queries succeeded is reported as partial, not as "no jobs".
        for (const e of guest.errors) {
          if (/rate-limited the guest search/i.test(e)) continue; // composed below from the counts
          boardNotes.push(`LinkedIn: ${e}`);
        }
        if (guest.rateLimited) {
          boardNotes.push(guestAdded > 0
            ? `LinkedIn: the guest search was rate-limited (HTTP 429) partway through — the ${guestAdded} job${guestAdded === 1 ? "" : "s"} collected before the limit are in the list above; the remaining role searches were skipped this run.`
            : fallbackAdded > 0
              ? `LinkedIn: the guest search was rate-limited (HTTP 429) before any jobs were collected — the ${fallbackAdded} LinkedIn job${fallbackAdded === 1 ? "" : "s"} in the list came from the JobSpy LinkedIn fallback instead.`
              : "LinkedIn: the guest search was rate-limited (HTTP 429) and the JobSpy LinkedIn fallback also returned nothing — LinkedIn contributed no jobs this run. The limit usually clears within the hour.");
        } else if (guestAdded === 0 && guest.errors.length > 0 && fallbackAdded === 0) {
          boardNotes.push("LinkedIn: the guest search reported a problem and the fallback returned nothing — LinkedIn contributed no jobs this run.");
        }
        if (linkedinOutOfArea > 0) {
          boardNotes.push(`LinkedIn: ${linkedinOutOfArea} result${linkedinOutOfArea === 1 ? "" : "s"} were outside ${args.location ? `the fetched location (${args.location})` : `your areas (${targetAreas.join(", ")})`} and were not stored.`);
        }
      } catch (e) {
        boardNotes.push("LinkedIn: the guest search could not run this run — no LinkedIn jobs were fetched.");
        noteIssue("LinkedIn", `the guest search could not run (${errText(e)})`, 0);
      }
      };

      /* Pass 3 — web search over the boards the structured passes do not
         cover (and top-ups for the ones they do). Jora results are held
         aside and enriched before storing (see below). Non-Jora results
         are no longer stored at all: this pass can attribute neither a
         company nor a full advertisement to them, and unattributed
         snippet-only rows are precisely the garbled class (no company,
         no description, sometimes no location) the zero-tolerance rule
         keeps out — the structured passes cover every board with
         attributed rows. The results still feed the found count, the
         dedup sets and the Jora hold-aside. Chunked (5 Dec 2026): this
         pass is its own chunk (the web searches and the capped Jora
         Firecrawl reads are slow enough to starve the phrase passes
         when everything shared one invocation). */
      const runWebPass = async (): Promise<void> => {
      const boards = ["SEEK", "Indeed", "LinkedIn", "Adzuna", "Jora"];
      const all: SearchResult[] = [];
      // Search each location; prioritise vegetarian-friendly sectors in half the queries.
      // One search per board/location is enough for the boards the structured
      // passes already cover (SEEK, Indeed, LinkedIn, Adzuna) — this pass is
      // their top-up. Jora keeps both variants: it has no other structured
      // route in, and its enrichment cap means coverage matters more than
      // depth. (Two variants × every board × every location pushed the
      // whole refresh past the worker time limit once the LinkedIn guest
      // pass started succeeding.)
      let webSearchAttempts = 0;
      let webSearchFailures = 0;
      for (const loc of locations) {
        for (const board of boards) {
          webSearchAttempts++;
          try {
            const res = await ctx.tool.web_search(`${roleQuery} ${focusShort} jobs ${loc} Australia ${board}`);
            const results = (res.content as { results?: SearchResult[] }).results ?? [];
            all.push(...results);
          } catch {
            // One board/location failing should not sink the whole refresh.
            webSearchFailures++;
          }
          if (board === "Jora") {
            webSearchAttempts++;
            try {
              const res2 = await ctx.tool.web_search(`${roleQuery} jobs ${loc} Australia ${board}`);
              const results2 = (res2.content as { results?: SearchResult[] }).results ?? [];
              all.push(...results2);
            } catch {
              webSearchFailures++;
            }
          }
        }
      }
      if (webSearchAttempts > 0 && webSearchFailures === webSearchAttempts) {
        noteIssue("Web search", "every web search failed this run — the web/Jora part found nothing", 0);
      } else if (webSearchFailures > 0) {
        retryNotes.push(`Web search: ${webSearchFailures} of ${webSearchAttempts} searches failed this run; the rest answered normally.`);
      }
      // Silence unused warning — focus is used in prompt context and future tuning
      void focus;

      const joraResults: SearchResult[] = [];
      let webUnattributed = 0;
      for (const r of all) {
        if (!r.url) continue;
        // Only real listing pages: no search-result pages, board homepages or
        // foreign mirrors — those polluted the location buckets before.
        if (!/^https?:\/\//i.test(r.url)) continue;
        if (r.url.includes("google.com") || r.url.includes("/search")) continue;
        if (isIndexPage(r.url, r.title)) continue;
        if (!/\.(com\.au|au)\b/i.test(r.url) && !/adzuna\.com\.au|seek\.com\.au|au\.indeed\.com|linkedin\.com|jora\.com/i.test(r.url)) continue;
        if (isStale(r.last_updated_raw)) continue;
        if (boardFromUrl(r.url, r.source) === "Jora") { joraResults.push(r); continue; }
        const normUrl = normalizeJobUrl(r.url);
        if (seenUrls.has(normUrl)) { skippedDuplicates++; continue; }
        const rawSnippet = r.snippet ?? "";
        const snippet = cleanSnippet(rawSnippet).slice(0, 1200);
        // Skip listings whose own text shows they have already expired —
        // search engines keep re-indexing old ads (and old PDFs of ads) long
        // after the closing date has passed.
        if (isExpiredListing(`${rawSnippet} ${snippet}`, now)) { skippedExpired++; continue; }
        // Location comes from the listing's own words (raw title first — board
        // titles carry "… Job in Dubbo NSW" — then the snippet). The place we
        // searched is NEVER used as the job's location.
        const derivedLoc = deriveLocation(r.title, rawSnippet);
        const title = (r.title
          .replace(/\s*[-|–]\s*(SEEK|Indeed|LinkedIn|Adzuna|Jora).*$/i, "")
          .replace(/\s+Job in .+$/i, "")
          .trim() || r.title).slice(0, 300);
        const key = jobIdentityKey(title, derivedLoc);
        if (seenKeys.has(key)) { skippedDuplicates++; continue; }
        // This pass can supply neither a company nor a full
        // advertisement — only a search snippet. Under the garbled-row
        // rule (a stored row needs a company or a real description)
        // such a row can never be shown, so it is not stored at all:
        // unattributed snippet rows (the ViewJobs / CareerOne rows with
        // no employer, no location and no ad) are exactly the garbled
        // class the rule exists to keep out. The structured passes
        // (JobSpy SEEK/Indeed with SEEK-API ads, LinkedIn guest,
        // Adzuna API, Jora enrichment) cover every board WITH a
        // company and a description; this pass's results still feed
        // the found count and the Jora hold-aside below.
        skippedIrrelevant++;
        webUnattributed++;
      }
      if (webUnattributed > 0) {
        boardNotes.push(`Web search: ${webUnattributed} result${webUnattributed === 1 ? "" : "s"} named no employer and carried no full advertisement, so ${webUnattributed === 1 ? "it was" : "they were"} not stored — jobs are only kept with a company or a full ad, which the structured board passes supply.`);
      }

      webFound = all.length;

      /* Jora enrichment — Jora is Cloudflare-gated with no API and no usable
         library, and its search rows arrive with no company and no
         description. Each NEW Jora row is read through Firecrawl (never
         fetched directly — Cloudflare blocks this server) and the company,
         place and full ad text are parsed from the page; the vegetarian,
         relevance and expiry filters then re-run on the ENRICHED text, so a
         meat-chain role can no longer slip through on an empty company
         field. Jora re-aggregates other boards' ads, so dedup (URL, role +
         place, role + company) runs against everything stored before it.
         Rows that cannot be enriched are held back, not stored blind. */
      let joraEnriched = 0;
      let joraHeldBack = 0;
      let joraDead = 0;
      let joraStale = 0;
      let joraAttempts = 0;
      let joraReadFailures = 0;
      let joraReadRetries = 0;
      let joraReadFailureText = "";
      const joraSeen = new Set<string>();
      for (const r of joraResults) {
        if (!r.url) continue;
        const normUrl = normalizeJobUrl(r.url);
        if (joraSeen.has(normUrl)) continue;
        joraSeen.add(normUrl);
        if (seenUrls.has(normUrl)) { skippedDuplicates++; continue; }
        // Jora keeps surfacing old ads (the Eastcoast Beverages QA role was
        // posted 4 Nov and still arrived as a fresh search result on 4 Dec).
        // Every other pass already windows to the last 30 days (JobSpy
        // hours_old=720, LinkedIn 7 days, Adzuna max_days_old=30), so a
        // Jora result whose own posting date is more than 30 days old is
        // not picked up at all — checked from the search metadata BEFORE
        // spending a Firecrawl read on it.
        const joraPostedAt = parsePostedDate(r.published_at, r.last_updated_raw, now);
        if (joraPostedAt && now.getTime() - joraPostedAt.getTime() >= 30 * 86400000) { joraStale++; continue; }
        if (joraAttempts >= 6) { joraHeldBack++; continue; }
        joraAttempts++;
        const fromTitle = parseJoraTitle(r.title);
        let markdown = "";
        try {
          const res = await ctx.executePrivileged(Privileged.scrapeJobPage, { url: r.url });
          markdown = res.markdown;
          joraReadRetries += res.retries;
        } catch (e) {
          markdown = "";
          joraReadFailures++;
          if (!joraReadFailureText) joraReadFailureText = errText(e);
        }
        if (!markdown) {
          // Fall back to the title parse for the company; without the page
          // text there is nothing to verify the role against, so the row is
          // held back unless the title alone clears every check AND names a
          // company (a bare snippet-only Jora row is what let KFC through).
          if (!fromTitle.company) { joraHeldBack++; continue; }
          const snippet = scrubJoraSnippetText(cleanSnippet(r.snippet ?? "")).slice(0, 1200);
          if (isDeadListing(snippet)) { joraDead++; continue; }
          const derivedLoc = deriveLocation(`${fromTitle.title} ${fromTitle.place}`, snippet);
          const stored = await storeStructuredRow({
            title: fromTitle.title, company: fromTitle.company, location: derivedLoc,
            board: "Jora", url: r.url, fullText: "",
            descriptionSource: "", salary: extractSalary(snippet),
            postedAt: joraPostedAt,
            checkText: snippet,
          });
          if (stored) joraEnriched++;
          continue;
        }
        if (isDeadListing(markdown)) { joraDead++; continue; }
        const fromPage = parseJoraMarkdown(markdown);
        // The stored text is the ad body only: Jora's search chrome,
        // title/company header block, button lines and bank-details
        // warning are scrubbed out here, at the parser, so no new Jora
        // row can store them (the stored-row scrub in the repair covers
        // rows stored before this fix).
        const fullText = scrubJoraDescription(cleanJobMarkdown(markdown), {
          title: fromPage.title || fromTitle.title, company: fromPage.company || fromTitle.company,
        });
        // The date printed on the Jora page itself outranks the search
        // metadata: if the page's own posting date is more than 30 days
        // old, the ad is stale however fresh the search result looked.
        const printedJoraDate = printedPostedDate(fullText, now);
        if (printedJoraDate && now.getTime() - printedJoraDate.getTime() >= 30 * 86400000) { joraStale++; continue; }
        const company = fromPage.company || fromTitle.company;
        const title = (fromPage.title || fromTitle.title || r.title).slice(0, 300);
        const placeText = `${fromPage.place} ${fromTitle.place}`;
        const derivedLoc = deriveLocation(`${title} ${placeText}`, fullText) || deriveLocation("", placeText);
        const stored = await storeStructuredRow({
          title, company, location: derivedLoc,
          board: "Jora", url: r.url, fullText,
          descriptionSource: "Full listing via Jora page read (Firecrawl)",
          salary: extractSalary(fullText),
          postedAt: printedJoraDate ?? joraPostedAt,
        });
        if (stored) joraEnriched++;
      }
      if (joraHeldBack > 0) {
        boardNotes.push(`Jora: ${joraHeldBack} listing${joraHeldBack === 1 ? "" : "s"} could not be read in full and ${joraHeldBack === 1 ? "was" : "were"} held back rather than stored unverified.`);
      }
      if (joraDead > 0) {
        boardNotes.push(`Jora: ${joraDead} listing${joraDead === 1 ? "" : "s"} ${joraDead === 1 ? "is" : "are"} no longer available and ${joraDead === 1 ? "was" : "were"} not stored.`);
      }
      if (joraStale > 0) {
        boardNotes.push(`Jora: ${joraStale} listing${joraStale === 1 ? "" : "s"} older than 30 days ${joraStale === 1 ? "was" : "were"} not picked up — Jora keeps resurfacing old ads, and only the last 30 days are fetched, matching the other boards.`);
      }
      if (joraReadFailures > 0) {
        noteIssue("Jora (via Firecrawl)", `${joraReadFailures} Jora page read${joraReadFailures === 1 ? "" : "s"} failed (${joraReadFailureText}) — those listings were held back rather than stored unverified`, 0);
      }
      if (joraReadRetries > 0) {
        retryNotes.push(`Firecrawl needed ${joraReadRetries} backoff retr${joraReadRetries === 1 ? "y" : "ies"} (rate limits that cleared) while reading Jora pages.`);
      }
      };

      /* Pass 4 — Adzuna via its official API, only when the user has saved
         their free app_id / app_key (Profile tab → Adzuna settings). One
         call per (role × location), page 1 only, to stay well inside the
         free tier. Without keys the board reports "needs free key" instead
         of failing or pretending to have no jobs. Adzuna descriptions are
         snippet-only by design — the full ad for a shortlisted Adzuna job
         comes from the Fetch button like any other board. Chunked
         (5 Dec 2026): runs once per phrase-group chunk with only that
         group's phrases. */
      const runAdzunaPass = async (phrases: string[]): Promise<void> => {
      const adzunaAppId = (await loadSetting(ctx, "adzuna_app_id")).trim();
      const adzunaAppKey = (await loadSetting(ctx, "adzuna_app_key")).trim();
      if (adzunaAppId && adzunaAppKey) {
        try {
          const queries: { what: string; where: string }[] = [];
          outer: for (const loc of locations) {
            const where = /tasmania/i.test(loc) ? "Tasmania" : loc.replace(/\s*NSW$/i, "").replace(/,?\s*Australia$/i, "").trim();
            for (const term of phrases.slice(0, 10)) {
              queries.push({ what: term, where });
              if (queries.length >= 10) break outer;
            }
          }
          const res = await ctx.executePrivileged(Privileged.fetchAdzunaJobs, {
            appId: adzunaAppId, appKey: adzunaAppKey, queries, maxDaysOld: 30,
          });
          adzunaFound = res.jobs.length;
          for (const e of res.errors) { boardNotes.push(`Adzuna: ${e}`); noteIssue("Adzuna", e, res.retries); }
          if (res.retries > 0 && res.errors.length === 0) retryNotes.push(`Adzuna's API needed ${res.retries} backoff retr${res.retries === 1 ? "y" : "ies"} before it answered.`);
          for (const j of res.jobs) {
            const boardLoc = (j.location || "").replace(/,?\s*Australia\s*$/i, "").trim();
            const derivedLoc = boardLoc
              ? (deriveLocation("", boardLoc) || boardLoc)
              : deriveLocation(j.title, "");
            if (args.location && !matchesLocationFilter(
              { title: j.title, company: j.company, location: derivedLoc, snippet: j.description }, args.location,
            )) continue;
            const stored = await storeStructuredRow({
              title: j.title, company: j.company, location: derivedLoc,
              board: "Adzuna", url: j.jobUrl, fullText: "",
              descriptionSource: "", salary: j.salaryText,
              postedAt: parsePostedDate(j.datePosted || null, null, now),
              checkText: j.description,
            });
            if (stored) adzunaAdded++;
          }
        } catch (e) {
          boardNotes.push("Adzuna: the API call failed this run — check the keys in the Adzuna settings on your profile tab.");
          noteIssue("Adzuna", `the API call failed (${errText(e)})`, 0);
        }
      } else if (!boardNotes.some((n) => n.startsWith("Adzuna: needs free key"))) {
        // Once per invocation, not once per chunk.
        boardNotes.push("Adzuna: needs free key — Adzuna only works through its official API. Get a free app_id + app_key at developer.adzuna.com/signup and paste them into the Adzuna settings on your profile tab; until then this board contributes no jobs.");
      }
      };

      /* Pass 5 — target companies, Phase 1 (EASY), in TWO chunks
         (8 Dec 2026 split): the direct feeds chunk (the Workday /
         SmartRecruiters / Employment Hero APIs and the PageUp RSS,
         Teamtailor JSON, PepsiCo sitemap and Fonterra search feeds —
         one small call per company, each storing before the next
         starts) and the career-pages chunk (the listing pages with no
         feed, via the shared helpers). The combined pass timed out on
         8 Dec 2026 as a single chunk and stored nothing; split, each
         half fits its own invocation comfortably. Both halves also run
         together every morning via refreshEasyCompanyJobs. Every row
         passes the same relevance / vegetarian / division screens and
         dedups against everything the earlier passes stored, and is
         stored under sourceBoard "Company" with the company recorded.
         Skipped for a single-location fetch — a targeted town fetch is
         a board operation; the company pass is location-blind and
         runs on the full refresh. Per-feed results land in the run
         receipt (runFeeds). */
      const runFeeds: FeedResult[] = [];
      const foldCompanyTallies = (
        tallies: Map<string, { added: number; duplicates: number }>,
        notes: string[],
        targets: CompanyTarget[],
        partLabel: string,
      ): void => {
        let partAdded = 0;
        let partDuplicates = 0;
        for (const n of notes) {
          boardNotes.push(n);
          if (/429|rate.?limit|timed? ?out|could not|failed/i.test(n)) noteIssue("Company pages", n, 0);
        }
        for (const t of targets) {
          const tally = tallies.get(t.key);
          if (!tally) continue;
          companyAdded += tally.added;
          companyDuplicates += tally.duplicates;
          partAdded += tally.added;
          partDuplicates += tally.duplicates;
        }
        if (partAdded > 0 || partDuplicates > 0) {
          boardNotes.push(`Company pages (${partLabel}): ${partAdded} new job${partAdded === 1 ? "" : "s"} came from target companies this run${partDuplicates > 0 ? `; ${partDuplicates} company listing${partDuplicates === 1 ? "" : "s"} duplicated jobs already listed` : ""}. Company jobs are labelled "Company" — filter by board to see just them.`);
        }
      };
      const runCompanyFeeds = async (): Promise<void> => {
      if (!args.location) {
        try {
          const easyTargets = COMPANY_TARGETS.filter((t) => t.phase === "easy");
          const seen = { urls: seenUrls, keys: seenKeys, companyKeys: seenCompanyKeys };
          const pass = await runCompanyFeedsPass(ctx, easyTargets, seen, excluded, now);
          runFeeds.push(...pass.feeds);
          foldCompanyTallies(pass.tallies, pass.notes, easyTargets, "direct feeds");
        } catch (e) {
          boardNotes.push(`Company pages: the direct-feeds pass failed this run (${errText(e)}) — the board results above are unaffected. The same feeds also run on their own every morning (refreshEasyCompanyJobs) with a fresh time budget, so a failure here does not cost a day.`);
          noteIssue("Company pages", `the direct-feeds pass failed (${errText(e)})`, 0);
        }
      }
      };
      const runCompanyPages = async (): Promise<void> => {
      if (!args.location) {
        try {
          const easyTargets = COMPANY_TARGETS.filter((t) => t.phase === "easy");
          const seen = { urls: seenUrls, keys: seenKeys, companyKeys: seenCompanyKeys };
          const pass = await runCompanyPagesPass(ctx, easyTargets, seen, excluded, now, 24);
          foldCompanyTallies(pass.tallies, pass.notes, easyTargets, "career pages");
        } catch (e) {
          boardNotes.push(`Company pages: the career-page pass failed this run (${errText(e)}) — the board results above are unaffected. The same pass also runs on its own every morning (refreshEasyCompanyJobs) with a fresh time budget, so a failure here does not cost a day.`);
          noteIssue("Company pages", `the career-page pass failed (${errText(e)})`, 0);
        }
      }
      };

      // Prune oldest unsaved jobs beyond 300 rows.
      const pruneJobs = async (): Promise<void> => {
        const allRows = await db.select().from(schema.jobs).orderBy(asc(schema.jobs.id));
        if (allRows.length > 300) {
          const excess = allRows.filter((r) => !r.saved).slice(0, allRows.length - 300);
          for (const r of excess) await db.delete(schema.jobs).where(eq(schema.jobs.id, r.id));
        }
      };

      /* Chunk dispatch (5 Dec 2026, reworked 7 Dec 2026). Each chunk's
         rows are committed before the next chunk starts, so a later
         chunk failing — or the invocation being cut short — never
         loses what earlier chunks stored. Per-chunk status is reported
         in chunkNotes and in chunksRun/done/nextChunk so the caller
         (the Jobs tab's fetch loop, or the next scheduled run) always
         knows exactly which parts have run.
         7 Dec rework: a chunk that stores ZERO jobs while recording
         board errors (a rate limit that survived its retries, a
         timeout, a failed scrape) counts as FAILED. Failed chunks are
         persisted (refresh_failed_chunks) and the cursor never
         advances past one — the next scheduled run retries it instead
         of the failure being silently skipped until the next cycle.
         And the scheduled (no-argument) run now executes exactly ONE
         owed chunk per invocation: the schedule is split into six
         staggered morning runs (space.json), so every chunk gets its
         own run with its own full time budget instead of one run
         racing a 75-second clock and covering a chunk or two. Owed
         chunks (failed ones plus the cursor chunk) are served in
         rotation, so one persistently failing chunk cannot starve
         the rest of the cycle. */
      const chunksRun: number[] = [];
      const chunkNotes: string[] = [];
      let fetchDone = false;
      const runChunk = async (idx: number): Promise<void> => {
        const before = added;
        const issuesBefore = runIssues.length;
        try {
          if (idx < phraseGroups.length) {
            const phrases = phraseGroups[idx] ?? [];
            await runJobspyPass(phrases);
            await runLinkedinPass(phrases);
            await runAdzunaPass(phrases);
          } else if (idx === WEB_CHUNK) {
            await runWebPass();
            if (args.location) await pruneJobs();
          } else if (idx === FEEDS_CHUNK) {
            await runCompanyFeeds();
            await pruneJobs();
          } else {
            await runCompanyPages();
            await pruneJobs();
          }
        } catch (e) {
          // A pass that throws outside its own guards fails THIS chunk
          // only — the rows earlier chunks stored are already committed.
          noteIssue("Fetch", `part ${idx + 1} stopped early (${errText(e)})`, 0);
          boardNotes.push(`Part ${idx + 1} of ${totalChunks} (${chunkLabel(idx)}) stopped early (${errText(e)}) — it is marked for retry on the next run.`);
        }
        const chunkAdded = added - before;
        const chunkFailed = chunkAdded === 0 && runIssues.length > issuesBefore;
        chunkResults.push({ idx, added: chunkAdded, failed: chunkFailed });
        chunksRun.push(idx);
        chunkNotes.push(`Part ${idx + 1} of ${totalChunks} (${chunkLabel(idx)}): ${chunkAdded} new job${chunkAdded === 1 ? "" : "s"} stored.${chunkFailed ? " This part hit board problems and stored nothing, so it is marked failed and will be retried on the next run rather than skipped." : ""}`);
      };
      // Persistent cycle state for full fetches (a single-location
      // fetch has its own chunk layout and does not touch the cycle).
      const failedSet = new Set<number>();
      let cursor = 0;
      if (!args.location) {
        for (const i of await loadFailedChunks(ctx)) if (i < totalChunks) failedSet.add(i);
        const rawCursor = Number.parseInt(await loadSetting(ctx, "refresh_chunk_cursor"), 10);
        cursor = Number.isFinite(rawCursor) && rawCursor >= 0 && rawCursor < totalChunks ? rawCursor : 0;
      }
      const applyChunkOutcome = (idx: number): void => {
        const res = chunkResults.find((r) => r.idx === idx);
        if (!res || args.location) return;
        if (res.failed) {
          failedSet.add(idx);
        } else {
          failedSet.delete(idx);
          if (idx === cursor) cursor = idx + 1 >= totalChunks ? 0 : idx + 1;
        }
      };
      let nextChunk: number | null = null;
      if (typeof args.chunk === "number") {
        // Explicit chunk (the Jobs tab drives the full sequence).
        const idx = Math.min(args.chunk, totalChunks - 1);
        await runChunk(idx);
        applyChunkOutcome(idx);
        const res = chunkResults.find((r) => r.idx === idx);
        fetchDone = idx === totalChunks - 1 && !(res?.failed);
        if (fetchDone) cursor = 0; // a completed manual cycle restarts the schedule's cycle too
        nextChunk = fetchDone ? null : idx + 1 < totalChunks ? idx + 1 : null;
      } else if (args.location) {
        // Single-location fetch: every chunk in one invocation, with
        // the soft-budget guard so the invocation itself still
        // finishes — chunks not reached are named in the notes.
        for (let i = 0; i < totalChunks; i++) {
          if (i > 0 && Date.now() - startedAtMs > CHUNK_SOFT_BUDGET_MS) {
            boardNotes.push(`Fetch stopped early to stay inside the time limit — parts ${i + 1}–${totalChunks} of this location fetch did not run. Jobs from the parts that did run are saved above; run the fetch again to cover the rest.`);
            break;
          }
          await runChunk(i);
        }
        fetchDone = chunksRun.includes(totalChunks - 1);
        nextChunk = fetchDone ? null : ((chunksRun[chunksRun.length - 1] ?? -1) + 1);
      } else {
        // Scheduled run: exactly ONE owed chunk, with its own full
        // time budget. Owed = the failed chunks awaiting retry plus
        // the cursor chunk; a rotation pointer serves them in turn so
        // a persistently failing chunk is retried regularly but can
        // never starve the rest of the cycle.
        const owed = [...new Set([...failedSet, cursor])].sort((a, b) => a - b);
        const rotationRaw = Number.parseInt(await loadSetting(ctx, "refresh_rotation"), 10);
        const rotation = Number.isFinite(rotationRaw) && rotationRaw >= 0 ? rotationRaw : 0;
        const target = owed[rotation % owed.length] ?? cursor;
        await saveSetting(ctx, "refresh_rotation", String(rotation + 1));
        await runChunk(target);
        applyChunkOutcome(target);
        fetchDone = failedSet.size === 0 && cursor === 0;
        const owedAfter = [...new Set([...failedSet, ...(fetchDone ? [] : [cursor])])].sort((a, b) => a - b);
        nextChunk = fetchDone ? null : (owedAfter[0] ?? null);
      }
      if (!args.location) {
        await saveFailedChunks(ctx, [...failedSet]);
        await saveSetting(ctx, "refresh_chunk_cursor", String(cursor));
      }
      // The run receipt: what ran, what it stored, what went wrong and
      // what is still owed — shown on the Jobs tab (getFetchReceipt).
      {
        const pendingIdx = new Set<number>(failedSet);
        if (!args.location && !fetchDone) {
          for (let i = cursor; i < totalChunks; i++) pendingIdx.add(i);
        }
        for (const r of chunkResults) {
          if (r.failed) pendingIdx.add(r.idx);
          else pendingIdx.delete(r.idx);
        }
        const pendingParts = [...pendingIdx].sort((a, b) => a - b)
          .map((i) => `Part ${i + 1} of ${totalChunks} (${chunkLabel(i)})`);
        const totalAdded = chunkResults.reduce((s, r) => s + r.added, 0);
        await saveFetchReceipt(ctx, {
          at: new Date().toISOString(),
          kind: args.location ? `Board fetch — ${args.location} only` : "Board fetch — all of Australia",
          origin: typeof args.chunk === "number" || args.location ? "manual" : "scheduled",
          summary: chunkResults.length
            ? `${chunkResults.map((r) => `Part ${r.idx + 1}`).join(", ")} of ${totalChunks} ran — ${totalAdded} new job${totalAdded === 1 ? "" : "s"} stored${runIssues.length ? `; ${runIssues.length} board problem${runIssues.length === 1 ? "" : "s"} recorded` : ""}${skippedPrFiltered ? `; ${skippedPrFiltered} internship${skippedPrFiltered === 1 ? "" : "s"} dropped for requiring PR/citizenship` : ""}${pendingParts.length ? `; ${pendingParts.length} part${pendingParts.length === 1 ? "" : "s"} still to run` : "; the full cycle is complete"}.`
            : "The run finished without running any part.",
          parts: chunkResults.map((r) => ({
            label: `Part ${r.idx + 1} of ${totalChunks} (${chunkLabel(r.idx)})`,
            added: r.added,
            failed: r.failed,
          })),
          issues: runIssues,
          retryNotes,
          pendingParts,
          feeds: runFeeds.length ? runFeeds : undefined,
        });
      }

      ctx.invalidateQueries();
      const meatNote = ""; void skippedMeat;
      const expiredNote = skippedExpired > 0 ? ` Skipped ${skippedExpired} expired listing${skippedExpired === 1 ? "" : "s"} — the ad's own text shows a closing date that has already passed.` : "";
      const dupNote = skippedDuplicates > 0 ? ` Ignored ${skippedDuplicates} duplicate listing${skippedDuplicates === 1 ? "" : "s"} of jobs already in the list.` : "";
      const irrelevantNote = skippedIrrelevant > 0 ? ` Filtered out ${skippedIrrelevant} off-target listing${skippedIrrelevant === 1 ? "" : "s"} that were not food / laboratory roles.` : "";
      const prNote = skippedPrFiltered > 0 ? ` Dropped ${skippedPrFiltered} internship${skippedPrFiltered === 1 ? "" : "s"} that explicitly require${skippedPrFiltered === 1 ? "s" : ""} Australian PR or citizenship.` : "";
      // The scope wording is composed from the fetch that actually
      // ran — never a hard-coded town list. A full fetch is
      // Australia-wide (the profile's target areas and added towns do
      // not limit it, so they are not named as if they did); a
      // single-location fetch names that one location.
      const scope = args.location ? args.location : "Australia-wide";
      const seekNote = seekDescribed > 0
        ? ` ${seekDescribed} SEEK description${seekDescribed === 1 ? "" : "s"} came from SEEK's own job API — JobSpy's SEEK rows carry no description text, so without it those jobs would be snippet-only.`
        : "";
      const jobspyNote = jobspyFailed
        ? ""
        : (jobspyAdded > 0
          ? ` ${jobspyAdded} came from the JobSpy deep scrape of SEEK & Indeed (every target role × ${isFullFetch ? "Australia" : args.location}, last 30 days) with full descriptions and real posting dates.`
          : jobspyFound > 0
            ? " The JobSpy deep scrape of SEEK & Indeed ran, but everything it found was already listed, filtered out, or not food/lab related."
            : " The JobSpy deep scrape returned nothing this time, so results came from the other passes.") + seekNote;
      const linkedinBits: string[] = [];
      if (guestAdded > 0) {
        linkedinBits.push(`${guestAdded} came from LinkedIn's public guest feed (last 7 days, ${isFullFetch ? "Australia-wide" : `${args.location} only`}) with real companies and posting dates${linkedinDescribed > 0 ? ` — the full ad text was fetched for ${linkedinDescribed} of them` : ""}.`);
      }
      if (fallbackAdded > 0) {
        linkedinBits.push(`${fallbackAdded} came from the JobSpy LinkedIn fallback.`);
      }
      const linkedinNote = linkedinBits.length ? ` ${linkedinBits.join(" ")}` : "";
      const adzunaNote = adzunaAdded > 0
        ? ` ${adzunaAdded} came from the official Adzuna API.`
        : "";
      const boardProblemNote = boardNotes.length > 0
        ? ` Board problems this run: ${boardNotes.length} — see the board status list below.`
        : "";
      const companyNote = companyAdded > 0
        ? ` ${companyAdded} came from target-company career pages (labelled "Company").`
        : "";
      // When this invocation ran only part of the chunk sequence (an
      // explicit chunk, or a scheduled run that stopped at the soft
      // budget), the message says which parts ran — the counts below
      // are this invocation's chunks only, never the whole fetch's.
      const coveredAll = fetchDone && (chunksRun[0] ?? -1) === 0;
      const chunkLead = coveredAll
        ? ""
        : `Fetch parts ${chunksRun.map((i) => i + 1).join(", ")} of ${totalChunks} ran this time — ${chunkNotes.join(" ")} Jobs stored by earlier parts stay stored even if a later part fails. `;
      return {
        added,
        found: webFound + jobspyFound + linkedinFound + adzunaFound,
        skippedMeat,
        skippedDuplicates,
        skippedExpired,
        jobspyAdded,
        companyAdded,
        companyDuplicates,
        boardNotes,
        chunksRun,
        totalChunks,
        done: fetchDone,
        nextChunk: fetchDone ? null : nextChunk,
        chunkNotes,
        issues: runIssues,
        failedChunks: [...failedSet].sort((a, b) => a - b),
        prFiltered: skippedPrFiltered,
        message: chunkLead + (added > 0
          ? `Found ${added} new job${added === 1 ? "" : "s"} (${scope}). Locations are read from each listing itself, so a place's filter only holds jobs actually based there — use the location filter to pinpoint one city or town in the list.`
          : `No new jobs in ${scope} this time. The daily fetch keeps searching Australia-wide, and jobs only land under a place when the listing itself says it is based there.`) + jobspyNote + linkedinNote + adzunaNote + companyNote + meatNote + expiredNote + dupNote + irrelevantNote + prNote + boardProblemNote,
      };
    },
  }),

  fetchInternships: defineAction({
    description: "Manual on-demand internship fetch (11 Dec 2026): runs the six internship search phrases (food science intern, food technology intern, quality assurance intern, quality control intern, food safety intern, food technologist intern) once through the same JobSpy SEEK/Indeed route and the same store path as the daily fetch — SEEK full ads from SEEK's own job-details API, the general-lab / biotech exclusion, the title-anchored relevance gate, vegetarian company classification (cached, filter-only), expiry screen and the three-way dedupe — with one extra store-time requirement the daily chunks do not apply: the row must genuinely classify as an internship under the word-boundary classifier ('internal' never counts). It then reads Prosple (au.prosple.com), the main Australian internships site, through the space's existing Firecrawl route: the Food Science keyword search page (opportunity type internships only) yields the listing links, and up to six listing pages are read for their full text — title, employer, location, ad body and the structured Work rights section — inside this run's remaining time budget, each row passing the identical internship classification, relevance gate, lab exclusion, vegetarian classification and dedupe, stored under board 'Prosple'; graduate programs on Prosple are skipped entirely (they are jobs, not internships). Prosple lives in this manual action only — the daily cycle's internship parts already run three board passes each inside their budget, so sequential Firecrawl reads do not fit there. EVERY source in this fetch also passes the PR / citizenship filter: an internship that explicitly requires Australian permanent residency, Australian citizenship or New Zealand citizenship (requirement phrasing, or a Work rights section listing only citizen/PR categories) is dropped at ingest and counted as prFiltered; ads asking only for full working rights pass. The same phrases also run inside the daily chunked refreshJobs cycle (with the same PR filter, via the shared store path); this action exists so the Internships tab can be filled on demand. Writes a Jobs-tab-style receipt (getFetchReceipt) recording returned / stored / duplicates / filtered / expired / prFiltered per source (board searches and Prosple separately) and any board errors, and returns the same counts.",
    privileged: [Privileged.scrapeJobsBatch, Privileged.fetchSeekDetails, Privileged.scrapeCompanyPages],
    request: z.object({}),
    response: z.object({
      returned: z.number(), stored: z.number(), duplicates: z.number(),
      filtered: z.number(), expired: z.number(), prFiltered: z.number(),
      prosple: z.object({
        returned: z.number(), stored: z.number(), duplicates: z.number(),
        filtered: z.number(), expired: z.number(), prFiltered: z.number(),
      }),
      errors: z.array(z.string()),
      message: z.string(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const profile = await loadProfile(ctx);
      const excluded = profile?.excludedIndustries ?? DEFAULT_EXCLUDED_INDUSTRIES;
      const now = new Date();
      const startedAtMs = Date.now();
      const existing = await db.select().from(schema.jobs);
      const seenUrls = new Set(existing.map((e) => normalizeJobUrl(e.sourceUrl)));
      const seenKeys = new Set(existing.map((e) => jobIdentityKey(e.title, e.location)));
      const seenCompanyKeys = new Set(
        existing.map((e) => jobCompanyKey(e.title, e.company)).filter((k) => k !== ""),
      );
      let returned = 0;
      let stored = 0;
      let duplicates = 0;
      let filtered = 0;
      let expired = 0;
      let prFiltered = 0;
      const prosple: InternshipFetchCounts = { returned: 0, stored: 0, duplicates: 0, filtered: 0, expired: 0, prFiltered: 0 };
      let prospleFailed = false;
      const errors: string[] = [];
      const issues: FetchIssue[] = [];
      const retryNotes: string[] = [];
      try {
        const queries = INTERNSHIP_SEARCH_PHRASES.map((term) => ({ searchTerm: term, location: "Australia" }));
        const batch = await ctx.executePrivileged(Privileged.scrapeJobsBatch, {
          queries,
          resultsWanted: 12,
          hoursOld: 720,
        });
        returned = batch.jobs.length;
        for (const st of batch.boardStatus) {
          const label = st.board === "seek" ? "SEEK" : st.board === "indeed" ? "Indeed" : st.board;
          if (st.error) {
            errors.push(`${label}: ${st.error}`);
            issues.push({ board: label, kind: classifyIssueKind(st.error), detail: st.error, retries: st.retries });
          } else if (st.retries > 0) {
            retryNotes.push(`${label}: the scrape needed ${st.retries} backoff retr${st.retries === 1 ? "y" : "ies"} (a timeout or rate limit that cleared) before it answered.`);
          }
        }
        /* SEEK's own job-details API fills the full advertisement for
           new SEEK rows, exactly as the daily JobSpy pass does —
           JobSpy's SEEK rows carry no description text. */
        const seekDetailByUrl = new Map<string, SeekDetail>();
        try {
          const needy = batch.jobs.filter(
            (j) => boardFromUrl(j.jobUrl, j.site) === "SEEK"
              && (j.description ?? "").trim().length < 300
              && !seenUrls.has(normalizeJobUrl(j.jobUrl)),
          );
          if (needy.length) {
            const items = needy.slice(0, 40).map((j) => ({ key: normalizeJobUrl(j.jobUrl), url: j.jobUrl }));
            const res = await ctx.executePrivileged(Privileged.fetchSeekDetails, { items });
            for (const d of res.details) {
              if (d.found) {
                seekDetailByUrl.set(d.key, {
                  description: d.description, company: d.company, location: d.location,
                  salary: d.salary, isExpired: d.isExpired, datePosted: d.datePosted,
                });
              }
            }
            if (res.retries > 0) retryNotes.push(`SEEK's job API needed ${res.retries} backoff retr${res.retries === 1 ? "y" : "ies"} while reading the new ads' full text.`);
          }
        } catch (e) {
          issues.push({ board: "SEEK", kind: "error", detail: `SEEK's job-details API could not be read this run (${errText(e)}) — new SEEK rows are stored snippet-only and can be backfilled.`, retries: 0 });
        }
        for (const j of batch.jobs) {
          const normUrl = normalizeJobUrl(j.jobUrl);
          if (seenUrls.has(normUrl)) { duplicates++; continue; }
          const detail = seekDetailByUrl.get(normUrl);
          if (detail?.isExpired) { expired++; continue; }
          const rawDesc = (j.description ?? "").trim().length >= 300
            ? j.description
            : (detail?.description ?? j.description ?? "");
          const fullText = rawDesc ? cleanJobMarkdown(rawDesc) : "";
          const fromSeekApi = !!detail && fullText.length >= 300 && (j.description ?? "").trim().length < 300;
          const company = (j.company || detail?.company || "").slice(0, 200);
          const title = j.title.slice(0, 300);
          const checkText = fullText || title;
          // The one requirement the daily chunks do not add: this
          // manual fetch stores ONLY genuine internships — a board's
          // fuzzy match for "food science intern" that is really an
          // ordinary job is counted as filtered, never stored here.
          // (The daily cycle stores such rows as ordinary jobs through
          // the unchanged store path, exactly as before.)
          if (!isInternshipListing(title, checkText)) { filtered++; continue; }
          // PR / citizenship filter (11 Dec 2026): a genuine
          // internship that explicitly requires Australian PR or
          // citizenship is dropped here and counted apart, so the
          // receipt shows exactly how many doors were shut for that
          // reason. Ads asking only for full working rights pass.
          if (prExclusionIn(checkText).excluded) { prFiltered++; continue; }
          if (!company.trim() && fullText.trim().length < 120 && !seekJobIdFromUrl(j.jobUrl)) { filtered++; continue; }
          if ((await labGate(ctx, company, checkText)).excluded) { filtered++; continue; }
          if (!isRelevantJob(title, company, checkText)) { filtered++; continue; }
          await cacheCompanyClassification(ctx, company, checkText, excluded);
          if (isExpiredListing(checkText, now)) { expired++; continue; }
          const boardLoc = (j.location || detail?.location || "").replace(/,?\s*Australia\s*$/i, "").trim();
          const boardDerived = boardLoc ? (deriveLocation("", boardLoc) || boardLoc) : deriveLocation(j.title, "");
          const derivedLoc = crossCheckedLocation(boardDerived, fullText) ?? boardDerived;
          const key = jobIdentityKey(title, derivedLoc);
          const companyKey = jobCompanyKey(title, company);
          if (seenKeys.has(key) || (companyKey !== "" && seenCompanyKeys.has(companyKey))) { duplicates++; continue; }
          const rawTwin = await db.select({ id: schema.jobs.id }).from(schema.jobs)
            .where(eq(schema.jobs.sourceUrl, j.jobUrl)).limit(1);
          if (rawTwin.length) { duplicates++; continue; }
          seenUrls.add(normUrl);
          seenKeys.add(key);
          if (companyKey !== "") seenCompanyKeys.add(companyKey);
          const hasFull = fullText.trim().length >= 300;
          const postedAt = printedPostedDate(fullText, now)
            ?? (detail?.datePosted ? parsePostedDate(detail.datePosted, null, now) : null)
            ?? parsePostedDate(j.datePosted || null, null, now);
          try {
            await db.insert(schema.jobs).values({
              title,
              company,
              isAgency: isAgencyPoster(company),
              location: derivedLoc,
              sourceBoard: boardFromUrl(j.jobUrl, j.site),
              sourceUrl: j.jobUrl,
              snippet: (hasFull ? fullText : checkText).slice(0, 1200),
              fullDescription: hasFull ? fullText.slice(0, 20000) : "",
              descriptionSource: hasFull
                ? (fromSeekApi ? "Full listing via SEEK's own job API" : "Full listing via JobSpy (SEEK / Indeed)")
                : "",
              descriptionFetchedAt: hasFull ? now : null,
              salary: cleanSalary(j.salaryText || detail?.salary || ""),
              postedHint: postedAt ? `Posted ${formatSydneyDate(postedAt)}` : "",
              postedAt,
              saved: false,
              fetchedAt: now,
              createdAt: now,
            });
          } catch (e) {
            if (/unique constraint failed:\s*jobs\.source_url/i.test(errText(e))) { duplicates++; continue; }
            throw e;
          }
          stored++;
        }
      } catch (e) {
        errors.push(`The internship scrape itself failed (${errText(e)})`);
        issues.push({ board: "SEEK & Indeed", kind: classifyIssueKind(errText(e)), detail: errText(e), retries: 0 });
      }
      const searchesStored = stored;
      const searchesFailed = stored === 0 && issues.length > 0;
      /* Prosple (11 Dec 2026) — read through the space's existing
         Firecrawl route (scrapeCompanyPages), in this manual action
         only: the daily cycle's internship parts already run three
         board passes each inside their budget, and sequential
         Firecrawl reads on top would not fit. The search page yields
         the listing links; each listing page is then read for its
         full text. The reads are guarded by this run's elapsed time
         — the search page is read only while the run is young, and
         listing pages in batches of two while budget remains;
         anything unread is named in the notes, never silently
         dropped. Every row passes the identical internship
         classification, PR / citizenship filter, general-lab
         exclusion, relevance gate, vegetarian classification and
         dedupe as the board rows above, and stores under board
         "Prosple" with its Prosple URL kept. */
      try {
        if (Date.now() - startedAtMs < 20000) {
          const searchRes = await ctx.executePrivileged(Privileged.scrapeCompanyPages, {
            pages: [{ key: "prosple-search", url: PROSPLE_SEARCH_URL }],
          });
          const searchPage = searchRes.pages[0];
          if (searchPage && searchPage.retries > 0) retryNotes.push(`Firecrawl needed ${searchPage.retries} backoff retr${searchPage.retries === 1 ? "y" : "ies"} (a rate limit that cleared) while reading Prosple.`);
          if (!searchPage || !searchPage.ok) {
            prospleFailed = true;
            const detail = searchPage?.error || "no answer";
            errors.push(`Prosple: the search page could not be read (${detail})`);
            issues.push({ board: "Prosple", kind: classifyIssueKind(detail), detail: `Prosple's Food Science internships search page could not be read this run (${detail}).`, retries: searchPage?.retries ?? 0 });
          } else {
            const links = extractProspleListingLinks(searchPage.markdown);
            prosple.returned = links.length;
            const capped = links.slice(0, PROSPLE_MAX_LISTINGS);
            if (links.length > capped.length) {
              retryNotes.push(`Prosple: ${links.length} internships were listed; the first ${capped.length} were read in full this run — the rest are picked up on a later fetch if still open.`);
            }
            let unread = 0;
            for (let i = 0; i < capped.length; i += 2) {
              if (i > 0 && Date.now() - startedAtMs > 24000) { unread = capped.length - i; break; }
              const batchLinks = capped.slice(i, i + 2);
              const res = await ctx.executePrivileged(Privileged.scrapeCompanyPages, {
                pages: batchLinks.map((l, k) => ({ key: `prosple-${i + k}`, url: l.url })),
              });
              for (let k = 0; k < batchLinks.length; k++) {
                const link = batchLinks[k];
                const page = res.pages[k];
                if (!link) continue;
                if (!page || !page.ok) { prosple.filtered++; continue; }
                if (page.retries > 0) retryNotes.push(`Firecrawl needed ${page.retries} backoff retr${page.retries === 1 ? "y" : "ies"} while reading a Prosple listing page.`);
                const parsed = parseProspleListing(page.markdown, link.url);
                if (!parsed) { prosple.filtered++; continue; }
                const normUrl = normalizeJobUrl(link.url);
                if (seenUrls.has(normUrl)) { prosple.duplicates++; continue; }
                if (parsed.expired) { prosple.expired++; continue; }
                // Graduate programs are NOT internships — skipped
                // entirely here; the ordinary Jobs fetch is their
                // only route into the space.
                if (parsed.graduate) { prosple.filtered++; continue; }
                const pTitle = parsed.title.slice(0, 300);
                const pCompany = parsed.company.slice(0, 200);
                const pText = parsed.text;
                if (pText.trim().length < 300) { prosple.filtered++; continue; }
                if (!isInternshipListing(pTitle, pText)) { prosple.filtered++; continue; }
                if (prExclusionIn(pText).excluded) { prosple.prFiltered++; continue; }
                if ((await labGate(ctx, pCompany, pText)).excluded) { prosple.filtered++; continue; }
                if (!isRelevantJob(pTitle, pCompany, pText)) { prosple.filtered++; continue; }
                await cacheCompanyClassification(ctx, pCompany, pText, excluded);
                if (isExpiredListing(pText, now)) { prosple.expired++; continue; }
                const pBoardLoc = parsed.location.replace(/,?\s*Australia\s*$/i, "").trim();
                const pDerived = pBoardLoc ? (deriveLocation("", pBoardLoc) || pBoardLoc) : deriveLocation(pTitle, "");
                const pLoc = crossCheckedLocation(pDerived, pText) ?? pDerived;
                const key = jobIdentityKey(pTitle, pLoc);
                const companyKey = jobCompanyKey(pTitle, pCompany);
                if (seenKeys.has(key) || (companyKey !== "" && seenCompanyKeys.has(companyKey))) { prosple.duplicates++; continue; }
                const rawTwin = await db.select({ id: schema.jobs.id }).from(schema.jobs)
                  .where(eq(schema.jobs.sourceUrl, link.url)).limit(1);
                if (rawTwin.length) { prosple.duplicates++; continue; }
                seenUrls.add(normUrl);
                seenKeys.add(key);
                if (companyKey !== "") seenCompanyKeys.add(companyKey);
                const postedAt = printedPostedDate(pText, now);
                try {
                  await db.insert(schema.jobs).values({
                    title: pTitle,
                    company: pCompany,
                    isAgency: isAgencyPoster(pCompany),
                    location: pLoc,
                    sourceBoard: "Prosple",
                    sourceUrl: link.url,
                    snippet: pText.slice(0, 1200),
                    fullDescription: pText.slice(0, 20000),
                    descriptionSource: "Full listing via Prosple (au.prosple.com)",
                    descriptionFetchedAt: now,
                    salary: cleanSalary(extractSalary(pText)),
                    postedHint: postedAt ? `Posted ${formatSydneyDate(postedAt)}` : "",
                    postedAt,
                    saved: false,
                    fetchedAt: now,
                    createdAt: now,
                  });
                } catch (e) {
                  if (/unique constraint failed:\s*jobs\.source_url/i.test(errText(e))) { prosple.duplicates++; continue; }
                  throw e;
                }
                prosple.stored++;
                stored++;
              }
            }
            if (unread > 0) {
              retryNotes.push(`Prosple: ${unread} listing${unread === 1 ? "" : "s"} were not read this run — the fetch's time budget ran out; they are retried on the next fetch.`);
            }
          }
        } else {
          prospleFailed = true;
          retryNotes.push("Prosple was not read this run — the board searches used the fetch's time budget; run the fetch again to include it.");
        }
      } catch (e) {
        prospleFailed = true;
        errors.push(`Prosple could not be read this run (${errText(e)})`);
        issues.push({ board: "Prosple", kind: classifyIssueKind(errText(e)), detail: errText(e), retries: 0 });
      }
      const totalPrFiltered = prFiltered + prosple.prFiltered;
      const totalDuplicates = duplicates + prosple.duplicates;
      const totalFiltered = filtered + prosple.filtered;
      const totalExpired = expired + prosple.expired;
      await saveFetchReceipt(ctx, {
        at: new Date().toISOString(),
        kind: "Internship fetch",
        origin: "manual",
        summary: `Internship fetch ran — board searches returned ${returned} listings and Prosple listed ${prosple.returned}; ${stored} new internship${stored === 1 ? "" : "s"} stored (${searchesStored} from the board searches, ${prosple.stored} from Prosple), ${totalDuplicates} already listed, ${totalFiltered} filtered out${totalPrFiltered ? `, ${totalPrFiltered} dropped for requiring PR/citizenship` : ""}${totalExpired ? `, ${totalExpired} expired` : ""}${issues.length ? `; ${issues.length} board problem${issues.length === 1 ? "" : "s"} recorded` : ""}.`,
        parts: [
          { label: `internship searches (${INTERNSHIP_SEARCH_PHRASES.join(", ")})`, added: searchesStored, failed: searchesFailed },
          { label: "Prosple — food science internships (au.prosple.com)", added: prosple.stored, failed: prospleFailed },
        ],
        issues,
        retryNotes,
        pendingParts: [],
        internshipCounts: {
          searches: { returned, stored: searchesStored, duplicates, filtered, expired, prFiltered },
          prosple: { ...prosple },
        },
      });
      ctx.invalidateQueries();
      return {
        returned, stored, duplicates: totalDuplicates, filtered: totalFiltered, expired: totalExpired, prFiltered: totalPrFiltered, prosple, errors,
        message: stored > 0
          ? `Found ${stored} new internship${stored === 1 ? "" : "s"} — they are listed in the Internships tab in your priority order. The board searches returned ${returned} listings (${searchesStored} stored) and Prosple listed ${prosple.returned} (${prosple.stored} stored); ${totalDuplicates} were already listed and ${totalFiltered} were filtered out as not genuine food-science internships${totalPrFiltered ? `, and ${totalPrFiltered} dropped for requiring PR/citizenship` : ""}.`
          : `No new internships this time — the board searches returned ${returned} listing${returned === 1 ? "" : "s"} and Prosple listed ${prosple.returned}; ${totalFiltered} were filtered out as not genuine food-science internships, ${totalDuplicates} were already listed${totalPrFiltered ? `, ${totalPrFiltered} dropped because the ad requires PR/citizenship` : ""}${totalExpired ? ` and ${totalExpired} had expired` : ""}. The daily fetch keeps searching every morning.`,
      };
    },
  }),

  refreshEasyCompanyJobs: defineAction({
    description: "Standalone Phase 1 (EASY) target-company pass — the repair for the daily pass that never landed inside refreshJobs: measured 4 Dec 2026, the ATS batch alone (Saputo and ALS via Workday's public CXS JSON API, SGS via SmartRecruiters' public postings API) takes ~29s and the direct listing pages ~5s before any job-page reads, so appended to the end of refreshJobs — whose JobSpy, LinkedIn, web-search and Adzuna passes had already spent most of the action budget — the pass died on the budget and its catch-all reported only a generic 'could not run', leaving zero Company rows live; the combined pass timed out again as refreshJobs' Part 6 on 8 Dec 2026. This action runs the same pass (shared runEasyCompanyPass helper) with its own fresh budget, in two isolated halves that store as they go: the direct feeds first (Workday CXS for Saputo, ALS, Bega Group and Baxter, SmartRecruiters for SGS, Employment Hero's per-organisation feed for the Birch & Waite watch — its QA Officer role is live there while its own careers page is empty and the EH central search does not surface it — PageUp RSS for Asahi and Swisse, Teamtailor's jobs.json for Noumi, PepsiCo's careers sitemap scanned for Australian job pages, and Fonterra's server-rendered Avature SearchJobs list; every feed endpoint verified live 8 Dec 2026, each feed one small call whose jobs store before the next starts, real posting dates from the feeds themselves, per-feed returned/stored/error results written to the fetch receipt), then the direct listing pages (Nestlé, Lactalis/Parmalat, Norco, Suntory, AstraZeneca, Hoban, Talent International, Young Henrys, Randstad with its jobs embedded in the listing page, Goodman Fielder's Springboard search page with NZ refs screened out), the SuccessFactors search pages (Arnott's, George Weston Foods, Ferrero — startrow-paginated past page 1), the sitemap portals whose listing pages are JS shells but whose job pages are server-rendered (Mars and Lion AU sitemaps, McCain's global sitemap filtered to Australian job pages, Evolve Scientific and Bayside Group sitemaps — structured JobPosting / __NEXT_DATA__ data preferred over scraped text where the page embeds it), and the v2food EthicalJobs company-page check (one fetch; a row only if a real job appears). Job links are title-screened, then the job pages themselves read in one capped batch (24) — a row is stored only with its full advertisement, under sourceBoard 'Company' with the company recorded, after the same title-anchored relevance rules and division/site screens (vegetarian is filter-only, never a store-time exclusion) as every board row, deduplicated against existing rows by URL, title+location and title+company. Each step (ATS feeds, listing reads, job-page reads) is isolated: a failure is reported in notes with the real error and never blocks the other steps. Runs daily on its own schedule (so the morning run no longer depends on refreshJobs' budget), on demand from the Jobs tab, and still inside refreshJobs as Pass 5. An optional keys argument runs only the named EASY companies — a chunked or single-company re-check that fits comfortably in one action budget.",
    privileged: [Privileged.fetchAtsJobsBatch, Privileged.fetchCompanyPagesDirect],
    request: z.object({ keys: z.array(z.string().max(40)).max(40).optional() }),
    response: z.object({
      added: z.number(),
      duplicates: z.number(),
      perCompany: z.array(z.object({ company: z.string(), added: z.number(), duplicates: z.number() })),
      notes: z.array(z.string()),
      message: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const profile = await loadProfile(ctx);
      const excluded = profile?.excludedIndustries ?? DEFAULT_EXCLUDED_INDUSTRIES;
      const now = new Date();
      const existing = await db.select().from(schema.jobs);
      const seen = {
        urls: new Set(existing.map((e) => normalizeJobUrl(e.sourceUrl))),
        keys: new Set(existing.map((e) => jobIdentityKey(e.title, e.location))),
        companyKeys: new Set(existing.map((e) => jobCompanyKey(e.title, e.company)).filter((k) => k !== "")),
      };
      const easyTargets = COMPANY_TARGETS.filter((t) => t.phase === "easy");
      const selectedTargets = args.keys?.length
        ? easyTargets.filter((t) => args.keys?.includes(t.key))
        : easyTargets;
      const { tallies, notes, feeds } = await runEasyCompanyPass(ctx, selectedTargets, seen, excluded, now, 24);
      let added = 0;
      let duplicates = 0;
      const perCompany: { company: string; added: number; duplicates: number }[] = [];
      for (const t of selectedTargets) {
        const tally = tallies.get(t.key);
        if (!tally) continue;
        added += tally.added;
        duplicates += tally.duplicates;
        if (tally.added > 0 || tally.duplicates > 0) {
          perCompany.push({ company: t.name, added: tally.added, duplicates: tally.duplicates });
        }
      }
      if (added > 0) ctx.invalidateQueries();
      // Run receipt (7 Dec 2026): the pass records itself on the Jobs
      // tab like every other fetch run, problems included.
      {
        const issues: FetchIssue[] = [];
        for (const n of notes) {
          if (/429|rate.?limit|timed? ?out|could not|failed/i.test(n)) {
            issues.push({ board: "Company pages", kind: classifyIssueKind(n), detail: n, retries: 0 });
          }
        }
        await saveFetchReceipt(ctx, {
          at: new Date().toISOString(),
          kind: "Company pages — daily pass",
          origin: args.keys?.length ? "manual" : "scheduled",
          summary: `${added} new job${added === 1 ? "" : "s"} stored from the target companies' career pages${duplicates > 0 ? `; ${duplicates} duplicate${duplicates === 1 ? "" : "s"} skipped` : ""}${issues.length ? `; ${issues.length} problem${issues.length === 1 ? "" : "s"} recorded` : ""}.`,
          parts: perCompany.map((p) => ({ label: p.company, added: p.added, failed: false })),
          issues,
          retryNotes: [],
          pendingParts: [],
          feeds: feeds.length ? feeds : undefined,
        });
      }
      return {
        added,
        duplicates,
        perCompany,
        notes,
        message: added > 0
          ? `Daily company-page pass done: ${added} new job${added === 1 ? "" : "s"} from the target companies' own career pages${perCompany.length ? ` (${perCompany.filter((p) => p.added > 0).map((p) => `${p.company} ${p.added}`).join(", ")})` : ""}${duplicates > 0 ? `; ${duplicates} listing${duplicates === 1 ? "" : "s"} duplicated jobs already in the list` : ""}. They are labelled "Company" — filter by board to see just them.`
          : `Daily company-page pass done: no new jobs this time${duplicates > 0 ? ` — ${duplicates} listing${duplicates === 1 ? "" : "s"} on the career pages duplicate jobs already in the list (mostly via SEEK)` : ""}. The easy career pages are re-read every morning by this pass and on every board fetch.`,
      };
    },
  }),

  restoreMissingCompanyJobs: defineAction({
    description: "Restores the two Company rows deleted live on 4 Dec 2026 by the first-version title stripper in the post-submit repair: AstraZeneca Senior Laboratory Technical Support Specialist - Quality Control (Macquarie Park) and Baxter Microbiology Analyst (Old Toongabbie). Re-fetches both job pages directly from their career-page URLs (free direct read, no Apify, no Firecrawl), applies the FIXED stripper — which takes the place from the row's own location field — and the chrome scrubber, so the stored titles are exactly 'Senior Laboratory Technical Support Specialist - Quality Control' and 'Microbiology Analyst' and the descriptions open with ad body text. Dedup for this restore is by normalised URL only against Company rows: the SEEK twins of the same roles (different titles/companies) are intentional separate rows and must not block the restore. If a row already exists by URL, it is cleaned in place and counted as already present. Idempotent — safe to run repeatedly.",
    privileged: [Privileged.fetchCompanyPagesDirect],
    request: z.object({}),
    response: z.object({ restored: z.number(), alreadyPresent: z.number(), notes: z.array(z.string()), message: z.string() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const profile = await loadProfile(ctx);
      const excluded = profile?.excludedIndustries ?? DEFAULT_EXCLUDED_INDUSTRIES;
      const now = new Date();
      const notes: string[] = [];
      const targetsByKey = new Map(COMPANY_TARGETS.map((t) => [t.key, t]));
      const wanted: { key: string; exactTitle: string; fallbackLocation: string; url: string }[] = [
        {
          key: "astrazeneca",
          exactTitle: "Senior Laboratory Technical Support Specialist - Quality Control",
          fallbackLocation: "Macquarie Park, Sydney NSW",
          url: "http://careers.astrazeneca.com/job/macquarie-park/senior-laboratory-technical-support-specialist-quality-control/7684/94839485200",
        },
        {
          key: "baxter",
          exactTitle: "Microbiology Analyst",
          fallbackLocation: "Old Toongabbie, Sydney NSW",
          url: "https://jobs.baxter.com/en/job/old-toongabbie/microbiology-analyst/152/104114609312",
        },
      ];
      const existing = await db.select().from(schema.jobs);
      const byNormUrl = new Map(existing.map((r) => [normalizeJobUrl(r.sourceUrl), r]));
      let restored = 0;
      let alreadyPresent = 0;
      const needFetch: typeof wanted = [];
      // The job URL itself names the specific place (macquarie-park,
      // old-toongabbie) — when it does, the specific fallback location
      // wins over a generic derived label like "Sydney NSW".
      const specificLocation = (w: (typeof wanted)[number], derived: string, raw: string): string => {
        const town = (w.fallbackLocation.split(",")[0] ?? "").trim();
        const slug = town.toLowerCase().replace(/\s+/g, "-");
        if (town && (w.url.toLowerCase().includes(slug) || raw.toLowerCase().includes(town.toLowerCase()))) return w.fallbackLocation;
        return derived || w.fallbackLocation;
      };
      for (const w of wanted) {
        const found = byNormUrl.get(normalizeJobUrl(w.url));
        if (found && found.sourceBoard === "Company") {
          // Clean in place with the fixed stripper + scrubber, and
          // restore the specific location if a generic one was stored.
          const betterLoc = specificLocation(w, found.location, found.fullDescription);
          const cleanTitle = stripTrailingLocationFromTitle(found.title, betterLoc);
          const finalTitle = cleanTitle === w.exactTitle ? cleanTitle : (stripTrailingLocationFromTitle(w.exactTitle, betterLoc) || w.exactTitle);
          const cleanFull = scrubCompanyChrome(found.fullDescription, { title: finalTitle, company: found.company });
          const cleanSnip = cleanFull.trim() ? cleanFull.replace(/\s+/g, " ").slice(0, 1200) : found.snippet;
          if (finalTitle !== found.title || cleanFull !== found.fullDescription || cleanSnip !== found.snippet || betterLoc !== found.location) {
            await db.update(schema.jobs).set({ title: finalTitle, fullDescription: cleanFull, snippet: cleanSnip, location: betterLoc }).where(eq(schema.jobs.id, found.id));
          }
          alreadyPresent++;
          notes.push(`${w.exactTitle}: already present (id ${found.id}) — cleaned in place.`);
        } else if (found) {
          // A non-Company row holds the URL — do not duplicate the URL.
          alreadyPresent++;
          notes.push(`${w.exactTitle}: a ${found.sourceBoard} row already holds this URL (id ${found.id}) — left as is.`);
        } else {
          needFetch.push(w);
        }
      }
      if (needFetch.length) {
        let pagesByKey = new Map<string, { ok: boolean; text: string }>();
        try {
          const res = await ctx.executePrivileged(Privileged.fetchCompanyPagesDirect, {
            pages: needFetch.map((w) => ({ key: w.key, url: w.url })),
          });
          pagesByKey = new Map(res.pages.map((p) => [p.key, { ok: p.ok, text: p.text }]));
        } catch (e) {
          notes.push(`Direct career-page read failed (${errText(e)}) — the rows will be retried by the daily company pass.`);
        }
        for (const w of needFetch) {
          const target = targetsByKey.get(w.key);
          if (!target) { notes.push(`${w.exactTitle}: target company not configured.`); continue; }
          const page = pagesByKey.get(w.key);
          if (!page || !page.ok || page.text.trim().length < 300) {
            notes.push(`${target.name} — ${w.exactTitle}: its job page could not be read this run, so the row was not restored yet; the daily company pass will retry it.`);
            continue;
          }
          const rawText = page.text.slice(0, 20000);
          const printedDate = printedPostedDate(rawText, now);
          const derivedLoc = deriveLocation(w.exactTitle, rawText);
          const location = specificLocation(w, derivedLoc, rawText).slice(0, 200);
          // Fixed stripper: takes the place from the row's OWN location.
          const title = stripTrailingLocationFromTitle(w.exactTitle, location).slice(0, 300);
          const fullText = scrubCompanyChrome(rawText, { title, company: target.name });
          if (fullText.trim().length < 300) { notes.push(`${target.name} — ${w.exactTitle}: the cleaned ad was too short to store.`); continue; }
          if (!isRelevantJob(title, target.name, fullText)) { notes.push(`${target.name} — ${w.exactTitle}: did not pass the relevance rules with its corrected title ('${title}') — not restored.`); continue; }
          // Vegetarian is filter-only: a meat-related restore is stored and hidden by the filter, not blocked here.
          if (isExpiredListing(fullText, now)) { notes.push(`${target.name} — ${w.exactTitle}: listing shows an expiry that has passed — not restored.`); continue; }
          await db.insert(schema.jobs).values({
            title,
            company: target.name.slice(0, 200),
            isAgency: isAgencyPoster(target.name),
            location,
            sourceBoard: "Company",
            sourceUrl: w.url,
            snippet: fullText.replace(/\s+/g, " ").slice(0, 1200),
            fullDescription: fullText,
            descriptionSource: `Full listing via ${target.name} career page`,
            descriptionFetchedAt: now,
            salary: cleanSalary(extractSalary(fullText)),
            postedHint: printedDate ? `Posted ${formatSydneyDate(printedDate)}` : "",
            postedAt: printedDate,
            saved: false,
            fetchedAt: now,
            createdAt: now,
          });
          restored++;
          notes.push(`${target.name} — ${title}: restored from its career page (location ${location}).`);
        }
      }
      if (restored > 0 || alreadyPresent > 0) ctx.invalidateQueries();
      return {
        restored,
        alreadyPresent,
        notes,
        message: restored > 0
          ? `Restored ${restored} missing Company job${restored === 1 ? "" : "s"} (AstraZeneca / Baxter) from their career pages with clean titles and ad-body descriptions.`
          : alreadyPresent === wanted.length
            ? "Both AstraZeneca and Baxter Company rows are already present with clean titles and descriptions."
            : "The missing Company rows could not be restored this run — see the notes; the daily company pass will retry them.",
      };
    },
  }),

  refreshCompanyJobs: defineAction({
    description: "Weekly / on-demand Phase 2 pass over the JS-heavy target-company career pages: the listing pages are read through the connected Firecrawl account (Mondelez and Simplot — two 'easy' pages that turned out to be empty shells to a direct fetch, so the daily pass was silently finding nothing there — SunRice, Coca-Cola Europacific Partners, Blackmores, Woolworths at its real job-search page, and the agency boards Fuse Recruitment and Hays). Job links found on each listing page are title-screened, then the individual job pages are read (capped, to conserve Firecrawl credits) and a row is stored only with its full advertisement, under sourceBoard 'Company' with the company recorded, after the same title-anchored relevance rules and division/site screens (vegetarian is filter-only, never a store-time exclusion) as every board row (Tip Top/Mauri baking only at GWF — no Don smallgoods; no CopRice at SunRice; pet-food client roles screened at the agencies), deduplicated against existing rows by URL, title+location and title+company — most company-page roles duplicate SEEK rows, and the duplicates are counted per company in the result. Baxter and Fonterra are no longer in this pass: both moved to direct feeds on 8 Dec 2026 (Baxter's Workday CXS API; Fonterra's server-rendered Avature SearchJobs list — the old Firecrawl read used the portal root, a landing page with no jobs). PepsiCo is covered by its sitemap feed in the daily pass, not here: tested once through Firecrawl on 4 Dec 2026, its listing page loads but no job listings render through it. Kelly Scientific is skipped (its page was unverified, HTTP 502). Runs weekly on a schedule and on demand from the Jobs tab; the EASY targets (the direct feeds — Workday for Saputo / ALS / Bega / Baxter, SmartRecruiters for SGS, the Birch & Waite Employment Hero watch, PageUp RSS for Asahi / Swisse, Noumi's jobs.json, the PepsiCo sitemap scan, Fonterra search — plus the direct listings, the SuccessFactors search pages, the sitemap portals Mars / Lion / McCain / Evolve / Bayside, Randstad, and the v2food EthicalJobs check) run daily via refreshEasyCompanyJobs (and inside refreshJobs as two chunks: direct feeds, then career pages). An optional keys argument runs only the named companies (EASY-phase ones included, fetched by their own direct/feed route) — a single-company re-check.",
    privileged: [Privileged.scrapeCompanyPages, Privileged.fetchAtsJobsBatch, Privileged.fetchCompanyPagesDirect],
    request: z.object({ keys: z.array(z.string().max(40)).max(40).optional() }),
    response: z.object({
      added: z.number(),
      duplicates: z.number(),
      perCompany: z.array(z.object({ company: z.string(), added: z.number(), duplicates: z.number() })),
      notes: z.array(z.string()),
      message: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const profile = await loadProfile(ctx);
      const excluded = profile?.excludedIndustries ?? DEFAULT_EXCLUDED_INDUSTRIES;
      const now = new Date();
      const existing = await db.select().from(schema.jobs);
      const seen = {
        urls: new Set(existing.map((e) => normalizeJobUrl(e.sourceUrl))),
        keys: new Set(existing.map((e) => jobIdentityKey(e.title, e.location))),
        companyKeys: new Set(existing.map((e) => jobCompanyKey(e.title, e.company)).filter((k) => k !== "")),
      };
      // Default run: the weekly (JS-heavy) targets only. Naming specific
      // company keys runs just those companies — including EASY-phase
      // ones, fetched by their own direct route — which is how a single
      // company gets re-checked on demand.
      const selectedTargets = args.keys?.length
        ? COMPANY_TARGETS.filter((t) => args.keys?.includes(t.key))
        : COMPANY_TARGETS.filter((t) => t.phase === "weekly");
      const tallies = new Map<string, { added: number; duplicates: number }>();
      for (const t of selectedTargets) tallies.set(t.key, { added: 0, duplicates: 0 });
      const notes: string[] = [];

      const atsResult = await runAtsTargets(ctx, selectedTargets, seen, excluded, now, tallies);
      for (const e of atsResult.errors) notes.push(e);

      // EASY-phase direct / sitemap / SuccessFactors / EthicalJobs
      // companies, when explicitly named, run through the shared daily
      // pass helper (their own routes, no Firecrawl spent).
      const easyKindTargets = selectedTargets.filter(
        (t) => t.kind === "direct" || t.kind === "sitemap" || t.kind === "successfactors" || t.kind === "ethicaljobs",
      );
      if (easyKindTargets.length) {
        const easy = await runEasyCompanyPass(ctx, easyKindTargets, seen, excluded, now, 24);
        for (const [k, v] of easy.tallies) {
          const tally = tallies.get(k);
          if (tally) { tally.added += v.added; tally.duplicates += v.duplicates; }
        }
        for (const n of easy.notes) {
          // The helper's per-company summary lines duplicate the tally
          // composition below — keep only its problem notes here.
          if (!n.startsWith("Company pages — ") || n.includes("could not") || n.includes("failed")) notes.push(n);
        }
      }

      const firecrawlTargets = selectedTargets.filter((t) => t.kind === "firecrawl");
      type Candidate = { target: CompanyTarget; title: string; url: string };
      const candidates: Candidate[] = [];
      const unreadable: string[] = [];
      // Firecrawl retry bookkeeping for the receipt (7 Dec 2026): the
      // batch now runs sequentially with per-page backoff retries, and
      // how many retries a page needed is reported, not hidden.
      let firecrawlRetries = 0;
      const firecrawlIssues: FetchIssue[] = [];
      try {
        // Two pages per privileged call: the daemon caps each call at
        // a 30-second wall-clock budget, and one call carrying every
        // target's page (the old shape) would be killed mid-batch and
        // lose the lot. A failed batch marks only its own pages
        // unreadable; the rest still land.
        type FcPage = { key: string; ok: boolean; markdown: string; error: string; retries: number };
        const listingPages: FcPage[] = [];
        let listingBatchesFailed = 0;
        let listingBatches = 0;
        for (let i = 0; i < firecrawlTargets.length; i += 2) {
          const batch = firecrawlTargets.slice(i, i + 2);
          listingBatches++;
          try {
            const res = await ctx.executePrivileged(Privileged.scrapeCompanyPages, {
              pages: batch.map((t) => ({ key: t.key, url: t.url })),
            });
            listingPages.push(...res.pages);
          } catch {
            listingBatchesFailed++;
            for (const t of batch) {
              listingPages.push({ key: t.key, ok: false, markdown: "", error: "the read could not run this time", retries: 0 });
            }
          }
        }
        if (listingBatches > 0 && listingBatchesFailed === listingBatches) {
          notes.push("The Firecrawl batch could not run this time — the JS-heavy career pages are retried on the next weekly pass.");
        }
        for (const p of listingPages) {
          firecrawlRetries += p.retries;
          if (!p.ok && p.retries > 0) {
            firecrawlIssues.push({
              board: "Firecrawl (company pages)", kind: classifyIssueKind(p.error),
              detail: `a career-page read failed after ${p.retries} backoff retries (${p.error})`, retries: p.retries,
            });
          }
        }
        const byKey = new Map(listingPages.map((p) => [p.key, p]));
        for (const t of firecrawlTargets) {
          const page = byKey.get(t.key);
          if (!page || !page.ok) { unreadable.push(t.name); continue; }
          const found = extractMarkdownCandidates(page.markdown, t.url);
          if (!found.length) {
            const isAgency = ["evolve", "fuse", "bayside", "hays", "randstad", "hoban", "talent"].includes(t.key);
            notes.push(isAgency
              ? `${t.name}: its board loaded but exposed no job listings to read this run — some agency boards load their jobs inside a widget a page read cannot see, so registering with the agency (see the Agencies page) is the reliable route there.`
              : `${t.name}: its listing page loaded but exposed no readable job listings this run — its roles keep arriving via the SEEK/Indeed passes, and the page is re-read on the next weekly pass.`);
          }
          for (const c of found) {
            if (seen.urls.has(normalizeJobUrl(c.url))) {
              const tally = tallies.get(t.key);
              if (tally) tally.duplicates++;
              continue;
            }
            if (companyScreenBlocked(t.key, c.title, "")) continue;
            candidates.push({ target: t, title: c.title, url: c.url });
          }
        }
      } catch {
        notes.push("The Firecrawl batch could not run this time — the JS-heavy career pages are retried on the next weekly pass.");
      }
      if (unreadable.length) {
        notes.push(`Could not be read this run (retried next pass): ${unreadable.join(", ")}.`);
      }
      // Read the candidate job pages themselves (capped to conserve
      // Firecrawl credits): a company row is only stored with its full ad.
      // Real food-role titles are read first, so generic titles cannot
      // spend the batch before them.
      candidates.sort((a, b) => Number(titleIsFoodRole(b.title)) - Number(titleIsFoodRole(a.title)));
      const detailBatch = candidates.slice(0, 12);
      if (candidates.length > detailBatch.length) {
        notes.push(`${candidates.length - detailBatch.length} further company-page listing${candidates.length - detailBatch.length === 1 ? "" : "s"} passed the title screen but were left for the next pass to stay inside the Firecrawl budget.`);
      }
      if (detailBatch.length) {
        const storeFailures: string[] = [];
        try {
          // Same two-pages-per-call batching as the listings pass —
          // one 12-page call would blow the daemon's 30-second
          // wall-clock budget and lose every ad in it.
          type FcPage2 = { key: string; ok: boolean; markdown: string; error: string; retries: number };
          const detailPages: FcPage2[] = [];
          for (let i = 0; i < detailBatch.length; i += 2) {
            const batch = detailBatch.slice(i, i + 2);
            try {
              const res = await ctx.executePrivileged(Privileged.scrapeCompanyPages, {
                pages: batch.map((c, j) => ({ key: String(i + j), url: c.url })),
              });
              detailPages.push(...res.pages);
            } catch {
              // These candidates simply have no page this pass; the
              // store loop below skips them and they are retried on
              // the next weekly pass.
            }
          }
          for (const p of detailPages) firecrawlRetries += p.retries;
          const detailByKey = new Map(detailPages.map((p) => [p.key, p]));
          for (let i = 0; i < detailBatch.length; i++) {
            const cand = detailBatch[i] as Candidate;
            const page = detailByKey.get(String(i));
            if (!page || !page.ok) continue;
            const fullText = cleanJobMarkdown(page.markdown).slice(0, 20000);
            if (fullText.trim().length < 300) continue;
            const location = deriveLocation(cand.title, fullText);
            // Per-row isolation, same as the daily pass: one role
            // whose insert fails is named and skipped, never allowed
            // to abort the rest of the batch.
            let outcome: CompanyStoreOutcome;
            try {
              outcome = await storeCompanyJobRow(ctx, seen, excluded, now, cand.target, {
                title: cand.title, location, url: cand.url, fullText,
              });
            } catch (e) {
              storeFailures.push(`${cand.target.name} — "${cand.title}": ${errText(e)}`);
              continue;
            }
            const tally = tallies.get(cand.target.key);
            if (tally) {
              if (outcome === "added") tally.added++;
              else if (outcome === "duplicate") tally.duplicates++;
            }
          }
        } catch (e) {
          notes.push(`Reading the individual company job pages failed this run (${errText(e)}) — the listings found are retried on the next pass.`);
        }
        if (storeFailures.length) {
          notes.push(`${storeFailures.length} company-page listing${storeFailures.length === 1 ? "" : "s"} could not be stored this run (${storeFailures.join("; ")}) — the rest of the batch was stored, and ${storeFailures.length === 1 ? "it is" : "they are"} retried on the next pass.`);
        }
      }
      notes.push("Skipped by design: PepsiCo (tested once through Firecrawl on 4 Dec 2026 — its listing page loads but no job listings render through it, so it is left out rather than retried), Kelly Scientific (careers page unverified, HTTP 502 — SEEK coverage only, re-check monthly), Stone & Wood (its roles are Lion roles, covered by the daily Lion sitemap pass) and Riviana (hiring runs through the SunRice portal above). Birch & Waite (Employment Hero feed), v2food (EthicalJobs check), Mars, Ferrero, Goodman Fielder, Arnott's, George Weston Foods, Evolve Scientific, Bayside Group, Randstad and ALS now run on the daily direct pass, not this one. The SEEK-only companies (Darrell Lea, Bega, Sanitarium, Capilano, LIPA, Aspen, Intertek, Bundaberg) stay covered by the SEEK/Indeed passes in the main fetch. Baxter is in this Firecrawl pass but at-risk: its site blocks direct reads (403 Akamai), so if it cannot be read here either, its roles keep arriving via SEEK.");

      let added = 0;
      let duplicates = 0;
      const perCompany: { company: string; added: number; duplicates: number }[] = [];
      for (const t of selectedTargets) {
        const tally = tallies.get(t.key);
        if (!tally) continue;
        added += tally.added;
        duplicates += tally.duplicates;
        if (tally.added > 0 || tally.duplicates > 0) {
          perCompany.push({ company: t.name, added: tally.added, duplicates: tally.duplicates });
        }
      }
      if (added > 0 || duplicates > 0) ctx.invalidateQueries();
      // Run receipt (7 Dec 2026), with the Firecrawl retry counts the
      // sequential queue needed this run.
      {
        const issues: FetchIssue[] = [...firecrawlIssues];
        for (const n of notes) {
          if (/could not be read|failed this run/i.test(n)) {
            issues.push({ board: "Company pages", kind: classifyIssueKind(n), detail: n, retries: 0 });
          }
        }
        await saveFetchReceipt(ctx, {
          at: new Date().toISOString(),
          kind: "Company pages — weekly pass (Firecrawl)",
          origin: args.keys?.length ? "manual" : "scheduled",
          summary: `${added} new job${added === 1 ? "" : "s"} stored from the JS-heavy career pages${duplicates > 0 ? `; ${duplicates} duplicate${duplicates === 1 ? "" : "s"} skipped` : ""}${issues.length ? `; ${issues.length} problem${issues.length === 1 ? "" : "s"} recorded` : ""}.`,
          parts: perCompany.map((p) => ({ label: p.company, added: p.added, failed: false })),
          issues,
          retryNotes: firecrawlRetries > 0
            ? [`Firecrawl needed ${firecrawlRetries} backoff retr${firecrawlRetries === 1 ? "y" : "ies"} this run — its reads now run one at a time with pauses, honouring Retry-After, instead of bursting.`]
            : [],
          pendingParts: [],
          feeds: atsResult.feeds.length ? atsResult.feeds : undefined,
        });
      }
      return {
        added,
        duplicates,
        perCompany,
        notes,
        message: added > 0
          ? `Company-page pass done: ${added} new job${added === 1 ? "" : "s"} from the JS-heavy career pages and agency boards${perCompany.length ? ` (${perCompany.filter((p) => p.added > 0).map((p) => `${p.company} ${p.added}`).join(", ")})` : ""}${duplicates > 0 ? `; ${duplicates} listing${duplicates === 1 ? "" : "s"} duplicated jobs already in the list` : ""}. They are labelled "Company" — filter by board to see just them.`
          : `Company-page pass done: no new jobs this time${duplicates > 0 ? ` — ${duplicates} listing${duplicates === 1 ? "" : "s"} on the career pages duplicate jobs already in the list (mostly via SEEK)` : ""}. The career pages are re-read on the weekly pass and whenever you run it.`,
      };
    },
  }),

  repairJobLocations: defineAction({
    description: "Repairs stored job rows without ever destroying good board data. Locations: a board-provided structured location (SEEK API, JobSpy, LinkedIn card) is authoritative — a non-empty stored location is NEVER overwritten by a text parse and NEVER cleared (an earlier version of this repair did both and emptied 25 rows whose listing text named no gazetteer place). One deliberate exception (7 Dec 2026): boards do mislabel (the Bega Quality Coordinator card said Wollongong while the ad puts the site on Lagoon Street in the Bega Valley; the One Tree Food Coordinator said Broome while the ad says Kununurra), so when the ad's full text never mentions the stored town at all AND names exactly one other state-tagged place the gazetteers resolve, that place corrects the label (locationsCorrected) — anything weaker leaves the board label untouched. Only rows with a BLANK location are filled: SEEK rows are re-read from SEEK's job-details API, which returns the board's own location label (and the full ad, stored too when the row still lacks one); other rows fall back to a parse of the listing's own title/text. Also: fills missing companies BEFORE dedup — SEEK rows from SEEK's own API advertiser name (a SEEK FSQ Technologist row with an empty company is what let an Indeed copy of the same General Mills role slip past title+company dedup), Jora rows from their '… job at X in Y' titles — then re-runs cross-board dedup (role+place and role+company); removes search-index pages that arrived disguised as jobs; scrubs every stored Jora row's text in place — Jora page reads had stored the board's search chrome ('What / Begin typing for results. / Where / … / Search jobs'), the title/company header block and button lines inside descriptions, and the '# … job at … | Jora' heading plus the 'Be careful — Don't provide your bank or credit card details…' warning inside snippets — leaving only the ad body, and each Jora row's snippet is regenerated from the first ~200 characters of its cleaned description, because Jora search snippets open with a 'Company – Place $pay … from seek.com.au' meta block that scrubbing cannot remove; removes listings whose own text announces they are no longer available (a dead ad is never shown with the dead notice as its description; saved/tracked/documented rows keep their body with the notice scrubbed out); removes garbled rows (no real title, 'PDF Doc' rows, US board mirrors, no company AND no full description — a search snippet no longer counts as a description — or no company AND no location); removes every row that fails the title-anchored relevance rules (the title must be a food/lab/QA role; non-food families — maintenance, postal/delivery, guest/customer service, HR, receptionist/admin, finance/IT analysts, sales, marketing, environmental health officer, business analyst, instrument scientist — are removed with no description-anchor override, which is what finally removes the unrelated Indeed rows); clears salary values that are not pay figures (benefit slogans boards put in the salary slot); removes LinkedIn rows stored by the old Australia-wide guest pass whose location is plainly interstate (VIC / QLD / WA / SA / NT / ACT), since the guest feed is now scoped to the user's areas; removes listings whose own text shows an expiry/closing date that has already passed (unless saved, tracked or used for documents); corrects each job's posting date to the date printed in the listing itself whenever the stored date disagrees with it; for SEEK rows the date is corrected from SEEK's own job-details API (its createdAt listing datetime outranks printed and hinted dates — the General Mills FSQ Technologist, SEEK 96131550, had sat in the list with its 3 Dec 2026 fetch date and a '4 hours ago' hint while SEEK's records say it was listed 26 Nov 2026); and backfills posting dates from stored hints only when the listing prints no date of its own and the board supplies none; scrubs every stored Company row's text in place — career-page reads stored the whole page (navigation menus, cookie banners, 'Skip to main content', language lists, filter panels with 'Subscribe to Job Alerts / Existing Applicant Login', footer blocks) around the ad — leaving only the ad body, regenerates each Company snippet from the cleaned description, and strips trailing location strings from Company titles ('… Macquarie Park, New South Wales, Australia'), the location already living in the location field. Manual jobs and jobs with generated documents or tracker entries are never deleted. Safe to run repeatedly.",
    privileged: [Privileged.fetchSeekDetails],
    request: z.object({}),
    response: z.object({ checked: z.number(), relabelled: z.number(), cleared: z.number(), duplicatesRemoved: z.number(), junkRemoved: z.number(), postedBackfilled: z.number(), postedCorrected: z.number(), expiredRemoved: z.number(), companiesFilled: z.number(), locationsRestored: z.number(), garbledRemoved: z.number(), irrelevantRemoved: z.number(), salariesCleaned: z.number(), joraScrubbed: z.number(), deadRemoved: z.number(), companyScrubbed: z.number(), locationsCorrected: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.jobs).orderBy(asc(schema.jobs.id));
      const docRows = await db.select({ jobId: schema.documents.jobId }).from(schema.documents);
      const appRows = await db.select({ jobId: schema.applications.jobId }).from(schema.applications);
      const protectedIds = new Set<number>();
      for (const d of docRows) if (d.jobId != null) protectedIds.add(d.jobId);
      for (const a of appRows) if (a.jobId != null) protectedIds.add(a.jobId);

      let relabelled = 0;
      let cleared = 0;
      let junkRemoved = 0;
      let postedBackfilled = 0;
      let postedCorrected = 0;
      let expiredRemoved = 0;
      let companiesFilled = 0;
      let locationsRestored = 0;
      let garbledRemoved = 0;
      let irrelevantRemoved = 0;
      let salariesCleaned = 0;
      let joraScrubbed = 0;
      let deadRemoved = 0;
      let companyScrubbed = 0;
      let locationsCorrected = 0;
      const repairNow = new Date();
      // Hazard fix (4 Dec 2026): a repair pass must NEVER delete a row in
      // the same run that rewrites its title. The first chrome-scrub
      // version stripped "… Quality Control Macquarie Park" and
      // "… Analyst Old Toongabbie" past their role words, the shortened
      // titles then failed relevance, and the same pass deleted the
      // AstraZeneca and Baxter Company rows it had just mangled. The
      // stripper is now fixed (it takes the place from the row's own
      // location field), and this set enforces the second half of the
      // fix: titles are stripped FIRST (the Company block now runs at
      // the top of the per-row loop, before any deletion rule), and any
      // row whose title was rewritten in this pass is EXEMPT from every
      // deletion rule in this pass — relevance is re-checked against the
      // corrected title on the NEXT pass, never used to delete the row
      // the same pass just rewrote.
      const titleRewrittenIds = new Set<number>();
      // SEEK's own job-details API is the authoritative restore source for
      // SEEK rows: it returns the board's location label, the advertiser
      // name and the full ad. It is read for every SEEK row missing any of
      // those — company backfill matters beyond locations, because dedup's
      // title+company axis is blind while a company field sits empty.
      const seekNeedy = rows.filter(
        (r) => seekJobIdFromUrl(r.sourceUrl)
          && (!r.company.trim()
            || !r.location.trim()
            || /^(tasmania|tas|sydney nsw|nsw|new south wales)$/i.test(r.location.trim())
            || r.fullDescription.trim().length < 300
            // Posted-date audit (5 Dec 2026): a SEEK row with no posted
            // date, or whose stored hint is still a RELATIVE board hint
            // ("4 hours ago"), carries a fetch-time-derived date, not
            // the board's listing date — it is re-read from SEEK's API
            // so its date can be corrected from createdAt (below).
            || !r.postedAt
            || /\bago\b/i.test(r.postedHint)),
      );
      let seekRestore = new Map<number, SeekDetail>();
      if (seekNeedy.length) {
        try {
          seekRestore = (await fetchSeekDetailsForJobs(ctx, seekNeedy)).details;
        } catch {
          seekRestore = new Map();
        }
      }
      for (const row of rows) {
        // Salary hygiene: a stored salary that is not a pay figure (a
        // benefit slogan a board put in the salary slot) is cleared —
        // cosmetic, so it applies to every row including saved ones.
        if (row.salary.trim() && !isPayFigure(row.salary)) {
          await db.update(schema.jobs).set({ salary: "" }).where(eq(schema.jobs.id, row.id));
          row.salary = "";
          salariesCleaned++;
        }
        const allText = `${row.snippet}\n${row.fullDescription}`;
        const printed = printedPostedDate(allText, repairNow);
        // SEEK's own listing datetime (createdAt from the job-details
        // API, read into seekRestore above) outranks every other date
        // source for a SEEK row — it IS the date the board posted the
        // ad. The General Mills FSQ Technologist (SEEK 96131550) sat
        // in the list with postedAt = its 3 Dec fetch instant and a
        // "4 hours ago" hint while SEEK's records say listed 26 Nov;
        // correcting from the API also rewrites the hint in absolute
        // form so the row is not re-audited forever.
        const seekDetail = seekRestore.get(row.id);
        const boardDate = seekDetail?.datePosted ? new Date(seekDetail.datePosted) : null;
        if (boardDate && !Number.isNaN(boardDate.getTime())) {
          if (!row.postedAt || sydneyDayIndex(row.postedAt) !== sydneyDayIndex(boardDate)) {
            const hint = `Posted ${formatSydneyDate(boardDate)}`;
            await db.update(schema.jobs).set({ postedAt: boardDate, postedHint: hint }).where(eq(schema.jobs.id, row.id));
            row.postedAt = boardDate;
            row.postedHint = hint;
            postedCorrected++;
          }
        } else if (printed) {
          // The listing's own printed date outranks any stored or hinted
          // date: correct a contradicting stored date, and never backfill
          // from the hint when the listing prints a date of its own (a
          // re-indexed old ad's hint is its crawl date, not its post date).
          if (!row.postedAt || !sameCalendarDay(row.postedAt, printed)) {
            await db.update(schema.jobs).set({ postedAt: printed }).where(eq(schema.jobs.id, row.id));
            row.postedAt = printed;
            postedCorrected++;
          }
        } else if (!row.postedAt && row.postedHint.trim()) {
          const parsed = parsePostedDate(row.postedHint, row.postedHint, repairNow);
          if (parsed) {
            await db.update(schema.jobs).set({ postedAt: parsed }).where(eq(schema.jobs.id, row.id));
            row.postedAt = parsed;
            postedBackfilled++;
          }
        }
        // Location cross-check (7 Dec 2026): the one deliberate
        // exception to "a board location is never overwritten by a
        // text parse". Boards do mislabel (the Bega ad labelled
        // Wollongong; the Kununurra ad labelled Broome), so when the
        // ad's own text one-sidedly disagrees — the stored town never
        // appears in the ad and the ad names exactly one other
        // state-tagged place — the ad's place corrects the label.
        // Anything weaker leaves the board label untouched (see
        // crossCheckedLocation for the exact rules).
        const correctedLoc = crossCheckedLocation(row.location, row.fullDescription);
        if (correctedLoc) {
          await db.update(schema.jobs).set({ location: correctedLoc }).where(eq(schema.jobs.id, row.id));
          row.location = correctedLoc;
          locationsCorrected++;
        }
      }
      const current: (typeof schema.jobs.$inferSelect)[] = [];
      for (const row of rows) {
        const isManual = row.sourceUrl.startsWith("manual:") || row.sourceBoard === "Manual";
        if (isManual) { current.push(row); continue; }
        // STEP 1 — strip titles FIRST. Company rows: scrub the stored
        // text and strip any trailing location from the title BEFORE any
        // deletion rule runs in this pass. If the title changes, the row
        // is recorded in titleRewrittenIds and is exempt from deletion
        // for the rest of this pass (see the hazard note above).
        if (row.sourceBoard === "Company") {
          const originalTitle = row.title;
          const cleanTitle = stripTrailingLocationFromTitle(row.title, row.location);
          const cleanFull = scrubCompanyChrome(row.fullDescription, { title: cleanTitle, company: row.company });
          const cleanSnip = cleanFull.trim()
            ? cleanFull.replace(/\s+/g, " ").slice(0, 1200)
            : row.snippet;
          if (cleanTitle !== originalTitle) titleRewrittenIds.add(row.id);
          if (cleanTitle !== row.title || cleanFull !== row.fullDescription || cleanSnip !== row.snippet) {
            await db.update(schema.jobs).set({ title: cleanTitle, fullDescription: cleanFull, snippet: cleanSnip }).where(eq(schema.jobs.id, row.id));
            row.title = cleanTitle;
            row.fullDescription = cleanFull;
            row.snippet = cleanSnip;
            companyScrubbed++;
          }
          // Verify relevance with the CORRECTED title now — the result
          // is not used to delete in this pass when the title was just
          // rewritten; it only confirms the corrected title passes.
          if (titleRewrittenIds.has(row.id)) {
            void rowPassesRelevance(row);
          }
        }
        let titleWasRewritten = titleRewrittenIds.has(row.id);
        // Search-index pages are not jobs at all — drop them unless the user
        // has saved, tracked or generated documents for the row, or its
        // title was just rewritten in this pass.
        if (isIndexPage(row.sourceUrl, row.title) && !row.saved && !protectedIds.has(row.id) && !titleWasRewritten) {
          await db.delete(schema.jobs).where(eq(schema.jobs.id, row.id));
          junkRemoved++;
          continue;
        }
        // A listing whose own text shows a closing/expiry date that has
        // already passed is not an open job — remove it unless the user has
        // saved, tracked or generated documents for the row, or its title
        // was just rewritten in this pass. Kept rows still
        // had their posting date corrected to the printed one above, so
        // they no longer present as recent.
        if (isExpiredListing(`${row.snippet}\n${row.fullDescription}`, repairNow) && !row.saved && !protectedIds.has(row.id) && !titleWasRewritten) {
          await db.delete(schema.jobs).where(eq(schema.jobs.id, row.id));
          expiredRemoved++;
          continue;
        }
        // Jora rows: honour dead ads and scrub the stored text. Jora
        // page reads stored the board's search chrome ("What / Begin
        // typing for results. / Where / … / Search jobs"), the
        // title/company header block and button lines inside every
        // description, the "# … job at … | Jora" heading and the
        // bank-details warning inside snippets, and one row carried a
        // "This job is no longer available" notice in front of a
        // cached body. A dead ad is removed like an expired one (same
        // protection); a protected dead row keeps its body with the
        // notice scrubbed out. Every other Jora row has its stored
        // description and snippet scrubbed in place, so the list shows
        // the ad body only.
        if (row.sourceBoard === "Jora" || /jora\.com/i.test(row.sourceUrl)) {
          const dead = isDeadListing(`${row.snippet}\n${row.fullDescription}`);
          if (dead && !row.saved && !protectedIds.has(row.id) && !titleWasRewritten) {
            await db.delete(schema.jobs).where(eq(schema.jobs.id, row.id));
            deadRemoved++;
            continue;
          }
          const cleanFull = scrubJoraDescription(row.fullDescription, { title: row.title, company: row.company });
          // The snippet is REGENERATED from the cleaned ad body, not
          // scrubbed from Jora's search snippet: the search snippet
          // opens with a "Company – Place $pay … Nd ago, from
          // seek.com.au" meta block that span-scrubbing cannot remove.
          // Rows with no stored ad body keep the scrubbed snippet.
          const cleanSnip = cleanFull.trim()
            ? joraSnippetFromDescription(cleanFull)
            : scrubJoraSnippetText(row.snippet);
          if (cleanFull !== row.fullDescription || cleanSnip !== row.snippet) {
            await db.update(schema.jobs).set({ fullDescription: cleanFull, snippet: cleanSnip }).where(eq(schema.jobs.id, row.id));
            row.fullDescription = cleanFull;
            row.snippet = cleanSnip;
            joraScrubbed++;
          }
        }
        // Company rows were already scrubbed + title-stripped at the
        // top of this loop (STEP 1) so no deletion rule in this pass
        // can act on a pre-strip title.
        // Company backfill BEFORE any quality verdict or dedup: a row
        // cannot be judged (or deduplicated by title+company) while its
        // company field sits empty. Jora rows carry the company inside
        // the "… job at X in Y" title; SEEK rows get the advertiser name
        // — and the full ad, when still missing — from SEEK's own API.
        // (The empty company on the SEEK FSQ Technologist row is what let
        // an Indeed copy of the same General Mills role past dedup.)
        if (!row.company.trim()) {
          const parsed = parseJoraTitle(row.title);
          if (parsed.company) {
            if (parsed.title !== row.title) { titleRewrittenIds.add(row.id); titleWasRewritten = true; }
            await db.update(schema.jobs).set({ company: parsed.company, title: parsed.title }).where(eq(schema.jobs.id, row.id));
            row.company = parsed.company;
            row.title = parsed.title;
            companiesFilled++;
          }
        }
        const sd = seekRestore.get(row.id);
        if (sd) {
          if (!row.company.trim() && sd.company.trim()) {
            await db.update(schema.jobs).set({ company: sd.company.trim().slice(0, 200) }).where(eq(schema.jobs.id, row.id));
            row.company = sd.company.trim().slice(0, 200);
            companiesFilled++;
          }
          if (row.fullDescription.trim().length < 300 && sd.description.trim().length >= 300) {
            const text = cleanJobMarkdown(sd.description).slice(0, 20000);
            if (text.length >= 300) {
              await storeFullDescription(ctx, row, text, "Full listing via SEEK's own job API", {
                salary: sd.salary, company: sd.company,
              });
              row.fullDescription = text;
            }
          }
        }
        // Garbled rows are not real job ads — "PDF Doc" rows, US board
        // mirrors, rows with no company AND no readable description.
        // Removed now that company/description backfill has had its
        // chance to make the row whole. Same protection rules, plus the
        // title-rewrite exemption: a row whose title was just rewritten
        // in this pass is never deleted in this pass.
        if (isGarbledRow(row) && !row.saved && !protectedIds.has(row.id) && !titleWasRewritten) {
          await db.delete(schema.jobs).where(eq(schema.jobs.id, row.id));
          garbledRemoved++;
          continue;
        }
        // Unrelated rows: the full title-anchored relevance rules run
        // over every stored row. The title must be a food/lab/QA role
        // and the company gate must pass — a food mention in the
        // description alone no longer saves a maintenance, postal,
        // guest-service, HR, admin, analyst or sales title (the Indeed
        // rows that walked in through the old weak-anchor path). Same
        // protection rules, plus the title-rewrite exemption.
        if (!rowPassesRelevance(row) && !row.saved && !protectedIds.has(row.id) && !titleWasRewritten) {
          await db.delete(schema.jobs).where(eq(schema.jobs.id, row.id));
          irrelevantRemoved++;
          continue;
        }
        // LinkedIn rows stored by the old Australia-wide guest pass whose
        // location is plainly interstate: the guest feed is now scoped to
        // the user's areas (Sydney, Dubbo, Orange, Tasmania, regional
        // NSW), so rows based in VIC / QLD / WA / SA / NT / ACT no longer
        // belong in the list. Same protection rules.
        if (row.sourceBoard === "LinkedIn" && !row.saved && !protectedIds.has(row.id) && !titleWasRewritten
          && (/(?:^|[,\s])(VIC|QLD|WA|SA|NT|ACT)(?:\s+\d{4})?\s*$/i.test(row.location.trim())
            || /\b(victoria|queensland|western australia|south australia|northern territory|australian capital territory)\b/i.test(row.location))) {
          await db.delete(schema.jobs).where(eq(schema.jobs.id, row.id));
          junkRemoved++;
          continue;
        }
        // Locations: fill a blank stored location, or refine a coarse
        // state-only label ("Tasmania", "Sydney NSW") with the board's own
        // finer label for the SAME region — from the board's data first
        // (SEEK's API label, fetched above), else from a parse of the
        // listing's own title/text. A specific stored location is board
        // data and is left exactly as it stands: the previous version of
        // this repair overwrote board locations with text parses and
        // cleared the ones whose text named no gazetteer place, which is
        // how 25 rows lost their locations (Sydney 57→35, unstated 3→34)
        // in the 4 Dec run.
        const storedLoc = row.location.trim();
        const isCoarseLoc = /^(tasmania|tas|sydney nsw|nsw|new south wales)$/i.test(storedLoc);
        if (!storedLoc || isCoarseLoc) {
          let restored = "";
          if (sd && sd.location.trim()) {
            const boardLabel = deriveLocation("", sd.location)
              || sd.location.replace(/,?\s*Australia\s*$/i, "").trim();
            if (boardLabel && boardLabel !== storedLoc
              && (!storedLoc || regionForLocation(boardLabel) === regionForLocation(storedLoc))) {
              restored = boardLabel;
            }
            // The full ad from the same API read was already stored by
            // the company-backfill step above when the row lacked one.
          }
          if (!restored && !storedLoc) {
            const bestText = row.fullDescription.trim() || row.snippet;
            restored = deriveLocation(row.title, bestText);
          }
          if (restored) {
            await db.update(schema.jobs).set({ location: restored }).where(eq(schema.jobs.id, row.id));
            locationsRestored++;
            current.push({ ...row, location: restored });
            continue;
          }
        }
        current.push(row);
      }

      // Remove duplicates: same normalised role in the same place. Keep the
      // most useful copy (saved first, then one holding a full description,
      // then the earliest), and never delete a protected row.
      let duplicatesRemoved = 0;
      const deletedIds = new Set<number>();
      const groups = new Map<string, (typeof schema.jobs.$inferSelect)[]>();
      for (const row of current) {
        if (row.sourceUrl.startsWith("manual:")) continue;
        const key = jobIdentityKey(row.title, row.location);
        const group = groups.get(key) ?? [];
        group.push(row);
        groups.set(key, group);
      }
      for (const group of groups.values()) {
        if (group.length < 2) continue;
        const ranked = [...group].sort((a, b) => {
          const score = (r: typeof schema.jobs.$inferSelect) =>
            (r.saved ? 4 : 0) + (r.fullDescription.trim() ? 2 : 0) + (protectedIds.has(r.id) ? 8 : 0);
          return score(b) - score(a) || a.id - b.id;
        });
        const [, ...rest] = ranked;
        for (const dupe of rest) {
          if (protectedIds.has(dupe.id) || dupe.saved || titleRewrittenIds.has(dupe.id)) continue;
          await db.delete(schema.jobs).where(eq(schema.jobs.id, dupe.id));
          deletedIds.add(dupe.id);
          duplicatesRemoved++;
        }
      }

      // Second dedup axis: same role at the same company in the same region
      // but with differently-worded location strings ("Macquarie Park,
      // Sydney NSW" from Adzuna vs SEEK's own label) — the title+location
      // key above cannot see these are one job. Restricted to same-region
      // pairs (or a blank location on one side) so a company genuinely
      // hiring the same role in two regions keeps both rows.
      const companyGroups = new Map<string, (typeof schema.jobs.$inferSelect)[]>();
      for (const row of current) {
        if (row.sourceUrl.startsWith("manual:") || deletedIds.has(row.id)) continue;
        const key = jobCompanyKey(row.title, row.company);
        if (!key) continue;
        const group = companyGroups.get(key) ?? [];
        group.push(row);
        companyGroups.set(key, group);
      }
      for (const group of companyGroups.values()) {
        if (group.length < 2) continue;
        const ranked = [...group].sort((a, b) => {
          const score = (r: typeof schema.jobs.$inferSelect) =>
            (r.saved ? 4 : 0) + (r.fullDescription.trim() ? 2 : 0) + (protectedIds.has(r.id) ? 8 : 0);
          return score(b) - score(a) || a.id - b.id;
        });
        const keeper = ranked[0];
        if (!keeper) continue;
        const keeperRegion = regionOfJob(keeper);
        for (const dupe of ranked.slice(1)) {
          if (deletedIds.has(dupe.id) || protectedIds.has(dupe.id) || dupe.saved || titleRewrittenIds.has(dupe.id)) continue;
          const dupeRegion = regionOfJob(dupe);
          const sameRegion = keeperRegion === dupeRegion
            || !keeper.location.trim() || !dupe.location.trim();
          if (!sameRegion) continue;
          await db.delete(schema.jobs).where(eq(schema.jobs.id, dupe.id));
          deletedIds.add(dupe.id);
          duplicatesRemoved++;
        }
      }

      if (relabelled > 0 || cleared > 0 || duplicatesRemoved > 0 || junkRemoved > 0 || postedBackfilled > 0 || postedCorrected > 0 || expiredRemoved > 0 || companiesFilled > 0 || locationsRestored > 0 || garbledRemoved > 0 || irrelevantRemoved > 0 || salariesCleaned > 0 || joraScrubbed > 0 || deadRemoved > 0 || companyScrubbed > 0 || locationsCorrected > 0) ctx.invalidateQueries();
      return { checked: rows.length, relabelled, cleared, duplicatesRemoved, junkRemoved, postedBackfilled, postedCorrected, expiredRemoved, companiesFilled, locationsRestored, garbledRemoved, irrelevantRemoved, salariesCleaned, joraScrubbed, deadRemoved, companyScrubbed, locationsCorrected };
    },
  }),

  toggleSaveJob: defineAction({
    description: "Saves or unsaves a fetched job.",
    request: z.object({ id: z.number().int().positive(), saved: z.boolean() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.update(schema.jobs).set({ saved: args.saved }).where(eq(schema.jobs.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  fetchFullDescription: defineAction({
    description: "Reads the job's full advertisement and stores it, so resume/cover-letter generation and experience classification use the complete description instead of the short search snippet. SEEK jobs are read from SEEK's own job-details API (the complete ad as clean structured text); LinkedIn jobs from LinkedIn's public guest job page; other boards are read from the listing page via the connected Firecrawl account.",
    privileged: [Privileged.scrapeJobPage, Privileged.fetchSeekDetails, Privileged.fetchLinkedInDetail],
    request: z.object({ jobId: z.number().int().positive() }),
    response: z.object({
      ok: z.literal(true),
      chars: z.number(),
      salaryBackfilled: z.boolean(),
      message: z.string(),
    }),
    async handler(ctx, args): Promise<{ ok: true; chars: number; salaryBackfilled: boolean; message: string }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.jobs).where(eq(schema.jobs.id, args.jobId)).limit(1);
      const job = rows[0];
      if (!job) throw new Error("That job is no longer in your list.");
      if (!/^https?:\/\//i.test(job.sourceUrl)) {
        throw new Error("This job has no listing link to read — paste the full description in instead.");
      }
      const { text, salaryBackfilled } = await scrapeAndStoreDescription(ctx, job, (await loadSetting(ctx, "linkedin_proxy_url")).trim());
      ctx.invalidateQueries();
      return {
        ok: true,
        chars: text.length,
        salaryBackfilled,
        message: `Full description saved for ${job.title} (${text.length.toLocaleString()} characters). Document generation and the experience-level tag now use the complete ad.`,
      };
    },
  }),

  backfillSeekDescriptions: defineAction({
    description: "Fills in the full advertisement for stored SEEK jobs that still only have a snippet — JobSpy's SEEK rows arrive with no description text, so SEEK jobs fetched before the SEEK-API fix (or while SEEK's API was unreachable) sit at 'Snippet only'. Reads each missing description from SEEK's own job-details API in one batch (newest jobs first, up to 60 per run), backfilling salary, company and a blank location from SEEK's own data at the same time. Jobs SEEK no longer returns (expired or removed ads) are left untouched and counted as notFound. Safe to run repeatedly — jobs that already hold a full description are skipped.",
    privileged: [Privileged.fetchSeekDetails],
    request: z.object({}),
    response: z.object({ checked: z.number(), updated: z.number(), notFound: z.number(), message: z.string() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.jobs).orderBy(desc(schema.jobs.id)).limit(300);
      const needy = rows.filter(
        (r) => seekJobIdFromUrl(r.sourceUrl) && r.fullDescription.trim().length < 300,
      );
      if (!needy.length) {
        return {
          checked: 0, updated: 0, notFound: 0,
          message: "Every SEEK job in the list already holds its full description.",
        };
      }
      const batch = needy.slice(0, 60);
      const { details } = await fetchSeekDetailsForJobs(ctx, batch);
      let updated = 0;
      let notFound = 0;
      for (const row of batch) {
        const d = details.get(row.id);
        const text = d ? cleanJobMarkdown(d.description).slice(0, 20000) : "";
        if (!d || text.length < 300) { notFound++; continue; }
        await storeFullDescription(ctx, row, text, "Full listing via SEEK's own job API", {
          salary: d.salary, company: d.company,
        });
        // Fill a blank location from SEEK's own label — never overwrite one.
        if (!row.location.trim() && d.location.trim()) {
          const loc = deriveLocation("", d.location)
            || d.location.replace(/,?\s*Australia\s*$/i, "").trim();
          if (loc) await db.update(schema.jobs).set({ location: loc }).where(eq(schema.jobs.id, row.id));
        }
        updated++;
      }
      if (updated > 0) ctx.invalidateQueries();
      return {
        checked: batch.length,
        updated,
        notFound,
        message: updated > 0
          ? `Full descriptions pulled from SEEK's own job API for ${updated} SEEK job${updated === 1 ? "" : "s"} that only had snippets.${notFound > 0 ? ` ${notFound} could not be read (the ad may have expired or been removed on SEEK).` : ""}`
          : `None of the ${batch.length} snippet-only SEEK jobs could be read from SEEK's API — the ads may have expired or been removed. You can still paste a description in, or read the page via the Fetch button.`,
      };
    },
  }),

  backfillJoraEnrichment: defineAction({
    description: "Enriches EXISTING stored Jora rows that still have no company and/or no full description — the refresh only enriches new Jora results, so rows stored before enrichment existed kept empty companies, messy '… job at X in Y' titles and no ad text. Each needy row (up to 6 per run, newest first) is read through Firecrawl (Jora is Cloudflare-gated; never fetched directly): the clean title, company and place are parsed from the page structure, the full ad text is stored (scrubbed of Jora's search chrome, header block, button lines and bank-details warning, and the stored snippet is regenerated from the first ~200 characters of the cleaned ad body — Jora's search snippet opens with a 'Company – Place $pay … from seek.com.au' meta block), and the company is also parsed from the title pattern '^(.+?) job at (.+?) in (.+?)' when the page read fails. A page announcing the job is no longer available marks a dead ad: the row is removed (unless saved, tracked or used for documents — a protected row keeps its cached body with the notice scrubbed out). The vegetarian and relevance filters then re-run on the ENRICHED title + company + text: a row that turns out to be a meat employer or an off-target role is removed (unless saved, tracked or used for documents). A blank location is filled from the parsed place; a non-empty location is never overwritten. Safe to run repeatedly — enriched rows are skipped. (Stored-text scrubbing of ALL Jora rows, including fully enriched ones, lives in repairJobLocations.)",
    privileged: [Privileged.scrapeJobPage],
    request: z.object({}),
    response: z.object({ checked: z.number(), enriched: z.number(), removed: z.number(), heldBack: z.number(), message: z.string() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const profile = await loadProfile(ctx);
      const excluded = profile?.excludedIndustries ?? DEFAULT_EXCLUDED_INDUSTRIES;
      const rows = await db.select().from(schema.jobs).orderBy(desc(schema.jobs.id)).limit(300);
      const docRows = await db.select({ jobId: schema.documents.jobId }).from(schema.documents);
      const appRows = await db.select({ jobId: schema.applications.jobId }).from(schema.applications);
      const protectedIds = new Set<number>();
      for (const d of docRows) if (d.jobId != null) protectedIds.add(d.jobId);
      for (const a of appRows) if (a.jobId != null) protectedIds.add(a.jobId);
      const needy = rows.filter(
        (r) => r.sourceBoard === "Jora" && (!r.company.trim() || r.fullDescription.trim().length < 300),
      ).slice(0, 6);
      if (!needy.length) {
        return {
          checked: 0, enriched: 0, removed: 0, heldBack: 0,
          message: "Every Jora job in the list already has its company and full description.",
        };
      }
      let enriched = 0;
      let removed = 0;
      let heldBack = 0;
      for (const row of needy) {
        const fromTitle = parseJoraTitle(row.title);
        let markdown = "";
        try {
          const res = await ctx.executePrivileged(Privileged.scrapeJobPage, { url: row.sourceUrl });
          markdown = res.markdown;
        } catch {
          markdown = "";
        }
        const fromPage = markdown
          ? parseJoraMarkdown(markdown)
          : { title: "", company: "", place: "" };
        const company = (fromPage.company || fromTitle.company || row.company).trim();
        const title = (fromPage.title || fromTitle.title || row.title).slice(0, 300);
        const isProtectedRow = row.saved || protectedIds.has(row.id);
        // A Jora page that announces the job is no longer available is a
        // dead ad: remove the row (unless the user has saved / tracked /
        // documented it — a protected row keeps its cached body, with
        // the dead notice scrubbed out by the scrubber below).
        if (markdown && isDeadListing(markdown) && !isProtectedRow) {
          await db.delete(schema.jobs).where(eq(schema.jobs.id, row.id));
          removed++;
          continue;
        }
        const fullText = markdown
          ? scrubJoraDescription(cleanJobMarkdown(markdown), { title, company })
          : "";
        if (!company && fullText.length < 300) { heldBack++; continue; }
        const checkText = fullText || row.snippet;
        const isProtected = row.saved || protectedIds.has(row.id);
        // Re-run the fetch-time filters on the enriched record: the whole
        // point of enrichment is that a meat chain or an off-target role
        // can no longer hide behind an empty company field.
        if (!isProtected
          && !isRelevantJob(title, company, checkText || title)) {
          await db.delete(schema.jobs).where(eq(schema.jobs.id, row.id));
          removed++;
          continue;
        }
        const patch: Partial<typeof schema.jobs.$inferInsert> = {};
        if (title !== row.title) patch.title = title;
        if (company && company !== row.company) patch.company = company.slice(0, 200);
        // Snippet regenerated from the cleaned ad body when one was
        // read (Jora's search snippet opens with a "Company – Place
        // $pay … from seek.com.au" meta block); otherwise the stored
        // snippet is span-scrubbed as before.
        const cleanSnip = fullText.trim()
          ? joraSnippetFromDescription(fullText)
          : scrubJoraSnippetText(row.snippet);
        if (cleanSnip !== row.snippet) patch.snippet = cleanSnip;
        if (!row.location.trim()) {
          const placeText = `${fromPage.place} ${fromTitle.place}`.trim();
          const loc = deriveLocation(`${title} ${placeText}`, fullText) || deriveLocation("", placeText);
          if (loc) patch.location = loc;
        }
        if (!row.salary.trim()) {
          const salary = extractSalary(fullText || row.snippet);
          if (salary) patch.salary = salary;
        }
        if (Object.keys(patch).length) {
          await db.update(schema.jobs).set(patch).where(eq(schema.jobs.id, row.id));
        }
        if (fullText.length >= 300) {
          await storeFullDescription(ctx, { ...row, company }, fullText, "Full listing via Jora page read (Firecrawl)", { company });
        }
        enriched++;
      }
      if (enriched > 0 || removed > 0) ctx.invalidateQueries();
      return {
        checked: needy.length,
        enriched,
        removed,
        heldBack,
        message: enriched > 0 || removed > 0
          ? `Enriched ${enriched} existing Jora job${enriched === 1 ? "" : "s"} with the company, clean title and full description read from the Jora page itself.${removed > 0 ? ` Removed ${removed} that turned out to be an off-target role or a listing that is no longer available once the page was read.` : ""}${heldBack > 0 ? ` ${heldBack} could not be read and ${heldBack === 1 ? "was" : "were"} left for a later retry.` : ""}`
          : `None of the ${needy.length} unenriched Jora jobs could be read this time — they stay as they are and the backfill retries on the next open.`,
      };
    },
  }),

  backfillLinkedInDescriptions: defineAction({
    description: "Fetches the full advertisement for stored LinkedIn jobs that still only have a title card — LinkedIn guest rows are stored without body text, and the earlier build never ran the detail fetch for them, so they sat at 0 descriptions. Reads each needy row (up to 8 per run, newest first) from LinkedIn's public guest job-page endpoint and stores the complete ad; a blank location is filled from the ad text (a non-empty location is never overwritten) and a blank company from the page. Stops early and reports rateLimited when LinkedIn answers HTTP 429, so the remaining rows are retried on a later open rather than hammering a rate-limited endpoint. Safe to run repeatedly — rows holding a full description are skipped.",
    privileged: [Privileged.fetchLinkedInDetail],
    request: z.object({}),
    response: z.object({ checked: z.number(), updated: z.number(), notFound: z.number(), rateLimited: z.boolean(), message: z.string() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.jobs).orderBy(desc(schema.jobs.id)).limit(300);
      const needy = rows.filter(
        (r) => r.sourceBoard === "LinkedIn" && r.fullDescription.trim().length < 300 && /^https?:\/\//i.test(r.sourceUrl),
      );
      if (!needy.length) {
        return {
          checked: 0, updated: 0, notFound: 0, rateLimited: false,
          message: "Every LinkedIn job in the list already holds its full description.",
        };
      }
      const batch = needy.slice(0, 8);
      const proxyUrl = (await loadSetting(ctx, "linkedin_proxy_url")).trim();
      let updated = 0;
      let notFound = 0;
      let rateLimited = false;
      for (const row of batch) {
        let detail: { found: boolean; company: string; description: string } | null = null;
        try {
          detail = await ctx.executePrivileged(Privileged.fetchLinkedInDetail, { url: row.sourceUrl, proxyUrl });
        } catch (e) {
          if (/429|rate-limit/i.test(e instanceof Error ? e.message : "")) {
            rateLimited = true;
            break;
          }
          detail = null;
        }
        const text = detail && detail.found ? cleanJobMarkdown(detail.description).slice(0, 20000) : "";
        if (!detail || text.length < 300) { notFound++; continue; }
        await storeFullDescription(ctx, row, text, "Full listing via LinkedIn's public job page", {
          company: detail.company,
        });
        if (!row.location.trim()) {
          const loc = deriveLocation(row.title, text);
          if (loc) await db.update(schema.jobs).set({ location: loc }).where(eq(schema.jobs.id, row.id));
        }
        updated++;
      }
      if (updated > 0) ctx.invalidateQueries();
      return {
        checked: batch.length,
        updated,
        notFound,
        rateLimited,
        message: rateLimited
          ? `LinkedIn rate-limited the job-page reads after ${updated} description${updated === 1 ? "" : "s"} — the rest are retried on the next open.`
          : updated > 0
            ? `Full descriptions fetched from LinkedIn's public job pages for ${updated} LinkedIn job${updated === 1 ? "" : "s"}.${notFound > 0 ? ` ${notFound} could not be read (the ad may have closed on LinkedIn).` : ""}`
            : `None of the ${batch.length} LinkedIn jobs missing descriptions could be read this time — the ads may have closed, or LinkedIn is limiting reads; the backfill retries on the next open.`,
      };
    },
  }),

  saveFullDescription: defineAction({
    description: "Saves a full job description the user pasted in for a job (for listings that cannot be scraped, e.g. behind a login), replacing any stored description.",
    request: z.object({
      jobId: z.number().int().positive(),
      text: z.string().trim().max(30000),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select({ id: schema.jobs.id }).from(schema.jobs).where(eq(schema.jobs.id, args.jobId)).limit(1);
      if (!rows[0]) throw new Error("That job is no longer in your list.");
      await db.update(schema.jobs).set({
        fullDescription: args.text,
        descriptionSource: args.text ? "Pasted in by you" : "",
        descriptionFetchedAt: args.text ? new Date() : null,
      }).where(eq(schema.jobs.id, args.jobId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteJob: defineAction({
    description: "Removes a fetched job from the list.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.jobs).where(eq(schema.jobs.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addJob: defineAction({
    description: "Adds a job manually (for example pasted from a listing) so documents can be generated for it. A pasted description is stored as the job's full description.",
    request: z.object({
      title: z.string().trim().min(1).max(300),
      company: z.string().max(200).default(""),
      location: z.string().max(200).default(""),
      sourceUrl: z.string().max(1000).default(""),
      sourceBoard: z.string().max(40).default("Manual"),
      snippet: z.string().max(30000).default(""),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const url = args.sourceUrl.trim() || `manual:${Date.now()}:${args.title}`;
      const pasted = args.snippet.trim();
      const res = await db.insert(schema.jobs).values({
        title: args.title, company: args.company, isAgency: isAgencyPoster(args.company), location: args.location,
        sourceBoard: args.sourceBoard || "Manual", sourceUrl: url,
        snippet: pasted.slice(0, 1200),
        fullDescription: pasted,
        descriptionSource: pasted ? "Pasted in by you" : "",
        descriptionFetchedAt: pasted ? new Date() : null,
        salary: "", postedHint: "", saved: true,
      }).returning({ id: schema.jobs.id });
      const row = res[0];
      if (!row) throw new Error("Could not add the job.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  seedInitialData: defineAction({
    description: "Seeds the profile from the user's supplied resume pack and backfills vegetarian industry preferences and Tasmania/regional locations where blank. Never overwrites filled user edits.",
    request: z.object({}),
    response: z.object({ profileSeeded: z.boolean(), jobSeeded: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      let profileSeeded = false;
      const existingProfile = await loadProfile(ctx);
      if (!existingProfile) {
        await db.insert(schema.profiles).values({ id: 1, ...SEED_PROFILE, updatedAt: new Date() });
        profileSeeded = true;
      } else {
        // Backfill new preference fields from the user's explicit request (4 Dec 2026) only where blank,
        // and ensure Tasmania is present in target locations if the user hasn't removed it.
        const patch: Partial<typeof SEED_PROFILE> = {};
        if (!(existingProfile.industryFocus ?? "").trim()) patch.industryFocus = DEFAULT_INDUSTRY_FOCUS;
        if (!(existingProfile.excludedIndustries ?? "").trim()) patch.excludedIndustries = DEFAULT_EXCLUDED_INDUSTRIES;
        if (existingProfile.targetLocations && !/tasmania/i.test(existingProfile.targetLocations)) {
          patch.targetLocations = `${existingProfile.targetLocations.replace(/,?\s*open to relocation/i, "")}, Tasmania, open to relocation`;
        } else if (!existingProfile.targetLocations.trim()) {
          patch.targetLocations = SEED_PROFILE.targetLocations;
        }
        if (Object.keys(patch).length) {
          await db.update(schema.profiles).set({ ...patch, updatedAt: new Date() }).where(eq(schema.profiles.id, 1));
          profileSeeded = true;
        }
      }
      let jobSeeded = false;
      const seedUrl = "manual:goodman-fielder-product-development-technologist";
      const existingJobs = await db.select({ url: schema.jobs.sourceUrl }).from(schema.jobs);
      if (!existingJobs.some((j) => j.url === seedUrl)) {
        const now = new Date();
        await db.insert(schema.jobs).values({
          title: "Product Development Technologist",
          company: "Goodman Fielder",
          location: "Macquarie Park, Sydney NSW",
          sourceBoard: "Adzuna",
          sourceUrl: seedUrl,
          snippet:
            "Goodman Fielder R&D, Macquarie Park, Sydney. Permanent full-time Product Development Technologist role, baking-focused, recruited via PeopleScout and listed on Adzuna. The MSc in Food Science meets the degree requirement; product development / NPD experience in food manufacturing is ideally required rather than essential. No salary was listed on the ad. Key themes: new product development in baking, formulation, plant trials and scale-up, shelf-life and sensory evaluation, specifications and trial reports.",
          salary: "",
          postedHint: "Lead shared 3 Dec 2026",
          saved: true,
          fetchedAt: now,
          createdAt: now,
        });
        jobSeeded = true;
      }
      if (profileSeeded || jobSeeded) ctx.invalidateQueries();
      return { profileSeeded, jobSeeded };
    },
  }),

  generateDocuments: defineAction({
    description: "Generates a tailored resume and cover letter for one job from the saved profile, with a match score, matched keywords and honest gaps. Uses only facts in the profile. Tailors against the job's FULL description — fetching it first when it is not stored yet (from SEEK's own job-details API for SEEK jobs, LinkedIn's public guest page for LinkedIn jobs, otherwise from the listing page via Firecrawl) — falling back to the short snippet only when no full description can be obtained. For experience-required roles it highlights the QA internships; for entry-level roles it leads with education and projects. Generation follows a four-pass method: (1) a senior-recruiter pass scores the match out of 100 and names the five biggest missing keywords and the three red flags visible in the first 10 seconds; (2) the experience section is rewritten with those keywords worked in naturally, the red flags removed, and achievements phrased with the Google XYZ formula (Accomplished X, measured by Y, by doing Z); (3) an ATS-filter plus hiring-manager pass cuts anything that would be skipped and rewrites weak sections so the strongest evidence lands first; (4) the cover letter gets the same recruiter and ATS lens — short, direct, mirroring the ad's wording, gaps addressed with academic project evidence. A humaniser pass (the user's own the-humanizer rules plus the blader/humanizer pattern list) is applied to both documents: no em dashes, no AI vocabulary (delve, leverage, seamless, robust, tapestry and the rest), no 'not X but Y' contrasts, no three-part parallel structures, no summary closings, concrete numbers and real experience only. The stored text is then cleaned of invisible Unicode characters and normalised quotes/dashes (the claude-watermark-remover hygiene step). No detector-pass guarantee is made or implied anywhere.",
    privileged: [Privileged.scrapeJobPage, Privileged.fetchSeekDetails, Privileged.fetchLinkedInDetail],
    request: z.object({
      jobId: z.number().int().positive(),
      newGradRole: z.boolean().default(false),
    }),
    response: z.object({
      id: z.number(), matchScore: z.number().nullable(),
      matchedKeywords: z.string(), gaps: z.string(),
      usedFullDescription: z.boolean(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const profile = await loadProfile(ctx);
      if (!profile || (!profile.fullName.trim() && !profile.experience.trim() && !profile.summary.trim())) {
        throw new Error("Complete your profile first — add at least your name, summary and experience, then generate.");
      }
      const jobRows = await db.select().from(schema.jobs).where(eq(schema.jobs.id, args.jobId)).limit(1);
      const job = jobRows[0];
      if (!job) throw new Error("That job is no longer in your list.");

      // Proper tailoring needs the complete ad, not the truncated search
      // snippet. Fetch and store it now if we don't already hold it; a failed
      // fetch (login wall, expired ad) falls back to the snippet rather than
      // blocking generation.
      let jobText = job.fullDescription.trim();
      let usedFullDescription = jobText.length > 0;
      if (!usedFullDescription && /^https?:\/\//i.test(job.sourceUrl)) {
        try {
          const fetched = await scrapeAndStoreDescription(ctx, job, (await loadSetting(ctx, "linkedin_proxy_url")).trim());
          jobText = fetched.text;
          usedFullDescription = true;
        } catch {
          jobText = job.snippet;
        }
      }
      if (!jobText) jobText = job.snippet;

      const profileText = profileToText(profile);

      const expInfo = classifyExperienceLevel(job.title, jobText);
      // Experience-required roles override the new-grad omission: the user explicitly wants
      // internships shown for these. Entry-level roles keep the caller's newGrad choice.
      const effectiveNewGrad = expInfo.level === "experienced" ? false : args.newGradRole;
      const experienceRule =
        expInfo.level === "experienced"
          ? `THIS ROLE ASKS FOR SOME EXPERIENCE (${expInfo.reason}): foreground the internship/work experience described in the candidate profile, exactly as the profile states it (employers, dates, frameworks).`
          : `THIS IS AN ENTRY-LEVEL ROLE (${expInfo.reason}): no prior experience is required for this job. Lead with education, MSc research projects and lab skills. The QA internships may be included briefly as supporting evidence but are not the headline — the application should read as a strong new-graduate application.`;
      const rules = [
        "FORMAT: ATS-friendly Australian-style resume sized for two pages, plain text, black-and-white presentation (no colours, tables or graphics in the text). Cover letter sized for one page (about 300-350 words). Formal, direct, concise tone — no fillers, no emojis, no AI-sounding flourishes.",
        "ATS: Mirror the job description's own wording and embed its keywords naturally where the profile honestly supports them.",
        "Use subject NAMES only — never university subject codes.",
        "The professional summary may mention QA/food manufacturing experience but must NOT state a number of years of experience.",
        "Attribute regulatory frameworks accurately: only claim a framework (e.g. FSANZ, FSSAI) where the profile itself supports it for that role or coursework.",
        "Do NOT list AIFST membership eligibility under Education (leave AIFST out unless the profile's certifications state a confirmed membership).",
        "Leave any non-food-science roles OFF the resume by default unless the profile marks them as transferable-skills entries.",
        "Address experience gaps in the COVER LETTER using academic project evidence (the quantified MSc projects), briefly and honestly.",
        "Cover letter thread where it fits naturally: [Fill in: your motivation story — why this field, in your own words]. Use the motivation story from the profile if one is provided; never invent one.",
        "Respect the candidate's industry preferences from the profile (industryFocus / excludedIndustries). If the job is in an excluded industry, say so plainly in the gaps instead of tailoring around it.",
        "End the resume with the referees from the profile, short form: name, title, organisation, phone and email — only if the profile provides them.",
        "Present data/software tools only at the proficiency level the profile states; never upgrade a basic skill to a headline skill.",
        "METHOD — work through four passes before writing the final documents. PASS 1 (senior recruiter): act as a senior recruiter hiring for this exact role; compare the profile against the job description; the match score you return is this pass's score out of 100, and your gaps list is built from the five biggest missing keywords and the three red flags you would notice in the first 10 seconds. PASS 2 (experience rewrite): rewrite the experience section using those missing keywords naturally where the profile honestly supports them, remove the red flags, and phrase achievements with the Google XYZ formula: Accomplished X, measured by Y, by doing Z, using only numbers the profile actually gives. PASS 3 (ATS + hiring manager): re-read the draft as both an ATS filter and a hiring manager who has read 200 resumes today; cut or rewrite any section that would be skipped, and make the opening lines of the summary and each role carry the strongest evidence first. PASS 4 (cover letter): the same recruiter and ATS lens — short, direct, mirror the ad's own wording, address the gaps with academic project evidence.",
        "HUMAN VOICE — apply these rules to every sentence of both documents: no em dashes (use commas or full stops). Never use these words: delve, leverage, seamless, robust, tapestry, utilize, facilitate, comprehensive, holistic, empower, streamline, unlock, harness, foster, cultivate, multifaceted, nuanced, transformative, showcasing, testament, landscape, paradigm, synergy, crucial, essential, incredibly, significantly. No 'not X but Y' contrast constructions and no 'not only... but also'. No three-part parallel structures written for rhythm. No summary closings ('In conclusion', 'In summary'), no staged run-ups ('Here is the thing', 'I hope this email finds you well'), no chatbot residue ('I hope this helps', 'Great question'), no honesty disclaimers ('I will be honest'), no inflated significance ('pivotal', 'game-changing'). Vary sentence length; some short, some longer. Plain words: say 'use' not 'utilize', 'help' not 'facilitate', 'is' and 'has' instead of 'serves as' and 'boasts'. Concrete numbers, named methods, named instruments and real experience only — if a detail is not in the profile, it does not go in.",
        experienceRule,
        effectiveNewGrad
          ? "THIS IS A NEW-GRADUATE OR STUDENT ROLE (entry-level generation): lead with education, projects and lab experience; include internships only briefly if the profile describes them."
          : expInfo.level === "experienced"
            ? "Experience-required generation: internships are included and foregrounded as above — do not remove them."
            : "This is not a student role: profile experience may be included as described.",
      ].join("\n- ");

      const out = await ctx.inference.complete(
        `You are an expert Australian resume writer. Using ONLY the facts in the candidate profile below — never invent employers, dates, qualifications, results or skills that are not there — write application documents for the job below.\n\nRULES:\n- ${rules}\n\nCANDIDATE PROFILE:\n${profileText}\n\nJOB:\nTitle: ${job.title}\nCompany: ${job.company || "Not stated in listing"}\nLocation: ${job.location}\nExperience level: ${expInfo.level} — ${expInfo.reason}\n${usedFullDescription ? "FULL JOB DESCRIPTION (the complete advertisement — mirror its responsibilities, requirements and wording closely):" : "Listing text (only a short snippet was available — tailor to what is here and do not invent requirements the snippet does not state):"}\n${jobText.slice(0, 15000)}\n\nWrite: (1) the tailored resume as plain text; (2) the one-page cover letter in first person, specific to this job; (3) a match score from 0 to 100 based on how well the profile genuinely fits; (4) the keywords from the job that the profile genuinely matches; (5) the honest gaps.`,
        {
          schema: z.object({
            resumeText: z.string(),
            coverLetterText: z.string(),
            matchScore: z.number().min(0).max(100),
            matchedKeywords: z.array(z.string()),
            gaps: z.array(z.string()),
          }),
        },
      );

      // Watermark hygiene on the stored text (see cleanGeneratedText):
      // invisible Unicode characters stripped, curly quotes and em
      // dashes normalised, before anything is saved or downloaded.
      const resumeText = cleanGeneratedText(out.resumeText);
      const coverLetterText = cleanGeneratedText(out.coverLetterText);
      const res = await db.insert(schema.documents).values({
        jobId: job.id, jobTitle: job.title, company: job.company,
        resumeText, coverLetterText,
        matchScore: out.matchScore,
        matchedKeywords: out.matchedKeywords.join(", "),
        gaps: out.gaps.join("; "),
      }).returning({ id: schema.documents.id });
      const row = res[0];
      if (!row) throw new Error("Could not save the generated documents.");
      ctx.invalidateQueries();
      return {
        id: row.id, matchScore: out.matchScore,
        matchedKeywords: out.matchedKeywords.join(", "), gaps: out.gaps.join("; "),
        usedFullDescription,
      };
    },
  }),

  generateInterviewPrep: defineAction({
    description: "Generates an interview preparation pack for one tracked application and saves it as a document (kind 'interview_prep') that opens from the Tracker and the Documents tab. Built from the saved profile, the job's full description (fetched first when it is not stored yet, same routes as document generation), and the candidate's verified background pack: MSc Food Science (Public Health & Nutrition) at WSU completed Nov 2026, GPA 5.625/7.0 with the subject list and grades held in the profile's education text, BSc (Agriculture) First Division 2019-2023, volunteer lab assistant work under Dr Kingsley Kalu (GC-MS sample prep, DPPH/ABTS assays, reagent prep, contamination control), the bitter leaf, strawberry acoustic pollination and gluten-free wrap NPD coursework research projects with their real results, and the interview knowledge syllabus (HACCP in full, FSANZ allergens, preservatives, laboratory apparatus, CCPs, microbiological testing) plus QA-versus-QC day-to-day practice tailored to the actual role in the ad. The research projects are framed honestly as coursework research, never as publications or employment. Model answers use only real experience from the profile and the background pack; honest gaps are flagged plainly. Plain direct English, no em dashes, same humaniser rules as document generation, and the stored text gets the same invisible-character cleanup. The pack is study material for the candidate, not a submission document.",
    privileged: [Privileged.scrapeJobPage, Privileged.fetchSeekDetails, Privileged.fetchLinkedInDetail],
    request: z.object({ applicationId: z.number().int().positive() }),
    response: z.object({ id: z.number(), jobTitle: z.string(), company: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const profile = await loadProfile(ctx);
      if (!profile || (!profile.fullName.trim() && !profile.experience.trim() && !profile.summary.trim())) {
        throw new Error("Complete your profile first — the prep pack is built from it.");
      }
      const appRows = await db.select().from(schema.applications).where(eq(schema.applications.id, args.applicationId)).limit(1);
      const app = appRows[0];
      if (!app) throw new Error("That application is no longer in your tracker.");

      // The role's real duties come from the job's full description when
      // the application is linked to a fetched job; fetch it now if it
      // is missing, exactly like document generation does.
      let jobText = "";
      let jobLocation = "";
      if (app.jobId != null) {
        const jobRows = await db.select().from(schema.jobs).where(eq(schema.jobs.id, app.jobId)).limit(1);
        const job = jobRows[0];
        if (job) {
          jobLocation = job.location;
          jobText = job.fullDescription.trim();
          if (!jobText && /^https?:\/\//i.test(job.sourceUrl)) {
            try {
              const fetched = await scrapeAndStoreDescription(ctx, job, (await loadSetting(ctx, "linkedin_proxy_url")).trim());
              jobText = fetched.text;
            } catch {
              jobText = job.snippet;
            }
          }
          if (!jobText) jobText = job.snippet;
        }
      }

      const background = [
        "VERIFIED BACKGROUND (facts the pack may use; anything beyond the saved profile must not be invented):",
        "- Use the education, experience, skills and certifications exactly as stated in the saved profile below.",
        "- Coursework/research projects in the profile are coursework unless the profile says otherwise — never present them as published papers.",
        "- Why food science: [Fill in: your motivation story] — use the motivation story from the profile if provided; never invent one.",
        "- Honest gaps: flag plainly where the role asks for tools, systems or experience the profile does not evidence.",
      ].join("\n");

      const syllabus = [
        "INTERVIEW KNOWLEDGE TO BUILD REVISION NOTES AND LIKELY TECHNICAL QUESTIONS FROM, pitched at what THIS role uses day to day:",
        "- HACCP in full: the 7 principles, hazard analysis (biological, chemical, physical, allergen), critical control points and how they are chosen, critical limits, monitoring procedures, corrective actions, verification, and record-keeping/documentation.",
        "- Allergens: FSANZ allergen declaration requirements, the declared allergens, plain-English labelling, and cross-contact control in production and cleaning.",
        "- Preservatives: the common ones used in Australian foods (sorbates, benzoates, propionates, sulphites, nitrites in cured products), what each does, and that permitted levels are set in the FSANZ Food Standards Code.",
        "- Laboratory apparatus: HPLC and HPLC-DAD (separation and quantification of compounds such as phenolics), GC-MS (volatile compounds, sample prep matters), ICP-AES (elemental/mineral analysis), spectrophotometry (assay absorbance, DPPH/ABTS) — what each measures and one real example from his projects for each he has actually used.",
        "- CCPs in practice: metal detection, cooking/chilling temperatures, water activity and pH checks, with monitoring and corrective action examples.",
        "- Microbiological testing: total plate counts, coliforms and E. coli as hygiene indicators, Salmonella and Listeria testing and why they matter, environmental monitoring/swabbing, and shelf-life testing.",
        "- QA versus QC: QA is system and prevention work (food safety plans, audits, supplier approval, document control, training, continuous improvement); QC is checking and measurement (in-process checks, lab testing, sampling, hold/release against specification). Explain what each does day to day and how, then map it onto THIS role's duties from the ad: which of its tasks are QA, which are QC, and what a normal week in it looks like.",
      ].join("\n");

      // The pack is long, so it is written in two inference passes —
      // role + questions first, revision material second — and joined.
      // A single pass producing the whole pack timed out in testing.
      const sharedContext = `You are an experienced food-industry interview coach preparing one specific candidate for one specific interview. Use ONLY the facts in the candidate profile and the verified background below — never invent employers, dates, results, publications, skills or experience.\n\nCANDIDATE PROFILE:\n${profileToText(profile)}\n\n${background}\n\n${syllabus}\n\nTHE ROLE:\nTitle: ${app.jobTitle}\nCompany: ${app.company || "Not stated"}\nLocation: ${jobLocation || "Not stated"}\n${jobText ? `FULL JOB DESCRIPTION (build the role-specific parts from its actual duties, required knowledge and wording):\n${jobText.slice(0, 12000)}` : "No full job description is on file for this role — build the role-specific parts from the job title and company only, and say in the pack that it was prepared without the full ad, so the candidate should re-read the listing before the interview."}`;
      const writingRules = `WRITING RULES: plain, direct English. No em dashes. None of these words: delve, leverage, seamless, robust, tapestry, utilize, facilitate, comprehensive, holistic, empower, streamline, unlock, harness, foster, cultivate, multifaceted, nuanced, transformative, showcasing, testament, landscape, paradigm, synergy, crucial, essential. No 'not X but Y' constructions, no three-part parallel structures written for rhythm, no summary closings, no filler. Short sentences mixed with longer ones. Concrete facts and numbers only. Keep each answer tight: 60 to 110 words.`;

      const partA = await ctx.inference.complete(
        `${sharedContext}\n\nWrite PART 1 of the interview preparation pack, in plain text with clear section headings:\n1. THE ROLE IN PLAIN TERMS — what this job actually does day to day, from the ad (short).\n2. LIKELY QUESTIONS AND HIS ANSWERS — 10 questions this employer is likely to ask for this role (a mix of technical, practical and behavioural), each with a model answer written in first person from his real experience, projects and numbers only. Technical questions must come from the syllabus areas this role uses.\n\n${writingRules}`,
        { schema: z.object({ partText: z.string() }), timeout_secs: 280 },
      );
      const partB = await ctx.inference.complete(
        `${sharedContext}\n\nWrite PART 2 of the interview preparation pack, in plain text with clear section headings:\n3. TECHNICAL REVISION NOTES — the knowledge behind the likely questions: HACCP, allergens, preservatives, apparatus, CCPs and microbiological testing, each in short direct notes pitched at this role.\n4. QA VERSUS QC IN THIS ROLE — which of the ad's duties are QA and which are QC, and what each looks like day to day.\n5. HIS STORY — a tight 60-second version of why food science (the FMCG warehouse story) and why this company and role, using only real facts.\n6. QUESTIONS HE CAN ASK THE INTERVIEWER — at least 5, specific to this company and role.\n7. WHAT TO REVISE — a short checklist.\nAlso return the revision focus list (the main topics the pack tells him to revise) and the honest gaps list.\n\n${writingRules}`,
        {
          schema: z.object({
            partText: z.string(),
            revisionFocus: z.array(z.string()),
            honestGaps: z.array(z.string()),
          }),
          timeout_secs: 280,
        },
      );
      const out = {
        prepText: `${partA.partText.trim()}\n\n${partB.partText.trim()}`,
        revisionFocus: partB.revisionFocus,
        honestGaps: partB.honestGaps,
      };

      const res = await db.insert(schema.documents).values({
        jobId: app.jobId, jobTitle: app.jobTitle, company: app.company,
        kind: "interview_prep",
        resumeText: "", coverLetterText: "",
        prepText: cleanGeneratedText(out.prepText),
        matchScore: null,
        matchedKeywords: out.revisionFocus.join(", "),
        gaps: out.honestGaps.join("; "),
      }).returning({ id: schema.documents.id });
      const row = res[0];
      if (!row) throw new Error("Could not save the interview prep pack.");
      ctx.invalidateQueries();
      return { id: row.id, jobTitle: app.jobTitle, company: app.company };
    },
  }),

  listDocuments: defineAction({
    description: "Lists generated document sets, newest first: resume + cover letter sets (kind 'application') and interview preparation packs (kind 'interview_prep', text in prepText, revision focus in matchedKeywords, honest gaps in gaps).",
    request: z.object({ limit: z.number().int().positive().max(100).default(50) }),
    response: z.object({
      documents: z.array(z.object({
        id: z.number(), jobId: z.number().nullable(), jobTitle: z.string(), company: z.string(),
        kind: z.string(),
        resumeText: z.string(), coverLetterText: z.string(), prepText: z.string(),
        matchScore: z.number().nullable(), matchedKeywords: z.string(), gaps: z.string(),
        createdAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.documents).orderBy(desc(schema.documents.id)).limit(args.limit);
      return {
        documents: rows.map((r) => ({
          id: r.id, jobId: r.jobId, jobTitle: r.jobTitle, company: r.company,
          kind: r.kind,
          resumeText: r.resumeText, coverLetterText: r.coverLetterText, prepText: r.prepText,
          matchScore: r.matchScore, matchedKeywords: r.matchedKeywords, gaps: r.gaps,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  deleteDocument: defineAction({
    description: "Deletes one generated document set.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.documents).where(eq(schema.documents.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  listApplications: defineAction({
    description: "Lists tracked applications with their status, newest updated first.",
    request: z.object({ limit: z.number().int().positive().max(200).default(100) }),
    response: z.object({
      applications: z.array(z.object({
        id: z.number(), jobId: z.number().nullable(), jobTitle: z.string(), company: z.string(),
        status: z.string(), appliedDate: z.string(), notes: z.string(), sourceUrl: z.string(),
        updatedAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.applications).orderBy(desc(schema.applications.updatedAt)).limit(args.limit);
      return {
        applications: rows.map((r) => ({
          id: r.id, jobId: r.jobId, jobTitle: r.jobTitle, company: r.company,
          status: r.status, appliedDate: r.appliedDate, notes: r.notes, sourceUrl: r.sourceUrl,
          updatedAt: r.updatedAt.toISOString(),
        })),
      };
    },
  }),

  trackJob: defineAction({
    description: "Adds a job to the application tracker (or returns the existing tracker entry for it).",
    request: z.object({ jobId: z.number().int().positive() }),
    response: z.object({ id: z.number(), alreadyTracked: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.applications).where(eq(schema.applications.jobId, args.jobId)).limit(1);
      if (existing[0]) return { id: existing[0].id, alreadyTracked: true };
      const jobRows = await db.select().from(schema.jobs).where(eq(schema.jobs.id, args.jobId)).limit(1);
      const job = jobRows[0];
      if (!job) throw new Error("That job is no longer in your list.");
      const res = await db.insert(schema.applications).values({
        jobId: job.id, jobTitle: job.title, company: job.company,
        status: "saved", sourceUrl: job.sourceUrl.startsWith("manual:") ? "" : job.sourceUrl,
      }).returning({ id: schema.applications.id });
      const row = res[0];
      if (!row) throw new Error("Could not track that job.");
      ctx.invalidateQueries();
      return { id: row.id, alreadyTracked: false };
    },
  }),

  addApplication: defineAction({
    description: "Adds a manual application to the tracker for a job not in the fetched list.",
    request: z.object({
      jobTitle: z.string().trim().min(1).max(300),
      company: z.string().max(200).default(""),
      sourceUrl: z.string().max(1000).default(""),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const res = await db.insert(schema.applications).values({
        jobTitle: args.jobTitle, company: args.company, status: "saved", sourceUrl: args.sourceUrl,
      }).returning({ id: schema.applications.id });
      const row = res[0];
      if (!row) throw new Error("Could not add that application.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  updateApplication: defineAction({
    description: "Updates an application's status, applied date and notes.",
    request: z.object({
      id: z.number().int().positive(),
      status: z.enum(["saved", "applied", "interview", "offer", "rejected", "withdrawn"]),
      appliedDate: z.string().max(20).default(""),
      notes: z.string().max(4000).default(""),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.update(schema.applications).set({
        status: args.status, appliedDate: args.appliedDate, notes: args.notes, updatedAt: new Date(),
      }).where(eq(schema.applications.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteApplication: defineAction({
    description: "Removes an application from the tracker.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.applications).where(eq(schema.applications.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getStats: defineAction({
    description: "Returns counts of jobs, saved jobs, documents and applications by status.",
    request: z.object({}),
    response: z.object({
      jobs: z.number(), savedJobs: z.number(), documents: z.number(),
      tracked: z.number(), applied: z.number(), interviews: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const jobRows = await db.select().from(schema.jobs);
      const docRows = await db.select({ id: schema.documents.id }).from(schema.documents);
      const appRows = await db.select().from(schema.applications);
      return {
        jobs: jobRows.length,
        savedJobs: jobRows.filter((j) => j.saved).length,
        documents: docRows.length,
        tracked: appRows.length,
        applied: appRows.filter((a) => a.status === "applied" || a.status === "interview" || a.status === "offer").length,
        interviews: appRows.filter((a) => a.status === "interview" || a.status === "offer").length,
      };
    },
  }),
} satisfies ActionsModule;
