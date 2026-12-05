import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Code2, Pause, Play, Send, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SwarmView } from "@/components/swarm/swarm-types";
import { AgentAvatar, type AvatarMood } from "./AgentAvatar";
import { SwarmTimeline, TIMELINE_ICONS, type StepState, type TimelineStep } from "./SwarmTimeline";
import { SwarmChecklistCard } from "./SwarmChecklistCard";

const ROLE_LABEL: Record<SwarmView["active"], string> = {
  supervisor: "Supervisor Agent",
  architect: "Architect Agent",
  coder: "Coder Agent",
  devops: "DevOps Sandbox",
  reviewer: "Code Reviewer",
};

const ROLE_STATUS: Record<SwarmView["active"], string> = {
  supervisor: "Getting the team ready…",
  architect: "Breaking down requirements…",
  coder: "Writing components…",
  devops: "Building & verifying…",
  reviewer: "Reviewing code",
};

const ROLE_MOOD: Record<SwarmView["active"], AvatarMood> = {
  supervisor: "idle",
  architect: "thinking",
  coder: "writing",
  devops: "reading",
  reviewer: "reading",
};

interface SwarmAgentViewProps {
  view: SwarmView;
  goal: string;
  files: string[];
  running: boolean;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onApprove: () => void;
  onIntervene: (note: string) => void;
  /** Switch back to the editor without stopping the run. */
  onShowCode: () => void;
  /** Called once the success animation has played after the run ends. */
  onFinished: () => void;
}

export function SwarmAgentView(props: SwarmAgentViewProps) {
  const { view, goal, files, running } = props;
  const [note, setNote] = useState("");
  const allDone = view.tasks.length > 0 && view.tasks.every((t) => t.status === "completed");
  const success = !running && allDone;

  useEffect(() => {
    if (running) return;
    const timer = setTimeout(props.onFinished, success ? 1200 : 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, success]);

  const steps = useMemo<TimelineStep[]>(() => {
    const planned = view.tasks.length > 0;
    const started = view.tasks.some((t) => t.status !== "pending");
    const step = (done: boolean, active: boolean): StepState =>
      done ? "done" : active ? "active" : "pending";
    return [
      {
        id: "plan",
        label: "Breaking the goal into milestones",
        icon: TIMELINE_ICONS.plan,
        state: step(planned, !planned),
      },
      {
        id: "read",
        label: "Reading context & project files",
        icon: TIMELINE_ICONS.read,
        state: step(started, planned && !started),
        files: files.slice(0, 5),
      },
      {
        id: "write",
        label: "Drafting the checklist & writing code",
        icon: TIMELINE_ICONS.write,
        state: step(allDone, started && !allDone),
      },
    ];
  }, [view.tasks, files, allDone]);

  const status = success
    ? "All done"
    : !running
      ? "Stopped"
      : view.paused
        ? "Paused"
        : view.awaitingApproval
          ? "Waiting for your approval"
          : ROLE_STATUS[view.active];

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="flex h-full justify-center overflow-y-auto bg-background p-4 sm:p-8"
    >
      <div className="relative my-auto w-full max-w-md overflow-hidden rounded-3xl border border-swarm-line bg-swarm p-6 text-swarm-text shadow-2xl sm:p-8">
        <div className="absolute right-3 top-3 flex gap-1">
          <button
            type="button"
            onClick={props.onShowCode}
            aria-label="Switch to code"
            title="Switch to code"
            className="rounded-lg p-1.5 text-swarm-muted transition-colors hover:bg-swarm-raised hover:text-swarm-text"
          >
            <Code2 className="size-4" />
          </button>
          <button
            type="button"
            onClick={props.onShowCode}
            aria-label="Close team view"
            className="rounded-lg p-1.5 text-swarm-muted transition-colors hover:bg-swarm-raised hover:text-swarm-text"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-col items-center pb-6 pt-4 text-center">
          <AgentAvatar
            mood={success ? "success" : ROLE_MOOD[view.active]}
            active={running && !view.paused}
          />
          <p role="status" className="mt-6 text-lg font-bold tracking-tight">
            {status}
          </p>
          <p className="mt-0.5 text-xs font-medium text-swarm-muted">
            {ROLE_LABEL[view.active]} · round {view.round}
          </p>
          {running && view.status && (
            <p className="mt-1 max-w-full truncate font-mono text-[11px] text-swarm-dim">
              {view.status}
            </p>
          )}
        </div>

        <div className="space-y-6">
          <SwarmTimeline steps={steps} />
          <SwarmChecklistCard title={goal || "Launch checklist"} tasks={view.tasks} />
        </div>

        {running && (
          <div className="mt-6 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {view.awaitingApproval ? (
                <Button size="sm" onClick={props.onApprove}>
                  <Play className="size-3.5" /> Approve next step
                </Button>
              ) : view.paused ? (
                <Button size="sm" variant="secondary" onClick={props.onResume}>
                  <Play className="size-3.5" /> Resume
                </Button>
              ) : (
                <Button size="sm" variant="secondary" onClick={props.onPause}>
                  <Pause className="size-3.5" /> Pause
                </Button>
              )}
              <Button size="sm" variant="destructive" onClick={props.onStop}>
                <Square className="size-3.5" /> Stop
              </Button>
            </div>
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (!note.trim()) return;
                props.onIntervene(note.trim());
                setNote("");
              }}
            >
              <input
                dir="auto"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Guide the next agent…"
                aria-label="Note for the next agent"
                className="min-w-0 flex-1 rounded-xl border border-swarm-line bg-swarm-raised px-3 py-2 text-sm text-swarm-text placeholder:text-swarm-dim outline-hidden focus:border-swarm-violet"
              />
              <Button type="submit" size="icon" aria-label="Send note" disabled={!note.trim()}>
                <Send className="size-4" />
              </Button>
            </form>
          </div>
        )}
      </div>
    </motion.div>
  );
}
