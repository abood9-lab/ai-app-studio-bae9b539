import { useEffect, useMemo, useRef, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import { ChevronRight, Loader2, Redo2, Trash2, Undo2 } from "lucide-react";
import type { WorkspaceFile } from "@/lib/types";
import { FileTree, fileVisual } from "@/components/workbench/FileTree";

const TREE_WIDTH = 224;
const TREE_MIN = 150;
const TREE_MAX = 480;

const languageFor = (path: string) => {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    html: "html", htm: "html", css: "css", scss: "scss", less: "less",
    js: "javascript", jsx: "javascript", mjs: "javascript", cjs: "javascript",
    ts: "typescript", tsx: "typescript", json: "json", md: "markdown",
    py: "python", sql: "sql", yml: "yaml", yaml: "yaml", xml: "xml", svg: "xml", sh: "shell",
  };
  return map[ext] ?? "plaintext";
};

interface CodeViewProps {
  files: Record<string, WorkspaceFile>;
  selectedPath: string;
  onSelect: (path: string) => void;
  /** Path the AI is writing right now, or "" when idle. */
  livePath: string;
  streaming: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onCreate: () => void;
  onDelete: (path: string) => void;
  onChange: (path: string, content: string) => void;
}

export function CodeView({
  files,
  selectedPath,
  onSelect,
  livePath,
  streaming,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onCreate,
  onDelete,
  onChange,
}: CodeViewProps) {
  const paths = useMemo(() => Object.keys(files).sort(), [files]);
  const activePath = selectedPath && files[selectedPath] ? selectedPath : (paths[0] ?? "");
  const content = files[activePath]?.content ?? "";
  const isLive = streaming && activePath === livePath;
  const lineCount = useMemo(() => content.split("\n").length, [content]);
  type MonacoEditor = Parameters<OnMount>[0];
  const editorRef = useRef<MonacoEditor | null>(null);
  const [treeWidth, setTreeWidth] = useState(TREE_WIDTH);
  const crumbs = useMemo(() => activePath.split("/").filter(Boolean), [activePath]);
  const { Icon: ActiveIcon, tint: activeTint } = fileVisual(activePath);

  const startResize = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = event.currentTarget.parentElement?.getBoundingClientRect().width ?? treeWidth;
    const move = (e: PointerEvent) =>
      setTreeWidth(Math.max(TREE_MIN, Math.min(TREE_MAX, startWidth + e.clientX - startX)));
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const isDark = typeof document !== "undefined" && document.documentElement.classList.contains("dark");

  // Keep the newest line in view while the AI is typing.
  useEffect(() => {
    const editor = editorRef.current;
    if (isLive && editor) editor.revealLine(editor.getModel()?.getLineCount() ?? 1);
  }, [content, isLive]);

  const smallButton =
    "inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:pointer-events-none disabled:opacity-35";

  return (
    <div className="flex min-h-0 flex-1">
      <div
        className="relative flex shrink-0 flex-col border-r border-border bg-sidebar"
        style={{ width: `min(${treeWidth}px, 45%)` }}
      >
        <FileTree
          paths={paths}
          activePath={activePath}
          livePath={livePath}
          streaming={streaming}
          onSelect={onSelect}
          onCreate={onCreate}
        />
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize file explorer"
          title="Drag to resize"
          onPointerDown={startResize}
          onDoubleClick={() => setTreeWidth(TREE_WIDTH)}
          className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none transition-colors hover:bg-primary/30 active:bg-primary/40"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col bg-background">
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5">
          <span className="flex min-w-0 items-center gap-2">
            {activePath ? (
              <nav aria-label="File path" className="flex min-w-0 items-center gap-0.5 overflow-hidden text-xs">
                {crumbs.map((part, i) => {
                  const last = i === crumbs.length - 1;
                  return (
                    <span key={`${i}-${part}`} className={`flex items-center gap-0.5 ${last ? "min-w-0" : "shrink-0 max-sm:hidden"}`}>
                      {i > 0 && <ChevronRight className="size-3 shrink-0 text-muted-foreground/60 max-sm:hidden" />}
                      {last && <ActiveIcon className={`mr-1 size-3.5 shrink-0 ${activeTint}`} />}
                      <span className={last ? "truncate font-medium text-foreground" : "text-muted-foreground"}>
                        {part}
                      </span>
                    </span>
                  );
                })}
              </nav>
            ) : (
              <span className="truncate text-xs text-muted-foreground">No file selected</span>
            )}
            {isLive && (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-accent-soft px-2 py-0.5 text-[11px] font-medium text-primary">
                <span className="size-1.5 animate-pulse rounded-full bg-primary" /> AI is writing
              </span>
            )}
          </span>
          <div className="flex shrink-0 items-center">
            <span className="mr-2 hidden font-mono text-[11px] text-muted-foreground sm:inline">
              {lineCount} lines
            </span>
            <button
              type="button"
              className={smallButton}
              title="Undo"
              aria-label="Undo"
              disabled={!canUndo || streaming}
              onClick={onUndo}
            >
              <Undo2 className="size-3.5" />
            </button>
            <button
              type="button"
              className={smallButton}
              title="Redo"
              aria-label="Redo"
              disabled={!canRedo || streaming}
              onClick={onRedo}
            >
              <Redo2 className="size-3.5" />
            </button>
            <button
              type="button"
              className={smallButton}
              title="Delete file"
              aria-label="Delete file"
              disabled={!activePath || streaming}
              onClick={() => onDelete(activePath)}
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="relative min-h-0 flex-1" dir="ltr">
          {activePath ? (
            <Editor
              path={activePath}
              language={languageFor(activePath)}
              value={content}
              theme={isDark ? "vs-dark" : "light"}
              onMount={(editor) => {
                editorRef.current = editor;
              }}
              onChange={(value) => {
                if (!streaming && activePath) onChange(activePath, value ?? "");
              }}
              loading={
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  <Loader2 className="mr-2 size-4 animate-spin" /> Loading editor…
                </div>
              }
              options={{
                readOnly: streaming,
                fontSize: 13,
                minimap: { enabled: true },
                automaticLayout: true,
                scrollBeyondLastLine: false,
                wordWrap: "off",
                tabSize: 2,
                smoothScrolling: true,
                cursorBlinking: "smooth",
                bracketPairColorization: { enabled: true },
                formatOnPaste: true,
                renderWhitespace: "selection",
              }}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              No file selected
            </div>
          )}
          {isLive && <span className="sr-only" aria-live="off">AI is writing</span>}
        </div>
      </div>
    </div>
  );
}
