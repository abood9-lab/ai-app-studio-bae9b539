/** Browser-only helpers for paying with the Phantom wallet. Call from event handlers only. */

import type { Blockhash } from "@solana/web3.js";

interface PhantomKey {
  toString(): string;
}
export interface PhantomProvider {
  isPhantom?: boolean;
  publicKey: PhantomKey | null;
  connect(): Promise<{ publicKey: PhantomKey }>;
  signAndSendTransaction(transaction: unknown): Promise<{ signature: string }>;
}

export function getPhantom(): PhantomProvider | null {
  const w = window as unknown as {
    phantom?: { solana?: PhantomProvider };
    solana?: PhantomProvider;
  };
  const provider = w.phantom?.solana ?? w.solana;
  return provider?.isPhantom ? provider : null;
}

/** Where to send someone without Phantom: the app's in-wallet browser on phones, the download page otherwise. */
export function phantomGetUrl(): string {
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent))
    return `https://phantom.app/ul/browse/${encodeURIComponent(window.location.href)}?ref=${encodeURIComponent(window.location.origin)}`;
  return "https://phantom.app/download";
}

export interface CheckoutIntent {
  reference: string;
  merchant: string;
  lamports: number;
  blockhash: string;
}

/** Asks Phantom to sign and send the transfer; resolves with the transaction signature. */
export async function sendPayment(
  provider: PhantomProvider,
  wallet: string,
  intent: CheckoutIntent,
): Promise<string> {
  const { PublicKey, SystemProgram, Transaction } = await import("@solana/web3.js");
  const payer = new PublicKey(wallet);
  const transfer = SystemProgram.transfer({
    fromPubkey: payer,
    toPubkey: new PublicKey(intent.merchant),
    lamports: intent.lamports,
  });
  // The reference ties this transfer to one checkout without moving any funds to it.
  transfer.keys.push({
    pubkey: new PublicKey(intent.reference),
    isSigner: false,
    isWritable: false,
  });
  const transaction = new Transaction();
  transaction.feePayer = payer;
  transaction.recentBlockhash = intent.blockhash as Blockhash;
  transaction.add(transfer);
  const { signature } = await provider.signAndSendTransaction(transaction);
  return signature;
}
