import { and, eq, sql } from "drizzle-orm";
import {
  db,
  dailyUsageTable,
  membershipsTable,
  solPaymentQuotesTable,
  solPaymentReceiptsTable,
} from "@workspace/db";
import { utcDay } from "./usage";

const membershipDurationMs = 30 * 24 * 60 * 60 * 1000;

type PaymentCounter = "paymentConfirmations" | "paymentFailures";

async function incrementPaymentCounter(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  counter: PaymentCounter,
  now: Date,
): Promise<void> {
  const day = utcDay(now);
  const column = dailyUsageTable[counter];
  await tx
    .insert(dailyUsageTable)
    .values({ day, [counter]: 1 })
    .onConflictDoUpdate({
      target: dailyUsageTable.day,
      set: { [counter]: sql`${column} + 1` },
    });
}

export async function setTerminalPayment(
  receiptId: string,
  quoteId: string,
  status: "failed" | "expired",
  message: string,
  now = new Date(),
): Promise<typeof solPaymentReceiptsTable.$inferSelect | undefined> {
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(solPaymentReceiptsTable)
      .set({ status, message })
      .where(
        and(
          eq(solPaymentReceiptsTable.id, receiptId),
          eq(solPaymentReceiptsTable.status, "pending"),
        ),
      )
      .returning();
    if (!updated) {
      const [current] = await tx
        .select()
        .from(solPaymentReceiptsTable)
        .where(eq(solPaymentReceiptsTable.id, receiptId))
        .limit(1);
      return current;
    }
    await tx
      .update(solPaymentQuotesTable)
      .set({ status })
      .where(eq(solPaymentQuotesTable.id, quoteId));
    await incrementPaymentCounter(tx, "paymentFailures", now);
    return updated;
  });
}

export async function confirmMembershipPayment(
  receiptId: string,
  quoteId: string,
  now = new Date(),
): Promise<typeof solPaymentReceiptsTable.$inferSelect | undefined> {
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(solPaymentReceiptsTable)
      .set({ status: "confirmed", confirmedAt: now, message: null })
      .where(
        and(
          eq(solPaymentReceiptsTable.id, receiptId),
          eq(solPaymentReceiptsTable.status, "pending"),
        ),
      )
      .returning();
    if (!updated) {
      const [current] = await tx
        .select()
        .from(solPaymentReceiptsTable)
        .where(eq(solPaymentReceiptsTable.id, receiptId))
        .limit(1);
      return current;
    }

    await tx
      .update(solPaymentQuotesTable)
      .set({ status: "confirmed" })
      .where(eq(solPaymentQuotesTable.id, quoteId));

    const expiresAt = new Date(now.getTime() + membershipDurationMs);
    await tx
      .insert(membershipsTable)
      .values({
        clerkUserId: updated.clerkUserId,
        startsAt: now,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: membershipsTable.clerkUserId,
        set: {
          startsAt: sql`CASE WHEN ${membershipsTable.expiresAt} > ${now} THEN ${membershipsTable.startsAt} ELSE ${now} END`,
          expiresAt: sql`GREATEST(${membershipsTable.expiresAt}, ${now}) + interval '30 days'`,
          updatedAt: now,
        },
      });
    await incrementPaymentCounter(tx, "paymentConfirmations", now);
    return updated;
  });
}
