import { User } from "lucide-react";

export type PersonId = "ankit" | "priya";
export const PEOPLE: { id: PersonId; label: string }[] = [
  { id: "ankit", label: "Ankit" },
  { id: "priya", label: "Priya" },
];

export function PersonPicker({ person, onChange }: { person: PersonId; onChange: (p: PersonId) => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex items-center gap-1 text-xs font-semibold text-[var(--dim)]" id="person-label">
        <User size={14} /> Who is this for?
      </span>
      <div role="group" aria-labelledby="person-label" className="flex overflow-hidden rounded-full border-2 border-[var(--border)] bg-[var(--surface)]">
        {PEOPLE.map(p => (
          <button key={p.id} type="button" aria-label={`Show for ${p.label}`} aria-pressed={person === p.id}
            onClick={() => onChange(p.id)}
            className="min-h-11 px-4 py-2 text-xs font-bold"
            style={{ background: person === p.id ? "var(--accent-bright)" : "transparent", color: person === p.id ? "#FFFFFF" : "var(--dim)" }}>
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ProgressBar({ value, total, label, color = "var(--accent-bright)" }: { value: number; total: number; label: string; color?: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs font-semibold text-[var(--dim)]">
        <span>{label}</span>
        <span className="mono">{value} / {total} · {pct}%</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={total}
        className="mt-1 h-4 w-full overflow-hidden rounded-full bg-[var(--surface2)]" style={{ boxShadow: "inset 0 2px 0 rgba(0,0,0,0.08)" }}>
        <div className="bar-fill h-full rounded-full" style={{ width: `${pct}%`, background: color, boxShadow: "inset 0 4px 0 rgba(255,255,255,0.35)" }} />
      </div>
    </div>
  );
}

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

export function saveJson(key: string, value: unknown): void {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable — state still works for this visit */ }
}
