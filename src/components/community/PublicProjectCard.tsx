import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Calendar, FileCode2, FolderKanban } from "lucide-react";
import type { PublicProjectSummary } from "@/lib/community.functions";

export function PublicProjectCard({ project }: { project: PublicProjectSummary }) {
  return (
    <Link
      to="/project/$projectId"
      params={{ projectId: project.id }}
      className="bento-card group flex min-h-52 flex-col p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="send-orb inline-flex size-10 items-center justify-center rounded-xl text-primary-foreground">
          <FolderKanban className="size-4" />
        </span>
        <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>
      <h3 dir="auto" className="mt-5 truncate text-lg font-semibold tracking-tight text-foreground">
        {project.name}
      </h3>
      <p dir="auto" className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
        {project.description || "A project built with Whiterchat."}
      </p>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-5 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><FileCode2 className="size-3.5" />{project.total_files} files</span>
        <span className="inline-flex items-center gap-1.5"><Calendar className="size-3.5" />{new Date(project.published_at || project.updated_at).toLocaleDateString()}</span>
      </div>
    </Link>
  );
}
