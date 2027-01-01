import { and, count, desc, eq, gt } from "drizzle-orm";
import { Router, type IRouter } from "express";
import { db, communityMessagesTable } from "@workspace/db";
import {
  CreateCommunityMessageBody,
  DeleteOwnCommunityMessageParams,
} from "@workspace/api-zod";
import { getClerkUserId, requireClerkUser } from "../lib/auth";
import { incrementUsage } from "../lib/usage";

const router: IRouter = Router();

router.get("/community/messages", async (req, res) => {
  const viewerId = getClerkUserId(req);
  const rows = await db
    .select({
      id: communityMessagesTable.id,
      clerkUserId: communityMessagesTable.clerkUserId,
      displayName: communityMessagesTable.displayName,
      body: communityMessagesTable.body,
      createdAt: communityMessagesTable.createdAt,
    })
    .from(communityMessagesTable)
    .orderBy(desc(communityMessagesTable.createdAt))
    .limit(50);

  res.json({
    messages: rows.map(({ clerkUserId, ...message }) => ({
      ...message,
      canDelete: Boolean(viewerId && viewerId === clerkUserId),
    })),
  });
});

router.post("/community/messages", requireClerkUser, async (req, res) => {
  const userId = res.locals.clerkUserId as string;
  const parsed = CreateCommunityMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Use a display name up to 24 characters and a message up to 500 characters." });
    return;
  }

  const displayName = parsed.data.displayName.trim().replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ");
  const body = parsed.data.body.trim().replace(/\u0000/g, "");
  if (!displayName || displayName.length > 24 || !body || body.length > 500) {
    res.status(400).json({ error: "The display name or message is empty or too long." });
    return;
  }

  const recentPosts = await db
    .select({ value: count() })
    .from(communityMessagesTable)
    .where(
      and(
        eq(communityMessagesTable.clerkUserId, userId),
        gt(communityMessagesTable.createdAt, new Date(Date.now() - 60_000)),
      ),
    );
  if ((recentPosts[0]?.value ?? 0) >= 5) {
    res.status(429).json({ error: "Please wait before posting again." });
    return;
  }

  const [message] = await db
    .insert(communityMessagesTable)
    .values({ clerkUserId: userId, displayName, body })
    .returning({
      id: communityMessagesTable.id,
      displayName: communityMessagesTable.displayName,
      body: communityMessagesTable.body,
      createdAt: communityMessagesTable.createdAt,
    });

  await incrementUsage("communityPosts");
  res.status(201).json({ message: { ...message, canDelete: true } });
});

router.delete("/community/messages/:messageId", requireClerkUser, async (req, res) => {
  const parsed = DeleteOwnCommunityMessageParams.safeParse({ messageId: req.params.messageId });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid message id." });
    return;
  }

  const userId = res.locals.clerkUserId as string;
  const [deleted] = await db
    .delete(communityMessagesTable)
    .where(
      and(
        eq(communityMessagesTable.id, parsed.data.messageId),
        eq(communityMessagesTable.clerkUserId, userId),
      ),
    )
    .returning({ id: communityMessagesTable.id });

  if (!deleted) {
    res.status(404).json({ error: "Message not found." });
    return;
  }
  res.status(204).end();
});

export default router;
