import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, Hammer, RefreshCw, Sparkles, Zap } from "lucide-react";
import { getBilling } from "@/lib/billing.functions";
import { PLANS } from "@/lib/plans";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function ChatUsageSummary({ refreshKey }: { refreshKey: boolean }) {
  const readBilling = useServerFn(getBilling);
  const [status, setStatus] = useState<Awaited<ReturnType<typeof getBilling>> | null>(null);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setStatus(await readBilling());
      setError(false);
    } catch {
      setError(true);
    }
  }, [readBilling]);

  useEffect(() => {
    void refresh();
  }, [refresh, refreshKey]);

  const aiRemaining = status ? Math.max(0, status.limits.ai - status.usage.ai) : 0;
  const buildRemaining = status ? Math.max(0, status.limits.build - status.usage.build) : 0;

  return (
    <section aria-labelledby="usage-title" className="relative overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-elevated">
      <div aria-hidden className="hero-aurora pointer-events-none absolute inset-0 opacity-60" />
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <span className="send-orb flex size-11 items-center justify-center rounded-2xl text-primary-foreground">
            <Zap className="size-5" />
          </span>
          <Button variant="ghost" size="icon" className="size-8" aria-label="Refresh plan usage" title="Refresh usage" onClick={() => void refresh()}>
            <RefreshCw className="size-3.5" />
          </Button>
        </div>
        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.18em] text-primary">Your plan</p>
        <h2 id="usage-title" className="mt-2 text-2xl font-bold tracking-tight">
          {status ? PLANS[status.plan].name : "Daily allowance"}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Live usage from your account, with no estimated tokens or hidden counters.
        </p>

        {!status && !error ? (
          <div className="mt-6 space-y-3"><Skeleton className="h-20 w-full" /><Skeleton className="h-20 w-full" /></div>
        ) : error ? (
          <div className="mt-6 rounded-2xl border border-border bg-background/60 p-4 text-sm text-muted-foreground">
            Usage is unavailable right now. Try refreshing in a moment.
          </div>
        ) : status ? (
          <div className="mt-6 space-y-3">
            <div className="rounded-2xl border border-border bg-background/60 p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground"><Sparkles className="size-3.5 text-chart-3" />AI requests left today</div>
              <div className="mt-2 flex items-end justify-between gap-2">
                <strong className="text-3xl tracking-tight">{aiRemaining.toLocaleString()}</strong>
                <span className="text-xs text-muted-foreground">of {status.limits.ai.toLocaleString()}</span>
              </div>
              <progress aria-label="AI requests used" value={status.usage.ai} max={Math.max(1, status.limits.ai)} className="daily-usage mt-3 h-1.5 w-full overflow-hidden rounded-full" />
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-background/60 p-4">
              <span className="flex size-9 items-center justify-center rounded-xl bg-chart-4/10 text-chart-4"><Hammer className="size-4" /></span>
              <div><p className="text-xs text-muted-foreground">App builds left</p><p className="mt-0.5 font-semibold">{buildRemaining.toLocaleString()} <span className="text-xs font-normal text-muted-foreground">/ {status.limits.build.toLocaleString()}</span></p></div>
            </div>
            <p className="text-[11px] text-muted-foreground">Allowance renews at midnight UTC.</p>
          </div>
        ) : null}

        <Link to="/pricing" className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
          Compare plans <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
    </section>
  );
}
