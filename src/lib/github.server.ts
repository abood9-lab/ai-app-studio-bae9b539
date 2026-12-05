import { decryptProjectSecret, encryptProjectSecret } from "@/lib/project-secrets.server";

const API = "https://api.github.com";
const scope = (userId: string) => `github:${userId}`;

export async function gh<T>(token: string, path: string, init: RequestInit = {}): Promise<{ status: number; data: T }> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "codzer-app",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data };
}

/** For GitHub endpoints that answer with a redirect or plain text instead of JSON. */
export function ghRaw(token: string, path: string, init: RequestInit = {}) {
  return fetch(`${API}${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "codzer-app",
    },
  });
}

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export async function saveConnection(userId: string, token: string) {
  const me = await gh<{ login?: string; avatar_url?: string; message?: string }>(token, "/user");
  if (me.status !== 200 || !me.data.login) throw new Error("GitHub rejected this token. Check it and its permissions.");
  const db = await admin();
  const { error } = await db.from("github_connections").upsert({
    user_id: userId,
    login: me.data.login,
    avatar_url: me.data.avatar_url ?? "",
    token_ciphertext: await encryptProjectSecret(token, scope(userId)),
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("Could not save the GitHub connection");
  return { login: me.data.login, avatarUrl: me.data.avatar_url ?? "" };
}

export async function getConnection(userId: string) {
  const db = await admin();
  const { data } = await db.from("github_connections").select("login, avatar_url, token_ciphertext").eq("user_id", userId).maybeSingle();
  if (!data) return null;
  return { login: data.login, avatarUrl: data.avatar_url, token: await decryptProjectSecret(data.token_ciphertext, scope(userId)) };
}

export async function removeConnection(userId: string) {
  const db = await admin();
  await db.from("github_connections").delete().eq("user_id", userId);
}

export async function listRepos(token: string) {
  const res = await gh<Array<{ full_name: string; private: boolean; html_url: string; permissions?: { push?: boolean } }>>(
    token,
    "/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member",
  );
  if (res.status !== 200 || !Array.isArray(res.data)) return [];
  return res.data.filter((r) => r.permissions?.push !== false).map((r) => ({ fullName: r.full_name, private: r.private, url: r.html_url }));
}

/** Commits every file in one commit on the repository's default branch, creating the repository when needed. */
export async function pushFiles(opts: {
  token: string;
  login: string;
  repo: string;
  isPrivate: boolean;
  message: string;
  files: Array<{ path: string; content: string }>;
}) {
  const { token } = opts;
  const fullName = opts.repo.includes("/") ? opts.repo : `${opts.login}/${opts.repo}`;
  let repo = await gh<{ default_branch?: string; html_url?: string; message?: string }>(token, `/repos/${fullName}`);
  if (repo.status === 404) {
    const name = fullName.split("/")[1]!;
    const created = await gh<{ default_branch?: string; html_url?: string; message?: string; full_name?: string }>(token, "/user/repos", {
      method: "POST",
      body: JSON.stringify({ name, private: opts.isPrivate, auto_init: true }),
    });
    if (created.status !== 201) throw new Error(created.data.message || "Could not create the repository");
    repo = created;
  } else if (repo.status !== 200) {
    throw new Error(repo.data.message || "Could not open the repository");
  }
  const branch = repo.data.default_branch || "main";
  let ref = await gh<{ object?: { sha: string } }>(token, `/repos/${fullName}/git/ref/heads/${branch}`);
  if (ref.status !== 200) {
    // Empty repository: create a first commit so the Git API has a branch to build on.
    const init = await gh<{ message?: string }>(token, `/repos/${fullName}/contents/README.md`, {
      method: "PUT",
      body: JSON.stringify({ message: "Initial commit", content: btoa("# " + fullName.split("/")[1] + "\n"), branch }),
    });
    if (init.status >= 300) throw new Error(init.data.message || "Could not initialise the repository");
    ref = await gh(token, `/repos/${fullName}/git/ref/heads/${branch}`);
  }
  const parentSha = ref.data.object?.sha;
  if (!parentSha) throw new Error("Could not read the repository branch");
  const parent = await gh<{ tree?: { sha: string } }>(token, `/repos/${fullName}/git/commits/${parentSha}`);
  const tree = await gh<{ sha?: string; message?: string }>(token, `/repos/${fullName}/git/trees`, {
    method: "POST",
    body: JSON.stringify({
      base_tree: parent.data.tree?.sha,
      tree: opts.files.map((f) => ({ path: f.path.replace(/^\/+/, ""), mode: "100644", type: "blob", content: f.content })),
    }),
  });
  if (!tree.data.sha) throw new Error(tree.data.message || "Could not upload the files");
  const commit = await gh<{ sha?: string; message?: string }>(token, `/repos/${fullName}/git/commits`, {
    method: "POST",
    body: JSON.stringify({ message: opts.message, tree: tree.data.sha, parents: [parentSha] }),
  });
  if (!commit.data.sha) throw new Error(commit.data.message || "Could not create the commit");
  const update = await gh<{ message?: string }>(token, `/repos/${fullName}/git/refs/heads/${branch}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: commit.data.sha }),
  });
  if (update.status !== 200) throw new Error(
      /workflow/i.test(update.data.message ?? "")
        ? "Your GitHub token cannot add build files. Create a new token with the repo and workflow permissions, then reconnect GitHub."
        : update.data.message || "Could not update the branch",
    );
  return { sha: commit.data.sha, url: `https://github.com/${fullName}`, commitUrl: `https://github.com/${fullName}/commit/${commit.data.sha}`, fullName, branch };
}
