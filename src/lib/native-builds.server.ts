import { unzipSync } from "fflate";
import { gh, ghRaw } from "@/lib/github.server";
import {
  BUILD_WORKFLOW_NAME,
  PREVIEW_ARTIFACT,
  statusFromRun,
  type BuildArtifact,
  type BuildStatus,
} from "@/lib/native-builds";

interface Run {
  id: number;
  name?: string;
  status: string;
  conclusion: string | null;
  html_url: string;
}

const MAX_PREVIEW_ZIP = 12 * 1024 * 1024;
/** GitHub normally lists a run within seconds of the push; after this it never will. */
const RUN_START_TIMEOUT_MS = 10 * 60 * 1000;

async function findRun(token: string, repo: string, sha: string): Promise<Run | null> {
  const res = await gh<{ workflow_runs?: Run[] }>(
    token,
    `/repos/${repo}/actions/runs?head_sha=${encodeURIComponent(sha)}&per_page=10`,
  );
  const runs = res.data.workflow_runs ?? [];
  return runs.find((run) => run.name === BUILD_WORKFLOW_NAME) ?? runs[0] ?? null;
}

async function listArtifacts(token: string, repo: string, runId: number): Promise<BuildArtifact[]> {
  const res = await gh<{
    artifacts?: Array<{ id: number; name: string; size_in_bytes: number; expired: boolean }>;
  }>(token, `/repos/${repo}/actions/runs/${runId}/artifacts?per_page=50`);
  return (res.data.artifacts ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    sizeBytes: a.size_in_bytes,
    expired: a.expired,
  }));
}

/** Names the failed steps and returns the end of the first failed job's log, for the user and the AI. */
async function failureSummary(token: string, repo: string, runId: number): Promise<string> {
  const res = await gh<{
    jobs?: Array<{
      id: number;
      name: string;
      conclusion: string | null;
      steps?: Array<{ name: string; conclusion: string | null }>;
    }>;
  }>(token, `/repos/${repo}/actions/runs/${runId}/jobs?per_page=30`);
  const failed = (res.data.jobs ?? []).filter((job) => job.conclusion === "failure");
  if (!failed.length) return "The build did not finish successfully.";
  const lines = failed.map((job) => {
    const steps = (job.steps ?? []).filter((s) => s.conclusion === "failure").map((s) => s.name);
    return `Job "${job.name}" failed${steps.length ? ` at: ${steps.join(", ")}` : ""}`;
  });
  let log = "";
  try {
    const raw = await ghRaw(token, `/repos/${repo}/actions/jobs/${failed[0]!.id}/logs`);
    if (raw.ok) log = (await raw.text()).slice(-6000);
  } catch {
    // The step names above are still useful without the log.
  }
  return [lines.join("\n"), log].filter(Boolean).join("\n\n");
}

export interface BuildProgress {
  status: BuildStatus;
  runId: number | null;
  runUrl: string;
  artifacts: BuildArtifact[];
  failureLog: string;
}

export async function readBuildProgress(opts: {
  token: string;
  repo: string;
  sha: string;
  createdAt: string;
}): Promise<BuildProgress> {
  const run = await findRun(opts.token, opts.repo, opts.sha);
  if (!run) {
    const stale = Date.now() - new Date(opts.createdAt).getTime() > RUN_START_TIMEOUT_MS;
    return {
      status: stale ? "failed" : "queued",
      runId: null,
      runUrl: "",
      artifacts: [],
      failureLog: stale
        ? "GitHub did not start the build. Check that Actions is enabled for this repository (Settings → Actions → General)."
        : "",
    };
  }
  const status = statusFromRun(run.status, run.conclusion);
  const done = status === "success" || status === "failed";
  return {
    status,
    runId: run.id,
    runUrl: run.html_url,
    artifacts: done ? await listArtifacts(opts.token, opts.repo, run.id) : [],
    failureLog: status === "failed" ? await failureSummary(opts.token, opts.repo, run.id) : "",
  };
}

/** GitHub answers an artifact download with a short-lived signed link; hand that to the browser. */
export async function artifactDownloadUrl(token: string, repo: string, artifactId: number) {
  const res = await ghRaw(token, `/repos/${repo}/actions/artifacts/${artifactId}/zip`, {
    redirect: "manual",
  });
  const location = res.headers.get("location");
  if (!location) throw new Error("GitHub could not prepare this download. It may have expired.");
  return location;
}

export async function previewImages(token: string, repo: string, artifacts: BuildArtifact[]) {
  const artifact = artifacts.find((a) => a.name === PREVIEW_ARTIFACT && !a.expired);
  if (!artifact || artifact.sizeBytes > MAX_PREVIEW_ZIP) return [];
  const url = await artifactDownloadUrl(token, repo, artifact.id);
  const res = await fetch(url);
  if (!res.ok) return [];
  const entries = unzipSync(new Uint8Array(await res.arrayBuffer()));
  const images: string[] = [];
  for (const name of Object.keys(entries).sort()) {
    const bytes = entries[name];
    if (!bytes || !/\.png$/i.test(name) || images.length >= 4) continue;
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000)
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    images.push(`data:image/png;base64,${btoa(binary)}`);
  }
  return images;
}
