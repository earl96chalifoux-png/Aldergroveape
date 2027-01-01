import { createInsertSchema } from "drizzle-zod";
import { index, integer, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const solPaymentQuotesTable = pgTable(
  "apegrv_sol_payment_quotes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clerkUserId: text("clerk_user_id").notNull(),
    payerAddress: varchar("payer_address", { length: 64 }).notNull(),
    receiverAddress: varchar("receiver_address", { length: 64 }).notNull(),
    network: varchar("network", { length: 24 }).notNull(),
    usdCents: integer("usd_cents").notNull(),
    solUsd: varchar("sol_usd", { length: 32 }).notNull(),
    amountLamports: varchar("amount_lamports", { length: 32 }).notNull(),
    feeLamports: varchar("fee_lamports", { length: 32 }).notNull(),
    priceSource: varchar("price_source", { length: 64 }).notNull(),
    memo: varchar("memo", { length: 128 }).notNull(),
    blockhash: varchar("blockhash", { length: 64 }).notNull(),
    lastValidBlockHeight: integer("last_valid_block_height").notNull(),
    status: varchar("status", { length: 16 }).notNull().default("open"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("apegrv_sol_quotes_user_created_idx").on(table.clerkUserId, table.createdAt),
    index("apegrv_sol_quotes_expiry_idx").on(table.expiresAt),
  ],
);

export const insertSolPaymentQuoteSchema = createInsertSchema(solPaymentQuotesTable).omit({
  id: true,
  status: true,
  createdAt: true,
});

export type InsertSolPaymentQuote = typeof solPaymentQuotesTable.$inferInsert;
export type SolPaymentQuote = typeof solPaymentQuotesTable.$inferSelect;
