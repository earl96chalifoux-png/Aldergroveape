import { createInsertSchema } from "drizzle-zod";
import { index, pgTable, text, timestamp, uniqueIndex, uuid, varchar, boolean } from "drizzle-orm/pg-core";

export const memberWalletsTable = pgTable(
  "apegrv_member_wallets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clerkUserId: text("clerk_user_id").notNull(),
    chain: varchar("chain", { length: 16 }).notNull(),
    address: varchar("address", { length: 128 }).notNull(),
    publicVisible: boolean("public_visible").notNull().default(false),
    verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("apegrv_member_wallets_chain_address_idx").on(table.chain, table.address),
    uniqueIndex("apegrv_member_wallets_user_chain_idx").on(table.clerkUserId, table.chain),
    index("apegrv_member_wallets_user_idx").on(table.clerkUserId),
  ],
);

export const insertMemberWalletSchema = createInsertSchema(memberWalletsTable).omit({
  id: true,
  publicVisible: true,
  verifiedAt: true,
  createdAt: true,
});

export type InsertMemberWallet = typeof memberWalletsTable.$inferInsert;
export type MemberWallet = typeof memberWalletsTable.$inferSelect;
