import { createInsertSchema } from "drizzle-zod";
import { index, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const communityMessagesTable = pgTable(
  "apegrv_community_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clerkUserId: text("clerk_user_id").notNull(),
    displayName: varchar("display_name", { length: 24 }).notNull(),
    body: varchar("body", { length: 500 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("apegrv_community_messages_created_at_idx").on(table.createdAt),
    index("apegrv_community_messages_user_created_idx").on(table.clerkUserId, table.createdAt),
  ],
);

export const insertCommunityMessageSchema = createInsertSchema(communityMessagesTable).omit({
  id: true,
  createdAt: true,
});

export type InsertCommunityMessage = typeof communityMessagesTable.$inferInsert;
export type CommunityMessage = typeof communityMessagesTable.$inferSelect;
