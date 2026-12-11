# Food QA QC Interview Training — static build for Netlify

Standalone static copy of the Food QA QC Interview Training space, made
for hosting on Netlify from the private GitHub repo
`MrAnkit007/qa-qc-interview-training`. **This folder is not the Muse
space** (`~/workspace/ts-spaces/food-qa-qc-interview-training/`) and not
the exact-code GitHub export (`~/workspace/qa-qc-space-github-export/`).
It is a separate, modified copy: same content and UI, different runtime.

## What changed vs the Muse version

| | Muse space | This static build |
|---|---|---|
| Build | `@hatch/space-sdk` (Bun) | Vite 6 + React plugin + Tailwind 4 (`npm run build` → `dist/`) |
| Server | Server actions + SQLite/Drizzle DB | **None.** Netlify serves static files only |
| Database | SQLite in the space | **The visitor's browser — localStorage** |
| Progress, quizzes, bookmarks, STAR notes | Saved server-side, synced across devices | Saved in `localStorage` key `fq-state-v1`, per device, per browser |
| Top padding | `pt-16` (clearance for the Muse shell header) | `pt-6` (no shell header on a standalone site) |
| Content | 15 modules / 57 lessons / ~1,370 min | Unchanged — same `src/data.ts`, `src/panel.ts`, tabs, videos, STAR stories |

Everything else is untouched: Today / Learn / Practice / Reference tabs,
dark/light/auto theme toggle, Listen (Web Speech), videos, Mock
Interview Panel, glossary, equipment, industry playbooks.

## The browser is the database — read this first

- Data lives in **localStorage**, not sessionStorage. localStorage
  persists across sessions (close the tab, come back tomorrow, progress
  is still there). sessionStorage would be wiped when the tab closes —
  that is why it was **not** used.
- One key: `fq-state-v1`. It holds completed lessons + completion dates
  (for the streak), quiz attempts (last 60), bookmarks, and notes.
- **Per device, per browser.** Progress made on a phone does not appear
  on a laptop, and vice versa. Clearing site data / browser storage
  wipes it. There is no account, no login, no sync — that is the
  trade-off for a free static host with no server.
- If two people open the same link, each has their own progress. Nothing
  is shared between visitors.

## Deploy on Netlify

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/MrAnkit007/qa-qc-interview-training)

Click the button above, connect GitHub, and import the repo. **Important: before deploying, switch the branch to `netlify-static`** — the button imports the repo's default branch (`main`), which holds the Muse space code and will not build on Netlify. The static build lives on `netlify-static`.

Or deploy manually:
2. In Netlify: Add new site → Import an existing project → GitHub → pick the repo.
3. Build settings (Netlify auto-detects these from `netlify.toml`, but check):
   - Build Command: `npm run build`
   - Publish Directory: `dist`
   - Install Command: `npm install` (default)
   - Root Directory: repo root (if this folder is the repo root)
4. Deploy. The live link is the `*.netlify.app` URL Netlify gives you.
   No environment variables are needed. No server, no database to
   provision.

`netlify.toml` in this folder pins the same settings (build command
`npm run build`, publish directory `dist`) and adds an SPA fallback
redirect so a refresh on any route serves `index.html`.

## Run locally

```sh
npm install
npm run dev     # dev server, hot reload
npm run build   # typecheck (tsc) + Vite build -> dist/
npm run preview # serve the built dist/ locally
```

Requires Node 18+ (tested with Node 24). No Bun, no Muse runtime.

## What was lost vs the Muse version

- **Cross-device sync** — progress is per browser, not per account.
- **Server-side streak/progress** — the streak is computed from the
  same completion dates, but they now live in localStorage.
- **Nothing else.** No lesson, quiz, video, STAR story or panel content
  was removed. See `BUILD-REPORT.md` for the verification run.
