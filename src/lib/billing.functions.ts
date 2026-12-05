import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SOLANA_ADDRESS, SOLANA_SIGNATURE } from "@/lib/solana-verify";

const paidPlan = z.enum(["starter", "pro", "enterprise"]);

/** The caller's plan, today's usage and recent payments. */
export const getBilling = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getBillingStatus } = await import("@/lib/billing.server");
    return getBillingStatus(context.userId);
  });

/** Opens a checkout for a plan, to be paid from the given wallet. */
export const startCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ plan: paidPlan, wallet: z.string().regex(SOLANA_ADDRESS) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const { createPaymentIntent } = await import("@/lib/billing.server");
    return createPaymentIntent(context.userId, data.plan, data.wallet);
  });

/** Checks the payment on Solana and switches the plan on once it is confirmed. */
export const confirmCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        reference: z.string().regex(SOLANA_ADDRESS),
        signature: z.string().regex(SOLANA_SIGNATURE).nullable().default(null),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { confirmPayment } = await import("@/lib/billing.server");
    return confirmPayment(context.userId, data.reference, data.signature);
  });
