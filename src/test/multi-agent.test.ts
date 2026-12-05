import { describe, expect, it } from "vitest";
import { fallbackSwarmPlan, parseSwarmPlan, SWARM_MAX_TASKS } from "@/lib/multi-agent";

describe("parseSwarmPlan", () => {
  it("reads the architect's tasks and roles", () => {
    const tasks = parseSwarmPlan(
      'Blueprint\n<swarmPlan>{"tasks":[{"title":"Build UI","role":"coder"},{"title":"Build","role":"devops"}]}</swarmPlan>',
    );
    expect(tasks?.map((t) => [t.title, t.role])).toEqual([
      ["Build UI", "coder"],
      ["Build", "devops"],
    ]);
  });

  it("always ends with a verification task", () => {
    const tasks = parseSwarmPlan('<swarmPlan>{"tasks":[{"title":"UI","role":"coder"}]}</swarmPlan>');
    expect(tasks?.at(-1)?.role).toBe("devops");
  });

  it("rejects plans without coding work or invalid JSON", () => {
    expect(parseSwarmPlan('<swarmPlan>{"tasks":[{"title":"x","role":"devops"}]}</swarmPlan>')).toBeNull();
    expect(parseSwarmPlan("<swarmPlan>not json</swarmPlan>")).toBeNull();
    expect(parseSwarmPlan("no plan")).toBeNull();
  });

  it("caps the number of tasks", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ title: `T${i}`, role: "coder" }));
    const tasks = parseSwarmPlan(`<swarmPlan>${JSON.stringify({ tasks: many })}</swarmPlan>`);
    expect(tasks?.length).toBe(SWARM_MAX_TASKS + 1);
  });

  it("falls back to build then verify", () => {
    expect(fallbackSwarmPlan("goal").map((t) => t.role)).toEqual(["coder", "devops"]);
  });
});
