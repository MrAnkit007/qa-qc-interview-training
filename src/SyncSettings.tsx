import { useState } from "react";
import { Check, CloudUpload, RefreshCw, Settings } from "lucide-react";
import { fetchPeopleEmails, fetchSheet, flushQueue, loadSyncConfig, saveSyncConfig, syncStatusText, useSyncStatus } from "./hubSync";

// Small sync settings section shown on the Jobs and LinkedIn tabs.
// The shared-list web address is built in; enter the PIN once per phone.
// Settings can override the address. Both stay on
// this phone only. onRefresh lets the tab reload its lists afterwards.
export function SyncSettings({ onRefresh }: { onRefresh: () => void }) {
  const { status, queued, configured } = useSyncStatus();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState(() => loadSyncConfig().url);
  const [pin, setPin] = useState(() => loadSyncConfig().pin);
  const [savedNote, setSavedNote] = useState("");

  const save = async () => {
    saveSyncConfig({ url: url.trim(), pin: pin.trim() });
    setSavedNote("Sync settings saved on this phone.");
    await fetchSheet(true);
    await fetchPeopleEmails(true);
    await flushQueue();
    onRefresh();
  };
  const refresh = async () => {
    await fetchSheet(true);
    await fetchPeopleEmails(true);
    await flushQueue();
    onRefresh();
  };

  return (
    <section aria-label="Shared list sync" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1.5 text-sm font-bold">
          <CloudUpload size={16} className="shrink-0 text-[var(--accent)]" />
          <span className="break-words">{configured ? syncStatusText(status, queued) : "Enter your PIN in Settings to sync progress"}</span>
        </p>
        <span className="flex shrink-0 gap-1">
          {configured && (
            <button type="button" aria-label="Refresh shared list" onClick={() => void refresh()} className="btn-text">
              <RefreshCw size={16} /> Refresh
            </button>
          )}
          <button type="button" aria-label="Sync settings" aria-expanded={open} onClick={() => setOpen(o => !o)} className="btn-text">
            <Settings size={16} /> Settings
          </button>
        </span>
      </div>
      {!configured && !open && (
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
          The shared list is already connected. Enter the PIN once so your progress saves to it, matches on both phones, and contact email addresses appear here.
        </p>
      )}
      {open && (
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="sync-url" className="text-sm font-semibold">Shared list web address</label>
            <input id="sync-url" aria-label="Shared list web address" value={url} onChange={e => setUrl(e.target.value)}
              placeholder="Paste the web address here" autoComplete="off"
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm outline-none" />
          </div>
          <div>
            <label htmlFor="sync-pin" className="text-sm font-semibold">PIN</label>
            <input id="sync-pin" aria-label="Sync PIN" type="password" value={pin} onChange={e => setPin(e.target.value)}
              placeholder="PIN" autoComplete="off"
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm outline-none" />
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Stored only on this phone. You only do this once per phone. Email addresses load only with this PIN and are removed from this phone if you clear it.</p>
          </div>
          <button type="button" aria-label="Save sync settings" onClick={() => void save()} className="btn-primary w-full">
            <Check size={16} /> Save sync settings
          </button>
          {savedNote && <p role="status" className="text-sm font-semibold text-[var(--accent)]">{savedNote}</p>}
        </div>
      )}
    </section>
  );
}
