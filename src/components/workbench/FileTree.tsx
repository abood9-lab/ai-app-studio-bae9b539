import { useEffect, useMemo, useRef, useState } from "react";
import {
  Braces,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Database,
  FileCode2,
  FileText,
  FileType,
  Folder,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Loader2,
  Lock,
  Package,
  Palette,
  Plus,
  Search,
  Settings2,
  SquareTerminal,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  buildFileTree,
  filterFileTree,
  flattenFileTree,
  folderPaths,
  isInsideFolder,
} from "@/lib/file-tree";

/** Icon and tint for a file, by name first and extension second. */
export function fileVisual(path: string): { Icon: LucideIcon; tint: string } {
  const name = (path.split("/").pop() ?? path).toLowerCase();
  const ext = name.includes(".") ? (name.split(".").pop() ?? "") : "";
  if (name === "package.json") return { Icon: Package, tint: "text-success" };
  if (name.startsWith(".env") || /lock(\.json|\.yaml|b)?$/.test(name) || ext === "lock")
    return { Icon: Lock, tint: "text-warning" };
  if (["html", "htm"].includes(ext)) return { Icon: Globe, tint: "text-chart-5" };
  if (["css", "scss", "sass", "less"].includes(ext)) return { Icon: Palette, tint: "text-chart-4" };
  if (["ts", "tsx"].includes(ext)) return { Icon: FileCode2, tint: "text-chart-1" };
  if (["js", "jsx", "mjs", "cjs"].includes(ext)) return { Icon: FileCode2, tint: "text-warning" };
  if (["py", "rb", "go", "rs", "java", "kt", "swift", "dart", "php", "c", "cpp", "cs"].includes(ext))
    return { Icon: FileCode2, tint: "text-chart-2" };
  if (ext === "json") return { Icon: Braces, tint: "text-warning" };
  if (["md", "mdx", "txt"].includes(ext)) return { Icon: FileText, tint: "text-muted-foreground" };
  if (["png", "jpg", "jpeg", "gif", "webp", "svg", "ico", "avif"].includes(ext))
    return { Icon: ImageIcon, tint: "text-chart-3" };
  if (["sql", "prisma", "db"].includes(ext)) return { Icon: Database, tint: "text-chart-2" };
  if (["sh", "bash", "zsh", "ps1", "bat"].includes(ext) || name === "dockerfile")
    return { Icon: SquareTerminal, tint: "text-success" };
  if (["yml", "yaml", "toml", "ini", "xml"].includes(ext) || name.includes("config"))
    return { Icon: Settings2, tint: "text-muted-foreground" };
  return { Icon: FileType, tint: "text-muted-foreground" };
}

interface FileTreeProps {
  paths: string[];
  activePath: string;
  /** Path the AI is writing right now, or "" when idle. */
  livePath: string;
  streaming: boolean;
  onSelect: (path: string) => void;
  onCreate: () => void;
}

const iconButton =
  "inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:pointer-events-none disabled:opacity-35";

export function FileTree({ paths, activePath, livePath, streaming, onSelect, onCreate }: FileTreeProps) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  const tree = useMemo(() => buildFileTree(paths), [paths]);
  const folders = useMemo(() => folderPaths(tree), [tree]);
  const searching = query.trim().length > 0;
  const rows = useMemo(
    () => flattenFileTree(filterFileTree(tree, query), searching ? new Set() : collapsed),
    [tree, query, searching, collapsed],
  );
  const writingPath = streaming ? livePath : "";

  // Opening a file, or the AI starting on one, reveals it even inside closed folders.
  useEffect(() => {
    const reveal = [activePath, writingPath].filter(Boolean);
    if (!reveal.length) return;
    setCollapsed((current) => {
      const next = [...current].filter((folder) => !reveal.some((p) => isInsideFolder(p, folder)));
      return next.length === current.size ? current : new Set(next);
    });
  }, [activePath, writingPath]);

  const toggle = (path: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(path)) next.add(path);
      return next;
    });

  const allCollapsed = folders.length > 0 && folders.every((f) => collapsed.has(f));

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = [...(listRef.current?.querySelectorAll<HTMLButtonElement>("[data-tree-row]") ?? [])];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const row = rows[index];
    const move = (to: number) => {
      event.preventDefault();
      items[Math.max(0, Math.min(items.length - 1, to))]?.focus();
    };
    if (event.key === "ArrowDown") move(index + 1);
    else if (event.key === "ArrowUp") move(index - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(items.length - 1);
    else if (row?.node.kind === "folder" && !searching) {
      const closed = collapsed.has(row.node.path);
      if ((event.key === "ArrowRight" && closed) || (event.key === "ArrowLeft" && !closed)) {
        event.preventDefault();
        toggle(row.node.path);
      }
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-1 px-3 pb-1 pt-2">
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span className="truncate">Explorer</span>
          <span className="rounded bg-secondary px-1 py-px font-mono text-[10px] font-medium normal-case tracking-normal">
            {paths.length}
          </span>
        </span>
        <span className="flex shrink-0 items-center">
          <button
            type="button"
            className={iconButton}
            title="New file"
            aria-label="New file"
            disabled={streaming}
            onClick={onCreate}
          >
            <Plus className="size-3.5" />
          </button>
          <button
            type="button"
            className={iconButton}
            title={allCollapsed ? "Expand all folders" : "Collapse all folders"}
            aria-label={allCollapsed ? "Expand all folders" : "Collapse all folders"}
            disabled={folders.length === 0 || searching}
            onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(folders))}
          >
            {allCollapsed ? <ChevronsUpDown className="size-3.5" /> : <ChevronsDownUp className="size-3.5" />}
          </button>
        </span>
      </div>

      <div className="relative mx-2 mb-1.5">
        <Search className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search files"
          aria-label="Search files"
          className="h-7 w-full rounded-md border border-border bg-background pl-7 pr-7 text-xs outline-hidden transition-colors placeholder:text-muted-foreground focus:border-primary"
        />
        {searching && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery("")}
            className="absolute right-1 top-1/2 inline-flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        )}
      </div>

      <div
        ref={listRef}
        role="tree"
        aria-label="Project files"
        onKeyDown={onKeyDown}
        className="thin-scroll min-h-0 flex-1 overflow-y-auto px-1.5 pb-3"
      >
        {rows.length === 0 && (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">
            {searching ? "No files match." : "No files yet."}
          </p>
        )}
        {rows.map(({ node, depth }) => {
          const guides = Array.from({ length: depth }, (_, i) => (
            <span key={i} aria-hidden className="w-3 shrink-0 self-stretch border-l border-border/70 ml-[7px] -mr-[7px]" />
          ));
          if (node.kind === "folder") {
            const open = searching || !collapsed.has(node.path);
            const holdsLive = !open && !!writingPath && isInsideFolder(writingPath, node.path);
            return (
              <button
                key={`d:${node.path}`}
                type="button"
                role="treeitem"
                aria-expanded={open}
                data-tree-row
                title={node.path}
                onClick={() => toggle(node.path)}
                className="flex h-7 w-full items-center gap-1 rounded-md pl-1 pr-2 text-left text-xs text-sidebar-foreground/90 outline-hidden transition-colors hover:bg-secondary focus-visible:bg-secondary"
              >
                {guides}
                <ChevronRight
                  className={`size-3.5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`}
                />
                {open ? (
                  <FolderOpen className="size-3.5 shrink-0 text-primary" />
                ) : (
                  <Folder className="size-3.5 shrink-0 text-primary" />
                )}
                <span className="min-w-0 flex-1 truncate font-medium">{node.name}</span>
                {holdsLive ? (
                  <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-primary" />
                ) : (
                  !open && (
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                      {node.fileCount}
                    </span>
                  )
                )}
              </button>
            );
          }
          const { Icon, tint } = fileVisual(node.path);
          const active = node.path === activePath;
          const writing = node.path === writingPath;
          return (
            <button
              key={`f:${node.path}`}
              type="button"
              role="treeitem"
              aria-selected={active}
              data-tree-row
              title={node.path}
              onClick={() => onSelect(node.path)}
              className={`flex h-7 w-full items-center gap-1 rounded-md pl-1 pr-2 text-left text-xs outline-hidden transition-colors focus-visible:ring-1 focus-visible:ring-ring ${
                active
                  ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/80 hover:bg-secondary"
              }`}
            >
              {guides}
              <span className="w-3.5 shrink-0" />
              <Icon className={`size-3.5 shrink-0 ${tint}`} />
              <span className="min-w-0 flex-1 truncate">{node.name}</span>
              {writing && <Loader2 className="size-3 shrink-0 animate-spin text-primary" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
