export const MARKET_ASSETS = {
  SOL: {
    mint: "So11111111111111111111111111111111111111112",
    decimals: 9,
    maximumBaseUnits: 10_000_000_000n,
    maximumDisplay: "10",
  },
  USDC: {
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    decimals: 6,
    maximumBaseUnits: 10_000_000_000n,
    maximumDisplay: "10,000",
  },
} as const;

export type MarketAssetSymbol = keyof typeof MARKET_ASSETS;

export type MarketQuoteResponse = {
  provider: string;
  quoteAt: string;
  expiresAt: string;
  inputAsset: MarketAssetSymbol;
  inputMint: string;
  inputAmount: string;
  outputAsset: MarketAssetSymbol;
  outputMint: string;
  outputAmount: string;
  route: string;
  priceImpactPct: number | null;
  slippageBps: number;
  providerFeeBps: number | null;
  providerFeeAmount: string | null;
  providerFeeMint: string | null;
  networkFeeLamports: null;
  executable: false;
};

type JupiterOrderResponse = {
  inputMint?: unknown;
  outputMint?: unknown;
  inAmount?: unknown;
  outAmount?: unknown;
  router?: unknown;
  routePlan?: unknown;
  priceImpact?: unknown;
  priceImpactPct?: unknown;
  feeBps?: unknown;
  platformFee?: unknown;
  transaction?: unknown;
};

export function amountToBaseUnits(asset: MarketAssetSymbol, amount: string): string {
  const { decimals, maximumBaseUnits } = MARKET_ASSETS[asset];
  const clean = amount.trim();
  const pattern = new RegExp(`^(?:0|[1-9]\\d*)(?:\\.\\d{1,${decimals}})?$`);
  if (!pattern.test(clean)) {
    throw new Error(`Enter a positive ${asset} amount with up to ${decimals} decimal places.`);
  }

  const [whole, fraction = ""] = clean.split(".");
  const units = BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, "0") || "0");
  if (units <= 0n) throw new Error("Amount must be greater than zero.");
  if (units > maximumBaseUnits) throw new Error(`Quote amounts are limited to ${MARKET_ASSETS[asset].maximumDisplay} ${asset} in this preview.`);
  return units.toString();
}

export function formatBaseUnits(rawAmount: string, decimals: number): string {
  if (rawAmount.length > 80 || !/^\d+$/.test(rawAmount)) throw new Error("The quote provider returned an invalid token amount.");
  const amount = BigInt(rawAmount);
  const scale = 10n ** BigInt(decimals);
  const whole = (amount / scale).toString();
  const fraction = (amount % scale).toString().padStart(decimals, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

function safeAmount(value: unknown): value is string {
  return typeof value === "string" && value.length <= 80 && /^\d+$/.test(value);
}

function routeLabel(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((part) => {
    if (!part || typeof part !== "object") return [];
    const swapInfo = (part as { swapInfo?: unknown }).swapInfo;
    if (!swapInfo || typeof swapInfo !== "object") return [];
    const label = (swapInfo as { label?: unknown }).label;
    return typeof label === "string" && label.trim() ? [label.trim().slice(0, 48)] : [];
  });
}

function nullableFiniteNumber(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && !value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && Math.abs(parsed) <= 100 ? parsed : null;
}

export function normalizeJupiterQuote(input: {
  inputAsset: MarketAssetSymbol;
  outputAsset: MarketAssetSymbol;
  inputAmount: string;
  amountBaseUnits: string;
  slippageBps: number;
  payload: unknown;
  now?: Date;
}): MarketQuoteResponse {
  if (!input.payload || typeof input.payload !== "object") {
    throw new Error("The quote provider returned an invalid response.");
  }
  const data = input.payload as JupiterOrderResponse;
  const inputToken = MARKET_ASSETS[input.inputAsset];
  const outputToken = MARKET_ASSETS[input.outputAsset];

  if (
    data.inputMint !== inputToken.mint ||
    data.outputMint !== outputToken.mint ||
    data.inAmount !== input.amountBaseUnits ||
    !safeAmount(data.outAmount)
  ) {
    throw new Error("The quote provider returned a mismatched token pair or amount.");
  }
  if (data.transaction !== undefined && data.transaction !== null) {
    throw new Error("The quote provider returned an unexpected transaction; it was discarded.");
  }

  const fee = data.platformFee && typeof data.platformFee === "object"
    ? data.platformFee as { amount?: unknown; feeMint?: unknown; feeBps?: unknown }
    : null;
  const feeMint = typeof fee?.feeMint === "string" && fee.feeMint.length <= 64 ? fee.feeMint : null;
  const feeAmount = safeAmount(fee?.amount) ? fee.amount : null;
  const feeDecimals = feeMint === MARKET_ASSETS.SOL.mint
    ? MARKET_ASSETS.SOL.decimals
    : feeMint === MARKET_ASSETS.USDC.mint
      ? MARKET_ASSETS.USDC.decimals
      : null;
  const feeRate = typeof data.feeBps === "number" ? data.feeBps : fee?.feeBps;
  const providerFeeBps = typeof feeRate === "number" && Number.isInteger(feeRate) && feeRate >= 0 && feeRate <= 10_000
    ? feeRate
    : null;
  const labels = routeLabel(data.routePlan);
  const router = typeof data.router === "string" ? data.router.trim().slice(0, 48) : "";
  const now = input.now ?? new Date();
  const expiry = new Date(now.getTime() + 15_000);

  return {
    provider: "Jupiter",
    quoteAt: now.toISOString(),
    expiresAt: expiry.toISOString(),
    inputAsset: input.inputAsset,
    inputMint: inputToken.mint,
    inputAmount: input.inputAmount.trim(),
    outputAsset: input.outputAsset,
    outputMint: outputToken.mint,
    outputAmount: formatBaseUnits(data.outAmount, outputToken.decimals),
    route: labels.length ? labels.join(" → ") : router || "Route details not provided",
    priceImpactPct: nullableFiniteNumber(data.priceImpact ?? data.priceImpactPct),
    slippageBps: input.slippageBps,
    providerFeeBps,
    providerFeeAmount: feeAmount && feeDecimals !== null
      ? formatBaseUnits(feeAmount, feeDecimals)
      : null,
    providerFeeMint: feeMint,
    networkFeeLamports: null,
    executable: false,
  };
}
