/** Multi-agent ("swarm") team: roles, their system prompts, plan parsing and loop limits. */

export type SwarmRole = "architect" | "coder" | "devops" | "reviewer";

export const SWARM_ROLES: readonly SwarmRole[] = ["architect", "coder", "devops", "reviewer"];

/** Hard cap on agent turns for one goal, so a failing build can never loop forever. */
export const SWARM_MAX_ROUNDS = 14;
/** How many times the reviewer may send the coder back to fix one failing check. */
export const SWARM_MAX_FIX_ATTEMPTS = 3;
/** Most tasks the architect may plan; extra ones are dropped. */
export const SWARM_MAX_TASKS = 8;

export interface SwarmTask {
  id: string;
  title: string;
  role: "coder" | "devops";
  status: "pending" | "in_progress" | "completed" | "failed";
  attempts: number;
}

export function isSwarmRole(value: unknown): value is SwarmRole {
  return typeof value === "string" && (SWARM_ROLES as readonly string[]).includes(value);
}

/** Reads the architect's <swarmPlan> JSON; returns null when it is missing or unusable. */
export function parseSwarmPlan(text: string): SwarmTask[] | null {
  const match = /<swarmPlan>([\s\S]*?)<\/swarmPlan>/i.exec(text);
  if (!match?.[1]) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(match[1].trim().replace(/^```(?:json)?|```$/g, "").trim());
  } catch {
    return null;
  }
  const list =
    raw && typeof raw === "object" && "tasks" in raw && Array.isArray(raw.tasks) ? raw.tasks : null;
  if (!list) return null;
  const tasks: SwarmTask[] = [];
  for (const item of list as unknown[]) {
    if (!item || typeof item !== "object") continue;
    const title = "title" in item && typeof item.title === "string" ? item.title.trim() : "";
    if (!title) continue;
    const role = "role" in item && item.role === "devops" ? "devops" : "coder";
    tasks.push({
      id: `t${tasks.length + 1}`,
      title: title.slice(0, 200),
      role,
      status: "pending",
      attempts: 0,
    });
    if (tasks.length >= SWARM_MAX_TASKS) break;
  }
  if (!tasks.some((task) => task.role === "coder")) return null;
  // Always finish with a verification task so every run is checked in Daytona.
  if (tasks.at(-1)?.role !== "devops")
    tasks.push({
      id: `t${tasks.length + 1}`,
      title: "Install, build and verify the project",
      role: "devops",
      status: "pending",
      attempts: 0,
    });
  return tasks;
}

/** Plan used when the architect's reply has no valid plan. */
export function fallbackSwarmPlan(goal: string): SwarmTask[] {
  return [
    { id: "t1", title: goal.slice(0, 200), role: "coder", status: "pending", attempts: 0 },
    {
      id: "t2",
      title: "Install, build and verify the project",
      role: "devops",
      status: "pending",
      attempts: 0,
    },
  ];
}

export function swarmRolePrompt(role: SwarmRole): string {
  const team =
    "MULTI-AGENT TEAM: you are one member of a team of four agents (Architect, Coder, DevOps, Reviewer) run by a supervisor. Do ONLY your own role's job, then stop. Never emit <agentStatus>.";
  switch (role) {
    case "architect":
      return [
        team,
        "ROLE: ARCHITECT. Analyse the goal and the current files. Write a short blueprint: stack, folder structure and key decisions (max 12 lines).",
        "Do NOT write any code files, boltArtifact blocks or commands.",
        'End with exactly one plan block: <swarmPlan>{"tasks":[{"title":"Create index.html layout and styles.css","role":"coder"},{"title":"Run npm install && npm run build","role":"devops"}]}</swarmPlan>',
        `Use 2-${SWARM_MAX_TASKS} tasks in build order. role is "coder" (writes files) or "devops" (runs checks in the Daytona sandbox). Each coder task must be a concrete, self-contained chunk. Finish with a devops verification task. Task titles in the user's language.`,
      ].join("\n");
    case "coder":
      return [
        team,
        "ROLE: CODER. Implement ONLY the task the supervisor assigns you, following the architect's blueprint in the conversation.",
        "Write complete files with the boltArtifact/boltAction file protocol. Do not run commands and do not plan other tasks. Keep the text outside the artifact to one or two sentences.",
      ].join("\n");
    case "devops":
      return [
        team,
        "ROLE: DEVOPS / TESTER. Do NOT write or edit files.",
        "Emit 1-4 non-interactive shell commands, each inside <agentCommand>command</agentCommand>, that install dependencies, build, typecheck, lint or test the project in the Daytona sandbox (files are already synced to the working directory). Each must finish within 50 seconds. For a plain static site with no package.json, verify the files exist and are valid (for example `ls -la && node -e \"require('fs').readFileSync('index.html','utf8')\"`).",
        "Write one short sentence explaining what you are checking.",
      ].join("\n");
    case "reviewer":
      return [
        team,
        "ROLE: REVIEWER / DEBUGGER. Do NOT write files or commands.",
        "Read the failing Daytona command output provided, find the root cause, and write a precise fix plan for the coder: which file, what is wrong, exactly what to change. Max 10 lines.",
      ].join("\n");
  }
}

export function coderTaskPrompt(task: SwarmTask, note: string): string {
  return `Supervisor → Coder: implement task "${task.title}".${note ? `\nUser guidance: ${note}` : ""}`;
}

export function devopsTaskPrompt(task: SwarmTask, note: string): string {
  return `Supervisor → DevOps: verify the project for task "${task.title}". Emit the commands now.${note ? `\nUser guidance: ${note}` : ""}`;
}

export function reviewerPrompt(report: string): string {
  return `Supervisor → Reviewer: these checks failed in the Daytona sandbox. Diagnose them and write the fix plan.\n\n${report}`;
}

export function fixTaskPrompt(review: string): string {
  return `Supervisor → Coder: apply the reviewer's fix plan below, then stop.\n\n${review.slice(0, 6000)}`;
}
