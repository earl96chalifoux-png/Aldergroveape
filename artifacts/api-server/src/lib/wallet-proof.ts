import { createPublicKey, verify as verifyEd25519 } from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import { isAddress, isHex, verifyMessage } from "viem";

const ed25519SpkiPrefix = Buffer.from("302a300506032b6570032100", "hex");
const allowedChains = new Set(["solana", "ethereum", "base", "polygon"]);

export type SupportedWalletChain = "solana" | "ethereum" | "base" | "polygon";

export function normalizeWalletAddress(chain: string, address: string): string | undefined {
  if (!allowedChains.has(chain)) return undefined;
  if (chain === "solana") {
    try {
      const publicKey = new PublicKey(address);
      if (!PublicKey.isOnCurve(publicKey.toBytes())) return undefined;
      return publicKey.toBase58();
    } catch {
      return undefined;
    }
  }
  return isAddress(address) ? address.toLowerCase() : undefined;
}

function verifySolanaMessage(address: string, message: string, encodedSignature: string): boolean {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encodedSignature)) return false;
  const signature = Buffer.from(encodedSignature, "base64");
  if (signature.length !== 64) return false;

  try {
    const publicKey = new PublicKey(address).toBytes();
    const key = createPublicKey({
      key: Buffer.concat([ed25519SpkiPrefix, Buffer.from(publicKey)]),
      format: "der",
      type: "spki",
    });
    return verifyEd25519(null, Buffer.from(message, "utf8"), key, signature);
  } catch {
    return false;
  }
}

export async function verifyWalletMessage(
  chain: string,
  address: string,
  message: string,
  signature: string,
): Promise<boolean> {
  if (chain === "solana") return verifySolanaMessage(address, message, signature);
  if (!allowedChains.has(chain) || !isAddress(address) || !isHex(signature)) return false;

  try {
    return await verifyMessage({
      address: address as `0x${string}`,
      message,
      signature: signature as `0x${string}`,
    });
  } catch {
    return false;
  }
}
