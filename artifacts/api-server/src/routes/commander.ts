import { asc, desc, eq, gte, lt } from "drizzle-orm";
import { Router, type IRouter } from "express";
import { db, commanderLoginAttemptsTable, communityMessagesTable, dailyUsageTable } from "@workspace/db";
import {
  CreateCommanderSessionBody,
  DeleteCommunityMessageAsOwnerParams,
  GetCommanderUsageQueryParams,
  SendCommanderChatMessageBody,
} from "@workspace/api-zod";
import {
  createOwnerSessionToken,
  getClerkUserId,
  matchesOwnerPassphrase,
  OWNER_SESSION_COOKIE,
  OWNER_SESSION_TTL_MS,
  ownerSessionConfigured,
  readOwnerSessionExpiry,
  requireClerkUser,
  requireOwnerSession,
} from "../lib/auth";
import { incrementUsage, utcDay } from "../lib/usage";

const router: IRouter = Router();
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const MAX_LOGIN_FAILURES = 5;

async function clearExpiredLoginAttempts() {
  await db
    .delete(commanderLoginAttemptsTable)
    .where(
      lt(
        commanderLoginAttemptsTable.windowStartedAt,
        new Date(Date.now() - LOGIN_WINDOW_MS),
      ),
    );
}

function genericGuideAnswer(message: string): string {
  const question = message.toLowerCase();
  if (/seed phrase|private key|wallet|signature/.test(question)) {
    return "Never share a seed phrase or private key. Wallet links are non-custodial; a member signs only the clearly described ownership proof or payment in their own wallet. The app never holds signing authority.";
  }
  if (/buy|purchase|price|market cap|investment|trade|profit/.test(question)) {
    return "I cannot provide a verified trading signal or investment advice. Market data can be delayed or incomplete, and crypto assets are volatile. Membership payments require the member to review and approve a SOL transfer; the app never trades or moves funds autonomously.";
  }
  if (/mint|token|solana|address|ed[dD]mp/.test(question)) {
    return "The project-supplied Solana mint is EEdmpR5928RziGhdbnp9r5sKBqke1L4gkY9UuHempump. It has not been independently verified here; compare it with trusted project information and an explorer.";
  }
  if (/art vault|nft|minting|drop/.test(question)) {
    return "The Art Vault is a roadmap placeholder. No NFT sale or mint is active, and no prices, supply, or member benefits are defined here.";
  }
  if (/community|chat|post|moderation/.test(question)) {
    return "Community messages are public and stored until removed. Signed-in authors can remove their own messages, and the owner can remove any public message.";
  }
  if (/privacy|usage|analytics|tracking/.test(question)) {
    return "The Commander view shows daily aggregate counts only. It does not create unique visitor profiles or store IP addresses, device identifiers, or message content in usage analytics.";
  }
  if (/deploy|publish|announce|treasury|access|permission/.test(question)) {
    return "This local project guide cannot deploy, publish announcements, change access, manage a treasury, or make financial decisions. Keep those actions under human approval.";
  }
  if (/member|membership|profile/.test(question)) {
    return "A member profile uses a public alias. Wallet addresses stay hidden unless the member opts in. A verified one-time SOL payment grants 30 days of membership; this local guide does not collect identity documents.";
  }
  return "I am the local APEGRV project guide, not a direct chat with Replit Agent. I can answer basic project, community, privacy, membership, and read-only token questions. This room does not send messages to an external AI provider, and its transcript is not stored by the app.";
}

router.get("/commander/session", requireClerkUser, async (req, res) => {
  await clearExpiredLoginAttempts();
  const userId = getClerkUserId(req);
  const token = req.cookies?.[OWNER_SESSION_COOKIE] as string | undefined;
  const expiresAt = userId ? readOwnerSessionExpiry(token, userId) : undefined;

  res.json({
    authenticated: Boolean(expiresAt),
    configured: ownerSessionConfigured(),
    ...(expiresAt ? { expiresAt: new Date(expiresAt).toISOString() } : {}),
  });
});

router.post("/commander/session", requireClerkUser, async (req, res) => {
  if (!ownerSessionConfigured()) {
    res.status(503).json({ error: "Set APEGRV_CHAT_PASSWORD in Replit Secrets before opening owner tools." });
    return;
  }

  const parsed = CreateCommanderSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Passphrase is required." });
    return;
  }

  const userId = res.locals.clerkUserId as string;
  const now = new Date();
  await clearExpiredLoginAttempts();
  const [attempt] = await db
    .select()
    .from(commanderLoginAttemptsTable)
    .where(eq(commanderLoginAttemptsTable.clerkUserId, userId))
    .limit(1);
  if (
    attempt &&
    attempt.failures >= MAX_LOGIN_FAILURES &&
    now.getTime() - attempt.windowStartedAt.getTime() < LOGIN_WINDOW_MS
  ) {
    res.status(429).json({ error: "Too many attempts. Wait a few minutes before trying again." });
    return;
  }

  if (!matchesOwnerPassphrase(parsed.data.passphrase)) {
    const windowExpired =
      !attempt || now.getTime() - attempt.windowStartedAt.getTime() >= LOGIN_WINDOW_MS;
    if (windowExpired) {
      await db
        .insert(commanderLoginAttemptsTable)
        .values({ clerkUserId: userId, failures: 1, windowStartedAt: now })
        .onConflictDoUpdate({
          target: commanderLoginAttemptsTable.clerkUserId,
          set: { failures: 1, windowStartedAt: now },
        });
    } else {
      await db
        .update(commanderLoginAttemptsTable)
        .set({ failures: attempt.failures + 1 })
        .where(eq(commanderLoginAttemptsTable.clerkUserId, userId));
    }
    res.status(401).json({ error: "Passphrase was not accepted." });
    return;
  }

  await db
    .delete(commanderLoginAttemptsTable)
    .where(eq(commanderLoginAttemptsTable.clerkUserId, userId));
  const expiresAt = Date.now() + OWNER_SESSION_TTL_MS;
  const token = createOwnerSessionToken(userId, expiresAt);
  res.cookie(OWNER_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: OWNER_SESSION_TTL_MS,
    path: "/api",
  });
  res.json({ authenticated: true, configured: true, expiresAt: new Date(expiresAt).toISOString() });
});

router.delete("/commander/session", (req, res) => {
  res.clearCookie(OWNER_SESSION_COOKIE, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api",
  });
  res.status(204).end();
});

router.get("/commander/usage", requireClerkUser, requireOwnerSession, async (req, res) => {
  const parsed = GetCommanderUsageQueryParams.safeParse({ days: req.query.days });
  if (!parsed.success) {
    res.status(400).json({ error: "Choose between 7 and 90 days." });
    return;
  }

  const days = parsed.data.days;
  const today = utcDay();
  const startDate = new Date(`${today}T00:00:00.000Z`);
  startDate.setUTCDate(startDate.getUTCDate() - (days - 1));
  const start = startDate.toISOString().slice(0, 10);
  const rows = await db
    .select()
    .from(dailyUsageTable)
    .where(gte(dailyUsageTable.day, start))
    .orderBy(asc(dailyUsageTable.day));
  const byDay = new Map(rows.map((row) => [row.day, row]));
  const records = Array.from({ length: days }, (_, index) => {
    const date = new Date(`${start}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + index);
    const day = date.toISOString().slice(0, 10);
    const row = byDay.get(day);
    return {
      date: day,
      appViews: row?.appViews ?? 0,
      communityOpens: row?.communityOpens ?? 0,
      communityPosts: row?.communityPosts ?? 0,
      ownerChatMessages: row?.ownerChatMessages ?? 0,
      paymentConfirmations: row?.paymentConfirmations ?? 0,
      paymentFailures: row?.paymentFailures ?? 0,
      marketQuoteRequests: row?.marketQuoteRequests ?? 0,
      marketSimulations: row?.marketSimulations ?? 0,
    };
  });
  const totals = records.reduce(
    (total, row) => ({
      date: today,
      appViews: total.appViews + row.appViews,
      communityOpens: total.communityOpens + row.communityOpens,
      communityPosts: total.communityPosts + row.communityPosts,
      ownerChatMessages: total.ownerChatMessages + row.ownerChatMessages,
      paymentConfirmations: total.paymentConfirmations + row.paymentConfirmations,
      paymentFailures: total.paymentFailures + row.paymentFailures,
      marketQuoteRequests: total.marketQuoteRequests + row.marketQuoteRequests,
      marketSimulations: total.marketSimulations + row.marketSimulations,
    }),
    {
      date: today,
      appViews: 0,
      communityOpens: 0,
      communityPosts: 0,
      ownerChatMessages: 0,
      paymentConfirmations: 0,
      paymentFailures: 0,
      marketQuoteRequests: 0,
      marketSimulations: 0,
    },
  );

  res.json({ days, records, totals });
});

router.get("/commander/messages", requireClerkUser, requireOwnerSession, async (_req, res) => {
  const messages = await db
    .select({
      id: communityMessagesTable.id,
      displayName: communityMessagesTable.displayName,
      body: communityMessagesTable.body,
      createdAt: communityMessagesTable.createdAt,
      canDelete: communityMessagesTable.clerkUserId,
    })
    .from(communityMessagesTable)
    .orderBy(desc(communityMessagesTable.createdAt))
    .limit(100);
  res.json({ messages: messages.map(({ canDelete: _authorId, ...message }) => ({ ...message, canDelete: false })) });
});

router.delete(
  "/commander/messages/:messageId",
  requireClerkUser,
  requireOwnerSession,
  async (req, res) => {
    const parsed = DeleteCommunityMessageAsOwnerParams.safeParse({
      messageId: req.params.messageId,
    });
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid message id." });
      return;
    }

    const [deleted] = await db
      .delete(communityMessagesTable)
      .where(eq(communityMessagesTable.id, parsed.data.messageId))
      .returning({ id: communityMessagesTable.id });
    if (!deleted) {
      res.status(404).json({ error: "Message not found." });
      return;
    }
    res.status(204).end();
  },
);

router.post("/commander/chat", requireClerkUser, requireOwnerSession, async (req, res) => {
  const parsed = SendCommanderChatMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Message must be between 1 and 1200 characters." });
    return;
  }

  const message = parsed.data.message.trim();
  if (!message) {
    res.status(400).json({ error: "Message cannot be blank." });
    return;
  }
  const answer = genericGuideAnswer(message);
  await incrementUsage("ownerChatMessages");
  res.json({ answer, stored: false });
});

export default router;
