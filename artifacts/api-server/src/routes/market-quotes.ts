import { Router, type IRouter } from "express";
import { CreateMarketQuoteBody } from "@workspace/api-zod";
import { requireClerkUser } from "../lib/auth";
import { incrementUsage } from "../lib/usage";
import { amountToBaseUnits, MARKET_ASSETS, normalizeJupiterQuote } from "../lib/market-quote";

const router: IRouter = Router();

router.post("/market/quotes", requireClerkUser, async (req, res) => {
  const parsed = CreateMarketQuoteBody.safeParse(req.body);
  if (!parsed.success || parsed.data.inputAsset === parsed.data.outputAsset) {
    res.status(400).json({ error: "Choose SOL and USDC as different assets and enter a valid amount." });
    return;
  }

  const input = parsed.data;
  let amountBaseUnits: string;
  try {
    amountBaseUnits = amountToBaseUnits(input.inputAsset, input.amount);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Enter a valid quote amount." });
    return;
  }

  const query = new URLSearchParams({
    inputMint: MARKET_ASSETS[input.inputAsset].mint,
    outputMint: MARKET_ASSETS[input.outputAsset].mint,
    amount: amountBaseUnits,
    slippageBps: String(input.slippageBps),
  });
  const headers: Record<string, string> = { accept: "application/json" };
  if (process.env.JUPITER_API_KEY) headers["x-api-key"] = process.env.JUPITER_API_KEY;

  try {
    await incrementUsage("marketQuoteRequests");
  } catch {
    req.log.error("Daily market quote counter could not be updated");
    res.status(503).json({ error: "Usage tracking is unavailable, so the external quote was not requested." });
    return;
  }
  try {
    const response = await fetch(`https://api.jup.ag/swap/v2/order?${query}`, {
      headers,
      signal: AbortSignal.timeout(8_000),
    });
    if (response.status === 429) {
      res.status(429).json({ error: "Jupiter is rate-limiting quote requests. Wait briefly, then retry." });
      return;
    }
    if (!response.ok) {
      req.log.warn({ status: response.status }, "Jupiter quote provider returned an error");
      res.status(503).json({ error: "A quote is not available right now. No transaction was created." });
      return;
    }

    const payload: unknown = await response.json();
    const quote = normalizeJupiterQuote({
      inputAsset: input.inputAsset,
      outputAsset: input.outputAsset,
      inputAmount: input.amount,
      amountBaseUnits,
      slippageBps: input.slippageBps,
      payload,
    });
    res.status(200).json(quote);
  } catch (error) {
    req.log.warn("Jupiter read-only quote request failed");
    res.status(503).json({ error: "A quote is not available right now. No transaction was created." });
  }
});

export default router;
