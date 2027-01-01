import { createHmac, timingSafeEqual } from "node:crypto";
import { getAuth } from "@clerk/express";
import type { Request, RequestHandler } from "express";

export const OWNER_SESSION_COOKIE = "apegrv_commander_session";
export const OWNER_SESSION_TTL_MS = 8 * 60 * 60 * 1000;

type OwnerSessionPayload = {
  userId: string;
  expiresAt: number;
};

export function getClerkUserId(req: Request): string | undefined {
  return getAuth(req).userId ?? undefined;
}

export function ownerSessionConfigured(): boolean {
  return Boolean(process.env.APEGRV_CHAT_PASSWORD && process.env.SESSION_SECRET);
}

function signature(payload: string): Buffer | null {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return null;
  return createHmac("sha256", secret).update(payload).digest();
}

function safeEqual(left: Buffer, right: Buffer): boolean {
  return left.length === right.length && timingSafeEqual(left, right);
}

export function matchesOwnerPassphrase(candidate: string): boolean {
  const expected = process.env.APEGRV_CHAT_PASSWORD;
  if (!expected) return false;

  const candidateHash = createHmac("sha256", "apegrv-owner-passphrase")
    .update(candidate)
    .digest();
  const expectedHash = createHmac("sha256", "apegrv-owner-passphrase")
    .update(expected)
    .digest();
  return safeEqual(candidateHash, expectedHash);
}

export function createOwnerSessionToken(userId: string, expiresAt: number): string {
  const payload = Buffer.from(JSON.stringify({ userId, expiresAt } satisfies OwnerSessionPayload)).toString(
    "base64url",
  );
  const signed = signature(payload);
  if (!signed) throw new Error("SESSION_SECRET is required for owner sessions.");
  return `${payload}.${signed.toString("base64url")}`;
}

export function readOwnerSessionExpiry(
  token: string | undefined,
  expectedUserId: string,
): number | undefined {
  if (!token || !process.env.SESSION_SECRET) return undefined;
  const [payload, encodedSignature, extra] = token.split(".");
  if (!payload || !encodedSignature || extra) return undefined;

  const expectedSignature = signature(payload);
  let actualSignature: Buffer;
  try {
    actualSignature = Buffer.from(encodedSignature, "base64url");
  } catch {
    return undefined;
  }
  if (!expectedSignature || !safeEqual(expectedSignature, actualSignature)) return undefined;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as OwnerSessionPayload;
    if (
      decoded.userId !== expectedUserId ||
      !Number.isFinite(decoded.expiresAt) ||
      decoded.expiresAt <= Date.now()
    ) {
      return undefined;
    }
    return decoded.expiresAt;
  } catch {
    return undefined;
  }
}

export const requireClerkUser: RequestHandler = (req, res, next) => {
  const userId = getClerkUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Sign in is required." });
    return;
  }
  res.locals.clerkUserId = userId;
  next();
};

export const requireOwnerSession: RequestHandler = (req, res, next) => {
  const userId = res.locals.clerkUserId as string | undefined;
  if (!userId) {
    res.status(401).json({ error: "Sign in is required." });
    return;
  }
  if (!ownerSessionConfigured()) {
    res.status(503).json({ error: "Owner access is not configured." });
    return;
  }
  const token = req.cookies?.[OWNER_SESSION_COOKIE] as string | undefined;
  if (!readOwnerSessionExpiry(token, userId)) {
    res.status(401).json({ error: "Owner session is required." });
    return;
  }
  next();
};
