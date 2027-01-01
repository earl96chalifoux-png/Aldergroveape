import { createInsertSchema } from "drizzle-zod";
import { index, pgTable, text, timestamp, varchar, uuid } from "drizzle-orm/pg-core";

export const walletChallengesTable = pgTable(
  "apegrv_wallet_challenges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clerkUserId: text("clerk_user_id").notNull(),
    chain: varchar("chain", { length: 16 }).notNull(),
    address: varchar("address", { length: 128 }).notNull(),
    message: text("message").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("apegrv_wallet_challenges_user_idx").on(table.clerkUserId, table.createdAt),
    index("apegrv_wallet_challenges_expiry_idx").on(table.expiresAt),
  ],
);

export const insertWalletChallengeSchema = createInsertSchema(walletChallengesTable).omit({
  id: true,
  consumedAt: true,
  createdAt: true,
});

export type InsertWalletChallenge = typeof walletChallengesTable.$inferInsert;
export type WalletChallenge = typeof walletChallengesTable.$inferSelect;
