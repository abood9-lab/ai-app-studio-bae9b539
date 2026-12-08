import { describe, expect, it } from "vitest";
import { runSandboxCommand, type SandboxJobCall, type SandboxJobReply } from "@/lib/sandbox-run";

const reply = (fields: Partial<SandboxJobReply>): SandboxJobReply => ({
  output: "",
  exitCode: null,
  cwd: "/home/daytona/workspace",
  jobId: "job12345",
  done: false,
  ...fields,
});

describe("runSandboxCommand", () => {
  it("keeps following a slow command until it finishes and returns its result", async () => {
    const polls = [
      reply({ output: "installing" }),
      reply({ output: "installing\nbuilding" }),
      reply({ output: "installing\nbuilding\ndone", exitCode: 0, done: true, cwd: "/home/daytona/workspace/app" }),
    ];
    const progress: number[] = [];
    const call: SandboxJobCall = async (input) =>
      input.action === "start" ? reply({}) : (polls.shift() ?? reply({ done: true, exitCode: 0 }));
    const result = await runSandboxCommand(call, "npm install && npm run build", undefined, {
      cancelled: () => false,
      onProgress: (seconds) => progress.push(seconds),
    });
    expect(result).toEqual({
      output: "installing\nbuilding\ndone",
      exitCode: 0,
      cwd: "/home/daytona/workspace/app",
    });
    expect(progress).toHaveLength(2);
  });

  it("survives a failed check and still reports the failing exit code", async () => {
    let checks = 0;
    const call: SandboxJobCall = async (input) => {
      if (input.action === "start") return reply({});
      checks += 1;
      if (checks === 1) throw new Error("network hiccup");
      return reply({ output: "tests failed", exitCode: 1, done: true });
    };
    const result = await runSandboxCommand(call, "npm test", undefined, { cancelled: () => false, pauseMs: 0 });
    expect(result.exitCode).toBe(1);
    expect(result.output).toBe("tests failed");
  });

  it("hands back the partial output with exit code 124 once the time limit passes", async () => {
    let clock = 0;
    const call: SandboxJobCall = async (input) => {
      if (input.action === "poll") clock += 30_000;
      return reply({ output: input.action === "poll" ? "server listening" : "" });
    };
    const result = await runSandboxCommand(call, "npm run dev", undefined, {
      cancelled: () => false,
      maxMs: 60_000,
      now: () => clock,
    });
    expect(result.exitCode).toBe(124);
    expect(result.output).toContain("server listening");
  });

  it("returns a failure instead of throwing when the sandbox stays unreachable", async () => {
    const call: SandboxJobCall = async (input) => {
      if (input.action === "start") return reply({});
      throw new Error("offline");
    };
    const result = await runSandboxCommand(call, "ls", undefined, { cancelled: () => false, pauseMs: 0 });
    expect(result.exitCode).toBe(1);
    expect(result.output).toContain("offline");
  });
});
