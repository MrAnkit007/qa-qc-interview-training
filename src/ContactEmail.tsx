import { useState } from "react";
import { Check, Copy, Mail, TriangleAlert } from "lucide-react";
import { todayKey, type PersonId } from "./hubShared";
import {
  findPersonEmail, toggleContactMark, usePeopleEmails, useSyncStatus,
} from "./hubSync";

// PIN-only email row for one contact, shared by the LinkedIn daily-quest
// card, the job-card "Find people to email" panel and Companies.
// Emails arrive only through the PIN-checked peopleEmails sync; they are
// never bundled in the app. Without a PIN this shows plain instructions
// instead of an address. Mark emailed/replied toggles are per selected
// person (Ankit/Priya) and sync back through the contactMark queue.
export type ContactMarkState = { emailed?: boolean; replied?: boolean };

const FLAG_LABEL: Record<string, string> = {
  verify: "Verify before sending",
  risky: "Risky — verify first",
  personal: "Personal email",
  stale: "May be stale",
  work_other: "Other work email — verify",
};

export function ContactEmail({ contact, person, localMark, onToggle }: {
  contact: { name: string; company: string; linkedinUrl?: string };
  person: PersonId;
  localMark?: ContactMarkState;
  onToggle?: (field: "emailed" | "replied", value: boolean) => void;
}) {
  const { people, loaded, unavailable } = usePeopleEmails();
  const { configured } = useSyncStatus();
  const [copied, setCopied] = useState(false);
  const found = configured ? findPersonEmail(people, contact) : null;
  const email = found?.email ?? "";
  const flag = found?.emailFlag ?? "";
  const sheetMark: ContactMarkState = found
    ? (person === "ankit"
      ? { emailed: found.ankitEmailed, replied: found.ankitReplied }
      : { emailed: found.priyaEmailed, replied: found.priyaReplied })
    : {};
  const mark: ContactMarkState = {
    emailed: localMark?.emailed ?? sheetMark.emailed,
    replied: localMark?.replied ?? sheetMark.replied,
  };

  const toggle = (field: "emailed" | "replied") => {
    const value = !mark[field];
    toggleContactMark(contact, person, field, value, todayKey());
    onToggle?.(field, value);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { setCopied(false); }
  };

  return (
    <div className="mt-2 min-w-0">
      {email ? (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <a href={`mailto:${email}`} aria-label={`Email ${contact.name}`}
            className="inline-flex min-w-0 items-center gap-1.5 break-all text-sm font-black text-[#1899d6] underline underline-offset-2">
            <Mail size={15} className="shrink-0" aria-hidden="true" /> {email}
          </a>
          {FLAG_LABEL[flag] && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#fff3b0] px-2 py-0.5 text-[11px] font-black uppercase text-[#7a5a00]">
              <TriangleAlert size={11} aria-hidden="true" /> {FLAG_LABEL[flag]}
            </span>
          )}
          <button type="button" className="btn-duo-ghost" aria-label={`Copy email of ${contact.name}`} onClick={() => void copy()}>
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            {copied ? "Copied" : "Copy email"}
          </button>
        </div>
      ) : (
        <p className="text-xs font-semibold leading-relaxed text-[var(--dim)]">
          {!configured
            ? "Enter the sync PIN in Settings to see email addresses here."
            : unavailable
              ? "Email sync is not live yet — addresses appear after the shared-list update is deployed."
              : loaded
                ? "No email saved for this person yet."
                : "Loading email addresses with your PIN…"}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn-duo-ghost" aria-pressed={Boolean(mark.emailed)}
          aria-label={`${mark.emailed ? "Emailed" : "Mark emailed"}: ${contact.name}`}
          onClick={() => toggle("emailed")}>
          <Mail size={15} aria-hidden="true" /> {mark.emailed ? "Emailed" : "Mark emailed"}
        </button>
        <button type="button" className="btn-duo-ghost" aria-pressed={Boolean(mark.replied)}
          aria-label={`${mark.replied ? "Replied" : "Mark replied"}: ${contact.name}`}
          onClick={() => toggle("replied")}>
          <Check size={15} aria-hidden="true" /> {mark.replied ? "Replied" : "Mark replied"}
        </button>
      </div>
    </div>
  );
}
