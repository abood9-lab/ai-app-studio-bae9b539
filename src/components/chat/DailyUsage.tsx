import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { RefreshCw, Zap } from "lucide-react";
import { getBilling } from "@/lib/billing.functions";
import { Button } from "@/components/ui/button";
export function DailyUsage({ refreshKey }: { refreshKey: boolean }) {
  const readBilling = useServerFn(getBilling);
  const [status, setStatus] = useState<Awaited<ReturnType<typeof getBilling>> | null>(null);
  const [error, setError] = useState(false);
  const refresh = useCallback(async () => { try { setStatus(await readBilling()); setError(false); } catch { setError(true); } }, [readBilling]);
  useEffect(() => { void refresh(); const timer = window.setInterval(() => void refresh(), 60000); return () => window.clearInterval(timer); }, [refresh, refreshKey]);
  return <div className="mx-2 mb-3 border-t border-border pt-3"><div className="mb-2 flex items-center gap-1.5 text-[11px]"><Zap className="size-3.5 text-chart-4" /><span className="font-medium">Today</span><span className="ml-auto text-muted-foreground">{status ? `${status.usage.ai.toLocaleString()} / ${status.limits.ai.toLocaleString()} requests` : error ? "Usage unavailable" : "Loading…"}</span>{error && <Button variant="ghost" size="icon" className="size-5" aria-label="Refresh usage" onClick={() => void refresh()}><RefreshCw className="size-3" /></Button>}</div>{status && <><progress aria-label="Daily AI usage" value={status.usage.ai} max={Math.max(1, status.limits.ai)} className="daily-usage h-1.5 w-full overflow-hidden rounded-full" /><div className="mt-1.5 flex justify-between text-[10px] text-muted-foreground"><span className="capitalize">{status.plan} plan</span><Link to="/pricing" className="hover:text-foreground">View plans ↗</Link></div></>}</div>;
}
