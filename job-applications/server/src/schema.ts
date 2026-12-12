import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const profiles = sqliteTable("profiles", {
  id: integer("id").primaryKey(),
  fullName: text("full_name").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  location: text("location").notNull().default(""),
  headline: text("headline").notNull().default(""),
  summary: text("summary").notNull().default(""),
  education: text("education").notNull().default(""),
  experience: text("experience").notNull().default(""),
  skills: text("skills").notNull().default(""),
  certifications: text("certifications").notNull().default(""),
  languages: text("languages").notNull().default(""),
  linkedinUrl: text("linkedin_url").notNull().default(""),
  portfolioUrl: text("portfolio_url").notNull().default(""),
  targetRoles: text("target_roles").notNull().default(""),
  targetLocations: text("target_locations").notNull().default(""),
  industryFocus: text("industry_focus").notNull().default(""),
  excludedIndustries: text("excluded_industries").notNull().default(""),
  referees: text("referees").notNull().default(""),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const jobs = sqliteTable("jobs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  company: text("company").notNull().default(""),
  location: text("location").notNull().default(""),
  sourceBoard: text("source_board").notNull().default("Other"),
  sourceUrl: text("source_url").notNull(),
  snippet: text("snippet").notNull().default(""),
  fullDescription: text("full_description").notNull().default(""),
  descriptionSource: text("description_source").notNull().default(""),
  descriptionFetchedAt: integer("description_fetched_at", { mode: "timestamp_ms" }),
  salary: text("salary").notNull().default(""),
  isAgency: integer("is_agency", { mode: "boolean" }).notNull().default(false),
  postedHint: text("posted_hint").notNull().default(""),
  postedAt: integer("posted_at", { mode: "timestamp_ms" }),
  saved: integer("saved", { mode: "boolean" }).notNull().default(false),
  fetchedAt: integer("fetched_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const applications = sqliteTable("applications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  jobId: integer("job_id"),
  jobTitle: text("job_title").notNull(),
  company: text("company").notNull().default(""),
  status: text("status", {
    enum: ["saved", "applied", "interview", "offer", "rejected", "withdrawn"],
  })
    .notNull()
    .default("saved"),
  appliedDate: text("applied_date").notNull().default(""),
  notes: text("notes").notNull().default(""),
  sourceUrl: text("source_url").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
});

/* The one persistent outreach contacts list (11 Dec 2026): people found
   via Apollo (or named in a job ad) for the "Find people to email"
   feature and the Companies tab. Every surface — the job-card button,
   the Companies tab, and the chat management actions — reads and
   writes THIS table; there is no second copy. Emails are only ever
   stored after a deliberate per-person reveal (1 Apollo credit each);
   linkedinUrl is only ever a URL Apollo itself returned, never
   invented. */
export const contacts = sqliteTable("contacts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  title: text("title").notNull().default(""),
  company: text("company").notNull().default(""),
  location: text("location").notNull().default(""),
  email: text("email").notNull().default(""),
  linkedinUrl: text("linkedin_url").notNull().default(""),
  apolloId: text("apollo_id").notNull().default(""),
  source: text("source").notNull().default(""),
  foundAt: integer("found_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  emailSent: integer("email_sent", { mode: "boolean" }).notNull().default(false),
  emailSentDate: text("email_sent_date").notNull().default(""),
  replied: integer("replied", { mode: "boolean" }).notNull().default(false),
  repliedDate: text("replied_date").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const documents = sqliteTable("documents", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  jobId: integer("job_id"),
  jobTitle: text("job_title").notNull().default(""),
  company: text("company").notNull().default(""),
  kind: text("kind").notNull().default("application"),
  resumeText: text("resume_text").notNull().default(""),
  coverLetterText: text("cover_letter_text").notNull().default(""),
  prepText: text("prep_text").notNull().default(""),
  matchScore: real("match_score"),
  matchedKeywords: text("matched_keywords").notNull().default(""),
  gaps: text("gaps").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
