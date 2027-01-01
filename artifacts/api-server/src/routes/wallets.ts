import { and, count, eq, gt, isNull } from "drizzle-orm";
import { randomBytes, randomUUID } from "node:crypto";
import { Router, type IRouter } from "express";
import {
  db,
  memberWalletsTable,
  walletChallengesTable,
} from "@workspace/db";
import {
  CreateWalletChallengeBody,
  DeleteMemberWalletParams,
  UpdateMemberWalletBody,
  UpdateMemberWalletParams,
  VerifyWalletChallengeBody,
  VerifyWalletChallengeParams,
} from "@workspace/api-zod";
import { requireClerkUser } from "../lib/auth";
import { normalizeWalletAddress, verifyWalletMessage } from "../lib/wallet-proof";

const router: IRouter = Router();
const challengeLifetimeMs = 5 * 60 * 1000;

function walletResponse(wallet: typeof memberWalletsTable.$inferSelect) {
  return {
    id: wallet.id,
    chain: wallet.chain,
    address: wallet.address,
    verifiedAt: wallet.verifiedAt,
    publicVisible: wallet.publicVisible,
  };
}

router.post("/wallets/challenges", requireClerkUser, async (req, res) => {
  const parsed = CreateWalletChallengeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Choose Solana, Ethereum, Base, or Polygon and enter a valid wallet address." });
    return;
  }

  const userId = res.locals.clerkUserId as string;
  const address = normalizeWalletAddress(parsed.data.chain, parsed.data.address);
  if (!address) {
    res.status(400).json({ error: "That address is not valid for the selected network." });
    return;
  }

  const now = new Date();
  const recentChallenges = await db
    .select({ value: count() })
    .from(walletChallengesTable)
    .where(
      and(
        eq(walletChallengesTable.clerkUserId, userId),
        gt(walletChallengesTable.createdAt, new Date(now.getTime() - 60_000)),
      ),
    );
  if ((recentChallenges[0]?.value ?? 0) >= 5) {
    res.status(429).json({ error: "Wait a minute before requesting another wallet verification." });
    return;
  }

  const id = randomUUID();
  const nonce = randomBytes(24).toString("hex");
  const expiresAt = new Date(now.getTime() + challengeLifetimeMs);
  const message = [
    "APEGRV wallet ownership proof",
    "This message verifies control of the wallet address only.",
    "It does not authorize a transfer, token approval, or other wallet action.",
    `Network: ${parsed.data.chain}`,
    `Address: ${address}`,
    `Nonce: ${nonce}`,
    `Expires: ${expiresAt.toISOString()}`,
  ].join("\n");

  await db.insert(walletChallengesTable).values({
    id,
    clerkUserId: userId,
    chain: parsed.data.chain,
    address,
    message,
    expiresAt,
  });

  res.status(201).json({ id, message, expiresAt });
});

router.post("/wallets/challenges/:challengeId/verify", requireClerkUser, async (req, res) => {
  const params = VerifyWalletChallengeParams.safeParse({ challengeId: req.params.challengeId });
  const body = VerifyWalletChallengeBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "The wallet verification request is invalid." });
    return;
  }

  const userId = res.locals.clerkUserId as string;
  const [challenge] = await db
    .select()
    .from(walletChallengesTable)
    .where(and(eq(walletChallengesTable.id, params.data.challengeId), eq(walletChallengesTable.clerkUserId, userId)))
    .limit(1);
  if (!challenge || challenge.consumedAt || challenge.expiresAt <= new Date()) {
    res.status(410).json({ error: "This wallet challenge expired or was already used. Request a new one." });
    return;
  }

  const signatureValid = await verifyWalletMessage(
    challenge.chain,
    challenge.address,
    challenge.message,
    body.data.signature,
  );

  if (!signatureValid) {
    res.status(400).json({ error: "The wallet signature did not match this challenge." });
    return;
  }

  try {
    const wallet = await db.transaction(async (tx) => {
      const [consumed] = await tx
        .update(walletChallengesTable)
        .set({ consumedAt: new Date() })
        .where(
          and(
            eq(walletChallengesTable.id, challenge.id),
            eq(walletChallengesTable.clerkUserId, userId),
            isNull(walletChallengesTable.consumedAt),
            gt(walletChallengesTable.expiresAt, new Date()),
          ),
        )
        .returning({ id: walletChallengesTable.id });
      if (!consumed) return null;

      const [inserted] = await tx
        .insert(memberWalletsTable)
        .values({
          clerkUserId: userId,
          chain: challenge.chain,
          address: challenge.address,
        })
        .onConflictDoNothing()
        .returning();
      if (inserted) return inserted;

      const [existing] = await tx
        .select()
        .from(memberWalletsTable)
        .where(
          and(
            eq(memberWalletsTable.clerkUserId, userId),
            eq(memberWalletsTable.chain, challenge.chain),
            eq(memberWalletsTable.address, challenge.address),
          ),
        )
        .limit(1);
      if (existing) return existing;
      throw new Error("Wallet is already linked to another profile or another address is linked for this network.");
    });

    if (!wallet) {
      res.status(410).json({ error: "This wallet challenge was already used. Request a new one." });
      return;
    }
    res.json(walletResponse(wallet));
  } catch (error) {
    req.log.warn({ err: error }, "Wallet link could not be saved");
    res.status(409).json({ error: "This wallet is already linked to another profile or another wallet is linked for this network." });
  }
});

router.patch("/wallets/:walletId", requireClerkUser, async (req, res) => {
  const params = UpdateMemberWalletParams.safeParse({ walletId: req.params.walletId });
  const body = UpdateMemberWalletBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "The wallet visibility request is invalid." });
    return;
  }

  const [wallet] = await db
    .update(memberWalletsTable)
    .set({ publicVisible: body.data.publicVisible })
    .where(
      and(
        eq(memberWalletsTable.id, params.data.walletId),
        eq(memberWalletsTable.clerkUserId, res.locals.clerkUserId as string),
      ),
    )
    .returning();
  if (!wallet) {
    res.status(404).json({ error: "Wallet link not found." });
    return;
  }
  res.json(walletResponse(wallet));
});

router.delete("/wallets/:walletId", requireClerkUser, async (req, res) => {
  const params = DeleteMemberWalletParams.safeParse({ walletId: req.params.walletId });
  if (!params.success) {
    res.status(400).json({ error: "Invalid wallet id." });
    return;
  }

  const [wallet] = await db
    .delete(memberWalletsTable)
    .where(
      and(
        eq(memberWalletsTable.id, params.data.walletId),
        eq(memberWalletsTable.clerkUserId, res.locals.clerkUserId as string),
      ),
    )
    .returning({ id: memberWalletsTable.id });
  if (!wallet) {
    res.status(404).json({ error: "Wallet link not found." });
    return;
  }
  res.status(204).end();
});

export default router;
