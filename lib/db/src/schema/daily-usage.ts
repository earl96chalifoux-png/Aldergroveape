import { createInsertSchema } from "drizzle-zod";
import { date, integer, pgTable } from "drizzle-orm/pg-core";

export const dailyUsageTable = pgTable("apegrv_daily_usage", {
  day: date("day", { mode: "string" }).primaryKey(),
  appViews: integer("app_views").notNull().default(0),
  communityOpens: integer("community_opens").notNull().default(0),
  communityPosts: integer("community_posts").notNull().default(0),
  ownerChatMessages: integer("owner_chat_messages").notNull().default(0),
  paymentConfirmations: integer("payment_confirmations").notNull().default(0),
  paymentFailures: integer("payment_failures").notNull().default(0),
  marketQuoteRequests: integer("market_quote_requests").notNull().default(0),
  marketSimulations: integer("market_simulations").notNull().default(0),
});

export const insertDailyUsageSchema = createInsertSchema(dailyUsageTable);

export type InsertDailyUsage = typeof dailyUsageTable.$inferInsert;
export type DailyUsage = typeof dailyUsageTable.$inferSelect;
