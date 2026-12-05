import { useEffect, useMemo, useRef } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import {
  Check,
  FileCode,
  FileJson,
  FileText,
  FileType,
  Loader2,
  Palette,
  Plus,
  Redo2,
  Trash2,
  Undo2,
} from "lucide-react";
import type { WorkspaceFile } from "@/lib/types";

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

const fileIcon = (path: string) => {
  if (/\.html?$/i.test(path)) return FileCode;
  if (/\.(css|scss)$/i.test(path)) return Palette;
  if (/\.json$/i.test(path)) return FileJson;
  if (/\.(md|txt)$/i.test(path)) return FileText;
  return FileType;
};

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
      <div className="thin-scroll flex w-36 shrink-0 flex-col overflow-y-auto border-r border-border bg-sidebar sm:w-48">
        <div className="flex items-center justify-between px-3 py-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Files
          </span>
          <button
            type="button"
            className={smallButton}
            title="New file"
            aria-label="New file"
            disabled={streaming}
            onClick={onCreate}
          >
            <Plus className="size-3.5" />
          </button>
        </div>
        <ul className="space-y-0.5 px-1.5 pb-3">
          {paths.map((path) => {
            const Icon = fileIcon(path);
            const writing = streaming && path === livePath;
            return (
              <li key={path}>
                <button
                  type="button"
                  title={path}
                  onClick={() => onSelect(path)}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-mono text-xs transition-colors ${
                    activePath === path
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/80 hover:bg-secondary"
                  }`}
                >
                  <Icon className="size-3.5 shrink-0 opacity-70" />
                  <span className="min-w-0 flex-1 truncate">{path}</span>
                  {writing ? (
                    <Loader2 className="size-3 shrink-0 animate-spin text-primary" />
                  ) : (
                    streaming && <Check className="size-3 shrink-0 text-success" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex min-w-0 flex-1 flex-col bg-background">
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate font-mono text-xs text-foreground">
              {activePath || "No file selected"}
            </span>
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
