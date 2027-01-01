import { createInsertSchema } from "drizzle-zod";
import { index, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";

export const solPaymentReceiptsTable = pgTable(
  "apegrv_sol_payment_receipts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    quoteId: uuid("quote_id").notNull().unique(),
    clerkUserId: text("clerk_user_id").notNull(),
    signature: varchar("signature", { length: 128 }).notNull(),
    payerAddress: varchar("payer_address", { length: 64 }).notNull(),
    receiverAddress: varchar("receiver_address", { length: 64 }).notNull(),
    amountLamports: varchar("amount_lamports", { length: 32 }).notNull(),
    status: varchar("status", { length: 16 }).notNull().default("pending"),
    message: varchar("message", { length: 240 }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("apegrv_sol_payment_signature_idx").on(table.signature),
    index("apegrv_sol_payment_user_created_idx").on(table.clerkUserId, table.createdAt),
    index("apegrv_sol_payment_status_created_idx").on(table.status, table.createdAt),
  ],
);

export const insertSolPaymentReceiptSchema = createInsertSchema(solPaymentReceiptsTable).omit({
  id: true,
  message: true,
  confirmedAt: true,
  createdAt: true,
});

export type InsertSolPaymentReceipt = typeof solPaymentReceiptsTable.$inferInsert;
export type SolPaymentReceipt = typeof solPaymentReceiptsTable.$inferSelect;
