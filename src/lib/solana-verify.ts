/** Checks that a Solana transaction really is the payment we asked for. */

export interface ParsedSolanaTx {
  /** Unix seconds the transaction landed. */
  blockTime?: number | null;
  meta: { err: unknown } | null;
  transaction: {
    message: {
      accountKeys: Array<{ pubkey: string }>;
      instructions: Array<{
        program?: string;
        parsed?: { type?: string; info?: { destination?: string; lamports?: number } };
      }>;
    };
  };
}

export interface ExpectedPayment {
  merchant: string;
  /** One-time address added to the transfer so the payment belongs to exactly one checkout. */
  reference: string;
  lamports: number;
  /** Unix seconds after which the quoted amount is no longer accepted. */
  payBefore: number;
}

export type PaymentCheck = { ok: true } | { ok: false; reason: string };

export function checkPayment(tx: ParsedSolanaTx, expected: ExpectedPayment): PaymentCheck {
  if (!tx.meta || tx.meta.err !== null)
    return { ok: false, reason: "The transaction failed on Solana." };
  const message = tx.transaction.message;
  if (!message.accountKeys.some((key) => key.pubkey === expected.reference))
    return { ok: false, reason: "This transaction belongs to a different checkout." };
  if (typeof tx.blockTime !== "number" || tx.blockTime > expected.payBefore)
    return { ok: false, reason: "This price quote expired before the payment was sent." };
  let received = 0;
  for (const instruction of message.instructions) {
    const info = instruction.parsed?.info;
    if (
      instruction.program === "system" &&
      instruction.parsed?.type === "transfer" &&
      info?.destination === expected.merchant &&
      typeof info.lamports === "number"
    )
      received += info.lamports;
  }
  if (received < expected.lamports)
    return { ok: false, reason: "The amount sent is less than the plan price." };
  return { ok: true };
}

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function base58Encode(bytes: Uint8Array): string {
  let value = 0n;
  for (const byte of bytes) value = value * 256n + BigInt(byte);
  let out = "";
  while (value > 0n) {
    out = ALPHABET.charAt(Number(value % 58n)) + out;
    value /= 58n;
  }
  for (const byte of bytes) {
    if (byte !== 0) break;
    out = "1" + out;
  }
  return out;
}

export const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const SOLANA_SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;
