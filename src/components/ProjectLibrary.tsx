import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ExternalLink, FolderOpen, Globe2, Loader2, Lock, Search, Trash2, X } from "lucide-react";
import { confirmDialog, promptDialog } from "@/components/AppDialogs";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { WorkspaceFile } from "@/lib/types";
import { inferLanguage } from "@/lib/artifact-parser";
import { projectPublication } from "@/lib/community";
import { Button } from "@/components/ui/button";

export function ProjectLibrary({
  onLoad,
}: {
  onLoad: (id: string, name: string, files: Record<string, WorkspaceFile>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [projects, setProjects] = useState<Tables<"projects">[]>([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const show = async () => {
    setOpen(true);
    setBusy(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in to open your projects");
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("owner_id", auth.user.id)
        .order("updated_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      setProjects(data ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load projects");
    } finally {
      setBusy(false);
    }
  };

  const load = async (project: Tables<"projects">) => {
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from("project_files")
        .select("relative_path,content")
        .eq("project_id", project.id)
        .order("relative_path")
        .limit(500);
      if (error) throw error;
      const files = Object.fromEntries(
        (data ?? []).map((file) => [
          file.relative_path,
          {
            path: file.relative_path,
            content: file.content,
            language: inferLanguage(file.relative_path),
          },
        ]),
      );
      onLoad(project.id, project.name, files);
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open project");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (project: Tables<"projects">) => {
    if (
      !(await confirmDialog({
        title: "Delete this project?",
        description: `“${project.name}” and its files will be removed. This cannot be undone.`,
        confirmLabel: "Delete project",
        danger: true,
      }))
    )
      return;
    setBusy(true);
    const { error } = await supabase.from("projects").delete().eq("id", project.id);
    if (error) toast.error(error.message);
    else setProjects((previous) => previous.filter((item) => item.id !== project.id));
    setBusy(false);
  };

  const toggleVisibility = async (project: Tables<"projects">) => {
    const isPublic = project.visibility !== "public";
    let description = project.description;
    if (isPublic) {
      const answer = await promptDialog({
        title: `Publish “${project.name}”?`,
        description: "Anyone can open its preview and source files. Remove private keys from the code first. Add a short public description.",
        label: "Public project description",
        defaultValue: description || project.name,
        placeholder: "What does this project do?",
        confirmLabel: "Publish project",
      });
      if (answer === null) return;
      description = answer;
    }
    setBusy(true);
    const now = new Date().toISOString();
    const publication = projectPublication(isPublic, description, now);
    const { error } = await supabase
      .from("projects")
      .update({ ...publication, updated_at: now })
      .eq("id", project.id);
    if (error) {
      toast.error(error.message);
    } else {
      setProjects((previous) => previous.map((item) => item.id === project.id ? { ...item, ...publication, updated_at: now } : item));
      toast.success(isPublic ? "Project published to your public profile" : "Project is private again");
    }
    setBusy(false);
  };

  return (
    <>
      <Button variant="ghost" size="icon" title="My projects" aria-label="My projects" onClick={() => void show()}>
        <FolderOpen />
      </Button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4" onClick={() => setOpen(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label="My projects"
            className="thin-scroll max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-background p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div><h2 className="text-lg font-semibold">My projects</h2><p className="mt-0.5 text-xs text-muted-foreground">Publish a project to show it on your public profile.</p></div>
              <Button variant="ghost" size="icon" aria-label="Close projects" onClick={() => setOpen(false)}><X /></Button>
            </div>
            <label className="mb-4 flex items-center gap-2 border-b border-border pb-2">
              <Search className="size-4 text-muted-foreground" />
              <input aria-label="Search projects" placeholder="Search projects" className="min-w-0 flex-1 bg-transparent text-sm outline-none" value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            {busy ? (
              <Loader2 className="mx-auto animate-spin text-primary" />
            ) : projects.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No saved projects yet.</p>
            ) : (
              projects
                .filter((project) => project.name.toLowerCase().includes(search.toLowerCase()))
                .map((project) => {
                  const isPublic = project.visibility === "public";
                  return (
                    <div key={project.id} className="flex items-center gap-1 border-b border-border py-3">
                      <Button variant="ghost" className="h-auto min-w-0 flex-1 justify-start whitespace-normal px-2 py-2 text-left" onClick={() => void load(project)}>
                        <FolderOpen className="shrink-0" />
                        <span className="min-w-0">
                          <span className="flex items-center gap-2">
                            <span dir="auto" className="truncate font-medium">{project.name}</span>
                            <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${isPublic ? "bg-success/10 text-success" : "bg-secondary text-muted-foreground"}`}>
                              {isPublic ? <Globe2 className="size-2.5" /> : <Lock className="size-2.5" />}{isPublic ? "Public" : "Private"}
                            </span>
                          </span>
                          <span className="mt-1 block text-xs font-normal text-muted-foreground">{project.total_files} files · {new Date(project.updated_at).toLocaleDateString()}</span>
                        </span>
                      </Button>
                      {isPublic && (
                        <Link to="/project/$projectId" params={{ projectId: project.id }} target="_blank" aria-label={`View public ${project.name}`} title="View public project" className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"><ExternalLink className="size-4" /></Link>
                      )}
                      <Button variant="ghost" size="icon" aria-label={isPublic ? `Make ${project.name} private` : `Publish ${project.name}`} title={isPublic ? "Make private" : "Publish to profile"} onClick={() => void toggleVisibility(project)}>
                        {isPublic ? <Lock className="size-4" /> : <Globe2 className="size-4 text-primary" />}
                      </Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${project.name}`} onClick={() => void remove(project)}><Trash2 className="text-destructive" /></Button>
                    </div>
                  );
                })
            )}
          </section>
        </div>
      )}
    </>
  );
}
