import assert from "node:assert/strict";
import test from "node:test";
import {
  amountToBaseUnits,
  formatBaseUnits,
  MARKET_ASSETS,
  normalizeJupiterQuote,
} from "./market-quote";

test("converts supported asset amounts without floating-point rounding", () => {
  assert.equal(amountToBaseUnits("SOL", "0.123456789"), "123456789");
  assert.equal(amountToBaseUnits("USDC", "12.34"), "12340000");
  assert.equal(formatBaseUnits("12345678", 6), "12.345678");
});

test("rejects invalid precision, zero, and amounts above the preview cap", () => {
  assert.throws(() => amountToBaseUnits("SOL", "0.0000000001"), /decimal places/);
  assert.throws(() => amountToBaseUnits("USDC", "0"), /greater than zero/);
  assert.throws(() => amountToBaseUnits("USDC", "10001"), /10,000 USDC/);
  assert.throws(() => amountToBaseUnits("SOL", "1e2"), /decimal places/);
});

test("normalizes a Jupiter quote and marks it non-executable", () => {
  const quote = normalizeJupiterQuote({
    inputAsset: "SOL",
    outputAsset: "USDC",
    inputAmount: "0.25",
    amountBaseUnits: "250000000",
    slippageBps: 50,
    now: new Date("2027-01-01T00:00:00.000Z"),
    payload: {
      inputMint: MARKET_ASSETS.SOL.mint,
      outputMint: MARKET_ASSETS.USDC.mint,
      inAmount: "250000000",
      outAmount: "35000000",
      router: "JupiterZ",
      routePlan: [{ swapInfo: { label: "Whirlpool" } }],
      priceImpact: 0.08,
      feeBps: 0,
      transaction: null,
    },
  });

  assert.equal(quote.outputAmount, "35");
  assert.equal(quote.route, "Whirlpool");
  assert.equal(quote.priceImpactPct, 0.08);
  assert.equal(quote.networkFeeLamports, null);
  assert.equal(quote.executable, false);
  assert.equal(quote.expiresAt, "2027-01-01T00:00:15.000Z");
});

test("rejects mismatched provider quotes and any unexpected transaction", () => {
  const baseInput = {
    inputAsset: "SOL" as const,
    outputAsset: "USDC" as const,
    inputAmount: "1",
    amountBaseUnits: "1000000000",
    slippageBps: 50,
  };
  assert.throws(() => normalizeJupiterQuote({
    ...baseInput,
    payload: {
      inputMint: MARKET_ASSETS.USDC.mint,
      outputMint: MARKET_ASSETS.SOL.mint,
      inAmount: "1000000000",
      outAmount: "1000000",
    },
  }), /mismatched token pair or amount/);
  assert.throws(() => normalizeJupiterQuote({
    ...baseInput,
    payload: {
      inputMint: MARKET_ASSETS.SOL.mint,
      outputMint: MARKET_ASSETS.USDC.mint,
      inAmount: "1000000000",
      outAmount: "1000000",
      transaction: "unexpected-serialized-transaction",
    },
  }), /unexpected transaction/);
  assert.throws(() => normalizeJupiterQuote({
    ...baseInput,
    payload: {
      inputMint: MARKET_ASSETS.SOL.mint,
      outputMint: MARKET_ASSETS.USDC.mint,
      inAmount: "1000000000",
      outAmount: "1000000",
      transaction: { serialized: "unexpected" },
    },
  }), /unexpected transaction/);
});

test("does not turn missing fee or impact fields into zero", () => {
  const quote = normalizeJupiterQuote({
    inputAsset: "SOL",
    outputAsset: "USDC",
    inputAmount: "1",
    amountBaseUnits: "1000000000",
    slippageBps: 50,
    payload: {
      inputMint: MARKET_ASSETS.SOL.mint,
      outputMint: MARKET_ASSETS.USDC.mint,
      inAmount: "1000000000",
      outAmount: "1000000",
      priceImpact: "",
    },
  });
  assert.equal(quote.priceImpactPct, null);
  assert.equal(quote.providerFeeBps, null);
  assert.equal(quote.providerFeeAmount, null);
});
