import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface GitHubAccount {
  connected: boolean;
  login: string;
  avatarUrl: string;
  repos: Array<{ fullName: string; private: boolean; url: string }>;
}

export const getGitHubAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<GitHubAccount> => {
    const g = await import("@/lib/github.server");
    const conn = await g.getConnection(context.userId).catch(() => null);
    if (!conn) return { connected: false, login: "", avatarUrl: "", repos: [] };
    return { connected: true, login: conn.login, avatarUrl: conn.avatarUrl, repos: await g.listRepos(conn.token) };
  });

export const connectGitHub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ token: z.string().trim().min(20).max(255) }).parse(d))
  .handler(async ({ context, data }) => {
    const g = await import("@/lib/github.server");
    try {
      return { ok: true as const, ...(await g.saveConnection(context.userId, data.token)) };
    } catch (error) {
      return { ok: false as const, error: error instanceof Error ? error.message : "Could not connect GitHub" };
    }
  });

export const disconnectGitHub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("@/lib/github.server");
    await g.removeConnection(context.userId);
    return { ok: true };
  });

export const pushProjectToGitHub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        projectId: z.string().min(1).max(128),
        repo: z.string().trim().regex(/^([A-Za-z0-9-]+\/)?[A-Za-z0-9._-]{1,100}$/),
        isPrivate: z.boolean().default(true),
        message: z.string().trim().min(1).max(300),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const g = await import("@/lib/github.server");
    const conn = await g.getConnection(context.userId).catch(() => null);
    if (!conn) return { ok: false as const, error: "Connect GitHub first" };
    // Read with the user's session so only their own project's files are sent.
    const { data: rows, error } = await context.supabase
      .from("project_files")
      .select("relative_path, content")
      .eq("project_id", data.projectId)
      .limit(1000);
    if (error) return { ok: false as const, error: "Could not read the project files" };
    if (!rows?.length) return { ok: false as const, error: "Save the project first — it has no files yet" };
    try {
      const result = await g.pushFiles({
        token: conn.token,
        login: conn.login,
        repo: data.repo,
        isPrivate: data.isPrivate,
        message: data.message,
        files: rows.map((r) => ({ path: r.relative_path, content: r.content })),
      });
      return { ok: true as const, ...result, count: rows.length };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : "Upload to GitHub failed" };
    }
  });
