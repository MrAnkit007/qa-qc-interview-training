import { useState } from "react";
import { ChevronDown, Download, Film, Play } from "lucide-react";
import { SAJILO_VIDEOS } from "./data";

// The three finished Sajilo explainer videos, hosted on YouTube as Unlisted
// (anyone with the link can watch; they do not appear in search or on the
// channel page), with English subtitles published. Scripts live in
// ~/workspace/qa-qc-explainer-videos/sajilo/ (named under each video).
// All three are fictional training stories; no person's name appears in them.
export type SajiloVideo = {
  id: string;
  person: string;
  role: string;
  title: string;
  duration: string;
  size: string;
  youtubeId: string;
  watchUrl: string;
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
    youtubeId: "FxVA6mH_1rA",
    watchUrl: "https://youtu.be/FxVA6mH_1rA",
    script: "anaya-qa-script.md",
  },
  {
    id: "kabir",
    person: "Kabir",
    role: "QC",
    title: "Kabir — 1 Year as a QC at Sajilo",
    duration: "11 min 54 s",
    size: "17.6 MB",
    youtubeId: "nCLsGubagpo",
    watchUrl: "https://youtu.be/nCLsGubagpo",
    script: "kabir-qc-script.md",
  },
  {
    id: "tara",
    person: "Tara",
    role: "Food Technologist",
    title: "Tara — 1 Year as a Food Technologist at Sajilo (gluten-free laphing year)",
    duration: "14 min 39 s",
    size: "22.0 MB",
    youtubeId: "p2kQvCsviA8",
    watchUrl: "https://youtu.be/p2kQvCsviA8",
    script: "tara-ft-script.md",
  },
];

function SajiloVideoCard({ video }: { video: SajiloVideo }) {
  const [showScript, setShowScript] = useState(false);
  // Full narration script for the same video, already in the curriculum
  // data (SAJILO_VIDEOS). The player itself is the YouTube embed above.
  const extra = SAJILO_VIDEOS.find((v) => v.person === video.person);
  return (
    <article id={`sajilo-video-${video.id}`} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="bg-black">
        <iframe
          title={`${video.title} — fictional training story video, ${video.duration}`}
          src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?cc_load_policy=1&cc_lang_pref=en`}
          className="aspect-video w-full"
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
      <div className="p-4">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}>
          <Film size={13} /> Fictional training story — not real history
        </p>
        <h4 className="font-display mt-1 text-base font-bold leading-snug">{video.title}</h4>
        <p className="mt-0.5 text-xs text-[var(--dim)]">
          {video.person} ({video.role}) · {video.duration} · {video.size} · YouTube (Unlisted) · English subtitles published — turn on CC in the player
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <a
            href={video.watchUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Download the ${video.title} video on YouTube (opens the YouTube watch page)`}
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
        <p className="mt-3 rounded-xl bg-[var(--surface2)] p-3 text-sm leading-relaxed">
          These videos are on YouTube as <strong>Unlisted</strong> — they do not appear in search or on the channel
          page, but <strong>anyone with the link can watch</strong> them. English subtitles are published on each
          video; turn on CC in the player. Download opens the YouTube watch page.
        </p>
      </div>
      {SAJILO_VIDEO_LIST.map((video) => (
        <SajiloVideoCard key={video.id} video={video} />
      ))}
    </section>
  );
}

// Small link card placed inside each person's story section, jumping back up
// to that person's player at the top of the module (plus a download link to
// the YouTube watch page).
export function SajiloStoryVideoLink({ personId }: { personId: string }) {
  const video = SAJILO_VIDEO_LIST.find((v) => v.id === personId);
  if (!video) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
      <Film size={16} className="shrink-0" style={{ color: "var(--amber)" }} />
      <p className="min-w-0 flex-1 text-sm leading-snug">
        <strong>{video.title}</strong>{" "}
        <span className="text-[var(--dim)]">— fictional training video, {video.duration}. Unlisted on YouTube — anyone with the link can watch.</span>
      </p>
      <button
        type="button"
        aria-label={`Watch the ${video.title} video`}
        onClick={() => {
          const el = document.getElementById(`sajilo-video-${video.id}`);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
          else window.open(video.watchUrl, "_blank", "noreferrer");
        }}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-2 text-sm font-bold text-[var(--on-accent)]"
      >
        <Play size={15} /> Watch
      </button>
      <a
        href={video.watchUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`Download the ${video.title} video on YouTube (opens the YouTube watch page)`}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-semibold text-[var(--accent)]"
      >
        <Download size={15} /> Download
      </a>
    </div>
  );
}
