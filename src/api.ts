// Static build: the browser IS the database.
//
// In the Muse space, these six actions were server actions backed by a
// SQLite/Drizzle database. Here there is no server at all (Netlify serves
// static files only), so the same six methods read/write one localStorage
// record instead. localStorage — NOT sessionStorage: sessionStorage is wiped
// when the tab closes, localStorage persists across sessions on this
// device/browser until the user clears site data.
//
// Storage key: "fq-state-v1" (fq- = Food QA QC). Shape mirrors the server
// getState response exactly, so App.tsx needed no changes beyond the
// SDK imports: completedLessons, completedAt (lessonKey -> ISO date, used
// for the streak), quizAttempts (capped at 60, newest first), bookmarks,
// notes (with numeric ids).

export type QuizAttempt = { id: number; moduleId: string; score: number; total: number; createdAt: string };
export type Note = { id: number; title: string; content: string; updatedAt: string };
export type State = {
  completedLessons: string[];
  completedAt: Record<string, string>;
  quizAttempts: QuizAttempt[];
  bookmarks: string[];
  notes: Note[];
};

const KEY = "fq-state-v1";

function emptyState(): State {
  return { completedLessons: [], completedAt: {}, quizAttempts: [], bookmarks: [], notes: [] };
}

function load(): State {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<State>;
    const base = emptyState();
    return {
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons.filter((x): x is string => typeof x === "string") : base.completedLessons,
      completedAt: parsed.completedAt && typeof parsed.completedAt === "object" ? parsed.completedAt : base.completedAt,
      quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : base.quizAttempts,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks.filter((x): x is string => typeof x === "string") : base.bookmarks,
      notes: Array.isArray(parsed.notes) ? parsed.notes : base.notes,
    };
  } catch {
    return emptyState();
  }
}

function save(state: State): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full / unavailable (e.g. private mode): the app keeps working
    // in-memory for this visit, it just will not persist. Same behaviour as
    // the theme toggle in App.tsx, which already guards localStorage.
  }
}

export const api = {
  async getState(_args: Record<string, never> = {}): Promise<State> {
    return load();
  },

  async toggleLesson(args: { lessonKey: string; moduleId: string; completed: boolean }): Promise<{ ok: true }> {
    const s = load();
    if (args.completed) {
      if (!s.completedLessons.includes(args.lessonKey)) s.completedLessons.push(args.lessonKey);
      s.completedAt[args.lessonKey] = new Date().toISOString();
    } else {
      s.completedLessons = s.completedLessons.filter(k => k !== args.lessonKey);
      delete s.completedAt[args.lessonKey];
    }
    save(s);
    return { ok: true as const };
  },

  async saveQuiz(args: { moduleId: string; score: number; total: number }): Promise<{ ok: true }> {
    const s = load();
    const id = (s.quizAttempts[0]?.id ?? 0) + 1;
    s.quizAttempts.unshift({ id, moduleId: args.moduleId, score: args.score, total: args.total, createdAt: new Date().toISOString() });
    s.quizAttempts = s.quizAttempts.slice(0, 60);
    save(s);
    return { ok: true as const };
  },

  async toggleBookmark(args: { itemKey: string; itemType: string; bookmarked: boolean }): Promise<{ ok: true }> {
    const s = load();
    if (args.bookmarked) {
      if (!s.bookmarks.includes(args.itemKey)) s.bookmarks.push(args.itemKey);
    } else {
      s.bookmarks = s.bookmarks.filter(k => k !== args.itemKey);
    }
    save(s);
    return { ok: true as const };
  },

  async saveNote(args: { id?: number; title: string; content: string }): Promise<{ id: number }> {
    const s = load();
    const now = new Date().toISOString();
    if (args.id) {
      const n = s.notes.find(x => x.id === args.id);
      if (n) {
        n.title = args.title;
        n.content = args.content;
        n.updatedAt = now;
        save(s);
        return { id: args.id };
      }
    }
    const id = s.notes.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    s.notes.unshift({ id, title: args.title, content: args.content, updatedAt: now });
    save(s);
    return { id };
  },

  async deleteNote(args: { id: number }): Promise<{ ok: true }> {
    const s = load();
    s.notes = s.notes.filter(x => x.id !== args.id);
    save(s);
    return { ok: true as const };
  },
};
