import {
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const aiSecurityEvents = pgTable("ai_security_events", {
  id: text("id").primaryKey(),
  eventType: text("event_type", {
    enum: ["injection_detected", "injection_rejected", "output_redacted", "conversation_locked", "canary_leak_detected"],
  }).notNull(),
  patternMatched: text("pattern_matched"),
  userId: text("user_id"),
  businessId: text("business_id"),
  inputHash: text("input_hash"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
