import assert from "node:assert/strict";
import test from "node:test";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import {
  formatSol,
  isWithinQuoteWindow,
  membershipAmountLamports,
  SOLANA_MEMO_PROGRAM_ID,
  transactionMatchesMembershipQuote,
  type ParsedPaymentTransaction,
  type PaymentQuoteForVerification,
} from "./sol-payment-verification";

const payerAddress = "11111111111111111111111111111111";
const receiverAddress = "Vote111111111111111111111111111111111111111";
const now = new Date("2026-10-05T18:30:00.000Z");
const quote: PaymentQuoteForVerification = {
  createdAt: now,
  expiresAt: new Date(now.getTime() + 5 * 60_000),
  payerAddress,
  receiverAddress,
  amountLamports: "166500000",
  memo: "APEGRV MEMBERSHIP quote-123",
};

function parsedTransaction(
  overrides: {
    blockTime?: number | null;
    payer?: string;
    signer?: boolean;
    destination?: string;
    lamports?: number;
    memo?: string;
    extraInstruction?: boolean;
    error?: unknown;
  } = {},
): ParsedPaymentTransaction {
  const instructions: unknown[] = [
    {
      program: "system",
      programId: SystemProgram.programId,
      parsed: {
        type: "transfer",
        info: {
          source: overrides.payer ?? payerAddress,
          destination: overrides.destination ?? receiverAddress,
          lamports: overrides.lamports ?? Number(quote.amountLamports),
        },
      },
    },
    {
      program: "spl-memo",
      programId: SOLANA_MEMO_PROGRAM_ID,
      parsed: overrides.memo ?? quote.memo,
    },
  ];
  if (overrides.extraInstruction) {
    instructions.push({ program: "system", programId: SystemProgram.programId, parsed: { type: "allocate" } });
  }
  return {
    blockTime: overrides.blockTime === undefined ? now.getTime() / 1000 : overrides.blockTime,
    meta: { err: overrides.error ?? null },
    transaction: {
      message: {
        accountKeys: [
          { pubkey: new PublicKey(payerAddress), signer: overrides.signer ?? true, writable: true },
        ],
        instructions,
      },
    },
  } as unknown as ParsedPaymentTransaction;
}

test("calculates the quoted SOL amount using upward lamport rounding", () => {
  assert.equal(membershipAmountLamports(999, 60), 166_500_000n);
  assert.equal(membershipAmountLamports(999, 3), 3_330_000_000n);
  assert.equal(formatSol(166_500_000n), "0.1665");
  assert.equal(formatSol(1_000_000_000n), "1");
  assert.throws(() => membershipAmountLamports(999, 0));
});

test("accepts only the exact signed payer, recipient, amount, memo, and quote window", () => {
  assert.equal(transactionMatchesMembershipQuote(parsedTransaction(), quote), true);
  assert.equal(
    transactionMatchesMembershipQuote(parsedTransaction({ destination: payerAddress }), quote),
    false,
  );
  assert.equal(
    transactionMatchesMembershipQuote(parsedTransaction({ lamports: 166_499_999 }), quote),
    false,
  );
  assert.equal(transactionMatchesMembershipQuote(parsedTransaction({ memo: "other quote" }), quote), false);
  assert.equal(transactionMatchesMembershipQuote(parsedTransaction({ signer: false }), quote), false);
  assert.equal(transactionMatchesMembershipQuote(parsedTransaction({ extraInstruction: true }), quote), false);
  assert.equal(transactionMatchesMembershipQuote(parsedTransaction({ error: { InstructionError: [0, "Custom"] } }), quote), false);
});

test("rejects unfinalized or out-of-window transaction data", () => {
  assert.equal(isWithinQuoteWindow(quote.createdAt, quote.expiresAt, now.getTime() / 1000), true);
  assert.equal(isWithinQuoteWindow(quote.createdAt, quote.expiresAt, null), false);
  assert.equal(
    isWithinQuoteWindow(quote.createdAt, quote.expiresAt, quote.expiresAt.getTime() / 1000 + 60),
    false,
  );
  assert.equal(transactionMatchesMembershipQuote(parsedTransaction({ blockTime: null }), quote), false);
  assert.equal(
    transactionMatchesMembershipQuote(
      parsedTransaction({ blockTime: now.getTime() / 1000 - 60 }),
      quote,
    ),
    false,
  );
  assert.equal(
    transactionMatchesMembershipQuote(
      parsedTransaction({ blockTime: quote.expiresAt.getTime() / 1000 + 60 }),
      quote,
    ),
    false,
  );
});
