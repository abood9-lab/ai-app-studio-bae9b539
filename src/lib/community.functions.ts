import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export type PublicProfile = Database["public"]["Functions"]["search_public_profiles"]["Returns"][number];
export type PublicProjectSummary = Database["public"]["Functions"]["list_public_projects"]["Returns"][number];
export type PublicProject = Database["public"]["Functions"]["get_public_project"]["Returns"][number];
export type PublicProjectFile = Database["public"]["Functions"]["list_public_project_files"]["Returns"][number];

function createPublicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export const searchCommunity = createServerFn({ method: "GET" })
  .inputValidator((input: { query?: string }) => ({
    query: z.string().trim().max(100).parse(input.query ?? ""),
  }))
  .handler(async ({ data }) => {
    const { data: profiles, error } = await createPublicClient().rpc("search_public_profiles", {
      p_query: data.query,
      p_limit: 40,
    });
    if (error) throw new Error("Could not search the community");
    return profiles ?? [];
  });

export const getCommunityProfile = createServerFn({ method: "GET" })
  .inputValidator((input: { username: string }) => ({
    username: z.string().trim().min(1).max(64).parse(input.username),
  }))
  .handler(async ({ data }) => {
    const client = createPublicClient();
    const { data: rows, error } = await client.rpc("get_public_profile", {
      p_username: data.username,
    });
    if (error) throw new Error("Could not load this profile");
    const profile = rows?.[0] ?? null;
    if (!profile) return null;
    const { data: projects, error: projectsError } = await client.rpc("list_public_projects", {
      p_owner_id: profile.id,
    });
    if (projectsError) throw new Error("Could not load public projects");
    return { profile, projects: projects ?? [] };
  });

export type CommunityPostRow = Database["public"]["Functions"]["list_community_posts"]["Returns"][number];
export type CommunityPost = CommunityPostRow & { media_url: string | null };
export type CommunityComment = Database["public"]["Functions"]["list_community_comments"]["Returns"][number];

export const getCommunityFeed = createServerFn({ method: "GET" })
  .inputValidator((input: { kind?: "post" | "reel"; postId?: string }) => ({
    ...(input.kind ? { kind: z.enum(["post", "reel"]).parse(input.kind) } : {}),
    ...(input.postId ? { postId: z.string().uuid().parse(input.postId) } : {}),
  }))
  .handler(async ({ data }): Promise<CommunityPost[]> => {
    const client = createPublicClient();
    const { data: rows, error } = await client.rpc("list_community_posts", {
      p_limit: 50,
      ...(data.kind ? { p_kind: data.kind } : {}),
      ...(data.postId ? { p_post_id: data.postId } : {}),
    });
    if (error) throw new Error("Could not load the community feed");

    return Promise.all((rows ?? []).map(async ({ media_path: mediaPath, ...row }) => {
      if (!mediaPath) return { ...row, media_path: mediaPath, media_url: null };
      const { data: signed, error: signedError } = await client.storage
        .from("community-media")
        .createSignedUrl(mediaPath, 60 * 60);
      if (signedError) return { ...row, media_path: mediaPath, media_url: null };
      return { ...row, media_path: mediaPath, media_url: signed.signedUrl };
    }));
  });

export const getCommunityProject = createServerFn({ method: "GET" })
  .inputValidator((input: { projectId: string }) => ({
    projectId: z.string().trim().min(1).max(150).parse(input.projectId),
  }))
  .handler(async ({ data }) => {
    const client = createPublicClient();
    const { data: rows, error } = await client.rpc("get_public_project", {
      p_project_id: data.projectId,
    });
    if (error) throw new Error("Could not load this project");
    const project = rows?.[0] ?? null;
    if (!project) return null;
    const { data: files, error: filesError } = await client.rpc("list_public_project_files", {
      p_project_id: data.projectId,
    });
    if (filesError) throw new Error("Could not load public project files");
    return { project, files: files ?? [] };
  });
