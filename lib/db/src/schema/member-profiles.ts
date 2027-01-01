import { createInsertSchema } from "drizzle-zod";
import { pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";

export const memberProfilesTable = pgTable("apegrv_member_profiles", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  handle: varchar("handle", { length: 24 }).notNull().unique(),
  displayName: varchar("display_name", { length: 32 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertMemberProfileSchema = createInsertSchema(memberProfilesTable).omit({
  createdAt: true,
  updatedAt: true,
});

export type InsertMemberProfile = typeof memberProfilesTable.$inferInsert;
export type MemberProfile = typeof memberProfilesTable.$inferSelect;
