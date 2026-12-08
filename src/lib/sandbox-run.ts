/** One reply from the sandbox for a started command. */
export interface SandboxJobReply {
  output: string;
  exitCode: number | null;
  cwd: string;
  jobId: string;
  done: boolean;
}

export type SandboxJobCall = (
  input: { action: "start"; command: string; cwd?: string } | { action: "poll"; jobId: string; cwd?: string },
) => Promise<SandboxJobReply>;

export interface SandboxRunOptions {
  cancelled: () => boolean;
  /** Called after every check with the seconds waited and the output so far. */
  onProgress?: (seconds: number, output: string) => void;
  /** Longest total wait before the command is reported as timed out. */
  maxMs?: number;
  pauseMs?: number;
  now?: () => number;
}

/** Longest a single agent command may run before its partial output is handed back. */
export const SANDBOX_COMMAND_MAX_MS = 15 * 60 * 1000;
const MAX_FAILED_CHECKS = 5;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Runs a command in the sandbox and follows it until it finishes, however long it takes (up to maxMs).
 * A slow or failed check never ends the run: the result always comes back so the AI can react to it.
 */
export async function runSandboxCommand(
  call: SandboxJobCall,
  command: string,
  cwd: string | undefined,
  options: SandboxRunOptions,
): Promise<{ output: string; exitCode: number; cwd: string | undefined }> {
  const now = options.now ?? Date.now;
  const maxMs = options.maxMs ?? SANDBOX_COMMAND_MAX_MS;
  const pauseMs = options.pauseMs ?? 1500;
  const startedAt = now();
  const started = await call({ action: "start", command, ...(cwd ? { cwd } : {}) });
  let output = "";
  let failures = 0;
  while (true) {
    if (options.cancelled()) return { output: `${output}\n[Stopped by user]`.trim(), exitCode: 130, cwd };
    if (now() - startedAt > maxMs)
      return {
        output: `${output}\n[Still running after ${Math.round(maxMs / 60000)} minutes; stopped waiting. Run long-lived servers in the background.]`.trim(),
        exitCode: 124,
        cwd,
      };
    try {
      const reply = await call({ action: "poll", jobId: started.jobId, ...(cwd ? { cwd } : {}) });
      failures = 0;
      output = reply.output;
      if (reply.done) return { output, exitCode: reply.exitCode ?? 0, cwd: reply.cwd || cwd };
      options.onProgress?.(Math.round((now() - startedAt) / 1000), output);
    } catch (error) {
      failures += 1;
      if (failures >= MAX_FAILED_CHECKS)
        return {
          output: `${output}\n[Lost contact with the sandbox: ${error instanceof Error ? error.message : "unknown error"}]`.trim(),
          exitCode: 1,
          cwd,
        };
      await pause(pauseMs);
    }
  }
}
