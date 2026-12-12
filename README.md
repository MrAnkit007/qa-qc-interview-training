# Food QA QC Interview Training

A training space for QA, QC, Food Technologist and Food Safety Officer
interview preparation in the food industry — built in Muse, exported here
as the exact code that runs in Muse.

## What it is

15 modules / 57 lessons (~1,370 minutes) covering:

- The four roles (QA vs QC vs Food Technologist vs Food Safety Officer)
- GMP / PRPs, HACCP, food safety management systems and Australian law
  (FSANZ, ISO 22000, FSSC, BRCGS, SQF)
- Microbiology, allergens, food fraud and food defence
- A day on site for each role, audits, CAPA and recalls
- NPD and labelling, equipment, industry playbooks (juice, bakery, dairy,
  ready meals, produce, dry goods, confectionery, meat/seafood literacy)
- Interview War Room: flashcards, mock-answer timer, model Q&As
- Company deep-dives with fictional 1-year training stories and STAR
  stories: Geksons / Jackson Nutrition (juice), Hamro Sajilo Foods
  (dry mixes), MK Hills Food / 2tymes (bakery)
- A Mock Interview Panel: fictional interviewers score the fictional
  QA and QC characters and pick a best candidate per role
- Equipment Masterclass in Reference with real photos of 21 of the 24
  instruments (freely licensed, credited under each photo; the 3 with
  no suitable freely licensed photo have no photo rather than a wrong
  one) — bundled as `client/src/assets/equip-*.webp`

STAR stories are tagged **Mine** (real history — safe to tell as your own
in an interview) or **Invented** (fictional examples for learning how the
real world works — do not tell them as your own). Fictional stories are
labelled as training simulations, not real history.

## How to run it

Requires [Bun](https://bun.sh) 1.3+.

```sh
bun install
bun run typecheck
bun run build
```

This is a Muse TypeScript space (React client in `client/`, server actions
in `server/src/actions.ts`, schema in `server/src/schema.ts`, Drizzle SQL
migrations in `drizzle/`). It is designed to run inside Muse; running it
standalone needs the Muse space runtime (`@hatch/space-sdk`, referenced
in `package.json` as a local file dependency) and a SQLite database —
`bun run build` alone does not publish it.

## Structure

- `client/src/data.ts` — all module/lesson/quiz/glossary/story content
- `client/src/App.tsx` — the app UI (Today / Learn / Practice /
  Reference tabs)
- `client/src/SajiloVideos.tsx`, `client/src/GeksonsVideos.tsx`,
  `client/src/MkHillsVideos.tsx` — embedded company training videos
  (YouTube, Unlisted)
- `server/src/actions.ts` — progress, quiz, bookmark and note actions
- `server/src/schema.ts` — database schema
- `drizzle/` — SQL migrations
- `space.json` — space metadata (slug `food-qa-qc-interview-training`)
- `DATA-PLAN.md` — content plan and grounding notes

## Notes

- No setup secrets are needed. There are no API keys, tokens or
  passwords in this repo.
- The training videos are hosted on YouTube as Unlisted (all 8 story
  videos: Maya/Rohan at Geksons, Anaya/Kabir/Tara at Sajilo,
  Meera/Dev/Ishita at MK Hills), with English subtitles published;
  see `client/src/GeksonsVideos.tsx`, `client/src/SajiloVideos.tsx`
  and `client/src/MkHillsVideos.tsx`.
- Lesson audio readings (Hannah voice, ElevenLabs Pro) live in
  `audio/` on this branch — one MP3 per lesson, 57 files, ~98 MB
  total. They are uploaded via the GitHub web UI (binary files, not
  via the API), so the space's Listen button can later point at their
  raw GitHub URLs. They are NOT in scrapling-job-feed.
- The code contains the author's real training background (MSc, QA
  internships, research) and public contact details for the companies
  covered. Keep this repository private.

## Food Science Hub (Training + Jobs + LinkedIn)

This repo also hosts the shared hub for Ankit and Priya — see
[README-HUB.md](README-HUB.md) for the full guide.

- `job-applications/` — sanitised basis code of the Job Applications
  Muse space (placeholders instead of personal profile details)
- `linkedin/people.json` — 454 people to connect with
  (name, company, title, LinkedIn URL only — no email addresses)
- `jobs-data/companies.json` — 139 target companies with veg labels
- Branch `netlify-static` — the integrated phone app with Training,
  Jobs and LinkedIn tabs (daily LinkedIn connect queue: 10/15/20 a day),
  deployed on Netlify

This repository is public, so hub content is sanitised: no personal
contact details, scraped emails, keys, tokens or databases. Keep it
that way.
