import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const jobStatusEnum = pgEnum("job_status", [
  "pending",
  "running",
  "succeeded",
  "failed",
]);

export const jobStatuses = [
  "pending",
  "running",
  "succeeded",
  "failed",
] as const;

export type JobStatus = (typeof jobStatuses)[number];

/**
 * Durable queue for the built-in PostgreSQL jobs driver (`REQUO_JOBS_DRIVER=postgres`).
 * Cloud uses Inngest and leaves this table unused.
 */
export const jobs = pgTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    jobName: text("job_name").notNull(),
    payload: jsonb("payload").$type<unknown>().notNull().default(sql`'{}'::jsonb`),
    status: jobStatusEnum("status").notNull().default("pending"),
    runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    lastError: text("last_error"),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lockedBy: text("locked_by"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("jobs_status_run_at_idx").on(table.status, table.runAt),
    index("jobs_name_created_at_idx").on(table.jobName, table.createdAt),
    index("jobs_created_at_idx").on(table.createdAt),
    check("jobs_attempts_nonnegative", sql`${table.attempts} >= 0`),
    check(
      "jobs_max_attempts_positive",
      sql`${table.maxAttempts} >= 1`,
    ),
  ],
);

/** Next due run per cron job, updated by the advisory-locked scheduler. */
export const jobSchedules = pgTable("job_schedules", {
  jobName: text("job_name").primaryKey(),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
