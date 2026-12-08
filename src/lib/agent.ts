import type { ExecutionMode } from "@/lib/types";

/** Most steps the agent may take for one goal before it must hand back to the user. */
export const AGENT_MAX_STEPS = 8;

/** Modes whose replies write project files into the workspace. */
export function writesFiles(kind: ExecutionMode): boolean {
  return kind === "build" || kind === "design" || kind === "agent" || kind === "swarm";
}

/** Reads the <agentStatus> tag the agent ends each step with; a missing tag counts as done. */
export function agentStatus(text: string): "continue" | "done" {
  const matches = [...text.matchAll(/<agentStatus>\s*(continue|done)\s*<\/agentStatus>/gi)];
  const last = matches.at(-1)?.[1]?.toLowerCase();
  return last === "continue" ? "continue" : "done";
}

export interface AgentCommandResult {
  command: string;
  exitCode: number | null;
  output: string;
}

/** Extracts shell commands the autonomous agent wants to execute inside the Daytona sandbox. */
export function extractAgentCommands(text: string): string[] {
  const commands: string[] = [];
  for (const match of text.matchAll(/<agentCommand>([\s\S]*?)<\/agentCommand>/gi)) {
    const cmd = match[1]?.trim();
    if (cmd) commands.push(cmd);
  }
  for (const match of text.matchAll(/<boltAction\s+type="shell">([\s\S]*?)<\/boltAction>/gi)) {
    const cmd = match[1]?.trim();
    if (cmd) commands.push(cmd);
  }
  return commands;
}

export function formatCommandResultsPrompt(
  step: number,
  results: AgentCommandResult[],
  hadErrors: boolean,
): string {
  const blocks = results.map((r) => {
    const trimmed = r.output.trim().slice(0, 8000) || "(no output)";
    return `$ ${r.command}\nExit code: ${r.exitCode ?? 0}\n${trimmed}`;
  });
  const instruction = hadErrors
    ? "One or more commands failed in the Daytona sandbox. Diagnose the error output above, fix the affected files, and re-run the failing command to verify the fix before finishing."
    : "All Daytona sandbox commands succeeded. Tell the user briefly what ran and the result, then complete any remaining checklist tasks, or emit <agentStatus>done</agentStatus> so the sandbox shuts down automatically. Do not repeat commands that already passed.";
  return `Agent step ${step} — Daytona sandbox execution results:\n\n${blocks.join("\n\n---\n\n")}\n\n${instruction}`;
}

export function agentContinuePrompt(step: number): string {
  return `Agent step ${step}: review the current files for bugs, missing pieces and unfinished tasks from your checklist, then do the next most important task.`;
}

export function agentSystemPrompt(maxSteps: number): string {
  return [
    "AGENT MODE — you are an autonomous engineering agent with full access to a live Daytona Linux sandbox.",
    `You have at most ${maxSteps} steps. On the first step, write a short checklist inside <agentTasks>- [ ] task</agentTasks> (3-7 tasks), then complete the first tasks.`,
    "To run commands in the Daytona sandbox (install packages, build, typecheck, run tests, inspect files), wrap each command in <agentCommand>command</agentCommand>.",
    "Your project files are automatically synced to the Daytona sandbox before your commands run, and the command outputs + exit codes are returned to you on the next step.",
    "If any command exits with a non-zero status, inspect the error, fix the code, and re-run the command until it passes.",
    "On every later step, repeat the checklist with finished tasks ticked (- [x]), re-read the current files, fix any bugs you find, then do the next tasks.",
    "Write files with the normal artifact protocol. Keep each step focused and finish files completely.",
    "End EVERY reply with exactly one status tag: <agentStatus>continue</agentStatus> when tasks or commands remain, or <agentStatus>done</agentStatus> when the goal is fully met, verified, and ready for the Daytona sandbox to shut down automatically.",
  ].join("\n");
}
