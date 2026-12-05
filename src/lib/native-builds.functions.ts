import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { appPlatformSchema } from "@/lib/app-platforms";
import {
  isFinalStatus,
  planNativeBuild,
  type BuildStatus,
  type NativeBuild,
} from "@/lib/native-builds";

const artifactsSchema = z.array(
  z.object({ id: z.number(), name: z.string(), sizeBytes: z.number(), expired: z.boolean() }),
);
const projectInput = z.object({ projectId: z.string().min(1).max(128) });

interface BuildRow {
  id: string;
  platform: string;
  repo: string;
  commit_sha: string;
  run_url: string;
  status: string;
  artifacts: unknown;
  failure_log: string;
  created_at: string;
}
const COLUMNS = "id, platform, repo, commit_sha, run_url, status, artifacts, failure_log, created_at";

function toBuild(row: BuildRow): NativeBuild {
  const artifacts = artifactsSchema.safeParse(row.artifacts);
  return {
    id: row.id,
    platform: row.platform,
    repo: row.repo,
    repoUrl: `https://github.com/${row.repo}`,
    runUrl: row.run_url,
    status: row.status as BuildStatus,
    artifacts: artifacts.success ? artifacts.data : [],
    failureLog: row.failure_log,
    createdAt: row.created_at,
  };
}

/** Uploads the project plus its build pipeline to GitHub, which starts the build. */
export const startNativeBuild = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    projectInput
      .extend({
        platform: appPlatformSchema,
        repo: z.string().trim().regex(/^([A-Za-z0-9-]+\/)?[A-Za-z0-9._-]{1,100}$/),
        isPrivate: z.boolean().default(true),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const g = await import("@/lib/github.server");
    const conn = await g.getConnection(context.userId).catch(() => null);
    if (!conn) return { ok: false as const, error: "Connect GitHub first" };
    const { data: rows, error } = await context.supabase
      .from("project_files")
      .select("relative_path, content")
      .eq("project_id", data.projectId)
      .limit(1000);
    if (error) return { ok: false as const, error: "Could not read the project files" };
    if (!rows?.length)
      return { ok: false as const, error: "Save the project first — it has no files yet" };
    const plan = planNativeBuild(
      data.platform,
      rows.map((r) => r.relative_path),
    );
    if (!plan.ok) return { ok: false as const, error: plan.reason };
    const pipelinePaths = new Set(plan.files.map((f) => f.path));
    // Each build counts against the caller's daily plan allowance.
    const billing = await import("@/lib/billing.server");
    const allowance = await billing.consumeUsage(context.userId, "build");
    if (!allowance.ok) return { ok: false as const, error: allowance.message, limit: true };
    try {
      const pushed = await g.pushFiles({
        token: conn.token,
        login: conn.login,
        repo: data.repo,
        isPrivate: data.isPrivate,
        message: `Build ${data.platform} app`,
        files: [
          ...rows
            .filter((r) => !pipelinePaths.has(r.relative_path))
            .map((r) => ({ path: r.relative_path, content: r.content })),
          ...plan.files,
        ],
      });
      const { data: row, error: insertError } = await context.supabase
        .from("native_builds")
        .insert({
          project_id: data.projectId,
          owner_id: context.userId,
          platform: data.platform,
          repo: pushed.fullName,
          commit_sha: pushed.sha,
        })
        .select(COLUMNS)
        .single();
      if (insertError || !row) return { ok: false as const, error: "Could not record the build" };
      return { ok: true as const, build: toBuild(row) };
    } catch (err) {
      // The build never started, so it does not use up the allowance.
      await billing.releaseUsage(context.userId, "build").catch(() => undefined);
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Could not start the build",
      };
    }
  });

/** Latest build of a project, refreshed from GitHub while it is still running. */
export const getNativeBuild = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => projectInput.parse(d))
  .handler(async ({ context, data }): Promise<{ build: NativeBuild | null }> => {
    const { data: row } = await context.supabase
      .from("native_builds")
      .select(COLUMNS)
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!row) return { build: null };
    if (isFinalStatus(row.status as BuildStatus)) return { build: toBuild(row) };
    const g = await import("@/lib/github.server");
    const conn = await g.getConnection(context.userId).catch(() => null);
    if (!conn) return { build: toBuild(row) };
    const { readBuildProgress } = await import("@/lib/native-builds.server");
    try {
      const progress = await readBuildProgress({
        token: conn.token,
        repo: row.repo,
        sha: row.commit_sha,
        createdAt: row.created_at,
      });
      const patch = {
        status: progress.status,
        run_id: progress.runId,
        run_url: progress.runUrl,
        artifacts: progress.artifacts,
        failure_log: progress.failureLog,
        updated_at: new Date().toISOString(),
      };
      await context.supabase.from("native_builds").update(patch).eq("id", row.id);
      return { build: toBuild({ ...row, ...patch }) };
    } catch {
      return { build: toBuild(row) };
    }
  });

async function latestBuild(supabase: SupabaseClient<Database>, projectId: string) {
  const { data: row } = await supabase
    .from("native_builds")
    .select(COLUMNS)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return row ? toBuild(row) : null;
}

/** Short-lived link to one of the build's files. Only files of the caller's own latest build are served. */
export const getBuildDownload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => projectInput.extend({ artifactId: z.number().int().positive() }).parse(d))
  .handler(async ({ context, data }) => {
    const build = await latestBuild(context.supabase, data.projectId);
    if (!build?.artifacts.some((a) => a.id === data.artifactId && !a.expired))
      return { ok: false as const, error: "This download is no longer available" };
    const g = await import("@/lib/github.server");
    const conn = await g.getConnection(context.userId).catch(() => null);
    if (!conn) return { ok: false as const, error: "Connect GitHub first" };
    const { artifactDownloadUrl } = await import("@/lib/native-builds.server");
    try {
      return {
        ok: true as const,
        url: await artifactDownloadUrl(conn.token, build.repo, data.artifactId),
      };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : "Download failed" };
    }
  });

/** Screenshots of the built app running on the emulator or simulator. */
export const getBuildPreview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => projectInput.parse(d))
  .handler(async ({ context, data }): Promise<{ images: string[] }> => {
    const build = await latestBuild(context.supabase, data.projectId);
    if (!build) return { images: [] };
    const g = await import("@/lib/github.server");
    const conn = await g.getConnection(context.userId).catch(() => null);
    if (!conn) return { images: [] };
    const { previewImages } = await import("@/lib/native-builds.server");
    try {
      return { images: await previewImages(conn.token, build.repo, build.artifacts) };
    } catch {
      return { images: [] };
    }
  });
