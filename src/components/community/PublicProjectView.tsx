import { useMemo, useState } from "react";
import { Code2, Eye, FileCode2, Lock, RotateCw } from "lucide-react";
import { buildPreviewHtml, listPreviewPages } from "@/lib/artifact-parser";
import type { WorkspaceFile } from "@/lib/types";

export function PublicProjectView({ files }: { files: Record<string, WorkspaceFile> }) {
  const [tab, setTab] = useState<"preview" | "code">("preview");
  const [selectedPath, setSelectedPath] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const paths = useMemo(() => Object.keys(files).sort(), [files]);
  const pages = useMemo(() => listPreviewPages(files), [files]);
  const activePage = pages.includes(selectedPath) ? selectedPath : (pages[0] ?? "");
  const activePath = files[selectedPath] ? selectedPath : (paths[0] ?? "");
  const html = useMemo(() => buildPreviewHtml(files, activePage), [files, activePage]);

  if (!paths.length) {
    return <div className="flex min-h-96 items-center justify-center rounded-2xl border border-border bg-card text-sm text-muted-foreground">This project has no public files.</div>;
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-elevated" aria-label="Public project viewer">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
          <button type="button" onClick={() => setTab("preview")} aria-pressed={tab === "preview"} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${tab === "preview" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}><Eye className="size-3.5" />Preview</button>
          <button type="button" onClick={() => setTab("code")} aria-pressed={tab === "code"} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${tab === "code" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}><Code2 className="size-3.5" />Source</button>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:inline-flex"><Lock className="size-3" />Read only</span>
          {tab === "preview" && <button type="button" aria-label="Reload public preview" title="Reload preview" onClick={() => setReloadKey((key) => key + 1)} className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"><RotateCw className="size-3.5" /></button>}
        </div>
      </div>
      {tab === "preview" ? (
        <div className="bg-muted/40 p-2 sm:p-4">
          <iframe key={`${activePage}-${reloadKey}`} title="Public project live preview" sandbox="allow-scripts allow-forms allow-modals allow-popups" srcDoc={html} className="h-[65dvh] min-h-96 w-full rounded-xl border border-border bg-background" />
        </div>
      ) : (
        <div className="flex h-[65dvh] min-h-96 min-w-0">
          <aside className="thin-scroll w-40 shrink-0 overflow-y-auto border-r border-border bg-sidebar p-2 sm:w-56">
            {paths.map((path) => (
              <button key={path} type="button" onClick={() => setSelectedPath(path)} title={path} className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left font-mono text-[11px] ${activePath === path ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-muted-foreground hover:bg-secondary"}`}>
                <FileCode2 className="size-3.5 shrink-0" /><span className="truncate">{path}</span>
              </button>
            ))}
          </aside>
          <div className="thin-scroll min-w-0 flex-1 overflow-auto bg-background">
            <div className="sticky top-0 border-b border-border bg-card px-4 py-2 font-mono text-xs text-muted-foreground">{activePath}</div>
            <pre dir="ltr" className="p-4 font-mono text-xs leading-6 text-foreground"><code>{files[activePath]?.content ?? ""}</code></pre>
          </div>
        </div>
      )}
    </section>
  );
}
