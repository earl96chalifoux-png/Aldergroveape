import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import test, { after } from "node:test";
import {
  db,
  dailyUsageTable,
  membershipsTable,
  pool,
  solPaymentQuotesTable,
  solPaymentReceiptsTable,
} from "@workspace/db";
import {
  confirmMembershipPayment,
  setTerminalPayment,
} from "./sol-payment-ledger";

const testNow = new Date("2028-06-01T12:00:00.000Z");
const testUsers = {
  active: `apegrv-test-active-${randomUUID()}`,
  expired: `apegrv-test-expired-${randomUUID()}`,
  failed: `apegrv-test-failed-${randomUUID()}`,
  timedOut: `apegrv-test-timeout-${randomUUID()}`,
};
const testDay = "2028-06-01";

function quoteValues(clerkUserId: string) {
  return {
    id: randomUUID(),
    clerkUserId,
    payerAddress: "11111111111111111111111111111111",
    receiverAddress: "Vote111111111111111111111111111111111111111",
    network: "devnet",
    usdCents: 999,
    solUsd: "60.00000000",
    amountLamports: "166500000",
    feeLamports: "5000",
    priceSource: "test fixture",
    memo: `APEGRV MEMBERSHIP ${randomUUID()}`,
    blockhash: "test-blockhash",
    lastValidBlockHeight: 1,
    status: "pending",
    expiresAt: new Date(testNow.getTime() + 5 * 60_000),
    createdAt: testNow,
  };
}

async function insertPendingPayment(clerkUserId: string, signature: string) {
  const [quote] = await db.insert(solPaymentQuotesTable).values(quoteValues(clerkUserId)).returning();
  const [receipt] = await db
    .insert(solPaymentReceiptsTable)
    .values({
      quoteId: quote.id,
      clerkUserId,
      signature,
      payerAddress: quote.payerAddress,
      receiverAddress: quote.receiverAddress,
      amountLamports: quote.amountLamports,
      status: "pending",
    })
    .returning();
  return { quote, receipt };
}

after(async () => {
  await pool.end();
});

test("payment ledger rejects replays and grants membership exactly once", async () => {
  const activeStartsAt = new Date(testNow.getTime() - 10 * 24 * 60 * 60 * 1000);
  const activeExpiresAt = new Date(testNow.getTime() + 5 * 24 * 60 * 60 * 1000);
  const expiredBefore = new Date(testNow.getTime() - 24 * 60 * 60 * 1000);

  try {
    await db.insert(membershipsTable).values([
      {
        clerkUserId: testUsers.active,
        startsAt: activeStartsAt,
        expiresAt: activeExpiresAt,
      },
      {
        clerkUserId: testUsers.expired,
        startsAt: activeStartsAt,
        expiresAt: expiredBefore,
      },
    ]);

    const activePayment = await insertPendingPayment(testUsers.active, `signature-${randomUUID()}`);
    const duplicateTargetQuote = await db
      .insert(solPaymentQuotesTable)
      .values(quoteValues(testUsers.active))
      .returning()
      .then((rows) => rows[0]);
    const duplicate = await db
      .insert(solPaymentReceiptsTable)
      .values({
        quoteId: duplicateTargetQuote.id,
        clerkUserId: testUsers.active,
        signature: activePayment.receipt.signature,
        payerAddress: duplicateTargetQuote.payerAddress,
        receiverAddress: duplicateTargetQuote.receiverAddress,
        amountLamports: duplicateTargetQuote.amountLamports,
        status: "pending",
      })
      .onConflictDoNothing()
      .returning();
    assert.equal(duplicate.length, 0, "a transaction signature can only be recorded once");

    const firstConfirmation = await confirmMembershipPayment(
      activePayment.receipt.id,
      activePayment.quote.id,
      testNow,
    );
    const repeatedConfirmation = await confirmMembershipPayment(
      activePayment.receipt.id,
      activePayment.quote.id,
      testNow,
    );
    assert.equal(firstConfirmation?.status, "confirmed");
    assert.equal(repeatedConfirmation?.status, "confirmed");

    const [renewedMembership] = await db
      .select()
      .from(membershipsTable)
      .where(eq(membershipsTable.clerkUserId, testUsers.active))
      .limit(1);
    assert.equal(renewedMembership.startsAt.getTime(), activeStartsAt.getTime());
    assert.equal(
      renewedMembership.expiresAt.getTime(),
      activeExpiresAt.getTime() + 30 * 24 * 60 * 60 * 1000,
    );

    const expiredPayment = await insertPendingPayment(testUsers.expired, `signature-${randomUUID()}`);
    await confirmMembershipPayment(expiredPayment.receipt.id, expiredPayment.quote.id, testNow);
    const [reactivatedMembership] = await db
      .select()
      .from(membershipsTable)
      .where(eq(membershipsTable.clerkUserId, testUsers.expired))
      .limit(1);
    assert.equal(reactivatedMembership.startsAt.getTime(), testNow.getTime());
    assert.equal(
      reactivatedMembership.expiresAt.getTime(),
      testNow.getTime() + 30 * 24 * 60 * 60 * 1000,
    );

    const failedPayment = await insertPendingPayment(testUsers.failed, `signature-${randomUUID()}`);
    const expiredPaymentAttempt = await insertPendingPayment(testUsers.timedOut, `signature-${randomUUID()}`);
    await setTerminalPayment(failedPayment.receipt.id, failedPayment.quote.id, "failed", "mock failure", testNow);
    await setTerminalPayment(expiredPaymentAttempt.receipt.id, expiredPaymentAttempt.quote.id, "expired", "mock expiry", testNow);
    await setTerminalPayment(failedPayment.receipt.id, failedPayment.quote.id, "failed", "retry", testNow);

    const [usage] = await db
      .select()
      .from(dailyUsageTable)
      .where(eq(dailyUsageTable.day, testDay))
      .limit(1);
    assert.equal(usage.paymentConfirmations, 2);
    assert.equal(usage.paymentFailures, 2);
  } finally {
    await db.delete(solPaymentReceiptsTable).where(inArray(solPaymentReceiptsTable.clerkUserId, Object.values(testUsers)));
    await db.delete(solPaymentQuotesTable).where(inArray(solPaymentQuotesTable.clerkUserId, Object.values(testUsers)));
    await db.delete(membershipsTable).where(inArray(membershipsTable.clerkUserId, Object.values(testUsers)));
    await db.delete(dailyUsageTable).where(and(eq(dailyUsageTable.day, testDay)));
  }
});
