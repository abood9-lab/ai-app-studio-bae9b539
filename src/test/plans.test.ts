import { describe, expect, it } from "vitest";
import {
  PLANS,
  activePlan,
  nextExpiry,
  nextResetAt,
  lamportsForPlan,
  purchaseBlockReason,
  withinLimit,
} from "@/lib/plans";
import { base58Encode, checkPayment, type ParsedSolanaTx } from "@/lib/solana-verify";

const now = new Date("2026-12-01T16:00:00Z");

describe("plan prices", () => {
  it("charges 9, 25 and 59 dollars", () => {
    expect(PLANS.free.priceUsd).toBe(0);
    expect(PLANS.starter.priceUsd).toBe(9);
    expect(PLANS.pro.priceUsd).toBe(25);
    expect(PLANS.enterprise.priceUsd).toBe(59);
  });

  it("converts dollars to SOL at the live rate, never rounding below the price", () => {
    expect(lamportsForPlan("pro", 50)).toBe(500_000_000);
    expect(lamportsForPlan("starter", 70)).toBe(128_571_429);
    expect(() => lamportsForPlan("pro", 0)).toThrow();
  });
});

describe("plan limits", () => {
  it("never lets a plan go past its daily limit", () => {
    for (const plan of Object.values(PLANS)) {
      expect(withinLimit(plan.id, "ai", plan.limits.ai - 1)).toBe(true);
      expect(withinLimit(plan.id, "ai", plan.limits.ai)).toBe(false);
      expect(withinLimit(plan.id, "build", plan.limits.build)).toBe(false);
    }
  });

  it("gives higher plans more than lower ones", () => {
    expect(PLANS.free.limits.ai).toBeLessThan(PLANS.starter.limits.ai);
    expect(PLANS.starter.limits.ai).toBeLessThan(PLANS.pro.limits.ai);
    expect(PLANS.pro.limits.ai).toBeLessThan(PLANS.enterprise.limits.ai);
  });

  it("renews the allowance at the next UTC midnight", () => {
    expect(nextResetAt(now).toISOString()).toBe("2026-12-02T00:00:00.000Z");
  });
});

describe("active plan", () => {
  it("is Free without a subscription or after it ends", () => {
    expect(activePlan(null, now)).toBe("free");
    expect(activePlan({ plan: "pro", expiresAt: "2026-12-01T15:59:59Z" }, now)).toBe("free");
  });

  it("keeps a running or never-ending plan", () => {
    expect(activePlan({ plan: "pro", expiresAt: "2026-12-02T00:00:00Z" }, now)).toBe("pro");
    expect(activePlan({ plan: "enterprise", expiresAt: null }, now)).toBe("enterprise");
  });
});

describe("buying a plan", () => {
  it("allows upgrades and renewals but not paying for less", () => {
    const pro = { plan: "pro" as const, expiresAt: "2026-12-10T00:00:00Z" };
    expect(purchaseBlockReason(null, "starter", now)).toBeNull();
    expect(purchaseBlockReason(pro, "enterprise", now)).toBeNull();
    expect(purchaseBlockReason(pro, "pro", now)).toBeNull();
    expect(purchaseBlockReason(pro, "starter", now)).not.toBeNull();
    expect(purchaseBlockReason({ plan: "enterprise", expiresAt: null }, "enterprise", now)).not.toBeNull();
  });

  it("runs 30 days, added to the time left when renewing", () => {
    expect(nextExpiry(null, "pro", now).toISOString()).toBe("2026-12-31T16:00:00.000Z");
    expect(
      nextExpiry({ plan: "pro", expiresAt: "2026-12-10T00:00:00Z" }, "pro", now).toISOString(),
    ).toBe("2027-01-09T00:00:00.000Z");
    expect(
      nextExpiry({ plan: "starter", expiresAt: "2026-12-10T00:00:00Z" }, "pro", now).toISOString(),
    ).toBe("2026-12-31T16:00:00.000Z");
  });
});

describe("payment verification", () => {
  const expected = { merchant: "MERCHANT", reference: "REF", lamports: 300_000_000, payBefore: 2000 };
  const tx = (over: {
    err?: unknown;
    keys?: string[];
    destination?: string;
    lamports?: number;
    blockTime?: number;
  }): ParsedSolanaTx => ({
    blockTime: over.blockTime ?? 1500,
    meta: { err: over.err ?? null },
    transaction: {
      message: {
        accountKeys: (over.keys ?? ["PAYER", "MERCHANT", "REF"]).map((pubkey) => ({ pubkey })),
        instructions: [
          {
            program: "system",
            parsed: {
              type: "transfer",
              info: {
                destination: over.destination ?? "MERCHANT",
                lamports: over.lamports ?? 300_000_000,
              },
            },
          },
        ],
      },
    },
  });

  it("accepts the exact transfer", () => {
    expect(checkPayment(tx({}), expected)).toEqual({ ok: true });
  });

  it("rejects a failed, underpaid, misdirected or foreign transaction", () => {
    expect(checkPayment(tx({ err: { InstructionError: [] } }), expected).ok).toBe(false);
    expect(checkPayment(tx({ lamports: 299_999_999 }), expected).ok).toBe(false);
    expect(checkPayment(tx({ destination: "SOMEONE" }), expected).ok).toBe(false);
    expect(checkPayment(tx({ keys: ["PAYER", "MERCHANT", "OTHER_REF"] }), expected).ok).toBe(false);
  });

  it("rejects a payment sent after the price quote expired", () => {
    expect(checkPayment(tx({ blockTime: 2001 }), expected).ok).toBe(false);
  });

  it("encodes references as base58", () => {
    expect(base58Encode(new Uint8Array([0, 0, 1]))).toBe("112");
    expect(base58Encode(new Uint8Array(32).fill(255))).toMatch(/^[1-9A-HJ-NP-Za-km-z]{43,44}$/);
  });
});
