import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Calendar, FileCode2, FolderOpen } from "lucide-react";
import { getCommunityProject } from "@/lib/community.functions";
import { communityFiles } from "@/lib/community";
import { CommunityHeader } from "@/components/community/CommunityHeader";
import { UserAvatar } from "@/components/community/UserAvatar";
import { PublicProjectView } from "@/components/community/PublicProjectView";

const projectQuery = (projectId: string) => queryOptions({
  queryKey: ["community", "project", projectId],
  queryFn: () => getCommunityProject({ data: { projectId } }),
  staleTime: 30_000,
});

export const Route = createFileRoute("/project/$projectId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(projectQuery(params.projectId)),
  head: ({ loaderData }) => {
    const project = loaderData?.project;
    const title = project ? `${project.name} by ${project.owner_display_name} — Whiterchat` : "Project not found — Whiterchat";
    const description = project?.description || (project ? `Explore ${project.name}, a public project built with Whiterchat.` : "This project is private or does not exist.");
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: PublicProjectPage,
});

function PublicProjectPage() {
  const { projectId } = Route.useParams();
  const { data } = useSuspenseQuery(projectQuery(projectId));

  if (!data) {
    return <div className="min-h-screen bg-background text-foreground"><CommunityHeader /><main className="mx-auto max-w-xl px-5 py-24 text-center"><FolderOpen className="mx-auto size-10 text-primary" /><h1 className="mt-5 text-3xl font-bold tracking-tight">Project not available</h1><p className="mt-3 text-muted-foreground">It may be private, removed, or the link may be incorrect.</p><Link to="/explore" search={{ q: "" }} className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"><ArrowLeft className="size-4" />Back to Explore</Link></main></div>;
  }

  const { project } = data;
  const files = communityFiles(data.files);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <CommunityHeader />
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-5">
        <Link to="/u/$username" params={{ username: project.owner_username }} className="mb-5 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />Back to {project.owner_display_name}'s profile</Link>
        <section className="mb-6 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <p className="font-mono text-xs text-primary">// public project</p>
            <h1 dir="auto" className="mt-2 break-words text-3xl font-bold tracking-tight sm:text-5xl">{project.name}</h1>
            <p dir="auto" className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">{project.description}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1.5"><FileCode2 className="size-3.5" />{project.total_files} files</span><span className="inline-flex items-center gap-1.5"><Calendar className="size-3.5" />Published {new Date(project.published_at || project.updated_at).toLocaleDateString()}</span></div>
          </div>
          <Link to="/u/$username" params={{ username: project.owner_username }} className="flex w-fit items-center gap-3 rounded-2xl border border-border bg-card p-3 pr-5 transition-colors hover:border-primary/40">
            <UserAvatar name={project.owner_display_name} photoUrl={project.owner_photo_url} className="size-11 rounded-xl" />
            <span><span className="block text-xs text-muted-foreground">Built by</span><span dir="auto" className="mt-0.5 block text-sm font-semibold">{project.owner_display_name}</span><span className="block text-[11px] text-primary">@{project.owner_username}</span></span>
          </Link>
        </section>
        <PublicProjectView files={files} />
        <p className="mt-3 text-center text-[11px] text-muted-foreground">Public source and read-only preview. Private account settings and project keys are never included.</p>
      </main>
    </div>
  );
}
