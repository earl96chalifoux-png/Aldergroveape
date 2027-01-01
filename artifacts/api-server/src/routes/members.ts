import { and, eq, gt } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  db,
  membershipsTable,
  memberProfilesTable,
  memberWalletsTable,
} from "@workspace/db";
import {
  GetPublicMemberProfileParams,
  UpsertMyMemberProfileBody,
} from "@workspace/api-zod";
import { requireClerkUser } from "../lib/auth";

const router: IRouter = Router();

function cleanText(value: string): string {
  return value.trim().replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ");
}

router.get("/profiles/me", requireClerkUser, async (_req, res) => {
  const userId = res.locals.clerkUserId as string;
  const [profileRows, walletRows, membershipRows] = await Promise.all([
    db.select().from(memberProfilesTable).where(eq(memberProfilesTable.clerkUserId, userId)).limit(1),
    db
      .select({
        id: memberWalletsTable.id,
        chain: memberWalletsTable.chain,
        address: memberWalletsTable.address,
        verifiedAt: memberWalletsTable.verifiedAt,
        publicVisible: memberWalletsTable.publicVisible,
      })
      .from(memberWalletsTable)
      .where(eq(memberWalletsTable.clerkUserId, userId)),
    db
      .select({ expiresAt: membershipsTable.expiresAt })
      .from(membershipsTable)
      .where(eq(membershipsTable.clerkUserId, userId))
      .limit(1),
  ]);

  const membership = membershipRows[0];
  res.json({
    profile: profileRows[0]
      ? {
          handle: profileRows[0].handle,
          displayName: profileRows[0].displayName,
          createdAt: profileRows[0].createdAt,
          updatedAt: profileRows[0].updatedAt,
        }
      : null,
    wallets: walletRows,
    membership: {
      active: Boolean(membership && membership.expiresAt > new Date()),
      expiresAt: membership?.expiresAt ?? null,
    },
  });
});

router.put("/profiles/me", requireClerkUser, async (req, res) => {
  const parsed = UpsertMyMemberProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Use a 3–24 character lowercase handle and a display name up to 32 characters." });
    return;
  }

  const userId = res.locals.clerkUserId as string;
  const displayName = cleanText(parsed.data.displayName);
  if (displayName.length < 2 || displayName.length > 32) {
    res.status(400).json({ error: "The display name must be 2–32 characters." });
    return;
  }

  const now = new Date();
  try {
    const [profile] = await db
      .insert(memberProfilesTable)
      .values({
        clerkUserId: userId,
        handle: parsed.data.handle,
        displayName,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: memberProfilesTable.clerkUserId,
        set: {
          handle: parsed.data.handle,
          displayName,
          updatedAt: now,
        },
      })
      .returning({
        handle: memberProfilesTable.handle,
        displayName: memberProfilesTable.displayName,
        createdAt: memberProfilesTable.createdAt,
        updatedAt: memberProfilesTable.updatedAt,
      });
    res.json(profile);
  } catch (error) {
    req.log.warn({ err: error }, "Member profile save rejected");
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      res.status(409).json({ error: "That handle is already in use. Choose another handle." });
      return;
    }
    res.status(500).json({ error: "The profile could not be saved. Try again." });
  }
});

router.get("/profiles/:handle", async (req, res) => {
  const parsed = GetPublicMemberProfileParams.safeParse({ handle: req.params.handle });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid member handle." });
    return;
  }

  const handle = parsed.data.handle.toLowerCase();
  const [profile] = await db
    .select({
      clerkUserId: memberProfilesTable.clerkUserId,
      handle: memberProfilesTable.handle,
      displayName: memberProfilesTable.displayName,
    })
    .from(memberProfilesTable)
    .where(eq(memberProfilesTable.handle, handle))
    .limit(1);
  if (!profile) {
    res.status(404).json({ error: "Member profile not found." });
    return;
  }

  const wallets = await db
    .select({
      chain: memberWalletsTable.chain,
      address: memberWalletsTable.address,
    })
    .from(memberWalletsTable)
    .where(and(eq(memberWalletsTable.clerkUserId, profile.clerkUserId), eq(memberWalletsTable.publicVisible, true)));

  res.json({ handle: profile.handle, displayName: profile.displayName, wallets });
});

export default router;
