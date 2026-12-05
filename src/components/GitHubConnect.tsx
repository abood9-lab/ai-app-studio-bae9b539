import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Github, Loader2, LogOut, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  connectGitHub,
  disconnectGitHub,
  getGitHubAccount,
  pushProjectToGitHub,
  type GitHubAccount,
} from "@/lib/github.functions";

const TOKEN_URL =
  "https://github.com/settings/tokens/new?scopes=repo,workflow&description=Codzer%20uploads";

/** Connects the user's GitHub account and uploads the project's files to a repository. */
export function GitHubConnect({ ensureProject, projectName }: { ensureProject: () => Promise<string>; projectName?: string }) {
  const getAccount = useServerFn(getGitHubAccount);
  const connect = useServerFn(connectGitHub);
  const disconnect = useServerFn(disconnectGitHub);
  const push = useServerFn(pushProjectToGitHub);
  const [account, setAccount] = useState<GitHubAccount | null>(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [repo, setRepo] = useState("");
  const [isPrivate, setIsPrivate] = useState(true);
  const [message, setMessage] = useState("Update from Codzer");
  const [last, setLast] = useState<{ url: string; commitUrl: string } | null>(null);

  const slug = (projectName || "my-app").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "my-app";

  const load = useCallback(async () => {
    try {
      setAccount(await getAccount());
    } catch {
      setAccount({ connected: false, login: "", avatarUrl: "", repos: [] });
    }
  }, [getAccount]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!repo) setRepo(slug);
  }, [slug, repo]);

  const onConnect = async () => {
    setBusy(true);
    const result = await connect({ data: { token } }).catch(() => ({ ok: false as const, error: "Could not connect GitHub" }));
    setBusy(false);
    if (!result.ok) { toast.error(result.error); return; }
    setToken("");
    toast.success(`Connected as ${result.login}`);
    void load();
  };

  const onPush = async () => {
    setBusy(true);
    try {
      const projectId = await ensureProject();
      const result = await push({ data: { projectId, repo: repo.trim(), isPrivate, message } });
      if (!result.ok) throw new Error(result.error);
      setLast({ url: result.url, commitUrl: result.commitUrl });
      toast.success(`Uploaded ${result.count} files to ${result.fullName}`);
      void load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const field = "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-hidden focus:border-primary";

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
      <div className="h-1 bg-foreground" />
      <div className="p-5 sm:p-6">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-foreground text-background">
            <Github className="size-5" />
          </span>
          <div className="min-w-0">
            <h3 className="font-semibold text-foreground">GitHub</h3>
            <p className="text-xs text-muted-foreground">
              {account?.connected ? `Connected as @${account.login}` : "Upload your project's files to a GitHub repository."}
            </p>
          </div>
          {account?.connected && (
            <button type="button" title="Disconnect GitHub" aria-label="Disconnect GitHub" onClick={async () => { await disconnect(); toast.success("GitHub disconnected"); void load(); }} className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive">
              <LogOut className="size-4" />
            </button>
          )}
        </div>

        {account === null ? (
          <div className="flex justify-center py-6"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : !account.connected ? (
          <div className="mt-4 space-y-2.5">
            <ol className="list-decimal space-y-1 ps-4 text-xs text-muted-foreground">
              <li>
                <a href={TOKEN_URL} target="_blank" rel="noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
                  Create a GitHub access token <ExternalLink className="inline size-3" />
                </a>{" "}
                with the <code className="rounded bg-muted px-1">repo</code> and{" "}
                <code className="rounded bg-muted px-1">workflow</code> permissions.
              </li>
              <li>Paste it below. It is stored encrypted and only used to upload your files.</li>
            </ol>
            <input type="password" aria-label="GitHub access token" autoComplete="off" placeholder="ghp_…" value={token} onChange={(e) => setToken(e.target.value)} className={`${field} font-mono`} />
            <Button type="button" className="w-full gap-2" disabled={busy || token.trim().length < 20} onClick={() => void onConnect()}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Github className="size-4" />} Connect GitHub
            </Button>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            <label className="block text-xs font-medium text-foreground">
              Repository
              <input list="github-repos" aria-label="Repository" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="my-app or owner/repo" className={`${field} mt-1 font-mono`} />
              <datalist id="github-repos">
                {account.repos.map((r) => <option key={r.fullName} value={r.fullName} />)}
              </datalist>
            </label>
            <p className="text-[11px] text-muted-foreground">A new repository is created if it doesn't exist yet.</p>
            <label className="block text-xs font-medium text-foreground">
              Commit message
              <input aria-label="Commit message" value={message} maxLength={300} onChange={(e) => setMessage(e.target.value)} className={`${field} mt-1`} />
            </label>
            <label className="flex items-center gap-2 text-xs text-foreground">
              <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} /> Private repository (for new repositories)
            </label>
            <Button type="button" className="w-full gap-2" disabled={busy || !repo.trim() || !message.trim()} onClick={() => void onPush()}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <UploadCloud className="size-4" />} Upload files to GitHub
            </Button>
            {last && (
              <div className="flex flex-wrap gap-3 rounded-lg bg-muted/60 px-3 py-2 text-xs">
                <a href={last.url} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">Open repository</a>
                <a href={last.commitUrl} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground hover:underline">View commit</a>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
