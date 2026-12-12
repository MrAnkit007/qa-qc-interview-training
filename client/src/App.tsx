import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import {
ArrowDown, BookOpen, Bookmark, BookmarkCheck, CalendarRange, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Circle, ClipboardList,
Flame, FlaskConical, GraduationCap, Home, Library, Lightbulb, Monitor, Moon, Pause, Play, Plus, RotateCcw, Search, Sparkles, Square, Sun,
Target, Timer, Trash2, TriangleAlert, Volume2, X,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import { ANAYA_QA_STORY, CHAR_STARS, DAILY_DRILLS, DEV_QC_STORY, EQUIPMENT, GLOSSARY, GLOSSARY_B, INDUSTRIES, INDUSTRY_FLOW, INTERVIEW_QA, ISHITA_FT_STORY, KABIR_QC_STORY, LESSON_HOOK, LESSON_SIMPLE, MAYA_QA_STORY, MEERA_QA_STORY, MKHILLS_FLOW, MODULES, MODULE_FLOW, MODULE_PLAIN, ROHAN_QC_STORY, SAJILO_FLOWS, SIM_YEAR, TARA_FT_STORY, type CharStar, type FlowStep, type GlossaryEntry, type Lesson, type Module, type StoryMonth } from "./data";
import { MOCK_PANEL, PANEL_CRITERIA, PANEL_QUESTIONS, panelTotal, type PanelCandidate, type PanelRole } from "./panel";
import { COURSEWORK, type CourseModule } from "./coursework";
import { PRIYA_COURSEWORK, PRIYA_REFERENCE } from "./priya";
import { GeksonsStoryVideoLink, GeksonsWatchStories } from "./GeksonsVideos";
import { SajiloStoryVideoLink, SajiloWatchStories } from "./SajiloVideos";
import { MkHillsStoryVideoLink, MkHillsWatchStories } from "./MkHillsVideos";
import { ModuleExplainerVideo } from "./ModuleVideos";
import factoryLineImg from "./assets/factory-line.webp";
import labKitImg from "./assets/lab-kit.webp";
import equipSwabKitImg from "./assets/equip-swab-kit.webp";

// Real photos of the instruments, freely licensed — 16 from Wikimedia
// Commons, 5 more found beyond Commons in open-access journal figures and a
// U.S. EPA report (each credited under its photo; full provenance in
// DATA-PLAN.md). 20 of the 21 load direct from the source site (Wikimedia
// thumbnails / PMC image CDN) so no photo file is bundled; the one exception
// is the Environmental Swab Kit, which only exists inside an EPA PDF, so its
// local file (equip-swab-kit.webp) is still bundled. Keyed by equipment name;
// the 3 instruments with no suitable freely licensed photo have no entry here
// and their card simply shows no photo. Captions say honestly when a photo
// shows only part of an item (e.g. the sieve, not the magnet) or comes from
// a different setting, and when a hotlinked journal figure is a multi-panel
// figure rather than a close-up of the device.
const EQUIP_PHOTOS: Record<string, { src: string; alt: string; credit: string }> = {
  "pH Meter": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/40/PH-Meter_METTLER_TOLEDO_FiveEasy.jpg/960px-PH-Meter_METTLER_TOLEDO_FiveEasy.jpg", alt: "Real photo of a benchtop pH meter with its electrode on a stand", credit: "Photo: OER CampLev, Wikimedia Commons (CC BY-SA 4.0)" },
  "Refractometer": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Refractometer.jpg/960px-Refractometer.jpg", alt: "Real photo of a handheld refractometer with its prism cover open", credit: "Photo: Fernando G., Wikimedia Commons (CC BY-SA 3.0)" },
  "Titration Rig (TA)": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Titrator_Metrohm_Titrando.jpg/960px-Titrator_Metrohm_Titrando.jpg", alt: "Real photo of an automatic titrator with a beaker, electrode and titration curve on screen", credit: "Photo: Datamax, Wikimedia Commons (public domain)" },
  "Checkweigher": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/AP_Dataweigh_3_bed_checkweigher_with_touchscreen_reject_and_accumulation_station.jpg/960px-AP_Dataweigh_3_bed_checkweigher_with_touchscreen_reject_and_accumulation_station.jpg", alt: "Real photo of an in-motion checkweigher conveyor with touchscreen and reject station", credit: "Photo: Svanduzen, Wikimedia Commons (CC BY-SA 3.0)" },
  "ATP Luminometer": { src: "https://upload.wikimedia.org/wikipedia/commons/0/02/ATP-m%C3%A4tare.jpg", alt: "Real photo of two handheld ATP luminometers and a swab, one screen reading PASS 128 RLU", credit: "Photo: Frank2188, Wikimedia Commons (CC BY-SA 4.0)" },
  "Incubator": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/CO2_Incubator_in_Microbiology.jpg/960px-CO2_Incubator_in_Microbiology.jpg", alt: "Real photo of a microbiology incubator with its door open, full of agar plates", credit: "Photo: Ajay Kumar Chaurasiya, Wikimedia Commons (CC BY-SA 4.0)" },
  "Autoclave": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/Laboratory_autoclave.jpg/960px-Laboratory_autoclave.jpg", alt: "Real photo of a benchtop laboratory autoclave with its round door open", credit: "Photo: Nadina Wiórkiewicz, Wikimedia Commons (CC BY-SA 3.0)" },
  "Plate Heat Exchanger (HTST)": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/10/Plate_heat_exchanger_-_dismantled_pic01.jpg/960px-Plate_heat_exchanger_-_dismantled_pic01.jpg", alt: "Real photo of a dismantled plate heat exchanger — the chevron plates that swap the heat", credit: "Photo: RomanM82, Wikimedia Commons (CC BY-SA 4.0) — dismantled plate pack; in a working HTST the plates sit assembled in the frame with a holding tube" },
  "CIP System": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/82/Clean-In-Place_Unit_at_the_World_of_Coca-Cola.jpg/960px-Clean-In-Place_Unit_at_the_World_of_Coca-Cola.jpg", alt: "Real photo of a clean-in-place unit with tanks, pipes and a control panel", credit: "Photo: Mx. Granger, Wikimedia Commons (CC0)" },
  "Moisture Analyser": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Mettler_Toledo_HR73_Halogen_Moisture_Analyzer.jpg/960px-Mettler_Toledo_HR73_Halogen_Moisture_Analyzer.jpg", alt: "Real photo of a halogen moisture analyser with its heater glowing", credit: "Photo: Nick Birse, Wikimedia Commons (CC licence — credit the photographer)" },
  "Viscometer": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Viscometer_Brookfield.jpg/960px-Viscometer_Brookfield.jpg", alt: "Real photo of a Brookfield rotational viscometer on a lab bench", credit: "Photo: Samuele Madini, Wikimedia Commons (CC licence — see the file page)" },
  "Spectrophotometer / Colorimeter": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/721D_visible_spectrophotometer.jpg/960px-721D_visible_spectrophotometer.jpg", alt: "Real photo of a visible spectrophotometer on a lab bench", credit: "Photo: Confidence24, Wikimedia Commons (CC BY-SA 4.0)" },
  "Data Logger / Probe Thermometer": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/Digital_thermometer_in_vegan_bread_%285024088168%29.jpg/960px-Digital_thermometer_in_vegan_bread_%285024088168%29.jpg", alt: "Real photo of a digital probe thermometer in a loaf of bread", credit: "Photo: Veganbaking.net, Wikimedia Commons (CC BY-SA 2.0)" },
  "ELISA / Lateral Flow Kits": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/46/ELISA_Plate_image.jpg/960px-ELISA_Plate_image.jpg", alt: "Real photo of a 96-well ELISA plate with coloured wells", credit: "Photo: Kim.kan, Wikimedia Commons (CC BY-SA 4.0) — ELISA plate; a lateral-flow cassette is not shown" },
  "Magnets & Sieves": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/A_woman_sieving_corn_flour_in_a_metal_sieve.jpg/960px-A_woman_sieving_corn_flour_in_a_metal_sieve.jpg", alt: "Real photo of flour being sieved through a metal sieve", credit: "Photo: Shixart1985, Wikimedia Commons (CC BY 2.0) — sieve in use; the magnet is not shown" },
  "Metal-Detectable Plasters & Knife Register": { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Detektierbares_blaues_Pflaster_Ansicht.jpg/960px-Detektierbares_blaues_Pflaster_Ansicht.jpg", alt: "Real photo of a blue metal-detectable plaster", credit: "Photo: Umkischkel, Wikimedia Commons (CC BY-SA 4.0) — blue detectable plasters; the knife register is the count system, not pictured" },
  "Metal Detector": { src: "https://cdn.ncbi.nlm.nih.gov/pmc/blobs/e3fe/10558841/9173a50c3840/gr3.jpg", alt: "Real photo of a stainless-steel tunnel metal detector on a food line, packaged trays on a conveyor passing through it and an operator in PPE placing trays", credit: "Photo: Payne et al., Heliyon 2023 (CC BY-NC-ND 4.0) — unmodified figure, non-commercial educational use" },
  "X-Ray Inspection": { src: "https://cdn.ncbi.nlm.nih.gov/pmc/blobs/9e6e/10781384/b4deca115956/sensors-24-00161-g006.jpg", alt: "Real photo of a KSM Vision Xspect food X-ray inspection cabinet — stainless steel, with a touchscreen and conveyor", credit: "Photo: Kocon et al., Sensors 2024 (CC BY 4.0)" },
  "Texture Analyser": { src: "https://cdn.ncbi.nlm.nih.gov/pmc/blobs/6220/11876942/aabb8b2ca330/JTXS-56-e70012-g008.jpg", alt: "Figure from a cheese-stretch study: panels B+C show a Stable Micro Systems TA.XTplus texture analyser probe stretching melted mozzarella — a close-up of the probe in use, not the whole bench-top unit", credit: "Photo: Andrigo et al., J. Texture Studies 2025 (CC BY 4.0) — full Figure 2; the analyser in use is in panels B+C" },
  "Gas Analyser (MAP)": { src: "https://cdn.ncbi.nlm.nih.gov/pmc/blobs/cd07/12386293/959467c16bf6/insects-16-00825-g001.jpg", alt: "Figure from a MAP study: panel C shows a WITT OXYBABY 6.0 handheld MAP headspace gas analyser with needle probe, display reading 16.44% O₂ and 0.1% CO₂", credit: "Photo: Zhao et al., Insects 2025 (CC BY 4.0) — full Figure 1; the analyser is panel C" },
  "Environmental Swab Kit": { src: equipSwabKitImg, alt: "Real photo of a sponge-stick environmental sampling kit in a sealed bag — sponge stick, specimen cup and sample labels", credit: "Photo: U.S. EPA (EPA/600/R-21/051) — non-commercial educational use; original context is emergency-response sampling, not a food factory, though the kit is the same type used in food-plant environmental monitoring" },
};

// Equipment photo with a graceful fallback: if a hotlinked source ever
// fails, show a quiet placeholder (keeping the caption and credit) instead
// of a broken-image icon.
function EquipPhoto({ name, what, photo }: { name: string; what: string; photo: { src: string; alt: string; credit: string } }) {
  const [failed, setFailed] = useState(false);
  return (
    <figure className="mt-3">
      {failed ? (
        <div role="img" aria-label={photo.alt} className="flex w-full items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface2)] px-4 text-center text-sm text-[var(--dim)]" style={{ aspectRatio: "16 / 9" }}>
          Photo couldn't load right now — {name}
        </div>
      ) : (
        <img src={photo.src} alt={photo.alt} loading="lazy" onError={() => setFailed(true)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] object-contain" style={{ aspectRatio: "16 / 9" }} />
      )}
      <figcaption className="mt-1.5 text-xs text-[var(--dim)]">Real photo: {name} — used for {what.charAt(0).toLowerCase() + what.slice(1)}. {photo.credit}</figcaption>
    </figure>
  );
}

const ALL_TERMS: GlossaryEntry[] = [...GLOSSARY, ...GLOSSARY_B];

const FIELDS = actionFields<typeof Actions>();

type Tab = "today" | "path" | "practice" | "reference";

// Numbers count up when they change (progress %, lessons done, quiz score).
// Interruptible: a new value restarts the tween from the current shown
// number, never from zero and never making the user wait. Under 400 ms.
function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [shown, setShown] = useState(value);
  const prevRef = useRef(value);
  useEffect(() => {
    const from = prevRef.current; const to = value; prevRef.current = value;
    if (from === to) { setShown(to); return; }
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(to); return; }
    let raf = 0; const start = performance.now(); const dur = 400;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(from + (to - from) * e));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown}{suffix}</>;
}

// Recorded lesson audio (Hannah voice) hosted in the public training repo.
// File name: m<NN>-<slug>-<lesson position>.mp3 — e.g. Module 4 lesson 3 is
// m04-fsms-3.mp3. All 57 recordings (Modules 1–15) are uploaded and were
// re-verified 12 Dec 2026: every file returns 200 audio/mpeg on both hosts
// below. Listen plays ONLY these recordings — there is no browser-voice
// (speechSynthesis) path anywhere in the app. If a load fails, speakLesson
// retries on the second host, then shows a retry error instead of silently
// switching voices.
const AUDIO_SLUGS: Record<number, string> = {
  1: "roles", 2: "gmp", 3: "haccp", 4: "fsms", 5: "micro", 6: "haz",
  7: "eq", 8: "day", 9: "ind", 10: "aud", 11: "npd", 12: "int",
  13: "juiceco", 14: "sajilo", 15: "mkhills",
};

// Same file, two hosts: jsDelivr's CDN first (faster on mobile networks,
// range requests supported), GitHub raw as the automatic retry.
function lessonAudioUrls(mod: Module, lesson: Lesson): string[] {
  const slug = AUDIO_SLUGS[mod.num];
  const idx = mod.lessons.findIndex(l => l.key === lesson.key);
  if (!slug || idx < 0) return [];
  const nn = String(mod.num).padStart(2, "0");
  const file = `audio/m${nn}-${slug}-${idx + 1}.mp3`;
  return [
    `https://cdn.jsdelivr.net/gh/MrAnkit007/qa-qc-interview-training@main/${file}`,
    `https://raw.githubusercontent.com/MrAnkit007/qa-qc-interview-training/main/${file}`,
  ];
}

// Long lesson paragraphs are walls of text — hard for a tired reader. Split
// any paragraph over ~340 chars into sentence-group chunks at render time so
// every block on screen stays short and skimmable.
function splitParas(text: string): string[] {
  if (text.length <= 340) return [text];
  const sentences = text.match(/[^.!?]+[.!?]+["']?\s*/g) ?? [text];
  const out: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if (cur && (cur + s).length > 340) { out.push(cur.trim()); cur = s; }
    else { cur += s; }
  }
  if (cur.trim()) out.push(cur.trim());
  return out.length ? out : [text];
}

// Vertical process flow chart: numbered steps top → bottom with arrows,
// CCP steps flagged with an amber badge. Used in every module and every
// industry playbook so processes are SEEN, not just described.
function FlowChart({ title, steps, embedded = false }: { title: string; steps: FlowStep[]; embedded?: boolean }) {
  const hasCcp = steps.some(s => s.ccp);
  return (
    <div className={embedded ? "border-t border-[var(--border)] pt-3" : "anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"}>
      <p className="font-display text-sm font-bold">{title}</p>
      <ol className="mt-3">
        {steps.map((s, i) => (
          <li key={i}>
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="font-display flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                style={s.ccp
                  ? { background: "var(--amber)", color: "var(--on-accent)" }
                  : { background: "var(--teal-soft)", color: "var(--accent)" }}>{i + 1}</span>
              <div className="min-w-0 flex-1 pb-0.5">
                <p className="text-sm font-bold leading-snug">{s.label}
                  {s.ccp && <span className="ml-2 rounded px-1.5 py-0.5 align-middle text-xs font-bold tracking-wide" style={{ background: "var(--amber)", color: "var(--on-accent)" }}>CCP — CRITICAL STEP</span>}
                </p>
                {s.sub && <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{s.sub}</p>}
              </div>
            </div>
            {i < steps.length - 1 && <div aria-hidden="true" className="ml-[13px] flex h-5 items-center text-[var(--dim)]"><ArrowDown size={16} /></div>}
          </li>
        ))}
      </ol>
      {hasCcp && <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">Steps marked <span className="font-bold" style={{ color: "var(--amber)" }}>CCP</span> are Critical Control Points — the steps where safety is won or lost, with exact limits that are checked while production runs.</p>}
    </div>
  );
}

function VideoEmbed({ id, title }: { id: string; title: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      {!loaded && <div className="video-loading" style={{ aspectRatio: "16 / 9" }}>Loading video…</div>}
      <div className="relative w-full" style={{ paddingTop: "56.25%", display: loaded ? undefined : "none" }}>
        <iframe title={title} src={`https://www.youtube-nocookie.com/embed/${id}`} className="absolute inset-0 h-full w-full" loading="lazy" onLoad={() => setLoaded(true)}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
      </div>
      <p className="bg-[var(--surface)] px-3 py-2 text-xs text-[var(--dim)]">{title}</p>
    </div>
  );
}

// ─── Tap-to-explain glossary terms ──────────────────────────────────────────
// Scans lesson text for glossary terms and renders the FIRST occurrence of
// each term (per lesson, tracked by the shared `seen` set) as a dotted-
// underlined button that opens the plain-English definition panel.
function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
const TERM_LOOKUP = new Map<string, GlossaryEntry>();
for (const g of ALL_TERMS) for (const m of g.match) TERM_LOOKUP.set(m.toLowerCase(), g);
const TERM_REGEX = new RegExp(
  `\\b(${[...TERM_LOOKUP.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp).join("|")})\\b`,
  "gi",
);

function GlossText({ text, seen, onTerm }: { text: string; seen: Set<string>; onTerm: (g: GlossaryEntry) => void }) {
  const parts: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(TERM_REGEX)) {
    const idx = m.index ?? 0;
    const entry = TERM_LOOKUP.get(m[0].toLowerCase());
    if (!entry) continue;
    if (idx > last) parts.push(text.slice(last, idx));
    if (seen.has(entry.term)) {
      parts.push(m[0]);
    } else {
      seen.add(entry.term);
      parts.push(
        <button key={`t${k++}`} type="button" aria-label={`Explain the term: ${entry.term}`} onClick={() => onTerm(entry)}
          className="inline min-h-0 cursor-pointer p-0 align-baseline font-[inherit] text-[inherit] underline decoration-[var(--accent)] decoration-dotted underline-offset-2">
          {m[0]}
        </button>,
      );
    }
    last = idx + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

function GlossaryCard({ g }: { g: GlossaryEntry }) {
  return (
    <article className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h3 className="font-display text-base font-bold">{g.term}{g.full && <span className="ml-2 text-xs font-semibold text-[var(--dim)]">{g.full}</span>}</h3>
      <p className="mt-1.5 text-sm leading-relaxed">{g.plain}</p>
      <p className="mt-2 text-sm leading-relaxed"><span className="font-semibold text-[var(--accent)]">Why it&rsquo;s done: </span>{g.why}</p>
      {g.skip && <p className="mt-1.5 text-sm leading-relaxed"><span className="font-semibold" style={{ color: "var(--amber)" }}>If it&rsquo;s skipped: </span>{g.skip}</p>}
      {g.numbers && <p className="mono mt-2 rounded-xl bg-[var(--surface2)] p-2.5 text-xs leading-relaxed">{g.numbers}</p>}
    </article>
  );
}

function GlossaryView() {
  const [q, setQ] = useState("");
  const sorted = useMemo(() => [...ALL_TERMS].sort((a, b) => a.term.localeCompare(b.term)), []);
  const query = q.trim().toLowerCase();
  const list = sorted.filter(g => !query || `${g.term} ${g.full ?? ""} ${g.plain} ${g.why}`.toLowerCase().includes(query));
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold">Words — plain-English glossary</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">Every technical term in this space, explained in plain English first: what it means, why it is done, what happens if it is skipped, and the numbers where they are known. New to food science? Start here, or tap any underlined word inside a lesson.</p>
      </div>
      <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3">
        <Search size={16} className="text-[var(--dim)]" />
        <input aria-label="Search the glossary" value={q} onChange={e => setQ(e.target.value)} placeholder="Search" className="w-full bg-transparent py-2 text-sm outline-none" />
        {q && <button aria-label="Clear glossary search" onClick={() => setQ("")}><X size={16} /></button>}
      </label>
      <p className="text-xs text-[var(--dim)]">{list.length} of {ALL_TERMS.length} terms</p>
      <div className="space-y-3">
        {list.map(g => <GlossaryCard key={g.term} g={g} />)}
        {list.length === 0 && <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)]">No term matches. Try a shorter word.</p>}
      </div>
    </div>
  );
}

function Quiz({ mod, onDone }: { mod: Module; onDone: (score: number, total: number) => void }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const score = mod.quiz.reduce((s, q, i) => s + (answers[i] === q.answer ? 1 : 0), 0);
  return (
    <div className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div><h3 className="font-display text-base font-bold">Module check — {mod.quiz.length} questions</h3></div>
      <div className="mt-3 space-y-5">
        {mod.quiz.map((q, qi) => (
          <div key={qi}>
            <p className="text-sm font-semibold">{qi + 1}. {q.q}</p>
            <div className="mt-2 space-y-1.5">
              {q.options.map((opt, oi) => {
                const picked = answers[qi] === oi;
                const showState = submitted;
                const isRight = q.answer === oi;
                return (
                  <button key={oi} aria-label={`Option ${oi + 1}: ${opt}`} disabled={submitted}
                    onClick={() => setAnswers(a => ({ ...a, [qi]: oi }))}
                    className="block w-full rounded-lg border px-3 py-2 text-left text-sm"
                    style={{
                      borderColor: showState && isRight ? "var(--accent)" : picked ? "var(--accent)" : "var(--border)",
                      background: showState && isRight ? "var(--teal-soft)" : picked ? "var(--teal-soft)" : "var(--surface)",
                      color: showState && picked && !isRight ? "var(--red)" : "var(--text)",
                    }}>{opt}{showState && isRight ? " ✓" : ""}{showState && picked && !isRight ? " ✗" : ""}</button>
                );
              })}
            </div>
            {submitted && <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">{q.why}</p>}
          </div>
        ))}
      </div>
      {!submitted ? (
        <button aria-label="Submit quiz answers" disabled={Object.keys(answers).length < mod.quiz.length}
          onClick={() => { setSubmitted(true); onDone(score, mod.quiz.length); }}
          className="btn-primary mt-4 w-full">
          {Object.keys(answers).length < mod.quiz.length ? `Answer all ${mod.quiz.length} to submit` : "Submit & see explanations"}
        </button>
      ) : (
        <div className="anim-pulse mt-4 flex items-center justify-between rounded-xl bg-[var(--teal-soft)] px-4 py-3">
          <p className="font-display text-sm font-bold">Score: <CountUp value={score} />/{mod.quiz.length} {score / mod.quiz.length >= 0.8 ? "— interview ready on this module" : "— re-read the lessons and retry"}</p>
          <button aria-label="Retry quiz" onClick={() => { setAnswers({}); setSubmitted(false); }} className="flex items-center gap-1 text-sm font-semibold text-[var(--accent)]"><RotateCcw size={16} /> Retry</button>
        </div>
      )}
    </div>
  );
}

const STAR_SCENARIOS = [
  "Batch out of spec — acidity / Brix / pH",
  "RO water test fail — TDS / pH / hardness",
  "Inspection-light rejects — fill level / foreign matter",
  "Hygiene / CIP issue",
  "Labelling / packing error",
  "My real internship memory (free choice)",
];

type StarBuilderProps = {
  notePrefix?: string; heading?: string; intro?: string; scenarios?: string[];
  savedLabel?: string; ariaLabel?: string;
  placeholders?: { s: string; t: string; a: string; r: string };
};

function StarBuilder({
  notePrefix = "STAR · Geksons",
  heading = "STAR builder — write YOUR story for this plant",
  intro = "Pick a scenario, fill each box from a REAL memory of your Geksons (Feb–Apr 2024) or MK Hills (Sep–Nov 2024) internship — your actual readings, the spec, who you told, what happened. If you have no real memory for a scenario, practise it as a method answer instead and leave this blank. Saved stories also appear under Practice → My STAR notes.",
  scenarios = STAR_SCENARIOS,
  savedLabel = "Your saved Geksons STAR stories",
  ariaLabel = "STAR builder for the Geksons interview",
  placeholders = {
    s: "e.g. During my Geksons internship, a blend read acidity ___ against a spec of ___ by titration…",
    t: "e.g. As the QC intern on shift, I had to verify the result and protect the batch until QA decided…",
    a: "e.g. I re-checked the titration…, re-sampled…, held the blend…, informed…, re-tested at…",
    r: "e.g. The batch was… Since then I always…",
  },
}: StarBuilderProps = {}) {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const [scenario, setScenario] = useState(scenarios[0]!);
  const [s, setS] = useState("");
  const [t, setT] = useState("");
  const [a, setA] = useState("");
  const [r, setR] = useState("");
  const [err, setErr] = useState("");
  // One field at a time — the builder walks Scenario → Situation → Task →
  // Action → Result instead of showing four empty boxes at once.
  const [fieldStep, setFieldStep] = useState(0);
  const FIELD_STEPS = ["Scenario", "Situation", "Task", "Action", "Result + Reflection"];
  const [seconds, setSeconds] = useState<number | null>(null);
  const ivRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (ivRef.current) clearInterval(ivRef.current); }, []);

  const startTimer = () => {
    if (ivRef.current) clearInterval(ivRef.current);
    setSeconds(120);
    ivRef.current = setInterval(() => {
      setSeconds(prev => {
        if (prev === null || prev <= 1) { if (ivRef.current) clearInterval(ivRef.current); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const save = useMutation({
    mutationFn: async (v: { title: string; content: string }) => await api.saveNote(v),
    onSuccess: () => { setS(""); setT(""); setA(""); setR(""); setErr(""); setFieldStep(0); queryClient.invalidateQueries({ queryKey: ["state"] }); },
    onError: (e) => setErr(e instanceof Error ? e.message : "Could not save — try again."),
  });

  const mine = (state.data?.notes ?? []).filter(n => n.title.startsWith(notePrefix));
  const fieldCls = "mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm outline-none";
  const idBase = notePrefix.replace(/[^a-z0-9]+/gi, "-").toLowerCase();

  return (
    <section aria-label={ariaLabel} className="rounded-2xl border-2 p-5" style={{ borderColor: "var(--accent)", background: "var(--surface)" }}>
      <h3 className="font-display text-base font-bold">{heading}</h3>
      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{intro}</p>
      <p className="mono mt-3 text-xs font-semibold">Step {fieldStep + 1} of 5 — {FIELD_STEPS[fieldStep]}</p>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]"><span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${((fieldStep + 1) / 5) * 100}%` }} /></span>
      {fieldStep === 0 && (
        <div>
          <label htmlFor={`${idBase}-scenario`} className="mt-3 block text-sm font-semibold">Scenario</label>
          <select id={`${idBase}-scenario`} aria-label="STAR scenario" value={scenario} onChange={e => setScenario(e.target.value)} className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm">
            {scenarios.map(sc => <option key={sc} value={sc}>{sc}</option>)}
          </select>
        </div>
      )}
      {fieldStep === 1 && (
        <div>
          <label htmlFor={`${idBase}-s`} className="mt-3 block text-sm font-semibold">Situation — where, which batch/product, what you measured (real numbers)</label>
          <textarea id={`${idBase}-s`} aria-label="STAR Situation" value={s} onChange={e => setS(e.target.value)} rows={3} placeholder={placeholders.s} className={fieldCls} />
        </div>
      )}
      {fieldStep === 2 && (
        <div>
          <label htmlFor={`${idBase}-t`} className="mt-3 block text-sm font-semibold">Task — what was YOUR responsibility?</label>
          <textarea id={`${idBase}-t`} aria-label="STAR Task" value={t} onChange={e => setT(e.target.value)} rows={2} placeholder={placeholders.t} className={fieldCls} />
        </div>
      )}
      {fieldStep === 3 && (
        <div>
          <label htmlFor={`${idBase}-a`} className="mt-3 block text-sm font-semibold">Action — what YOU did, step by step (verify → hold → inform → fix under procedure → re-test)</label>
          <textarea id={`${idBase}-a`} aria-label="STAR Action" value={a} onChange={e => setA(e.target.value)} rows={4} placeholder={placeholders.a} className={fieldCls} />
        </div>
      )}
      {fieldStep === 4 && (
        <div>
          <label htmlFor={`${idBase}-r`} className="mt-3 block text-sm font-semibold">Result + Reflection — outcome, and what you do differently now</label>
          <textarea id={`${idBase}-r`} aria-label="STAR Result" value={r} onChange={e => setR(e.target.value)} rows={3} placeholder={placeholders.r} className={fieldCls} />
        </div>
      )}
      {err && <p className="mt-2 text-sm" style={{ color: "var(--red)" }}>{err}</p>}
      <div className="mt-3 flex gap-2">
        {fieldStep > 0 && (
          <button type="button" aria-label="Back to the previous STAR field" onClick={() => setFieldStep(v => v - 1)} className="btn-secondary">
            <ChevronLeft size={16} /> Back
          </button>
        )}
        {fieldStep < 4 ? (
          <button type="button" aria-label={`Next STAR field: ${FIELD_STEPS[fieldStep + 1]}`} onClick={() => setFieldStep(v => v + 1)} className="btn-primary flex-1">
            Next: {FIELD_STEPS[fieldStep + 1]} <ChevronRight size={16} />
          </button>
        ) : (
          <button type="button" aria-label="Save my STAR story" disabled={save.isPending}
            onClick={() => {
              if (!s.trim() || !a.trim()) { setErr("Fill at least Situation and Action — with your real details — before saving."); return; }
              save.mutate({ title: `${notePrefix} — ${scenario}`, content: `Situation: ${s.trim()}\nTask: ${t.trim()}\nAction: ${a.trim()}\nResult: ${r.trim()}` });
            }}
            className="btn-primary flex-1">Save my STAR story</button>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-xl border border-dashed border-[var(--border)] p-3">
        <Timer size={18} className="shrink-0 text-[var(--accent)]" />
        <p className="flex-1 text-sm">{seconds === null ? "Rehearse aloud: pick a saved story, start the timer, tell it in 2 minutes — Situation in 20 seconds, most time on Action." : seconds > 0 ? `Tell your story aloud now — ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} left` : "Time. Check: real numbers? your actions in 'I' verbs? a prevention line at the end?"}</p>
        <button aria-label="Start 2 minute STAR rehearsal timer" onClick={startTimer} className="shrink-0 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-bold text-[var(--on-accent)]">Start 2:00</button>
      </div>

      {mine.length > 0 && (
        <div className="mt-4 space-y-3">
          <p className="font-display text-sm font-bold">{savedLabel} ({mine.length})</p>
          {mine.map(n => (
            <article key={n.id} className="rounded-xl bg-[var(--surface2)] p-3">
              <p className="text-sm font-bold">{n.title.replace(`${notePrefix} — `, "")}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{n.content}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function SimJourney({ completed, onToggle }: {
  completed: Set<string>; onToggle: (key: string, moduleId: string, done: boolean) => void;
}) {
  const [open, setOpen] = useState<number | null>(1);
  const studied = SIM_YEAR.filter(m => completed.has(`simqa-m${m.n}`)).length;
  const listCls = "mt-1.5 space-y-1";
  const itemCls = "flex gap-2 text-sm leading-relaxed";
  return (
    <section aria-label="Training simulation: one year as a QA" className="space-y-3">
      <div className="rounded-2xl border-2 border-dashed p-5" style={{ borderColor: "var(--amber)", background: "var(--surface)" }}>
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}><TriangleAlert size={16} /> Training simulation — mock year, not your history</p>
        <h3 className="font-display mt-1.5 text-lg font-bold leading-snug">1 Year as a QA — simulated journey</h3>
        <p className="mt-2 text-sm leading-relaxed">This is a <strong>fictional</strong> 12-month journey at a juice plant like Geksons (Jackson Nutrition), written so you can feel how a QA role grows — what gets checked, documented and handled month by month, and how responsibility builds. <strong>None of this happened to you.</strong> Your real record stays exactly as it is everywhere in this space: QA internship at Geksons, Feb–Apr 2024 (3 months) and QA internship at MK Hills, Sep–Nov 2024 (3 months) — 6 months total, under FSSAI.</p>
        <p className="mt-2 text-sm leading-relaxed"><strong>How to use it:</strong> study each month to understand the role, then answer interview questions with method — &ldquo;In a QA role I&rsquo;d expect by month six to own changeovers and label checks&rdquo; — never &ldquo;in my first year at Geksons I…&rdquo;. If an interviewer asks directly, say it plainly: &ldquo;My plant experience is two 3-month internships; I&rsquo;ve also trained on a simulated year to understand how the role develops.&rdquo; That honesty is a QA habit, and it protects you at reference check.</p>
        <p className="mono mt-3 text-xs font-semibold">{studied}/12 simulated months studied</p>
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]"><span className="bar-fill block h-full rounded-full" style={{ width: `${(studied / 12) * 100}%`, background: "var(--amber-fill)" }} /></span>
      </div>

      {SIM_YEAR.map(m => {
        const key = `simqa-m${m.n}`;
        const done = completed.has(key);
        const isOpen = open === m.n;
        return (
          <article key={m.n} className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <button aria-label={`Toggle simulated month ${m.n}: ${m.title}`} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : m.n)} className="flex w-full items-start justify-between gap-2 text-left">
              <span className="min-w-0">
                <span className="mono block text-xs font-semibold tracking-wide" style={{ color: "var(--amber)" }}>SIMULATED MONTH {m.n} · {m.phase.toUpperCase()}</span>
                <span className="font-display mt-0.5 block text-base font-bold leading-snug">{m.title}</span>
                <span className="mono mt-0.5 block text-xs font-semibold text-[var(--dim)]">Result: {done ? "Studied" : "Not studied"}</span>
                {!isOpen && <span className="mt-1 block text-xs leading-relaxed text-[var(--dim)]">{m.focus}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {done && <CheckCircle2 size={18} className="text-[var(--accent)]" />}
                <ChevronDown size={18} className="text-[var(--dim)]" style={{ transform: isOpen ? "rotate(180deg)" : undefined }} />
              </span>
            </button>
            {isOpen && (
              <div className="mt-3">
                {splitParas(m.focus).map((p, i) => <p key={i} className="mt-2 text-sm leading-relaxed first:mt-0">{p}</p>)}
                <p className="mt-3 text-xs font-bold text-[var(--accent)]">What the QA does</p>
                <ul className={listCls}>{m.does.map((d, i) => <li key={i} className={itemCls}><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /><span>{d}</span></li>)}</ul>
                <p className="mt-3 text-xs font-bold text-[var(--accent)]">Checks &amp; tests</p>
                <ul className={listCls}>{m.checks.map((c, i) => <li key={i} className={itemCls}><FlaskConical size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /><span>{c}</span></li>)}</ul>
                <p className="mt-3 text-xs font-bold text-[var(--accent)]">Documents &amp; records</p>
                <ul className={listCls}>{m.docs.map((d, i) => <li key={i} className={itemCls}><ClipboardList size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /><span>{d}</span></li>)}</ul>
                <p className="mt-3 text-sm leading-relaxed"><span className="font-semibold">What the QA learns this month: </span>{m.learns}</p>
                <div className="mt-3 rounded-xl border border-dashed p-3" style={{ borderColor: "var(--amber)" }}>
                  <p className="flex items-center gap-1.5 text-xs font-bold" style={{ color: "var(--amber)" }}><TriangleAlert size={16} /> Problem in this simulated month</p>
                  <p className="mt-1 text-sm leading-relaxed">{m.problem}</p>
                  <p className="mt-2 text-sm leading-relaxed"><span className="font-semibold">How it is rectified: </span>{m.fix}</p>
                </div>
                <p className="mt-3 rounded-xl bg-[var(--teal-soft)] p-3 text-sm leading-relaxed"><span className="font-semibold">How responsibility grows: </span>{m.growth}</p>
                <button aria-label={done ? `Mark simulated month ${m.n} as not studied` : `Mark simulated month ${m.n} as studied`}
                  onClick={() => onToggle(key, "juicefactory", !done)}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 font-display text-sm font-bold"
                  style={{ background: done ? "var(--accent)" : "var(--surface2)", color: done ? "var(--on-accent)" : "var(--text)" }}>
                  {done ? <CheckCircle2 size={16} /> : <Circle size={16} />} {done ? "Studied" : "Mark month studied"}
                </button>
              </div>
            )}
          </article>
        );
      })}

      <p className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-sm leading-relaxed text-[var(--dim)]">Reminder: this journey is a training mock. It does not change your CV, your referees&rsquo; record, or how you describe your experience — Geksons Feb–Apr 2024 and MK Hills Sep–Nov 2024, two 3-month QA internships, 6 months total. What it changes is your understanding: after these 12 simulated months you can describe, in detail, what a QA at this plant does in month 1, month 6 and month 12 — and that understanding is what interviews actually test.</p>
    </section>
  );
}

function StoryMonths({ months, prefix, personName, roleLabel, completed, onToggle, moduleId = "juicefactory" }: {
  months: StoryMonth[]; prefix: string; personName: string; roleLabel: string;
  completed: Set<string>; onToggle: (key: string, moduleId: string, done: boolean) => void; moduleId?: string;
}) {
  const [open, setOpen] = useState<number | null>(1);
  const studied = months.filter(m => completed.has(`${prefix}-m${m.n}`)).length;
  return (
    <div className="space-y-3">
      <p className="mono text-xs font-semibold">{studied}/12 months studied — {personName} ({roleLabel})</p>
      <span className="block h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]"><span className="bar-fill block h-full rounded-full" style={{ width: `${(studied / 12) * 100}%`, background: "var(--amber-fill)" }} /></span>
      {months.map(m => {
        const key = `${prefix}-m${m.n}`;
        const done = completed.has(key);
        const isOpen = open === m.n;
        return (
          <article key={m.n} className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <button aria-label={`Toggle ${personName} month ${m.n}: ${m.title}`} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : m.n)} className="flex w-full items-start justify-between gap-2 text-left">
              <span className="min-w-0">
                <span className="mono block text-xs font-semibold tracking-wide" style={{ color: "var(--amber)" }}>FICTIONAL MONTH {m.n} · {m.phase.toUpperCase()}</span>
                <span className="font-display mt-0.5 block text-base font-bold leading-snug">{m.title}</span>
                <span className="mono mt-0.5 block text-xs font-semibold text-[var(--dim)]">Result: {done ? "Studied" : "Not studied"}</span>
                {!isOpen && <span className="mt-1 block text-xs leading-relaxed text-[var(--dim)]">{m.focus.slice(0, 140)}…</span>}
              </span>
              <span className="flex shrink-0 items-center gap-1.5">{done && <CheckCircle2 size={18} className="text-[var(--accent)]" />}<ChevronDown size={18} className="text-[var(--dim)]" style={{ transform: isOpen ? "rotate(180deg)" : undefined }} /></span>
            </button>
            {isOpen && (
              <div className="mt-3">
                <div className="flex gap-2 rounded-xl border border-dashed p-3" style={{ borderColor: "var(--accent)" }}>
                  <Lightbulb size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                  <p className="text-sm leading-relaxed"><span className="font-display text-xs font-bold text-[var(--accent)]">Picture it like this · </span>{m.hook}</p>
                </div>
                {splitParas(m.focus).map((p, i) => <p key={i} className="mt-2 text-sm leading-relaxed">{p}</p>)}

                <p className="mt-4 text-xs font-bold text-[var(--accent)]">A normal day — hour by hour</p>
                <ol className="mt-2 space-y-2">
                  {m.day.map((d, i) => (
                    <li key={i} className="flex gap-3 text-sm leading-relaxed"><span className="mono w-[74px] shrink-0 rounded bg-[var(--surface2)] px-1.5 py-0.5 text-center text-xs font-bold">{d.time}</span><span>{d.what}</span></li>
                  ))}
                </ol>

                <p className="mt-4 text-xs font-bold text-[var(--accent)]">What {personName} does</p>
                <ul className="mt-1.5 space-y-1">{m.does.map((d, i) => <li key={i} className="flex gap-2 text-sm leading-relaxed"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /><span>{d}</span></li>)}</ul>

                <p className="mt-4 text-xs font-bold text-[var(--accent)]">Tools, machines &amp; methods — and how each is calibrated / checked</p>
                <div className="mt-2 space-y-2">
                  {m.tools.map((t, i) => (
                    <div key={i} className="rounded-xl bg-[var(--surface2)] p-3">
                      <p className="text-sm font-bold">{t.name}</p>
                      <p className="mt-1 text-sm leading-relaxed"><span className="font-semibold">What it does: </span>{t.use}</p>
                      <p className="mt-1 text-sm leading-relaxed"><span className="font-semibold">Calibration / check: </span>{t.calibration}</p>
                    </div>
                  ))}
                </div>

                <p className="mt-4 text-xs font-bold text-[var(--accent)]">Words {personName} uses — in plain English</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.terms.map((t, i) => (
                    <span key={i} className="rounded-xl border border-[var(--border)] px-2.5 py-1.5 text-xs leading-relaxed"><span className="font-bold">{t.term}: </span>{t.plain}</span>
                  ))}
                </div>

                <div className="mt-4 rounded-xl border border-dashed p-3" style={{ borderColor: "var(--amber)" }}>
                  <p className="flex items-center gap-1.5 text-xs font-bold" style={{ color: "var(--amber)" }}><TriangleAlert size={16} /> Problem this month — {m.problemTitle}</p>
                  <ol className="mt-2 space-y-1.5">
                    {m.problemSteps.map((s, i) => <li key={i} className="flex gap-2 text-sm leading-relaxed"><span className="font-display flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold" style={{ background: "var(--amber)", color: "var(--on-accent)" }}>{i + 1}</span><span>{s}</span></li>)}
                  </ol>
                  <p className="mt-2 text-sm leading-relaxed"><span className="font-semibold">Result: </span>{m.problemResult}</p>
                </div>

                <p className="mt-3 rounded-xl bg-[var(--teal-soft)] p-3 text-sm leading-relaxed"><span className="font-semibold">How the work grows: </span>{m.growth}</p>
                <button aria-label={done ? `Mark ${personName} month ${m.n} as not studied` : `Mark ${personName} month ${m.n} as studied`}
                  onClick={() => onToggle(key, moduleId, !done)}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 font-display text-sm font-bold"
                  style={{ background: done ? "var(--accent)" : "var(--surface2)", color: done ? "var(--on-accent)" : "var(--text)" }}>
                  {done ? <CheckCircle2 size={16} /> : <Circle size={16} />} {done ? "Studied" : "Mark month studied"}
                </button>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

function CharacterStars({ name, role, stars }: { name: string; role: string; stars: CharStar[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section aria-label={`${name}'s STAR stories — invented examples for learning`} className="space-y-3">
      <div className="rounded-2xl border-2 border-dashed p-5" style={{ borderColor: "var(--amber)", background: "var(--surface)" }}>
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}><TriangleAlert size={16} /> {name}&rsquo;s STAR stories — Invented</p>
        <h3 className="font-display mt-1.5 text-lg font-bold leading-snug">{name} ({role}) — STAR stories to learn from</h3>
        <p className="mt-2 text-sm leading-relaxed">Every story below is tagged <strong>Invented</strong> — a fictional example that shows how a {role} handles it in the real world, with real numbers, real steps and real tools. Learn the method from it. Do not tell it as your own experience in an interview. Your own stories are tagged <strong>Mine</strong> and live in Module 12, Lesson 2 and Module 13, Lesson 4.</p>
      </div>
      {stars.map((st, i) => {
        const isOpen = open === i;
        return (
          <article key={i} className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <button aria-label={`Toggle STAR story: ${st.q}`} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)} className="flex w-full items-start justify-between gap-2 text-left">
              <span className="min-w-0">
                <span className="rounded px-1.5 py-0.5 text-xs font-bold" style={{ background: "var(--amber)", color: "var(--on-accent)" }}>Invented</span>
                <span className="ml-2 text-xs font-bold text-[var(--dim)]">{st.angle}</span>
                <span className="font-display mt-1.5 block text-sm font-bold leading-snug">{st.q}</span>
              </span>
              <ChevronDown size={18} className="shrink-0 text-[var(--dim)]" style={{ transform: isOpen ? "rotate(180deg)" : undefined }} />
            </button>
            {isOpen && (
              <div className="mt-3 space-y-2 text-sm leading-relaxed">
                <p><span className="font-bold">Situation: </span>{st.s}</p>
                <p><span className="font-bold">Task: </span>{st.t}</p>
                <p><span className="font-bold">Action: </span>{st.a}</p>
                <p><span className="font-bold">Result: </span>{st.r}</p>
                <p className="rounded-xl bg-[var(--surface2)] p-3"><span className="font-bold">Why this action is the right one: </span>{st.why}</p>
                <p className="rounded-xl bg-[var(--teal-soft)] p-3"><span className="font-bold">What the interviewer hears: </span>{st.hears}</p>
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}

function FictionalStories({ completed, onToggle }: {
  completed: Set<string>; onToggle: (key: string, moduleId: string, done: boolean) => void;
}) {
  const [who, setWho] = useState<"maya" | "rohan">("maya");
  return (
    <section aria-label="Fictional one-year stories: Maya the QA and Rohan the QC" className="space-y-3">
      <div className="rounded-2xl border-2 border-dashed p-5" style={{ borderColor: "var(--amber)", background: "var(--surface)" }}>
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}><TriangleAlert size={16} /> Fictional training stories — not real people, not your history</p>
        <h3 className="font-display mt-1.5 text-lg font-bold leading-snug">1 Year as a QA — Maya&rsquo;s story &amp; 1 Year as a QC — Rohan&rsquo;s story</h3>
        <p className="mt-2 text-sm leading-relaxed">Maya and Rohan are <strong>invented</strong>. They work for one year at a juice plant like Geksons (Jackson Nutrition) — the same pulp line from your video: pulp in, aloe vera washed, RO water 10,000 L/hr, syrup, blending, homogenisation, pasteurisation at 95°C, PET blowing, rotary filling, inspection light, tilter, dual-head labelling, shrink pack, SCADA CIP between runs.</p>
        <p className="mt-2 text-sm leading-relaxed">Read them to <em>feel</em> the jobs: how a day runs hour by hour, what tools are used and how each tool is calibrated, what words are used and what they mean in plain English, what problems happen and how they are solved step by step. <strong>Never present Maya or Rohan&rsquo;s year as yours.</strong> Your real record is unchanged: Geksons Feb–Apr 2024 + MK Hills Sep–Nov 2024, two 3-month QA internships, 6 months total.</p>
        <p className="mt-2 text-sm leading-relaxed"><strong>Quick difference:</strong> Maya (QA) builds and guards the system — releases, holds, trends, audits. Rohan (QC) tests the actual juice and bottles — Brix, pH, acidity by titration, water TDS / pH / hardness, fill and label checks. QA decides. QC proves.</p>
        <div role="group" aria-label="Choose a story" className="mt-3 grid grid-cols-2 gap-2">
          <button aria-label="Show Maya's QA story" aria-pressed={who === "maya"} onClick={() => setWho("maya")} className="rounded-xl px-3 py-2.5 font-display text-sm font-bold" style={{ background: who === "maya" ? "var(--accent)" : "var(--surface2)", color: who === "maya" ? "var(--on-accent)" : "var(--text)" }}>Maya — QA</button>
          <button aria-label="Show Rohan's QC story" aria-pressed={who === "rohan"} onClick={() => setWho("rohan")} className="rounded-xl px-3 py-2.5 font-display text-sm font-bold" style={{ background: who === "rohan" ? "var(--accent)" : "var(--surface2)", color: who === "rohan" ? "var(--on-accent)" : "var(--text)" }}>Rohan — QC</button>
        </div>
        {who === "maya" ? (
          <p className="mt-3 text-sm leading-relaxed"><strong>Meet Maya:</strong> She starts nervous, shadowing a senior QA and signing nothing. By month 12 she signs line releases, leads audits, and teaches new starters. Follow how her responsibility grows — and how she stays calm when production wants to rush.</p>
        ) : (
          <p className="mt-3 text-sm leading-relaxed"><strong>Meet Rohan:</strong> He starts in the lab, learning to calibrate a pH meter without flooding it and to slow down at the titration endpoint. By month 12 he runs a whole QC shift alone and trains the next starter. Follow his hands: every number he writes moves product forward or holds it back.</p>
        )}
      </div>
      <GeksonsStoryVideoLink personId={who} />
      {who === "maya"
        ? <StoryMonths months={MAYA_QA_STORY} prefix="maya" personName="Maya" roleLabel="QA" completed={completed} onToggle={onToggle} />
        : <StoryMonths months={ROHAN_QC_STORY} prefix="rohan" personName="Rohan" roleLabel="QC" completed={completed} onToggle={onToggle} />}
      {who === "maya"
        ? <CharacterStars name="Maya" role="QA" stars={CHAR_STARS.Maya} />
        : <CharacterStars name="Rohan" role="QC" stars={CHAR_STARS.Rohan} />}
      <p className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-sm leading-relaxed text-[var(--dim)]">Reminder: Maya and Rohan are fictional. Use their stories to learn the methods, the tools, the words and the judgement — then answer interviews from your own real internships, MSc research and lab work, plus method answers: &ldquo;Here is exactly how I would handle that on this line…&rdquo;</p>
    </section>
  );
}

const SAJILO_STAR_SCENARIOS = [
  "Wheat trace found in the chilli oil",
  "Wrong label on a batch",
  "A blend that tastes too salty",
  "A pack seal that leaks",
  "A gluten-free trial that falls apart",
  "My real internship / coursework memory (free choice)",
];

function SajiloStories({ completed, onToggle }: {
  completed: Set<string>; onToggle: (key: string, moduleId: string, done: boolean) => void;
}) {
  const [who, setWho] = useState<"anaya" | "kabir" | "tara">("anaya");
  const tabCls = (active: boolean) => ({
    background: active ? "var(--accent)" : "var(--surface2)",
    color: active ? "var(--on-accent)" : "var(--text)",
  });
  return (
    <section aria-label="Fictional one-year stories at Sajilo: Anaya the QA, Kabir the QC and Tara the Food Technologist" className="space-y-3">
      <div className="rounded-2xl border-2 border-dashed p-5" style={{ borderColor: "var(--amber)", background: "var(--surface)" }}>
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}><TriangleAlert size={16} /> Training simulation — fictional stories, not Ankit&rsquo;s history</p>
        <h3 className="font-display mt-1.5 text-lg font-bold leading-snug">1 Year at a Sajilo-style startup — Anaya (QA), Kabir (QC) &amp; Tara (Food Technologist)</h3>
        <p className="mt-2 text-sm leading-relaxed">Anaya, Kabir and Tara are <strong>invented</strong>. They spend one year at a tiny dry-mix startup like Hamro Sajilo Foods — the real products from this module: Laphing Batter &amp; Dough, Pakoda, Chatamari and Flexi Dough mixes, Chilli Oil, Himalayan Seasoning and Thukpa Soup Base, made in shared production. Sajilo itself has <strong>no QA, QC or technologist team and no advertised jobs</strong> — these stories teach how the work WOULD run at a company this size, so you can talk about it with method and honesty.</p>
        <p className="mt-2 text-sm leading-relaxed">Read them to <em>feel</em> the three jobs: hour-by-hour days, the tools and how each is checked, the plain-English words, and one problem solved step by step every month. <strong>Never present their year as yours.</strong> Your real record is unchanged: MSc Food Science WSU (Nov 2026), Geksons Feb–Apr 2024 + MK Hills Sep–Nov 2024, two 3-month QA internships, 6 months total.</p>
        <p className="mt-2 text-sm leading-relaxed"><strong>Quick difference:</strong> Anaya (QA) builds the system — supplier specs, allergen control in shared production, batch records, label approval. Kabir (QC) checks every real batch — weighing, sieving, blend and chilli-oil sensory, fill weights, seals, labels, retained samples. Tara (Food Technologist) creates — her year is the gluten-free laphing the brand&rsquo;s FAQ says it is working on: bench trials, panels, shelf-life watching, scale-up, costing, and a spec QA/QC can follow.</p>
        <div role="group" aria-label="Choose a Sajilo story" className="mt-3 grid grid-cols-3 gap-2">
          <button aria-label="Show Anaya's QA story" aria-pressed={who === "anaya"} onClick={() => setWho("anaya")} className="min-h-11 rounded-xl px-2 py-2.5 font-display text-[13px] font-bold leading-tight" style={tabCls(who === "anaya")}>Anaya — QA</button>
          <button aria-label="Show Kabir's QC story" aria-pressed={who === "kabir"} onClick={() => setWho("kabir")} className="min-h-11 rounded-xl px-2 py-2.5 font-display text-[13px] font-bold leading-tight" style={tabCls(who === "kabir")}>Kabir — QC</button>
          <button aria-label="Show Tara's Food Technologist story" aria-pressed={who === "tara"} onClick={() => setWho("tara")} className="min-h-11 rounded-xl px-2 py-2.5 font-display text-[13px] font-bold leading-tight" style={tabCls(who === "tara")}>Tara — Food Tech</button>
        </div>
        {who === "anaya" ? (
          <p className="mt-3 text-sm leading-relaxed"><strong>Meet Anaya:</strong> she arrives as the first QA help a two-person brand has ever had — no manual, no department. She builds the small systems in the order a startup needs them: product knowledge, supplier specs, storage, allergen routine, batch records, label approval — and by month 12 she trains others and reads a year of records like a book.</p>
        ) : who === "kabir" ? (
          <p className="mt-3 text-sm leading-relaxed"><strong>Meet Kabir:</strong> he starts by proving a scale tells the truth, and ends running the whole QC day alone. Follow his hands: standard weights, sieves, tasting spoons, fill weights, seals, labels and the retained-sample shelf — every number he writes moves a batch forward or holds it back.</p>
        ) : (
          <p className="mt-3 text-sm leading-relaxed"><strong>Meet Tara:</strong> she takes the hardest sentence on the brand&rsquo;s website — &lsquo;we are working on gluten-free options&rsquo; — and turns it into a year of disciplined bench work: rice and tapioca starch systems, blind panels, shelf-life watching, scale-up, costing, and a spec two other professionals can run without her in the room.</p>
        )}
      </div>
      <SajiloStoryVideoLink personId={who} />
      {who === "anaya"
        ? <StoryMonths months={ANAYA_QA_STORY} prefix="sajilo-qa" personName="Anaya" roleLabel="QA" completed={completed} onToggle={onToggle} moduleId="sajilo" />
        : who === "kabir"
          ? <StoryMonths months={KABIR_QC_STORY} prefix="sajilo-qc" personName="Kabir" roleLabel="QC" completed={completed} onToggle={onToggle} moduleId="sajilo" />
          : <StoryMonths months={TARA_FT_STORY} prefix="sajilo-ft" personName="Tara" roleLabel="Food Technologist" completed={completed} onToggle={onToggle} moduleId="sajilo" />}
      {who === "anaya"
        ? <CharacterStars name="Anaya" role="QA" stars={CHAR_STARS.Anaya} />
        : who === "kabir"
          ? <CharacterStars name="Kabir" role="QC" stars={CHAR_STARS.Kabir} />
          : <CharacterStars name="Tara" role="Food Technologist" stars={CHAR_STARS.Tara} />}
      <p className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-sm leading-relaxed text-[var(--dim)]">Reminder: Anaya, Kabir and Tara are fictional, and Sajilo has no advertised roles — these are training simulations, not Ankit&rsquo;s history and not a vacancy. Ankit&rsquo;s real record stays: Geksons Feb–Apr 2024 and MK Hills Sep–Nov 2024, two 3-month QA internships under FSSAI, 6 months total, plus his MSc Food Science (WSU, Nov 2026) with its gluten-free wrap product-design work. Use the stories to learn the methods — then answer from your own record, plus method answers: &ldquo;Here is exactly how I would handle that in a small dry-mix operation…&rdquo;</p>
    </section>
  );
}

const MKHILLS_STAR_SCENARIOS = [
  "Cookies too soft — a batch that would not snap",
  "Cakes sinking in the middle",
  "Wrong label on a batch",
  "A pack seal that leaks",
  "A batch that tastes too sweet or too salty",
  "My real MK Hills internship memory (free choice)",
];

function MkHillsStories({ completed, onToggle }: {
  completed: Set<string>; onToggle: (key: string, moduleId: string, done: boolean) => void;
}) {
  const [who, setWho] = useState<"meera" | "dev" | "ishita">("meera");
  const tabCls = (active: boolean) => ({
    background: active ? "var(--accent)" : "var(--surface2)",
    color: active ? "var(--on-accent)" : "var(--text)",
  });
  return (
    <section aria-label="Fictional one-year stories at a bakery like MK Hills: Meera the QA, Dev the QC and Ishita the Food Technologist" className="space-y-3">
      <div className="rounded-2xl border-2 border-dashed p-5" style={{ borderColor: "var(--amber)", background: "var(--surface)" }}>
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}><TriangleAlert size={16} /> Training simulation — fictional stories, not real history</p>
        <h3 className="font-display mt-1.5 text-lg font-bold leading-snug">1 Year at a 2tymes-style bakery — Meera (QA), Dev (QC) &amp; Ishita (Food Technologist)</h3>
        <p className="mt-2 text-sm leading-relaxed">Meera, Dev and Ishita are <strong>invented</strong>. They spend one year at a small packaged bakery like MK Hills Food — the real 2tymes range from this module: cookies, slice cakes, finger cakes, cupcakes, donut cakes, Lovify heart-shaped cakes, Milk &amp; Honey Rusk and Chocolate Brownie. The bakery&rsquo;s own process, equipment and temperatures are <strong>not published</strong>, so the stories teach general bakery practice around that real range — how the work would run, so it can be talked about with method and honesty.</p>
        <p className="mt-2 text-sm leading-relaxed">Read them to <em>feel</em> the three jobs: hour-by-hour days, the tools and how each is checked, the plain-English words, and one problem solved step by step every month. <strong>Never present their year as real history.</strong> The real record is unchanged: a 3-month QA internship at MK Hills, Sep–Nov 2024, under FSSAI, plus Geksons Feb–Apr 2024 — six months total — and an MSc in Food Science (WSU, Nov 2026).</p>
        <p className="mt-2 text-sm leading-relaxed"><strong>Quick difference:</strong> Meera (QA) builds the system — supplier specs, incoming flour/sugar/butter checks, hygiene walkarounds, batch records, label approval. Dev (QC) checks every real batch — weighing, snap and taste, pack weights, seals, labels, retained samples, proven scales and timers. Ishita (Food Technologist) creates — her year develops a new cookie concept through bench trials, blind panels, shelf-life watching, scale-up, costing, and a spec QA and QC can follow.</p>
        <div role="group" aria-label="Choose an MK Hills story" className="mt-3 grid grid-cols-3 gap-2">
          <button aria-label="Show Meera's QA story" aria-pressed={who === "meera"} onClick={() => setWho("meera")} className="min-h-11 rounded-xl px-2 py-2.5 font-display text-[13px] font-bold leading-tight" style={tabCls(who === "meera")}>Meera — QA</button>
          <button aria-label="Show Dev's QC story" aria-pressed={who === "dev"} onClick={() => setWho("dev")} className="min-h-11 rounded-xl px-2 py-2.5 font-display text-[13px] font-bold leading-tight" style={tabCls(who === "dev")}>Dev — QC</button>
          <button aria-label="Show Ishita's Food Technologist story" aria-pressed={who === "ishita"} onClick={() => setWho("ishita")} className="min-h-11 rounded-xl px-2 py-2.5 font-display text-[13px] font-bold leading-tight" style={tabCls(who === "ishita")}>Ishita — Food Tech</button>
        </div>
        {who === "meera" ? (
          <p className="mt-3 text-sm leading-relaxed"><strong>Meet Meera:</strong> she arrives to a bakery with good product and thin systems. She builds them in the order a small bakery needs — product knowledge, supplier specs, storage, hygiene walkarounds, batch records, allergen routine, label approval — and by month 12 she runs incidents, drills and training.</p>
        ) : who === "dev" ? (
          <p className="mt-3 text-sm leading-relaxed"><strong>Meet Dev:</strong> he starts by proving a scale tells the truth, and ends owning the whole QC day. Follow his hands: standard weights, sieves, snap tests, cooling gates, pack weights, seals, labels and the retained-sample shelf — every number he writes moves a batch forward or holds it back.</p>
        ) : (
          <p className="mt-3 text-sm leading-relaxed"><strong>Meet Ishita:</strong> she takes a new cookie concept from a one-page brief to a checkable spec — bench trials one change at a time, blind tasting panels, costing against the ₹35 price neighbourhood, shelf-life watching, scale-up, and label wording that promises only what trials proved.</p>
        )}
      </div>
      <MkHillsStoryVideoLink personId={who} />
      {who === "meera"
        ? <StoryMonths months={MEERA_QA_STORY} prefix="mkhills-qa" personName="Meera" roleLabel="QA" completed={completed} onToggle={onToggle} moduleId="mkhills" />
        : who === "dev"
          ? <StoryMonths months={DEV_QC_STORY} prefix="mkhills-qc" personName="Dev" roleLabel="QC" completed={completed} onToggle={onToggle} moduleId="mkhills" />
          : <StoryMonths months={ISHITA_FT_STORY} prefix="mkhills-ft" personName="Ishita" roleLabel="Food Technologist" completed={completed} onToggle={onToggle} moduleId="mkhills" />}
      {who === "meera"
        ? <CharacterStars name="Meera" role="QA" stars={CHAR_STARS.Meera} />
        : who === "dev"
          ? <CharacterStars name="Dev" role="QC" stars={CHAR_STARS.Dev} />
          : <CharacterStars name="Ishita" role="Food Technologist" stars={CHAR_STARS.Ishita} />}
      <p className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-sm leading-relaxed text-[var(--dim)]">Reminder: Meera, Dev and Ishita are fictional, and no food or QA job is advertised at MK Hills — these are training simulations, not real history and not a vacancy. The real record stays: a 3-month QA internship at MK Hills, Sep–Nov 2024, under FSSAI, plus Geksons Feb–Apr 2024, six months total, and an MSc in Food Science (WSU, Nov 2026). Use the stories to learn the methods — then answer from the real record, plus method answers: &ldquo;Here is exactly how I would handle that in a packaged bakery…&rdquo;</p>
    </section>
  );
}

// ─── Coursework panels ──────────────────────────────────────────────────────
// One "From your coursework" panel per module, grounded in Ankit's real WSU
// coursework (see coursework.ts), and one "Priya's coursework" panel per
// module from Priya Chand's WSU coursework (see priya.ts) — this space is
// shared study material for both of them, and Priya's panels are labelled
// hers everywhere so her work is never attributed to Ankit. Panels sit beside
// the lessons and never inside them, so lesson keys, order, quizzes and
// recorded Listen audio are untouched. Plain words first, then an analogy,
// then short tap-to-open chunks (one idea per line), a say-it interview line,
// and a cannot-claim line that keeps the story honest. Every chunk names its
// source file in the content. Priya's panel carries a dashed border and her
// name in the label and say-it line so the two are never confused.
function CourseworkPanelView({ cw, label, sayLabel, dashed }: { cw: CourseModule; label: string; sayLabel: string; dashed?: boolean }) {
  return (
    <section aria-label={cw.title} className={`anim-card rounded-2xl border-2 p-4${dashed ? " border-dashed" : ""}`} style={{ borderColor: "var(--accent)", background: "var(--surface)" }}>
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]"><GraduationCap size={14} /> {label}</p>
      <h3 className="font-display mt-1 text-base font-bold leading-snug">{cw.title}</h3>
      <p className="mt-2 text-sm leading-relaxed"><span className="font-display text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]">In plain words · </span>{cw.plain}</p>
      <div className="mt-3 flex gap-2 rounded-xl border border-dashed p-3" style={{ borderColor: "var(--accent)" }}>
        <Lightbulb size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
        <p className="text-sm leading-relaxed"><span className="font-display text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]">Picture it like this · </span>{cw.analogy}</p>
      </div>
      <div className="mt-3 space-y-2">
        {cw.chunks.map((chunk, i) => (
          <details key={chunk.heading} open={i === 0} className="rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2">
            <summary aria-label={`Coursework chunk: ${chunk.heading}`} className="cursor-pointer text-sm font-bold leading-snug">
              {chunk.tag && (
                <span className="mr-2 rounded-full px-2 py-0.5 text-[11px] font-bold" style={chunk.tag === "Invented" ? { background: "var(--amber-fill)", color: "#FFFFFF" } : chunk.tag === "Co-authored" ? { background: "var(--teal-soft)", color: "var(--accent)", border: "1px solid var(--accent)" } : { background: "var(--accent)", color: "var(--on-accent)" }}>{chunk.tag}</span>
              )}
              {chunk.heading}
            </summary>
            <ul className="mt-2 space-y-1.5">
              {chunk.points.map((point, pi) => (
                <li key={pi} className="flex gap-2 text-sm leading-relaxed"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /><span>{point}</span></li>
              ))}
            </ul>
            <p className="mt-2 text-sm leading-relaxed"><span className="font-semibold text-[var(--accent)]">Why it&rsquo;s done: </span>{chunk.why}</p>
            {chunk.cannot && (
              <p className="mt-2 flex gap-1.5 text-sm leading-relaxed" style={{ color: "var(--amber)" }}><TriangleAlert size={15} className="mt-0.5 shrink-0" /><span>{chunk.cannot}</span></p>
            )}
            <p className="mono mt-2 text-[11px] leading-relaxed text-[var(--dim)]">Source: {chunk.source}</p>
          </details>
        ))}
      </div>
      <div className="mt-3 rounded-xl bg-[var(--teal-soft)] p-3">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]"><Sparkles size={13} /> {sayLabel}</p>
        <p className="mt-1 text-sm leading-relaxed">{cw.sayIt}</p>
      </div>
      <div className="mt-2 rounded-xl border border-dashed p-3" style={{ borderColor: "var(--amber)" }}>
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}><TriangleAlert size={13} /> Keep it honest</p>
        <p className="mt-1 text-sm leading-relaxed">{cw.cannotClaim}</p>
      </div>
    </section>
  );
}

function CourseworkPanel({ modId }: { modId: string }) {
  const cw = COURSEWORK[modId];
  if (!cw) return null;
  return <CourseworkPanelView cw={cw} label="From your coursework" sayLabel="Say it like this" />;
}

function PriyaPanel({ modId }: { modId: string }) {
  const cw = PRIYA_COURSEWORK[modId];
  if (!cw) return null;
  return <CourseworkPanelView cw={cw} label="Priya's coursework — shared study material" sayLabel="Priya can say it like this" dashed />;
}

// ─── Lesson stepper: one lesson, five steps, one fixed action bar ─────────
// The lesson content is unchanged, word for word — only the presentation is
// stepped: 1) In plain words, 2) Picture it like this + diagram, 3) The
// detail, 4) Say it like a 5-year person + Interview trap, 5) Quick check
// (one question, taken from the module quiz). Listen / Mark complete /
// Bookmark live in one fixed bar at the bottom, in the same place on every
// step of every lesson.
const LESSON_STEP_NAMES = ["In plain words", "Picture it like this", "The detail", "Say it like a 5-year person", "Quick check"];

function LessonStepper({ lesson, index, mod, done, onToggle, bookmarks, onBookmark, speakingKey, isPaused, isLoading, listenError, listenSupported, rate, speakLesson, stopSpeech, togglePause, changeRate, onTerm, onClose, onNextLesson }: {
  lesson: Lesson; index: number; mod: Module; done: boolean;
  onToggle: (key: string, moduleId: string, done: boolean) => void;
  bookmarks: Set<string>; onBookmark: (key: string, type: string, on: boolean) => void;
  speakingKey: string | null; isPaused: boolean; isLoading: boolean;
  listenError: string | null; listenSupported: boolean; rate: number;
  speakLesson: (lesson: Lesson, rateOverride?: number) => void; stopSpeech: () => void; togglePause: () => void;
  changeRate: (next: number, lesson: Lesson, isActive: boolean) => void;
  onTerm: (g: GlossaryEntry) => void; onClose: () => void; onNextLesson: (() => void) | null;
}) {
  const [step, setStep] = useState(1);
  const [picked, setPicked] = useState<number | null>(null);
  const [autoDone, setAutoDone] = useState(false);
  const bmKey = `lesson:${lesson.key}`;
  const isActive = speakingKey === lesson.key;
  const seen = new Set<string>();
  const simple = LESSON_SIMPLE[lesson.key];
  const quizQ = mod.quiz.length > 0 ? mod.quiz[Math.min(index, mod.quiz.length - 1)]! : null;
  const stepName = LESSON_STEP_NAMES[step - 1]!;
  const nextName = step < 5 ? LESSON_STEP_NAMES[step]! : null;

  const pick = (oi: number) => {
    if (!quizQ || picked !== null) return;
    setPicked(oi);
    // A correct quick-check answer marks the lesson complete, as the plan
    // promises — the Mark complete button in the fixed bar stays available
    // either way, so a wrong answer never blocks progress.
    if (oi === quizQ.answer && !done && !autoDone) { setAutoDone(true); onToggle(lesson.key, mod.id, true); }
  };

  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <button type="button" aria-label="Back to the lesson list" onClick={onClose} className="btn-text"><ChevronLeft size={18} /> All lessons</button>
      <div className="mt-3 flex items-start justify-between gap-2">
        <h3 className="font-display text-base font-bold leading-snug">{index + 1}. {lesson.title}</h3>
        <span className="mono shrink-0 text-xs text-[var(--dim)]">{lesson.mins} min</span>
      </div>
      <p className="mono mt-3 text-xs font-semibold">Step {step} of 5 — {stepName}</p>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]"><span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${(step / 5) * 100}%` }} /></span>

      {step === 1 && (
        <div>
          {simple ? (
            <p className="mt-3 rounded-xl bg-[var(--surface2)] px-3 py-2 text-sm leading-relaxed"><span className="font-display text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]">In plain words · </span>{simple}</p>
          ) : (
            <p className="mt-3 text-sm leading-relaxed"><GlossText text={lesson.body[0] ?? ""} seen={seen} onTerm={onTerm} /></p>
          )}
        </div>
      )}
      {step === 2 && (
        <div>
          {LESSON_HOOK[lesson.key] && (
            <div className="mt-3 flex gap-2 rounded-xl border border-dashed p-3" style={{ borderColor: "var(--accent)" }}>
              <Lightbulb size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
              <p className="text-sm leading-relaxed"><span className="font-display text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]">Picture it like this · </span>{LESSON_HOOK[lesson.key]}</p>
            </div>
          )}
          {lesson.key === "sajilo-2" && (
            <div className="mt-3 space-y-4">
              <FlowChart title="Dry-mix line — general small-operation practice (Sajilo's own method is not published)" steps={SAJILO_FLOWS.dryMix} />
              <FlowChart title="Chilli oil — general practice (ingredients verified; temperature/time not published)" steps={SAJILO_FLOWS.chilliOil} />
            </div>
          )}
          {lesson.key === "mkhills-3" && (
            <div className="mt-3">
              <FlowChart title="Bakery line — general bakery practice (MK Hills' own method is not published)" steps={MKHILLS_FLOW} />
            </div>
          )}
          {!LESSON_HOOK[lesson.key] && lesson.key !== "sajilo-2" && lesson.key !== "mkhills-3" && (
            <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">No diagram for this lesson — the module flow chart at the top of the Lessons section shows the process.</p>
          )}
        </div>
      )}
      {step === 3 && (
        <div>
          {lesson.body.flatMap(p => splitParas(p)).map((p, i) => <p key={i} className="mt-2 text-sm leading-relaxed"><GlossText text={p} seen={seen} onTerm={onTerm} /></p>)}
          <ul className="mt-3 space-y-1.5">
            {lesson.bullets.map((b, i) => <li key={i} className="flex gap-2 text-sm leading-relaxed"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /><span><GlossText text={b} seen={seen} onTerm={onTerm} /></span></li>)}
          </ul>
        </div>
      )}
      {step === 4 && (
        <div>
          <div className="mt-3 rounded-xl bg-[var(--teal-soft)] p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]"><Sparkles size={13} /> How a 5-year person says it</p>
            <p className="mt-1 text-sm leading-relaxed"><GlossText text={lesson.pro} seen={seen} onTerm={onTerm} /></p>
          </div>
          {lesson.trap && (
            <div className="mt-2 rounded-xl border border-dashed p-3" style={{ borderColor: "var(--amber)" }}>
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}><TriangleAlert size={13} /> Interview trap</p>
              <p className="mt-1 text-sm leading-relaxed"><GlossText text={lesson.trap} seen={seen} onTerm={onTerm} /></p>
            </div>
          )}
        </div>
      )}
      {step === 5 && (
        <div>
          {quizQ ? (
            <div className="mt-3">
              <p className="text-sm font-semibold leading-relaxed">Quick check — {quizQ.q}</p>
              <div className="mt-2 space-y-1.5">
                {quizQ.options.map((opt, oi) => {
                  const isRight = quizQ.answer === oi;
                  const isPicked = picked === oi;
                  return (
                    <button key={oi} type="button" aria-label={`Quick check option ${oi + 1}: ${opt}`} disabled={picked !== null}
                      onClick={() => pick(oi)}
                      className="block w-full rounded-lg border px-3 py-2 text-left text-sm"
                      style={{
                        borderColor: picked !== null && isRight ? "var(--accent)" : isPicked ? "var(--red)" : "var(--border)",
                        background: picked !== null && isRight ? "var(--teal-soft)" : "var(--surface)",
                        color: picked !== null && isPicked && !isRight ? "var(--red)" : "var(--text)",
                      }}>{opt}{picked !== null && isRight ? " ✓" : ""}{picked !== null && isPicked && !isRight ? " ✗" : ""}</button>
                  );
                })}
              </div>
              {picked !== null && (
                <div className="mt-2 rounded-xl bg-[var(--surface2)] p-3">
                  <p className="text-sm leading-relaxed">{picked === quizQ.answer ? "Correct — lesson complete." : "Not quite — the right answer is marked above."}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{quizQ.why}</p>
                  {picked !== quizQ.answer && (
                    <button type="button" aria-label="Try the quick check again" onClick={() => setPicked(null)} className="mt-2 flex items-center gap-1 text-sm font-semibold text-[var(--accent)]"><RotateCcw size={14} /> Try again</button>
                  )}
                </div>
              )}
              {picked === null && <p className="mt-2 text-xs text-[var(--dim)]">One question, from this module&rsquo;s check. A correct answer marks the lesson complete.</p>}
            </div>
          ) : (
            <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">No quick check for this lesson — use Mark complete in the bar below when you have read it.</p>
          )}
        </div>
      )}

      <div className="mt-4 flex gap-2">
        {step > 1 && (
          <button type="button" aria-label={`Back to step ${step - 1}: ${LESSON_STEP_NAMES[step - 2]}`} onClick={() => setStep(v => v - 1)} className="btn-secondary">
            <ChevronLeft size={16} /> Back
          </button>
        )}
        {step < 5 ? (
          <button type="button" aria-label={`Next step: ${nextName}`} onClick={() => setStep(v => v + 1)} className="btn-primary flex-1">
            Next: {nextName} <ChevronRight size={16} />
          </button>
        ) : onNextLesson ? (
          <button type="button" aria-label="Go to the next lesson" onClick={onNextLesson} className="btn-primary flex-1">
            Next lesson <ChevronRight size={16} />
          </button>
        ) : (
          <button type="button" aria-label="Back to the lesson list" onClick={onClose} className="btn-primary flex-1">
            Back to lessons
          </button>
        )}
      </div>

      <div className="sticky bottom-20 z-10 mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 shadow-lg" aria-label={`Lesson actions: ${lesson.title}`}>
        {!listenSupported ? (
          <p className="flex items-center gap-1.5 text-xs text-[var(--dim)]"><Volume2 size={14} /> Listening isn&rsquo;t supported in this browser — try Safari or Chrome.</p>
        ) : !isActive ? (
          <button type="button" aria-label={`Listen to lesson: ${lesson.title}`} onClick={() => speakLesson(lesson)}
            className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 font-display text-xs font-bold text-[var(--on-accent)]">
            <Volume2 size={14} /> Listen
          </button>
        ) : (
          <>
            <span aria-live="polite" className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent)]"><Volume2 size={14} /> {isLoading ? "Loading recording…" : isPaused ? "Paused" : "Playing…"}</span>
            {!isLoading && (
              <button type="button" aria-label={isPaused ? `Resume listening to lesson: ${lesson.title}` : `Pause listening to lesson: ${lesson.title}`} onClick={togglePause}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 font-display text-xs font-bold text-[var(--on-accent)]">
                {isPaused ? <Play size={14} /> : <Pause size={14} />} {isPaused ? "Resume" : "Pause"}
              </button>
            )}
            <button type="button" aria-label={`Stop listening to lesson: ${lesson.title}`} onClick={stopSpeech}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-display text-xs font-bold">
              <Square size={13} /> Stop
            </button>
          </>
        )}
        {listenSupported && !isActive && listenError === lesson.key && (
          <p role="alert" className="flex w-full flex-wrap items-center gap-2 text-xs font-semibold" style={{ color: "var(--red)" }}>
            The recording couldn&rsquo;t load — check your connection, then try again.
            <button type="button" aria-label={`Retry listening to lesson: ${lesson.title}`} onClick={() => speakLesson(lesson)}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-display text-xs font-bold text-[var(--text)]">
              <RotateCcw size={13} /> Retry
            </button>
          </p>
        )}
        {listenSupported && (
          <label className="flex items-center gap-1 text-xs font-semibold text-[var(--dim)]">
            Speed
            <select aria-label={`Reading speed for lesson: ${lesson.title}`} value={rate}
              onChange={e => changeRate(Number(e.target.value), lesson, isActive)}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1 text-xs font-bold text-[var(--text)]">
              <option value={0.8}>0.8×</option>
              <option value={1}>1×</option>
              <option value={1.25}>1.25×</option>
              <option value={1.5}>1.5×</option>
            </select>
          </label>
        )}
        <button type="button" aria-label={done ? `Mark lesson incomplete: ${lesson.title}` : `Mark lesson complete: ${lesson.title}`}
          onClick={() => onToggle(lesson.key, mod.id, !done)}
          className="ml-auto flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-xs font-bold"
          style={{ background: done ? "var(--accent)" : "var(--surface2)", color: done ? "var(--on-accent)" : "var(--text)" }}>
          {done ? <CheckCircle2 size={15} /> : <Circle size={15} />} {done ? "Completed" : "Mark complete"}
        </button>
        <button type="button" aria-label={`Bookmark lesson: ${lesson.title}`} onClick={() => onBookmark(bmKey, "lesson", !bookmarks.has(bmKey))}
          className="flex items-center justify-center rounded-lg bg-[var(--surface2)] px-2.5 py-1.5" style={{ color: bookmarks.has(bmKey) ? "var(--accent)" : "var(--dim)" }}>
          {bookmarks.has(bmKey) ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
        </button>
      </div>
    </article>
  );
}

function ModuleDetail({ mod, completed, onToggle, onQuiz, bookmarks, onBookmark, onJumpTab, initialLessonKey }: {
  mod: Module; completed: Set<string>; onToggle: (key: string, moduleId: string, done: boolean) => void;
  onQuiz: (score: number, total: number) => void; bookmarks: Set<string>; onBookmark: (key: string, type: string, on: boolean) => void;
  onJumpTab: (tab: Tab, sectionId?: string) => void;
  // Deep link from Today Continue / a Learn lesson row: open the module
  // straight into this lesson's stepper instead of the lesson list.
  initialLessonKey?: string | null;
}) {
  const doneCount = mod.lessons.filter(l => completed.has(l.key)).length;
  // Listen plays the recorded MP3 only — no browser voice anywhere. A failed
  // load retries on the second host, then surfaces a retry error.
  const listenSupported = typeof window !== "undefined" && typeof Audio !== "undefined";
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  // Lesson key whose recording failed to load on both hosts.
  const [listenError, setListenError] = useState<string | null>(null);
  const [rate, setRate] = useState(1);
  const [activeTerm, setActiveTerm] = useState<GlossaryEntry | null>(null);
  // Phase 2 sub-nav: Lessons | Stories (company modules only) | STAR builder.
  // Stories and STAR used to sit at the bottom of one endless scroll; they
  // are sections now, so a 9-lesson module never buries its stories.
  const isCompany = mod.id === "juicefactory" || mod.id === "sajilo" || mod.id === "mkhills";
  const [section, setSection] = useState<"lessons" | "stories" | "star">("lessons");
  const [openLessonKey, setOpenLessonKey] = useState<string | null>(initialLessonKey ?? null);
  // A deep link (Today Continue / a lesson row in Learn) opens the module
  // straight into that lesson's stepper.
  useEffect(() => {
    if (initialLessonKey) setOpenLessonKey(initialLessonKey);
  }, [initialLessonKey]);
  const openLessonIdx = mod.lessons.findIndex(l => l.key === openLessonKey);
  const openLesson = openLessonIdx >= 0 ? mod.lessons[openLessonIdx]! : null;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pausedRef = useRef(false);
  const sessionRef = useRef(0);

  const stopAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    // Clear handlers first so stopping never triggers the retry path.
    audio.onended = null;
    audio.onerror = null;
    audio.onplaying = null;
    audio.pause();
  };

  const stopSpeech = () => {
    sessionRef.current += 1;
    pausedRef.current = false;
    stopAudio();
    setSpeakingKey(null);
    setIsPaused(false);
    setIsLoading(false);
  };

  // Play the lesson's recorded MP3. Tries the CDN host first; if that load
  // fails (network drop, host hiccup), retries once on GitHub raw. If both
  // fail, Listen shows a retry error — it never switches to a browser voice.
  const speakLesson = (lesson: Lesson, rateOverride?: number) => {
    if (!listenSupported) return;
    // Starting a lesson always stops whatever is currently playing.
    stopAudio();
    sessionRef.current += 1;
    const session = sessionRef.current;
    const useRate = rateOverride ?? rate;
    const urls = lessonAudioUrls(mod, lesson);
    if (urls.length === 0) { setListenError(lesson.key); return; }
    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;
    pausedRef.current = false;
    setListenError(null);
    setSpeakingKey(lesson.key);
    setIsPaused(false);
    setIsLoading(true);

    const fail = () => {
      if (sessionRef.current !== session) return;
      stopAudio();
      setSpeakingKey(null);
      setIsPaused(false);
      setIsLoading(false);
      setListenError(lesson.key);
    };

    const attempt = (urlIndex: number) => {
      const url = urls[urlIndex];
      if (!url) { fail(); return; }
      let settled = false;
      const retryOrFail = () => {
        if (settled || sessionRef.current !== session || pausedRef.current) return;
        settled = true;
        if (urlIndex + 1 < urls.length) attempt(urlIndex + 1);
        else fail();
      };
      audio.onplaying = () => {
        if (sessionRef.current === session) setIsLoading(false);
      };
      audio.onended = () => {
        if (sessionRef.current === session) {
          setSpeakingKey(null); setIsPaused(false); setIsLoading(false); pausedRef.current = false;
        }
      };
      audio.onerror = retryOrFail;
      audio.preload = "auto";
      audio.src = url;
      audio.playbackRate = useRate;
      audio.play().catch((err: unknown) => {
        // AbortError just means pause/stop interrupted the load — not a
        // failed file, so don't retry for it.
        if (err instanceof DOMException && err.name === "AbortError") return;
        retryOrFail();
      });
    };
    attempt(0);
  };

  const togglePause = () => {
    if (!speakingKey || !audioRef.current) return;
    const audio = audioRef.current;
    if (isPaused) {
      pausedRef.current = false;
      setIsPaused(false);
      audio.play().catch(() => { /* a load failure already surfaced as a retry error */ });
    } else {
      pausedRef.current = true;
      audio.pause();
      setIsPaused(true);
    }
  };

  const changeRate = (next: number, _lesson: Lesson, isActive: boolean) => {
    setRate(next);
    // The recording just speeds up / slows down in place — no restart.
    if (isActive && audioRef.current) audioRef.current.playbackRate = next;
  };

  // Stop playback when the module changes or the learner navigates away
  // (back to the path, another tab, or closes the module).
  useEffect(() => {
    return () => {
      sessionRef.current += 1;
      pausedRef.current = false;
      const audio = audioRef.current;
      if (audio) { audio.onended = null; audio.onerror = null; audio.onplaying = null; audio.pause(); }
    };
  }, [mod.id]);
  return (
    <div className="space-y-6">
      <div>
        <p className="mono text-xs font-semibold tracking-wide text-[var(--accent)]">MODULE {mod.num} · {mod.level.toUpperCase()} · ~{mod.mins} MIN</p>
        <h2 className="font-display mt-1 text-2xl font-bold leading-tight">{mod.title}</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">{mod.sub}</p>
        <p className="mt-2 text-xs font-semibold">{doneCount}/{mod.lessons.length} lessons complete</p>
      </div>

      <ModuleExplainerVideo modId={mod.id} modNum={mod.num} modTitle={mod.title} />

      {mod.id === "juicefactory" && <GeksonsWatchStories />}
      {mod.id === "sajilo" && <SajiloWatchStories />}
      {mod.id === "mkhills" && <MkHillsWatchStories />}

      <div className="sticky top-0 z-20 -mx-4 bg-[var(--bg)] px-4 py-2 sm:-mx-6 sm:px-6" role="tablist" aria-label="Module sections">
        <div className="flex gap-2">
          <button type="button" role="tab" aria-selected={section === "lessons"} onClick={() => setSection("lessons")}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 font-display text-sm font-bold"
            style={{ background: section === "lessons" ? "var(--accent)" : "var(--surface)", color: section === "lessons" ? "var(--on-accent)" : "var(--text)", border: "1px solid var(--border)" }}>
            <BookOpen size={16} /> Lessons
          </button>
          {isCompany && (
            <button type="button" role="tab" aria-selected={section === "stories"} onClick={() => setSection("stories")}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 font-display text-sm font-bold"
              style={{ background: section === "stories" ? "var(--accent)" : "var(--surface)", color: section === "stories" ? "var(--on-accent)" : "var(--text)", border: "1px solid var(--border)" }}>
              <CalendarRange size={16} /> Stories
            </button>
          )}
          <button type="button" role="tab" aria-selected={section === "star"} onClick={() => setSection("star")}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 font-display text-sm font-bold"
            style={{ background: section === "star" ? "var(--accent)" : "var(--surface)", color: section === "star" ? "var(--on-accent)" : "var(--text)", border: "1px solid var(--border)" }}>
            <ClipboardList size={16} /> STAR builder
          </button>
        </div>
      </div>

      {section === "lessons" && (
        <div className="space-y-4">
          {MODULE_PLAIN[mod.id] && (
            <div className="rounded-2xl border-2 border-dashed p-4" style={{ borderColor: "var(--accent)", background: "var(--teal-soft)" }}>
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]"><BookOpen size={13} /> Start here — this module in plain English</p>
              <p className="mt-1.5 text-sm leading-relaxed">{MODULE_PLAIN[mod.id]}</p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">New to food science? Read this first, then the lessons. Each lesson opens with an &ldquo;In plain words&rdquo; line, and any underlined word in a lesson can be tapped for a plain-English explanation. The full glossary lives under Reference → Words.</p>
            </div>
          )}

          <CourseworkPanel modId={mod.id} />

          <PriyaPanel modId={mod.id} />

          {MODULE_FLOW[mod.id] && <FlowChart title={MODULE_FLOW[mod.id]!.title} steps={MODULE_FLOW[mod.id]!.steps} />}

          {mod.id === "juicefactory" && (
            <figure>
              <img src={factoryLineImg} alt="Illustration of a juice production line: storage tanks and a pasteuriser feeding a conveyor of filled juice bottles" className="w-full rounded-2xl border border-[var(--border)]" loading="lazy" />
              <figcaption className="mt-1.5 text-xs text-[var(--dim)]">The shape of the line: tanks and pasteuriser first, bottles on the conveyor last. The step-by-step flow chart above names every stage in the video&rsquo;s order.</figcaption>
            </figure>
          )}

          <VideoEmbed id={mod.videoId} title={mod.videoTitle} />
          <a href={mod.watchUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-[var(--accent)]"><Play size={13} /> Watch on YouTube if the embed is blocked</a>
          {mod.extraVideos && mod.extraVideos.length > 0 && (
            <div className="space-y-3">
              <p className="font-display text-sm font-bold">More video for this module</p>
              {mod.extraVideos.map(v => <VideoEmbed key={v.id} id={v.id} title={v.title} />)}
            </div>
          )}

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="font-display text-sm font-bold">Numbers to know cold</p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {mod.numbers.map(n => (
                <div key={n.label} className="rounded-xl bg-[var(--surface2)] p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">{n.label}</p>
                  <p className="mono mt-0.5 text-lg font-bold">{n.value}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--dim)]">{n.note}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-[var(--dim)]">Typical teaching values — the site's validated HACCP plan always rules on the day.</p>
          </div>

          {mod.id === "equipment" && (
            <div className="rounded-2xl border-2 p-4" style={{ borderColor: "var(--accent)", background: "var(--surface)" }}>
              <p className="font-display text-sm font-bold">Opens in Reference → Kit</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">The {EQUIPMENT.length} instruments live once, in the Kit section — this module teaches how to talk about them, so they are not listed twice.</p>
              <button type="button" aria-label="Open the Kit in Reference" onClick={() => onJumpTab("reference", "ref-kit")}
                className="mt-3 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-display text-sm font-bold text-[var(--on-accent)]">Open Kit →</button>
            </div>
          )}
          {mod.id === "industries" && (
            <div className="rounded-2xl border-2 p-4" style={{ borderColor: "var(--accent)", background: "var(--surface)" }}>
              <p className="font-display text-sm font-bold">Opens in Reference → Sectors</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">The 8 industry playbooks live once, in the Sectors section — this module teaches two of them in depth, so they are not written twice.</p>
              <button type="button" aria-label="Open Sectors in Reference" onClick={() => onJumpTab("reference", "ref-sectors")}
                className="mt-3 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-display text-sm font-bold text-[var(--on-accent)]">Open Sectors →</button>
            </div>
          )}
          {mod.id === "interview" && (
            <div className="rounded-2xl border-2 p-4" style={{ borderColor: "var(--accent)", background: "var(--surface)" }}>
              <p className="font-display text-sm font-bold">Opens in Practice → War Room</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">The flashcards and interview Q&As live once, in the War Room — this module teaches the interview method, so the drills are not kept twice.</p>
              <button type="button" aria-label="Open the War Room in Practice" onClick={() => onJumpTab("practice")}
                className="mt-3 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-display text-sm font-bold text-[var(--on-accent)]">Open War Room →</button>
            </div>
          )}

          {openLesson ? (
            <LessonStepper
              lesson={openLesson} index={openLessonIdx} mod={mod}
              done={completed.has(openLesson.key)}
              onToggle={onToggle} bookmarks={bookmarks} onBookmark={onBookmark}
              speakingKey={speakingKey} isPaused={isPaused} isLoading={isLoading} listenError={listenError} listenSupported={listenSupported} rate={rate}
              speakLesson={speakLesson} stopSpeech={stopSpeech} togglePause={togglePause} changeRate={changeRate}
              onTerm={setActiveTerm}
              onClose={() => setOpenLessonKey(null)}
              onNextLesson={openLessonIdx + 1 < mod.lessons.length ? () => setOpenLessonKey(mod.lessons[openLessonIdx + 1]!.key) : null}
            />
          ) : (
            <div className="space-y-2">
              {mod.lessons.map((lesson, li) => {
                const done = completed.has(lesson.key);
                return (
                  <button key={lesson.key} type="button" aria-label={`Open lesson ${li + 1}: ${lesson.title}`} onClick={() => setOpenLessonKey(lesson.key)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left">
                    <span className="font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold"
                      style={{ background: done ? "var(--accent)" : "var(--surface2)", color: done ? "var(--on-accent)" : "var(--text)" }}>
                      {done ? <CheckCircle2 size={18} /> : li + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-display block text-[15px] font-bold leading-snug">{lesson.title}</span>
                      <span className="mt-0.5 block text-xs text-[var(--dim)]">{lesson.mins} min · 5 steps</span>
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-[var(--dim)]" />
                  </button>
                );
              })}
            </div>
          )}

          <Quiz mod={mod} onDone={onQuiz} />
        </div>
      )}

      {section === "stories" && isCompany && (
        <div className="space-y-4">
          {mod.id === "juicefactory" && <SimJourney completed={completed} onToggle={onToggle} />}
          {mod.id === "juicefactory" && <FictionalStories completed={completed} onToggle={onToggle} />}
          {mod.id === "sajilo" && <SajiloStories completed={completed} onToggle={onToggle} />}
          {mod.id === "mkhills" && <MkHillsStories completed={completed} onToggle={onToggle} />}
        </div>
      )}

      {section === "star" && (
        <div className="space-y-4">
          {mod.id === "juicefactory" && <StarBuilder />}
          {mod.id === "sajilo" && (
            <StarBuilder
              notePrefix="STAR · Sajilo"
              heading="STAR builder — your Sajilo answers, built on YOUR real record"
              intro="You have never worked at Sajilo — so these stories are built differently. For the internship/coursework scenario, fill the boxes from a REAL memory (Geksons Feb–Apr 2024, MK Hills Sep–Nov 2024, or your MSc product-design work). For the Sajilo scenarios, write the METHOD version: exactly how you would handle it in a small dry-mix operation, step by step — that is what a founder interviewing you wants to hear. Saved stories also appear under Practice → My STAR notes."
              scenarios={SAJILO_STAR_SCENARIOS}
              savedLabel="Your saved Sajilo STAR stories"
              ariaLabel="STAR builder for Sajilo scenarios"
              placeholders={{
                s: "e.g. In my Food Product Design project I developed a gluten-free wrap; when an early trial tore, the readings/observations were… (or: the method version — 'If a wheat trace were found in the chilli oil, the situation I would establish first is…')",
                t: "e.g. My responsibility was to verify the result and protect the batch until the decision-maker decided…",
                a: "e.g. I re-checked…, held…, informed…, fixed only under the agreed procedure…, re-checked and recorded…",
                r: "e.g. The outcome was… What I carry into a QA/QC role from it is…",
              }}
            />
          )}
          {mod.id === "mkhills" && (
            <StarBuilder
              notePrefix="STAR · MK Hills"
              heading="STAR builder — your MK Hills story, from YOUR memory"
              intro="Fill the boxes from a REAL memory of the MK Hills internship (Sep–Nov 2024) — the product, what you checked, who you told, what happened. If a scenario never happened to you there, write the METHOD version instead ('Here is exactly how I would handle it in a packaged bakery…') and never present it as a memory. The real record is a 3-month QA internship under FSSAI; saved stories also appear under Practice → My STAR notes."
              scenarios={MKHILLS_STAR_SCENARIOS}
              savedLabel="Your saved MK Hills STAR stories"
              ariaLabel="STAR builder for MK Hills scenarios"
              placeholders={{
                s: "e.g. During the MK Hills internship (Sep–Nov 2024), a batch of ___ showed ___ when I checked ___… (or the method version: 'If cookies came out too soft, the situation I would establish first is…')",
                t: "e.g. As the QA intern, my responsibility was to verify the check and flag it to my supervisor before packing…",
                a: "e.g. I re-checked…, held the batch…, informed…, followed the agreed procedure…, re-checked and recorded…",
                r: "e.g. The outcome was… What I carry into a bakery QA/QC role from it is…",
              }}
            />
          )}
          {!isCompany && (
            <div className="rounded-2xl border-2 p-4" style={{ borderColor: "var(--accent)", background: "var(--surface)" }}>
              <p className="font-display text-sm font-bold">Your STAR stories live in one place</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">This module has no company-specific STAR builder. Write and keep your STAR stories in My STAR notes — the same place the Module 13–15 builders draw on. Module 12, Lesson 2 shows the exact STAR template.</p>
              <button type="button" aria-label="Open My STAR notes" onClick={() => onJumpTab("practice", "star-notes")}
                className="mt-3 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-display text-sm font-bold text-[var(--on-accent)]">Open My STAR notes →</button>
            </div>
          )}
        </div>
      )}

      {activeTerm && (
        <>
        <div aria-hidden="true" className="focus-dim fixed inset-0 z-20" onClick={() => setActiveTerm(null)} />
        <div className="fixed inset-x-0 bottom-safe-offset-20 z-30 px-4" role="dialog" aria-modal="false" aria-label={`Plain-English explanation: ${activeTerm.term}`}>
          <div className="mx-auto max-w-3xl rounded-2xl border-2 p-5 shadow-xl" style={{ borderColor: "var(--accent)", background: "var(--surface)" }}>
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-base font-bold">{activeTerm.term}{activeTerm.full && <span className="ml-2 text-xs font-semibold text-[var(--dim)]">{activeTerm.full}</span>}</h3>
              <button aria-label={`Close explanation of ${activeTerm.term}`} onClick={() => setActiveTerm(null)} className="flex shrink-0 items-center justify-center rounded-lg bg-[var(--surface2)] px-2.5 text-[var(--dim)]"><X size={16} /></button>
            </div>
            <div className="mt-1 max-h-[45vh] space-y-2 overflow-y-auto">
              <p className="text-sm leading-relaxed">{activeTerm.plain}</p>
              <p className="text-sm leading-relaxed"><span className="font-semibold text-[var(--accent)]">Why it&rsquo;s done: </span>{activeTerm.why}</p>
              {activeTerm.skip && <p className="text-sm leading-relaxed"><span className="font-semibold" style={{ color: "var(--amber)" }}>If it&rsquo;s skipped: </span>{activeTerm.skip}</p>}
              {activeTerm.numbers && <p className="mono rounded-xl bg-[var(--surface2)] p-2.5 text-xs leading-relaxed">{activeTerm.numbers}</p>}
            </div>
          </div>
        </div>
        </>
      )}
    </div>
  );
}

// ─── Phase 1 structure: Today / Learn stages / shared company row ─────────
// Five Duolingo-style stages for the Learn path. Order and lesson counts are
// fixed by the plan; nothing is deleted, only grouped.
const STAGES = [
  { id: "foundations", name: "Foundations", nums: [1, 2] },
  { id: "core", name: "Core", nums: [3, 4, 5, 6] },
  { id: "practical", name: "Practical", nums: [7, 8, 9] },
  { id: "interview", name: "Interview", nums: [10, 11, 12] },
  { id: "deepdives", name: "Company Deep-Dives", nums: [13, 14, 15] },
];

// Filled progress ring for the Today tab. Fills only from real lesson keys
// (doneLessons), so story-month progress can never inflate it.
function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const pct = total ? done / total : 0;
  return (
    <div className="relative h-20 w-20 shrink-0" role="img" aria-label={`${done} of ${total} lessons done`}>
      <svg width="80" height="80" viewBox="0 0 80 80" aria-hidden="true" className="absolute inset-0 -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" stroke="var(--surface2)" strokeWidth="7" />
        <circle cx="40" cy="40" r={r} fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round"
          className="ring-fill" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-base font-bold"><CountUp value={Math.round(pct * 100)} suffix="%" /></span>
    </div>
  );
}

// One compact company row, shared by Today and Learn. Replaces the three
// long spotlight cards — one line per company, the detail stays in the module.
// The header keeps the §8 framing: training, not job leads.
function CompanyRow({ completed, onOpen }: {
  completed: Set<string>; onOpen: (moduleId: string, lessonKey?: string) => void;
}) {
  const companies = [
    { id: "juicefactory", name: "Geksons", line: "Juice plant — from your video" },
    { id: "sajilo", name: "Sajilo Foods", line: "Dry-mix startup" },
    { id: "mkhills", name: "MK Hills", line: "2tymes bakery — your internship" },
  ];
  return (
    <section aria-label="Company training" className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <p className="font-display text-sm font-bold">Company training</p>
      <p className="mt-0.5 text-xs text-[var(--dim)]">Interview prep on real companies — training, not job leads.</p>
      {/* Mobile: one full-width row per company (name + line + count on the
          left, Start on the right) — three narrow columns squeezed the text
          and buttons at phone width. Three columns return on wider screens. */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {companies.map(c => {
          const mod = MODULES.find(m => m.id === c.id)!;
          const done = mod.lessons.filter(l => completed.has(l.key)).length;
          const label = done === 0 ? "Start" : done === mod.lessons.length ? "Review" : "Continue";
          return (
            <div key={c.id} className="flex items-center gap-3 rounded-xl bg-[var(--surface2)] p-3.5 sm:flex-col sm:items-stretch">
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold leading-tight">{c.name}</p>
                <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">{c.line}</p>
                <p className="mono mt-1.5 text-[11px] font-semibold">{done}/{mod.lessons.length} lessons</p>
              </div>
              <button aria-label={`${label} ${c.name} training`} onClick={() => onOpen(c.id)}
                className="min-h-11 shrink-0 rounded-lg bg-[var(--accent)] px-5 py-2 font-display text-sm font-bold text-[var(--on-accent)] sm:mt-2 sm:w-full sm:px-2 sm:text-xs">
                {label}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// Today's number drill: one number from the strip, rotating daily by
// day-of-year, with a tap-to-reveal answer. No new facts — the answers come
// from the module numbers and lesson text (see DAILY_DRILLS in data.ts).
function DailyDrill() {
  const [revealed, setRevealed] = useState(false);
  const now = new Date();
  const dayOfYear = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000);
  const drill = DAILY_DRILLS[dayOfYear % DAILY_DRILLS.length]!;
  useEffect(() => { setRevealed(false); }, [dayOfYear]);
  return (
    <section aria-label="Today's number drill" className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <button aria-label={`Today's number drill: ${drill.v}, ${drill.l}. ${revealed ? "Hide the answer" : "Tap to reveal why"}`} aria-expanded={revealed}
        onClick={() => setRevealed(r => !r)} className="block w-full text-left">
        <p className="font-display flex items-center gap-2 text-sm font-bold"><Lightbulb size={16} className="text-[var(--accent)]" /> Today&rsquo;s number</p>
        <p className="mt-2"><span className="mono text-xl font-bold">{drill.v}</span> <span className="text-sm text-[var(--dim)]">{drill.l}</span></p>
        <p className="mt-1 text-sm font-semibold">{drill.q}</p>
        {revealed ? (
          <p className="mt-2 rounded-xl bg-[var(--teal-soft)] p-3 text-sm leading-relaxed">{drill.a}</p>
        ) : (
          <p className="mt-2 text-xs font-semibold text-[var(--accent)]">Tap to reveal why</p>
        )}
      </button>
    </section>
  );
}

// The Learn path: 15 modules grouped into 5 collapsible stages. Only the
// current stage is expanded by default; finished stages show a filled check.
// Lesson titles are visible inside the open stage, one line each, checked
// when done. Tapping a lesson opens its module at that lesson.
function StageList({ completed, bestQuiz, openStageId, onToggleStage, onOpen }: {
  completed: Set<string>; bestQuiz: Map<string, number>;
  openStageId: string | null; onToggleStage: (id: string) => void;
  onOpen: (moduleId: string, lessonKey?: string) => void;
}) {
  return (
    <div className="space-y-3">
      {STAGES.map(st => {
        const mods = MODULES.filter(m => st.nums.includes(m.num));
        const total = mods.reduce((s, m) => s + m.lessons.length, 0);
        const done = mods.reduce((s, m) => s + m.lessons.filter(l => completed.has(l.key)).length, 0);
        const isOpen = openStageId === st.id;
        const finished = total > 0 && done === total;
        return (
          <section key={st.id} aria-label={`Stage: ${st.name}`} className="anim-card overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            <button aria-label={`${isOpen ? "Collapse" : "Expand"} stage ${st.name}: ${mods.length} modules, ${total} lessons, ${done} done`} aria-expanded={isOpen}
              onClick={() => onToggleStage(st.id)} className="flex w-full items-center gap-3 p-5 text-left">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{ background: finished ? "var(--accent)" : "var(--surface2)", color: finished ? "var(--on-accent)" : "var(--text)" }}>
                {finished ? <CheckCircle2 size={18} /> : <span className="font-display text-sm font-bold">{st.name[0]}</span>}
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-display block text-base font-bold leading-snug">{st.name}</span>
                <span className="mt-0.5 block text-xs text-[var(--dim)]">{mods.length} modules · {total} lessons · {done} done</span>
              </span>
              <ChevronDown size={18} className="shrink-0 text-[var(--dim)]" style={{ transform: isOpen ? "rotate(180deg)" : undefined }} />
            </button>
            {isOpen && (
              <div className="space-y-3 border-t border-[var(--border)] p-4">
                {mods.map(mod => {
                  const mDone = mod.lessons.filter(l => completed.has(l.key)).length;
                  const pct = Math.round((mDone / mod.lessons.length) * 100);
                  const best = bestQuiz.get(mod.id);
                  return (
                    <article key={mod.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                      <button aria-label={`Open module ${mod.num}: ${mod.title}`} onClick={() => onOpen(mod.id)} className="block w-full select-none text-left">
                        <span className="flex items-start gap-3">
                          <span className="font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold"
                            style={{ background: pct === 100 ? "var(--accent)" : "var(--surface2)", color: pct === 100 ? "var(--on-accent)" : "var(--text)" }}>{pct === 100 ? <CheckCircle2 size={18} /> : mod.num}</span>
                          <span className="min-w-0 flex-1">
                            <span className="font-display block break-words text-base font-bold leading-snug">{mod.title}</span>
                            <span className="mt-0.5 block break-words text-xs leading-relaxed text-[var(--dim)]">{mod.sub}</span>
                            <span className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--dim)]">
                              <span>{mod.lessons.length} lessons · ~{mod.mins} min</span>
                              <span className="rounded bg-[var(--teal-soft)] px-1.5 py-0.5 text-[var(--accent)]">{mod.level}</span>
                              {best !== undefined && <span className="rounded bg-[var(--surface2)] px-1.5 py-0.5">Best quiz {Math.round(best * 100)}%</span>}
                              <span>{mDone}/{mod.lessons.length} done</span>
                            </span>
                            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]"><span className="bar-fill block h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} /></span>
                          </span>
                        </span>
                      </button>
                      <ul className="mt-3 space-y-0.5 border-t border-[var(--border)] pt-2">
                        {mod.lessons.map((l, i) => {
                          const lDone = completed.has(l.key);
                          return (
                            <li key={l.key}>
                              <button aria-label={`${lDone ? "Review" : "Open"} lesson ${i + 1}: ${l.title}`} onClick={() => onOpen(mod.id, l.key)}
                                className="flex w-full items-start gap-2 rounded-lg px-1 py-1.5 text-left text-sm">
                                {lDone ? <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" /> : <Circle size={15} className="mt-0.5 shrink-0 text-[var(--dim)]" />}
                                <span className="min-w-0 flex-1 break-words leading-snug">{i + 1}. {l.title}</span>
                                <span className="mono shrink-0 pt-0.5 text-[11px] text-[var(--dim)]">{l.mins} min</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

// ─── Mock Interview Panel ─────────────────────────────────────────────────
// Fictional panel: two invented interviewers, six invented candidates from
// Modules 13–15 (Tara and Ishita are NOT in this round). One role at a
// time, one candidate at a time, one question at a time. The scorecard
// fills in as answers are heard; scores are revealed only after a
// candidate's six answers have all been heard. Winner is a fictional
// simulated selection for learning — not a hiring decision.
function MockInterviewPanel() {
  const [roleId, setRoleId] = useState<"qa" | "qc" | null>(null);
  const [candIdx, setCandIdx] = useState(0);
  const [qIdx, setQIdx] = useState(0);
  const [showScore, setShowScore] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  // Questions heard per candidate, keyed "role:candidate" — this is what
  // fills the scorecard in as the user goes.
  const [heard, setHeard] = useState<Record<string, number>>({});
  const role: PanelRole | null = MOCK_PANEL.roles.find(r => r.id === roleId) ?? null;
  const candidate: PanelCandidate | null = role ? role.candidates[candIdx]! : null;
  const heardKey = (r: string, c: string) => `${r}:${c}`;
  const heardCount = (c: PanelCandidate) => (role ? heard[heardKey(role.id, c.id)] ?? 0 : 0);
  const allHeard = role ? role.candidates.every(c => heardCount(c) >= PANEL_QUESTIONS.length) : false;
  const winner = role ? role.candidates.find(c => c.id === role.winnerId)! : null;
  const ranked = role ? [...role.candidates].sort((a, b) => panelTotal(b) - panelTotal(a)) : [];

  const scrollToPanelCard = (id: string) => {
    window.setTimeout(() => { document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
  };
  const pickRole = (id: "qa" | "qc") => {
    setRoleId(id); setCandIdx(0); setQIdx(0); setShowScore(false); setShowResults(false); setBreakdownOpen(false);
  };
  const pickCandidate = (i: number) => { setCandIdx(i); setQIdx(0); setShowScore(false); setShowResults(false); };
  const nextQuestion = () => {
    if (!role || !candidate) return;
    setHeard(h => ({ ...h, [heardKey(role.id, candidate.id)]: Math.max(h[heardKey(role.id, candidate.id)] ?? 0, qIdx + 1) }));
    if (qIdx < PANEL_QUESTIONS.length - 1) setQIdx(qIdx + 1);
    else { setShowScore(true); scrollToPanelCard("mock-panel-scorecard"); }
  };
  const nextCandidate = () => {
    if (!role) return;
    if (candIdx < role.candidates.length - 1) pickCandidate(candIdx + 1);
    else if (allHeard) { setShowResults(true); scrollToPanelCard("mock-panel-results"); }
    else { setShowScore(false); setQIdx(0); }
  };

  return (
    <section aria-label="Mock Interview Panel — fictional training simulation" className="space-y-3">
      <div className="rounded-2xl border-2 border-dashed p-5" style={{ borderColor: "var(--amber)", background: "var(--surface)" }}>
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}><TriangleAlert size={16} /> Fictional training simulation — invented interviewers and candidates</p>
        <h3 className="font-display mt-1.5 text-lg font-bold leading-snug">Mock Interview Panel — The Interviewers</h3>
        <p className="mt-2 text-sm leading-relaxed">Two fictional interviewers ask the same six questions to three fictional candidates each, and score every answer openly. Watch how the same question lands differently — then steal the winning techniques for your own interviews. <strong>Nothing here is real:</strong> the interviewers and the candidates are invented, the winner is a teaching example, not a hiring decision, and none of it is your history. Your real record stays: MSc Food Science WSU (Nov 2026), Geksons Feb–Apr 2024 + MK Hills Sep–Nov 2024, two 3-month QA internships, 6 months total.</p>
        <p className="mt-2 text-sm leading-relaxed"><strong>How it works:</strong> pick a role, then a candidate. One question at a time — read the answer aloud in about 2 minutes, then tap Next. Your scorecard fills in as you go, and each candidate&rsquo;s scores appear once you have heard all six of their answers. Food Technologists Tara and Ishita are not in this round.</p>
        <div className="mt-3 rounded-xl bg-[var(--surface2)] p-3">
          <p className="font-display text-xs font-bold">The scoring rubric — the same for everyone, out of 50</p>
          <ul className="mt-2 space-y-1">
            {PANEL_CRITERIA.map(c => (
              <li key={c.name} className="flex gap-2 text-sm leading-relaxed"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /><span><span className="font-semibold">{c.name} (1–10): </span>{c.plain}</span></li>
            ))}
          </ul>
          <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">A candidate who gives numbers and a follow-up scores higher than a vague one. Every score below has one line showing its working.</p>
        </div>
      </div>

      {!role ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {MOCK_PANEL.roles.map(r => (
            <button key={r.id} type="button" aria-label={`Start the ${r.title}`}
              onClick={() => pickRole(r.id)}
              className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-left">
              <p className="flex items-center gap-2 font-display text-base font-bold"><Target size={18} className="shrink-0 text-[var(--accent)]" />{r.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed"><span className="font-semibold">{r.interviewer.name}</span> — {r.interviewer.role}</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{r.candidates.map(c => c.name).join(" · ")} — the same six questions, scored openly.</p>
              <p className="mt-2 text-sm font-bold text-[var(--accent)]">Start this interview →</p>
            </button>
          ))}
        </div>
      ) : showResults && winner ? (
        <div className="space-y-3">
          <article id="mock-panel-results" className="anim-card scroll-mt-24 rounded-2xl border-2 p-5" style={{ borderColor: "var(--accent)", background: "var(--surface)" }}>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--accent)]"><Sparkles size={14} /> {role.title} — final results · fictional simulated selection</p>
            <h4 className="font-display mt-1.5 text-lg font-bold leading-snug">{winner.name} is the panel&rsquo;s pick for the {role.id === "qa" ? "QA" : "QC"} role</h4>
            <p className="mono mt-1 text-sm font-bold">{panelTotal(winner)}/50</p>
            <div className="mt-3 space-y-1.5">
              {role.winnerReason.map((line, i) => <p key={i} className="flex gap-2 text-sm leading-relaxed"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /><span>{line}</span></p>)}
            </div>
            <div className="mt-3 space-y-2">
              {ranked.map((c, i) => (
                <div key={c.id} className="flex items-center gap-3 rounded-xl bg-[var(--surface2)] px-3 py-2">
                  <span className="font-display flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold" style={{ background: i === 0 ? "var(--accent)" : "var(--surface)", color: i === 0 ? "var(--on-accent)" : "var(--text)" }}>{i + 1}</span>
                  <span className="min-w-0 flex-1 text-sm font-bold">{c.name} <span className="font-normal text-[var(--dim)]">— {c.company}</span></span>
                  <span className="mono text-sm font-bold">{panelTotal(c)}/50</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">This is a fictional simulated selection for learning: invented characters, not real applicants. The winner is a teaching example, not a hiring decision.</p>
          </article>

          <article className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--accent)]"><Lightbulb size={16} /> What you can steal from the winner</p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">Three techniques from {winner.name}&rsquo;s answers, phrased for your real record.</p>
            <div className="mt-3 space-y-3">
              {role.steal.map((s, i) => (
                <div key={i} className="rounded-xl bg-[var(--teal-soft)] p-3">
                  <p className="font-display text-sm font-bold">{i + 1}. {s.title}</p>
                  <p className="mt-1 text-sm leading-relaxed">{s.text}</p>
                </div>
              ))}
            </div>
          </article>

          <article className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <button type="button" aria-label="Toggle the per-question breakdown" aria-expanded={breakdownOpen} onClick={() => setBreakdownOpen(o => !o)} className="flex w-full items-start justify-between gap-2 text-left">
              <span className="min-w-0">
                <span className="font-display block text-base font-bold leading-snug">Per-question breakdown — what the interviewer heard</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-[var(--dim)]">One line per candidate per question. Tap to {breakdownOpen ? "hide" : "expand"}.</span>
              </span>
              <ChevronDown size={18} className="shrink-0 text-[var(--dim)]" style={{ transform: breakdownOpen ? "rotate(180deg)" : undefined }} />
            </button>
            {breakdownOpen && (
              <div className="mt-3 space-y-4">
                {PANEL_QUESTIONS.map((q, qi) => (
                  <div key={qi}>
                    <p className="text-sm font-bold leading-snug">{qi + 1}. {q.full}</p>
                    <ul className="mt-1.5 space-y-1.5">
                      {role.candidates.map(c => (
                        <li key={c.id} className="flex gap-2 text-sm leading-relaxed"><span className="shrink-0 font-semibold">{c.name}:</span><span>{c.answers[qi]!.judge}</span></li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </article>

          <div className="flex gap-2">
            <button type="button" aria-label="Hear another candidate in this role" onClick={() => { setShowResults(false); setShowScore(false); setQIdx(0); }} className="btn-secondary flex-1">Back to candidates</button>
            <button type="button" aria-label="Choose the other interview" onClick={() => setRoleId(null)} className="btn-primary flex-1">The other interview</button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-base font-bold">{role.title} — {role.interviewer.name}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-[var(--dim)]">{role.interviewer.role}</p>
              </div>
              <button type="button" aria-label="Choose a different interview" onClick={() => setRoleId(null)} className="btn-text shrink-0">Switch role</button>
            </div>
            <p className="mt-2 text-sm leading-relaxed">{role.interviewer.intro}</p>
            <div role="group" aria-label="Choose a candidate" className="mt-3 grid grid-cols-3 gap-2">
              {role.candidates.map((c, i) => {
                const hc = heardCount(c);
                const revealed = hc >= PANEL_QUESTIONS.length;
                return (
                  <button key={c.id} type="button" aria-label={`Interview ${c.name}, ${c.company}`} aria-pressed={candIdx === i} onClick={() => pickCandidate(i)}
                    className="rounded-xl px-2 py-2.5 font-display text-sm font-bold"
                    style={{ background: candIdx === i ? "var(--accent)" : "var(--surface2)", color: candIdx === i ? "var(--on-accent)" : "var(--text)" }}>
                    {c.name}
                    <span className="mt-0.5 block text-[11px] font-semibold opacity-80">{revealed ? `Score ${panelTotal(c)}/50` : `${hc}/6 heard`}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {candidate && !showScore ? (
            <article className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="mono text-xs font-semibold">QUESTION {qIdx + 1} OF {PANEL_QUESTIONS.length} · {candidate.name} ({candidate.company})</p>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]"><span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${((qIdx + 1) / PANEL_QUESTIONS.length) * 100}%` }} /></span>
              <h4 className="font-display mt-3 text-base font-bold leading-snug">{PANEL_QUESTIONS[qIdx]!.full}</h4>
              <p className="mt-0.5 text-xs text-[var(--dim)]">{PANEL_QUESTIONS[qIdx]!.short} · read the answer aloud in about 2 minutes</p>
              <div className="mt-3 space-y-2">
                {candidate.answers[qIdx]!.text.map((p, i) => <p key={i} className="text-sm leading-relaxed">{p}</p>)}
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-[var(--border)] p-3">
                <Timer size={18} className="shrink-0 text-[var(--accent)]" />
                <p className="flex-1 text-sm leading-relaxed">Read it aloud, then tap Next. The interviewer&rsquo;s note appears below.</p>
              </div>
              <p className="mt-3 rounded-xl bg-[var(--surface2)] p-3 text-sm leading-relaxed"><span className="font-semibold">Interviewer&rsquo;s note: </span>{candidate.answers[qIdx]!.judge}</p>
              <div className="mt-4 flex gap-2">
                {qIdx > 0 && (
                  <button type="button" aria-label="Back to the previous question" onClick={() => setQIdx(qIdx - 1)} className="btn-secondary">
                    <ChevronLeft size={16} /> Back
                  </button>
                )}
                <button type="button" aria-label={qIdx < PANEL_QUESTIONS.length - 1 ? `Next question: ${PANEL_QUESTIONS[qIdx + 1]!.short}` : `See ${candidate.name}'s scorecard`} onClick={nextQuestion} className="btn-primary flex-1">
                  {qIdx < PANEL_QUESTIONS.length - 1 ? <>Next question <ChevronRight size={16} /></> : <>See scorecard <ChevronRight size={16} /></>}
                </button>
              </div>
            </article>
          ) : candidate ? (
            <article id="mock-panel-scorecard" className="anim-card scroll-mt-24 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--accent)]"><ClipboardList size={16} /> Scorecard — {candidate.name} ({candidate.company})</p>
              <p className="mt-2 flex items-baseline gap-2"><span className="mono text-2xl font-bold">{panelTotal(candidate)}/50</span><span className="text-sm text-[var(--dim)]">across the five criteria</span></p>
              <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]"><span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${(panelTotal(candidate) / 50) * 100}%` }} /></span>
              <ul className="mt-3 space-y-2">
                {candidate.scores.map(s => (
                  <li key={s.criterion} className="rounded-xl bg-[var(--surface2)] p-3">
                    <p className="flex items-center justify-between gap-2 text-sm"><span className="font-bold">{s.criterion}</span><span className="mono font-bold">{s.score}/10</span></p>
                    <p className="mt-0.5 text-sm leading-relaxed text-[var(--dim)]">{s.why}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">Working shown: {candidate.scores.map(s => s.score).join(" + ")} = {panelTotal(candidate)} out of 50.</p>
              <div className="mt-4">
                <p className="font-display text-sm font-bold">What {candidate.name} did well — and what to improve next time</p>
                <ul className="mt-2 space-y-1.5">
                  {candidate.suggestions.map((s, i) => <li key={i} className="flex gap-2 text-sm leading-relaxed"><Lightbulb size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /><span>{s}</span></li>)}
                </ul>
              </div>
              <div className="mt-4 flex gap-2">
                <button type="button" aria-label={`Hear ${candidate.name}'s answers again`} onClick={() => { setShowScore(false); setQIdx(0); }} className="btn-secondary flex-1">Re-hear answers</button>
                {allHeard ? (
                  <button type="button" aria-label="See the final results for this interview" onClick={() => { setShowResults(true); scrollToPanelCard("mock-panel-results"); }} className="btn-primary flex-1">See results <ChevronRight size={16} /></button>
                ) : (
                  <button type="button" aria-label={candIdx < role.candidates.length - 1 ? `Next candidate: ${role.candidates[candIdx + 1]!.name}` : "Back to candidates — one candidate still to hear"} onClick={nextCandidate} className="btn-primary flex-1">
                    {candIdx < role.candidates.length - 1 ? <>Next: {role.candidates[candIdx + 1]!.name} <ChevronRight size={16} /></> : "Back to candidates"}
                  </button>
                )}
              </div>
              {!allHeard && (
                <p className="mt-2 text-xs text-center text-[var(--dim)]">{role.candidates.filter(c => heardCount(c) < PANEL_QUESTIONS.length).map(c => c.name).join(", ")} still to hear before the final results open.</p>
              )}
            </article>
          ) : null}

          <p className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-sm leading-relaxed text-[var(--dim)]">Reminder: {role.interviewer.name} and {role.candidates.map(c => c.name).join(", ")} are fictional. Use their answers to learn the method, the numbers and the judgement — then answer interviews from your own real internships, MSc research and lab work.</p>
        </div>
      )}
    </section>
  );
}

type ThemeMode = "auto" | "light" | "dark";

export function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const v = window.localStorage.getItem("fq-theme");
      return v === "light" || v === "dark" ? v : "auto";
    } catch { return "auto"; }
  });
  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", themeMode);
    try { window.localStorage.setItem("fq-theme", themeMode); } catch { /* storage unavailable — theme just won't persist */ }
  }, [themeMode]);
  const [tab, setTab] = useState<Tab>("today");
  const [openModule, setOpenModule] = useState<string | null>(null);
  // Deep link into a module: Today Continue / a Learn lesson row opens the
  // module straight into this lesson's stepper (via ModuleDetail's
  // initialLessonKey). Cleared whenever the module closes.
  const [focusLesson, setFocusLesson] = useState<string | null>(null);
  // Stage the learner picked. Null = follow the current stage automatically;
  // "__none" = all stages collapsed.
  const [openStageId, setOpenStageId] = useState<string | null>(null);
  const [sectorSearch, setSectorSearch] = useState("");
  const [howDismissed, setHowDismissed] = useState<boolean>(() => {
    try { return window.localStorage.getItem("fq-how-dismissed") === "1"; } catch { return false; }
  });
  const [equipSearch, setEquipSearch] = useState("");
  const [equipCat, setEquipCat] = useState("All");
  const [qaCat, setQaCat] = useState("All");
  const [openQA, setOpenQA] = useState<number | null>(null);
  const [flashIdx, setFlashIdx] = useState(0);
  const [flashFlip, setFlashFlip] = useState(false);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteError, setNoteError] = useState("");
  const [timer, setTimer] = useState<number | null>(null);
  const queryClient = useQueryClient();

  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const completed = useMemo(() => new Set(state.data?.completedLessons ?? []), [state.data]);
  const bookmarks = useMemo(() => new Set(state.data?.bookmarks ?? []), [state.data]);
  const totalLessons = MODULES.reduce((s, m) => s + m.lessons.length, 0);
  const lessonKeys = useMemo(() => new Set(MODULES.flatMap(m => m.lessons.map(l => l.key))), []);
  const doneLessons = useMemo(() => [...completed].filter(k => lessonKeys.has(k)).length, [completed, lessonKeys]);
  const bestQuiz = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of state.data?.quizAttempts ?? []) {
      const pct = a.total ? a.score / a.total : 0;
      if (pct > (map.get(a.moduleId) ?? -1)) map.set(a.moduleId, pct);
    }
    return map;
  }, [state.data]);

  // ── Today tab: next lesson, hours left, streak, current stage ──────────
  // Next lesson in path order — what the Today Continue button targets.
  const nextLesson = useMemo(() => {
    for (const m of MODULES) {
      for (let i = 0; i < m.lessons.length; i++) {
        if (!completed.has(m.lessons[i]!.key)) return { mod: m, lesson: m.lessons[i]!, index: i };
      }
    }
    return null;
  }, [completed]);

  // Hours left: remaining lesson minutes plus the video/quiz time of any
  // module not yet finished (module mins minus its lesson mins). Starts at
  // ~23 hours (1,370 min) and reaches zero only when all 57 lessons are done.
  const remainingMins = useMemo(() => MODULES.reduce((sum, m) => {
    const undone = m.lessons.filter(l => !completed.has(l.key));
    if (undone.length === 0) return sum;
    const lessonMins = undone.reduce((s, l) => s + l.mins, 0);
    const overhead = Math.max(0, m.mins - m.lessons.reduce((s, l) => s + l.mins, 0));
    return sum + lessonMins + overhead;
  }, 0), [completed]);
  const hoursLeft = remainingMins <= 0 ? "path complete"
    : remainingMins < 60 ? `about ${remainingMins} min left`
    : (() => { const h = Math.round(remainingMins / 60); return h === 1 ? "about 1 hour left" : `about ${h} hours left`; })();

  // Streak: consecutive days (local dates) with at least one lesson
  // completed, from the server-side completion timestamps. Story-month
  // progress is not a lesson key, so it can never inflate this either.
  const toLocalDay = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const streak = useMemo(() => {
    const at = state.data?.completedAt ?? {};
    const days = new Set(Object.entries(at).filter(([k]) => lessonKeys.has(k)).map(([, iso]) => toLocalDay(new Date(iso))));
    if (days.size === 0) return 0;
    const cursor = new Date();
    if (!days.has(toLocalDay(cursor))) cursor.setDate(cursor.getDate() - 1);
    let n = 0;
    while (days.has(toLocalDay(cursor))) { n++; cursor.setDate(cursor.getDate() - 1); }
    return n;
  }, [state.data, lessonKeys]);
  const streakDoneToday = useMemo(() => {
    const at = state.data?.completedAt ?? {};
    const today = toLocalDay(new Date());
    return Object.entries(at).some(([k, iso]) => lessonKeys.has(k) && toLocalDay(new Date(iso)) === today);
  }, [state.data, lessonKeys]);

  // Current stage = first stage with an incomplete lesson. The open stage
  // follows it until the learner picks a stage themselves.
  const currentStageId = useMemo(() => {
    for (const st of STAGES) {
      const mods = MODULES.filter(m => st.nums.includes(m.num));
      if (mods.some(m => m.lessons.some(l => !completed.has(l.key)))) return st.id;
    }
    return STAGES[STAGES.length - 1]!.id;
  }, [completed]);
  const effectiveOpenStage = openStageId === "__none" ? null : (openStageId ?? currentStageId);

  const openModuleAt = (moduleId: string, lessonKey?: string) => {
    setFocusLesson(lessonKey ?? null);
    setOpenModule(moduleId);
  };
  const closeModule = () => { setOpenModule(null); setFocusLesson(null); };
  const jumpToTab = (t: Tab, sectionId?: string) => {
    setTab(t);
    closeModule();
    if (sectionId) window.setTimeout(() => { document.getElementById(sectionId)?.scrollIntoView(); }, 60);
  };
  const scrollToSection = (id: string) => { document.getElementById(id)?.scrollIntoView(); };
  const dismissHow = () => {
    setHowDismissed(true);
    try { window.localStorage.setItem("fq-how-dismissed", "1"); } catch { /* card just shows again next visit */ }
  };

  const toggleLesson = useMutation({
    mutationFn: async (v: { key: string; moduleId: string; done: boolean }) => await api.toggleLesson({ lessonKey: v.key, moduleId: v.moduleId, completed: v.done }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["state"] }),
  });
  const saveQuiz = useMutation({
    mutationFn: async (v: { moduleId: string; score: number; total: number }) => await api.saveQuiz(v),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["state"] }),
  });
  const toggleBm = useMutation({
    mutationFn: async (v: { key: string; type: string; on: boolean }) => await api.toggleBookmark({ itemKey: v.key, itemType: v.type, bookmarked: v.on }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["state"] }),
  });
  const saveNote = useMutation({
    mutationFn: async (v: { title: string; content: string }) => await api.saveNote(v),
    onSuccess: () => { setNoteTitle(""); setNoteBody(""); setNoteError(""); queryClient.invalidateQueries({ queryKey: ["state"] }); },
    onError: (e) => setNoteError(e instanceof Error ? e.message : "Could not save — try again."),
  });
  const deleteNote = useMutation({
    mutationFn: async (id: number) => await api.deleteNote({ id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["state"] }),
  });

  const activeModule = MODULES.find(m => m.id === openModule) ?? null;
  const cats = ["All", ...Array.from(new Set(EQUIPMENT.map(e => e.cat)))];
  const equipFiltered = EQUIPMENT.filter(e => (equipCat === "All" || e.cat === equipCat) && (e.name + e.what + e.usedIn).toLowerCase().includes(equipSearch.toLowerCase()));
  const sectorFiltered = INDUSTRIES.filter(ind => {
    const q = sectorSearch.trim().toLowerCase();
    return !q || `${ind.name} ${ind.hazards} ${ind.ccps} ${ind.quality} ${ind.kit} ${ind.day}`.toLowerCase().includes(q);
  });
  const qaCats = ["All", ...Array.from(new Set(INTERVIEW_QA.map(q => q.cat)))];
  const qaFiltered = INTERVIEW_QA.filter(q => qaCat === "All" || q.cat === qaCat);
  const flash = INTERVIEW_QA[flashIdx % INTERVIEW_QA.length];

  const startTimer = () => {
    setTimer(120);
    const iv = setInterval(() => {
      setTimer(t => {
        if (t === null || t <= 1) { clearInterval(iv); return 0; }
        return t - 1;
      });
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      {/* pt-16: the shell's translucent title bar overlays the top of the
          webview on phones, so the first row (theme toggle) needs real
          clearance below it — pt-6 left it half hidden under the header. */}
      <main className="mx-auto w-full max-w-3xl px-4 pb-28 pt-16 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
          <span className="text-xs font-semibold text-[var(--dim)]" id="theme-label">Theme</span>
          <div role="group" aria-labelledby="theme-label" className="flex overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface)]">
            {([
              { id: "light" as ThemeMode, label: "Light", icon: Sun },
              { id: "dark" as ThemeMode, label: "Dark", icon: Moon },
              { id: "auto" as ThemeMode, label: "Auto", icon: Monitor },
            ]).map(o => (
              <button key={o.id} aria-label={`Theme: ${o.label}`} aria-pressed={themeMode === o.id} onClick={() => setThemeMode(o.id)}
                className="flex min-h-11 items-center gap-1.5 px-3.5 py-2 text-xs font-bold"
                style={{ background: themeMode === o.id ? "var(--accent)" : "transparent", color: themeMode === o.id ? "var(--on-accent)" : "var(--dim)" }}>
                <o.icon size={16} /> {o.label}
              </button>
            ))}
          </div>
        </div>
        {activeModule ? (
          <div className="anim-forward" key={activeModule.id}>
            <button aria-label="Back to learning path" onClick={closeModule} className="btn-text mb-3"><ChevronLeft size={18} /> Learning path</button>
            <ModuleDetail mod={activeModule} completed={completed}
              onToggle={(key, moduleId, done) => toggleLesson.mutate({ key, moduleId, done })}
              onQuiz={(score, total) => saveQuiz.mutate({ moduleId: activeModule.id, score, total })}
              bookmarks={bookmarks} onBookmark={(key, type, on) => toggleBm.mutate({ key, type, on })}
              onJumpTab={jumpToTab} initialLessonKey={focusLesson} />
          </div>
        ) : tab === "today" ? (
          <div className="space-y-6">
            <section aria-label="Today">
              <p className="text-xs font-bold tracking-wide text-[var(--accent)]">INTERVIEW TRAINING · QA / QC / FOOD TECH / FOOD SAFETY</p>
              <h1 className="font-display mt-1 text-2xl font-bold leading-tight">Sound like you&rsquo;ve run the line for five years.</h1>
            </section>

            <div className="flex items-center gap-4">
              <ProgressRing done={doneLessons} total={totalLessons} />
              <div className="min-w-0 text-sm leading-relaxed">
                <p className="font-display font-bold"><CountUp value={doneLessons} /> of {totalLessons} lessons · {hoursLeft}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[var(--dim)]">
                  <Flame size={15} className="shrink-0 text-[var(--accent)]" />
                  {streak > 0
                    ? streakDoneToday
                      ? `Streak: ${streak} day${streak === 1 ? "" : "s"} — nice work today`
                      : `Streak: ${streak} day${streak === 1 ? "" : "s"} — one lesson today keeps it alive`
                    : "No streak yet — finish a lesson today to start one"}
                </p>
              </div>
            </div>

            {nextLesson ? (
              <button aria-label={`Continue with module ${nextLesson.mod.num}, lesson ${nextLesson.index + 1}: ${nextLesson.lesson.title}`}
                onClick={() => openModuleAt(nextLesson.mod.id, nextLesson.lesson.key)}
                className="btn-primary w-full">
                Continue: Module {nextLesson.mod.num}, Lesson {nextLesson.index + 1} — {nextLesson.lesson.title}
              </button>
            ) : (
              <button aria-label="Path complete — practise flashcards and interview questions" onClick={() => setTab("practice")}
                className="btn-primary w-full">
                Path complete — practise in Practice
              </button>
            )}

            <DailyDrill />
            <CompanyRow completed={completed} onOpen={openModuleAt} />

            <section aria-label="Mock Interview Panel" className="anim-card rounded-2xl border-2 p-5" style={{ borderColor: "var(--accent)", background: "var(--surface)" }}>
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--accent)]"><Target size={16} /> New — Practice</p>
              <h2 className="font-display mt-1.5 text-base font-bold leading-snug">Mock Interview Panel — The Interviewers</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">Two fictional interviewers, six fictional candidates from Modules 13–15, the same six questions each — scored openly out of 50, with a winner and three techniques to steal for your own interviews.</p>
              <button aria-label="Open the Mock Interview Panel in Practice" onClick={() => jumpToTab("practice", "mock-panel")} className="btn-primary mt-3 w-full">Open the panel →</button>
            </section>

            {!howDismissed && (
              <section aria-label="How this works" className="anim-card rounded-2xl border border-dashed border-[var(--border)] p-5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-base font-bold">How this works</h2>
                  <button aria-label="Close how this works" onClick={dismissHow} className="flex shrink-0 items-center justify-center rounded-lg bg-[var(--surface2)] px-2 py-1 text-[var(--dim)]"><X size={16} /></button>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{MODULES.length} modules, 25+ embedded factory &amp; training videos, the numbers, the equipment and the exact phrasing — built on your MSc and internships, never on invented history. New to food science? Every module opens with a plain-English version and a step-by-step flow chart, each lesson starts &ldquo;In plain words&rdquo; plus a &ldquo;Picture it like this&rdquo; analogy, underlined words tap open simple explanations, and Reference → Words is a full plain-English glossary.</p>
              </section>
            )}
          </div>
        ) : tab === "path" ? (
          <div className="space-y-6">
            <CompanyRow completed={completed} onOpen={openModuleAt} />
            <div>
              <h2 className="font-display text-2xl font-bold">Learn — the path</h2>
              <p className="mt-1 text-sm text-[var(--dim)]">Five stages, in order. Your current stage is open — tap any stage to open it, tap a lesson to start it.</p>
            </div>
            <StageList completed={completed} bestQuiz={bestQuiz}
              openStageId={effectiveOpenStage}
              onToggleStage={(id) => setOpenStageId(effectiveOpenStage === id ? "__none" : id)}
              onOpen={openModuleAt} />
            <p className="px-1 text-xs leading-relaxed text-[var(--dim)]">Built for Australian roles: FSANZ Food Standards Code, SQF / BRCGS / FSSC 22000, Coles &amp; Woolworths expectations. Your job search can stay vegetarian-friendly — Module 9 still teaches meat &amp; seafood literacy because interviewers test breadth.</p>
          </div>
        ) : tab === "reference" ? (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold">Reference</h2>
              <p className="mt-1 text-sm text-[var(--dim)]">Look it up, don&rsquo;t memorise it — equipment, industry playbooks and the plain-English glossary.</p>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Jump to a reference section">
              <button aria-label="Jump to Kit" onClick={() => scrollToSection("ref-kit")} className="btn-secondary">Kit</button>
              <button aria-label="Jump to Sectors" onClick={() => scrollToSection("ref-sectors")} className="btn-secondary">Sectors</button>
              <button aria-label="Jump to Priya's reference" onClick={() => scrollToSection("ref-priya")} className="btn-secondary">Priya&rsquo;s reference</button>
              <button aria-label="Jump to Words" onClick={() => scrollToSection("ref-words")} className="btn-secondary">Words</button>
            </div>
            <div className="space-y-6" id="ref-kit">
            <div>
              <h2 className="font-display text-2xl font-bold">Equipment Masterclass</h2>
              <p className="mt-1 text-sm text-[var(--dim)]">{EQUIPMENT.length} instruments — what it does, how it works, how you check it, and the line that proves you've used one. 21 have a real photo (freely licensed, credited under each photo); the rest — including the analytical instruments from your coursework (Dumas, ANKOM, UPLC-RI, ICP-AES, HPLC-DAD) — show no photo rather than a wrong one.</p>
            </div>
            <figure>
              <img src={labKitImg} alt="Illustration of core QC lab instruments: a pH meter testing a beaker, a refractometer, sample tubes, a probe thermometer and a balance" className="w-full rounded-2xl border border-[var(--border)]" loading="lazy" />
              <figcaption className="mt-1.5 text-xs text-[var(--dim)]">The everyday bench: pH meter, refractometer, thermometer, balance. Every card below follows the same loop — calibrate it, measure with it, compare to spec, record it.</figcaption>
            </figure>
            <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3">
              <Search size={16} className="text-[var(--dim)]" />
              <input aria-label="Search equipment" value={equipSearch} onChange={e => setEquipSearch(e.target.value)} placeholder="Search" className="w-full bg-transparent py-2 text-sm outline-none" />
              {equipSearch && <button aria-label="Clear equipment search" onClick={() => setEquipSearch("")}><X size={16} /></button>}
            </label>
            <div className="flex flex-wrap gap-2">
              {cats.map(c => (
                <button key={c} aria-label={`Filter equipment by ${c}`} onClick={() => setEquipCat(c)}
                  className="rounded-full px-3 py-1.5 text-xs font-bold" style={{ background: equipCat === c ? "var(--accent)" : "var(--surface)", color: equipCat === c ? "var(--on-accent)" : "var(--text)", border: "1px solid var(--border)" }}>{c}</button>
              ))}
            </div>
            <p className="text-xs text-[var(--dim)]">{equipFiltered.length} items</p>
            <div className="space-y-3">
              {equipFiltered.map(e => {
                const bmKey = `equip:${e.name}`;
                const photo = EQUIP_PHOTOS[e.name];
                return (
                  <article key={e.name} className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold">{e.name}</h3>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded bg-[var(--teal-soft)] px-2 py-0.5 text-xs font-bold text-[var(--accent)]">{e.cat}</span>
                        <button aria-label={`Bookmark ${e.name}`} onClick={() => toggleBm.mutate({ key: bmKey, type: "equipment", on: !bookmarks.has(bmKey) })} style={{ color: bookmarks.has(bmKey) ? "var(--accent)" : "var(--dim)" }}>
                          {bookmarks.has(bmKey) ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 text-sm">{e.what}</p>
                    {photo && <EquipPhoto name={e.name} what={e.what} photo={photo} />}
                    <dl className="mt-2 space-y-1.5 text-sm leading-relaxed">
                      <div><dt className="inline font-semibold">How it works: </dt><dd className="inline text-[var(--dim)]">{e.principle}</dd></div>
                      <div><dt className="inline font-semibold">Used in: </dt><dd className="inline text-[var(--dim)]">{e.usedIn}</dd></div>
                      <div><dt className="inline font-semibold">Your check: </dt><dd className="inline text-[var(--dim)]">{e.check}</dd></div>
                    </dl>
                    <p className="mt-2 rounded-xl bg-[var(--teal-soft)] p-3 text-sm leading-relaxed"><span className="font-semibold">Say it like this: </span>“{e.say}”</p>
                  </article>
                );
              })}
              {equipFiltered.length === 0 && <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)]">No equipment matches. Try a shorter term.</p>}
            </div>
            </div>
            <div className="space-y-6" id="ref-sectors">
            <div>
              <h2 className="font-display text-2xl font-bold">Industry Playbooks</h2>
              <p className="mt-1 text-sm text-[var(--dim)]">Per sector: the process flow step by step, the hazards that matter, the CCPs, the quality measures and the kit — the 60-second brief before any interview.</p>
            </div>
            <figure>
              <img src={factoryLineImg} alt="Illustration of a food production line: tanks and process equipment feeding a conveyor of filled bottles" className="w-full rounded-2xl border border-[var(--border)]" loading="lazy" />
              <figcaption className="mt-1.5 text-xs text-[var(--dim)]">Every sector below is drawn as a flow: follow the numbered steps from ingredients-in to dispatch, and spot the amber CCP steps — that is where each industry wins or loses safety.</figcaption>
            </figure>
            <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3">
              <Search size={16} className="text-[var(--dim)]" />
              <input aria-label="Search sectors" value={sectorSearch} onChange={e => setSectorSearch(e.target.value)} placeholder="Search" className="w-full bg-transparent py-2 text-sm outline-none" />
              {sectorSearch && <button aria-label="Clear sector search" onClick={() => setSectorSearch("")}><X size={16} /></button>}
            </label>
            <p className="text-xs text-[var(--dim)]">{sectorFiltered.length} sectors</p>
            <div className="space-y-3">
              {sectorFiltered.map(ind => (
                <article key={ind.name} className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                  <h3 className="font-display text-base font-bold">{ind.name}</h3>
                  <dl className="mt-2 space-y-1.5 text-sm leading-relaxed">
                    <div><dt className="inline font-semibold">Hazards: </dt><dd className="inline text-[var(--dim)]">{ind.hazards}</dd></div>
                    <div><dt className="inline font-semibold">CCPs / key controls: </dt><dd className="inline text-[var(--dim)]">{ind.ccps}</dd></div>
                    <div><dt className="inline font-semibold">Quality measures: </dt><dd className="inline text-[var(--dim)]">{ind.quality}</dd></div>
                    <div><dt className="inline font-semibold">Kit: </dt><dd className="inline text-[var(--dim)]">{ind.kit}</dd></div>
                    <div><dt className="inline font-semibold">Your day there: </dt><dd className="inline text-[var(--dim)]">{ind.day}</dd></div>
                  </dl>
                  {INDUSTRY_FLOW[ind.name] && (
                    <div className="mt-3">
                      <FlowChart embedded title={`Process flow — ${ind.name.replace("*", "")}`} steps={INDUSTRY_FLOW[ind.name]!} />
                    </div>
                  )}
                </article>
              ))}
              {sectorFiltered.length === 0 && <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)]">No sector matches. Try a shorter term.</p>}
            </div>
            <VideoEmbed id="UWpcI_TgJl8" title="Watch: How Orange Juice Is Made — Modern Factory" />
            <VideoEmbed id="nG4QL67HY78" title="Watch: Automated Bakery — Full Pie Factory Process" />
            </div>
            <div className="space-y-4" id="ref-priya">
              <div>
                <h2 className="font-display text-2xl font-bold">Priya&rsquo;s reference</h2>
                <p className="mt-1 text-sm text-[var(--dim)]">Priya Chand&rsquo;s nutrition, public-health and methods coursework — shared study material for both of you, labelled hers throughout. Her food-science panels sit inside each module, beside the &ldquo;From your coursework&rdquo; panel.</p>
              </div>
              {PRIYA_REFERENCE.map(r => (
                <CourseworkPanelView key={r.id} cw={r.panel} label="Priya's coursework — shared study material" sayLabel="Priya can say it like this" dashed />
              ))}
            </div>
            <div id="ref-words">
              <GlossaryView />
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold">Practice</h2>
              <p className="mt-1 text-sm text-[var(--dim)]">Drill it until it sounds easy — flashcards, interview questions and your STAR notes, in one place.</p>
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold">Interview War Room</h2>
              <p className="mt-1 text-sm text-[var(--dim)]">Scenario spine for every incident: <strong>Contain → Communicate → Investigate → Disposition → Prevent.</strong></p>
            </div>

            <section className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold">Flashcard drill</h3>
                <span className="mono text-xs text-[var(--dim)]">{(flashIdx % INTERVIEW_QA.length) + 1}/{INTERVIEW_QA.length}</span>
              </div>
              {flash && (
                <button aria-label="Flip flashcard" onClick={() => setFlashFlip(f => !f)} className="mt-3 block w-full rounded-xl bg-[var(--surface2)] p-5 text-left">
                  {!flashFlip ? <p className="text-sm font-semibold leading-relaxed">{flash.q}<span className="mt-2 block text-xs font-normal text-[var(--dim)]">Tap to reveal</span></p>
                    : <div><p className="text-sm font-bold text-[var(--accent)]">{flash.model}</p><ul className="mt-2 space-y-1">{flash.points.map((p, i) => <li key={i} className="text-sm leading-relaxed">• {p}</li>)}</ul></div>}
                </button>
              )}
              <div className="mt-3 flex gap-2">
                <button aria-label="Previous flashcard" onClick={() => { setFlashIdx(i => i - 1 + INTERVIEW_QA.length); setFlashFlip(false); }} className="btn-secondary flex-1">Prev</button>
                <button aria-label="Next flashcard" onClick={() => { setFlashIdx(i => i + 1); setFlashFlip(false); }} className="btn-primary flex-1">Next card</button>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-[var(--border)] p-3">
                <Timer size={18} className="shrink-0 text-[var(--accent)]" />
                <p className="flex-1 text-sm">{timer === null ? "Pick a card, start the timer, answer aloud in 2 minutes." : timer > 0 ? `Answer aloud now — ${Math.floor(timer / 60)}:${String(timer % 60).padStart(2, "0")} left` : "Time. Score yourself: structure? example? numbers?"}</p>
                <button aria-label="Start 2 minute answer timer" onClick={startTimer} className="shrink-0 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-bold text-[var(--on-accent)]">Start 2:00</button>
              </div>
            </section>

            <div className="flex flex-wrap gap-2">
              {qaCats.map(c => (
                <button key={c} aria-label={`Filter questions by ${c}`} onClick={() => setQaCat(c)}
                  className="rounded-full px-3 py-1.5 text-xs font-bold" style={{ background: qaCat === c ? "var(--accent)" : "var(--surface)", color: qaCat === c ? "var(--on-accent)" : "var(--text)", border: "1px solid var(--border)" }}>{c}</button>
              ))}
            </div>
            <div className="space-y-3">
              {qaFiltered.map((qa) => {
                const idx = INTERVIEW_QA.indexOf(qa);
                const open = openQA === idx;
                const bmKey = `qa:${idx}`;
                return (
                  <article key={idx} className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                    <div className="flex items-start justify-between gap-2">
                      <button aria-label={`Toggle answer for: ${qa.q}`} onClick={() => setOpenQA(open ? null : idx)} className="flex-1 text-left">
                        <span className="rounded bg-[var(--teal-soft)] px-1.5 py-0.5 text-xs font-bold text-[var(--accent)]">{qa.cat}</span>
                        <span className="font-display mt-1.5 block text-sm font-bold leading-snug">{qa.q}</span>
                      </button>
                      <button aria-label={`Bookmark question: ${qa.q}`} onClick={() => toggleBm.mutate({ key: bmKey, type: "qa", on: !bookmarks.has(bmKey) })} style={{ color: bookmarks.has(bmKey) ? "var(--accent)" : "var(--dim)" }}>
                        {bookmarks.has(bmKey) ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                      </button>
                    </div>
                    {open && (
                      <div className="mt-3">
                        <p className="rounded-xl bg-[var(--teal-soft)] p-3 text-sm font-semibold leading-relaxed">{qa.model}</p>
                        <ul className="mt-2 space-y-1.5">{qa.points.map((p, i) => <li key={i} className="flex gap-2 text-sm leading-relaxed"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" /><span>{p}</span></li>)}</ul>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            <section id="mock-panel" aria-label="Mock Interview Panel" className="scroll-mt-24">
              <MockInterviewPanel />
            </section>
            <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5">
              <h3 className="font-display text-base font-bold">Your honest edge</h3>
              <p className="mt-2 text-sm leading-relaxed">MSc Food Science (WSU, GPA 5.625/7.0) · bitter-leaf phenolics research (p&lt;0.001) · strawberry trial (+53.6%, p=0.0397) · volunteer lab assistant · QA internships at MK Hills &amp; Geksons under FSSAI · IELTS 8.0. That's the story — this space teaches you to deploy it with five years' worth of factory understanding behind every answer.</p>
            </section>
            <section id="star-notes" aria-label="My STAR notes" className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold">My STAR notes</h2>
              <p className="mt-1 text-sm text-[var(--dim)]">Write your six STAR stories here (Situation → Task → Action → Result → Reflection). They save to this space and are here on every device.</p>
            </div>
            <section className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <label htmlFor="note-title" className="text-sm font-semibold">Story title</label>
              <input id="note-title" aria-label="Note title" {...FIELDS.saveNote.title} value={noteTitle} onChange={e => setNoteTitle(e.target.value)} placeholder="e.g. STAR 1 — Bitter leaf: the 577-fold surprise" className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm outline-none" />
              <label htmlFor="note-body" className="mt-3 block text-sm font-semibold">Story / notes</label>
              <textarea id="note-body" aria-label="Note content" {...FIELDS.saveNote.content} value={noteBody} onChange={e => setNoteBody(e.target.value)} rows={7} placeholder={"Situation: …\nTask: …\nAction: I …\nResult: … (numbers!)\nReflection: Next time I would …"} className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm outline-none" />
              {noteError && <p className="mt-2 text-sm" style={{ color: "var(--red)" }}>{noteError}</p>}
              <button aria-label="Save note" disabled={saveNote.isPending}
                onClick={() => { if (!noteTitle.trim()) { setNoteError("Give the story a title first."); return; } if (!noteBody.trim()) { setNoteError("Write the story content first."); return; } saveNote.mutate({ title: noteTitle.trim(), content: noteBody.trim() }); }}
                className="btn-primary mt-3 w-full"><Plus size={16} /> Save story</button>
            </section>
            {(state.data?.notes ?? []).length === 0 && !state.isPending && (
              <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)]">No stories yet. Start with STAR 1 — your bitter-leaf research.</p>
            )}
            {(state.data?.notes ?? []).map(n => (
              <article key={n.id} className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-base font-bold">{n.title}</h3>
                  <button aria-label={`Delete note: ${n.title}`} onClick={() => deleteNote.mutate(n.id)} className="shrink-0 text-[var(--dim)]"><Trash2 size={18} /></button>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{n.content}</p>
                <p className="mt-2 text-xs text-[var(--dim)]">Updated {new Date(n.updatedAt).toLocaleDateString()}</p>
              </article>
            ))}
            {bookmarks.size > 0 && (
              <section className="anim-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <h3 className="font-display text-sm font-bold">Bookmarked for Day-7 drill ({bookmarks.size})</h3>
                <ul className="mt-2 space-y-1 text-sm text-[var(--dim)]">{Array.from(bookmarks).map(b => <li key={b}>• {b.replace(/^(lesson|equip|qa):/, "")}</li>)}</ul>
              </section>
            )}
            </section>
          </div>
        )}
      </main>

      <nav aria-label="Main sections" className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--surface)] pb-safe">
        <div className="relative mx-auto grid max-w-3xl grid-cols-4">
          <span aria-hidden="true" className="tab-indicator absolute left-0 top-0 h-0.5 rounded-full bg-[var(--accent)]" style={{ left: `${(["today", "path", "practice", "reference"].indexOf(tab)) * (100 / 4)}%`, width: `${100 / 4}%` }} />
          {([
            { id: "today" as Tab, label: "Today", icon: Home },
            { id: "path" as Tab, label: "Learn", icon: GraduationCap },
            { id: "practice" as Tab, label: "Practice", icon: Target },
            { id: "reference" as Tab, label: "Reference", icon: Library },
          ]).map(t => (
            <button key={t.id} aria-label={`Go to ${t.label}`} aria-current={tab === t.id && !activeModule ? "page" : undefined}
              onClick={() => { setTab(t.id); closeModule(); }}
              className="flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold"
              style={{ color: tab === t.id && !activeModule ? "var(--accent)" : "var(--dim)" }}>
              <t.icon size={18} />{t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
