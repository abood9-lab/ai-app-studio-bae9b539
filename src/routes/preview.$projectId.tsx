import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FolderOpen, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { cloudAdmin } from "@/lib/cloud.functions";
import { getCommunityProject } from "@/lib/community.functions";
import { communityFiles } from "@/lib/community";
import { inferLanguage } from "@/lib/artifact-parser";
import { StandalonePreview } from "@/components/workbench/StandalonePreview";
import type { CloudConnection } from "@/lib/cloud-bridge";
import type { WorkspaceFile } from "@/lib/types";

interface PreviewData {
  name: string;
  files: Record<string, WorkspaceFile>;
  cloud: CloudConnection | null;
  supabase: { url: string; key: string } | null;
}

export const Route = createFileRoute("/preview/$projectId")({
  validateSearch: (search: Record<string, unknown>): { page?: string } =>
    typeof search["page"] === "string" ? { page: search["page"] } : {},
  head: () => ({
    meta: [
      { title: "App preview — Whiterchat" },
      { name: "description", content: "Full-page preview of an app built with Whiterchat." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "App preview — Whiterchat" },
      { property: "og:description", content: "Full-page preview of an app built with Whiterchat." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PreviewPage,
});

function PreviewPage() {
  const { projectId } = Route.useParams();
  const { page } = Route.useSearch();
  const { user, loading: authLoading } = useAuth();
  const loadCloud = useServerFn(cloudAdmin);
  const loadPublic = useServerFn(getCommunityProject);

  const { data, isPending } = useQuery({
    queryKey: ["preview", projectId, user?.id ?? "visitor"],
    enabled: !authLoading,
    staleTime: 0,
    queryFn: async (): Promise<PreviewData | null> => {
      // The owner sees their latest saved files, private or not.
      if (user) {
        const { data: project } = await supabase
          .from("projects")
          .select("id,name")
          .eq("id", projectId)
          .maybeSingle();
        if (project) {
          const { data: rows } = await supabase
            .from("project_files")
            .select("relative_path,content")
            .eq("project_id", project.id);
          const files = Object.fromEntries(
            (rows ?? []).map((row) => [
              row.relative_path,
              { path: row.relative_path, content: row.content, language: inferLanguage(row.relative_path) },
            ]),
          );
          let cloud: CloudConnection | null = null;
          let ownSupabase: PreviewData["supabase"] = null;
          try {
            const { status } = await loadCloud({ data: { projectId: project.id, action: "status" } });
            if (status?.enabled && status.backend === "codzer")
              cloud = { projectId: project.id, apiKey: status.apiKey };
            if (status?.enabled && status.backend === "supabase" && status.supabaseUrl)
              ownSupabase = { url: status.supabaseUrl, key: status.supabaseKey };
          } catch {
            // The app still opens; its cloud calls report that Cloud is off.
          }
          return { name: project.name, files, cloud, supabase: ownSupabase };
        }
      }
      // Everyone else only sees projects their owner made public.
      const shared = await loadPublic({ data: { projectId } });
      if (!shared) return null;
      return { name: shared.project.name, files: communityFiles(shared.files), cloud: null, supabase: null };
    },
  });

  if (authLoading || isPending)
    return (
      <main role="status" className="flex min-h-dvh items-center justify-center gap-2 bg-background text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-primary" /> Opening preview…
      </main>
    );

  if (!data || Object.keys(data.files).length === 0)
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-5 text-center text-foreground">
        <div className="max-w-md">
          <FolderOpen className="mx-auto size-10 text-primary" />
          <h1 className="mt-5 text-2xl font-bold tracking-tight">Preview not available</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            This project is private, empty, or the link is incorrect. Sign in as its owner to open it.
          </p>
          <Link to="/" className="mt-6 inline-flex text-sm font-medium text-primary hover:underline">
            Back to Whiterchat
          </Link>
        </div>
      </main>
    );

  return (
    <StandalonePreview
      files={data.files}
      cloud={data.cloud}
      supabase={data.supabase}
      initialPage={page ?? ""}
    />
  );
}
