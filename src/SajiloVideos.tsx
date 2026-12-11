import { useState } from "react";
import { ChevronDown, Download, Film, Play, TriangleAlert } from "lucide-react";
import { SAJILO_VIDEOS } from "./data";

// The three finished Sajilo explainer videos. Hosted on temporary muse.ai
// file links that expire 2026-12-13T10:13 UTC (21:13 AEDT, Sat 13 Dec 2026)
// — the section says so visibly; these links are NOT permanent. Scripts live
// in ~/workspace/qa-qc-explainer-videos/sajilo/ (named under each video).
// All three are fictional training stories; no person's name appears in them.
export type SajiloVideo = {
  id: string;
  person: string;
  role: string;
  title: string;
  duration: string;
  size: string;
  url: string;
  script: string;
};

export const SAJILO_VIDEO_LIST: SajiloVideo[] = [
  {
    id: "anaya",
    person: "Anaya",
    role: "QA",
    title: "Anaya — 1 Year as a QA at Sajilo",
    duration: "10 min 58 s",
    size: "16.3 MB",
    url: "https://muse.ai/files/1370947719434801/1729995788829794/193ai4zh3kgdlomafgd53d1c/anaya-qa-explainer.mp4",
    script: "anaya-qa-script.md",
  },
  {
    id: "kabir",
    person: "Kabir",
    role: "QC",
    title: "Kabir — 1 Year as a QC at Sajilo",
    duration: "11 min 54 s",
    size: "17.6 MB",
    url: "https://muse.ai/files/1370947719434801/1186696700473183/dmnfvtfje7umi8rgl9x75589/kabir-qc-explainer.mp4",
    script: "kabir-qc-script.md",
  },
  {
    id: "tara",
    person: "Tara",
    role: "Food Technologist",
    title: "Tara — 1 Year as a Food Technologist at Sajilo (gluten-free laphing year)",
    duration: "14 min 39 s",
    size: "22.0 MB",
    url: "https://muse.ai/files/1370947719434801/1158583180243875/rynl4521vrzsy9ikxf2krway/tara-ft-explainer.mp4",
    script: "tara-ft-script.md",
  },
];

function SajiloVideoCard({ video }: { video: SajiloVideo }) {
  const [showScript, setShowScript] = useState(false);
  // Subtitle track + full narration script for the same video, already in
  // the curriculum data (SAJILO_VIDEOS). The player itself uses the URL in
  // SAJILO_VIDEO_LIST above.
  const extra = SAJILO_VIDEOS.find((v) => v.person === video.person);
  return (
    <article id={`sajilo-video-${video.id}`} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="bg-black">
        <video
          controls
          preload="metadata"
          playsInline
          className="aspect-video w-full"
          aria-label={`${video.title} — fictional training story video, ${video.duration}`}
        >
          <source src={video.url} type="video/mp4" />
          {extra && <track kind="subtitles" label="English subtitles" srcLang="en" src={extra.subsSrc} default />}
          Your browser cannot play this video. Use the download link below instead.
        </video>
      </div>
      <div className="p-4">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}>
          <Film size={13} /> Fictional training story — not real history
        </p>
        <h4 className="font-display mt-1 text-base font-bold leading-snug">{video.title}</h4>
        <p className="mt-0.5 text-xs text-[var(--dim)]">
          {video.person} ({video.role}) · {video.duration} · {video.size} · 1280×720 MP4 · English subtitles included
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <a
            href={video.url}
            download
            aria-label={`Download the ${video.title} video (${video.size})`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-semibold text-[var(--accent)]"
          >
            <Download size={15} /> Download video
          </a>
          <span className="text-xs text-[var(--dim)]">
            Script: <span className="mono">{video.script}</span> in <span className="mono">~/workspace/qa-qc-explainer-videos/sajilo/</span>
          </span>
        </div>
        {extra && extra.script.length > 0 && (
          <>
            <button
              type="button"
              aria-expanded={showScript}
              aria-label={`${showScript ? "Hide" : "Read"} the full script of ${video.title}`}
              onClick={() => setShowScript((v) => !v)}
              className="mt-3 flex items-center gap-1 text-sm font-semibold text-[var(--accent)]"
            >
              <ChevronDown size={16} style={{ transform: showScript ? "rotate(180deg)" : undefined }} />
              {showScript ? "Hide the full script" : "Read the full script"}
            </button>
            {showScript && (
              <div className="mt-2 space-y-2 rounded-xl bg-[var(--surface2)] p-3">
                {extra.script.map((block, i) =>
                  block.startsWith("## ") ? (
                    <p key={i} className="font-display pt-1 text-sm font-bold">{block.replace(/^##\s*/, "")}</p>
                  ) : (
                    <p key={i} className="text-sm leading-relaxed">{block}</p>
                  ),
                )}
              </div>
            )}
          </>
        )}
      </div>
    </article>
  );
}

// "Watch the stories" — sits at the TOP of Module 14, before the lessons.
export function SajiloWatchStories() {
  return (
    <section aria-label="Watch the Sajilo stories — three fictional training videos" className="space-y-3">
      <div className="rounded-2xl border-2 border-dashed p-4" style={{ borderColor: "var(--amber)", background: "var(--surface)" }}>
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}>
          <Film size={13} /> Fictional training stories — not real history
        </p>
        <h3 className="font-display mt-1.5 text-lg font-extrabold leading-snug">Watch the stories</h3>
        <p className="mt-2 text-sm leading-relaxed">
          Three narrated videos, one for each fictional year at a Sajilo-style startup: Anaya in QA, Kabir in QC, and
          Tara as Food Technologist (the gluten-free laphing year). Watch one here, then read the same story month by
          month further down this module.
        </p>
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-[var(--surface2)] p-3 text-sm leading-relaxed">
          <TriangleAlert size={16} className="mt-0.5 shrink-0" style={{ color: "var(--amber)" }} />
          <span>
            These videos are hosted on <strong>temporary links that expire on 13 Dec 2026</strong> (9:13 pm AEDT). If a
            player stops working after that date, the videos need to be re-uploaded — the links are not permanent.
            Download a copy now if you want to keep them.
          </span>
        </p>
      </div>
      {SAJILO_VIDEO_LIST.map((video) => (
        <SajiloVideoCard key={video.id} video={video} />
      ))}
    </section>
  );
}

// Small link card placed inside each person's story section, jumping back up
// to that person's player at the top of the module (plus a direct download).
export function SajiloStoryVideoLink({ personId }: { personId: string }) {
  const video = SAJILO_VIDEO_LIST.find((v) => v.id === personId);
  if (!video) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
      <Film size={16} className="shrink-0" style={{ color: "var(--amber)" }} />
      <p className="min-w-0 flex-1 text-sm leading-snug">
        <strong>{video.title}</strong>{" "}
        <span className="text-[var(--dim)]">— fictional training video, {video.duration}. Temporary link, expires 13 Dec 2026.</span>
      </p>
      <button
        type="button"
        aria-label={`Watch the ${video.title} video`}
        onClick={() => {
          const el = document.getElementById(`sajilo-video-${video.id}`);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
          else window.open(video.url, "_blank", "noreferrer");
        }}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-2 text-sm font-bold text-[var(--on-accent)]"
      >
        <Play size={15} /> Watch
      </button>
      <a
        href={video.url}
        download
        aria-label={`Download the ${video.title} video (${video.size})`}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-semibold text-[var(--accent)]"
      >
        <Download size={15} /> Download
      </a>
    </div>
  );
}
