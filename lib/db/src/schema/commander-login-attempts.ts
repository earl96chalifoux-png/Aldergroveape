import { pgTable, text, timestamp, integer } from "drizzle-orm/pg-core";

export const commanderLoginAttemptsTable = pgTable("apegrv_commander_login_attempts", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  failures: integer("failures").notNull().default(0),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true }).defaultNow().notNull(),
});
