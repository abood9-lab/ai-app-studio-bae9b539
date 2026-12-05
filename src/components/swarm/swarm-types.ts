import type { SwarmRole, SwarmTask } from "@/lib/multi-agent";

export type SwarmActor = SwarmRole | "supervisor";

export interface SwarmCommandLog {
  command: string;
  exitCode: number;
  output: string;
}

export interface SwarmView {
  active: SwarmActor;
  status: string;
  round: number;
  tasks: SwarmTask[];
  startedAt: number;
  daytona: "idle" | "starting" | "ready" | "error";
  logs: SwarmCommandLog[];
  paused: boolean;
  awaitingApproval: boolean;
  fixes: number;
}

