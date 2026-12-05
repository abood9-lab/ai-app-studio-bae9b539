import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  MERCHANT_WALLET,
  PLANS,
  activePlan,
  isPaidPlan,
  limitFor,
  limitReachedMessage,
  nextExpiry,
  nextResetAt,
  lamportsForPlan,
  QUOTE_MINUTES,
  purchaseBlockReason,
  utcDay,
  type PaidPlanId,
  type PlanId,
  type SubscriptionRecord,
  type UsageKind,
} from "./plans";
import { base58Encode, checkPayment, type ParsedSolanaTx } from "./solana-verify";

export async function getSubscription(userId: string): Promise<SubscriptionRecord | null> {
  const { data, error } = await supabaseAdmin
    .from("subscriptions")
    .select("plan, expires_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Could not read the subscription");
  if (!data || !isPaidPlan(data.plan)) return null;
  return { plan: data.plan, expiresAt: data.expires_at };
}

export type UsageResult = { ok: true } | { ok: false; message: string };

/** Counts one use against today's allowance, or refuses when the plan's limit is reached. */
export async function consumeUsage(userId: string, kind: UsageKind): Promise<UsageResult> {
  let plan: PlanId;
  try {
    plan = activePlan(await getSubscription(userId), new Date());
  } catch {
    return { ok: false, message: "Could not check your plan right now. Please try again." };
  }
  const { data, error } = await supabaseAdmin.rpc("consume_usage", {
    _user: userId,
    _kind: kind,
    _limit: limitFor(plan, kind),
  });
  if (error) {
    console.error("[billing] consume_usage", error.message);
    return { ok: false, message: "Could not check your plan right now. Please try again." };
  }
  return data ? { ok: true } : { ok: false, message: limitReachedMessage(plan, kind) };
}

export async function releaseUsage(userId: string, kind: UsageKind): Promise<void> {
  await supabaseAdmin.rpc("release_usage", { _user: userId, _kind: kind });
}

export interface BillingStatus {
  plan: PlanId;
  expiresAt: string | null;
  usage: Record<UsageKind, number>;
  limits: Record<UsageKind, number>;
  resetsAt: string;
  paymentsReady: boolean;
  pending: Array<{ reference: string; plan: PaidPlanId; lamports: number; createdAt: string }>;
  history: Array<{ plan: PaidPlanId; lamports: number; signature: string; confirmedAt: string }>;
}

export async function getBillingStatus(userId: string): Promise<BillingStatus> {
  const now = new Date();
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const [sub, usageRes, paymentsRes] = await Promise.all([
    getSubscription(userId),
    supabaseAdmin.from("usage_daily").select("kind, count").eq("user_id", userId).eq("day", utcDay(now)),
    supabaseAdmin
      .from("payments")
      .select("reference, plan, lamports, signature, status, created_at, confirmed_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  const plan = activePlan(sub, now);
  const usage: Record<UsageKind, number> = { ai: 0, build: 0 };
  for (const row of usageRes.data ?? [])
    if (row.kind === "ai" || row.kind === "build") usage[row.kind] = row.count;
  const payments = (paymentsRes.data ?? []).filter((row) => isPaidPlan(row.plan));
  return {
    plan,
    expiresAt: plan === "free" ? null : (sub?.expiresAt ?? null),
    usage,
    limits: PLANS[plan].limits,
    resetsAt: nextResetAt(now).toISOString(),
    paymentsReady: MERCHANT_WALLET !== "",
    pending: payments
      .filter((row) => row.status === "pending" && row.created_at > since)
      .slice(0, 3)
      .map((row) => ({
        reference: row.reference,
        plan: row.plan as PaidPlanId,
        lamports: Number(row.lamports),
        createdAt: row.created_at,
      })),
    history: payments
      .filter((row) => row.status === "confirmed" && row.signature && row.confirmed_at)
      .slice(0, 5)
      .map((row) => ({
        plan: row.plan as PaidPlanId,
        lamports: Number(row.lamports),
        signature: row.signature as string,
        confirmedAt: row.confirmed_at as string,
      })),
  };
}

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const url = process.env["SOLANA_RPC_URL"]?.trim() || "https://api.mainnet-beta.solana.com";
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!res.ok) throw new Error(`Solana network error (${res.status})`);
  const body = (await res.json()) as { result?: T; error?: { message?: string } };
  if (body.error) throw new Error(body.error.message ?? "Solana network error");
  return body.result as T;
}

/** Current SOL price in US dollars, from the first source that answers. */
async function solUsdPrice(): Promise<number> {
  const sources: Array<{ url: string; read: (body: unknown) => unknown }> = [
    {
      url: "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd",
      read: (body) => (body as { solana?: { usd?: number } }).solana?.usd,
    },
    {
      url: "https://api.coinbase.com/v2/prices/SOL-USD/spot",
      read: (body) => Number((body as { data?: { amount?: string } }).data?.amount),
    },
    {
      url: "https://api.kraken.com/0/public/Ticker?pair=SOLUSD",
      read: (body) =>
        Number((body as { result?: { SOLUSD?: { c?: string[] } } }).result?.SOLUSD?.c?.[0]),
    },
  ];
  for (const source of sources) {
    try {
      const res = await fetch(source.url, { headers: { Accept: "application/json" } });
      if (!res.ok) continue;
      const price = source.read(await res.json());
      if (typeof price === "number" && Number.isFinite(price) && price > 0) return price;
    } catch {
      // try the next source
    }
  }
  throw new Error("SOL price unavailable");
}

export type IntentResult =
  | {
      ok: true;
      reference: string;
      merchant: string;
      lamports: number;
      blockhash: string;
      balanceLamports: number;
    }
  | { ok: false; error: string };

/** Opens a checkout: a one-time reference that the payer's transfer must carry. */
export async function createPaymentIntent(
  userId: string,
  plan: PaidPlanId,
  wallet: string,
): Promise<IntentResult> {
  if (!MERCHANT_WALLET) return { ok: false, error: "Payments are not switched on yet." };
  const blocked = purchaseBlockReason(await getSubscription(userId), plan, new Date());
  if (blocked) return { ok: false, error: blocked };

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await supabaseAdmin
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gt("created_at", hourAgo);
  if ((count ?? 0) >= 20)
    return { ok: false, error: "Too many checkout attempts. Please try again in an hour." };

  let lamports: number;
  try {
    lamports = lamportsForPlan(plan, await solUsdPrice());
  } catch (err) {
    console.error("[billing] price", err);
    return { ok: false, error: "Could not get the current SOL price. Please try again." };
  }

  let blockhash: string;
  let balanceLamports: number;
  try {
    const [latest, balance] = await Promise.all([
      rpc<{ value: { blockhash: string } }>("getLatestBlockhash", [{ commitment: "confirmed" }]),
      rpc<{ value: number }>("getBalance", [wallet, { commitment: "confirmed" }]),
    ]);
    blockhash = latest.value.blockhash;
    balanceLamports = balance.value;
  } catch (err) {
    console.error("[billing] intent rpc", err);
    return { ok: false, error: "The Solana network is busy. Please try again in a moment." };
  }

  const reference = base58Encode(crypto.getRandomValues(new Uint8Array(32)));
  const { error } = await supabaseAdmin
    .from("payments")
    .insert({ user_id: userId, plan, lamports, reference, wallet });
  if (error) return { ok: false, error: "Could not open the checkout. Please try again." };
  return { ok: true, reference, merchant: MERCHANT_WALLET, lamports, blockhash, balanceLamports };
}

export type ConfirmResult =
  | { status: "confirmed"; plan: PaidPlanId; expiresAt: string }
  | { status: "pending" }
  | { status: "failed"; error: string };

/** Verifies the payment on Solana and, only then, switches the plan on. */
export async function confirmPayment(
  userId: string,
  reference: string,
  reportedSignature: string | null,
): Promise<ConfirmResult> {
  const { data: payment } = await supabaseAdmin
    .from("payments")
    .select("id, plan, lamports, signature, status, created_at")
    .eq("user_id", userId)
    .eq("reference", reference)
    .maybeSingle();
  if (!payment || !isPaidPlan(payment.plan)) return { status: "failed", error: "Checkout not found." };
  const plan = payment.plan;
  if (payment.status === "confirmed") {
    const sub = await getSubscription(userId);
    return { status: "confirmed", plan, expiresAt: sub?.expiresAt ?? "" };
  }
  if (payment.status === "failed") return { status: "failed", error: "This payment failed." };

  let signature = payment.signature ?? reportedSignature;
  try {
    if (!signature) {
      // Find the transfer by its one-time reference, so a closed tab never loses a payment.
      const found = await rpc<Array<{ signature: string }>>("getSignaturesForAddress", [
        reference,
        { limit: 1, commitment: "confirmed" },
      ]);
      signature = found[0]?.signature ?? null;
    }
    if (!signature) return { status: "pending" };

    const tx = await rpc<ParsedSolanaTx | null>("getTransaction", [
      signature,
      { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 },
    ]);
    if (!tx) return { status: "pending" };

    const check = checkPayment(tx, {
      merchant: MERCHANT_WALLET,
      reference,
      lamports: Number(payment.lamports),
      payBefore: Math.floor(new Date(payment.created_at).getTime() / 1000) + QUOTE_MINUTES * 60,
    });
    if (!check.ok) {
      await supabaseAdmin.from("payments").update({ status: "failed" }).eq("id", payment.id);
      return { status: "failed", error: check.reason };
    }
  } catch (err) {
    console.error("[billing] confirm rpc", err);
    return { status: "pending" };
  }

  // Claim the payment first: only one request can move it out of "pending".
  const now = new Date();
  const { data: claimed, error: claimError } = await supabaseAdmin
    .from("payments")
    .update({ status: "confirmed", signature, confirmed_at: now.toISOString() })
    .eq("id", payment.id)
    .eq("status", "pending")
    .select("id");
  if (claimError)
    return { status: "failed", error: "This transaction was already used for another checkout." };
  if (!claimed?.length) return { status: "pending" };

  const expiresAt = nextExpiry(await getSubscription(userId), plan, now).toISOString();
  const { error: subError } = await supabaseAdmin.from("subscriptions").upsert({
    user_id: userId,
    plan,
    expires_at: expiresAt,
    source: "payment",
    updated_at: now.toISOString(),
  });
  if (subError) {
    await supabaseAdmin
      .from("payments")
      .update({ status: "pending", confirmed_at: null })
      .eq("id", payment.id);
    return { status: "pending" };
  }
  return { status: "confirmed", plan, expiresAt };
}
