import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MAX_CHECKPOINTS } from "@/lib/checkpoints";

const projectId = z.string().trim().min(1).max(150);

/** The project's checkpoints, newest first, without their file contents. */
export const listCheckpoints = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId }).parse(d))
  .handler(async ({ context, data }) => {
    const { data: rows, error } = await context.supabase
      .from("project_checkpoints")
      .select("id, label, file_count, created_at")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false })
      .limit(MAX_CHECKPOINTS);
    if (error) throw new Error("Could not load versions");
    return rows ?? [];
  });

/** Saves the given files as a new checkpoint and drops the oldest beyond the limit. */
export const createCheckpoint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        projectId,
        label: z.string().trim().max(200),
        files: z.record(z.string().max(500), z.string().max(2_000_000)),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { data: row, error } = await context.supabase
      .from("project_checkpoints")
      .insert({
        project_id: data.projectId,
        owner_id: context.userId,
        label: data.label,
        files: data.files,
        file_count: Object.keys(data.files).length,
      })
      .select("id")
      .single();
    if (error) throw new Error("Could not save this version");
    const { data: old } = await context.supabase
      .from("project_checkpoints")
      .select("id")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false })
      .range(MAX_CHECKPOINTS, MAX_CHECKPOINTS + 50);
    if (old?.length)
      await context.supabase.from("project_checkpoints").delete().in("id", old.map((r) => r.id));
    return { id: row.id };
  });

/** One checkpoint's files, for comparing or restoring. */
export const getCheckpoint = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { data: row, error } = await context.supabase
      .from("project_checkpoints")
      .select("id, label, created_at, files")
      .eq("id", data.id)
      .maybeSingle();
    if (error || !row) throw new Error("This version was not found");
    return { ...row, files: (row.files ?? {}) as Record<string, string> };
  });
