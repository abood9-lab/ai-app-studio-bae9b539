import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { CommunityHeader } from "@/components/community/CommunityHeader";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/hooks/use-auth";
import { confirmCheckout, getBilling, startCheckout } from "@/lib/billing.functions";
import { getPhantom, phantomGetUrl, sendPayment } from "@/lib/phantom";
import {
  MERCHANT_WALLET,
  PLANS,
  PLAN_IDS,
  PLAN_PERIOD_DAYS,
  formatSol,
  purchaseBlockReason,
  type PaidPlanId,
  type PlanId,
} from "@/lib/plans";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — Whiterchat" },
      {
        name: "description",
        content:
          "Whiterchat plans from Free to Enterprise. Pay in SOL with your Phantom wallet and build web, Android, iOS and desktop apps with clear daily limits.",
      },
      { property: "og:title", content: "Pricing — Whiterchat" },
      {
        property: "og:description",
        content:
          "Simple dollar prices paid in SOL with Phantom. Clear daily limits for AI requests and app builds.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PricingPage,
});

const PAYMENTS_READY = MERCHANT_WALLET !== "";
const ORDER = PLAN_IDS.map((id) => PLANS[id]);
const INCLUDED = [
  "Web, Android (APK), iOS and desktop apps",
  "Live preview and code editor",
  "Cloud database, accounts and file storage",
  "Builds through your own GitHub",
];

type Checkout =
  | { step: "no-wallet"; plan: PaidPlanId }
  | { step: "working"; plan: PaidPlanId; label: string; lamports?: number }
  | { step: "done"; plan: PaidPlanId; expiresAt: string; signature: string }
  | { step: "error"; plan: PaidPlanId; message: string };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

function PricingPage() {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const loadBilling = useServerFn(getBilling);
  const start = useServerFn(startCheckout);
  const confirm = useServerFn(confirmCheckout);
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [checking, setChecking] = useState("");

  const billing = useQuery({
    queryKey: ["billing", user?.id],
    queryFn: () => loadBilling(),
    enabled: Boolean(user),
  });
  const status = user ? billing.data : undefined;
  const current: PlanId = status?.plan ?? "free";
  const sub =
    status && status.plan !== "free" ? { plan: status.plan, expiresAt: status.expiresAt } : null;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["billing"] });

  const pay = async (plan: PaidPlanId) => {
    const provider = getPhantom();
    if (!provider) {
      setCheckout({ step: "no-wallet", plan });
      return;
    }
    const fail = (message: string) => setCheckout({ step: "error", plan, message });
    try {
      setCheckout({ step: "working", plan, label: "Connecting to Phantom…" });
      const wallet = (await provider.connect()).publicKey.toString();

      setCheckout({ step: "working", plan, label: "Preparing your payment…" });
      const intent = await start({ data: { plan, wallet } });
      if (!intent.ok) return fail(intent.error);
      if (intent.balanceLamports < intent.lamports + 10_000)
        return fail(
          `This wallet holds ${formatSol(intent.balanceLamports)} SOL. You need ${formatSol(intent.lamports)} SOL plus a small network fee.`,
        );

      const lamports = intent.lamports;
      setCheckout({ step: "working", plan, lamports, label: "Approve the payment in Phantom…" });
      const signature = await sendPayment(provider, wallet, intent);

      setCheckout({ step: "working", plan, lamports, label: "Confirming on Solana…" });
      for (let attempt = 0; attempt < 25; attempt += 1) {
        const result = await confirm({ data: { reference: intent.reference, signature } });
        if (result.status === "confirmed") {
          setCheckout({ step: "done", plan, expiresAt: result.expiresAt, signature });
          void refresh();
          return;
        }
        if (result.status === "failed") {
          void refresh();
          return fail(result.error);
        }
        await wait(3000);
      }
      void refresh();
      fail(
        "Solana is taking longer than usual. Your payment is saved — use “Check payment” on this page in a minute.",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      fail(
        /reject|cancel|denied/i.test(message)
          ? "You cancelled the payment in Phantom. Nothing was charged."
          : message || "The payment could not be completed.",
      );
    }
  };

  const recheck = async (reference: string) => {
    setChecking(reference);
    try {
      const result = await confirm({ data: { reference, signature: null } });
      if (result.status === "confirmed") toast.success(`${PLANS[result.plan].name} is now active`);
      else if (result.status === "failed") toast.error(result.error);
      else toast.message("No confirmed payment found for this checkout yet.");
      await refresh();
    } catch {
      toast.error("Could not check the payment. Please try again.");
    } finally {
      setChecking("");
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <CommunityHeader />
      <main className="mx-auto max-w-6xl px-5 pb-24">
        <section className="mx-auto max-w-2xl pt-16 text-center sm:pt-24">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-1 px-3 py-1 text-xs font-medium text-muted-foreground">
            <Wallet className="size-3.5 text-primary" /> Paid in SOL with Phantom
          </span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-balance sm:text-5xl">
            One price. Clear limits. No surprises.
          </h1>
          <p className="mt-4 text-base text-muted-foreground text-pretty">
            Start free with an allowance that renews every day. Upgrade when you need more AI
            requests and app builds — each payment covers {PLAN_PERIOD_DAYS} days and never renews
            on its own.
          </p>
        </section>

        {user && status && (
          <section
            aria-label="Your plan"
            className="mx-auto mt-10 max-w-3xl rounded-3xl border border-border bg-card p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Your plan</p>
                <p className="mt-1 text-xl font-bold tracking-tight">{PLANS[current].name}</p>
              </div>
              <p className="text-xs text-muted-foreground">
                {current === "free"
                  ? "Free forever"
                  : status.expiresAt
                    ? `Active until ${day(status.expiresAt)}`
                    : "Never ends"}
              </p>
            </div>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              {(
                [
                  ["ai", "AI requests today"],
                  ["build", "App builds today"],
                ] as const
              ).map(([kind, label]) => (
                <div key={kind}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-mono font-medium">
                      {status.usage[kind]} / {status.limits[kind]}
                    </span>
                  </div>
                  <Progress
                    className="mt-2 h-2"
                    value={Math.min(100, (status.usage[kind] / status.limits[kind]) * 100)}
                  />
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Your allowance renews every day at midnight UTC.
            </p>
            {status.pending.length > 0 && (
              <ul className="mt-5 space-y-2 border-t border-border pt-4">
                {status.pending.map((payment) => (
                  <li
                    key={payment.reference}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm"
                  >
                    <span className="min-w-0 truncate text-muted-foreground">
                      Unfinished checkout: {PLANS[payment.plan].name} ·{" "}
                      {formatSol(payment.lamports)} SOL
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={checking === payment.reference}
                      onClick={() => void recheck(payment.reference)}
                    >
                      {checking === payment.reference && <Loader2 className="animate-spin" />}
                      Check payment
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {status.history.length > 0 && (
              <ul className="mt-5 space-y-2 border-t border-border pt-4">
                {status.history.map((payment) => (
                  <li
                    key={payment.signature}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm"
                  >
                    <span className="min-w-0 truncate text-muted-foreground">
                      {day(payment.confirmedAt)} · {PLANS[payment.plan].name} ·{" "}
                      {formatSol(payment.lamports)} SOL
                    </span>
                    <a
                      href={`https://solscan.io/tx/${payment.signature}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      Receipt <ExternalLink className="size-3" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section aria-label="Plans" className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {ORDER.map((plan) => {
            const isCurrent = Boolean(user) && current === plan.id;
            const blocked =
              plan.id === "free" ? null : purchaseBlockReason(sub, plan.id, new Date());
            return (
              <article
                key={plan.id}
                className={`relative flex flex-col rounded-3xl border bg-card p-6 ${
                  plan.popular ? "border-primary shadow-glow" : "border-border"
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">
                    <Sparkles className="size-3" /> Most popular
                  </span>
                )}
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold tracking-tight">{plan.name}</h2>
                  {isCurrent && (
                    <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                      Your plan
                    </span>
                  )}
                </div>
                <p className="mt-1 min-h-10 text-sm text-muted-foreground">{plan.tagline}</p>
                <p className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-4xl font-bold tracking-tight">${plan.priceUsd}</span>
                  <span className="text-xs text-muted-foreground">
                    {plan.id === "free" ? "forever" : `/ ${PLAN_PERIOD_DAYS} days`}
                  </span>
                </p>

                <div className="mt-6">
                  {plan.id === "free" ? (
                    user ? (
                      <Button asChild variant="outline" className="w-full rounded-xl">
                        <Link to="/chat">Open workspace</Link>
                      </Button>
                    ) : (
                      <Button asChild variant="outline" className="w-full rounded-xl">
                        <Link to="/auth" search={{ mode: "signup" }}>
                          Start free
                        </Link>
                      </Button>
                    )
                  ) : !user ? (
                    <Button
                      asChild
                      variant={plan.popular ? "default" : "outline"}
                      className="w-full rounded-xl"
                      disabled={authLoading}
                    >
                      <Link to="/auth" search={{ mode: "signin" }}>
                        Sign in to subscribe
                      </Link>
                    </Button>
                  ) : (
                    <PayButton
                      planId={plan.id}
                      popular={Boolean(plan.popular)}
                      blocked={blocked}
                      renew={isCurrent}
                      busy={checkout?.step === "working"}
                      onPay={pay}
                    />
                  )}
                </div>

                <ul className="mt-6 space-y-2.5 text-sm">
                  <li className="flex gap-2 font-medium">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    {plan.limits.ai.toLocaleString("en-US")} AI requests per day
                  </li>
                  <li className="flex gap-2 font-medium">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    {plan.limits.build} app {plan.limits.build === 1 ? "build" : "builds"} per day
                  </li>
                  {INCLUDED.map((feature) => (
                    <li key={feature} className="flex gap-2 text-muted-foreground">
                      <Check className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </section>
        {!PAYMENTS_READY && (
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Paid plans open as soon as the receiving wallet is set up.
          </p>
        )}

        <section className="mt-20">
          <h2 className="text-center text-2xl font-bold tracking-tight">Compare plans</h2>
          <div className="mt-6 overflow-x-auto rounded-3xl border border-border bg-card">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="p-4 font-medium text-muted-foreground">Daily allowance</th>
                  {ORDER.map((plan) => (
                    <th key={plan.id} className="p-4 font-semibold">
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border">
                  <th className="p-4 text-left font-normal text-muted-foreground">AI requests</th>
                  {ORDER.map((plan) => (
                    <td key={plan.id} className="p-4 font-mono">
                      {plan.limits.ai.toLocaleString("en-US")}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-border">
                  <th className="p-4 text-left font-normal text-muted-foreground">
                    App builds (APK, iOS, desktop)
                  </th>
                  {ORDER.map((plan) => (
                    <td key={plan.id} className="p-4 font-mono">
                      {plan.limits.build}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="p-4 text-left font-normal text-muted-foreground">
                    Price per {PLAN_PERIOD_DAYS} days
                  </th>
                  {ORDER.map((plan) => (
                    <td key={plan.id} className="p-4 font-mono">
                      {plan.priceUsd === 0 ? "Free" : `$${plan.priceUsd}`}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-20 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Wallet,
              title: "Connect Phantom",
              body: "Pick a plan and connect your wallet. We only ever see your public address.",
            },
            {
              icon: ArrowRight,
              title: "Approve one transfer",
              body: "Prices are in US dollars. Phantom shows the matching amount in SOL at the live rate, and you approve it yourself.",
            },
            {
              icon: ShieldCheck,
              title: "Verified on Solana",
              body: "We check the transfer on the Solana network, then switch your plan on within seconds.",
            },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="bento-card p-6">
              <span className="relative inline-flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Icon className="size-5" />
              </span>
              <h3 className="relative mt-4 font-semibold">{title}</h3>
              <p className="relative mt-1.5 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </section>

        <section className="mx-auto mt-20 max-w-2xl">
          <h2 className="text-center text-2xl font-bold tracking-tight">Questions</h2>
          <Accordion type="single" collapsible className="mt-6">
            {[
              [
                "What counts as an AI request?",
                "Every message the AI answers, each step it takes on its own in Agent mode, and every use of the prompt enhancer.",
              ],
              [
                "What happens when I reach my limit?",
                "The AI and builds pause until midnight UTC, when your allowance renews. Upgrading lifts the limit straight away.",
              ],
              [
                "Does my plan renew automatically?",
                `No. Each payment covers ${PLAN_PERIOD_DAYS} days. Renewing early adds the new days on top of the time you have left.`,
              ],
              [
                "Can I upgrade in the middle of a plan?",
                `Yes. The higher plan starts immediately and runs for ${PLAN_PERIOD_DAYS} days from the upgrade.`,
              ],
              [
                "How is the SOL amount worked out?",
                "Plans are priced in US dollars. When you start a payment we take the live SOL price and ask for exactly that much SOL.",
              ],
              [
                "Are payments refundable?",
                "Transfers on Solana are final and cannot be reversed, so check the plan and amount in Phantom before you approve.",
              ],
            ].map(([question, answer]) => (
              <AccordionItem key={question} value={question ?? ""}>
                <AccordionTrigger className="text-left">{question}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </main>

      <Dialog
        open={checkout !== null}
        onOpenChange={(open) => {
          if (!open && checkout?.step !== "working") setCheckout(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          {checkout && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {PLANS[checkout.plan].name} · ${PLANS[checkout.plan].priceUsd}
                </DialogTitle>
                <DialogDescription>
                  {PLAN_PERIOD_DAYS} days of {PLANS[checkout.plan].name}, paid with Phantom.
                </DialogDescription>
              </DialogHeader>
              {checkout.step === "working" && (
                <div className="flex items-center gap-3 py-4 text-sm" role="status">
                  <Loader2 className="size-5 shrink-0 animate-spin text-primary" />
                  <span>
                    {checkout.label}
                    {checkout.lamports !== undefined && (
                      <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                        {formatSol(checkout.lamports)} SOL at the current rate
                      </span>
                    )}
                  </span>
                </div>
              )}
              {checkout.step === "no-wallet" && (
                <div className="space-y-4 py-2 text-sm">
                  <p className="text-muted-foreground">
                    Phantom was not found in this browser. Install it, or open this page inside the
                    Phantom app, then try again.
                  </p>
                  <Button asChild className="w-full rounded-xl">
                    <a href={phantomGetUrl()} target="_blank" rel="noreferrer">
                      Get Phantom <ExternalLink />
                    </a>
                  </Button>
                </div>
              )}
              {checkout.step === "done" && (
                <div className="space-y-4 py-2 text-sm">
                  <p className="flex items-start gap-2 font-medium">
                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
                    Payment confirmed. {PLANS[checkout.plan].name} is active
                    {checkout.expiresAt ? ` until ${day(checkout.expiresAt)}` : ""}.
                  </p>
                  <a
                    href={`https://solscan.io/tx/${checkout.signature}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    View receipt on Solscan <ExternalLink className="size-3" />
                  </a>
                  <Button asChild className="w-full rounded-xl">
                    <Link to="/chat">Start building</Link>
                  </Button>
                </div>
              )}
              {checkout.step === "error" && (
                <div className="space-y-4 py-2 text-sm">
                  <p className="flex items-start gap-2" role="alert">
                    <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
                    {checkout.message}
                  </p>
                  <Button
                    variant="outline"
                    className="w-full rounded-xl"
                    onClick={() => setCheckout(null)}
                  >
                    Close
                  </Button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PayButton({
  planId,
  popular,
  blocked,
  renew,
  busy,
  onPay,
}: {
  planId: PaidPlanId;
  popular: boolean;
  blocked: string | null;
  renew: boolean;
  busy: boolean;
  onPay: (plan: PaidPlanId) => Promise<void>;
}) {
  if (blocked)
    return (
      <Button variant="outline" className="w-full rounded-xl" disabled title={blocked}>
        {renew ? "Current plan" : "Included in your plan"}
      </Button>
    );
  return (
    <Button
      variant={popular ? "default" : "outline"}
      className="w-full rounded-xl"
      disabled={busy || !PAYMENTS_READY}
      onClick={() => void onPay(planId)}
    >
      <Wallet />
      {!PAYMENTS_READY ? "Opening soon" : renew ? "Renew with Phantom" : "Pay with Phantom"}
    </Button>
  );
}
