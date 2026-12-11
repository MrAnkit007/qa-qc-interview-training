import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

export const Actions = {
  getState: defineAction({
    description: "Returns the learner's progress, quiz history, bookmarks and notes.",
    request: z.object({}),
    response: z.object({
      completedLessons: z.array(z.string()),
      // lessonKey -> ISO date the lesson was last marked complete. Used only
      // to work out the learning streak (consecutive days with a completion).
      completedAt: z.record(z.string(), z.string()),
      quizAttempts: z.array(z.object({ id: z.number(), moduleId: z.string(), score: z.number(), total: z.number(), createdAt: z.string() })),
      bookmarks: z.array(z.string()),
      notes: z.array(z.object({ id: z.number(), title: z.string(), content: z.string(), updatedAt: z.string() })),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const prog = await db.select().from(schema.lessonProgress);
      const quizzes = await db.select().from(schema.quizAttempts).orderBy(desc(schema.quizAttempts.id)).limit(60);
      const bms = await db.select().from(schema.bookmarks);
      const nts = await db.select().from(schema.notes).orderBy(desc(schema.notes.updatedAt));
      return {
        completedLessons: prog.filter(r => r.completed === 1).map(r => r.lessonKey),
        completedAt: Object.fromEntries(prog.filter(r => r.completed === 1).map(r => [r.lessonKey, r.updatedAt.toISOString()])),
        quizAttempts: quizzes.map(r => ({ id: r.id, moduleId: r.moduleId, score: r.score, total: r.total, createdAt: r.createdAt.toISOString() })),
        bookmarks: bms.map(r => r.itemKey),
        notes: nts.map(r => ({ id: r.id, title: r.title, content: r.content, updatedAt: r.updatedAt.toISOString() })),
      };
    },
  }),

  toggleLesson: defineAction({
    description: "Marks a lesson complete or incomplete.",
    request: z.object({ lessonKey: z.string().min(1).max(120), moduleId: z.string().min(1).max(40), completed: z.boolean() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.lessonProgress).where(eq(schema.lessonProgress.lessonKey, args.lessonKey)).limit(1);
      if (existing[0]) {
        await db.update(schema.lessonProgress).set({ completed: args.completed ? 1 : 0, updatedAt: new Date() }).where(eq(schema.lessonProgress.lessonKey, args.lessonKey));
      } else {
        await db.insert(schema.lessonProgress).values({ lessonKey: args.lessonKey, moduleId: args.moduleId, completed: args.completed ? 1 : 0 });
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  saveQuiz: defineAction({
    description: "Saves a module quiz result.",
    request: z.object({ moduleId: z.string().min(1).max(40), score: z.number().int().min(0).max(50), total: z.number().int().min(1).max(50) }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.quizAttempts).values({ moduleId: args.moduleId, score: args.score, total: args.total });
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  toggleBookmark: defineAction({
    description: "Bookmarks or unbookmarks a question, equipment item or lesson.",
    request: z.object({ itemKey: z.string().min(1).max(160), itemType: z.string().min(1).max(40), bookmarked: z.boolean() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      if (args.bookmarked) {
        const ex = await db.select().from(schema.bookmarks).where(eq(schema.bookmarks.itemKey, args.itemKey)).limit(1);
        if (!ex[0]) await db.insert(schema.bookmarks).values({ itemKey: args.itemKey, itemType: args.itemType });
      } else {
        await db.delete(schema.bookmarks).where(eq(schema.bookmarks.itemKey, args.itemKey));
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  saveNote: defineAction({
    description: "Creates or updates a study / STAR story note.",
    request: z.object({ id: z.number().int().optional(), title: z.string().trim().min(1).max(120), content: z.string().trim().min(1).max(6000) }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (args.id) {
        await db.update(schema.notes).set({ title: args.title, content: args.content, updatedAt: new Date() }).where(eq(schema.notes.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const res = await db.insert(schema.notes).values({ title: args.title, content: args.content }).returning({ id: schema.notes.id });
      ctx.invalidateQueries();
      return { id: res[0]!.id };
    },
  }),

  deleteNote: defineAction({
    description: "Deletes a study note.",
    request: z.object({ id: z.number().int() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.notes).where(eq(schema.notes.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),
} satisfies ActionsModule;
