import { Connection, PublicKey } from "@solana/web3.js";

export const SOLANA_MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
);

export type ParsedPaymentTransaction = NonNullable<
  Awaited<ReturnType<Connection["getParsedTransaction"]>>
>;

export type PaymentQuoteForVerification = {
  createdAt: Date;
  expiresAt: Date;
  payerAddress: string;
  receiverAddress: string;
  amountLamports: string;
  memo: string;
};

export function membershipAmountLamports(usdCents: number, solUsd: number): bigint {
  if (!Number.isInteger(usdCents) || usdCents <= 0 || !Number.isFinite(solUsd) || solUsd <= 0) {
    throw new Error("A positive USD amount and live SOL price are required.");
  }
  return BigInt(Math.ceil((usdCents / 100 / solUsd) * 1_000_000_000));
}

export function formatSol(lamports: bigint): string {
  const whole = lamports / 1_000_000_000n;
  const fractional = (lamports % 1_000_000_000n).toString().padStart(9, "0").replace(/0+$/, "");
  return fractional ? `${whole}.${fractional}` : whole.toString();
}

export function isWithinQuoteWindow(
  createdAt: Date,
  expiresAt: Date,
  blockTimeSeconds: number | null | undefined,
): boolean {
  if (blockTimeSeconds == null || !Number.isFinite(blockTimeSeconds)) return false;
  const blockTimeMs = blockTimeSeconds * 1000;
  return blockTimeMs >= createdAt.getTime() - 5_000 && blockTimeMs <= expiresAt.getTime() + 5_000;
}

function parsedInstructionValue(instruction: unknown): Record<string, unknown> | undefined {
  if (typeof instruction !== "object" || instruction === null || !("parsed" in instruction)) {
    return undefined;
  }
  const parsed = (instruction as { parsed?: unknown }).parsed;
  if (typeof parsed !== "object" || parsed === null) return undefined;
  return parsed as Record<string, unknown>;
}

function instructionProgramId(instruction: unknown): string | undefined {
  if (typeof instruction !== "object" || instruction === null || !("programId" in instruction)) {
    return undefined;
  }
  const programId = (instruction as { programId?: unknown }).programId;
  if (programId instanceof PublicKey) return programId.toBase58();
  return typeof programId === "string" ? programId : undefined;
}

function instructionProgram(instruction: unknown): string | undefined {
  if (typeof instruction !== "object" || instruction === null || !("program" in instruction)) {
    return undefined;
  }
  const program = (instruction as { program?: unknown }).program;
  return typeof program === "string" ? program : undefined;
}

export function transactionMatchesMembershipQuote(
  transaction: ParsedPaymentTransaction,
  quote: PaymentQuoteForVerification,
): boolean {
  if (!transaction.meta || transaction.meta.err) return false;
  if (!isWithinQuoteWindow(quote.createdAt, quote.expiresAt, transaction.blockTime)) return false;

  const accountKeys = transaction.transaction.message.accountKeys;
  const feePayer = accountKeys[0];
  if (!feePayer || feePayer.pubkey.toBase58() !== quote.payerAddress || !feePayer.signer) {
    return false;
  }

  const instructions = transaction.transaction.message.instructions;
  if (instructions.length !== 2) return false;
  const transfers = instructions.filter((instruction) => {
    if (instructionProgram(instruction) !== "system") return false;
    return parsedInstructionValue(instruction)?.type === "transfer";
  });
  const memos = instructions.filter((instruction) => {
    return (
      instructionProgram(instruction) === "spl-memo" ||
      instructionProgramId(instruction) === SOLANA_MEMO_PROGRAM_ID.toBase58()
    );
  });
  if (transfers.length !== 1 || memos.length !== 1) return false;

  const parsedTransfer = parsedInstructionValue(transfers[0]);
  const info = parsedTransfer?.info;
  if (typeof info !== "object" || info === null) return false;
  const transferInfo = info as Record<string, unknown>;
  if (
    transferInfo.source !== quote.payerAddress ||
    transferInfo.destination !== quote.receiverAddress ||
    String(transferInfo.lamports) !== quote.amountLamports
  ) {
    return false;
  }

  const parsedMemo = parsedInstructionValue(memos[0]);
  return (
    parsedMemo?.memo === quote.memo ||
    (memos[0] as { parsed?: unknown }).parsed === quote.memo
  );
}
