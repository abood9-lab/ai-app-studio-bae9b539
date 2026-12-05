import { describe, expect, it } from "vitest";
import {
  agentStatus,
  agentSystemPrompt,
  extractAgentCommands,
  formatCommandResultsPrompt,
  writesFiles,
} from "@/lib/agent";

describe("agent", () => {
  it("continues only when the last status says continue", () => {
    expect(agentStatus("x <agentStatus>continue</agentStatus>")).toBe("continue");
    expect(agentStatus("<agentStatus>continue</agentStatus> then <agentStatus>done</agentStatus>")).toBe("done");
    expect(agentStatus("no tag")).toBe("done");
  });
  it("design and agent replies write files, plan does not", () => {
    expect(writesFiles("design")).toBe(true);
    expect(writesFiles("agent")).toBe(true);
    expect(writesFiles("plan")).toBe(false);
  });
  it("extracts agentCommand and boltAction shell commands for Daytona", () => {
    const reply = [
      "Installing and testing:",
      "<agentCommand>npm install</agentCommand>",
      '<boltAction type="shell">npm test</boltAction>',
    ].join("\n");
    expect(extractAgentCommands(reply)).toEqual(["npm install", "npm test"]);
  });
  it("formats Daytona command error results with fix instructions", () => {
    const prompt = formatCommandResultsPrompt(
      2,
      [{ command: "npm run build", exitCode: 1, output: "TS2322: type error" }],
      true,
    );
    expect(prompt).toContain("Exit code: 1");
    expect(prompt).toContain("TS2322: type error");
    expect(prompt).toContain("fix the affected files");
    expect(agentSystemPrompt(8)).toContain("<agentCommand>");
  });
});
