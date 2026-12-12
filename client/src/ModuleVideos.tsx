import { Film, Play } from "lucide-react";

// One explainer video per module, made from that module's own content and
// hosted on YouTube as Unlisted (anyone with the link can watch; they do
// not appear in search or on the channel page), with English subtitles
// published. These are module overviews — separate from the fictional
// story videos in Modules 13-15, which keep their own "Watch the stories"
// section below this player. Watch URLs are verbatim from the upload batch.
export type ModuleVideo = {
  youtubeId: string;
  watchUrl: string;
  duration: string;
  fictional?: boolean;
};

export const MODULE_VIDEOS: Record<string, ModuleVideo> = {
  roles: { youtubeId: "jeTP6LYKLmk", watchUrl: "https://youtu.be/jeTP6LYKLmk", duration: "7:12" },
  gmp: { youtubeId: "QFQHOIP_8GE", watchUrl: "https://youtu.be/QFQHOIP_8GE", duration: "7:39" },
  haccp: { youtubeId: "PLv4_jBFzZQ", watchUrl: "https://youtu.be/PLv4_jBFzZQ", duration: "7:48" },
  fsms: { youtubeId: "vibv1u3HIB4", watchUrl: "https://youtu.be/vibv1u3HIB4", duration: "7:38" },
  micro: { youtubeId: "ruJ_5vEmsAY", watchUrl: "https://youtu.be/ruJ_5vEmsAY", duration: "7:25" },
  hazards: { youtubeId: "DbHSPkTBpPo", watchUrl: "https://youtu.be/DbHSPkTBpPo", duration: "7:35" },
  equipment: { youtubeId: "d26od254uM8", watchUrl: "https://youtu.be/d26od254uM8", duration: "7:36" },
  day: { youtubeId: "O6Eqvcvk5uw", watchUrl: "https://youtu.be/O6Eqvcvk5uw", duration: "7:21" },
  industries: { youtubeId: "i6nPThpGI6c", watchUrl: "https://youtu.be/i6nPThpGI6c", duration: "8:32" },
  audit: { youtubeId: "5yhrtfegccw", watchUrl: "https://youtu.be/5yhrtfegccw", duration: "7:18" },
  npd: { youtubeId: "86JZ9IGFe98", watchUrl: "https://youtu.be/86JZ9IGFe98", duration: "8:50" },
  interview: { youtubeId: "liseizMxtB4", watchUrl: "https://youtu.be/liseizMxtB4", duration: "8:35" },
  juicefactory: { youtubeId: "LKsvIoudunw", watchUrl: "https://youtu.be/LKsvIoudunw", duration: "8:41", fictional: true },
  sajilo: { youtubeId: "QbXyKamVy0o", watchUrl: "https://youtu.be/QbXyKamVy0o", duration: "8:41", fictional: true },
  mkhills: { youtubeId: "NFf4M3gyMJM", watchUrl: "https://youtu.be/NFf4M3gyMJM", duration: "8:59", fictional: true },
};

// "Watch the module explainer" — sits near the top of every module view,
// directly under the module header (and above the story videos in the
// company modules, so the two kinds of video stay clearly distinct).
export function ModuleExplainerVideo({ modId, modNum, modTitle }: { modId: string; modNum: number; modTitle: string }) {
  const video = MODULE_VIDEOS[modId];
  if (!video) return null;
  return (
    <section aria-label={`Watch the module explainer for Module ${modNum}: ${modTitle}`} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="p-4 pb-3">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]">
          <Film size={13} /> Module explainer video
        </p>
        <h3 className="font-display mt-1 text-lg font-extrabold leading-snug">Watch the module explainer</h3>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
          Module {modNum} in about {video.duration} — the whole module explained in plain English before you read the lessons.
        </p>
        {video.fictional && (
          <p className="mt-2 text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--amber)" }}>
            Fictional training material — not real history
          </p>
        )}
      </div>
      <div className="bg-black">
        <iframe
          title={`Module ${modNum} explainer: ${modTitle}${video.fictional ? " — fictional training material" : ""}`}
          src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?cc_load_policy=1&cc_lang_pref=en&rel=0`}
          className="aspect-video w-full"
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-4 pt-3">
        <p className="min-w-0 flex-1 text-xs leading-relaxed text-[var(--dim)]">
          {video.duration} · YouTube (<strong>Unlisted</strong> — anyone with the link can watch) · English subtitles
          published, requested on automatically; use the CC button in the player to switch them off.
          {video.fictional && " This explainer teaches the module; the fictional story videos below are separate."}
        </p>
        <a
          href={video.watchUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open the Module ${modNum} explainer on YouTube`}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-semibold text-[var(--accent)]"
        >
          <Play size={15} /> Open on YouTube
        </a>
      </div>
    </section>
  );
}
