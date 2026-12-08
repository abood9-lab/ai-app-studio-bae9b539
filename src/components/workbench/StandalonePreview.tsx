import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { buildPreviewHtml, listPreviewPages } from "@/lib/artifact-parser";
import { previewEntry } from "@/lib/preview-project";
import { answerCloudCall, type CloudConnection } from "@/lib/cloud-bridge";
import type { WorkspaceFile } from "@/lib/types";

const SANDBOX = "allow-scripts allow-forms allow-modals allow-popups";

/** Full-page app preview. The app runs in an opaque-origin frame, so it never shares this site's session. */
export function StandalonePreview({
  files,
  cloud,
  initialPage,
  supabase,
}: {
  files: Record<string, WorkspaceFile>;
  cloud: CloudConnection | null;
  initialPage: string;
  supabase: { url: string; key: string } | null;
}) {
  const pages = listPreviewPages(files);
  const [page, setPage] = useState(initialPage);
  const activePage = page && files[page] ? page : (pages[0] ?? "");
  const [html, setHtml] = useState("");
  const [error, setError] = useState("");
  const frameRef = useRef<HTMLIFrameElement>(null);
  const cloudRef = useRef(cloud);
  cloudRef.current = cloud;
  const supabaseConfig = supabase ? JSON.stringify(supabase) : "";

  useEffect(() => {
    let cancelled = false;
    const headExtra = supabaseConfig
      ? `<script>window.CODZER_SUPABASE=${supabaseConfig.replace(/</g, "\\u003c")}</script>`
      : "";
    setError("");
    if (!previewEntry(files, activePage)) {
      setHtml(buildPreviewHtml(files, activePage, headExtra));
      return;
    }
    setHtml("");
    void import("@/lib/preview-bundler")
      .then(({ bundlePreview }) => bundlePreview(files, activePage, headExtra))
      .then((compiled) => {
        if (!cancelled) setHtml(compiled);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "The app could not be built");
      });
    return () => {
      cancelled = true;
    };
  }, [files, activePage, supabaseConfig]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data: unknown = event.data;
      if (event.source !== frameRef.current?.contentWindow || !data || typeof data !== "object") return;
      if ("cloud" in data) {
        void answerCloudCall(event.source as Window, cloudRef.current, data.cloud);
        return;
      }
      if ("navigate" in data && typeof data.navigate === "string") {
        const target = data.navigate.replace(/^\.?\//, "").replace(/[?#].*$/, "").toLowerCase();
        const match = Object.keys(files).find((path) => path.toLowerCase() === target);
        if (match) setPage(match);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [files]);

  if (error)
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background p-6 text-foreground">
        <div className="max-w-lg rounded-2xl border border-destructive/40 bg-card p-6">
          <h1 className="text-base font-semibold">This app could not be built</h1>
          <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap font-mono text-xs text-muted-foreground">{error}</pre>
        </div>
      </main>
    );
  if (!html)
    return (
      <main role="status" className="flex min-h-dvh items-center justify-center gap-2 bg-background text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-primary" /> Building preview…
      </main>
    );
  return (
    <iframe
      ref={frameRef}
      key={activePage}
      title="Application preview"
      sandbox={SANDBOX}
      srcDoc={html}
      className="block h-dvh w-screen border-0 bg-white"
    />
  );
}
