import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { History, Loader2, RotateCcw, GitCompare, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { confirmDialog } from "@/components/AppDialogs";
import { createCheckpoint, getCheckpoint, listCheckpoints } from "@/lib/checkpoints.functions";
import { diffFiles, lineStats, type CheckpointDiff, type FileContents } from "@/lib/checkpoints";
import type { WorkspaceFile } from "@/lib/types";

type FileMap = Record<string, WorkspaceFile>;
interface Row { id: string; label: string; file_count: number; created_at: string }

export function contentsOf(files: FileMap): FileContents {
  return Object.fromEntries(Object.entries(files).map(([path, file]) => [path, file.content]));
}

interface Props {
  files: FileMap;
  disabled: boolean;
  ensureProject: () => Promise<string>;
  projectId: string;
  onRestore: (files: FileMap) => void;
}

export function VersionsPanel({ files, disabled, ensureProject, projectId, onRestore }: Props) {
  const list = useServerFn(listCheckpoints);
  const create = useServerFn(createCheckpoint);
  const get = useServerFn(getCheckpoint);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState("");
  const [compare, setCompare] = useState<{ id: string; diff: CheckpointDiff; old: FileContents } | null>(null);

  const refresh = useCallback(async () => {
    if (!projectId) return setRows([]);
    setLoading(true);
    try { setRows(await list({ data: { projectId } })); }
    catch { toast.error("Could not load versions"); }
    finally { setLoading(false); }
  }, [projectId, list]);

  useEffect(() => { if (open) void refresh(); }, [open, refresh]);

  const saveNow = async () => {
    setBusy("save");
    try {
      const id = await ensureProject();
      await create({ data: { projectId: id, label: "Manual save", files: contentsOf(files) } });
      toast.success("Version saved");
      await refresh();
    } catch { toast.error("Could not save this version"); }
    finally { setBusy(""); }
  };

  const doCompare = async (id: string) => {
    setBusy(id);
    try {
      const cp = await get({ data: { id } });
      setCompare({ id, diff: diffFiles(cp.files, contentsOf(files)), old: cp.files });
    } catch { toast.error("Could not open this version"); }
    finally { setBusy(""); }
  };

  const restore = async (id: string) => {
    if (!(await confirmDialog({ title: "Restore this version?", description: "Your current files are saved as a version first, so you can come back.", confirmLabel: "Restore" }))) return;
    setBusy(id);
    try {
      const pid = await ensureProject();
      await create({ data: { projectId: pid, label: "Before restore", files: contentsOf(files) } });
      const cp = await get({ data: { id } });
      const next: FileMap = {};
      for (const [path, content] of Object.entries(cp.files))
        next[path] = { path, content, language: files[path]?.language ?? (path.split(".").pop() ?? "text") };
      onRestore(next);
      toast.success("Version restored");
      setCompare(null);
      await refresh();
    } catch { toast.error("Could not restore this version"); }
    finally { setBusy(""); }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" title="Versions" aria-label="Versions" disabled={disabled}>
          <History />
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col gap-4 overflow-y-auto sm:max-w-md">
        <SheetHeader><SheetTitle>Versions</SheetTitle></SheetHeader>
        <p className="text-sm text-muted-foreground">A version is saved automatically before every AI change. Compare any version with your current files or restore it.</p>
        <Button onClick={saveNow} disabled={busy !== "" || !Object.keys(files).length}>
          {busy === "save" ? <Loader2 className="animate-spin" /> : <Plus />} Save version now
        </Button>
        {loading ? <Loader2 className="mx-auto animate-spin" /> : rows.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">No versions yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {rows.map((row) => (
              <li key={row.id} className="rounded-lg border border-border p-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{row.label || "Version"}</p>
                    <p className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()} · {row.file_count} files</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="sm" variant="outline" disabled={busy !== ""} onClick={() => void doCompare(row.id)} aria-label="Compare">
                      {busy === row.id ? <Loader2 className="animate-spin" /> : <GitCompare />}
                    </Button>
                    <Button size="sm" variant="outline" disabled={busy !== ""} onClick={() => void restore(row.id)} aria-label="Restore">
                      <RotateCcw />
                    </Button>
                  </div>
                </div>
                {compare?.id === row.id && (
                  <div className="mt-3 space-y-1 border-t border-border pt-2 text-xs">
                    {!compare.diff.added.length && !compare.diff.removed.length && !compare.diff.changed.length && <p className="text-muted-foreground">Identical to your current files.</p>}
                    {compare.diff.changed.map((p) => { const s = lineStats(compare.old[p] ?? "", files[p]?.content ?? ""); return <p key={p} className="truncate">✎ {p} <span className="text-primary">+{s.added}</span> <span className="text-destructive">−{s.removed}</span></p>; })}
                    {compare.diff.added.map((p) => <p key={p} className="truncate text-primary">+ {p} (new since)</p>)}
                    {compare.diff.removed.map((p) => <p key={p} className="truncate text-destructive">− {p} (deleted since)</p>)}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </SheetContent>
    </Sheet>
  );
}
