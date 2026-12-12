import { Suspense, lazy, useEffect, useState } from "react";
import { Briefcase, GraduationCap, Monitor, Users, Moon, Sun } from "lucide-react";
import { App as TrainingApp } from "./App";
// Jobs/LinkedIn (and their people/company data) load only when opened.
const JobsTab = lazy(() => import("./JobsTab").then(m => ({ default: m.JobsTab })));
const LinkedInTab = lazy(() => import("./LinkedInTab").then(m => ({ default: m.LinkedInTab })));
import type { PersonId } from "./hubShared";
import { initSync } from "./hubSync";

type HubTab = "training" | "jobs" | "linkedin";
type ThemeMode = "auto" | "light" | "dark";

// Top-level hub shell. The Training tab is the existing app, unchanged:
// same component, same localStorage keys (fq-state-v1, fq-theme,
// fq-how-dismissed). This shell only adds the hub bottom nav below the
// training app's own nav (see the .hub-training rules in theme.css) and
// shares the Ankit/Priya picker between the Jobs and LinkedIn tabs.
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

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {tab === "training" ? (
        <div className="hub-training">
          <TrainingApp />
        </div>
      ) : (
        <main className="mx-auto w-full max-w-3xl px-4 pb-28 pt-6 sm:px-6">
          <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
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
          <Suspense fallback={<p className="text-sm text-[var(--dim)]">Loading…</p>}>
            {tab === "jobs"
              ? <JobsTab person={person} onPersonChange={changePerson} />
              : <LinkedInTab person={person} onPersonChange={changePerson} />}
          </Suspense>
        </main>
      )}

      <nav aria-label="Food Science Hub sections" className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-[var(--border)] bg-[var(--surface)] pb-safe">
        <div className="relative mx-auto grid max-w-3xl grid-cols-3">
          {([
            { id: "training" as HubTab, label: "Training", icon: GraduationCap, color: "var(--accent)", tint: "var(--surface-green)" },
            { id: "jobs" as HubTab, label: "Jobs", icon: Briefcase, color: "var(--blue)", tint: "var(--surface-blue)" },
            { id: "linkedin" as HubTab, label: "LinkedIn", icon: Users, color: "var(--purple)", tint: "var(--surface-purple)" },
          ]).map(t => (
            <button key={t.id} type="button" aria-label={`Go to ${t.label}`} aria-current={tab === t.id ? "page" : undefined}
              onClick={() => { setTab(t.id); window.scrollTo({ top: 0 }); }}
              className="flex h-[60px] flex-col items-center justify-center gap-0.5 py-1.5 text-xs font-extrabold uppercase tracking-wide"
              style={{ color: tab === t.id ? t.color : "var(--dim)" }}>
              <span className="flex items-center justify-center rounded-full px-4 py-1"
                style={{ background: tab === t.id ? t.tint : "transparent", border: tab === t.id ? `2px solid ${t.color}` : "2px solid transparent" }}>
                <t.icon size={20} />
              </span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
