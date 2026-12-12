# Static Netlify build — not a Muse space

This folder is a **standalone static copy** of the Food QA QC Interview
Training space, built for Netlify. It is NOT the live Muse space
(`~/workspace/ts-spaces/food-qa-qc-interview-training/`) and NOT the
exact-code GitHub export (`~/workspace/qa-qc-space-github-export/`).

- Build with `npm run build` (Vite). Do not use the Muse web-artifact
  tools here, and do not copy `dist/` back into the Muse space.
- There is no server: `src/api.ts` implements the six former server
  actions (getState, toggleLesson, saveQuiz, toggleBookmark, saveNote,
  deleteNote) on top of browser localStorage, key `fq-state-v1`.
- Content lives in `src/data.ts` and `src/panel.ts`. Do not edit content
  here and expect the Muse space to change, or vice versa — the two
  copies diverge from this point on. Keep the Muse space as the source
  of truth for content; re-export and re-apply the static conversion
  if the content changes.
- See `README.md` (deploy steps) and `BUILD-REPORT.md` (verification).

## Food Science Hub (this copy)

This copy is the integrated hub: `src/Hub.tsx` adds Training | Jobs |
LinkedIn tabs around the training app (`src/App.tsx` byte-identical to
the base; do not edit lesson content here). Jobs/LinkedIn code:
`src/JobsTab.tsx`, `src/LinkedInTab.tsx`, `src/hubShared.tsx`,
`src/hubSync.ts`, `src/hubConfig.ts`, `src/SyncSettings.tsx`; data
`src/people.json`, `src/companies.json`. Design tokens live in
`src/theme.css` (Duolingo-style, mirroring the Job Applications space).
The sync PIN must never be committed — phones store URL+PIN locally.
See `README.md` (run/build/deploy, sync contract) and `BUILD-REPORT.md`.
