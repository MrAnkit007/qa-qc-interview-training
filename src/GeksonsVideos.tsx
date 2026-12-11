import { Download, Film, Play } from "lucide-react";

// The two finished Geksons explainer videos, hosted on YouTube as Unlisted
// (anyone with the link can watch; they do not appear in search or on the
// channel page), with English subtitles published. Both are fictional
// training stories; the narration and on-screen text name the learner.
export type GeksonsVideo = {
  id: string;
  person: string;
  role: string;
  title: string;
  youtubeId: string;
  watchUrl: string;
};

export const GEKSONS_VIDEO_LIST: GeksonsVideo[] = [
  {
    id: "maya",
    person: "Maya",
    role: "QA",
    title: "Maya — 1 Year as a QA at Geksons",
    youtubeId: "0LdsPI73opE",
    watchUrl: "https://youtu.be/0LdsPI73opE",
  },
  {
    id: "rohan",
    person: "Rohan",
    role: "QC",
    title: "Rohan — 1 Year as a QC at Geksons",
    youtubeId: "YWKKsz6chLA",
    watchUrl: "https://youtu.be/YWKKsz6chLA",
  },
];

function GeksonsVideoCard({ video }: { video: GeksonsVideo }) {
  return (
    <article id={`geksons-video-${video.id}`} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="bg-black">
        <iframe
          title={`${video.title} — fictional training story video`}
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
          {video.person} ({video.role}) · YouTube (Unlisted) · English subtitles published — turn on CC in the player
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
          <span className="text-xs text-[var(--dim)]">Download opens the YouTube watch page.</span>
        </div>
      </div>
    </article>
  );
}

// "Watch the stories" — sits at the TOP of Module 13, before the lessons.
export function GeksonsWatchStories() {
  return (
    <section aria-label="Watch the Geksons stories — two fictional training videos" className="space-y-3">
      <div className="rounded-2xl border-2 border-dashed p-4" style={{ borderColor: "var(--amber)", background: "var(--surface)" }}>
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}>
          <Film size={13} /> Fictional training stories — not real history
        </p>
        <h3 className="font-display mt-1.5 text-lg font-extrabold leading-snug">Watch the stories</h3>
        <p className="mt-2 text-sm leading-relaxed">
          Two narrated videos, one for each fictional year at a juice plant like Geksons: Maya in QA and Rohan in QC.
          Watch one here, then read the same story month by month further down this module.
        </p>
        <p className="mt-3 rounded-xl bg-[var(--surface2)] p-3 text-sm leading-relaxed">
          These videos are on YouTube as <strong>Unlisted</strong> — they do not appear in search or on the channel
          page, but <strong>anyone with the link can watch</strong> them. The narration and on-screen text name the
          learner. English subtitles are published on each video; turn on CC in the player.
        </p>
      </div>
      {GEKSONS_VIDEO_LIST.map((video) => (
        <GeksonsVideoCard key={video.id} video={video} />
      ))}
    </section>
  );
}

// Small link card placed inside each person's story section, jumping back up
// to that person's player at the top of the module (plus a download link to
// the YouTube watch page).
export function GeksonsStoryVideoLink({ personId }: { personId: string }) {
  const video = GEKSONS_VIDEO_LIST.find((v) => v.id === personId);
  if (!video) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
      <Film size={16} className="shrink-0" style={{ color: "var(--amber)" }} />
      <p className="min-w-0 flex-1 text-sm leading-snug">
        <strong>{video.title}</strong>{" "}
        <span className="text-[var(--dim)]">— fictional training video. Unlisted on YouTube — anyone with the link can watch.</span>
      </p>
      <button
        type="button"
        aria-label={`Watch the ${video.title} video`}
        onClick={() => {
          const el = document.getElementById(`geksons-video-${video.id}`);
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
