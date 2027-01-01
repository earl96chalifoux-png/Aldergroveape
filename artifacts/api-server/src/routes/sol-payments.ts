import { and, count, eq, gt } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { Router, type IRouter } from "express";
import {
  clusterApiUrl,
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import {
  db,
  membershipsTable,
  memberWalletsTable,
  solPaymentQuotesTable,
  solPaymentReceiptsTable,
} from "@workspace/db";
import {
  CreateSolPaymentQuoteBody,
  GetSolPaymentStatusParams,
  SubmitSolPaymentBody,
} from "@workspace/api-zod";
import { requireClerkUser } from "../lib/auth";
import {
  formatSol,
  membershipAmountLamports,
  SOLANA_MEMO_PROGRAM_ID,
  transactionMatchesMembershipQuote,
} from "../lib/sol-payment-verification";
import {
  confirmMembershipPayment,
  setTerminalPayment,
} from "../lib/sol-payment-ledger";

const router: IRouter = Router();
const membershipUsdCents = 999;
const quoteLifetimeMs = 5 * 60 * 1000;
const allowedNetworks = new Set(["devnet", "mainnet-beta"]);

type SolanaNetwork = "devnet" | "mainnet-beta";
type PaymentConfig = {
  enabled: boolean;
  network: SolanaNetwork;
  receiverAddress: string | null;
  endpoint: string | null;
};

function paymentConfig(): PaymentConfig {
  const configuredNetwork = process.env.SOLANA_NETWORK;
  const network: SolanaNetwork = configuredNetwork === "mainnet-beta" ? "mainnet-beta" : "devnet";
  const receiver = process.env.SOLANA_PAYMENT_RECEIVER?.trim();
  let receiverAddress: string | null = null;
  try {
    if (receiver) {
      const publicKey = new PublicKey(receiver);
      if (PublicKey.isOnCurve(publicKey.toBytes())) receiverAddress = publicKey.toBase58();
    }
  } catch {
    receiverAddress = null;
  }

  const endpoint =
    process.env.SOLANA_RPC_URL?.trim() ||
    (network === "devnet" ? clusterApiUrl("devnet") : null);
  const networkExplicitlyAllowed =
    process.env.NODE_ENV === "production"
      ? configuredNetwork === "mainnet-beta"
      : allowedNetworks.has(configuredNetwork ?? "");
  const enabled =
    process.env.SOLANA_PAYMENTS_ENABLED === "true" &&
    networkExplicitlyAllowed &&
    Boolean(receiverAddress && endpoint) &&
    (network !== "mainnet-beta" || Boolean(process.env.SOLANA_RPC_URL?.trim()));

  return { enabled, network, receiverAddress: enabled ? receiverAddress : null, endpoint: enabled ? endpoint : null };
}

function connectionFor(config: PaymentConfig): Connection {
  if (!config.enabled || !config.endpoint) throw new Error("SOL membership checkout is not configured.");
  return new Connection(config.endpoint, "confirmed");
}

async function fetchSolUsd(): Promise<number> {
  const response = await fetch("https://api.coinbase.com/v2/prices/SOL-USD/spot", {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error("The SOL spot price source is unavailable.");
  const payload = (await response.json()) as {
    data?: { amount?: string; base?: string; currency?: string };
  };
  const price = Number(payload.data?.amount);
  if (
    payload.data?.base !== "SOL" ||
    payload.data?.currency !== "USD" ||
    !Number.isFinite(price) ||
    price <= 0
  ) {
    throw new Error("The SOL spot price response was invalid.");
  }
  return price;
}

function responseForQuote(quote: typeof solPaymentQuotesTable.$inferSelect) {
  return {
    id: quote.id,
    payerAddress: quote.payerAddress,
    receiverAddress: quote.receiverAddress,
    network: quote.network,
    usdCents: quote.usdCents,
    solUsd: quote.solUsd,
    amountLamports: quote.amountLamports,
    amountSol: formatSol(BigInt(quote.amountLamports)),
    feeLamports: quote.feeLamports,
    memo: quote.memo,
    blockhash: quote.blockhash,
    lastValidBlockHeight: quote.lastValidBlockHeight,
    priceSource: quote.priceSource,
    expiresAt: quote.expiresAt,
  };
}

function paymentResponse(receipt: typeof solPaymentReceiptsTable.$inferSelect) {
  const status = ["pending", "confirmed", "failed", "expired"].includes(receipt.status)
    ? receipt.status
    : "pending";
  const message =
    status === "confirmed"
      ? "Finalized payment received. Your 30-day membership is active."
      : status === "failed"
        ? receipt.message ?? "The finalized transaction did not match the membership quote."
        : status === "expired"
          ? receipt.message ?? "The payment did not finalize before the quote expired."
          : "Waiting for Solana to finalize the payment.";
  return {
    id: receipt.id,
    status,
    confirmedAt: receipt.confirmedAt,
    message,
  };
}

function publicConfigResponse(config: PaymentConfig) {
  return {
    enabled: config.enabled,
    network: config.network,
    receiverAddress: config.receiverAddress,
  };
}

async function ensureReceiverIsRegularWallet(
  connection: Connection,
  receiverAddress: string,
): Promise<void> {
  const receiver = new PublicKey(receiverAddress);
  const account = await connection.getAccountInfo(receiver);
  if (account && (account.executable || !account.owner.equals(SystemProgram.programId))) {
    throw new Error("The configured receiver is not a regular system-owned wallet.");
  }
}

async function refreshPaymentStatus(
  receipt: typeof solPaymentReceiptsTable.$inferSelect,
): Promise<typeof solPaymentReceiptsTable.$inferSelect> {
  if (receipt.status !== "pending") return receipt;

  const [quote] = await db
    .select()
    .from(solPaymentQuotesTable)
    .where(eq(solPaymentQuotesTable.id, receipt.quoteId))
    .limit(1);
  if (!quote) {
    return (await setTerminalPayment(receipt.id, receipt.quoteId, "failed", "The quote was not found.")) ?? receipt;
  }

  const config = paymentConfig();
  if (!config.enabled) return receipt;

  const connection = connectionFor(config);
  const transaction = await connection.getParsedTransaction(receipt.signature, {
    commitment: "finalized",
    maxSupportedTransactionVersion: 0,
  });
  if (transaction) {
    if (!transactionMatchesMembershipQuote(transaction, quote)) {
      return (
        (await setTerminalPayment(
          receipt.id,
          receipt.quoteId,
          "failed",
          "The finalized transaction did not match the payer, receiver, amount, or quote memo.",
        )) ?? receipt
      );
    }
    return (await confirmMembershipPayment(receipt.id, receipt.quoteId)) ?? receipt;
  }

  const statuses = await connection.getSignatureStatuses([receipt.signature], {
    searchTransactionHistory: true,
  });
  const status = statuses.value[0];
  if (status?.err) {
    return (
      (await setTerminalPayment(receipt.id, receipt.quoteId, "failed", "Solana reported that the transaction failed.")) ??
      receipt
    );
  }
  if (status) return receipt;

  const blockHeight = await connection.getBlockHeight("confirmed");
  if (blockHeight > quote.lastValidBlockHeight) {
    return (
      (await setTerminalPayment(
        receipt.id,
        receipt.quoteId,
        "expired",
        "The payment did not finalize before the quote blockhash expired.",
      )) ?? receipt
    );
  }
  return receipt;
}

router.get("/payments/sol/config", (_req, res) => {
  res.json(publicConfigResponse(paymentConfig()));
});

router.post("/payments/sol/quotes", requireClerkUser, async (req, res) => {
  const parsed = CreateSolPaymentQuoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter a valid linked Solana wallet address." });
    return;
  }

  const userId = res.locals.clerkUserId as string;
  const payerAddress = parsed.data.payerAddress;
  const [wallet] = await db
    .select({ address: memberWalletsTable.address })
    .from(memberWalletsTable)
    .where(
      and(
        eq(memberWalletsTable.clerkUserId, userId),
        eq(memberWalletsTable.chain, "solana"),
        eq(memberWalletsTable.address, payerAddress),
      ),
    )
    .limit(1);
  if (!wallet) {
    res.status(403).json({ error: "Verify and link this Solana wallet before creating a quote." });
    return;
  }

  const config = paymentConfig();
  if (!config.enabled || !config.receiverAddress) {
    res.status(503).json({ error: "SOL membership checkout is not configured for this environment." });
    return;
  }

  const now = new Date();
  const recentQuotes = await db
    .select({ value: count() })
    .from(solPaymentQuotesTable)
    .where(
      and(
        eq(solPaymentQuotesTable.clerkUserId, userId),
        gt(solPaymentQuotesTable.createdAt, new Date(now.getTime() - 60_000)),
      ),
    );
  if ((recentQuotes[0]?.value ?? 0) >= 5) {
    res.status(429).json({ error: "Wait a minute before creating another SOL quote." });
    return;
  }

  try {
    const connection = connectionFor(config);
    await ensureReceiverIsRegularWallet(connection, config.receiverAddress);
    const [solUsd, blockhash] = await Promise.all([
      fetchSolUsd(),
      connection.getLatestBlockhash("confirmed"),
    ]);
    const amountLamports = membershipAmountLamports(membershipUsdCents, solUsd);
    if (amountLamports <= 0n || amountLamports > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error("Calculated payment amount is outside the supported range.");
    }

    const id = randomUUID();
    const memo = `APEGRV MEMBERSHIP ${id}`;
    const payer = new PublicKey(payerAddress);
    const receiver = new PublicKey(config.receiverAddress);
    const transaction = new Transaction({
      feePayer: payer,
      recentBlockhash: blockhash.blockhash,
    }).add(
      SystemProgram.transfer({
        fromPubkey: payer,
        toPubkey: receiver,
        lamports: Number(amountLamports),
      }),
      new TransactionInstruction({
        keys: [],
        programId: SOLANA_MEMO_PROGRAM_ID,
        data: Buffer.from(memo, "utf8"),
      }),
    );
    const feeEstimate = await connection.getFeeForMessage(transaction.compileMessage(), "confirmed");
    if (feeEstimate.value === null) throw new Error("Could not estimate the network fee.");

    const expiresAt = new Date(now.getTime() + quoteLifetimeMs);
    const [quote] = await db
      .insert(solPaymentQuotesTable)
      .values({
        id,
        clerkUserId: userId,
        payerAddress,
        receiverAddress: config.receiverAddress,
        network: config.network,
        usdCents: membershipUsdCents,
        solUsd: solUsd.toFixed(8),
        amountLamports: amountLamports.toString(),
        feeLamports: String(feeEstimate.value),
        priceSource: "Coinbase SOL/USD spot",
        memo,
        blockhash: blockhash.blockhash,
        lastValidBlockHeight: blockhash.lastValidBlockHeight,
        expiresAt,
        createdAt: now,
      })
      .returning();

    res.status(201).json(responseForQuote(quote));
  } catch (error) {
    req.log.warn({ err: error }, "SOL membership quote could not be created");
    res.status(503).json({ error: "A live SOL quote is unavailable. No payment was requested." });
  }
});

router.post("/payments/sol/payments", requireClerkUser, async (req, res) => {
  const parsed = SubmitSolPaymentBody.safeParse(req.body);
  if (!parsed.success || !/^[1-9A-HJ-NP-Za-km-z]{80,100}$/.test(parsed.data.signature)) {
    res.status(400).json({ error: "Enter a valid Solana transaction signature and quote." });
    return;
  }

  const userId = res.locals.clerkUserId as string;
  const [quote] = await db
    .select()
    .from(solPaymentQuotesTable)
    .where(
      and(
        eq(solPaymentQuotesTable.id, parsed.data.quoteId),
        eq(solPaymentQuotesTable.clerkUserId, userId),
      ),
    )
    .limit(1);
  if (!quote) {
    res.status(404).json({ error: "Membership quote not found." });
    return;
  }

  const [existingForQuote] = await db
    .select()
    .from(solPaymentReceiptsTable)
    .where(eq(solPaymentReceiptsTable.quoteId, quote.id))
    .limit(1);
  if (existingForQuote) {
    if (existingForQuote.signature !== parsed.data.signature) {
      res.status(409).json({ error: "This quote already has a submitted transaction." });
      return;
    }
    res.status(202).json(paymentResponse(await refreshPaymentStatus(existingForQuote)));
    return;
  }

  if (quote.status === "confirmed" || quote.status === "failed" || quote.status === "expired") {
    res.status(409).json({ error: "This quote is no longer available." });
    return;
  }

  const recentSubmissions = await db
    .select({ value: count() })
    .from(solPaymentReceiptsTable)
    .where(
      and(
        eq(solPaymentReceiptsTable.clerkUserId, userId),
        gt(solPaymentReceiptsTable.createdAt, new Date(Date.now() - 60_000)),
      ),
    );
  if ((recentSubmissions[0]?.value ?? 0) >= 5) {
    res.status(429).json({ error: "Wait a minute before submitting another transaction." });
    return;
  }

  const [receipt] = await db
    .insert(solPaymentReceiptsTable)
    .values({
      quoteId: quote.id,
      clerkUserId: userId,
      signature: parsed.data.signature,
      payerAddress: quote.payerAddress,
      receiverAddress: quote.receiverAddress,
      amountLamports: quote.amountLamports,
      status: "pending",
    })
    .onConflictDoNothing()
    .returning();

  if (!receipt) {
    const [duplicate] = await db
      .select()
      .from(solPaymentReceiptsTable)
      .where(eq(solPaymentReceiptsTable.signature, parsed.data.signature))
      .limit(1);
    if (duplicate?.clerkUserId === userId && duplicate.quoteId === quote.id) {
      res.status(202).json(paymentResponse(await refreshPaymentStatus(duplicate)));
      return;
    }
    res.status(409).json({ error: "This transaction or quote was already used." });
    return;
  }

  await db
    .update(solPaymentQuotesTable)
    .set({ status: "pending" })
    .where(eq(solPaymentQuotesTable.id, quote.id));

  res.status(202).json(paymentResponse(await refreshPaymentStatus(receipt)));
});

router.get("/payments/sol/payments/:paymentId", requireClerkUser, async (req, res) => {
  const params = GetSolPaymentStatusParams.safeParse({ paymentId: req.params.paymentId });
  if (!params.success) {
    res.status(400).json({ error: "Invalid payment id." });
    return;
  }

  const [receipt] = await db
    .select()
    .from(solPaymentReceiptsTable)
    .where(
      and(
        eq(solPaymentReceiptsTable.id, params.data.paymentId),
        eq(solPaymentReceiptsTable.clerkUserId, res.locals.clerkUserId as string),
      ),
    )
    .limit(1);
  if (!receipt) {
    res.status(404).json({ error: "Payment record not found." });
    return;
  }

  res.json(paymentResponse(await refreshPaymentStatus(receipt)));
});

router.get("/membership/me", requireClerkUser, async (_req, res) => {
  const [membership] = await db
    .select({ expiresAt: membershipsTable.expiresAt })
    .from(membershipsTable)
    .where(eq(membershipsTable.clerkUserId, res.locals.clerkUserId as string))
    .limit(1);
  res.json({
    active: Boolean(membership && membership.expiresAt > new Date()),
    expiresAt: membership?.expiresAt ?? null,
  });
});

export default router;
