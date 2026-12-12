# Build report — static Netlify version of Food QA QC Interview Training

Date: 11 Dec 2026. Built by a subagent for the main agent; **not pushed
to GitHub, not deployed to Netlify** — the main agent handles that step
with Ankit.

## What this is

A standalone static copy of the QA QC Interview Training space, in
`~/workspace/qa-qc-static-vercel/` (folder name kept from the first
Vercel pass — the config inside is Netlify; the name does not matter).
Copied from `~/workspace/qa-qc-space-github-export/`; the live Muse
space (`~/workspace/ts-spaces/food-qa-qc-interview-training/`) and the
GitHub export were **not modified** — only read/copied from.

Correction applied after the first pass: Ankit meant **Netlify, not
Vercel**. `vercel.json` was removed and replaced with `netlify.toml`;
every Vercel mention in README / AGENTS.md / package.json / `src/api.ts`
was changed to Netlify. Verified: zero "vercel" references remain
(excluding `node_modules/`).

## How it was converted

- **Build:** Vite 6 + `@vitejs/plugin-react` + `@tailwindcss/vite`
  (React 19, Tailwind 4, recharts, lucide-react). Replaces the Muse
  `@hatch/space-sdk` build (`client/build.mjs`, deleted) and the Bun
  scripts. `npm run build` = `tsc -b && vite build` → `dist/`.
  The 3 `.webp` images that the GitHub connector could not push
  (`icon.webp`, `src/assets/factory-line.webp`, `src/assets/lab-kit.webp`)
  are included here — they were already in the export folder.
- **Server removed:** `server/` and `drizzle/` deleted. No server code
  remains in the bundle.
- **Database = browser localStorage:** `src/api.ts` re-implements the
  six former server actions with the same method names and shapes
  (`getState`, `toggleLesson`, `saveQuiz`, `toggleBookmark`, `saveNote`,
  `deleteNote`), reading/writing one key, `fq-state-v1`. **localStorage,
  not sessionStorage** — sessionStorage is wiped when the tab closes;
  localStorage persists across sessions on that device/browser until
  the user clears site data. Quiz attempts capped at 60 (as on the
  server). `App.tsx` needed no logic changes — only the SDK imports
  removed (`SafeAreaTopScrim`, `actionFields` macro, `spaceQueryClient`)
  and the note fields given plain `name=` attributes.
- **Layout:** top padding `pt-16` → `pt-6` — the Muse shell header
  that needed the clearance does not exist on a standalone site.
  Everything else (tabs, content, videos, panel, theme toggle) is
  unchanged: 15 modules / 57 lessons / ~1,370 min, same `data.ts` and
  `panel.ts`.
- **Netlify config:** `netlify.toml` — build command `npm run build`,
  publish directory `dist`, SPA fallback redirect `/* → /index.html`
  (status 200).

## Verification (local, 11 Dec 2026)

Build: `npm install` (131 packages) then `npm run build` — **succeeds,
tsc clean**. Output `dist/`: `index.html` (0.56 kB), one JS bundle
1,087 kB (345 kB gzip — Vite warns it is over 500 kB; the app is one
bundle, no code-splitting done), CSS 24 kB, both `.webp` images.
Served with `python3 -m http.server` and driven in headless Chromium
(Playwright) at 390×844 and 1280×900:

| Check | Result |
|---|---|
| Today / Learn / Practice / Reference tabs render | Pass — all 4, correct content |
| Module 1 opens, lesson opens ("In plain words") | Pass |
| Mark lesson complete → reload → still complete, Today shows "1 of 57 lessons" | Pass — localStorage `fq-state-v1` holds `roles-1` + completion date |
| Bookmark lesson → reload → still bookmarked | Pass |
| Module quiz: answer 3, submit → score shown, attempt saved | Pass — `quizAttempts: [{moduleId: "roles", score: 0, total: 3}]` (0/3 because the test picked option 1 each time; saving, not correctness, was under test) |
| STAR note: save → reload → note still listed; delete works | Pass |
| Dark theme toggle | Pass — `data-theme="dark"` applied |
| Mobile overflow at 390px | **0 px** |
| Desktop overflow at 1280px | **0 px** |
| Console errors | Only Google Fonts failing to load (`ERR_TUNNEL_CONNECTION_FAILED`) — the sandbox blocks that egress; same failure exists in the Muse build, font falls back to system-ui. No app JS errors. |

## Deploy (for the main agent / Ankit)

1. Push this folder's contents to `MrAnkit007/qa-qc-interview-training`
   (private). Do not push `node_modules/` or `dist/` (in `.gitignore`).
   Note: the repo currently holds the 26 text files from commit
   `17950d6e`; this static version is a **different layout** (Vite root,
   `src/` at top level, no `server/`), so pushing it as-is would mix
   two layouts in one repo — decide with Ankit whether to replace the
   repo contents, use a branch, or a separate repo.
2. Netlify: Add new site → Import an existing project → GitHub → repo.
   Build command `npm run build`, publish directory `dist`
   (both already in `netlify.toml`). No environment variables.
3. Live link will be `*.netlify.app`.

## What was lost vs the Muse version

- **Cross-device sync** — progress, quizzes, bookmarks and notes live
  in each visitor's own browser (`fq-state-v1`). Phone progress does
  not appear on a laptop; clearing site data wipes it; two visitors
  sharing the link each have their own progress.
- **Nothing else.** No lesson, quiz, video, STAR story, glossary,
  equipment, playbook or Mock Interview Panel content was removed.
  The streak is computed from the same completion dates, now stored
  locally.

## File layout

```
qa-qc-static-vercel/
  index.html            # Vite entry, #root, /icon.webp favicon
  netlify.toml          # build = npm run build, publish = dist, SPA fallback
  package.json          # Vite 6, React 19, Tailwind 4; scripts dev/build/preview
  vite.config.ts        # react + tailwindcss plugins, outDir dist
  tsconfig.json         # strict, bundler resolution
  vercel.json           # REMOVED (Netlify correction)
  src/
    App.tsx             # UI, unchanged except SDK imports + pt-6
    api.ts              # localStorage "database" (fq-state-v1)
    data.ts / panel.ts  # content, unchanged
    SajiloVideos.tsx    # unchanged
    main.tsx            # plain QueryClient + #root
    theme.css           # unchanged (Inter via Google Fonts, system-ui fallback)
    assets/             # factory-line.webp, lab-kit.webp
  public/icon.webp
  README.md / AGENTS.md / BUILD-REPORT.md (this file) / DATA-PLAN.md
  dist/                 # built output (gitignored, rebuilt by Netlify)
  node_modules/         # gitignored
```

## Sync 2026-12-11 ~23:12 AEDT — re-exported from the live space

Refreshed from the current live Muse space (previously the static copy
was from the first export, before the YouTube embeds and equipment
photos):

- `src/data.ts`, `src/App.tsx` (static conversion: SDK imports removed,
  `FIELDS` spreads removed, `SafeAreaTopScrim` removed, top padding
  `pt-16` → `pt-6`, bottom nav stays at `bottom-0` — the rollback state),
  `src/SajiloVideos.tsx`, plus new `src/GeksonsVideos.tsx` and
  `src/MkHillsVideos.tsx` (YouTube Unlisted embeds for all 8 videos).
- 21 equipment photos bundled in `src/assets/equip-*.webp` (Reference →
  Equipment Masterclass now 21 of 24 with a real photo).
- `DATA-PLAN.md` refreshed. `src/api.ts` (localStorage) and
  `src/main.tsx` (Vite entry) unchanged — no new server actions were
  added in the live space.
- `npm run build` (tsc + Vite) succeeds; all 21 equip assets and the
  YouTube IDs are in the built bundle.

## Sync 2026-12-12 ~00:05 AEDT — equipment photos switched to direct URLs

- `src/App.tsx`: 20 of the 21 equipment photos in `EQUIP_PHOTOS` now load
  direct from the source site (16 Wikimedia `thumb.wikimedia.org` 960px
  thumbnails, 4 PMC `cdn.ncbi.nlm.nih.gov` figures); all 20 URLs HEAD-checked
  (HTTP 200, image/jpeg). Texture Analyser / Gas Analyser now show the full
  journal figures (Fig 2 / Fig 1) instead of the panel crops — stated in the
  alt text and credit. Only the Environmental Swab Kit stays bundled
  (`src/assets/equip-swab-kit.webp` — exists only inside the EPA PDF).
- `DATA-PLAN.md` refreshed with the same note.
- `npm run build` succeeds; the built bundle contains all 20 photo URLs and
  only one equip asset (`equip-swab-kit`). Netlify redeploy from this push
  should now succeed without any equip photo upload.

## Sync 2026-12-12 ~13:20 AEDT — recorded lesson audio wiring mirrored

- `src/App.tsx`: lesson Listen buttons now play the recorded Hannah-voice
  MP3 from the public repo
  (`https://raw.githubusercontent.com/MrAnkit007/qa-qc-interview-training/main/audio/m<NN>-<slug>-<lesson position>.mp3`,
  slugs: 1 roles, 2 gmp, 3 haccp, 4 fsms, 5 micro, 6 haz, 7 eq, 8 day,
  9 ind, 10 aud, 11 npd, 12 int, 13 juiceco, 14 sajilo, 15 mkhills),
  mirrored faithfully from the live Muse space. Pause/Resume map to
  `audio.pause()`/`play()`, speed select maps to `audio.playbackRate` in
  place, `onended` clears speaking state, playback stops on module
  change/navigation. Browser speechSynthesis is now only the fallback if
  the MP3 fails to load/play (AbortError from pause/stop does not trigger
  it). All 57 MP3s are on `main` under `audio/` (batches 1–4).
- `DATA-PLAN.md` refreshed from the live space (includes the recorded
  audio section).
- `npm run build` succeeds; bundle contains the audio URL pattern.
  Headless Chromium at 390px: 4 tabs render, 0px horizontal overflow,
  Module 1 lesson 1 Listen requests `m01-roles-1.mp3` and lesson 2
  requests `m01-roles-2.mp3` (both blocked by the sandbox proxy, which
  exercised the speechSynthesis fallback — 16 utterance chunks queued);
  no page errors. Actual MP3 playback not confirmable in the sandbox.
- Known remaining divergence (not audio, out of scope here): the live
  space's `EquipPhoto` onError placeholder is not yet in this static copy.

## Sync 2026-12-12 — browser-voice fallback removed, recordings only

- `src/App.tsx` re-mirrored from the live space: the speechSynthesis
  fallback is deleted entirely. Listen plays only the Hannah MP3,
  loading from jsDelivr's CDN
  (`https://cdn.jsdelivr.net/gh/MrAnkit007/qa-qc-interview-training@main/audio/...`)
  with one automatic retry on GitHub raw, a "Loading recording…" state,
  and an inline retry error if both hosts fail. This sync also brings
  the live space's `EquipPhoto` onError placeholder into the static
  copy (previously live-only). Static conversion preserved: no SDK
  imports, localStorage `src/api.ts`, bottom nav at `bottom-0`.
- `DATA-PLAN.md` refreshed from the live space.
- `npm run build` succeeds; bundle contains the jsDelivr URL and
  "Loading recording", zero `speechSynthesis`. Headless Chromium at
  390px: 4 tabs render, 0px overflow, no page errors; Module 1
  Lesson 1 Listen requested `m01-roles-1.mp3` from jsDelivr first and
  retried on raw.githubusercontent.com (both blocked by the sandbox
  proxy, exercising the retry). Actual playback not confirmable here.

Sync 2026-12-12 — From your coursework panels all 15 modules, muffin HACCP lesson, 34-instrument kit mirrored from live space.

Sync 2026-12-12 — Priya's coursework panels all 15 modules + Priya's reference mirrored from live space (shared study material); static conversion preserved, build passes, bundle zero speechSynthesis, headless 390px 4 tabs, Priya panel + reference present, 0px overflow, no page errors. Netlify auto-redeploy expected, not manually deployed, live status unconfirmed.
