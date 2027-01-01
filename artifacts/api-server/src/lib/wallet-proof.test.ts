import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import test from "node:test";
import { PublicKey } from "@solana/web3.js";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { normalizeWalletAddress, verifyWalletMessage } from "./wallet-proof";

test("Solana proof accepts the address owner's exact message signature", async () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicBytes = publicKey.export({ format: "der", type: "spki" }).subarray(-32);
  const address = new PublicKey(publicBytes).toBase58();
  const message = "APEGRV wallet ownership proof\nnonce: test-only";
  const signature = sign(null, Buffer.from(message, "utf8"), privateKey).toString("base64");

  assert.equal(normalizeWalletAddress("solana", address), address);
  assert.equal(await verifyWalletMessage("solana", address, message, signature), true);
  assert.equal(await verifyWalletMessage("solana", address, `${message}\nchanged`, signature), false);
  assert.equal(await verifyWalletMessage("solana", address, message, signature.slice(4)), false);
});

test("EVM proof verifies the wallet signature without storing a key", async () => {
  const account = privateKeyToAccount(generatePrivateKey());
  const message = "APEGRV wallet ownership proof\nnonce: test-only";
  const signature = await account.signMessage({ message });

  assert.equal(normalizeWalletAddress("ethereum", account.address), account.address.toLowerCase());
  assert.equal(await verifyWalletMessage("ethereum", account.address, message, signature), true);
  assert.equal(await verifyWalletMessage("base", account.address, `${message}\nchanged`, signature), false);
  assert.equal(normalizeWalletAddress("solana", account.address), undefined);
});

test("unsupported chains and invalid addresses are rejected", () => {
  assert.equal(normalizeWalletAddress("bitcoin", "0x0000000000000000000000000000000000000000"), undefined);
  assert.equal(normalizeWalletAddress("ethereum", "not-an-address"), undefined);
  assert.equal(normalizeWalletAddress("base", "not-an-address"), undefined);
  assert.equal(normalizeWalletAddress("polygon", "not-an-address"), undefined);
});
