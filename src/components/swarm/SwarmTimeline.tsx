import { Check, Code2, FileText, Sparkles, type LucideIcon } from "lucide-react";

export type StepState = "done" | "active" | "pending";

export interface TimelineStep {
  id: string;
  label: string;
  icon: LucideIcon;
  state: StepState;
  files?: string[];
}

export const TIMELINE_ICONS = { plan: Sparkles, read: FileText, write: Code2 } as const;

export function SwarmTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <section aria-label="Latest run">
      <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-swarm-muted">
        Latest run
      </h3>
      <ol className="relative space-y-4">
        <span aria-hidden className="absolute bottom-4 left-[15px] top-4 w-[2px] bg-swarm-line" />
        {steps.map((step) => {
          const Icon = step.state === "done" ? Check : step.icon;
          return (
            <li key={step.id} className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-3">
              <span
                className={`relative flex size-8 items-center justify-center rounded-full transition-colors ${
                  step.state === "done"
                    ? "bg-swarm-violet text-swarm-text"
                    : step.state === "active"
                      ? "bg-swarm-raised text-swarm-text ring-2 ring-swarm-violet"
                      : "border border-swarm-line bg-swarm-raised text-swarm-dim"
                }`}
              >
                {step.state === "active" && (
                  <span className="absolute inset-0 animate-ping rounded-full ring-2 ring-swarm-violet/60" />
                )}
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 pt-1.5">
                <p
                  className={`text-sm ${
                    step.state === "pending"
                      ? "text-swarm-dim"
                      : step.state === "active"
                        ? "font-medium text-swarm-text"
                        : "text-swarm-text/85"
                  }`}
                >
                  {step.label}
                </p>
                {step.files && step.files.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {step.files.map((file) => (
                      <span
                        key={file}
                        className="max-w-full truncate rounded-md border border-swarm-line bg-swarm-raised px-1.5 py-0.5 font-mono text-[11px] text-swarm-muted"
                      >
                        {file}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
