import { motion } from "motion/react";
import { Check, CheckCircle2, X } from "lucide-react";
import type { SwarmTask } from "@/lib/multi-agent";

export function SwarmChecklistCard({ title, tasks }: { title: string; tasks: SwarmTask[] }) {
  const done = tasks.filter((task) => task.status === "completed").length;
  return (
    <section
      aria-label="Made in this chat"
      className="rounded-2xl border border-swarm-line/80 bg-swarm-raised p-4"
    >
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-swarm-muted">
        Made in this chat
      </p>
      <header className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <CheckCircle2 className="size-4 shrink-0 text-swarm-violet" />
          <span dir="auto" className="truncate text-sm font-semibold text-swarm-text">
            {title}
          </span>
        </span>
        <span className="rounded-full border border-swarm-violet/40 bg-swarm-violet/15 px-2.5 py-0.5 text-xs font-medium text-swarm-text">
          {done} of {tasks.length}
        </span>
      </header>
      {tasks.length === 0 ? (
        <p className="text-sm text-swarm-dim">The architect is drafting the checklist…</p>
      ) : (
        <ul className="space-y-2">
          {tasks.map((task) => (
            <motion.li
              layout
              key={task.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2.5"
            >
              <span
                className={`mt-0.5 flex size-[18px] items-center justify-center rounded-md ${
                  task.status === "completed"
                    ? "bg-swarm-violet text-swarm-text"
                    : task.status === "in_progress"
                      ? "border-2 border-swarm-violet"
                      : task.status === "failed"
                        ? "bg-destructive text-destructive-foreground"
                        : "border border-swarm-line"
                }`}
              >
                {task.status === "completed" && <Check className="size-3" strokeWidth={3} />}
                {task.status === "failed" && <X className="size-3" strokeWidth={3} />}
                {task.status === "in_progress" && (
                  <span className="size-1.5 animate-pulse rounded-full bg-swarm-violet" />
                )}
              </span>
              <span
                dir="auto"
                className={`text-sm ${
                  task.status === "completed"
                    ? "text-swarm-text/75"
                    : task.status === "in_progress"
                      ? "swarm-shimmer font-medium text-swarm-text"
                      : task.status === "failed"
                        ? "text-destructive"
                        : "text-swarm-dim"
                }`}
              >
                {task.title}
              </span>
            </motion.li>
          ))}
        </ul>
      )}
    </section>
  );
}
