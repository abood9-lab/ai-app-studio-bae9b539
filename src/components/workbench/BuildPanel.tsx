import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Github,
  Hammer,
  Loader2,
  Sparkles,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { connectGitHub, getGitHubAccount, type GitHubAccount } from "@/lib/github.functions";
import {
  getBuildDownload,
  getBuildPreview,
  getNativeBuild,
  startNativeBuild,
} from "@/lib/native-builds.functions";
import {
  BUILD_TARGETS,
  PREVIEW_ARTIFACT,
  isFinalStatus,
  type NativeBuild,
} from "@/lib/native-builds";
import { getAppPlatform, inferAppPlatform } from "@/lib/app-platforms";
import type { WorkspaceFile } from "@/lib/types";

const TOKEN_URL =
  "https://github.com/settings/tokens/new?scopes=repo,workflow&description=Codzer%20builds";
const POLL_MS = 8000;

const formatSize = (bytes: number) =>
  bytes > 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Builds the project into installable files with GitHub Actions and shows the built app. */
export function BuildPanel({
  files,
  projectId,
  projectName,
  ensureProject,
  onFixBuild,
  autoStart,
}: {
  files: Record<string, WorkspaceFile>;
  /** Empty until the project has been saved. */
  projectId: string;
  projectName: string;
  ensureProject: () => Promise<string>;
  onFixBuild?: (report: string) => void;
  /** Increases each time the assistant asks for a build. */
  autoStart: number;
}) {
  const getAccount = useServerFn(getGitHubAccount);
  const connect = useServerFn(connectGitHub);
  const start = useServerFn(startNativeBuild);
  const getBuild = useServerFn(getNativeBuild);
  const getDownload = useServerFn(getBuildDownload);
  const getPreview = useServerFn(getBuildPreview);

  const platform = inferAppPlatform(files);
  const target = BUILD_TARGETS[platform];
  const [account, setAccount] = useState<GitHubAccount | null>(null);
  const [token, setToken] = useState("");
  const [repo, setRepo] = useState("");
  const [isPrivate, setIsPrivate] = useState(true);
  const [busy, setBusy] = useState(false);
  const [build, setBuild] = useState<NativeBuild | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [downloading, setDownloading] = useState(0);

  const slug =
    (projectName || "my-app")
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "my-app";

  const loadAccount = useCallback(async () => {
    try {
      setAccount(await getAccount());
    } catch {
      setAccount({ connected: false, login: "", avatarUrl: "", repos: [] });
    }
  }, [getAccount]);

  useEffect(() => {
    void loadAccount();
  }, [loadAccount]);

  useEffect(() => {
    if (!repo) setRepo(slug);
  }, [slug, repo]);

  // Restore the last build of this project, then follow it until it finishes.
  const status = build?.status;
  useEffect(() => {
    if (!projectId) {
      setBuild(null);
      return;
    }
    let cancelled = false;
    const refresh = async () => {
      try {
        const result = await getBuild({ data: { projectId } });
        if (!cancelled) setBuild(result.build);
      } catch {
        // Keep showing the last known state; the next poll retries.
      }
    };
    if (!status) void refresh();
    if (status && isFinalStatus(status)) return;
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [projectId, status, getBuild]);

  const buildId = build?.id;
  const hasPreview = Boolean(
    build && isFinalStatus(build.status) && build.artifacts.some((a) => a.name === PREVIEW_ARTIFACT),
  );
  useEffect(() => {
    setImages([]);
    if (!projectId || !buildId || !hasPreview) return;
    let cancelled = false;
    getPreview({ data: { projectId } })
      .then((result) => {
        if (!cancelled) setImages(result.images);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [projectId, buildId, hasPreview, getPreview]);

  const onConnect = async () => {
    setBusy(true);
    const result = await connect({ data: { token } }).catch(() => ({
      ok: false as const,
      error: "Could not connect GitHub",
    }));
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setToken("");
    toast.success(`Connected as ${result.login}`);
    void loadAccount();
  };

  const onBuild = useCallback(async () => {
    setBusy(true);
    try {
      const id = await ensureProject();
      const result = await start({
        data: { projectId: id, platform, repo: repo.trim() || slug, isPrivate },
      });
      if (!result.ok) {
        if ("limit" in result) {
          toast.error(result.error, {
            action: { label: "See plans", onClick: () => window.location.assign("/pricing") },
          });
          return;
        }
        throw new Error(result.error);
      }
      setBuild(result.build);
      toast.success("Build started on GitHub");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start the build");
    } finally {
      setBusy(false);
    }
  }, [ensureProject, start, platform, repo, slug, isPrivate]);

  // The assistant can ask for a build; start it once per request when everything is ready.
  const handledAutoStart = useRef(0);
  const connected = account?.connected === true;
  useEffect(() => {
    if (autoStart <= handledAutoStart.current || !target || !connected || busy) return;
    handledAutoStart.current = autoStart;
    void onBuild();
  }, [autoStart, target, connected, busy, onBuild]);

  const onDownload = async (artifactId: number) => {
    setDownloading(artifactId);
    try {
      const result = await getDownload({ data: { projectId, artifactId } });
      if (!result.ok) throw new Error(result.error);
      window.location.assign(result.url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Download failed");
    } finally {
      setDownloading(0);
    }
  };

  const field =
    "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-hidden focus:border-primary";
  const running = build ? !isFinalStatus(build.status) : false;
  const downloads = build?.artifacts.filter((a) => a.name !== PREVIEW_ARTIFACT) ?? [];

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Hammer className="size-5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-semibold text-foreground">Build installable app</h3>
              <p className="text-xs text-muted-foreground">
                {target
                  ? `${getAppPlatform(platform).label}. ${target.produces}`
                  : "Installable builds are available for Android, Flutter, desktop and iPhone projects. Choose one of those platforms and generate the app first."}
              </p>
              {target?.note && <p className="mt-1 text-xs text-muted-foreground">{target.note}</p>}
            </div>
          </div>

          {!target ? null : account === null ? (
            <div className="flex justify-center py-6">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : !account.connected ? (
            <div className="mt-4 space-y-2.5">
              <p className="text-xs text-muted-foreground">
                Builds run on GitHub Actions in your own GitHub account.
              </p>
              <ol className="list-decimal space-y-1 ps-4 text-xs text-muted-foreground">
                <li>
                  <a
                    href={TOKEN_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Create a GitHub access token <ExternalLink className="inline size-3" />
                  </a>{" "}
                  with the <code className="rounded bg-muted px-1">repo</code> and{" "}
                  <code className="rounded bg-muted px-1">workflow</code> permissions.
                </li>
                <li>Paste it below. It is stored encrypted and only used for your uploads and builds.</li>
              </ol>
              <input
                type="password"
                autoComplete="off"
                aria-label="GitHub access token"
                placeholder="ghp_…"
                value={token}
                onChange={(event) => setToken(event.target.value)}
                className={field}
              />
              <Button onClick={onConnect} disabled={busy || token.trim().length < 20}>
                {busy ? <Loader2 className="animate-spin" /> : <Github />}
                Connect GitHub
              </Button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <label className="block text-xs font-medium text-foreground">
                GitHub repository
                <input
                  value={repo}
                  onChange={(event) => setRepo(event.target.value)}
                  placeholder={slug}
                  className={`${field} mt-1 font-normal`}
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(event) => setIsPrivate(event.target.checked)}
                />
                Create as a private repository (when it does not exist yet)
              </label>
              <Button onClick={() => void onBuild()} disabled={busy || running}>
                {busy || running ? <Loader2 className="animate-spin" /> : <Hammer />}
                {running ? "Building…" : target.action}
              </Button>
              <p className="text-xs text-muted-foreground">
                Connected as @{account.login}. A build usually takes 5–15 minutes.
              </p>
            </div>
          )}
        </div>

        {build && (
          <div className="rounded-2xl border border-border bg-background p-5 shadow-sm" aria-live="polite">
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
              {build.status === "success" ? (
                <CheckCircle2 className="size-5 text-primary" />
              ) : build.status === "failed" ? (
                <XCircle className="size-5 text-destructive" />
              ) : (
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {build.status === "success"
                    ? "Build finished"
                    : build.status === "failed"
                      ? "Build failed"
                      : build.status === "queued"
                        ? "Waiting for GitHub to start the build…"
                        : "Building on GitHub…"}
                </p>
                <p className="truncate text-xs text-muted-foreground">{build.repo}</p>
              </div>
              <a
                href={build.runUrl || `${build.repoUrl}/actions`}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 text-xs font-medium text-primary hover:underline"
              >
                View on GitHub
              </a>
            </div>

            {downloads.length > 0 && (
              <ul className="mt-4 space-y-2">
                {downloads.map((artifact) => (
                  <li
                    key={artifact.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg bg-muted/60 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{artifact.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {artifact.expired ? "Expired on GitHub" : `${formatSize(artifact.sizeBytes)} · ZIP`}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={artifact.expired || downloading === artifact.id}
                      onClick={() => void onDownload(artifact.id)}
                    >
                      {downloading === artifact.id ? <Loader2 className="animate-spin" /> : <Download />}
                      Download
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            {images.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-medium text-foreground">The built app, running</p>
                <div className="flex flex-wrap justify-center gap-3 rounded-lg bg-muted/60 p-3">
                  {images.map((src, index) => (
                    <img
                      key={index}
                      src={src}
                      alt={`Built app screenshot ${index + 1}`}
                      className="max-h-[520px] max-w-full rounded-lg border border-border object-contain"
                    />
                  ))}
                </div>
              </div>
            )}

            {build.status === "failed" && build.failureLog && (
              <div className="mt-4 space-y-2">
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/60 p-3 text-[11px] text-muted-foreground">
                  {build.failureLog}
                </pre>
                {onFixBuild && (
                  <Button size="sm" onClick={() => onFixBuild(build.failureLog)}>
                    <Sparkles />
                    Fix with AI
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
