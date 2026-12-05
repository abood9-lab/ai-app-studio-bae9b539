/** Plans, prices and daily limits. The single source for what each plan allows and costs. */

export const PLAN_IDS = ["free", "starter", "pro", "enterprise"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export type PaidPlanId = Exclude<PlanId, "free">;
export type UsageKind = "ai" | "build";

export const LAMPORTS_PER_SOL = 1_000_000_000;
/** How long one payment keeps a plan active. */
export const PLAN_PERIOD_DAYS = 30;
/** Solana address that receives payments. Payments stay switched off while this is empty. */
export const MERCHANT_WALLET: string = "84BEmMUHgrkdm4eor9RNRfTU9YACx6F6MAnLjE4C66uX";
/** How long a quoted SOL amount stays payable before a fresh quote is needed. */
export const QUOTE_MINUTES = 30;

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  /** Price for 30 days, in US dollars; charged in SOL at the rate when checkout opens. */
  priceUsd: number;
  /** Most uses allowed per UTC day. */
  limits: Record<UsageKind, number>;
  popular?: true;
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    tagline: "Try the builder every day at no cost.",
    priceUsd: 0,
    limits: { ai: 5, build: 1 },
  },
  starter: {
    id: "starter",
    name: "Starter",
    tagline: "For side projects and first releases.",
    priceUsd: 9,
    limits: { ai: 50, build: 5 },
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "For builders shipping apps every week.",
    priceUsd: 25,
    limits: { ai: 200, build: 20 },
    popular: true,
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    tagline: "For teams and studios building at scale.",
    priceUsd: 59,
    limits: { ai: 1000, build: 100 },
  },
};

export const USAGE_LABELS: Record<UsageKind, string> = {
  ai: "AI requests",
  build: "app builds",
};

export interface SubscriptionRecord {
  plan: PaidPlanId;
  /** ISO time the plan ends; null never ends. */
  expiresAt: string | null;
}

export function isPaidPlan(value: string): value is PaidPlanId {
  return value === "starter" || value === "pro" || value === "enterprise";
}

/** SOL amount (in lamports) worth the plan's dollar price; rounds up so a payment never falls short. */
export function lamportsForPlan(plan: PlanId, solUsd: number): number {
  if (!Number.isFinite(solUsd) || solUsd <= 0) throw new Error("Invalid SOL price");
  return Math.ceil((PLANS[plan].priceUsd / solUsd) * LAMPORTS_PER_SOL);
}

export function formatSol(lamports: number): string {
  return (lamports / LAMPORTS_PER_SOL).toLocaleString("en-US", { maximumFractionDigits: 4 });
}

function rank(plan: PlanId): number {
  return PLAN_IDS.indexOf(plan);
}

/** The plan in force right now: an ended subscription falls back to Free. */
export function activePlan(sub: SubscriptionRecord | null, now: Date): PlanId {
  if (!sub) return "free";
  if (sub.expiresAt !== null && new Date(sub.expiresAt).getTime() <= now.getTime()) return "free";
  return sub.plan;
}

export function limitFor(plan: PlanId, kind: UsageKind): number {
  return PLANS[plan].limits[kind];
}

/** Whether one more use fits inside the plan's daily limit. */
export function withinLimit(plan: PlanId, kind: UsageKind, usedToday: number): boolean {
  return usedToday < limitFor(plan, kind);
}

/** Why this plan cannot be bought now, or null when it can. */
export function purchaseBlockReason(
  sub: SubscriptionRecord | null,
  target: PaidPlanId,
  now: Date,
): string | null {
  const current = activePlan(sub, now);
  if (current === "free" || !sub) return null;
  if (rank(current) > rank(target)) return `Your ${PLANS[current].name} plan already includes more.`;
  if (current === target && sub.expiresAt === null)
    return `Your ${PLANS[current].name} plan never ends, so there is nothing to renew.`;
  return null;
}

/** When the plan ends after this payment: renewing the same plan adds to the time left. */
export function nextExpiry(sub: SubscriptionRecord | null, target: PaidPlanId, now: Date): Date {
  const periodMs = PLAN_PERIOD_DAYS * 24 * 60 * 60 * 1000;
  const renewing = sub !== null && activePlan(sub, now) === target && sub.expiresAt !== null;
  const start = renewing ? new Date(sub.expiresAt as string).getTime() : now.getTime();
  return new Date(start + periodMs);
}

/** The UTC day usage is counted against. */
export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** When today's allowance renews. */
export function nextResetAt(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}

export function limitReachedMessage(plan: PlanId, kind: UsageKind): string {
  const upgrade = plan === "enterprise" ? "" : " or upgrade on the Pricing page";
  return `You've used all ${limitFor(plan, kind)} ${USAGE_LABELS[kind]} in today's ${PLANS[plan].name} allowance. It renews at midnight UTC${upgrade}.`;
}
