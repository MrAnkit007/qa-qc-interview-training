import { Suspense, lazy, useEffect, useState } from "react";
import { Briefcase, GraduationCap, Monitor, Users, Moon, Sun } from "lucide-react";
import { App as TrainingApp } from "./App";
// Jobs/LinkedIn (and their people/company data) load only when opened.
const JobsTab = lazy(() => import("./JobsTab").then(m => ({ default: m.JobsTab })));
const LinkedInTab = lazy(() => import("./LinkedInTab").then(m => ({ default: m.LinkedInTab })));
import type { PersonId } from "./hubShared";
import { initSync } from "./hubSync";

export type HubTab = "training" | "jobs" | "linkedin";
export type ThemeMode = "auto" | "light" | "dark";

// Top-level hub shell. The hub Training | Jobs | LinkedIn control is a
// sticky TOP segmented bar, so there is never more than one bottom nav:
// Training keeps its own Today/Learn/Practice/Reference bottom bar,
// Jobs has its sticky 6-tab bar under the hub bar, LinkedIn has none.
// The Training tab is the existing app, unchanged: same component,
// same localStorage keys (fq-state-v1, fq-theme, fq-how-dismissed).
export function Hub() {
  const [tab, setTab] = useState<HubTab>("training");
  const [person, setPerson] = useState<PersonId>(() => {
    try { return window.localStorage.getItem("hub-person-v1") === "priya" ? "priya" : "ankit"; }
    catch { return "ankit"; }
  });
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const v = window.localStorage.getItem("fq-theme");
      return v === "light" || v === "dark" ? v : "auto";
    } catch { return "auto"; }
  });

  useEffect(() => { initSync(); }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", themeMode);
    try { window.localStorage.setItem("fq-theme", themeMode); } catch { /* theme just won't persist */ }
  }, [themeMode]);

  // The training app has its own theme toggle writing the same key;
  // re-read it when leaving the Training tab so this header stays honest.
  useEffect(() => {
    if (tab === "training") return;
    try {
      const v = window.localStorage.getItem("fq-theme");
      setThemeMode(v === "light" || v === "dark" ? v : "auto");
    } catch { /* keep current */ }
  }, [tab]);

  const changePerson = (p: PersonId) => {
    setPerson(p);
    try { window.localStorage.setItem("hub-person-v1", p); } catch { /* picker just won't persist */ }
  };
  const go = (t: HubTab) => { setTab(t); window.scrollTo({ top: 0 }); };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-40 border-b-2 border-[var(--border)] bg-[var(--surface)] pt-safe">
        <nav aria-label="Food Science Hub sections" className="mx-auto grid max-w-3xl grid-cols-3 gap-1.5 px-3 py-2 sm:px-4">
          {([
            { id: "training" as HubTab, label: "Training", icon: GraduationCap, color: "#46a302" },
            { id: "jobs" as HubTab, label: "Jobs", icon: Briefcase, color: "#1899d6" },
            { id: "linkedin" as HubTab, label: "LinkedIn", icon: Users, color: "#a259c6" },
          ]).map(t => (
            <button key={t.id} type="button" aria-label={`Go to ${t.label}`} aria-current={tab === t.id ? "page" : undefined}
              onClick={() => go(t.id)}
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-[16px] px-2 py-2 text-[13px] font-black uppercase tracking-wide sm:text-sm"
              style={tab === t.id
                ? { background: t.color, color: "#FFFFFF", boxShadow: "0 3px 0 rgba(0,0,0,0.18)" }
                : { color: "var(--dim)" }}>
              <t.icon size={18} aria-hidden="true" /> {t.label}
            </button>
          ))}
        </nav>
      </header>

      {tab === "training" ? (
        <div className="hub-training">
          <TrainingApp />
        </div>
      ) : (
        <main className="mx-auto w-full max-w-4xl px-4 pb-16 sm:px-6">
          {tab === "linkedin" && (
            <div className="mb-4 mt-5 flex flex-wrap items-center justify-end gap-2">
              <span className="text-xs font-semibold text-[var(--dim)]" id="hub-theme-label">Theme</span>
              <div role="group" aria-labelledby="hub-theme-label" className="flex overflow-hidden rounded-full border-2 border-[var(--border)] bg-[var(--surface)]">
                {([
                  { id: "light" as ThemeMode, label: "Light", icon: Sun },
                  { id: "dark" as ThemeMode, label: "Dark", icon: Moon },
                  { id: "auto" as ThemeMode, label: "Auto", icon: Monitor },
                ]).map(o => (
                  <button key={o.id} type="button" aria-label={`Theme: ${o.label}`} aria-pressed={themeMode === o.id}
                    onClick={() => setThemeMode(o.id)}
                    className="flex min-h-11 items-center gap-1.5 px-3.5 py-2 text-xs font-bold"
                    style={{ background: themeMode === o.id ? "var(--accent-bright)" : "transparent", color: themeMode === o.id ? "#FFFFFF" : "var(--dim)" }}>
                    <o.icon size={16} /> {o.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Suspense fallback={<p className="pt-6 text-sm text-[var(--dim)]">Loading…</p>}>
            {tab === "jobs"
              ? <JobsTab person={person} onPersonChange={changePerson} themeMode={themeMode} onThemeMode={setThemeMode} onGoTraining={() => go("training")} />
              : <LinkedInTab person={person} onPersonChange={changePerson} />}
          </Suspense>
        </main>
      )}
    </div>
  );
}
